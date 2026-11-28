"""The AI model behind the API.

No model is chosen yet. To add one, write a class with the same methods as
`Model` and return it from `get_model`.
"""

from typing import Protocol

from app.schemas import Message, Observation


class ModelNotConfigured(Exception):
    """No model has been set up yet."""


class ModelError(Exception):
    """The model failed or returned something unusable."""


class Model(Protocol):
    def observe(self, image: bytes, mime_type: str) -> Observation:
        """Describe a photo of a device."""
        ...

    def chat(self, history: list[Message]) -> str:
        """Return the assistant's reply to the last user message in `history`."""
        ...


class UnconfiguredModel:
    def observe(self, image: bytes, mime_type: str) -> Observation:
        raise ModelNotConfigured

    def chat(self, history: list[Message]) -> str:
        raise ModelNotConfigured


def get_model() -> Model:
    return UnconfiguredModel()
