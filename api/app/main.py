"""Revive AI camera API, which also serves the website in public/.

Run locally from the api folder:
    uvicorn app.main:app --reload
"""

import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

from app.images import prepare_image
from app.model import Model, ModelError, ModelNotConfigured, get_model
from app.schemas import ChatRequest, ChatResponse, Message, Observation, ObserveRequest
from app.validation import check_text_only, decode_image

load_dotenv()

# The website (public/ at the repo root), served at / next to the API.
PUBLIC_DIR = Path(__file__).resolve().parents[2] / "public"
# The Android app (app/revive.apk, stored with Git LFS), offered by the "Get the app" button.
APK_PATH = Path(__file__).resolve().parents[2] / "app" / "revive.apk"

app = FastAPI(title="Revive API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def no_stale_site(request: Request, call_next):
    # Make browsers check for a new version of the site's pages and scripts on every visit,
    # so changes show up without a hard refresh.
    response = await call_next(request)
    if request.method == "GET" and not request.url.path.startswith("/api/") and request.url.path != "/revive.apk":
        response.headers["Cache-Control"] = "no-cache"
    return response


def error(status: int, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": message})


@app.exception_handler(RequestValidationError)
def handle_validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0]
    field = ".".join(str(part) for part in first["loc"] if part != "body")
    message = first["msg"].removeprefix("Value error, ")
    return error(400, f"{field}: {message}" if field else message)


@app.exception_handler(HTTPException)
def handle_http_error(request: Request, exc: HTTPException) -> JSONResponse:
    return error(exc.status_code, exc.detail)


@app.exception_handler(ModelNotConfigured)
def handle_model_not_configured(request: Request, exc: ModelNotConfigured) -> JSONResponse:
    return error(503, "model not configured")


@app.exception_handler(ModelError)
def handle_model_error(request: Request, exc: ModelError) -> JSONResponse:
    return error(502, "model request failed")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/observe")
def observe(body: ObserveRequest, model: Model = Depends(get_model)) -> Observation:
    try:
        image = prepare_image(decode_image(body.image, body.mime_type), body.mime_type)
    except ValueError as exc:
        return error(400, f"image: {exc}")
    return model.observe(image, body.mime_type)


@app.post("/api/chat")
def chat(body: ChatRequest, model: Model = Depends(get_model)) -> ChatResponse:
    history = [*body.history, Message(role="user", content=body.question)]
    reply = model.chat(history)
    try:
        check_text_only(reply)
    except ValueError:
        raise ModelError from None
    return ChatResponse(history=[*history, Message(role="assistant", content=reply)])


@app.get("/revive.apk", include_in_schema=False)
def download_apk() -> FileResponse:
    # A Git LFS pointer (repo cloned without the real file) is tiny; don't serve that.
    if not APK_PATH.is_file() or APK_PATH.stat().st_size < 1_000_000:
        raise HTTPException(status_code=404, detail="The app download isn't available right now.")
    return FileResponse(APK_PATH, media_type="application/vnd.android.package-archive", filename="revive.apk")


# Mounted last so /health and /api/* take priority over the website's files.
if PUBLIC_DIR.is_dir():
    app.mount("/", StaticFiles(directory=PUBLIC_DIR, html=True), name="site")
