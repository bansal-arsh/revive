import base64
from types import SimpleNamespace

import pytest
from openai import OpenAIError

from app.model import (
    CHAT_PROMPT,
    OBSERVE_PROMPT,
    ModelError,
    ModelNotConfigured,
    SpurModel,
    UnconfiguredModel,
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


def spur(reply, chat_model="deepseek-v4-test"):
    completions = FakeCompletions(reply)
    client = SimpleNamespace(chat=SimpleNamespace(completions=completions))
    return SpurModel(client, vision_model="spur-vision", chat_model=chat_model), completions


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

    assert completions.kwargs["model"] == "deepseek-v4-test"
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


def test_chat_without_chat_model():
    model, completions = spur("Hi", chat_model=None)
    with pytest.raises(ModelNotConfigured):
        model.chat(HISTORY)
    assert completions.kwargs is None


@pytest.fixture
def fresh_model():
    get_model.cache_clear()
    yield
    get_model.cache_clear()


def test_get_model_without_key(monkeypatch, fresh_model):
    monkeypatch.delenv("SPUR_API_KEY", raising=False)
    assert isinstance(get_model(), UnconfiguredModel)


def test_get_model_with_key(monkeypatch, fresh_model):
    monkeypatch.setenv("SPUR_API_KEY", "test-key")
    monkeypatch.setenv("SPUR_VISION_MODEL", "spur-gemma4")
    monkeypatch.setenv("SPUR_CHAT_MODEL", "deepseek-v4-flash")
    model = get_model()
    assert isinstance(model, SpurModel)
    assert model.vision_model == "spur-gemma4"
    assert model.chat_model == "deepseek-v4-flash"
    assert str(model.client.base_url).rstrip("/") == "https://ai.spuric.com/v1"
    assert model.client.api_key == "test-key"


def test_get_model_without_chat_model(monkeypatch, fresh_model):
    monkeypatch.setenv("SPUR_API_KEY", "test-key")
    monkeypatch.delenv("SPUR_CHAT_MODEL", raising=False)
    monkeypatch.delenv("SPUR_VISION_MODEL", raising=False)
    model = get_model()
    assert model.vision_model == "spur-vision"
    assert model.chat_model is None
