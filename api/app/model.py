"""The AI model behind the API.

Main model: Google Gemini, for both photos and chat. Set GEMINI_API_KEY in
api/.env (a key from Google AI Studio). It tries GEMINI_MODEL first and, when
Google answers that the model is busy or unavailable, each of
GEMINI_FALLBACK_MODELS in turn.

Without GEMINI_API_KEY, photos go to Qwen2.5-VL and chat goes to GLM-5.3,
both on SPUR (ai.spuric.com), which has an OpenAI-compatible API. Each SPUR
model has its own API key: SPUR_VISION_API_KEY and SPUR_CHAT_API_KEY. An
endpoint whose key is missing answers "model not configured".
"""

import base64
import json
import os
import re
from functools import cache
from typing import Protocol

from google import genai
from google.genai import errors as genai_errors
from google.genai import types as genai_types
from openai import OpenAI, OpenAIError
from pydantic import ValidationError

from app.schemas import Message, Observation

# gemini-3.5-flash answers in a few seconds. gemini-3.8-flash is newer but was overloaded when this was
# set up (each call waited ~60 s, then 504), so it is tried last rather than first.
GEMINI_MODEL = "gemini-3.5-flash"
GEMINI_FALLBACK_MODELS = ("gemini-3.5-flash-lite", "gemini-3.8-flash")
GEMINI_TIMEOUT_MS = 45_000  # per model, so a stuck model hands over to the next one
# Errors that mean "try the next model": rate limited, busy, unavailable, or model not offered.
GEMINI_RETRY_CODES = {404, 429, 500, 503, 504}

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
    """Gemini for both photos and chat, falling back to the next model when one is busy."""

    def __init__(self, client: genai.Client, models: list[str]):
        self.client = client
        self.models = models

    def _generate(self, contents, config: genai_types.GenerateContentConfig) -> str:
        last: Exception | None = None
        for model in self.models:
            try:
                response = self.client.models.generate_content(model=model, contents=contents, config=config)
                return response.text or ""
            except genai_errors.APIError as exc:
                last = exc
                if exc.code in GEMINI_RETRY_CODES:
                    continue
                raise ModelError(f"{model}: {exc.code}") from exc
            except (ValueError, AttributeError) as exc:  # e.g. a blocked reply has no text
                raise ModelError(f"{model}: unusable reply") from exc
        raise ModelError("every Gemini model was busy or unavailable") from last

    def observe(self, image: bytes, mime_type: str) -> Observation:
        text = self._generate(
            [genai_types.Part.from_bytes(data=image, mime_type=mime_type)],
            genai_types.GenerateContentConfig(system_instruction=OBSERVE_PROMPT, response_mime_type="application/json"),
        )
        return parse_observation(text)

    def chat(self, history: list[Message]) -> str:
        contents = [
            genai_types.Content(role="model" if m.role == "assistant" else "user", parts=[genai_types.Part(text=m.content)])
            for m in history
        ]
        reply = THINKING.sub("", self._generate(contents, genai_types.GenerateContentConfig(system_instruction=CHAT_PROMPT)))
        reply = reply.strip()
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


def gemini_models() -> list[str]:
    """GEMINI_MODEL first, then GEMINI_FALLBACK_MODELS (comma-separated), without repeats."""
    fallbacks = env("GEMINI_FALLBACK_MODELS")
    names = [env("GEMINI_MODEL", GEMINI_MODEL)]
    names += [n.strip() for n in fallbacks.split(",")] if fallbacks is not None else list(GEMINI_FALLBACK_MODELS)
    return list(dict.fromkeys(n for n in names if n))


@cache
def get_model() -> Model:
    gemini_key = env("GEMINI_API_KEY")
    if gemini_key:
        # One attempt per model: GeminiModel moves on to the next model itself instead of
        # letting the SDK retry a busy one.
        http = genai_types.HttpOptions(timeout=GEMINI_TIMEOUT_MS, retry_options=genai_types.HttpRetryOptions(attempts=1))
        client = genai.Client(api_key=gemini_key, http_options=http)
        return GeminiModel(client, gemini_models())
    return SpurModel(
        vision_client=spur_client(env("SPUR_VISION_API_KEY"), timeout=60),
        # Longer for chat: GLM-5.3 can take a minute or more to wake up.
        chat_client=spur_client(env("SPUR_CHAT_API_KEY"), timeout=120),
        vision_model=env("SPUR_VISION_MODEL", SPUR_VISION_MODEL),
        chat_model=env("SPUR_CHAT_MODEL", SPUR_CHAT_MODEL),
    )
