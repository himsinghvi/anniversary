"""Config + upload persistence for Humsafar (v2).

Two backends, chosen automatically:

* Local / self-hosted -> the filesystem under v2/data and v2/uploads.
* Deployed on Vercel (BLOB_READ_WRITE_TOKEN present) -> Vercel Blob, because the
  serverless filesystem is per-instance and ephemeral. Photos, the optional
  local music file, and the config JSON all live in Blob so they persist and
  are served from real public URLs.

This never touches the v1 folders.
"""
from __future__ import annotations

import json
import os
import shutil
import time
import uuid
from datetime import date, datetime
from pathlib import Path
from typing import Any

from backend import blob

REPO_ROOT = Path(__file__).resolve().parent.parent  # -> v2/

IS_SERVERLESS = bool(
    os.getenv("VERCEL") or os.getenv("VERCEL_ENV") or os.getenv("AWS_LAMBDA_FUNCTION_NAME")
)
BASE = Path(
    os.getenv("HUMSAFAR_DATA_DIR") or ("/tmp/humsafar" if IS_SERVERLESS else str(REPO_ROOT))
)

DATA_DIR = BASE / "data"
UPLOADS = BASE / "uploads"
PHOTOS_DIR = UPLOADS / "photos"
MUSIC_DIR = UPLOADS / "music"
CONFIG_PATH = DATA_DIR / "config.json"

# Read-only, committed-in-repo seed used to populate a fresh writable BASE
# (filesystem backend only).
SEED_CONFIG = REPO_ROOT / "data" / "config.json"
SEED_UPLOADS = REPO_ROOT / "uploads"

# Blob pathnames.
CONFIG_PREFIX = "humsafar/config-"
PHOTO_PREFIX = "humsafar/photos/"
MUSIC_PREFIX = "humsafar/music/"

IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic"}
AUDIO_EXT = {".mp3", ".m4a", ".wav", ".ogg", ".aac", ".webm", ".flac"}
MIME = {
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
    ".webp": "image/webp", ".gif": "image/gif", ".heic": "image/heic",
    ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav",
    ".ogg": "audio/ogg", ".aac": "audio/aac", ".webm": "audio/webm", ".flac": "audio/flac",
}

DEFAULT_CONFIG: dict[str, Any] = {
    "partner1": "",
    "partner2": "",
    "anniversary_date": "",
    "title": "",
    "message": "",
    "reasons": [],
    "theme": "aurora",
    "music": {
        "source": "none",        # none | youtube | local
        "youtube_url": "",
        "local_filename": "",
        "url": "",               # absolute URL when stored in Blob
        "title": "",
    },
    "photos": [],                # [{id, filename, caption, url}]
    "updated_at": None,
}


def _now() -> str:
    return datetime.utcnow().isoformat() + "Z"


def _mime(ext: str) -> str:
    return MIME.get(ext.lower(), "application/octet-stream")


def _merge(data: dict[str, Any]) -> dict[str, Any]:
    merged = DEFAULT_CONFIG.copy()
    merged.update(data or {})
    music = DEFAULT_CONFIG["music"].copy()
    music.update((data or {}).get("music") or {})
    merged["music"] = music
    merged["reasons"] = list((data or {}).get("reasons") or [])
    merged["photos"] = list((data or {}).get("photos") or [])
    return merged


# --------------------------------------------------------------------------- #
# Filesystem helpers (local backend)
# --------------------------------------------------------------------------- #
def ensure_dirs() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    PHOTOS_DIR.mkdir(parents=True, exist_ok=True)
    MUSIC_DIR.mkdir(parents=True, exist_ok=True)
    if blob.enabled() or CONFIG_PATH.exists():
        return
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
            pass
    with CONFIG_PATH.open("w", encoding="utf-8") as f:
        json.dump({**DEFAULT_CONFIG.copy(), "updated_at": _now()}, f, indent=2, ensure_ascii=False)


