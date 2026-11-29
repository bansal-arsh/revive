"""Gets photos ready before they're sent to the model."""

import io

from PIL import Image, ImageOps

# Longest side × shortest side. Portrait photos get the same limit turned sideways.
MAX_SIZE = (4032, 2268)

FORMATS = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}

# Largest photo sent to the model, in bytes. SPUR's vision tier counts the base64
# image as text and allows 32,768 tokens for the whole request (about 3 bytes of
# image per token), so a phone photo of a few MB fails with "exceeds this tier's
# context window" (a 502 here). 80 KB leaves room for the prompt and the reply.
# Raise it if the model tier changes.
MAX_MODEL_BYTES = 80_000
MIN_QUALITY = 60
MIN_SIDE = 64


def prepare_image(image: bytes, mime_type: str) -> bytes:
    """Turn the photo the right way up, shrink it to fit MAX_SIZE and MAX_MODEL_BYTES, and re-encode it.

    Re-encoding drops metadata such as the phone's GPS location.
    Raise ValueError if the image can't be read.
    """
    try:
        with Image.open(io.BytesIO(image)) as original:
            img = ImageOps.exif_transpose(original)
    except (OSError, Image.DecompressionBombError):
        raise ValueError("could not be read as an image") from None

    long_side, short_side = MAX_SIZE
    box = (long_side, short_side) if img.width >= img.height else (short_side, long_side)
    img.thumbnail(box, Image.Resampling.LANCZOS)

    fmt = FORMATS[mime_type]
    if fmt == "JPEG" and img.mode not in ("RGB", "L"):
        img = img.convert("RGB")
    elif fmt == "WEBP" and img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGBA")

    # Then make it small enough for the model: first lower the quality, then the size.
    quality = 90
    out = encode(img, fmt, quality)
    while len(out) > MAX_MODEL_BYTES and min(img.size) > MIN_SIDE:
        if fmt != "PNG" and quality > MIN_QUALITY:
            quality -= 15
        else:
            img = img.resize((max(1, round(img.width * 0.8)), max(1, round(img.height * 0.8))), Image.Resampling.LANCZOS)
        out = encode(img, fmt, quality)
    return out


def encode(img: Image.Image, fmt: str, quality: int) -> bytes:
    out = io.BytesIO()
    img.save(out, fmt, quality=quality)
    return out.getvalue()
