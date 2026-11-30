"""Humsafar (v2) — FastAPI app serving the API + built SPA on a single port."""
from __future__ import annotations

from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend import ai as ai_service
from backend.storage import (
    UPLOADS,
    anniversary_stats,
    clear_all,
    delete_photo,
    enrich,
    ensure_dirs,
    load_config,
    save_config,
    save_music,
    save_photo,
)

V2_ROOT = Path(__file__).resolve().parent.parent
PROJECT_ROOT = V2_ROOT.parent
for candidate in (V2_ROOT / ".env", PROJECT_ROOT / ".env"):
    if candidate.exists():
        load_dotenv(candidate)

DIST = V2_ROOT / "frontend" / "dist"

ensure_dirs()

app = FastAPI(title="Humsafar — Anniversary Surprise (v2)", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.mount("/uploads", StaticFiles(directory=str(UPLOADS)), name="uploads")


class MusicPayload(BaseModel):
    source: str = Field(pattern="^(none|youtube|local)$")
    youtube_url: str = ""
    title: str = ""


class ConfigPayload(BaseModel):
    partner1: str = Field(min_length=1, max_length=80)
    partner2: str = Field(min_length=1, max_length=80)
    anniversary_date: str = Field(min_length=8, max_length=10)
    title: str = Field(default="", max_length=120)
    message: str = Field(default="", max_length=3000)
    reasons: list[str] = Field(default_factory=list, max_length=12)
    theme: str = Field(default="aurora", max_length=20)
    music: MusicPayload | None = None


class WriteMessagePayload(BaseModel):
    style: Literal["shayari", "poem", "cute", "romantic", "letter", "improve", "reasons"] = "romantic"
    language: Literal["english", "hindi", "hinglish", "urdu"] = "english"
    partner1: str = ""
    partner2: str = ""
    anniversary_date: str = ""
    notes: str = Field(default="", max_length=800)
    draft: str = Field(default="", max_length=3000)


@app.get("/api/health")
def health():
    return {"ok": True, "app": "humsafar", "ai": ai_service.ai_status()}


@app.get("/api/ai/status")
def ai_status():
    return ai_service.ai_status()


@app.post("/api/ai/write-message")
def ai_write_message(payload: WriteMessagePayload):
    if not ai_service.get_settings().configured:
        raise HTTPException(503, "Azure OpenAI is not configured. Add AZURE_OPENAI_* to .env")
    config = load_config()
    partner1 = (payload.partner1 or config.get("partner1") or "").strip()
    partner2 = (payload.partner2 or config.get("partner2") or "").strip()
    date = (payload.anniversary_date or config.get("anniversary_date") or "").strip()
    years = anniversary_stats(date).get("years")
    try:
        text = ai_service.write_message(
            style=payload.style,
            language=payload.language,
            partner1=partner1,
            partner2=partner2,
            years=years,
            anniversary_date=date,
            notes=payload.notes,
            draft=payload.draft,
        )
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(502, f"AI request failed: {exc}") from exc
    return {"text": text, "style": payload.style, "language": payload.language}


@app.get("/api/config")
def get_config():
    return enrich(load_config())


@app.post("/api/config")
def update_config(payload: ConfigPayload):
    config = load_config()
    config["partner1"] = payload.partner1.strip()
    config["partner2"] = payload.partner2.strip()
    config["anniversary_date"] = payload.anniversary_date.strip()
    config["title"] = payload.title.strip()
    config["message"] = payload.message.strip()
    config["reasons"] = [r.strip() for r in payload.reasons if r and r.strip()][:12]
    config["theme"] = payload.theme.strip() or "aurora"

    if payload.music is not None:
        music = dict(config.get("music") or {})
        music["source"] = payload.music.source
        if payload.music.source == "youtube":
            music["youtube_url"] = payload.music.youtube_url.strip()
            music["title"] = payload.music.title.strip() or "YouTube"
        elif payload.music.source == "none":
            music["youtube_url"] = ""
            music["title"] = ""
        elif payload.music.source == "local" and payload.music.title:
            music["title"] = payload.music.title.strip()
        config["music"] = music

    save_config(config)
    return enrich(load_config())


@app.post("/api/photos")
async def upload_photos(
    files: list[UploadFile] = File(...),
    captions: list[str] | None = Form(None),
):
    if not files:
        raise HTTPException(400, "No files uploaded")
    saved = []
    for i, f in enumerate(files):
        content = await f.read()
        if not content:
            continue
        caption = captions[i] if captions and i < len(captions) else ""
        saved.append(save_photo(f.filename or "photo.jpg", content, caption))
    return {"photos": saved, "config": enrich(load_config())}


@app.delete("/api/photos/{photo_id}")
def remove_photo(photo_id: str):
    if not delete_photo(photo_id):
        raise HTTPException(404, "Photo not found")
    return enrich(load_config())


@app.patch("/api/photos/{photo_id}/caption")
async def update_caption(photo_id: str, caption: str = Form("")):
    config = load_config()
    photos = config.get("photos") or []
    for p in photos:
        if p.get("id") == photo_id:
            p["caption"] = caption.strip()
            break
    else:
        raise HTTPException(404, "Photo not found")
    config["photos"] = photos
    save_config(config)
    return enrich(load_config())


@app.post("/api/music")
async def upload_music(file: UploadFile = File(...)):
    content = await file.read()
    if not content:
        raise HTTPException(400, "Empty file")
    result = save_music(file.filename or "track.mp3", content)
    return {"music": result, "config": enrich(load_config())}


@app.post("/api/reset")
def reset():
    return enrich(clear_all())


def _spa_index():
    index = DIST / "index.html"
    if not index.exists():
        raise HTTPException(503, "Frontend not built. Run: python run.py")
    return FileResponse(index)


@app.get("/")
def root():
    return _spa_index()


@app.get("/{full_path:path}")
def spa_fallback(full_path: str):
    if full_path.startswith(("api/", "uploads/")):
        raise HTTPException(404)
    candidate = DIST / full_path
    if candidate.is_file():
        return FileResponse(candidate)
    return _spa_index()
