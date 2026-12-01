from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import get_db
from app.models import User
from app.schemas import UserOut
from app.security import decode_access_token

bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    session: AsyncSession = Depends(get_db),
) -> User:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Authentication required")
    subject = decode_access_token(credentials.credentials)
    if not subject:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
    user = await session.get(User, subject)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User no longer exists")
    return user


def assert_audit_quota(user: User) -> None:
    if user.tier == "pro":
        return
    if user.free_audits_used >= settings.free_audit_limit:
        raise HTTPException(
            status.HTTP_402_PAYMENT_REQUIRED,
            detail={
                "detail": "Your free audit is used. Upgrade to BillSense Pro for unlimited audits and monitoring.",
                "code": "free_audit_exhausted",
                "upgrade_url": "/pricing",
            },
        )


def to_user_out(user: User) -> UserOut:
    remaining = (
        max(settings.free_audit_limit - user.free_audits_used, 0) if user.tier != "pro" else 9999
    )
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        tier=user.tier,
        free_audits_used=user.free_audits_used,
        free_audits_remaining=remaining,
        monitoring_enabled=user.monitoring_enabled,
        subscription_renews_at=user.subscription_renews_at,
        created_at=user.created_at,
    )
