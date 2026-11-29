import io

import pytest
from PIL import Image

from app import images
from app.images import MAX_MODEL_BYTES, prepare_image


def encode(img: Image.Image, fmt: str, **options) -> bytes:
    out = io.BytesIO()
    img.save(out, fmt, **options)
    return out.getvalue()


def open_image(data: bytes) -> Image.Image:
    return Image.open(io.BytesIO(data))


@pytest.mark.parametrize(
    "size, expected",
    [
        ((5000, 3000), (3780, 2268)),  # landscape, height is the limit
        ((8000, 2268), (4032, 1143)),  # very wide, width is the limit
        ((3000, 5000), (2268, 3780)),  # portrait gets the limit turned sideways
        ((4032, 2268), (4032, 2268)),  # exactly at the limit
        ((640, 480), (640, 480)),  # small photos aren't enlarged
    ],
)
def test_resizes_to_fit(size, expected, monkeypatch):
    # Only the 4032 x 2268 limit here; the byte limit has its own test below.
    monkeypatch.setattr(images, "MAX_MODEL_BYTES", 10**9)
    data = prepare_image(encode(Image.new("RGB", size), "JPEG"), "image/jpeg")
    assert open_image(data).size == expected


@pytest.mark.parametrize(
    "mime_type, fmt, mode",
    [
        ("image/jpeg", "JPEG", "RGB"),
        ("image/png", "PNG", "RGBA"),
        ("image/webp", "WEBP", "RGBA"),
        ("image/png", "PNG", "P"),
    ],
)
def test_keeps_format(mime_type, fmt, mode):
    data = prepare_image(encode(Image.new(mode, (50, 40)), fmt), mime_type)
    assert open_image(data).format == fmt


def test_turns_phone_photos_upright():
    img = Image.new("RGB", (400, 300))
    exif = img.getexif()
    exif[0x0112] = 6  # stored sideways; should be rotated 90°
    data = prepare_image(encode(img, "JPEG", exif=exif), "image/jpeg")
    assert open_image(data).size == (300, 400)


def test_strips_metadata():
    img = Image.new("RGB", (100, 100))
    exif = img.getexif()
    exif[0x010F] = "PhoneMaker"
    exif[0x8825] = {2: (33.0, 26.0, 0.0)}  # GPS latitude
    data = prepare_image(encode(img, "JPEG", exif=exif), "image/jpeg")
    assert len(open_image(data).getexif()) == 0


def test_rejects_unreadable_image():
    with pytest.raises(ValueError):
        prepare_image(b"\xff\xd8\xff" + b"\x00" * 50, "image/jpeg")


@pytest.mark.parametrize("mime_type, fmt", [("image/jpeg", "JPEG"), ("image/png", "PNG"), ("image/webp", "WEBP")])
def test_shrinks_detailed_photos_to_fit_the_model(mime_type, fmt):
    # Noise compresses badly, like a real photo: several MB at full size.
    img = Image.effect_noise((4032, 2268), 60).convert("RGB")
    data = prepare_image(encode(img, fmt), mime_type)
    out = open_image(data)
    assert len(data) <= MAX_MODEL_BYTES
    assert out.format == fmt
    assert out.width / out.height == pytest.approx(4032 / 2268, rel=0.02)  # shape kept
