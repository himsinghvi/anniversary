"""Azure OpenAI helper for Humsafar (v2).

Reuses the same AZURE_OPENAI_* values as the rest of the project (loaded from
the shared .env one level above v2/). Used to help the sender write the love
letter, generate shayari/notes, and brainstorm "reasons I love you" lines.
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

from dotenv import load_dotenv

# Shared project .env lives at the repo root (parent of v2/).
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
V2_ROOT = Path(__file__).resolve().parent.parent
for candidate in (V2_ROOT / ".env", PROJECT_ROOT / ".env"):
    if candidate.exists():
        load_dotenv(candidate)

MessageStyle = Literal["shayari", "poem", "cute", "romantic", "letter", "improve", "reasons"]
Language = Literal["english", "hindi", "hinglish", "urdu"]

STYLE_GUIDES: dict[str, str] = {
    "shayari": (
        "Write a short romantic shayari (4-8 lines) with warm imagery and gentle "
        "cadence. Heartfelt and indigenous, never a Bollywood parody."
    ),
    "poem": (
        "Write a short romantic poem (6-12 lines) for an anniversary page. "
        "Intimate, specific, lyrical; avoid clichés like 'you complete me'."
    ),
    "cute": (
        "Write a cute, playful anniversary note (3-6 short sentences) full of "
        "soft humour and everyday tenderness."
    ),
    "romantic": (
        "Write a sincere romantic message (one paragraph, 80-140 words). "
        "Deep feeling, no melodrama."
    ),
    "letter": (
        "Write a short love letter (2-3 short paragraphs) as if whispered on "
        "their anniversary night."
    ),
    "improve": (
        "Improve and polish the user's draft while keeping their voice and "
        "meaning. Warmer and clearer; invent no false memories."
    ),
    "reasons": (
        "List 6 short 'reasons I love you' lines, each under 12 words, one per "
        "line, no numbering, no bullets. Specific and tender."
    ),
}


@dataclass(frozen=True)
class AzureSettings:
    endpoint: str
    api_key: str
    deployment: str
    api_version: str

    @property
    def configured(self) -> bool:
        return bool(self.endpoint and self.api_key and self.deployment)


def get_settings() -> AzureSettings:
    return AzureSettings(
        endpoint=(os.getenv("AZURE_OPENAI_ENDPOINT") or "").rstrip("/"),
        api_key=os.getenv("AZURE_OPENAI_API_KEY") or "",
        deployment=os.getenv("AZURE_OPENAI_DEPLOYMENT")
        or os.getenv("AZURE_OPENAI_DEPLOYMENT_NAME")
        or "",
        api_version=os.getenv("AZURE_OPENAI_API_VERSION") or "2024-08-01-preview",
    )


def ai_status() -> dict[str, Any]:
    s = get_settings()
    return {
        "configured": s.configured,
        "provider": "azure_openai",
        "deployment": s.deployment if s.configured else None,
        "capabilities": ["write_message", "reasons", "complete"],
    }


@lru_cache(maxsize=1)
def _client():
    s = get_settings()
    if not s.configured:
        raise RuntimeError("Azure OpenAI is not configured. Set AZURE_OPENAI_* in .env")
    from openai import AzureOpenAI

    return AzureOpenAI(azure_endpoint=s.endpoint, api_key=s.api_key, api_version=s.api_version), s


def chat_complete(*, system: str, user: str, temperature: float = 0.9, max_tokens: int = 800) -> str:
    client, s = _client()
    deployment = (s.deployment or "").lower()
    payload: dict = {
        "model": s.deployment,
        "max_completion_tokens": max_tokens,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    }
    # Newer reasoning models reject a custom temperature.
    if not any(tag in deployment for tag in ("gpt-5", "o1", "o3", "o4")):
        payload["temperature"] = temperature
    resp = client.chat.completions.create(**payload)
    text = (resp.choices[0].message.content or "").strip()
    if not text:
        raise RuntimeError("The model returned an empty response.")
    return text


def write_message(
    *,
    style: MessageStyle,
    language: Language,
    partner1: str,
    partner2: str,
    years: int | None,
    anniversary_date: str = "",
    notes: str = "",
    draft: str = "",
) -> str:
    guide = STYLE_GUIDES.get(style, STYLE_GUIDES["romantic"])
    years_line = (
        f"{years} year{'s' if years != 1 else ''} together"
        if years is not None
        else "their years together"
    )
    lang_line = {
        "english": "Write in warm, natural English.",
        "hindi": "Write in Hindi (Devanagari script).",
        "hinglish": "Write in Hinglish — a natural, easy Hindi-English mix.",
        "urdu": "Write in Urdu (Unicode) with a soft shayari feel.",
    }.get(language, "Write in warm, natural English.")

    system = (
        "You help someone write a private anniversary note for their partner. "
        "Be original, tender and specific. No hashtags, titles or meta commentary. "
        "Return only the text, ready to paste."
    )
    parts = [
        f"Style: {style}",
        guide,
        lang_line,
        f"Writer's name: {partner1 or 'Partner'}",
        f"Recipient's name: {partner2 or 'Beloved'}",
        f"Together: {years_line}",
    ]
    if anniversary_date:
        parts.append(f"Anniversary date: {anniversary_date}")
    if notes.strip():
        parts.append(f"Memories to weave in: {notes.strip()}")
    if style == "improve" or draft.strip():
        parts.append(f"Current draft:\n{draft.strip() or '(empty)'}")

    return chat_complete(
        system=system,
        user="\n".join(parts),
        temperature=0.55 if style == "improve" else 0.95,
        max_tokens=900,
    )
