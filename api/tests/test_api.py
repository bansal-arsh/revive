import base64
import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.images import MAX_MODEL_BYTES
from app.main import app
from app.model import ModelError, SpurModel, get_model
from app.schemas import Observation
from app.validation import MAX_IMAGE_BYTES, decode_image


def make_image(fmt: str, size=(64, 48)) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", size, "red").save(out, fmt)
    return out.getvalue()


JPEG = make_image("JPEG")
PNG = make_image("PNG")
WEBP = make_image("WEBP")


def b64(data: bytes) -> str:
    return base64.b64encode(data).decode()


class FakeModel:
    def __init__(self, reply="Probably a worn charging port."):
        self.reply = reply
        self.seen = None

    def observe(self, image, mime_type):
        self.seen = (image, mime_type)
        if isinstance(self.reply, Exception):
            raise self.reply
        return Observation(
            summary="A phone with a cracked screen.",
            observations=["Cracked screen", "Bent corner"],
            device_guess="Android smartphone",
        )

    def chat(self, history):
        self.seen = history
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


@pytest.fixture
def model():
    fake = FakeModel()
    app.dependency_overrides[get_model] = lambda: fake
    yield fake
    app.dependency_overrides.clear()


@pytest.fixture
def unconfigured():
    app.dependency_overrides[get_model] = lambda: SpurModel(None, None)
    yield
    app.dependency_overrides.clear()


@pytest.fixture
def client():
    return TestClient(app)


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


# /api/observe


@pytest.mark.parametrize(
    "data, mime_type", [(JPEG, "image/jpeg"), (PNG, "image/png"), (WEBP, "image/webp")]
)
def test_observe_accepts_images(client, model, data, mime_type):
    res = client.post("/api/observe", json={"image": b64(data), "mime_type": mime_type})
    assert res.status_code == 200
    assert res.json() == {
        "summary": "A phone with a cracked screen.",
        "observations": ["Cracked screen", "Bent corner"],
        "unclear": [],
        "device_guess": "Android smartphone",
    }
    image, seen_type = model.seen
    assert seen_type == mime_type
    assert Image.open(io.BytesIO(image)).size == (64, 48)


def test_observe_resizes_before_model(client, model):
    big = make_image("JPEG", size=(5000, 3000))
    res = client.post("/api/observe", json={"image": b64(big), "mime_type": "image/jpeg"})
    assert res.status_code == 200
    seen = model.seen[0]
    w, h = Image.open(io.BytesIO(seen)).size
    # Within 4032 x 2268, same shape, and small enough for the model's context window.
    assert w <= 3780 and h <= 2268 and w / h == pytest.approx(5000 / 3000, rel=0.02)
    assert len(seen) <= MAX_MODEL_BYTES


@pytest.mark.parametrize(
    "body, message",
    [
        ({"mime_type": "image/jpeg"}, "image: Field required"),
        ({"image": b64(JPEG), "mime_type": "video/mp4"}, "mime_type:"),
        ({"image": b64(JPEG), "mime_type": "image/gif"}, "mime_type:"),
        ({"image": "not base64!!", "mime_type": "image/jpeg"}, "valid base64"),
        ({"image": "data:image/jpeg;base64," + b64(JPEG), "mime_type": "image/jpeg"}, "valid base64"),
        ({"image": "", "mime_type": "image/jpeg"}, "image is empty"),
        ({"image": b64(PNG), "mime_type": "image/jpeg"}, "not a valid image/jpeg"),
        ({"image": b64(b"\x00\x00\x00\x18ftypmp42"), "mime_type": "image/png"}, "not a valid image/png"),
        ({"image": b64(JPEG[:20]), "mime_type": "image/jpeg"}, "could not be read"),
        ({"image": b64(JPEG), "mime_type": "image/jpeg", "extra": 1}, "extra: Extra inputs"),
        ({"image": 123, "mime_type": "image/jpeg"}, "image:"),
    ],
)
def test_observe_rejects_bad_input(client, model, body, message):
    res = client.post("/api/observe", json=body)
    assert res.status_code == 400
    assert message in res.json()["error"]
    assert model.seen is None


def test_observe_size_limit(client, model):
    at_limit = JPEG + b"\x00" * (MAX_IMAGE_BYTES - len(JPEG))
    assert decode_image(b64(at_limit), "image/jpeg") == at_limit

    over = at_limit + b"\x00"
    res = client.post("/api/observe", json={"image": b64(over), "mime_type": "image/jpeg"})
    assert res.status_code == 400
    assert "5 MB" in res.json()["error"]


def test_observe_bad_model_reply(client, model):
    model.reply = ModelError()
    res = client.post("/api/observe", json={"image": b64(JPEG), "mime_type": "image/jpeg"})
    assert res.status_code == 502


