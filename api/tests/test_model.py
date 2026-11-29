import base64
from types import SimpleNamespace

import pytest
from google.genai import errors as genai_errors
from openai import OpenAIError

from app.model import (
    CHAT_PROMPT,
    OBSERVE_PROMPT,
    GeminiModel,
    ModelError,
    ModelNotConfigured,
    SpurModel,
    get_model,
    parse_observation,
)
from app.schemas import Message


class FakeCompletions:
    def __init__(self, reply):
        self.reply = reply
        self.kwargs = None

    def create(self, **kwargs):
        self.kwargs = kwargs
        if isinstance(self.reply, Exception):
            raise self.reply
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=self.reply))])


def fake_client(completions):
    return SimpleNamespace(chat=SimpleNamespace(completions=completions))


def spur(reply):
    completions = FakeCompletions(reply)
    model = SpurModel(fake_client(completions), fake_client(completions), "spur-vision", "spur-glm-5-3")
    return model, completions


REPLY = (
    '{"summary": "A laptop with a cracked lid.", "observations": ["Cracked lid", "HP logo"], '
    '"unclear": ["Model sticker too blurry to read"], "device_guess": "HP laptop"}'
)


def test_observe_sends_photo_and_prompt():
    model, completions = spur(REPLY)
    result = model.observe(b"photo-bytes", "image/png")

    assert completions.kwargs["model"] == "spur-vision"
    system, user = completions.kwargs["messages"]
    assert system == {"role": "system", "content": OBSERVE_PROMPT}
    url = user["content"][0]["image_url"]["url"]
    assert url == "data:image/png;base64," + base64.b64encode(b"photo-bytes").decode()

    assert result.summary == "A laptop with a cracked lid."
    assert result.observations == ["Cracked lid", "HP logo"]
    assert result.unclear == ["Model sticker too blurry to read"]
    assert result.device_guess == "HP laptop"


def test_prompt_asks_for_observations_and_unclear():
    assert '"observations"' in OBSERVE_PROMPT
    assert '"unclear"' in OBSERVE_PROMPT
    assert "unclear from the photo" in OBSERVE_PROMPT


@pytest.mark.parametrize(
    "reply",
    [None, "", "not json", "[1, 2]", '{"observations": []}', '{"summary": "x"}', '{"summary": "x", "observations": [1]}'],
)
def test_observe_bad_reply(reply):
    model, _ = spur(reply)
    with pytest.raises(ModelError):
        model.observe(b"x", "image/jpeg")


def test_observe_api_failure():
    model, _ = spur(OpenAIError("connection failed"))
    with pytest.raises(ModelError):
        model.observe(b"x", "image/jpeg")


def test_observe_no_choices():
    model, completions = spur("")
    completions.create = lambda **kwargs: SimpleNamespace(choices=[])
    with pytest.raises(ModelError):
        model.observe(b"x", "image/jpeg")


@pytest.mark.parametrize("guess", ["null", "None", " unknown ", "N/A"])
def test_parse_treats_null_text_as_no_guess(guess):
    result = parse_observation(f'{{"summary": "A screen.", "observations": [], "device_guess": "{guess}"}}')
    assert result.device_guess is None


def test_parse_allows_code_fence_and_missing_optional_fields():
    result = parse_observation('```json\n{"summary": "A phone.", "observations": [], "device_guess": ""}\n```')
    assert result.summary == "A phone."
    assert result.unclear == []
    assert result.device_guess is None


HISTORY = [
    Message(role="user", content="What the photos show: cracked screen."),
    Message(role="assistant", content="Does it turn on?"),
    Message(role="user", content="Yes, but it won't charge."),
]


def test_chat_sends_history_with_prompt():
    model, completions = spur("  Probably a worn charging port.  ")
    assert model.chat(HISTORY) == "Probably a worn charging port."

    assert completions.kwargs["model"] == "spur-glm-5-3"
    assert completions.kwargs["reasoning_effort"] == "low"
    assert completions.kwargs["messages"] == [
        {"role": "system", "content": CHAT_PROMPT},
        {"role": "user", "content": "What the photos show: cracked screen."},
        {"role": "assistant", "content": "Does it turn on?"},
        {"role": "user", "content": "Yes, but it won't charge."},
    ]


