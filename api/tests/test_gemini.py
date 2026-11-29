from types import SimpleNamespace

import pytest
from google.genai import errors

from app.model import (
    CHAT_PROMPT,
    GEMINI_FALLBACK_MODELS,
    GEMINI_MODEL,
    OBSERVE_PROMPT,
    GeminiModel,
    ModelError,
    SpurModel,
    get_model,
)
from app.schemas import Message

REPLY = (
    '{"summary": "A laptop with a cracked lid.", "observations": ["Cracked lid"], '
    '"unclear": ["Model sticker too blurry to read"], "device_guess": "HP laptop"}'
)


def busy(code=503):
    cls = errors.ServerError if code >= 500 else errors.ClientError
    return cls(code, {"error": {"code": code, "message": "busy", "status": "UNAVAILABLE"}})


class FakeModels:
    """Answers per model name: a string reply or an exception to raise."""

    def __init__(self, answers):
        self.answers = answers
        self.calls = []

    def generate_content(self, model, contents, config):
        self.calls.append(SimpleNamespace(model=model, contents=contents, config=config))
        answer = self.answers[model]
        if isinstance(answer, Exception):
            raise answer
        return SimpleNamespace(text=answer)


def gemini(answers, models=("main", "backup")):
    fake = FakeModels(answers)
    return GeminiModel(SimpleNamespace(models=fake), list(models)), fake


HISTORY = [
    Message(role="user", content="Description of my photos: cracked screen."),
    Message(role="assistant", content="Does it turn on?"),
    Message(role="user", content="Yes, but it won't charge."),
]


def test_observe_sends_photo_with_prompt_and_json_mode():
    model, fake = gemini({"main": REPLY})
    result = model.observe(b"photo-bytes", "image/png")

    call = fake.calls[0]
    assert call.model == "main"
    (part,) = call.contents
    assert part.inline_data.data == b"photo-bytes"
    assert part.inline_data.mime_type == "image/png"
    assert call.config.system_instruction == OBSERVE_PROMPT
    assert call.config.response_mime_type == "application/json"
    assert result.summary == "A laptop with a cracked lid."
    assert result.unclear == ["Model sticker too blurry to read"]
    assert result.device_guess == "HP laptop"


def test_chat_maps_roles_and_sends_prompt():
    model, fake = gemini({"main": "  Probably a worn charging port.  "})
    assert model.chat(HISTORY) == "Probably a worn charging port."

    call = fake.calls[0]
    assert call.config.system_instruction == CHAT_PROMPT
    assert [c.role for c in call.contents] == ["user", "model", "user"]
    assert [c.parts[0].text for c in call.contents] == [m.content for m in HISTORY]


@pytest.mark.parametrize("code", [404, 429, 500, 503, 504])
def test_falls_back_when_main_model_is_busy(code):
    model, fake = gemini({"main": busy(code), "backup": "Hi"})
    assert model.chat(HISTORY) == "Hi"
    assert [c.model for c in fake.calls] == ["main", "backup"]


def test_every_model_busy():
    model, _ = gemini({"main": busy(), "backup": busy(429)})
    with pytest.raises(ModelError):
        model.chat(HISTORY)


@pytest.mark.parametrize("code", [400, 401, 403])
def test_other_errors_stop_without_fallback(code):
    model, fake = gemini({"main": busy(code), "backup": "Hi"})
    with pytest.raises(ModelError):
        model.chat(HISTORY)
    assert [c.model for c in fake.calls] == ["main"]


@pytest.mark.parametrize("reply", [None, "", "<think>only thinking</think>"])
def test_chat_empty_reply(reply):
    model, _ = gemini({"main": reply})
    with pytest.raises(ModelError):
        model.chat(HISTORY)


@pytest.mark.parametrize("reply", [None, "not json", '{"summary": "x"}'])
def test_observe_bad_reply(reply):
    model, _ = gemini({"main": reply})
    with pytest.raises(ModelError):
        model.observe(b"x", "image/jpeg")


@pytest.fixture
def fresh_model(monkeypatch):
    for name in ("GEMINI_API_KEY", "GEMINI_MODEL", "GEMINI_FALLBACK_MODELS"):
        monkeypatch.delenv(name, raising=False)
    get_model.cache_clear()
    yield
    get_model.cache_clear()


def test_gemini_key_makes_gemini_the_main_model(monkeypatch, fresh_model):
    monkeypatch.setenv("GEMINI_API_KEY", "gemini-key")
    monkeypatch.setenv("SPUR_CHAT_API_KEY", "chat-key")
    model = get_model()
    assert isinstance(model, GeminiModel)
    assert model.models == [GEMINI_MODEL, *GEMINI_FALLBACK_MODELS]


def test_blank_gemini_key_keeps_spur(monkeypatch, fresh_model):
    monkeypatch.setenv("GEMINI_API_KEY", "")
    assert isinstance(get_model(), SpurModel)


def test_gemini_model_overrides(monkeypatch, fresh_model):
    monkeypatch.setenv("GEMINI_API_KEY", "gemini-key")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-x")
    monkeypatch.setenv("GEMINI_FALLBACK_MODELS", " gemini-y , gemini-x,,gemini-z ")
    assert get_model().models == ["gemini-x", "gemini-y", "gemini-z"]
