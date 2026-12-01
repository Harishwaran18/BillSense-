import hashlib
import hmac
import json
from datetime import UTC, datetime, timedelta

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import get_db
from app.deps import get_current_user, to_user_out
from app.models import User
from app.observability import capture_event
from app.schemas import BillingStatusOut, BillingWebhookAck, CheckoutOut, CheckoutRequest

router = APIRouter(prefix="/billing", tags=["billing"])

PRICE_MONTHLY = 9.0
PRICE_ANNUAL = 79.0


def _status(user: User) -> BillingStatusOut:
    return BillingStatusOut(
        tier=user.tier,
        monitoring_enabled=user.monitoring_enabled,
        subscription_renews_at=user.subscription_renews_at,
        free_audits_remaining=max(settings.free_audit_limit - user.free_audits_used, 0)
        if user.tier != "pro"
        else 9999,
        price_monthly=PRICE_MONTHLY,
        price_annual=PRICE_ANNUAL,
        stripe_configured=bool(settings.stripe_secret_key and settings.stripe_price_id),
        dev_upgrade_available=settings.allow_dev_upgrade and not settings.is_production,
    )


def _upgrade(user: User, interval: str = "monthly", customer_id: str | None = None) -> None:
    user.tier = "pro"
    user.monitoring_enabled = True
    user.subscription_renews_at = datetime.now(UTC) + timedelta(
        days=365 if interval == "annual" else 30
    )
    if customer_id:
        user.stripe_customer_id = customer_id


@router.get("/status", response_model=BillingStatusOut)
async def billing_status(user: User = Depends(get_current_user)) -> BillingStatusOut:
    return _status(user)


@router.post("/checkout", response_model=CheckoutOut)
async def create_checkout(
    payload: CheckoutRequest,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> CheckoutOut:
    if user.tier == "pro":
        raise HTTPException(status.HTTP_409_CONFLICT, "You are already on BillSense Pro")
    interval = payload.interval
    if settings.stripe_secret_key and settings.stripe_price_id:
        form = {
            "mode": "subscription",
            "line_items[0][price]": settings.stripe_price_id,
            "line_items[0][quantity]": "1",
            "customer_email": user.email,
            "client_reference_id": user.id,
            "allow_promotion_codes": "true",
            "success_url": f"{settings.app_base_url}/dashboard?checkout=success&session_id={{CHECKOUT_SESSION_ID}}",
            "cancel_url": f"{settings.app_base_url}/pricing?checkout=cancelled",
        }
        try:
            async with httpx.AsyncClient(timeout=20) as client:
                response = await client.post(
                    "https://api.stripe.com/v1/checkout/sessions",
                    data=form,
                    auth=(settings.stripe_secret_key, ""),
                )
            response.raise_for_status()
            data = response.json()
        except Exception as exc:
            raise HTTPException(
                status.HTTP_502_BAD_GATEWAY, f"Stripe checkout unavailable: {exc}"
            ) from exc
        return CheckoutOut(checkout_url=data["url"], session_id=data["id"], mode="stripe")

    if not settings.allow_dev_upgrade or settings.is_production:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Payments are not configured")

    _upgrade(user, interval)
    await session.commit()
    await session.refresh(user)
    capture_event(user.id, "checkout_completed", {"mode": "mock", "interval": interval})
    return CheckoutOut(
        checkout_url=f"{settings.app_base_url}/dashboard?upgraded=1",
        session_id=f"mock_{user.id[:8]}",
        mode="mock",
    )


@router.post("/cancel", response_model=BillingStatusOut)
async def cancel_subscription(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> BillingStatusOut:
    user.tier = "free"
    user.monitoring_enabled = False
    user.subscription_renews_at = None
    await session.commit()
    await session.refresh(user)
    capture_event(user.id, "subscription_cancelled", {})
    return _status(user)


def _verify_stripe_signature(payload: bytes, header: str | None, secret: str) -> bool:
    if not header:
        return False
    parts = dict(item.split("=", 1) for item in header.split(",") if "=" in item)
    timestamp = parts.get("t")
    signatures = [value for key, value in parts.items() if key == "v1"]
    if not timestamp or not signatures:
        return False
    expected = hmac.new(
        secret.encode(), f"{timestamp}.".encode() + payload, hashlib.sha256
    ).hexdigest()
    return any(hmac.compare_digest(expected, signature) for signature in signatures)


@router.post("/webhook", response_model=BillingWebhookAck)
async def stripe_webhook(
    request: Request, session: AsyncSession = Depends(get_db)
) -> BillingWebhookAck:
    payload = await request.body()
    if settings.stripe_webhook_secret:
        if not _verify_stripe_signature(
            payload, request.headers.get("stripe-signature"), settings.stripe_webhook_secret
        ):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid Stripe signature")
    try:
        event = json.loads(payload)
    except json.JSONDecodeError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid JSON payload") from exc

    event_type = event.get("type", "")
    obj = event.get("data", {}).get("object", {})
    user = None
    if obj.get("client_reference_id"):
        user = await session.get(User, obj["client_reference_id"])
    if user is None and obj.get("customer_details", {}).get("email"):
        user = await session.scalar(
            select(User).where(User.email == obj["customer_details"]["email"].lower())
        )
    if user is None and obj.get("customer_email"):
        user = await session.scalar(select(User).where(User.email == obj["customer_email"].lower()))

    if user is not None:
        if event_type == "checkout.session.completed":
            _upgrade(user, "monthly", obj.get("customer"))
        elif event_type in {"customer.subscription.deleted", "customer.subscription.paused"}:
            user.tier = "free"
            user.monitoring_enabled = False
            user.subscription_renews_at = None
        elif event_type == "invoice.payment_failed":
            capture_event(user.id, "payment_failed", {"event": event_type})
        await session.commit()
    return BillingWebhookAck(received=True, event=event_type)


@router.get("/me", response_model=dict)
async def billing_me(user: User = Depends(get_current_user)) -> dict:
    return {
        "user": to_user_out(user).model_dump(mode="json"),
        "billing": _status(user).model_dump(mode="json"),
    }