def test_chat_drops_thinking():
    model, _ = spur("<think>\nThe port is likely worn.\n</think>\n\nProbably a worn charging port.")
    assert model.chat(HISTORY) == "Probably a worn charging port."


@pytest.mark.parametrize("reply", [None, "", "   ", "<think>only thinking</think>", OpenAIError("down")])
def test_chat_bad_reply(reply):
    model, _ = spur(reply)
    with pytest.raises(ModelError):
        model.chat(HISTORY)


def test_each_model_uses_its_own_client():
    vision, chat = FakeCompletions(REPLY), FakeCompletions("Hi")
    model = SpurModel(fake_client(vision), fake_client(chat))
    model.observe(b"x", "image/jpeg")
    model.chat(HISTORY)
    assert vision.kwargs["model"] == "spur-vision"
    assert chat.kwargs["model"] == "spur-glm-5-3"


def test_observe_without_vision_key():
    chat = FakeCompletions("Hi")
    model = SpurModel(None, fake_client(chat))
    with pytest.raises(ModelNotConfigured):
        model.observe(b"x", "image/jpeg")
    assert model.chat(HISTORY) == "Hi"


def test_chat_without_chat_key():
    vision = FakeCompletions(REPLY)
    model = SpurModel(fake_client(vision), None)
    with pytest.raises(ModelNotConfigured):
        model.chat(HISTORY)
    assert model.observe(b"x", "image/jpeg").summary == "A laptop with a cracked lid."


@pytest.fixture
def fresh_model(monkeypatch):
    # .env is loaded into the environment; without this a real Gemini key would pick Gemini.
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    get_model.cache_clear()
    yield
    get_model.cache_clear()


def test_get_model_without_keys(monkeypatch, fresh_model):
    monkeypatch.delenv("SPUR_VISION_API_KEY", raising=False)
    monkeypatch.setenv("SPUR_CHAT_API_KEY", "")  # blank in .env counts as missing
    model = get_model()
    assert model.vision_client is None
    assert model.chat_client is None


def test_get_model_with_keys(monkeypatch, fresh_model):
    monkeypatch.setenv("SPUR_VISION_API_KEY", "vision-key")
    monkeypatch.setenv("SPUR_CHAT_API_KEY", "chat-key")
    monkeypatch.delenv("SPUR_VISION_MODEL", raising=False)
    monkeypatch.setenv("SPUR_CHAT_MODEL", "")
    model = get_model()
    assert model.vision_client.api_key == "vision-key"
    assert model.chat_client.api_key == "chat-key"
    assert str(model.vision_client.base_url).rstrip("/") == "https://ai.spuric.com/v1"
    assert str(model.chat_client.base_url).rstrip("/") == "https://ai.spuric.com/v1"
    assert (model.vision_client.timeout, model.chat_client.timeout) == (60, 120)
    assert model.vision_client.max_retries == model.chat_client.max_retries == 0
    assert model.vision_model == "spur-vision"
    assert model.chat_model == "spur-glm-5-3"


def test_get_model_overrides(monkeypatch, fresh_model):
    monkeypatch.setenv("SPUR_VISION_API_KEY", "vision-key")
    monkeypatch.setenv("SPUR_VISION_MODEL", "spur-gemma4")
    monkeypatch.setenv("SPUR_CHAT_MODEL", "spur-gemma4")
    model = get_model()
    assert model.vision_model == "spur-gemma4"
    assert model.chat_model == "spur-gemma4"


# ---------------------------------------------------------------- Gemini


class FakeGeminiModels:
    """Returns `replies` in turn (or the same one every time); an Exception is raised instead."""

    def __init__(self, *replies):
        self.replies = list(replies)
        self.kwargs = None
        self.calls = []

    def generate_content(self, **kwargs):
        self.kwargs = kwargs
        self.calls.append(kwargs["model"])
        reply = self.replies.pop(0) if len(self.replies) > 1 else self.replies[0]
        if isinstance(reply, Exception):
            raise reply
        return SimpleNamespace(text=reply)


