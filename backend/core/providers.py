"""IAs pagas por chave: OpenAI (ChatGPT), Claude, DeepSeek, Groq e OpenRouter.

Todas recebem as mesmas "parts" do app (texto + imagens) e devolvem JSON.
O modelo pode ficar em "auto": o app lista os modelos da chave e escolhe um bom e barato.
"""
from __future__ import annotations

import json
import re
import time

from . import script_ai

PROVIDERS = {
    "openai": {"name": "OpenAI (ChatGPT)", "base": "https://api.openai.com/v1", "kind": "openai", "vision": True,
               "key_url": "https://platform.openai.com/api-keys", "hint": "Começa com sk-...",
               "prefer": [r"^gpt-[\d.]+-mini$", r"^gpt-[\d.]+o?-mini", r"^gpt-[\d.]+$", r"^gpt-"]},
    "anthropic": {"name": "Claude (Anthropic)", "base": "https://api.anthropic.com/v1", "kind": "anthropic", "vision": True,
                  "key_url": "https://console.anthropic.com/settings/keys", "hint": "Começa com sk-ant-...",
                  "prefer": [r"haiku", r"sonnet"]},
    "deepseek": {"name": "DeepSeek", "base": "https://api.deepseek.com/v1", "kind": "openai", "vision": False,
                 "key_url": "https://platform.deepseek.com/api_keys", "hint": "Começa com sk-...",
                 "prefer": [r"^deepseek-chat$", r"chat", r"deepseek"]},
    "groq": {"name": "Groq", "base": "https://api.groq.com/openai/v1", "kind": "openai", "vision": True,
             "key_url": "https://console.groq.com/keys", "hint": "Começa com gsk_... (tem plano grátis)",
             "prefer": [r"llama-4-scout", r"llama-4-maverick", r"vision", r"llama-3\.3-70b"]},
    "openrouter": {"name": "OpenRouter", "base": "https://openrouter.ai/api/v1", "kind": "openai", "vision": True,
                   "key_url": "https://openrouter.ai/keys", "hint": "Começa com sk-or-... (uma chave pra várias IAs)",
                   "prefer": [r"^google/gemini-[\d.]+-flash$", r"^openai/gpt-[\d.]+-mini$", r"^anthropic/claude-.*haiku"]},
}

_SKIP = ("audio", "realtime", "tts", "transcribe", "whisper", "embedding", "image", "dall-e", "moderation",
         "search", "codex", "instruct", "davinci", "babbage", "guard", "computer", "sora", "omni-moderation")


def _headers(pid: str, key: str) -> dict:
    if PROVIDERS[pid]["kind"] == "anthropic":
        return {"x-api-key": key, "anthropic-version": "2023-06-01"}
    h = {"Authorization": f"Bearer {key}"}
    if pid == "openrouter":
        h.update({"HTTP-Referer": "https://github.com/wesleyX0/recap-studio", "X-Title": "Recap Studio"})
    return h


def list_models(pid: str, key: str) -> list[str]:
    p = PROVIDERS[pid]
    data = script_ai._get_json(f"{p['base']}/models", _headers(pid, key), who=p["name"])
    ids = [m.get("id") for m in data.get("data", []) if m.get("id")]
    return [i for i in ids if not any(s in i.lower() for s in _SKIP)]


def pick_model(pid: str, ids: list[str]) -> str | None:
    for pat in PROVIDERS[pid]["prefer"]:
        hits = [i for i in ids if re.search(pat, i)]
        if hits:
            # o mais novo primeiro (números maiores), sem "preview" quando dá
            def key(i):
                nums = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", i)[:3]]
                return ("preview" not in i and "beta" not in i, nums, -len(i))
            return max(hits, key=key)
    return ids[0] if ids else None


_auto: dict[tuple[str, str], str] = {}


