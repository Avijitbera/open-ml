"""Password hashing and JWT token helpers."""

from datetime import UTC, datetime, timedelta
from typing import Any

import bcrypt
import jwt

from api.config import get_settings


def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    return bcrypt.checkpw(password.encode("utf-8"), hashed_password.encode("utf-8"))


def _create_token(subject: str, token_type: str, expires_delta: timedelta) -> str:
    settings = get_settings()
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": subject,
        "type": token_type,
        "iat": now,
        "exp": now + expires_delta,
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def create_access_token(subject: str) -> tuple[str, int]:
    """Create a short-lived access JWT and return (token, expires_in_seconds)."""
    settings = get_settings()
    delta = timedelta(minutes=settings.access_token_expire_minutes)
    return _create_token(subject, "access", delta), int(delta.total_seconds())


def create_refresh_token(subject: str) -> str:
    """Create a longer-lived refresh JWT."""
    settings = get_settings()
    delta = timedelta(days=settings.refresh_token_expire_days)
    return _create_token(subject, "refresh", delta)


def decode_token(token: str, expected_type: str) -> dict[str, Any]:
    """Decode and validate a JWT token, enforcing its expected type."""
    settings = get_settings()
    payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    if payload.get("type") != expected_type:
        raise jwt.InvalidTokenError("Unexpected token type.")
    return payload
