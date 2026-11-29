"""Gets photos ready before they're sent to the model."""

import io

from PIL import Image, ImageOps

# Longest side × shortest side. Portrait photos get the same limit turned sideways.
MAX_SIZE = (4032, 2268)

FORMATS = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}


def prepare_image(image: bytes, mime_type: str) -> bytes:
    """Turn the photo the right way up, shrink it to fit MAX_SIZE and re-encode it.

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

    out = io.BytesIO()
    img.save(out, fmt, quality=90)
    return out.getvalue()
