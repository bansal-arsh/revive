"""The AI model behind the API.

With GEMINI_API_KEY set in api/.env, photos and chat both go to Google Gemini
(default gemini-3.8-flash, falling back to gemini-3.5-flash-lite when it's busy).
Without it, they go to SPUR (ai.spuric.com), which has an OpenAI-compatible API: photos to Qwen2.5-VL with SPUR_VISION_API_KEY and
chat to GLM-5.3 with SPUR_CHAT_API_KEY. An endpoint with no key for its model
answers "model not configured".
"""

import base64
import json
import os
import re
from functools import cache
from typing import Protocol

from google import genai
from google.genai import errors as genai_errors
from google.genai import types as gtypes
from openai import OpenAI, OpenAIError
from pydantic import ValidationError

from app.schemas import Message, Observation

GEMINI_MODEL = "gemini-3.8-flash"
# Used when GEMINI_MODEL is overloaded: lighter, and usually has capacity.
GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite"
# Google error codes that mean "busy or failing, try another model".
RETRYABLE = {429, 500, 502, 503, 504}

SPUR_BASE_URL = "https://ai.spuric.com/v1"
SPUR_VISION_MODEL = "spur-vision"  # Qwen2.5-VL 7B
SPUR_CHAT_MODEL = "spur-glm-5-3"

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

Reply in plain text without markdown, in the language the owner writes in."""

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


class SpurModel:
    """Each client is None when its API key isn't set."""

    def __init__(
        self,
        vision_client: OpenAI | None,
        chat_client: OpenAI | None,
        vision_model: str = SPUR_VISION_MODEL,
        chat_model: str = SPUR_CHAT_MODEL,
    ):
        self.vision_client = vision_client
        self.chat_client = chat_client
        self.vision_model = vision_model
        self.chat_model = chat_model

    def observe(self, image: bytes, mime_type: str) -> Observation:
        if not self.vision_client:
            raise ModelNotConfigured
        url = f"data:{mime_type};base64,{base64.b64encode(image).decode()}"
        try:
            response = self.vision_client.chat.completions.create(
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
        if not self.chat_client:
            raise ModelNotConfigured
        try:
            response = self.chat_client.chat.completions.create(
                model=self.chat_model,
                # GLM-5.3 reasons for 50+ seconds by default; low effort answers in ~15s.
                reasoning_effort="low",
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


class GeminiModel:
    """Google Gemini for both photos and chat. client is None when GEMINI_API_KEY isn't set.

    Each call tries `vision_model` / `chat_model` first. If Google says that model is
    overloaded or failing (429 or 5xx), it tries `fallback_model` once.
    """

    def __init__(
        self,
        client: genai.Client | None,
        vision_model: str = GEMINI_MODEL,
        chat_model: str = GEMINI_MODEL,
        fallback_model: str | None = GEMINI_FALLBACK_MODEL,
    ):
        self.client = client
        self.vision_model = vision_model
        self.chat_model = chat_model
        self.fallback_model = fallback_model

    def generate(self, model: str, contents: list, config: gtypes.GenerateContentConfig) -> str:
        if not self.client:
            raise ModelNotConfigured
        models = [model] + ([self.fallback_model] if self.fallback_model and self.fallback_model != model else [])
        for i, name in enumerate(models):
            try:
                return self.client.models.generate_content(model=name, contents=contents, config=config).text or ""
            except genai_errors.APIError as exc:
                if exc.code in RETRYABLE and i + 1 < len(models):
                    continue  # this model is busy: try the fallback
                raise ModelError from exc
            except Exception as exc:  # network errors, timeouts or unexpected SDK errors
                raise ModelError from exc
        raise ModelError("no model answered")

    def observe(self, image: bytes, mime_type: str) -> Observation:
        text = self.generate(
            self.vision_model,
            [gtypes.Part.from_bytes(data=image, mime_type=mime_type), "Describe this photo."],
            gtypes.GenerateContentConfig(
                system_instruction=OBSERVE_PROMPT,
                response_mime_type="application/json",
                thinking_config=gtypes.ThinkingConfig(thinking_level="low"),
            ),
        )
        return parse_observation(text)

    def chat(self, history: list[Message]) -> str:
        contents = [
            gtypes.Content(
                role="model" if message.role == "assistant" else "user",
                parts=[gtypes.Part.from_text(text=message.content)],
            )
            for message in history
        ]
        reply = self.generate(
            self.chat_model,
            contents,
            gtypes.GenerateContentConfig(
                system_instruction=CHAT_PROMPT,
                thinking_config=gtypes.ThinkingConfig(thinking_level="low"),
            ),
        )
        reply = THINKING.sub("", reply).strip()
        if not reply:
            raise ModelError("empty reply")
        return reply


def clean_guess(guess: object) -> object:
    """Models sometimes write "null" as text instead of a JSON null."""
    if isinstance(guess, str) and guess.strip().lower() in ("", "null", "none", "unknown", "n/a"):
        return None
    return guess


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
            device_guess=clean_guess(data.get("device_guess")),
        )
    except (json.JSONDecodeError, ValidationError) as exc:
        raise ModelError("reply doesn't match the observation format") from exc


def env(name: str, default: str | None = None) -> str | None:
    """Read a setting, treating a blank value in .env the same as a missing one."""
    return os.environ.get(name) or default


def spur_client(api_key: str | None, timeout: float) -> OpenAI | None:
    if not api_key:
        return None
    # No automatic retries, so a slow model can't hold a request for several timeouts.
    return OpenAI(
        api_key=api_key, base_url=env("SPUR_BASE_URL", SPUR_BASE_URL), timeout=timeout, max_retries=0
    )


def gemini_client(api_key: str | None) -> genai.Client | None:
    if not api_key:
        return None
    # timeout is in milliseconds. The SDK retries on its own by default; one attempt per model
    # keeps a busy model from holding a request for several timeouts (the fallback covers it).
    return genai.Client(
        api_key=api_key,
        http_options=gtypes.HttpOptions(timeout=45_000, retry_options=gtypes.HttpRetryOptions(attempts=1)),
    )


@cache
def get_model() -> Model:
    if env("GEMINI_API_KEY"):
        return GeminiModel(
            client=gemini_client(env("GEMINI_API_KEY")),
            vision_model=env("GEMINI_VISION_MODEL", GEMINI_MODEL),
            chat_model=env("GEMINI_CHAT_MODEL", GEMINI_MODEL),
            fallback_model=env("GEMINI_FALLBACK_MODEL", GEMINI_FALLBACK_MODEL),
        )
    return SpurModel(
        vision_client=spur_client(env("SPUR_VISION_API_KEY"), timeout=60),
        # Longer for chat: GLM-5.3 can take a minute or more to wake up.
        chat_client=spur_client(env("SPUR_CHAT_API_KEY"), timeout=120),
        vision_model=env("SPUR_VISION_MODEL", SPUR_VISION_MODEL),
        chat_model=env("SPUR_CHAT_MODEL", SPUR_CHAT_MODEL),
    )
