"""Config + upload persistence for Humsafar (v2).

Self-contained: all data lives under v2/data and v2/uploads so this app never
touches the v1 folders.
"""
from __future__ import annotations

import json
import os
import shutil
import uuid
from datetime import date, datetime
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent  # -> v2/

# On serverless hosts (Vercel/Lambda) the bundled filesystem is read-only; only
# /tmp is writable (and ephemeral per instance). So writes go to a writable BASE
# while reads are seeded from the committed data/ + uploads/ in the repo. The
# intended production flow is: configure locally -> commit data/config.json and
# uploads/ -> deploy (the live site then reads them). An override env var is
# also honoured for custom hosting.
IS_SERVERLESS = bool(
    os.getenv("VERCEL")
    or os.getenv("VERCEL_ENV")
    or os.getenv("AWS_LAMBDA_FUNCTION_NAME")
)
BASE = Path(
    os.getenv("HUMSAFAR_DATA_DIR")
    or ("/tmp/humsafar" if IS_SERVERLESS else str(REPO_ROOT))
)

DATA_DIR = BASE / "data"
UPLOADS = BASE / "uploads"
PHOTOS_DIR = UPLOADS / "photos"
MUSIC_DIR = UPLOADS / "music"
CONFIG_PATH = DATA_DIR / "config.json"

# Read-only, committed-in-repo seed used to populate a fresh writable BASE.
SEED_CONFIG = REPO_ROOT / "data" / "config.json"
SEED_UPLOADS = REPO_ROOT / "uploads"

DEFAULT_CONFIG: dict[str, Any] = {
    "partner1": "",            # the one making the surprise
    "partner2": "",            # the beloved
    "anniversary_date": "",    # YYYY-MM-DD (the day it all began)
    "title": "",               # optional custom hero title
    "message": "",             # the love letter shown at the finale
    "reasons": [],             # list of short "reasons I love you" lines
    "theme": "aurora",         # visual theme hint: aurora | rose | midnight | sunset
    "music": {
        "source": "none",      # none | youtube | local
        "youtube_url": "",
        "local_filename": "",
        "title": "",
    },
    "photos": [],              # [{id, filename, caption, url}]
    "updated_at": None,
}


def ensure_dirs() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    PHOTOS_DIR.mkdir(parents=True, exist_ok=True)
    MUSIC_DIR.mkdir(parents=True, exist_ok=True)
    if CONFIG_PATH.exists():
        return
    # Seed a fresh writable BASE from the committed repo data when running on a
    # serverless host; otherwise just create a default config.
    if BASE != REPO_ROOT and SEED_CONFIG.exists():
        try:
            shutil.copyfile(SEED_CONFIG, CONFIG_PATH)
            for sub in ("photos", "music"):
                src = SEED_UPLOADS / sub
                if src.is_dir():
                    for f in src.iterdir():
                        if f.is_file() and f.name != ".gitkeep":
                            shutil.copyfile(f, UPLOADS / sub / f.name)
            return
        except OSError:
            pass  # fall through to a default config
    _write({**DEFAULT_CONFIG.copy(), "updated_at": _now()})


def _now() -> str:
    return datetime.utcnow().isoformat() + "Z"


def _write(config: dict[str, Any]) -> None:
    with CONFIG_PATH.open("w", encoding="utf-8") as f:
        json.dump(config, f, indent=2, ensure_ascii=False)


def load_config() -> dict[str, Any]:
    ensure_dirs()
    with CONFIG_PATH.open("r", encoding="utf-8") as f:
        data = json.load(f)
    merged = DEFAULT_CONFIG.copy()
    merged.update(data)
    music = DEFAULT_CONFIG["music"].copy()
    music.update(data.get("music") or {})
    merged["music"] = music
    merged["reasons"] = list(data.get("reasons") or [])
    merged["photos"] = list(data.get("photos") or [])
    return merged


def save_config(config: dict[str, Any]) -> dict[str, Any]:
    ensure_dirs()
    config = {**config, "updated_at": _now()}
    _write(config)
    return config


def anniversary_stats(anniversary_date: str, on: date | None = None) -> dict[str, Any]:
    """Return years / days together and the next-anniversary countdown."""
    if not anniversary_date:
        return {"years": None, "days": None, "next_in_days": None}
    try:
        start = date.fromisoformat(anniversary_date)
    except ValueError:
        return {"years": None, "days": None, "next_in_days": None}

    today = on or date.today()
    years = today.year - start.year
    if (today.month, today.day) < (start.month, start.day):
        years -= 1
    years = max(years, 0)

    days = (today - start).days

    # next anniversary
    try:
        nxt = start.replace(year=today.year)
    except ValueError:  # Feb 29 edge case
        nxt = start.replace(year=today.year, day=28)
    if nxt < today:
        try:
            nxt = start.replace(year=today.year + 1)
        except ValueError:
            nxt = start.replace(year=today.year + 1, day=28)
    next_in_days = (nxt - today).days

    return {"years": years, "days": max(days, 0), "next_in_days": next_in_days}


def enrich(config: dict[str, Any]) -> dict[str, Any]:
    out = dict(config)
    stats = anniversary_stats(config.get("anniversary_date", ""))
    out.update(stats)
    out["photo_count"] = len(config.get("photos") or [])
    out["ready"] = bool(
        config.get("partner1")
        and config.get("partner2")
        and config.get("anniversary_date")
    )
    return out


def save_photo(file_name: str, content: bytes, caption: str = "") -> dict[str, Any]:
    ensure_dirs()
    ext = Path(file_name).suffix.lower() or ".jpg"
    if ext not in {".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic"}:
        ext = ".jpg"
    photo_id = uuid.uuid4().hex[:12]
    stored = f"{photo_id}{ext}"
    (PHOTOS_DIR / stored).write_bytes(content)

    config = load_config()
    entry = {
        "id": photo_id,
        "filename": stored,
        "original_name": file_name,
        "caption": caption,
        "url": f"/uploads/photos/{stored}",
    }
    photos = list(config.get("photos") or [])
    photos.append(entry)
    config["photos"] = photos
    save_config(config)
    return entry


def delete_photo(photo_id: str) -> bool:
    config = load_config()
    photos = list(config.get("photos") or [])
    found, remaining = None, []
    for p in photos:
        if p.get("id") == photo_id:
            found = p
        else:
            remaining.append(p)
    if not found:
        return False
    path = PHOTOS_DIR / found["filename"]
    if path.exists():
        path.unlink()
    config["photos"] = remaining
    save_config(config)
    return True


def save_music(file_name: str, content: bytes) -> dict[str, Any]:
    ensure_dirs()
    for old in MUSIC_DIR.iterdir():
        if old.is_file():
            old.unlink()
    ext = Path(file_name).suffix.lower() or ".mp3"
    if ext not in {".mp3", ".m4a", ".wav", ".ogg", ".aac", ".webm", ".flac"}:
        ext = ".mp3"
    stored = f"track{ext}"
    (MUSIC_DIR / stored).write_bytes(content)

    config = load_config()
    config["music"] = {
        "source": "local",
        "youtube_url": "",
        "local_filename": stored,
        "title": Path(file_name).stem,
    }
    save_config(config)
    return {"source": "local", "title": Path(file_name).stem, "url": f"/uploads/music/{stored}"}


def clear_all() -> dict[str, Any]:
    ensure_dirs()
    for folder in (PHOTOS_DIR, MUSIC_DIR):
        if folder.exists():
            shutil.rmtree(folder)
        folder.mkdir(parents=True, exist_ok=True)
    return save_config(DEFAULT_CONFIG.copy())
