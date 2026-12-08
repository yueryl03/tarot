"""Interpretation requests and responses."""

from datetime import datetime
from urllib.parse import urlparse
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.domain.interpretation import StructuredInterpretation


class InterpreterSettings(BaseModel):
    """Caller-supplied OpenAI-compatible endpoint.

    The API key is used for that one request. It is not written to the
    interpretation row or the idempotency response.
    """

    model_config = ConfigDict(extra="forbid")

    base_url: str = Field(min_length=1, max_length=500)
    model: str = Field(min_length=1, max_length=200)
    api_key: str = Field(min_length=1, max_length=500)

    @field_validator("base_url")
    @classmethod
    def clean_base_url(cls, value: str) -> str:
        cleaned = value.strip().rstrip("/")
        parsed = urlparse(cleaned)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise ValueError("base_url must be an http or https URL")
        if parsed.username or parsed.password:
            raise ValueError("base_url must not include credentials")
        return cleaned

    @field_validator("model", "api_key")
    @classmethod
    def strip_required(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("must not be blank")
        return cleaned


class InterpretationResponse(BaseModel):
    id: UUID
    reading_id: UUID
    provider: str
    model_name: str
    interpretation_text: str
    structured_result: StructuredInterpretation
    created_at: datetime
