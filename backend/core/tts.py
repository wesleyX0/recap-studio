"""Narração grátis com Edge TTS (vozes neurais da Microsoft)."""
import asyncio
from pathlib import Path

import edge_tts

from . import ff

LOCALES = {"pt": ("pt-BR", "pt-PT"), "en": ("en-US", "en-GB"), "es": ("es-MX", "es-ES", "es-US")}

_voice_cache: list[dict] | None = None


def list_voices(lang: str | None = None) -> list[dict]:
    global _voice_cache
    if _voice_cache is None:
        _voice_cache = asyncio.run(edge_tts.list_voices())
    out = []
    for v in _voice_cache:
        if lang and not v["Locale"].startswith(LOCALES.get(lang, (lang,))):
            continue
        out.append({"id": v["ShortName"], "locale": v["Locale"], "gender": v["Gender"],
                    "natural": "Multilingual" in v["ShortName"]})
    main = LOCALES.get(lang or "", ("",))[0]
    return sorted(out, key=lambda v: (not v["natural"], v["locale"] != main, v["locale"], v["id"]))


# ajuste de voz por clima da cena: (velocidade %, tom Hz, volume %)
MOODS = {"calmo": (-4, -1, 0), "tenso": (-6, -3, 0), "epico": (5, 1, 8), "triste": (-12, -4, -5),
         "engracado": (6, 3, 0), "misterio": (-8, -2, -3), "impacto": (3, -1, 10), "normal": (0, 0, 0)}


def mood_adjust(mood: str) -> tuple[int, int, int]:
    return MOODS.get((mood or "normal").lower(), (0, 0, 0))


def synth(text: str, voice: str, out: Path, rate: int = 0, pitch: int = 0, volume: int = 0) -> float:
    """Gera o mp3 e devolve a duração em segundos."""
    async def run():
        c = edge_tts.Communicate(text, voice, rate=f"{rate:+d}%", pitch=f"{pitch:+d}Hz", volume=f"{volume:+d}%")
        await c.save(str(out))
    for attempt in range(3):
        try:
            asyncio.run(run())
            break
        except Exception:
            if attempt == 2:
                raise
    # o Edge TTS grava mp3 a 48 kbit/s constante: a duração sai do tamanho, sem abrir o ffmpeg
    size = out.stat().st_size
    return round(size * 8 / 48000, 2) if size > 0 else duration(out)


def duration(path: Path) -> float:
    return ff.duration(path)
