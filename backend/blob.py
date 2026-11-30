"""Minimal Vercel Blob REST client (api-version 7).

Used only when BLOB_READ_WRITE_TOKEN is present (i.e. on the deployed Vercel
app). It gives persistent, publicly-served storage for photos, the optional
local music file, and the config JSON — which the serverless /tmp filesystem
cannot provide (it is per-instance and ephemeral).

Consistency note: overwriting a fixed pathname serves stale content on the CDN
for a while, so config is written as a fresh unique object each time and the
newest is found via the LIST API (which is immediately consistent). Photos are
immutable objects, so they have no such issue.
"""
from __future__ import annotations

import os

import httpx

_API = "https://blob.vercel-storage.com"
_V = "7"


def _token() -> str:
    return os.getenv("BLOB_READ_WRITE_TOKEN") or ""


def enabled() -> bool:
    return bool(_token())


def _headers(extra: dict | None = None) -> dict:
    h = {"authorization": f"Bearer {_token()}", "x-api-version": _V}
    if extra:
        h.update(extra)
    return h


def put(pathname: str, data: bytes, content_type: str, add_suffix: bool = True) -> dict:
    """Upload bytes; returns the blob metadata incl. the public `url`."""
    h = _headers(
        {
            "x-content-type": content_type,
            "x-add-random-suffix": "1" if add_suffix else "0",
        }
    )
    r = httpx.put(f"{_API}/{pathname}", content=data, headers=h, timeout=60)
    r.raise_for_status()
    return r.json()


def list_prefix(prefix: str) -> list[dict]:
    r = httpx.get(_API, params={"prefix": prefix, "limit": 1000}, headers=_headers(), timeout=30)
    r.raise_for_status()
    return r.json().get("blobs", [])


def delete(urls: list[str]) -> None:
    urls = [u for u in urls if u]
    if not urls:
        return
    httpx.post(f"{_API}/delete", json={"urls": urls}, headers=_headers(), timeout=30)


def download_bytes(url: str) -> bytes | None:
    r = httpx.get(url, timeout=30)
    return r.content if r.status_code == 200 else None


def newest(prefix: str) -> dict | None:
    """Return the most recently uploaded blob under a prefix (or None)."""
    blobs = list_prefix(prefix)
    if not blobs:
        return None
    blobs.sort(key=lambda b: (b.get("uploadedAt", ""), b.get("pathname", "")), reverse=True)
    return blobs[0]
