"""Checks that keep images out of chat and make sure uploaded photos are real images."""

import base64
import binascii
import re

MAX_IMAGE_BYTES = 5 * 1024 * 1024

# Longest base64 string that can decode to MAX_IMAGE_BYTES.
MAX_IMAGE_BASE64_CHARS = -(-MAX_IMAGE_BYTES // 3) * 4

# data: URIs such as "data:image/png;base64,..." or "data:video/mp4,...".
DATA_URI = re.compile(r"data:\s*[a-z]+/[a-z0-9.+-]+\s*[;,]", re.IGNORECASE)

# A long unbroken run of base64 characters is almost certainly encoded media,
# not something a person typed.
BASE64_RUN = re.compile(r"[A-Za-z0-9+/_-]{200,}={0,2}")

# First bytes of each allowed image type.
SIGNATURES = {
    "image/jpeg": lambda b: b.startswith(b"\xff\xd8\xff"),
    "image/png": lambda b: b.startswith(b"\x89PNG\r\n\x1a\n"),
    "image/webp": lambda b: b[:4] == b"RIFF" and b[8:12] == b"WEBP",
}


def check_text_only(text: str) -> str:
    """Raise ValueError if the text contains embedded media."""
    if DATA_URI.search(text):
        raise ValueError("must be plain text; data: URIs are not allowed")
    if BASE64_RUN.search(text):
        raise ValueError("must be plain text; encoded data is not allowed")
    return text


def decode_image(data: str, mime_type: str) -> bytes:
    """Decode a base64 image and check its size and type. Raise ValueError if invalid."""
    if len(data) > MAX_IMAGE_BASE64_CHARS:
        raise ValueError("image must be 5 MB or smaller")
    try:
        image = base64.b64decode(data, validate=True)
    except (binascii.Error, ValueError):
        raise ValueError("image must be valid base64") from None
    if not image:
        raise ValueError("image is empty")
    if len(image) > MAX_IMAGE_BYTES:
        raise ValueError("image must be 5 MB or smaller")
    if not SIGNATURES[mime_type](image):
        raise ValueError(f"image is not a valid {mime_type} file")
    return image