def model_for(pid: str, cfg: dict) -> str:
    key = (cfg.get(f"{pid}_key") or "").strip()
    m = (cfg.get(f"{pid}_model") or "auto").strip()
    if m and m != "auto":
        return m
    if (pid, key) not in _auto:
        got = pick_model(pid, list_models(pid, key))
        if not got:
            raise RuntimeError(f"Não achei nenhum modelo na sua chave da {PROVIDERS[pid]['name']}.")
        _auto[(pid, key)] = got
    return _auto[(pid, key)]


def _to_openai(parts: list[dict]) -> list[dict]:
    out = []
    for p in parts:
        if "text" in p:
            out.append({"type": "text", "text": p["text"]})
        else:
            d = p["inline_data"]
            out.append({"type": "image_url", "image_url": {"url": f"data:{d['mime_type']};base64,{d['data']}"}})
    return out


def _to_anthropic(parts: list[dict]) -> list[dict]:
    out = []
    for p in parts:
        if "text" in p:
            out.append({"type": "text", "text": p["text"]})
        else:
            d = p["inline_data"]
            out.append({"type": "image", "source": {"type": "base64", "media_type": d["mime_type"], "data": d["data"]}})
    return out


def _parse(txt: str, who: str) -> dict:
    t = (txt or "").strip()
    t = re.sub(r"^```(?:json)?\s*|\s*```$", "", t)
    try:
        return json.loads(t)
    except json.JSONDecodeError:
        m = re.search(r"[\[{].*[\]}]", t, re.S)
        if m:
            try:
                return json.loads(m.group())
            except json.JSONDecodeError:
                pass
        fixed = script_ai.salvage_json(t)
        if fixed:
            return fixed
        raise RuntimeError(f"Resposta da {who} veio quebrada: ...{t[-300:]}") from None


_no_opts: set[tuple[str, str]] = set()   # modelos que recusaram temperatura / json_object


def chat(pid: str, cfg: dict, parts: list[dict], stop=None, temperature: float = 0.7) -> dict:
    p = PROVIDERS[pid]
    key = (cfg.get(f"{pid}_key") or "").strip()
    if not key:
        raise RuntimeError(f"Coloque sua chave da {p['name']} em Configurações › IAs.")
    if not p["vision"] and any("inline_data" in x for x in parts):
        raise RuntimeError(f"A {p['name']} não enxerga imagens. Escolha outra IA pra ler os quadros.")
    model = model_for(pid, cfg)
    who = p["name"]
    for attempt in range(3):
        if p["kind"] == "anthropic":
            body = {"model": model, "max_tokens": 16000, "temperature": min(1.0, temperature),
                    "messages": [{"role": "user", "content": _to_anthropic(parts)}]}
            data = script_ai._post(f"{p['base']}/messages", body, stop=stop, headers=_headers(pid, key), who=who)
            txt = "".join(b.get("text", "") for b in data.get("content", []) if b.get("type") == "text")
            return _parse(txt, who)
        body = {"model": model, "messages": [{"role": "user", "content": _to_openai(parts)}]}
        if (pid, model) not in _no_opts:
            body["temperature"] = temperature
            body["response_format"] = {"type": "json_object"}
        try:
            data = script_ai._post(f"{p['base']}/chat/completions", body, stop=stop, headers=_headers(pid, key), who=who)
        except RuntimeError as e:
            msg = str(e).lower()
            if " 400" in str(e) and (pid, model) not in _no_opts and ("temperature" in msg or "response_format" in msg or "json" in msg):
                _no_opts.add((pid, model))        # modelo novo que não aceita essas opções: tenta sem
                continue
            if (" 503" in str(e) or " 502" in str(e)) and attempt < 2:
                time.sleep(3 * (attempt + 1))
                continue
            raise
        try:
            txt = data["choices"][0]["message"].get("content") or ""
        except (KeyError, IndexError, TypeError):
            raise RuntimeError(f"Resposta inesperada da {who}: {str(data)[:400]}") from None
        return _parse(txt, who)
    raise RuntimeError(f"A {who} recusou o pedido.")


def test(pid: str, key: str) -> list[str]:
    return list_models(pid, key)
