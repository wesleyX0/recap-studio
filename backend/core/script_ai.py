"""Roteiro do recap com Gemini (API grátis do Google AI Studio)."""
import base64
import io
import json
import urllib.error
import urllib.request

from PIL import Image

API = "https://generativelanguage.googleapis.com/v1beta"

LANGS = {"pt": "Brazilian Portuguese", "en": "English", "es": "Spanish (Latin American)"}

STYLES = {
    "natural": "natural, clear storytelling, like a friend telling the story",
    "dramatico": "dramatic and intense, building tension",
    "epico": "epic and grand, hype moments, power-ups feel huge",
    "comedia": "funny and sarcastic, light jokes about the characters",
    "misterio": "mysterious, suspenseful, leaving hooks",
    "calmo": "calm and soft, relaxed narration",
}


def _post(url: str, body: dict, timeout: int = 180) -> dict:
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        msg = e.read().decode(errors="replace")
        raise RuntimeError(f"Gemini respondeu {e.code}: {msg[:500]}") from None


def list_models(key: str) -> list[str]:
    req = urllib.request.Request(f"{API}/models?key={key}&pageSize=200")
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.loads(r.read())
    return sorted(m["name"].split("/", 1)[1] for m in data.get("models", [])
                  if "generateContent" in m.get("supportedGenerationMethods", []))


def _img_part(img: Image.Image, max_side: int = 768) -> dict:
    im = img.convert("RGB")
    if max(im.size) > max_side:
        im.thumbnail((max_side, max_side * 4) if im.height > im.width * 2 else (max_side, max_side))
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=80)
    return {"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(buf.getvalue()).decode()}}


SCHEMA = {
    "type": "object",
    "properties": {
        "lines": {"type": "array", "items": {
            "type": "object",
            "properties": {"scene": {"type": "integer"}, "text": {"type": "string"}},
            "required": ["scene", "text"]}},
        "memory": {"type": "string"},
    },
    "required": ["lines", "memory"],
}


def write_script(provider: str, cfg: dict, scenes: list[tuple[int, Image.Image]], lang: str,
                 style: str, guidance: str, memory: str, previous: str = "",
                 restructure: bool = False) -> dict:
    """Recebe [(numero_da_cena, imagem)] e devolve {"lines": {num: texto}, "memory": str}."""
    rules = f"""You write narration for a manhwa/manhua/manga RECAP video on YouTube.
Language of the narration: {LANGS.get(lang, lang)}.
Tone: {STYLES.get(style, style)}.
You receive the chapter's panels in order, each labeled "SCENE n".
Write ONE short narration line per scene (1-2 sentences, usually 8-30 words), in third person, present tense,
telling what happens so a viewer understands the story without reading the comic.
Do not describe the art ("in this panel"), tell the story. Use character names when known.
Avoid repeating the same sentence openings. If a scene adds nothing (logo, credits, blank),
return an empty string for it.
{"You may move information between lines so the story flows better, but keep one line per scene." if restructure else ""}
Keep a SERIES MEMORY: who the characters are, their relationships, powers and the main plot so far.
Update it with this chapter's events and return it (max ~250 words)."""
    if guidance.strip():
        rules += f"\nExtra instructions from the creator: {guidance.strip()}"
    parts: list[dict] = [{"text": rules}]
    if memory.strip():
        parts.append({"text": f"SERIES MEMORY so far:\n{memory.strip()}"})
    if previous.strip():
        parts.append({"text": f"Narration already written just before these scenes:\n{previous.strip()}"})
    for num, img in scenes:
        parts.append({"text": f"SCENE {num}"})
        parts.append(_img_part(img))
    parts.append({"text": 'Return JSON only, exactly in this format: {"lines": [{"scene": 1, "text": "..."}], "memory": "..."}'})
    if provider == "ollama":
        out = _ollama(cfg, parts)
    else:
        out = _gemini(cfg, parts)
    return {"lines": {int(l["scene"]): str(l.get("text", "")).strip() for l in out.get("lines", [])},
            "memory": out.get("memory", memory) or memory}


def _gemini(cfg: dict, parts: list[dict]) -> dict:
    key, model = cfg.get("gemini_key", "").strip(), cfg.get("gemini_model") or "gemini-2.5-flash"
    if not key:
        raise RuntimeError("Coloque sua chave do Gemini em Configurações.")
    body = {
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {"temperature": 0.8, "responseMimeType": "application/json"},
    }
    data = _post(f"{API}/models/{model}:generateContent?key={key}", body)
    try:
        txt = "".join(p.get("text", "") for p in data["candidates"][0]["content"]["parts"])
        return json.loads(txt)
    except (KeyError, IndexError, json.JSONDecodeError):
        raise RuntimeError(f"Resposta inesperada do Gemini: {str(data)[:500]}") from None


def _ollama(cfg: dict, parts: list[dict]) -> dict:
    """Ollama local (modelo com visão, ex.: gemma3:4b ou qwen2.5vl:3b)."""
    url = (cfg.get("ollama_url") or "http://localhost:11434").rstrip("/")
    model = cfg.get("ollama_model") or "gemma3:4b"
    text, images = [], []
    for p in parts:
        if "text" in p:
            text.append(p["text"])
        else:
            images.append(p["inline_data"]["data"])
            text.append("[image attached]")
    body = {"model": model, "stream": False, "format": SCHEMA, "options": {"temperature": 0.8, "num_ctx": 6144},
            "messages": [{"role": "user", "content": "\n".join(text), "images": images}]}
    data = _post(f"{url}/api/chat", body, timeout=1800)
    try:
        return json.loads(data["message"]["content"])
    except (KeyError, json.JSONDecodeError):
        raise RuntimeError(f"Resposta inesperada do Ollama: {str(data)[:500]}") from None


def ollama_models(url: str) -> list[str]:
    with urllib.request.urlopen(url.rstrip("/") + "/api/tags", timeout=10) as r:
        return sorted(m["name"] for m in json.loads(r.read()).get("models", []))