def gemini(*replies, fallback="gemini-lite"):
    models = FakeGeminiModels(*replies)
    return GeminiModel(SimpleNamespace(models=models), "gemini-vision", "gemini-chat", fallback), models


def busy(code=503):
    return genai_errors.ServerError(code, {"error": {"code": code, "message": "busy", "status": "UNAVAILABLE"}})


def test_gemini_observe_sends_photo_and_prompt():
    model, models = gemini(REPLY)
    result = model.observe(b"photo-bytes", "image/png")

    assert models.kwargs["model"] == "gemini-vision"
    part = models.kwargs["contents"][0]
    assert part.inline_data.data == b"photo-bytes"
    assert part.inline_data.mime_type == "image/png"
    config = models.kwargs["config"]
    assert config.system_instruction == OBSERVE_PROMPT
    assert config.response_mime_type == "application/json"
    assert result.device_guess == "HP laptop"


def test_gemini_chat_maps_roles():
    model, models = gemini("Probably the battery.")
    history = [
        Message(role="user", content="It won't charge"),
        Message(role="assistant", content="Does the light come on?"),
        Message(role="user", content="No"),
    ]
    assert model.chat(history) == "Probably the battery."
    assert models.kwargs["model"] == "gemini-chat"
    assert [c.role for c in models.kwargs["contents"]] == ["user", "model", "user"]
    assert models.kwargs["contents"][1].parts[0].text == "Does the light come on?"
    assert models.kwargs["config"].system_instruction == CHAT_PROMPT


@pytest.mark.parametrize("reply", [None, "", "  ", "<think>hmm</think>"])
def test_gemini_chat_empty_reply(reply):
    model, _ = gemini(reply)
    with pytest.raises(ModelError):
        model.chat([Message(role="user", content="hi")])


def test_gemini_api_failure():
    model, _ = gemini(RuntimeError("quota exceeded"))
    with pytest.raises(ModelError):
        model.observe(b"x", "image/jpeg")
    with pytest.raises(ModelError):
        model.chat([Message(role="user", content="hi")])


def test_gemini_bad_observation():
    model, _ = gemini("not json")
    with pytest.raises(ModelError):
        model.observe(b"x", "image/jpeg")


def test_gemini_without_client():
    model = GeminiModel(None)
    with pytest.raises(ModelNotConfigured):
        model.observe(b"x", "image/jpeg")
    with pytest.raises(ModelNotConfigured):
        model.chat([Message(role="user", content="hi")])


def test_get_model_prefers_gemini(monkeypatch, fresh_model):
    monkeypatch.setenv("GEMINI_API_KEY", "gemini-key")
    monkeypatch.setenv("SPUR_VISION_API_KEY", "vision-key")
    monkeypatch.delenv("GEMINI_VISION_MODEL", raising=False)
    monkeypatch.setenv("GEMINI_CHAT_MODEL", "gemini-other")
    model = get_model()
    assert isinstance(model, GeminiModel)
    assert model.client is not None
    assert model.vision_model == "gemini-3.8-flash"
    assert model.chat_model == "gemini-other"


@pytest.mark.parametrize("code", [429, 500, 503, 504])
def test_gemini_falls_back_when_busy(code):
    model, models = gemini(busy(code) if code >= 500 else genai_errors.ClientError(code, {"error": {"code": code, "message": "quota"}}), "Probably the battery.")
    assert model.chat([Message(role="user", content="hi")]) == "Probably the battery."
    assert models.calls == ["gemini-chat", "gemini-lite"]


def test_gemini_fallback_also_busy():
    model, models = gemini(busy(), busy())
    with pytest.raises(ModelError):
        model.observe(b"x", "image/jpeg")
    assert models.calls == ["gemini-vision", "gemini-lite"]


def test_gemini_no_fallback_for_bad_request():
    model, models = gemini(genai_errors.ClientError(400, {"error": {"code": 400, "message": "bad image"}}), REPLY)
    with pytest.raises(ModelError):
        model.observe(b"x", "image/jpeg")
    assert models.calls == ["gemini-vision"]


def test_gemini_uses_low_thinking():
    model, models = gemini(REPLY)
    model.observe(b"x", "image/jpeg")
    assert models.kwargs["config"].thinking_config.thinking_level == "LOW"
