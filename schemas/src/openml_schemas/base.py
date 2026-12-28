"""Shared base configuration for Open ML schemas."""

from pydantic import BaseModel, ConfigDict

SCHEMA_VERSION = "1.0"


class OpenMLBaseModel(BaseModel):
    """Base model used across all Open ML schemas."""

    model_config = ConfigDict(
        from_attributes=True,
        str_strip_whitespace=True,
    )


class OpenMLRequestModel(OpenMLBaseModel):
    """Base model for incoming API request payloads."""

    model_config = ConfigDict(
        from_attributes=True,
        str_strip_whitespace=True,
        extra="forbid",
    )