def test_observe_without_model(client, unconfigured):
    res = client.post("/api/observe", json={"image": b64(JPEG), "mime_type": "image/jpeg"})
    assert res.status_code == 503
    assert res.json() == {"error": "model not configured"}


# /api/chat


def test_chat_appends_question_and_reply(client, model):
    history = [
        {"role": "user", "content": "Observations: cracked screen."},
        {"role": "assistant", "content": "Does it turn on?"},
    ]
    res = client.post("/api/chat", json={"history": history, "question": "Yes, but it won't charge."})
    assert res.status_code == 200
    expected = [
        *history,
        {"role": "user", "content": "Yes, but it won't charge."},
        {"role": "assistant", "content": "Probably a worn charging port."},
    ]
    assert res.json() == {"history": expected}
    assert [m.model_dump() for m in model.seen] == expected[:-1]


def test_chat_history_is_optional(client, model):
    res = client.post("/api/chat", json={"question": "Hi"})
    assert res.status_code == 200
    assert len(res.json()["history"]) == 2


LONG_BASE64 = b64(JPEG * 3)


@pytest.mark.parametrize(
    "body, message",
    [
        ({}, "question: Field required"),
        ({"question": "   "}, "question must not be empty"),
        ({"question": 5}, "question:"),
        ({"question": "look data:image/png;base64,iVBORw0KGgo"}, "data: URIs"),
        ({"question": "DATA:Video/mp4,AAAA"}, "data: URIs"),
        ({"question": "here " + LONG_BASE64}, "encoded data"),
        ({"history": [{"role": "system", "content": "x"}], "question": "Hi"}, "history.0.role:"),
        ({"history": [{"role": "user"}], "question": "Hi"}, "history.0.content: Field required"),
        (
            {"history": [{"role": "user", "content": [{"type": "image", "data": "x"}]}], "question": "Hi"},
            "history.0.content:",
        ),
        (
            {"history": [{"role": "user", "content": "x", "image": "abc"}], "question": "Hi"},
            "history.0.image: Extra inputs",
        ),
        (
            {"history": [{"role": "user", "content": "data:image/jpeg;base64,/9j/"}], "question": "Hi"},
            "history.0.content: must be plain text",
        ),
        ({"history": "nope", "question": "Hi"}, "history:"),
        ({"question": "Hi", "image": b64(JPEG)}, "image: Extra inputs"),
    ],
)
def test_chat_rejects_bad_input(client, model, body, message):
    res = client.post("/api/chat", json=body)
    assert res.status_code == 400
    assert message in res.json()["error"]
    assert model.seen is None


def test_chat_allows_normal_text(client, model):
    question = "My laptop (HP 15-dw1xxx) shows error 0x8007045D, see https://support.hp.com/cl-es/document/c01234567"
    res = client.post("/api/chat", json={"question": question})
    assert res.status_code == 200


def test_chat_rejects_media_in_model_reply(client, model):
    model.reply = "data:image/png;base64,iVBORw0KGgo"
    res = client.post("/api/chat", json={"question": "Hi"})
    assert res.status_code == 502


def test_chat_model_error(client, model):
    model.reply = ModelError()
    res = client.post("/api/chat", json={"question": "Hi"})
    assert res.status_code == 502
    assert res.json() == {"error": "model request failed"}


def test_chat_without_model(client, unconfigured):
    res = client.post("/api/chat", json={"question": "Hi"})
    assert res.status_code == 503


def test_unknown_route_uses_error_shape(client):
    res = client.get("/nope")
    assert res.status_code == 404
    assert res.json() == {"error": "Not Found"}


# /revive-app.apk


class FakeUpstream:
    headers = {"Content-Length": "6"}

    def raise_for_status(self):
        pass

    def iter_content(self, chunk_size):
        yield b"apk"
        yield b"!!!"

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        pass


def test_apk_downloads_as_revive_app(client, monkeypatch):
    monkeypatch.setattr("app.main.requests.get", lambda *a, **k: FakeUpstream())
    r = client.get("/revive-app.apk")
    assert r.status_code == 200
    assert r.content == b"apk!!!"
    assert r.headers["content-disposition"] == 'attachment; filename="revive-app.apk"'
    assert r.headers["content-type"] == "application/vnd.android.package-archive"


def test_apk_unavailable(client, monkeypatch):
    import requests

    def fail(*a, **k):
        raise requests.ConnectionError

    monkeypatch.setattr("app.main.requests.get", fail)
    r = client.get("/revive-app.apk")
    assert r.status_code == 502
    assert "error" in r.json()