# --------------------------------------------------------------------------- #
# Blob helpers (deployed backend)
# --------------------------------------------------------------------------- #
def _blob_load() -> dict[str, Any]:
    newest = blob.newest(CONFIG_PREFIX)
    if not newest:
        return DEFAULT_CONFIG.copy()
    raw = blob.download_bytes(newest["url"])
    if not raw:
        return DEFAULT_CONFIG.copy()
    try:
        return json.loads(raw.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return DEFAULT_CONFIG.copy()


def _blob_save(config: dict[str, Any]) -> None:
    data = json.dumps(config, ensure_ascii=False).encode("utf-8")
    # Unique object each write -> avoids the CDN read-after-overwrite staleness.
    res = blob.put(f"{CONFIG_PREFIX}{time.time_ns()}.json", data, "application/json", add_suffix=True)
    keep = res.get("url")
    stale = [b["url"] for b in blob.list_prefix(CONFIG_PREFIX) if b.get("url") != keep]
    blob.delete(stale)


# --------------------------------------------------------------------------- #
# Public config API
# --------------------------------------------------------------------------- #
def load_config() -> dict[str, Any]:
    if blob.enabled():
        return _merge(_blob_load())
    ensure_dirs()
    with CONFIG_PATH.open("r", encoding="utf-8") as f:
        return _merge(json.load(f))


def save_config(config: dict[str, Any]) -> dict[str, Any]:
    config = {**config, "updated_at": _now()}
    if blob.enabled():
        _blob_save(config)
        return config
    ensure_dirs()
    with CONFIG_PATH.open("w", encoding="utf-8") as f:
        json.dump(config, f, indent=2, ensure_ascii=False)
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

    try:
        nxt = start.replace(year=today.year)
    except ValueError:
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
    out.update(anniversary_stats(config.get("anniversary_date", "")))
    out["photo_count"] = len(config.get("photos") or [])
    out["ready"] = bool(
        config.get("partner1") and config.get("partner2") and config.get("anniversary_date")
    )
    return out


# --------------------------------------------------------------------------- #
# Photos
# --------------------------------------------------------------------------- #
def save_photo(file_name: str, content: bytes, caption: str = "") -> dict[str, Any]:
    ext = Path(file_name).suffix.lower()
    if ext not in IMAGE_EXT:
        ext = ".jpg"
    photo_id = uuid.uuid4().hex[:12]
    stored = f"{photo_id}{ext}"

    if blob.enabled():
        res = blob.put(f"{PHOTO_PREFIX}{stored}", content, _mime(ext), add_suffix=False)
        url = res["url"]
    else:
        ensure_dirs()
        (PHOTOS_DIR / stored).write_bytes(content)
        url = f"/uploads/photos/{stored}"

    config = load_config()
    entry = {
        "id": photo_id,
        "filename": stored,
        "original_name": file_name,
        "caption": caption,
        "url": url,
    }
    config["photos"] = list(config.get("photos") or []) + [entry]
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

    if blob.enabled():
        if str(found.get("url", "")).startswith("http"):
            blob.delete([found["url"]])
    else:
        path = PHOTOS_DIR / found["filename"]
        if path.exists():
            path.unlink()

    config["photos"] = remaining
    save_config(config)
    return True


# --------------------------------------------------------------------------- #
# Music (optional local file)
# --------------------------------------------------------------------------- #
def save_music(file_name: str, content: bytes) -> dict[str, Any]:
    ext = Path(file_name).suffix.lower()
    if ext not in AUDIO_EXT:
        ext = ".mp3"
    title = Path(file_name).stem

    if blob.enabled():
        old = [b["url"] for b in blob.list_prefix(MUSIC_PREFIX)]
        blob.delete(old)
        stored = f"{uuid.uuid4().hex[:12]}{ext}"
        res = blob.put(f"{MUSIC_PREFIX}{stored}", content, _mime(ext), add_suffix=False)
        url = res["url"]
        local_filename = ""
    else:
        ensure_dirs()
        for o in MUSIC_DIR.iterdir():
            if o.is_file():
                o.unlink()
        stored = f"track{ext}"
        (MUSIC_DIR / stored).write_bytes(content)
        url = f"/uploads/music/{stored}"
        local_filename = stored

    config = load_config()
    config["music"] = {
        "source": "local",
        "youtube_url": "",
        "local_filename": local_filename,
        "url": url,
        "title": title,
    }
    save_config(config)
    return {"source": "local", "title": title, "url": url}


def clear_all() -> dict[str, Any]:
    if blob.enabled():
        for prefix in (PHOTO_PREFIX, MUSIC_PREFIX, CONFIG_PREFIX):
            blob.delete([b["url"] for b in blob.list_prefix(prefix)])
    else:
        ensure_dirs()
        for folder in (PHOTOS_DIR, MUSIC_DIR):
            if folder.exists():
                shutil.rmtree(folder)
            folder.mkdir(parents=True, exist_ok=True)
    return save_config(DEFAULT_CONFIG.copy())
