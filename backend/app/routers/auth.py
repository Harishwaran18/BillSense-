import secrets
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_db
from app.deps import get_current_user, to_user_out
from app.models import User
from app.observability import capture_event
from app.schemas import LoginRequest, TokenOut, UserCreate, UserOut, UserUpdate
from app.security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


def _token_response(user: User) -> TokenOut:
    return TokenOut(access_token=create_access_token(user.id), user=to_user_out(user))


@router.post("/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
async def register(payload: UserCreate, session: AsyncSession = Depends(get_db)) -> TokenOut:
    email = payload.email.lower()
    existing = await session.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    user = User(
        email=email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name.strip(),
    )
    session.add(user)
    await session.commit()
    await session.refresh(user)
    capture_event(user.id, "user_registered", {"tier": user.tier})
    return _token_response(user)


@router.post("/login", response_model=TokenOut)
async def login(payload: LoginRequest, session: AsyncSession = Depends(get_db)) -> TokenOut:
    user = await session.scalar(select(User).where(User.email == payload.email.lower()))
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    return _token_response(user)


@router.post("/demo", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
async def demo_login(session: AsyncSession = Depends(get_db)) -> TokenOut:
    """Create a disposable account so a visitor can run the sample audit without signing up."""
    user = User(
        email=f"demo-{uuid4().hex[:12]}@billsense.dev",
        hashed_password=hash_password(secrets.token_urlsafe(24)),
        full_name="Demo auditor",
    )
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return _token_response(user)


@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(get_current_user)) -> UserOut:
    return to_user_out(user)


@router.patch("/me", response_model=UserOut)
async def update_me(
    payload: UserUpdate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> UserOut:
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.monitoring_enabled is not None:
        if payload.monitoring_enabled and user.tier != "pro":
            raise HTTPException(
                status.HTTP_402_PAYMENT_REQUIRED,
                detail={
                    "detail": "Continuous monitoring is a Pro feature.",
                    "code": "upgrade_required",
                    "upgrade_url": "/pricing",
                },
            )
        user.monitoring_enabled = payload.monitoring_enabled
    await session.commit()
    await session.refresh(user)
    return to_user_out(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout() -> None:
    return None
