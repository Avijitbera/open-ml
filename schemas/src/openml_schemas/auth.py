"""Authentication and user schemas for Open ML."""

from datetime import datetime
from enum import StrEnum

from pydantic import EmailStr, Field

from openml_schemas.base import OpenMLBaseModel, OpenMLRequestModel


class UserRole(StrEnum):
    """Role assigned to an Open ML account."""

    LEARNER = "learner"
    EDUCATOR = "educator"
    ADMIN = "admin"


class User(OpenMLBaseModel):
    """Public representation of an authenticated user."""

    id: str = Field(..., description="Unique user identifier (UUID).")
    name: str = Field(..., min_length=1, max_length=120, description="Display name.")
    email: EmailStr = Field(..., description="Primary email address.")
    role: UserRole = Field(default=UserRole.LEARNER, description="Account role.")
    is_active: bool = Field(default=True, description="Whether the account is active.")
    created_at: datetime = Field(..., description="Account creation timestamp (UTC).")
    updated_at: datetime | None = Field(
        default=None, description="Last account update timestamp (UTC)."
    )


class RegisterRequest(OpenMLRequestModel):
    """Payload for POST /auth/register."""

    name: str = Field(..., min_length=1, max_length=120, description="Full name.")
    email: EmailStr = Field(..., description="Email address.")
    password: str = Field(
        ..., min_length=8, max_length=128, description="Plaintext password (min 8 chars)."
    )


class LoginRequest(OpenMLRequestModel):
    """Payload for POST /auth/login."""

    email: EmailStr = Field(..., description="Registered email address.")
    password: str = Field(..., min_length=1, max_length=128, description="Account password.")


class RefreshTokenRequest(OpenMLRequestModel):
    """Payload for POST /auth/refresh."""

    refresh_token: str = Field(..., min_length=1, description="Valid refresh token.")


class TokenResponse(OpenMLBaseModel):
    """Access/refresh token pair returned by auth endpoints."""

    access_token: str = Field(..., description="Short-lived bearer access token.")
    refresh_token: str | None = Field(default=None, description="Refresh token if issued.")
    token_type: str = Field(default="bearer", description="Token scheme.")
    expires_in: int = Field(..., gt=0, description="Access token lifetime in seconds.")


class AuthResponse(OpenMLBaseModel):
    """Combined user profile and token response for login/register."""

    user: User
    tokens: TokenResponse
