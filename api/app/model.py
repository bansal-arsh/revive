"""The AI model behind the API.

Photos go to a vision model and chat goes to DeepSeek V4 Pro, both on SPUR
(ai.spuric.com), which has an OpenAI-compatible API. Set SPUR_API_KEY and
SPUR_CHAT_MODEL in api/.env; without them the endpoints answer
"model not configured".
"""

import base64
import json
import os
import re
from functools import cache
from typing import Protocol

from openai import OpenAI, OpenAIError
from pydantic import ValidationError

from app.schemas import Message, Observation

SPUR_BASE_URL = "https://ai.spuric.com/v1"
SPUR_VISION_MODEL = "spur-vision"  # Qwen2.5-VL 7B

OBSERVE_PROMPT = """\
You look at one photo of an electronic device that someone wants to repair, give away or recycle. \
Describe only what you can see. Don't diagnose the fault or suggest repairs; another assistant does \
that using your description.

Observe:
- what the device is, as specifically as the photo allows (type, brand, model)
- its visible condition: damage, wear, missing parts, corrosion, swelling, stains
- any text on screens or labels, copying error messages and codes exactly
- status lights, ports, cables and accessories that are visible

Say what was unclear from the photo: text too small or blurry to read, parts out of frame, hidden \
or too dark to judge. Don't guess to fill the gaps.

Reply with only a JSON object in this form:
{"summary": "one or two sentences about the photo", \
"observations": ["one thing you can see per item"], \
"unclear": ["one thing you couldn't make out per item"], \
"device_guess": "what the device is, or null if you can't tell"}"""

CHAT_PROMPT = """\
You are Revive's repair assistant. You help households work out what is wrong with an old \
electronic device and whether it is worth repairing, giving away or recycling.

The conversation may include descriptions of photos of the device, written by another assistant \
that looked at them. You can't see the photos yourself, so rely on those descriptions and on what \
the owner tells you. Where a description says something was unclear, don't assume what it shows.

When you need more information, ask one short question at a time. When you have enough, explain \
what is probably wrong, how sure you are, and whether a repair looks worthwhile. Point out safety \
risks such as swollen batteries.

Reply in plain text, in the language the owner writes in."""

# Some reasoning models put their thinking in the reply inside <think> tags.
THINKING = re.compile(r"^\s*<think>.*?</think>\s*", re.DOTALL)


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


class SpurModel:
    def __init__(self, client: OpenAI, vision_model: str, chat_model: str | None):
        self.client = client
        self.vision_model = vision_model
        self.chat_model = chat_model

    def observe(self, image: bytes, mime_type: str) -> Observation:
        url = f"data:{mime_type};base64,{base64.b64encode(image).decode()}"
        try:
            response = self.client.chat.completions.create(
                model=self.vision_model,
                messages=[
                    {"role": "system", "content": OBSERVE_PROMPT},
                    {"role": "user", "content": [{"type": "image_url", "image_url": {"url": url}}]},
                ],
            )
            return parse_observation(response.choices[0].message.content)
        except (OpenAIError, IndexError, AttributeError) as exc:
            raise ModelError from exc

    def chat(self, history: list[Message]) -> str:
        if not self.chat_model:
            raise ModelNotConfigured
        try:
            response = self.client.chat.completions.create(
                model=self.chat_model,
                messages=[
                    {"role": "system", "content": CHAT_PROMPT},
                    *(message.model_dump() for message in history),
                ],
            )
            reply = THINKING.sub("", response.choices[0].message.content or "").strip()
        except (OpenAIError, IndexError, AttributeError) as exc:
            raise ModelError from exc
        if not reply:
            raise ModelError("empty reply")
        return reply


def parse_observation(text: str | None) -> Observation:
    """Read the model's JSON reply, allowing for a ```json code fence around it."""
    text = (text or "").strip()
    if text.startswith("```"):
        text = text.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    try:
        data = json.loads(text)
        if not isinstance(data, dict):
            raise ModelError("reply is not a JSON object")
        return Observation(
            summary=data.get("summary"),
            observations=data.get("observations"),
            unclear=data.get("unclear") or [],
            device_guess=data.get("device_guess") or None,
        )
    except (json.JSONDecodeError, ValidationError) as exc:
        raise ModelError("reply doesn't match the observation format") from exc


@cache
def get_model() -> Model:
    api_key = os.environ.get("SPUR_API_KEY")
    if not api_key:
        return UnconfiguredModel()
    client = OpenAI(
        api_key=api_key,
        base_url=os.environ.get("SPUR_BASE_URL", SPUR_BASE_URL),
        timeout=60,
    )
    return SpurModel(
        client,
        vision_model=os.environ.get("SPUR_VISION_MODEL", SPUR_VISION_MODEL),
        chat_model=os.environ.get("SPUR_CHAT_MODEL"),
    )
