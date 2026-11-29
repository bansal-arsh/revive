"""Request and response bodies for the API."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictStr, field_validator

from app.validation import check_text_only

ImageType = Literal["image/jpeg", "image/png", "image/webp"]


class StrictModel(BaseModel):
    # Unknown fields are rejected, so nothing (like an image) can ride along.
    model_config = ConfigDict(extra="forbid")


class ObserveRequest(StrictModel):
    image: StrictStr = Field(description="Base64-encoded photo, without a data: prefix")
    mime_type: ImageType


class Observation(StrictModel):
    summary: str
    observations: list[str]
    unclear: list[str] = Field(
        default_factory=list, description="Things the model couldn't make out in the photo"
    )
    device_guess: str | None = Field(
        default=None, description="Best guess at what the device is, if the model can tell"
    )


class Message(StrictModel):
    role: Literal["user", "assistant"]
    content: StrictStr

    @field_validator("content")
    @classmethod
    def text_only(cls, value: str) -> str:
        return check_text_only(value)


class ChatRequest(StrictModel):
    history: list[Message] = Field(default_factory=list)
    question: StrictStr

    @field_validator("question")
    @classmethod
    def text_only(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("question must not be empty")
        return check_text_only(value)


class ChatResponse(StrictModel):
    history: list[Message]
