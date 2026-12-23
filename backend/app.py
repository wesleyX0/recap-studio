"""Recap Studio: motor local (API) do app de vídeos de recap de manhwa.

O app desktop (Electron) inicia este servidor sozinho. Pra rodar à mão:
    python app.py --port 8765
"""
import hashlib
import json
import math
import os
import re
import shutil
import sys
import threading
import time
import traceback
import urllib.parse
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import uvicorn
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image

from core import capcut, importer, panels, promo, providers, publish, render, script_ai, tts, webart

VERSION = "2.13.1"
ROOT = Path(__file__).resolve().parent
DATA = Path(os.environ.get("RECAP_DATA") or ROOT / "projetos")
SETTINGS = Path(os.environ.get("RECAP_CONFIG") or ROOT / "config.json")
SERIES = DATA / "_series"
TILE_H = 3000

DATA.mkdir(parents=True, exist_ok=True)
SERIES.mkdir(exist_ok=True)
SETTINGS.parent.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Recap Studio")
lock = threading.RLock()
jobs: dict[str, dict] = {}
_strip_cache: dict[str, Image.Image] = {}

IMG_EXT = (".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif", ".avif")

DEFAULT_SETTINGS = {
    "provider": "gemini", "reader": "", "gemini_key": "", "gemini_model": "auto",
    "openai_key": "", "openai_model": "auto", "anthropic_key": "", "anthropic_model": "auto",
    "deepseek_key": "", "deepseek_model": "auto", "groq_key": "", "groq_model": "auto",
    "openrouter_key": "", "openrouter_model": "auto", "skip_junk": True,
    "ollama_url": "http://localhost:11434", "ollama_model": "gemma3:4b",
    "encoder": "amd", "batch": 12, "capcut_dir": "",
}

DEFAULT_PROJECT = {
    "series": "", "lang": "pt", "style": "natural", "guidance": "", "restructure": False,
    "voice": "pt-BR-AntonioNeural", "rate": 0, "pitch": 0, "comic": "manhwa",
    "effects_allowed": ["push_in", "pull_back", "pan_down", "pan_lr", "reveal_tb"],
    "export": {"aspect": "16:9", "height": 1080, "fps": 30, "captions": False,
               "caption_pos": "bottom", "background": "blur", "blur": 40,
               "watermark": "", "gap": 0.25, "silent_dur": 2.5, "music": "", "music_vol": 0.12, "sfx": "algumas", "sfx_vol": 0.35, "shake": True},
    "extras": {"hook": True, "prev": True, "end": True}, "target_min": 0,
    "scenes": [],
}


# ---------------------------------------------------------------- utilidades

def load_settings() -> dict:
    s = dict(DEFAULT_SETTINGS)
    if SETTINGS.exists():
        try:
            s.update(json.loads(SETTINGS.read_text(encoding="utf-8")))
        except json.JSONDecodeError:
            pass
    fixed = script_ai.model_fix.get(s.get("gemini_model") or "auto")
    if fixed and s.get("gemini_model") not in ("", "auto"):
        s["gemini_model"] = fixed   # o modelo antigo foi aposentado: guarda o que funcionou
        try:
            SETTINGS.write_text(json.dumps(s, ensure_ascii=False, indent=1), encoding="utf-8")
        except OSError:
            pass
    return s


def slugify(name: str) -> str:
    import unicodedata
    name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    s = re.sub(r"[^A-Za-z0-9\- ]+", "", name).strip().replace(" ", "_")
    s = re.sub(r"_+", "_", s)
    return s[:60] or "capitulo"


def pdir(slug: str) -> Path:
    if not slug or slug.startswith(("_", ".")) or any(c in slug for c in "/\\") or ".." in slug:
        raise HTTPException(404, "Capítulo não encontrado")
    d = DATA / slug
    if not (d / "project.json").exists():
        raise HTTPException(404, "Capítulo não encontrado")
    return d


def load(slug: str) -> dict:
    p = json.loads((pdir(slug) / "project.json").read_text(encoding="utf-8"))
    for k, v in DEFAULT_PROJECT.items():
        p.setdefault(k, json.loads(json.dumps(v)))
    for k, v in DEFAULT_PROJECT["export"].items():
        p["export"].setdefault(k, v)
    return p


def _replace(tmp: Path, f: Path) -> None:
    """os.replace com novas tentativas: no Windows, antivírus/indexador às vezes seguram o arquivo por um instante."""
    for i in range(12):
        try:
            os.replace(tmp, f)
            return
        except PermissionError:
            time.sleep(0.1 * (i + 1))
    f.write_bytes(tmp.read_bytes())       # último recurso: escreve direto
    try:
        tmp.unlink()
    except OSError:
        pass


def save(slug: str, p: dict) -> None:
    f = pdir(slug) / "project.json"
    tmp = f.with_suffix(f".{threading.get_ident()}.tmp")
    tmp.write_text(json.dumps(p, ensure_ascii=False, indent=1), encoding="utf-8")
    _replace(tmp, f)


def natural_key(s: str):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", s)]


def strip_of(slug: str) -> Image.Image:
    f = pdir(slug) / "strip.png"
    key = f"{slug}:{f.stat().st_mtime}"
    if key not in _strip_cache:
        _strip_cache.clear()
        _strip_cache[key] = Image.open(f).convert("RGB")
    return _strip_cache[key]


def scene_img(slug: str, sc: dict) -> Image.Image:
    return panels.crop(strip_of(slug), sc["box"])


def write_crop(slug: str, sc: dict) -> None:
    d = pdir(slug) / "scenes"
    d.mkdir(exist_ok=True)
    im = scene_img(slug, sc)
    im.save(d / f"{sc['id']}.jpg", quality=90)
    th = im.copy()
    th.thumbnail((240, 480))
    th.save(d / f"{sc['id']}_t.jpg", quality=82)
    sc["img_v"] = uuid.uuid4().hex[:6]


ASSETS = ROOT / "core" / "assets"
MUSIC_DIR = DATA / "Músicas"
MOODS = {"epico": "Épica", "tensao": "Tensão", "misterio": "Mistério", "triste": "Triste", "calmo": "Calma"}
AUDIO_EXT = {".mp3", ".m4a", ".wav", ".ogg", ".aac", ".flac"}


def user_music() -> list[Path]:
    MUSIC_DIR.mkdir(parents=True, exist_ok=True)
    return sorted((f for f in MUSIC_DIR.rglob("*") if f.suffix.lower() in AUDIO_EXT), key=lambda f: f.name.lower())


def resolve_music(val: str, seed: str = "") -> str | None:
    """'builtin:epico' (música do app), 'pasta' (uma da pasta Músicas, sorteada por capítulo) ou um caminho."""
    if not val:
        return None
    if val.startswith("builtin:"):
        f = ASSETS / "music" / f"{val.split(':', 1)[1]}.m4a"
        return str(f) if f.is_file() else None
    if val == "pasta":
        fs = user_music()
        if not fs:
            raise RuntimeError(f"A pasta de músicas está vazia. Coloque músicas em {MUSIC_DIR} ou escolha outra opção.")
        import random  # noqa: PLC0415
        return str(random.Random(seed).choice(fs))
    return val if Path(val).is_file() else None


def sfx_plan(mode: str, n_scenes: int, vol: float, impacts: list[int] | None = None) -> list:
    """impacts: índices das cenas com tremor (som de impacto no começo delas)."""
    imp = ASSETS / "sfx" / "impacto.m4a"
    plan = []
    for i in sorted(set(impacts or [])):
        plan.append(("start" if i == 0 else i - 1, imp, min(1.0, max(vol, 0.3) * 1.5), 0.0))
    if mode in ("", "nenhum", None):
        return sorted(plan, key=lambda e: -1 if e[0] == "start" else e[0])
    whoosh = [ASSETS / "sfx" / f"whoosh{k}.m4a" for k in (1, 2, 3)]
    if 0 not in (impacts or []):
        plan.append(("start", imp, min(1.0, vol * 1.6), 0.0))
    step = 1 if mode == "todas" else 3
    taken = {e[0] for e in plan}
    for i in range(step - 1, n_scenes - 1, step):
        if i not in taken:
            plan.append((i, whoosh[(i // step) % 3], vol, 0.55))
    return sorted(plan, key=lambda e: -1 if e[0] == "start" else e[0])


@app.get("/api/music")
def music_list():
    return {"builtin": [{"id": f"builtin:{k}", "name": v} for k, v in MOODS.items()],
            "folder": str(MUSIC_DIR), "files": [f.name for f in user_music()]}


@app.get("/api/music/preview")
def music_preview(id: str):
    if id.startswith("builtin:"):
        f = ASSETS / "music" / f"{id.split(':', 1)[1]}.m4a"
    elif id.startswith("sfx:"):
        f = ASSETS / "sfx" / f"{id.split(':', 1)[1]}.m4a"
    else:
        raise HTTPException(404)
    if not f.is_file():
        raise HTTPException(404)
    return FileResponse(f, media_type="audio/mp4")


def series_file(series: str) -> Path:
    return SERIES / f"{slugify(series or 'sem_serie')}.txt"


def names_file(series: str) -> Path:
    return SERIES / f"{slugify(series or 'sem_serie')}.nomes.txt"


def series_names(series: str) -> str:
    f = names_file(series)
    return f.read_text(encoding="utf-8") if f.exists() else ""


def new_scene(box: dict, **kw) -> dict:
    return {"id": uuid.uuid4().hex[:8], "box": box, "text": "", "audio": None, "dur": None,
            "effect": "none", "skip": False, **kw}


class JobCancelled(Exception):
    pass


def check_cancel(job: dict) -> None:
    if job.get("cancel"):
        raise JobCancelled()


def log_error(where: str, e: BaseException) -> None:
    """Guarda o erro em Documentos\\Recap Studio\\erros.log (pra ajudar no suporte sem precisar de print)."""
    try:
        f = DATA / "erros.log"
        if f.exists() and f.stat().st_size > 300_000:
            f.write_text(f.read_text(encoding="utf-8", errors="replace")[-150_000:], encoding="utf-8")
        with f.open("a", encoding="utf-8") as h:
            h.write(f"\n===== {time.strftime('%Y-%m-%d %H:%M:%S')} · v{VERSION} · {where}\n")
            h.write("".join(traceback.format_exception(type(e), e, e.__traceback__))[-4000:])
    except Exception:  # noqa: BLE001
        pass


def start_job(fn, *args) -> str:
    jid = uuid.uuid4().hex[:10]
    jobs[jid] = {"id": jid, "status": "running", "progress": 0.0, "message": "Começando...",
                 "error": None, "result": None, "cancel": False}

    def run():
        try:
            jobs[jid]["result"] = fn(jobs[jid], *args)
            jobs[jid]["status"] = "done"
            jobs[jid]["progress"] = 1.0
        except JobCancelled:
            jobs[jid]["status"] = "cancelled"
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            log_error(getattr(fn, "__name__", "job"), e)
            jobs[jid]["status"] = "error"
            jobs[jid]["error"] = str(e)
    threading.Thread(target=run, daemon=True).start()
    return jid


# ---------------------------------------------------------------- app / config

@app.get("/api/health")
def health():
    return {"ok": True, "version": VERSION, "data": str(DATA)}


@app.get("/api/settings")
def get_settings():
    s = load_settings()
    s["has_key"] = has_ai(s, s.get("provider", "gemini"))
    s["reader_eff"] = reader_of(s)
    s["data_dir"] = str(DATA)
    return s


@app.post("/api/settings")
def set_settings(body: dict):
    s = load_settings()
    s.update({k: v for k, v in body.items() if k in DEFAULT_SETTINGS})
    SETTINGS.write_text(json.dumps(s, indent=1), encoding="utf-8")
    return get_settings()


@app.get("/api/ai/providers")
def ai_providers():
    return {"providers": [{"id": k, **{x: v[x] for x in ("name", "vision", "key_url", "hint")}} for k, v in providers.PROVIDERS.items()]}


@app.post("/api/settings/test")
def test_ai(body: dict):
    s = load_settings()
    s.update({k: v for k, v in body.items() if k in DEFAULT_SETTINGS})
    pid = body.get("provider") or s["provider"]
    if pid in providers.PROVIDERS:
        key = (s.get(f"{pid}_key") or "").strip()
        if not key:
            return {"ok": False, "message": "Cole a chave primeiro."}
        try:
            ms = providers.list_models(pid, key)
            best = providers.pick_model(pid, ms)
            return {"ok": True, "models": ms, "message": f"Chave funcionando · modelo automático: {best}"}
        except Exception as e:  # noqa: BLE001
            msg = str(e)
            if any(x in msg for x in (" 401", " 403", "invalid", "Invalid")):
                msg = "Chave inválida. Confira se copiou ela inteira."
            return {"ok": False, "message": msg[:300]}
    s["provider"] = pid
    try:
        if s["provider"] == "ollama":
            ms = script_ai.ollama_models(s["ollama_url"])
            return {"ok": True, "models": ms, "message": f"Ollama conectado ({len(ms)} modelos)"}
        if not s.get("gemini_key"):
            return {"ok": False, "message": "Cole a chave do Gemini primeiro."}
        ms = [m for m in script_ai.list_models(s["gemini_key"]) if "gemini" in m]
        return {"ok": True, "models": ms, "message": "Chave funcionando"}
    except Exception as e:  # noqa: BLE001
        msg = str(e)
        if any(x in msg for x in ("400", "403", "API key", "API_KEY")):
            msg = "Chave inválida. Confira se copiou ela inteira."
        return {"ok": False, "message": msg[:300]}


VISION_HINTS = ("gemma3", "qwen2.5vl", "qwen3-vl", "llava", "llama3.2-vision", "minicpm-v", "moondream", "granite3.2-vision", "llama4", "mistral-small3")


@app.get("/api/ollama/status")
def ollama_status():
    s = load_settings()
    try:
        ms = script_ai.ollama_models(s["ollama_url"])
    except Exception:  # noqa: BLE001
        return {"running": False, "models": [], "vision": []}
    vision = [m for m in ms if any(h in m for h in VISION_HINTS)]
    return {"running": True, "models": ms, "vision": vision, "gpu": script_ai.ollama_on_gpu(s["ollama_url"])}


LOCAL_MODELS = [
    {"id": "gemma3:4b", "name": "Gemma 3 4B", "gb": 3.3, "ram": 8, "vision": True, "note": "Recomendado pra PC com 8 GB de RAM. Lê os quadros e escreve."},
    {"id": "qwen3-vl:4b", "name": "Qwen3-VL 4B", "gb": 3.3, "ram": 8, "vision": True, "note": "Ótimo pra ler texto dos balões. Leve."},
    {"id": "qwen2.5vl:3b", "name": "Qwen2.5-VL 3B", "gb": 3.2, "ram": 8, "vision": True, "note": "O mais leve com visão. Mais rápido, um pouco mais simples."},
    {"id": "qwen3-vl:8b", "name": "Qwen3-VL 8B", "gb": 6.1, "ram": 16, "vision": True, "note": "Melhor qualidade, precisa de 16 GB de RAM."},
    {"id": "gemma3:12b", "name": "Gemma 3 12B", "gb": 8.1, "ram": 16, "vision": True, "note": "Roteiro bem melhor, precisa de 16 GB de RAM ou placa de vídeo boa."},
]


@app.get("/api/ollama/catalog")
def ollama_catalog():
    st = ollama_status()
    have = set(st.get("models") or [])
    def installed(mid):
        return mid in have or (mid + ":latest") in have
    return {"running": st["running"], "models": [{**m, "installed": installed(m["id"])} for m in LOCAL_MODELS],
            "others": sorted(m for m in have if not any(m == x["id"] or m == x["id"] + ":latest" for x in LOCAL_MODELS))}


@app.post("/api/ollama/delete")
def ollama_delete(body: dict):
    import urllib.request
    model = (body.get("model") or "").strip()
    if not model:
        raise HTTPException(400)
    s = load_settings()
    req = urllib.request.Request(s["ollama_url"].rstrip("/") + "/api/delete", data=json.dumps({"model": model}).encode(),
                                 headers={"Content-Type": "application/json"}, method="DELETE")
    try:
        urllib.request.urlopen(req, timeout=30).read()
    except Exception as e:  # noqa: BLE001
        raise HTTPException(400, f"Não consegui apagar: {e}") from None
    return {"ok": True}


@app.post("/api/ollama/pull")
def ollama_pull(body: dict):
    model = (body.get("model") or "gemma3:4b").strip()
    use = body.get("use", True)

    def work(job):
        import urllib.request
        s = load_settings()
        url = s["ollama_url"].rstrip("/") + "/api/pull"
        req = urllib.request.Request(url, data=json.dumps({"model": model, "stream": True}).encode(),
                                     headers={"Content-Type": "application/json"})
        job["message"] = f"Baixando {model}..."
        with urllib.request.urlopen(req, timeout=60) as r:
            for line in r:
                check_cancel(job)
                try:
                    ev = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if ev.get("error"):
                    raise RuntimeError(ev["error"])
                if ev.get("total"):
                    job["progress"] = ev.get("completed", 0) / ev["total"]
                    gb = ev["total"] / 1e9
                    job["message"] = f"Baixando {model} ({job['progress'] * gb:.1f} de {gb:.1f} GB)..."
                elif ev.get("status"):
                    job["message"] = f"{model}: {ev['status']}"
        if use:
            cur = load_settings()
            cur.update(provider="ollama", ollama_model=model)
            SETTINGS.write_text(json.dumps(cur, indent=1), encoding="utf-8")
        return {"model": model}
    return {"job": start_job(work)}


@app.get("/api/voices")
def voices(lang: str = "pt"):
    try:
        return tts.list_voices(lang)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(503, f"Não consegui carregar as vozes (sem internet?): {e}") from None


@app.get("/api/meta")
def meta():
    return {"version": VERSION, "effects": render.EFFECTS, "aspects": list(render.ASPECTS),
            "styles": list(script_ai.STYLES), "langs": script_ai.LANGS, "encoders": list(render.ENCODERS)}


@app.get("/api/series")
def series_list():
    names = set()
    for d in DATA.iterdir():
        if (d / "project.json").exists():
            s = json.loads((d / "project.json").read_text(encoding="utf-8")).get("series", "")
            if s:
                names.add(s)
    return sorted(names, key=str.lower)


# ---------------------------------------------------------------- projetos

def summary(d: Path) -> dict:
    p = json.loads((d / "project.json").read_text(encoding="utf-8"))
    sc = [s for s in p.get("scenes", []) if not s.get("skip")]
    thumb = f"/files/{d.name}/scenes/{sc[0]['id']}_t.jpg" if sc else None
    return {"slug": d.name, "name": p.get("name", d.name), "series": p.get("series", ""),
            "lang": p.get("lang", "pt"), "scenes": len(sc), "pages": p.get("page_count", 0),
            "scripted": sum(1 for s in sc if s.get("text")), "voiced": sum(1 for s in sc if s.get("audio")),
            "thumb": thumb, "updated": (d / "project.json").stat().st_mtime,
            "exported": p.get("last_export")}


@app.get("/api/projects")
def projects():
    out = [summary(d) for d in DATA.iterdir() if d.is_dir() and (d / "project.json").exists()]
    return sorted(out, key=lambda x: x["updated"], reverse=True)


@app.post("/api/projects")
def create_project(body: dict):
    name = (body.get("name") or "").strip() or "Capítulo"
    series = (body.get("series") or "").strip()
    slug = slugify(name)
    base, i = slug, 2
    while (DATA / slug).exists():
        slug, i = f"{base}_{i}", i + 1
    p = json.loads(json.dumps(DEFAULT_PROJECT))
    # herda as preferências do último capítulo da mesma série (ou do último usado)
    allp = projects()
    prev = [x for x in allp if series and x["series"] == series] or allp
    if prev:
        try:
            src = load(prev[0]["slug"])
            for k in ("lang", "style", "guidance", "voice", "rate", "pitch", "effects_allowed", "export", "comic"):
                p[k] = src[k]
        except HTTPException:
            pass
    p.update(name=name, series=series)
    if body.get("lang"):
        p["lang"] = body["lang"]
    (DATA / slug / "pages").mkdir(parents=True)
    (DATA / slug / "project.json").write_text(json.dumps(p, ensure_ascii=False, indent=1), encoding="utf-8")
    return {"slug": slug}


@app.delete("/api/projects/{slug}")
def delete_project(slug: str):
    shutil.rmtree(pdir(slug))
    return {"ok": True}


@app.get("/api/projects/{slug}")
def get_project(slug: str):
    d = pdir(slug)
    p = load(slug)
    p["slug"] = slug
    p["pages"] = sorted((f.name for f in (d / "pages").iterdir() if f.is_file()), key=natural_key)
    mf = series_file(p["series"])
    p["memory"] = mf.read_text(encoding="utf-8") if mf.exists() else ""
    p["names"] = series_names(p["series"])
    p["folder"] = str(d)
    return p


@app.put("/api/projects/{slug}")
def update_project(slug: str, body: dict):
    """Salva configurações e as cenas (texto, efeito, ignorar, recorte)."""
    with lock:
        p = load(slug)
        for k in ("name", "series", "lang", "style", "guidance", "restructure", "voice", "rate", "pitch", "mood_voice",
                  "effects_allowed", "comic"):
            if k in body:
                p[k] = body[k]
        if "export" in body:
            p["export"].update(body["export"])
        if "memory" in body:
            series_file(p["series"]).write_text(body["memory"], encoding="utf-8")
        if "intro" in body and isinstance(body["intro"], dict):
            cur_i = p.get("intro") or {}
            for k in ("hook", "prev", "end"):
                if k in body["intro"]:
                    txt = (body["intro"][k] or "").strip()
                    if txt != (cur_i.get(k) or {}).get("text"):
                        cur_i[k] = {"text": txt, "audio": None, "dur": None}
            p["intro"] = cur_i
        if "extras" in body:
            p["extras"] = body["extras"]
        if "target_min" in body:
            p["target_min"] = float(body["target_min"] or 0)
        if "names" in body:
            SERIES.mkdir(parents=True, exist_ok=True)
            names_file(p["series"]).write_text(body["names"], encoding="utf-8")
        if "scenes" in body:
            by_id = {s["id"]: s for s in p["scenes"]}
            for s in body["scenes"]:
                o = by_id.get(s.get("id"))
                if not o:
                    continue
                if "text" in s and s["text"] != o.get("text", ""):
                    o["text"], o["audio"], o["dur"] = s["text"], None, None
                if "effect" in s:
                    o["effect"] = s["effect"]
                if "skip" in s:
                    o["skip"] = bool(s["skip"])
                if "box" in s and s["box"] != o["box"]:
                    b = {k: int(v) for k, v in s["box"].items()}
                    W, H = p.get("strip_size", [b["x1"], b["y1"]])
                    b = {"x0": max(0, min(b["x0"], W - 10)), "x1": max(10, min(b["x1"], W)),
                         "y0": max(0, min(b["y0"], H - 10)), "y1": max(10, min(b["y1"], H))}
                    if b["y1"] - b["y0"] >= 10 and b["x1"] - b["x0"] >= 10:
                        o["box"] = b
                        write_crop(slug, o)
        save(slug, p)
    return get_project(slug)


def _add_pages(slug: str, files: list) -> int:
    d = pdir(slug) / "pages"
    n = 0
    for name, data in files:
        name = Path(name).name
        if not name.lower().endswith(IMG_EXT):
            continue
        dst = d / name
        k = 2
        while dst.exists():
            dst = d / f"{Path(name).stem}_{k}{Path(name).suffix}"
            k += 1
        if isinstance(data, Path):
            shutil.copy2(data, dst)
        else:
            dst.write_bytes(data)
        n += 1
    with lock:
        p = load(slug)
        p["page_count"] = len(list(d.iterdir()))
        save(slug, p)
    return n


def _ends_file(series: str) -> Path:
    return SERIES / f"{slugify(series or 'sem_serie')}.pontas.json"


def _import_items(slug: str, items: list) -> dict:
    """Pula páginas de créditos e repetidas (se ligado) e adiciona o resto."""
    skipped = 0
    if load_settings().get("skip_junk", True) and len(items) > 6:
        p = load(slug)
        ef = _ends_file(p.get("series", ""))
        try:
            known = json.loads(ef.read_text(encoding="utf-8")) if ef.exists() else []
        except (OSError, ValueError):
            known = []
        skip, ends = importer.find_junk(items, known)
        if skip:
            items = [it for i, it in enumerate(items) if i not in skip]
            skipped = len(skip)
        SERIES.mkdir(parents=True, exist_ok=True)
        ef.write_text(json.dumps((known + ends)[-80:]), encoding="utf-8")
    return {"added": _add_pages(slug, items), "skipped": skipped}


def _collect(paths: list) -> list:
    items: list = []
    for raw in paths:
        p = Path(raw)
        if p.is_dir():
            for f in sorted(p.rglob("*"), key=lambda x: natural_key(str(x.relative_to(p)))):
                if f.is_file() and f.suffix.lower() in IMG_EXT:
                    items.append(("_".join(f.relative_to(p).parts), f))
                elif f.is_file() and f.suffix.lower() in importer.ARCHIVE_EXT:
                    items += importer.expand(f)
        elif p.is_file() and p.suffix.lower() in importer.ARCHIVE_EXT:
            items += importer.expand(p)
        elif p.is_file():
            items.append((p.name, p))
    return items


@app.post("/api/projects/{slug}/pages")
async def upload_pages(slug: str, files: list[UploadFile] = File(...)):
    items: list = []
    for f in files:
        name, data = f.filename or "img.png", await f.read()
        if Path(name).suffix.lower() in importer.ARCHIVE_EXT:
            tmp = pdir(slug) / ("_tmp" + Path(name).suffix.lower())
            tmp.write_bytes(data)
            try:
                items += importer.expand(tmp)
            except RuntimeError as e:
                raise HTTPException(400, str(e)) from None
            finally:
                tmp.unlink(missing_ok=True)
        else:
            items.append((name, data))
    return _import_items(slug, items)


@app.post("/api/projects/{slug}/import_paths")
def import_paths(slug: str, body: dict):
    """Importa arquivos, pastas inteiras, ZIP, CBZ ou PDF do PC (o app manda os caminhos escolhidos)."""
    try:
        return _import_items(slug, _collect(body.get("paths", [])))
    except RuntimeError as e:
        raise HTTPException(400, str(e)) from None


# ---------------------------------------------------------------- vários capítulos

def _chapter_sources(paths: list) -> list[tuple[str, list]]:
    """Cada ZIP/CBZ/PDF vira um capítulo. Uma pasta com subpastas: cada subpasta vira um capítulo.
    Uma pasta só com imagens: um capítulo."""
    out = []
    for raw in paths:
        p = Path(raw)
        if p.is_file() and p.suffix.lower() in importer.ARCHIVE_EXT:
            out.append((p.stem, [str(p)]))
        elif p.is_dir():
            subs = sorted((d for d in p.iterdir() if d.is_dir()), key=lambda d: natural_key(d.name))
            arcs = sorted((f for f in p.iterdir() if f.is_file() and f.suffix.lower() in importer.ARCHIVE_EXT),
                          key=lambda f: natural_key(f.name))
            imgs = [f for f in p.iterdir() if f.is_file() and f.suffix.lower() in IMG_EXT]
            if imgs and not subs and not arcs:
                out.append((p.name, [str(p)]))
            out += [(d.name, [str(d)]) for d in subs if any(f.suffix.lower() in IMG_EXT + importer.ARCHIVE_EXT for f in d.rglob("*"))]
            out += [(f.stem, [str(f)]) for f in arcs]
    return sorted(out, key=lambda c: natural_key(c[0]))


def _wait(jid: str, job: dict, label: str, base: float, span: float) -> dict:
    """Espera um passo (que roda como tarefa própria) terminar, repassando progresso e cancelamento."""
    sub = jobs[jid]
    while sub["status"] == "running":
        if job.get("cancel"):
            sub["cancel"] = True
        job["message"] = f"{label}: {sub['message']}"
        job["progress"] = base + span * float(sub.get("progress") or 0)
        time.sleep(0.4)
    if sub["status"] == "cancelled":
        raise JobCancelled()
    if sub["status"] == "error":
        raise RuntimeError(sub["error"])
    return sub["result"] or {}


@app.post("/api/batch/import")
def batch_import(body: dict):
    srcs = _chapter_sources(body.get("paths", []))
    if not srcs:
        raise HTTPException(400, "Não achei capítulos aí. Escolha arquivos ZIP, CBZ ou PDF, ou uma pasta com uma subpasta por capítulo.")
    series = (body.get("series") or "").strip()

    def work(job):
        made = []
        for i, (name, paths) in enumerate(srcs):
            check_cancel(job)
            job["message"] = f"Importando {name} ({i + 1} de {len(srcs)})..."
            job["progress"] = i / len(srcs)
            slug = create_project({"name": name, "series": series, "lang": body.get("lang")})["slug"]
            try:
                r = _import_items(slug, _collect(paths))
            except Exception as e:  # noqa: BLE001
                log_error("batch_import", e)
                shutil.rmtree(pdir(slug), ignore_errors=True)
                continue
            if not r["added"]:
                shutil.rmtree(pdir(slug), ignore_errors=True)
                continue
            made.append({"slug": slug, "name": name, **r})
        if not made:
            raise RuntimeError("Nenhum capítulo foi importado.")
        return {"chapters": made}
    return {"job": start_job(work)}


@app.post("/api/batch/run")
def batch_run(body: dict):
    slugs = [s for s in body.get("slugs", []) if (DATA / s / "project.json").exists()]
    steps = body.get("steps") or ["detect", "script", "tts", "capcut"]
    if not slugs:
        raise HTTPException(400, "Escolha pelo menos um capítulo.")
    if "script" in steps and not ai_ready(load_settings()):
        raise HTTPException(400, "Conecte uma IA em Configurações antes de escrever os roteiros.")

    def work(job):
        done, failed = [], []
        n = len(slugs)
        for ci, slug in enumerate(slugs):
            name = load(slug).get("name", slug)
            per = 1 / n
            base = ci * per
            label = f"Capítulo {ci + 1} de {n} ({name})"
            try:
                p = load(slug)
                if "detect" in steps and not p.get("scenes"):
                    _wait(detect(slug, {})["job"], job, label + " · cortando", base, per * 0.1)
                p = load(slug)
                empty = [s["id"] for s in p["scenes"] if not s.get("skip") and not (s.get("text") or "").strip()]
                if "script" in steps and empty:
                    _wait(make_script(slug, {"ids": empty})["job"], job, label + " · roteiro", base + per * 0.1, per * 0.5)
                p = load(slug)
                if "tts" in steps and any(s.get("text") and not s.get("audio") and not s.get("skip") for s in p["scenes"]):
                    _wait(make_tts(slug, {})["job"], job, label + " · narração", base + per * 0.6, per * 0.3)
                if "capcut" in steps:
                    r = _wait(export_capcut(slug, {})["job"], job, label + " · CapCut", base + per * 0.9, per * 0.1)
                    done.append({"slug": slug, "name": name, "capcut": r.get("name")})
                else:
                    done.append({"slug": slug, "name": name})
            except JobCancelled:
                raise
            except Exception as e:  # noqa: BLE001
                log_error(f"batch {slug}", e)
                failed.append({"slug": slug, "name": name, "error": str(e)[:300]})
        return {"done": done, "failed": failed}
    return {"job": start_job(work)}


@app.delete("/api/projects/{slug}/pages")
def clear_pages(slug: str):
    d = pdir(slug) / "pages"
    shutil.rmtree(d)
    d.mkdir()
    with lock:
        p = load(slug)
        p["page_count"] = 0
        save(slug, p)
    return {"ok": True}


# ---------------------------------------------------------------- cenas

def _write_tiles(slug: str, strip: Image.Image) -> list[int]:
    td = pdir(slug) / "tiles"
    shutil.rmtree(td, ignore_errors=True)
    td.mkdir()
    hs = []
    for i, y in enumerate(range(0, strip.height, TILE_H)):
        t = strip.crop((0, y, strip.width, min(strip.height, y + TILE_H)))
        t.save(td / f"{i:03d}.jpg", quality=85)
        hs.append(t.height)
    return hs


@app.post("/api/projects/{slug}/detect")
def detect(slug: str, body: dict):
    if "comic" in body:
        update_project(slug, {"comic": body["comic"]})

    def work(job):
        stop_reader(slug)
        d = pdir(slug)
        pages = sorted((f for f in (d / "pages").iterdir() if f.is_file()), key=lambda f: natural_key(f.name))
        if not pages:
            raise RuntimeError("Importe as páginas do capítulo primeiro.")
        job["message"] = f"Juntando {len(pages)} páginas..."
        strip = panels.build_strip(pages)
        strip.save(d / "strip.png", compress_level=1)
        _strip_cache.clear()
        job["progress"] = 0.2
        job["message"] = "Procurando os quadros..."
        sens = body.get("sensitivity", "normal")
        gap = {"alta": 6, "normal": 10, "baixa": 18}.get(sens, 10)
        ratio = {"alta": 1.4, "normal": 1.8, "baixa": 2.5}.get(sens, 1.8)
        boxes = panels.detect_panels(strip, min_gap=int(body.get("min_gap", gap)),
                                     min_panel=int(body.get("min_panel", 150)), tol=float(body.get("tol", 6)),
                                     max_ratio=float(body.get("max_ratio", ratio)))
        tiles = _write_tiles(slug, strip)
        for sub in ("scenes", "audio", "segs"):
            shutil.rmtree(d / sub, ignore_errors=True)
        with lock:
            p = load(slug)
            p["scenes"] = []
            p["strip_size"] = list(strip.size)
            p["tiles"] = tiles
            p["tiles_v"] = uuid.uuid4().hex[:6]
            save(slug, p)
            for i, b in enumerate(boxes):
                sc = new_scene(b)
                write_crop(slug, sc)
                p["scenes"].append(sc)
                job["progress"] = 0.3 + 0.7 * (i + 1) / max(1, len(boxes))
            save(slug, p)
        start_reader(slug)   # já começa a ler os quadros pro roteiro
        return {"scenes": len(boxes)}
    return {"job": start_job(work)}


@app.post("/api/projects/{slug}/scenes")
def add_scene(slug: str, body: dict):
    """Cria uma cena nova a partir de um retângulo desenhado na tira."""
    with lock:
        p = load(slug)
        b = {k: int(body["box"][k]) for k in ("x0", "y0", "x1", "y1")}
        if b["y1"] - b["y0"] < 20 or b["x1"] - b["x0"] < 20:
            raise HTTPException(400, "Área pequena demais")
        sc = new_scene(b)
        write_crop(slug, sc)
        pos = sum(1 for s in p["scenes"] if s["box"]["y0"] < b["y0"])
        p["scenes"].insert(pos, sc)
        save(slug, p)
    return get_project(slug)


@app.post("/api/projects/{slug}/scenes/{sid}/split")
def split_scene(slug: str, sid: str, body: dict):
    with lock:
        p = load(slug)
        i = next((i for i, s in enumerate(p["scenes"]) if s["id"] == sid), None)
        if i is None:
            raise HTTPException(404, "Cena não encontrada")
        sc = p["scenes"][i]
        b = sc["box"]
        y = int(body["y"]) if "y" in body else int(b["y0"] + (b["y1"] - b["y0"]) * float(body.get("at", 0.5)))
        if y - b["y0"] < 20 or b["y1"] - y < 20:
            raise HTTPException(400, "Corte muito perto da borda")
        new = new_scene({**b, "y0": y}, effect=sc.get("effect", "none"))
        sc["box"] = {**b, "y1": y}
        write_crop(slug, sc)
        write_crop(slug, new)
        p["scenes"].insert(i + 1, new)
        save(slug, p)
    return get_project(slug)


@app.post("/api/projects/{slug}/scenes/{sid}/merge")
def merge_scene(slug: str, sid: str):
    with lock:
        p = load(slug)
        i = next((i for i, s in enumerate(p["scenes"]) if s["id"] == sid), None)
        if i is None or i + 1 >= len(p["scenes"]):
            raise HTTPException(400, "Não há próxima cena pra juntar")
        a, b = p["scenes"][i], p["scenes"][i + 1]
        a["box"] = {"x0": min(a["box"]["x0"], b["box"]["x0"]), "y0": min(a["box"]["y0"], b["box"]["y0"]),
                    "x1": max(a["box"]["x1"], b["box"]["x1"]), "y1": max(a["box"]["y1"], b["box"]["y1"])}
        a["text"] = " ".join(t for t in (a.get("text", ""), b.get("text", "")) if t)
        a["audio"], a["dur"] = None, None
        write_crop(slug, a)
        del p["scenes"][i + 1]
        save(slug, p)
    return get_project(slug)


@app.post("/api/projects/{slug}/scenes/delete")
def delete_scenes(slug: str, body: dict):
    ids = set(body.get("ids", []))
    with lock:
        p = load(slug)
        p["scenes"] = [s for s in p["scenes"] if s["id"] not in ids]
        save(slug, p)
    return get_project(slug)


# ---------------------------------------------------------------- leitura do capítulo

readers: dict[str, dict] = {}


def has_ai(cfg: dict, pid: str) -> bool:
    if pid == "ollama":
        return True
    return bool((cfg.get(f"{pid}_key") or "").strip())


def reader_of(cfg: dict) -> str:
    """IA que lê os quadros: a escolhida em "Ler os quadros", ou a do roteiro se ela enxerga imagens."""
    r = cfg.get("reader") or ""
    if r and has_ai(cfg, r):
        return r
    w = cfg.get("provider", "gemini")
    if w in ("gemini", "ollama") or providers.PROVIDERS.get(w, {}).get("vision"):
        return w
    return "gemini" if has_ai(cfg, "gemini") else "ollama"


def ai_ready(cfg: dict) -> bool:
    return has_ai(cfg, cfg.get("provider", "gemini")) and has_ai(cfg, reader_of(cfg))


def read_batch_size(cfg: dict) -> int:
    return 2 if reader_of(cfg) == "ollama" else (12 if reader_of(cfg) == "groq" else 30)


def read_parallel(cfg: dict) -> int:
    """As IAs online aguentam vários pedidos ao mesmo tempo; o Ollama no PC é um de cada vez."""
    return 1 if reader_of(cfg) == "ollama" else 2


def unread(p: dict, ids: set | None = None) -> list[tuple[int, dict]]:
    return [(n, s) for n, s in enumerate(p["scenes"], 1)
            if not s.get("skip") and (not ids or s["id"] in ids)
            and ((s.get("read") or {}).get("v") != s.get("img_v") or not (s.get("read") or {}).get("t"))]


def read_missing(slug: str, ids: set | None, stop, progress=None) -> None:
    """Lê (com a IA de visão) as cenas que ainda não foram lidas e guarda o texto na cena."""
    cfg = load_settings()
    p = load(slug)
    todo = unread(p, ids)
    total = len(todo)
    bs = read_batch_size(cfg)
    chunks = [todo[b:b + bs] for b in range(0, total, bs)]
    done = 0

    def one(chunk):
        for attempt in range(4):
            if stop():
                raise script_ai.Cancelled()
            try:
                return chunk, script_ai.read_scenes(reader_of(cfg), cfg,
                                                    [(n, scene_img(slug, s)) for n, s in chunk], p["lang"], stop,
                                                    names=series_names(p.get("series", "")))
            except RuntimeError as e:
                if "429" in str(e) and attempt < 3:   # limite por minuto do plano grátis
                    for _ in range(40 * (attempt + 1)):
                        if stop():
                            raise script_ai.Cancelled()
                        time.sleep(0.5)
                    continue
                raise

    with ThreadPoolExecutor(max_workers=read_parallel(cfg)) as pool:
        futs = [pool.submit(one, c) for c in chunks]
        try:
            for fut in as_completed(futs):
                chunk, res = fut.result()
                with lock:
                    cur = load(slug)
                    by_id = {s["id"]: s for s in cur["scenes"]}
                    for n, s in chunk:
                        c = by_id.get(s["id"])
                        if c and c.get("img_v") == s.get("img_v"):
                            c["read"] = {"v": s.get("img_v"), "t": res.get(n, "") or "(quadro sem falas)"}
                    save(slug, cur)
                done += len(chunk)
                if progress:
                    progress(done, total)
        except BaseException:
            for f in futs:
                f.cancel()
            raise


def start_reader(slug: str) -> None:
    """Lê o capítulo em segundo plano logo depois dos cortes, pro roteiro sair rápido depois."""
    r = readers.get(slug)
    if r and r.get("running"):
        return
    cfg = load_settings()
    if not ai_ready(cfg):
        return
    try:
        p = load(slug)
    except Exception:  # noqa: BLE001
        return
    todo = unread(p)
    if not todo:
        return
    st = {"running": True, "done": 0, "total": len(todo), "error": None, "stop": False}
    readers[slug] = st

    def run():
        try:
            def prog(d, t):
                st["done"], st["total"] = d, t
            read_missing(slug, None, lambda: st["stop"], prog)
        except script_ai.Cancelled:
            pass
        except Exception as e:  # noqa: BLE001
            log_error("leitura", e)
            st["error"] = str(e)
        finally:
            st["running"] = False
    threading.Thread(target=run, daemon=True).start()


def stop_reader(slug: str, wait: bool = True) -> None:
    r = readers.get(slug)
    if not r:
        return
    r["stop"] = True
    while wait and r.get("running"):
        time.sleep(0.1)


@app.get("/api/projects/{slug}/reading")
def reading_status(slug: str):
    p = load(slug)
    act = [s for s in p["scenes"] if not s.get("skip")]
    done = sum(1 for s in act if (s.get("read") or {}).get("v") == s.get("img_v"))
    r = readers.get(slug) or {}
    return {"done": done, "total": len(act), "running": bool(r.get("running")), "error": r.get("error")}


@app.post("/api/projects/{slug}/reading")
def reading_start(slug: str):
    start_reader(slug)
    return reading_status(slug)


# ---------------------------------------------------------------- roteiro

@app.post("/api/projects/{slug}/script")
def make_script(slug: str, body: dict):
    ids = set(body.get("ids") or [])
    fields = {k: body[k] for k in ("lang", "style", "guidance", "restructure", "memory", "names", "extras", "target_min") if k in body}
    if fields:
        update_project(slug, fields)

    def work(job):
        cfg = load_settings()
        stop = lambda: bool(job.get("cancel"))  # noqa: E731
        provider = cfg.get("provider", "gemini")
        p = load(slug)
        todo_ids = {s["id"] for s in p["scenes"] if not s.get("skip") and (not ids or s["id"] in ids)}
        if not todo_ids:
            raise RuntimeError("Nenhuma cena pra escrever.")
        try:
            # 1) leitura dos quadros (a parte lenta) — normalmente já foi feita em segundo plano
            stop_reader(slug)
            missing = unread(p, todo_ids)
            if missing:
                def prog(d, t):
                    job["message"] = f"Lendo os quadros... {d} de {t}"
                    job["progress"] = d / t * 0.7
                job["message"] = f"Lendo os quadros... 0 de {len(missing)}"
                read_missing(slug, todo_ids, stop, prog)
            base = 0.7 if missing else 0.0

            # 2) roteiro só com texto: rápido, e com o capítulo todo de contexto
            p = load(slug)
            mem_f = series_file(p["series"])
            memory = mem_f.read_text(encoding="utf-8") if mem_f.exists() else ""
            prev_memory = memory
            todo = [(n, s) for n, s in enumerate(p["scenes"], 1) if s["id"] in todo_ids]
            active = [s for s in p["scenes"] if not s.get("skip")]
            words = 0
            if float(p.get("target_min") or 0) > 0 and active:
                per_scene = float(p["target_min"]) * 60 / len(active) - float(p["export"].get("gap", 0.25))
                words = int(max(6, min(60, per_scene * 2.4)))   # ~2,4 palavras por segundo de narração
            batch = 70 if provider != "ollama" else 24
            previous = ""
            for b in range(0, len(todo), batch):
                check_cancel(job)
                chunk = todo[b:b + batch]
                job["message"] = f"Escrevendo o roteiro: cenas {chunk[0][0]} a {chunk[-1][0]}..."
                readings = {n: (s.get("read") or {}).get("t", "") for n, s in chunk}
                res = None
                for attempt in range(3):
                    try:
                        res = script_ai.write_script(provider, cfg, [(n, None) for n, _ in chunk],
                                                     p["lang"], p["style"], p["guidance"], memory, previous,
                                                     p.get("restructure", False), readings=readings, stop=stop,
                                                     names=series_names(p["series"]), words=words)
                        break
                    except RuntimeError as e:
                        if "429" in str(e) and attempt < 2:
                            job["message"] = "Limite da IA por minuto, esperando 30s..."
                            for _ in range(60):
                                check_cancel(job)
                                time.sleep(0.5)
                            continue
                        raise
                memory = res["memory"]
                if res.get("characters"):
                    nf = names_file(p["series"])
                    cur_names = series_names(p["series"])
                    merged = script_ai.merge_names(cur_names, res["characters"])
                    if merged != cur_names:
                        SERIES.mkdir(parents=True, exist_ok=True)
                        nf.write_text(merged, encoding="utf-8")
                with lock:
                    cur = load(slug)
                    by_id = {s["id"]: s for s in cur["scenes"]}
                    for n, s in chunk:
                        if n in res["lines"] and s["id"] in by_id:
                            tgt = by_id[s["id"]]
                            if tgt.get("text") != res["lines"][n]:
                                tgt["text"], tgt["audio"], tgt["dur"] = res["lines"][n], None, None
                            if res.get("moods", {}).get(n):
                                tgt["mood"] = res["moods"][n]
                    save(slug, cur)
                previous = "\n".join(res["lines"].get(n, "") for n, _ in chunk[-4:])
                job["progress"] = base + (1 - base) * min(1.0, (b + len(chunk)) / len(todo))
                mem_f.write_text(memory, encoding="utf-8")
            # 3) abertura (gancho + anteriormente) e final, quando o capítulo todo foi escrito
            on = p.get("extras") or {}
            if any(on.get(k, True) for k in ("hook", "prev", "end")) and len(todo) >= len(active) * 0.6:
                check_cancel(job)
                job["message"] = "Escrevendo a abertura e o final..."
                cur = load(slug)
                lines = [(n, s.get("text", "")) for n, s in enumerate([s for s in cur["scenes"] if not s.get("skip")], 1)]
                try:
                    ext = script_ai.write_extras(provider, cfg, lines, cur["lang"],
                                                 prev_memory if on.get("prev", True) else "", stop)
                    with lock:
                        cur = load(slug)
                        old_i = cur.get("intro") or {}
                        intro = {"hook_scene": ext["hook_scene"]}
                        for k in ("hook", "prev", "end"):
                            o = old_i.get(k) or {}
                            intro[k] = o if o.get("text") == ext[k] else {"text": ext[k], "audio": None, "dur": None}
                        cur["intro"] = intro
                        save(slug, cur)
                except script_ai.Cancelled:
                    raise
                except Exception as e:  # noqa: BLE001
                    log_error("abertura_final", e)
        except script_ai.Cancelled:
            raise JobCancelled() from None
        return {"scenes": len(todo_ids)}
    return {"job": start_job(work)}


# ---------------------------------------------------------------- narração

@app.post("/api/projects/{slug}/tts")
def make_tts(slug: str, body: dict):
    ids = set(body.get("ids") or [])
    redo = bool(body.get("redo"))
    fields = {k: body[k] for k in ("voice", "rate", "pitch", "mood_voice") if k in body}
    if fields:
        update_project(slug, fields)

    def work(job):
        p = load(slug)
        ad = pdir(slug) / "audio"
        ad.mkdir(exist_ok=True)
        todo = [s for s in p["scenes"] if s.get("text", "").strip() and not s.get("skip")
                and (not ids or s["id"] in ids) and (redo or not s.get("audio"))]
        intro = p.get("intro") or {}
        on = p.get("extras") or {}
        xtodo = [k for k in ("hook", "prev", "end") if not ids and on.get(k, True) and (intro.get(k) or {}).get("text")
                 and (redo or not (intro.get(k) or {}).get("audio"))]
        for k in xtodo:
            fa = ad / f"{k}_{uuid.uuid4().hex[:4]}.mp3"
            mood = {"hook": "epico", "prev": "calmo", "end": "normal"}[k]
            dr, dp, dv = tts.mood_adjust(mood) if p.get("mood_voice", True) else (0, 0, 0)
            d = tts.synth(intro[k]["text"], p["voice"], fa, int(p.get("rate", 0)) + dr, int(p.get("pitch", 0)) + dp, dv)
            with lock:
                cur = load(slug)
                ci = cur.setdefault("intro", {})
                if (ci.get(k) or {}).get("text") == intro[k]["text"]:
                    ci[k]["audio"], ci[k]["dur"] = fa.name, d
                    save(slug, cur)
        if not todo:
            if xtodo:
                return {"done": len(xtodo)}
            raise RuntimeError("Todas as cenas com texto já têm narração.")
        done = 0

        def one(s):
            f = ad / f"{s['id']}_{uuid.uuid4().hex[:4]}.mp3"
            dr, dp, dv = tts.mood_adjust(s.get("mood")) if p.get("mood_voice", True) else (0, 0, 0)
            return s, f, tts.synth(s["text"], p["voice"], f, int(p.get("rate", 0)) + dr, int(p.get("pitch", 0)) + dp, dv)

        # várias cenas ao mesmo tempo: a voz vem da internet, o tempo é quase todo espera
        with ThreadPoolExecutor(max_workers=6) as pool:
            futs = [pool.submit(one, s) for s in todo]
            for fut in as_completed(futs):
                if job.get("cancel"):
                    for x in futs:
                        x.cancel()
                    check_cancel(job)
                s, f, dur = fut.result()
                with lock:
                    cur = load(slug)
                    for c in cur["scenes"]:
                        if c["id"] == s["id"] and c.get("text") == s["text"]:
                            if c.get("audio"):
                                (ad / c["audio"]).unlink(missing_ok=True)
                            c["audio"], c["dur"], c["voice"] = f.name, round(dur, 2), p["voice"]
                    save(slug, cur)
                done += 1
                job["message"] = f"Narrando... {done} de {len(todo)} cenas prontas"
                job["progress"] = done / len(todo)
        return {"done": len(todo)}
    return {"job": start_job(work)}


@app.post("/api/tts/test")
def tts_test(body: dict):
    for old in SERIES.glob("_teste_*.mp3"):
        old.unlink(missing_ok=True)
    out = SERIES / f"_teste_{uuid.uuid4().hex[:6]}.mp3"
    try:
        tts.synth(body.get("text") or "Olá! Essa é a voz do seu recap.", body["voice"], out,
                  int(body.get("rate", 0)), int(body.get("pitch", 0)))
    except Exception as e:  # noqa: BLE001
        raise HTTPException(503, f"Não consegui gerar a voz (sem internet?): {e}") from None
    return FileResponse(out, media_type="audio/mpeg")


# ---------------------------------------------------------------- efeitos

@app.post("/api/projects/{slug}/effects")
def apply_effects(slug: str, body: dict):
    with lock:
        p = load(slug)
        allowed = [e for e in body.get("allowed", []) if e in render.EFFECTS] or ["none"]
        p["effects_allowed"] = allowed
        ids = set(body.get("ids") or [])
        targets = [s for s in p["scenes"] if not ids or s["id"] in ids]
        for s, e in zip(targets, render.pick_effects(len(targets), allowed)):
            s["effect"] = e
        save(slug, p)
    return get_project(slug)


# ---------------------------------------------------------------- exportar

def _timeline(p: dict):
    t, rows = 0.0, []
    ex = p["export"]
    fps = int(ex["fps"])
    for s in p["scenes"]:
        if s.get("skip"):
            continue
        dur = (s.get("dur") or ex["silent_dur"]) + ex["gap"]
        dur = math.ceil(dur * fps) / fps
        rows.append((s, t, dur))
        t += dur
    return rows


@app.post("/api/projects/{slug}/render")
def do_render(slug: str, body: dict):
    capcut = bool(body.get("capcut"))
    if body.get("export"):
        update_project(slug, {"export": body["export"]})

    def work(job):
        cfg = load_settings()
        p = load(slug)
        ex = p["export"]
        W, H = render.out_size(ex["aspect"], int(ex["height"]))
        fps = int(ex["fps"])
        d = pdir(slug)
        segd = d / "segs"
        segd.mkdir(exist_ok=True)
        rows = _timeline(p)
        if not rows:
            raise RuntimeError("Nenhuma cena pra exportar.")
        segs, keep = [], set()
        enc = cfg.get("encoder", "cpu")
        for i, (s, t0, dur) in enumerate(rows):
            check_cancel(job)
            opts = dict(ex, text=s.get("text", ""))
            sig = json.dumps([s["box"], s.get("img_v"), s.get("effect"), s.get("audio"), round(dur, 3), W, H, fps,
                              {k: v for k, v in opts.items() if k not in ("music", "music_vol")}],
                             sort_keys=True)
            f = segd / f"{i + 1:04d}_{hashlib.md5(sig.encode()).hexdigest()[:10]}.mp4"
            keep.add(f.name)
            if not f.exists():
                job["message"] = f"Renderizando a cena {i + 1} de {len(rows)}..."
                audio = d / "audio" / s["audio"] if s.get("audio") else None
                tmp = f.with_name("tmp_" + f.name)

                def prog(x, i=i):
                    job["progress"] = (i + x) / len(rows) * 0.95
                try:
                    render.render_segment(scene_img(slug, s), audio, dur, tmp, W, H, fps,
                                          s.get("effect", "none"), opts, enc, prog)
                except RuntimeError:
                    if enc == "cpu":
                        raise
                    job["message"] = "A placa de vídeo recusou, usando o processador..."
                    enc = "cpu"
                    render.render_segment(scene_img(slug, s), audio, dur, tmp, W, H, fps,
                                          s.get("effect", "none"), opts, enc, prog)
                os.replace(tmp, f)
            segs.append(f)
            job["progress"] = (i + 1) / len(rows) * 0.95
        for old in segd.glob("*.mp4"):
            if old.name not in keep:
                old.unlink(missing_ok=True)
        outd = d / "saida"
        outd.mkdir(exist_ok=True)
        base = slugify(p["name"]) + "_" + ex["aspect"].replace(":", "x")
        srt_text = render.srt([(t0, t0 + dur - ex["gap"] / 2, s.get("text", "")) for s, t0, dur in rows])
        (outd / f"{base}.srt").write_text(srt_text, encoding="utf-8")
        if capcut:
            job["message"] = "Montando o pacote pro CapCut..."
            cd = outd / f"{base}_capcut"
            shutil.rmtree(cd, ignore_errors=True)
            cd.mkdir()
            for i, f in enumerate(segs):
                shutil.copy2(f, cd / f"{i + 1:03d}.mp4")
            (cd / "legendas.srt").write_text(srt_text, encoding="utf-8")
            (cd / "COMO USAR NO CAPCUT.txt").write_text(
                f"1. No CapCut, crie um projeto novo na proporção {ex['aspect']}.\n"
                "2. Importe todos os arquivos .mp4 desta pasta, selecione todos (Ctrl+A) e arraste pra timeline.\n"
                "   Eles já estão numerados na ordem certa, com movimento e narração.\n"
                "3. Legendas: Texto > Legendas locais > importar 'legendas.srt'.\n", encoding="utf-8")
            res = {"folder": str(cd), "file": None, "kind": "capcut"}
        else:
            job["message"] = "Juntando tudo no vídeo final..."
            out = outd / f"{base}.mp4"
            mpath = resolve_music(ex.get("music") or "", slug)
            music = Path(mpath) if mpath else None
            render.concat(segs, out, music, float(ex.get("music_vol", 0.12)))
            res = {"file": str(out), "folder": str(outd), "kind": "mp4",
                   "url": f"/files/{slug}/saida/{out.name}?v={int(time.time())}"}
        with lock:
            cur = load(slug)
            cur["last_export"] = {"at": time.time(), **res}
            save(slug, cur)
        return res
    return {"job": start_job(work)}


# ---------------------------------------------------------------- CapCut

def capcut_dir(cfg: dict) -> str:
    return (cfg.get("capcut_dir") or "").strip() or capcut.default_drafts_dir()


@app.get("/api/capcut/status")
def capcut_status():
    d = capcut_dir(load_settings())
    return {"dir": d, "found": Path(d).is_dir(), "running": capcut.capcut_running()}


@app.post("/api/projects/{slug}/capcut")
def export_capcut(slug: str, body: dict):
    if body.get("export"):
        update_project(slug, {"export": body["export"]})

    def work(job):
        cfg = load_settings()
        p = load(slug)
        ex = p["export"]
        W, H = render.out_size(ex["aspect"], int(ex["height"]))
        rows = [s for s in p["scenes"] if not s.get("skip")]
        if not rows:
            raise RuntimeError("Nenhuma cena pra exportar.")
        sd = pdir(slug) / "scenes"
        items = []
        for i, s in enumerate(rows):
            check_cancel(job)
            img = sd / f"{s['id']}.jpg"
            if not img.exists():
                write_crop(slug, s)
            items.append({"image": str(img), "dur": s.get("dur") or ex["silent_dur"],
                          "audio": str(pdir(slug) / "audio" / s["audio"]) if s.get("audio") else None,
                          "effect": s.get("effect") or "none", "text": s.get("text", ""),
                          "shake": bool(ex.get("shake", True)) and s.get("mood") == "impacto"})
        items = add_extras(slug, p, rows, items)
        job["message"] = "Montando o projeto no CapCut..."

        def prog(x):
            job["progress"] = x * 0.95
        name = (body.get("name") or p["name"]).strip()
        res = capcut.export_draft(drafts_dir=capcut_dir(cfg), name=name, items=items, W=W, H=H,
                                  fps=int(ex.get("fps", 30)), gap=float(ex.get("gap", 0.25)),
                                  captions=bool(ex.get("captions")), caption_pos=ex.get("caption_pos", "bottom"),
                                  background=ex.get("background", "blur"),
                                  blur={0: 0.0625, 1: 0.375, 2: 0.75}.get(min(2, int(ex.get("blur", 40)) // 30), 0.375),
                                  music=resolve_music(ex.get("music") or "", slug), music_vol=float(ex.get("music_vol", 0.12)),
                                  sfx=sfx_plan(ex.get("sfx", "algumas"), len(items), float(ex.get("sfx_vol", 0.35)),
                                               [i for i, it in enumerate(items) if it.get("shake")]),
                                  progress=prog)
        res["kind"] = "capcut"
        with lock:
            cur = load(slug)
            cur["last_export"] = {"at": time.time(), **res}
            save(slug, cur)
        stat_event("export", slug=slug, name=p.get("name", slug), series=p.get("series", ""),
                   dur=float(res.get("duration") or 0), scenes=len(items))
        return res
    return {"job": start_job(work)}


def add_extras(slug: str, p: dict, rows: list[dict], items: list[dict]) -> list[dict]:
    """Coloca o gancho e o "anteriormente" no começo e o final pedindo inscrição no fim (se tiverem voz)."""
    ex = p.get("intro") or {}
    on = p.get("extras") or {}
    ad = pdir(slug) / "audio"
    sd = pdir(slug) / "scenes"
    if not rows:
        return items

    def it(key, scene, effect):
        e = ex.get(key) or {}
        if not on.get(key, True) or not e.get("text") or not e.get("audio") or not (ad / e["audio"]).exists():
            return None
        return {"image": str(sd / f"{scene['id']}.jpg"), "audio": str(ad / e["audio"]), "dur": e.get("dur") or 3,
                "effect": effect, "text": e["text"], "shake": key == "hook"}
    hs = ex.get("hook_scene") or 0
    hook_scene = rows[hs - 1] if 0 < hs <= len(rows) else rows[min(len(rows) - 1, len(rows) // 2)]
    head = [x for x in (it("hook", hook_scene, "push_in"), it("prev", rows[0], "pan_down")) if x]
    tail = [x for x in (it("end", rows[-1], "pull_back"),) if x]
    return head + items + tail


def chapter_items(slug: str, p: dict, extras=("hook", "prev", "end")) -> list[dict]:
    ex = p["export"]
    rows = [s for s in p["scenes"] if not s.get("skip")]
    sd = pdir(slug) / "scenes"
    items = []
    for s in rows:
        img = sd / f"{s['id']}.jpg"
        if not img.exists():
            write_crop(slug, s)
        items.append({"image": str(img), "dur": s.get("dur") or ex["silent_dur"],
                      "audio": str(pdir(slug) / "audio" / s["audio"]) if s.get("audio") else None,
                      "effect": s.get("effect") or "none", "text": s.get("text", ""),
                      "shake": bool(ex.get("shake", True)) and s.get("mood") == "impacto"})
    if extras:
        q = dict(p)
        q["extras"] = {k: (k in extras) and (p.get("extras") or {}).get(k, True) for k in ("hook", "prev", "end")}
        items = add_extras(slug, q, rows, items)
    return items


@app.post("/api/compilation")
def compilation(body: dict):
    slugs = [s for s in body.get("slugs", []) if (DATA / s / "project.json").exists()]
    if len(slugs) < 2:
        raise HTTPException(400, "Escolha pelo menos 2 capítulos.")

    def work(job):
        cfg = load_settings()
        ps = [(s, load(s)) for s in slugs]
        missing = [p["name"] for s, p in ps if not any(x.get("audio") for x in p["scenes"] if not x.get("skip"))]
        if missing:
            raise RuntimeError("Estes capítulos ainda não têm narração: " + ", ".join(missing))
        items = []
        for i, (s, p) in enumerate(ps):
            check_cancel(job)
            job["message"] = f"Juntando {p['name']} ({i + 1} de {len(ps)})..."
            first, last = i == 0, i == len(ps) - 1
            items += chapter_items(s, p, tuple(k for k, ok in (("hook", first), ("prev", first), ("end", last)) if ok))
        ex = ps[0][1]["export"]
        W, H = render.out_size(ex["aspect"], int(ex["height"]))
        name = (body.get("name") or "").strip() or f"{ps[0][1].get('series') or ps[0][1]['name']} - compilação"
        job["message"] = "Montando a compilação no CapCut..."
        res = capcut.export_draft(drafts_dir=capcut_dir(cfg), name=name, items=items, W=W, H=H,
                                  fps=int(ex.get("fps", 30)), gap=float(ex.get("gap", 0.25)),
                                  captions=bool(ex.get("captions")), caption_pos=ex.get("caption_pos", "bottom"),
                                  background=ex.get("background", "blur"),
                                  music=resolve_music(ex.get("music") or "", "comp"), music_vol=float(ex.get("music_vol", 0.12)),
                                  sfx=sfx_plan(ex.get("sfx", "algumas"), len(items), float(ex.get("sfx_vol", 0.35)),
                                               [i for i, it in enumerate(items) if it.get("shake")]),
                                  progress=lambda v: job.__setitem__("progress", v))
        stat_event("export", slug="+".join(slugs), name=name, series=ps[0][1].get("series", ""),
                   dur=float(res.get("duration") or 0), scenes=len(items), compilation=True)
        return {**res, "chapters": len(ps)}
    return {"job": start_job(work)}


VOICE_DEFAULT = {"pt": "pt-BR-ThalitaMultilingualNeural", "en": "en-US-AndrewMultilingualNeural", "es": "es-MX-JorgeNeural"}


@app.post("/api/projects/{slug}/clone_lang")
def clone_lang(slug: str, body: dict):
    lang = body.get("lang")
    if lang not in LANG_NAMES_PY:
        raise HTTPException(400, "Idioma inválido.")
    src = load(slug)
    if lang == src.get("lang"):
        raise HTTPException(400, "O capítulo já está nesse idioma.")
    cfg = load_settings()
    if not ai_ready(cfg):
        raise HTTPException(400, "Conecte uma IA em Configurações pra traduzir.")

    def work(job):
        job["message"] = "Copiando o capítulo..."
        name = f"{src['name']} ({LANG_NAMES_PY[lang]})"
        new = create_project({"name": name, "series": src.get("series", ""), "lang": lang})["slug"]
        d0, d1 = pdir(slug), pdir(new)
        for sub in ("pages", "scenes", "tiles"):
            if (d0 / sub).exists():
                shutil.rmtree(d1 / sub, ignore_errors=True)
                shutil.copytree(d0 / sub, d1 / sub)
        for f in d0.iterdir():
            if f.is_file() and f.name != "project.json":
                shutil.copy2(f, d1 / f.name)
        p = json.loads(json.dumps(src))
        p.update(name=name, lang=lang, voice=body.get("voice") or VOICE_DEFAULT[lang], last_export=None)
        p.pop("intro", None)
        for s in p["scenes"]:
            s["audio"], s["dur"] = None, None
        texts = {i: s["text"] for i, s in enumerate(p["scenes"]) if (s.get("text") or "").strip()}
        intro = src.get("intro") or {}
        for k, off in (("hook", 100001), ("prev", 100002), ("end", 100003)):
            if (intro.get(k) or {}).get("text"):
                texts[off] = intro[k]["text"]
        stop = lambda: bool(job.get("cancel"))  # noqa: E731
        keys = list(texts)
        done = {}
        for b in range(0, len(keys), 60):
            check_cancel(job)
            job["message"] = f"Traduzindo... {b} de {len(keys)}"
            job["progress"] = 0.1 + 0.5 * b / max(1, len(keys))
            part = {k: texts[k] for k in keys[b:b + 60]}
            got = script_ai.translate(cfg.get("provider", "gemini"), cfg, part, lang, stop)
            if len(got) < len(part) * 0.7:
                got.update(script_ai.translate(cfg.get("provider", "gemini"), cfg, {k: v for k, v in part.items() if k not in got}, lang, stop))
            done.update(got)
        if len(done) < len(texts) * 0.7:
            shutil.rmtree(d1, ignore_errors=True)
            raise RuntimeError("A IA não conseguiu traduzir o roteiro. Tente de novo.")
        for i, s in enumerate(p["scenes"]):
            if i in done:
                s["text"] = done[i]
        p["intro"] = {"hook_scene": intro.get("hook_scene", 0)}
        for k, off in (("hook", 100001), ("prev", 100002), ("end", 100003)):
            if off in done:
                p["intro"][k] = {"text": done[off], "audio": None, "dur": None}
        with lock:
            save(new, p)
        if body.get("narrate", True):
            job["message"] = "Narrando no novo idioma..."
            r = _wait(make_tts(new, {})["job"], job, "Narração", 0.6, 0.4)
        return {"slug": new, "name": name}
    return {"job": start_job(work)}


LANG_NAMES_PY = {"pt": "Português", "en": "Inglês", "es": "Espanhol"}


SHORT_MAX = 58.0


def _short_window(rows: list[dict], gap: float, want: tuple[float, float] = (35, 52)) -> tuple[int, int]:
    """Sem IA: o trecho com mais cenas fortes (épicas/tensas) que caiba no tempo."""
    strong = {"epico", "tenso", "misterio"}
    best, best_score = (0, 0), -1.0
    for i in range(len(rows)):
        t, score = 0.0, 0.0
        for k in range(i, len(rows)):
            t += (rows[k].get("dur") or 3) + gap
            if t > want[1]:
                break
            score += 1.5 if rows[k].get("mood") in strong else 1.0
            if t >= want[0] and score > best_score:
                best, best_score = (i, k), score
    if best_score < 0:                      # capítulo curto: pega do começo até caber
        t, k = 0.0, 0
        while k < len(rows) and t + (rows[k].get("dur") or 3) + gap <= want[1]:
            t += (rows[k].get("dur") or 3) + gap
            k += 1
        best = (0, max(0, k - 1))
    return best


@app.post("/api/projects/{slug}/short")
def make_short(slug: str, body: dict):
    def work(job):
        cfg = load_settings()
        p = load(slug)
        ex = p["export"]
        gap = float(ex.get("gap", 0.25))
        rows = [s for s in p["scenes"] if not s.get("skip") and s.get("text") and s.get("audio")]
        if len(rows) < 3:
            raise RuntimeError("Narre o capítulo primeiro: o Short usa as falas e a voz que já estão prontas.")
        job["message"] = "Escolhendo o melhor momento..."
        hook = cta = ""
        a, b = _short_window(rows, gap)
        if ai_ready(cfg):
            try:
                r = script_ai.pick_short(cfg.get("provider", "gemini"), cfg,
                                         [(i + 1, s["text"], float(s.get("dur") or 3)) for i, s in enumerate(rows)],
                                         p["lang"], lambda: bool(job.get("cancel")))
                ia, ib = r["start"] - 1, r["end"] - 1
                if 0 <= ia <= ib < len(rows):
                    tot = sum((rows[k].get("dur") or 3) + gap for k in range(ia, ib + 1))
                    while tot > SHORT_MAX - 8 and ib > ia:          # garante espaço pro gancho e o final
                        tot -= (rows[ib].get("dur") or 3) + gap
                        ib -= 1
                    if tot >= 15:
                        a, b = ia, ib
                hook, cta = r["hook"], r["cta"]
            except script_ai.Cancelled:
                raise JobCancelled() from None
            except Exception as e:  # noqa: BLE001
                log_error("short_ia", e)
        L = p["lang"]
        hook = hook or {"pt": "Ninguém esperava o que ele fez nesse capítulo...", "es": "Nadie esperaba lo que hizo en este capítulo...",
                        "en": "Nobody expected what he did in this chapter..."}.get(L, "")
        cta = cta or {"pt": "Veja o capítulo completo no canal!", "es": "¡Mira el capítulo completo en el canal!",
                      "en": "Watch the full chapter on the channel!"}.get(L, "")
        check_cancel(job)
        job["message"] = "Narrando o gancho e o final..."
        ad = pdir(slug) / "audio"
        ad.mkdir(exist_ok=True)
        extra = {}
        for key, text in (("hook", hook), ("cta", cta)):
            fa = ad / f"short_{key}_{uuid.uuid4().hex[:4]}.mp3"
            dr, dp, dv = tts.mood_adjust("epico") if key == "hook" else (0, 0, 0)
            extra[key] = (fa, tts.synth(text, p["voice"], fa, int(p.get("rate", 0)) + dr, int(p.get("pitch", 0)) + dp, dv), text)
        sd = pdir(slug) / "scenes"
        chosen = rows[a:b + 1]

        def img(s):
            f = sd / f"{s['id']}.jpg"
            if not f.exists():
                write_crop(slug, s)
            return str(f)
        effects = ["push_in", "pan_down", "pull_back", "pan_up"]
        items = [{"image": img(chosen[0]), "audio": str(extra["hook"][0]), "dur": extra["hook"][1], "effect": "push_in", "text": extra["hook"][2]}]
        for i, s in enumerate(chosen):
            items.append({"image": img(s), "audio": str(ad / s["audio"]), "dur": s.get("dur") or 3,
                          "effect": s.get("effect") or effects[i % 4], "text": s.get("text", "")})
        items.append({"image": img(chosen[-1]), "audio": str(extra["cta"][0]), "dur": extra["cta"][1], "effect": "pull_back", "text": extra["cta"][2]})
        job["message"] = "Montando o Short no CapCut..."
        W, H = render.out_size("9:16", int(ex.get("height", 1080)))
        res = capcut.export_draft(drafts_dir=capcut_dir(cfg), name=f"{p['name']} - Short", items=items, W=W, H=H,
                                  fps=int(ex.get("fps", 30)), gap=0.15, captions=bool(body.get("captions", ex.get("captions"))),
                                  caption_pos="middle", background="blur",
                                  music=resolve_music(ex.get("music") or "", slug), music_vol=float(ex.get("music_vol", 0.12)),
                                  sfx=sfx_plan("todas" if ex.get("sfx", "algumas") != "nenhum" else "nenhum", len(items), float(ex.get("sfx_vol", 0.35))),
                                  progress=lambda v: job.__setitem__("progress", 0.3 + v * 0.7))
        stat_event("short", slug=slug, name=p.get("name", slug), dur=float(res.get("duration") or 0))
        return {**res, "scenes": len(chosen), "hook": hook, "cta": cta}
    return {"job": start_job(work)}


@app.get("/api/projects/{slug}/srt", response_class=PlainTextResponse)
def get_srt(slug: str):
    p = load(slug)
    gap = p["export"]["gap"]
    return render.srt([(t0, t0 + dur - gap / 2, s.get("text", "")) for s, t0, dur in _timeline(p)])


# ---------------------------------------------------------------- tarefas

# ---------------------------------------------------------------- YouTube: thumbnail, título, descrição

THUMB_PRESETS = [("versus", "amarelo"), ("trio", "ciano"), ("heroi", "roxo")]


def promo_dir(slug: str) -> Path:
    d = pdir(slug) / "youtube"
    d.mkdir(exist_ok=True)
    return d


def load_promo(slug: str) -> dict | None:
    f = promo_dir(slug) / "promo.json"
    if not f.exists():
        return None
    try:
        return json.loads(f.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return None


def save_promo(slug: str, pr: dict) -> None:
    f = promo_dir(slug) / "promo.json"
    tmp = f.with_suffix(f".{threading.get_ident()}.tmp")
    tmp.write_text(json.dumps(pr, ensure_ascii=False, indent=1), encoding="utf-8")
    _replace(tmp, f)


def promo_view(slug: str, pr: dict | None) -> dict | None:
    if not pr:
        return None
    pr = json.loads(json.dumps(pr))
    for i, t in enumerate(pr.get("thumbs", [])):
        t["url"] = f"/files/{slug}/youtube/thumb_{i}.jpg?v={t.get('v', 0)}"
    return pr


def web_dir(slug: str) -> Path:
    return promo_dir(slug) / "web"


def promo_img(slug: str, by_id: dict, x: str):
    """Imagem de uma cena do capítulo ou de uma arte baixada da internet (web_...)."""
    if x.startswith("web_"):
        f = web_dir(slug) / f"{x}.jpg"
        if not f.exists():
            return None
        im = Image.open(f).convert("RGB")
        if im.height > im.width * 1.2:      # capa em pé: tira a faixa de baixo, onde fica o logo/título
            im = im.crop((0, int(im.height * 0.03), im.width, int(im.height * 0.74)))
        return im
    return scene_img(slug, by_id[x]) if x in by_id else None


def render_promo_thumb(slug: str, p: dict, pr: dict, i: int) -> None:
    t = pr["thumbs"][i]
    by_id = {s["id"]: s for s in p["scenes"]}
    imgs = [im for im in (promo_img(slug, by_id, x) for x in t.get("scenes", [])) if im is not None][:3]
    im = promo.render_thumb(imgs, t.get("text", ""), t.get("hl", ""), t.get("style", "impacto"), t.get("color", "amarelo"),
                            t.get("pair"), t.get("tag", ""))
    im.save(promo_dir(slug) / f"thumb_{i}.jpg", quality=92)
    t["v"] = int(time.time() * 1000)


def rank_scenes(slug: str, p: dict, prefer: list[int]) -> list[str]:
    """Cenas pra thumbnail: as que a IA escolheu (se forem bonitas) + as mais chamativas do capítulo."""
    scores = {}
    for s in p["scenes"]:
        if s.get("skip"):
            continue
        t = pdir(slug) / "scenes" / f"{s['id']}_t.jpg"
        try:
            im = Image.open(t) if t.exists() else scene_img(slug, s)
            scores[s["id"]] = promo.visual_score(im)
        except Exception:  # noqa: BLE001
            pass
    if not scores:
        return []
    good = sorted(scores.values())[len(scores) // 3]          # pelo menos acima do terço mais fraco
    out = []
    for n in prefer:
        sid = p["scenes"][n - 1]["id"]
        if sid in scores and scores[sid] >= good and sid not in out:
            out.append(sid)
    for sid in sorted(scores, key=scores.get, reverse=True):
        if sid not in out:
            out.append(sid)
    return out


@app.get("/api/projects/{slug}/promo")
def get_promo(slug: str):
    load(slug)
    return {"promo": promo_view(slug, load_promo(slug)), "styles": promo.STYLES, "colors": list(promo.COLORS)}


@app.post("/api/projects/{slug}/promo")
def make_promo(slug: str, body: dict):
    extra = str(body.get("extra") or "")
    query = str(body.get("query") or "").strip()

    def work(job):
        cfg = load_settings()
        stop = lambda: bool(job.get("cancel"))  # noqa: E731
        provider = cfg.get("provider", "gemini")
        if not ai_ready(cfg):
            raise RuntimeError("Configure a IA (Gemini ou Ollama) em Configurações primeiro.")
        p = load(slug)
        if not p["scenes"]:
            raise RuntimeError("Corte as cenas do capítulo primeiro.")
        try:
            stop_reader(slug)
            missing = unread(p)
            if missing:
                def prog(d, t):
                    job["message"] = f"Lendo o capítulo... {d} de {t}"
                    job["progress"] = d / t * 0.6
                read_missing(slug, None, stop, prog)
                p = load(slug)
            job["message"] = "Criando títulos, descrição e textos da thumbnail..."
            job["progress"] = 0.65
            pkg = None
            for attempt in range(3):
                try:
                    pkg = promo.generate(provider, cfg, p, p.get("lang", "pt"), extra, stop)
                    break
                except RuntimeError as e:
                    if "429" in str(e) and attempt < 2:
                        job["message"] = "Limite da IA por minuto, esperando 30s..."
                        for _ in range(60):
                            check_cancel(job)
                            time.sleep(0.5)
                        continue
                    raise
        except script_ai.Cancelled:
            raise JobCancelled() from None
        check_cancel(job)
        job["message"] = "Montando as thumbnails..."
        job["progress"] = 0.85
        ranked = rank_scenes(slug, p, pkg["scenes"])
        # a IA de visão escolhe entre as candidatas (evita quadro só de texto, balão, tela de sistema)
        try:
            job["message"] = "Escolhendo as melhores cenas pra thumbnail..."
            by_id = {s["id"]: s for s in p["scenes"]}
            cand = [(sid, Image.open(pdir(slug) / "scenes" / f"{sid}_t.jpg") if (pdir(slug) / "scenes" / f"{sid}_t.jpg").exists() else scene_img(slug, by_id[sid]))
                    for sid in ranked[:30] if sid in by_id]
            best = promo.pick_scenes_ai(provider, cfg, cand, stop) if cand else []
            if best:
                ranked = best + [x for x in ranked if x not in best]
        except script_ai.Cancelled:
            raise JobCancelled() from None
        except Exception as e:  # noqa: BLE001
            log_error("escolher cenas da thumbnail", e)
        texts = pkg["thumb_texts"]
        # artes prontas do manhwa (capas e banners oficiais): ficam bem melhores que os quadros
        web = []
        q = query or p.get("series") or ""
        if len(re.sub(r"[^\w]", "", q)) >= 4:
            job["message"] = f"Buscando artes de \"{q}\" na internet..."
            found = webart.search(q)
            banners = [x for x in found if x["kind"] == "banner"][:1]
            covers = [x for x in found if x["kind"] != "banner"][:7]
            with ThreadPoolExecutor(4) as pool:
                for wid in pool.map(lambda x: _try_dl(x["url"], web_dir(slug)), banners + covers):
                    if wid:
                        web.append(wid)
            check_cancel(job)
        covers_ids = web[1:] if len(web) > 2 else web
        r = ranked or []
        def pick(*idx):
            return [r[k % len(r)] for k in idx] if r else []
        def wpick(*idx):
            return [covers_ids[k % len(covers_ids)] for k in idx] if covers_ids else []
        has_web = len(web) >= 2
        thumbs = [
            {"style": "versus", "color": "amarelo", "scenes": wpick(len(covers_ids) - 1, 0) if has_web else pick(3, 0), "pair": pkg["versus"], "text": texts[0], "hl": pkg["highlight"][0], "tag": ""},
            {"style": "trio", "color": "roxo", "scenes": wpick(1, 2, 3) if has_web else pick(1, 4, 5), "pair": pkg["versus"], "text": texts[0], "hl": pkg["highlight"][0], "tag": ""},
            {"style": "heroi", "color": "ciano", "scenes": web[:1] if has_web else pick(2), "pair": pkg["versus"], "text": pkg["label"], "hl": "", "tag": ""},
        ]
        pr = {**pkg, "thumbs": thumbs, "title": 0, "thumb": 0, "ranked": ranked[:24], "web": web, "query": q, "created": time.time()}
        for i in range(len(thumbs)):
            check_cancel(job)
            render_promo_thumb(slug, p, pr, i)
        save_promo(slug, pr)
        return {"ok": True}
    return {"job": start_job(work)}


def _try_dl(url: str, folder: Path) -> str | None:
    try:
        return webart.download(url, folder)
    except Exception:  # noqa: BLE001
        return None


@app.get("/api/projects/{slug}/promo/web")
def search_web_art(slug: str, q: str = ""):
    load(slug)
    res = webart.search(q)
    if not res:
        raise HTTPException(404, "Não achei artes desse manhwa. Tente o nome em inglês ou o original (ex.: Solo Leveling, Na Honjaman Level Up).")
    return {"results": res}


_thumb_cache: dict[str, bytes] = {}


@app.get("/api/webthumb")
def web_thumb(u: str):
    """Miniatura das artes da internet passando pelo app (o MangaDex bloqueia imagem embutida em outro site)."""
    import urllib.parse as up
    host = up.urlparse(u).hostname or ""
    if not (host.endswith("anilist.co") or host.endswith("mangadex.org")):
        raise HTTPException(400)
    if u not in _thumb_cache:
        try:
            data = webart._get(u, timeout=30)
        except Exception:  # noqa: BLE001
            raise HTTPException(404) from None
        if len(_thumb_cache) > 300:
            _thumb_cache.clear()
        _thumb_cache[u] = data
    from fastapi import Response
    return Response(_thumb_cache[u], media_type="image/jpeg", headers={"Cache-Control": "max-age=86400"})


@app.post("/api/projects/{slug}/promo/web")
def add_web_art(slug: str, body: dict):
    pr = load_promo(slug)
    if not pr:
        raise HTTPException(404, "Gere o pacote do YouTube primeiro.")
    try:
        wid = webart.download(str(body.get("url") or ""), web_dir(slug))
    except Exception as e:  # noqa: BLE001
        raise HTTPException(400, f"Não consegui baixar essa imagem: {e}") from None
    pr.setdefault("web", [])
    if wid not in pr["web"]:
        pr["web"].insert(0, wid)
    if body.get("q"):
        pr["query"] = str(body["q"])
    save_promo(slug, pr)
    return {"id": wid, "promo": promo_view(slug, pr)}


@app.put("/api/projects/{slug}/promo")
def edit_promo(slug: str, body: dict):
    pr = load_promo(slug)
    if not pr:
        raise HTTPException(404, "Gere o pacote do YouTube primeiro.")
    for k in ("titles", "description", "hashtags", "tags", "title", "thumb"):
        if k in body:
            pr[k] = body[k]
    save_promo(slug, pr)
    return {"promo": promo_view(slug, pr)}


@app.post("/api/projects/{slug}/promo/thumb")
def edit_promo_thumb(slug: str, body: dict):
    pr = load_promo(slug)
    if not pr:
        raise HTTPException(404, "Gere o pacote do YouTube primeiro.")
    i = int(body.get("i", 0))
    if not 0 <= i < len(pr["thumbs"]):
        raise HTTPException(400, "Thumbnail inválida")
    t = pr["thumbs"][i]
    for k in ("scenes", "text", "hl", "style", "color", "pair", "tag"):
        if k in body:
            t[k] = body[k]
    if t.get("style") not in promo.STYLES:
        t["style"] = "impacto"
    if t.get("color") not in promo.COLORS:
        t["color"] = "amarelo"
    render_promo_thumb(slug, load(slug), pr, i)
    save_promo(slug, pr)
    return {"promo": promo_view(slug, pr)}


@app.post("/api/projects/{slug}/promo/save")
def save_promo_files(slug: str, body: dict):
    """Salva a thumbnail escolhida e um .txt com título, descrição e tags, prontos pra subir no YouTube."""
    pr = load_promo(slug)
    if not pr:
        raise HTTPException(404, "Gere o pacote do YouTube primeiro.")
    d = promo_dir(slug)
    ti = int(pr.get("thumb", 0))
    src = d / f"thumb_{ti}.jpg"
    if src.exists():
        shutil.copyfile(src, d / "thumbnail.jpg")
    titles = pr.get("titles") or [""]
    title = titles[min(int(pr.get("title", 0)), len(titles) - 1)]
    txt = (f"TÍTULO\n{title}\n\nDESCRIÇÃO\n{promo.full_description(pr)}\n\n"
           f"TAGS (cole no campo Tags do YouTube)\n{', '.join(pr.get('tags') or [])}\n\n"
           f"OUTROS TÍTULOS\n" + "\n".join(t for t in titles if t != title) + "\n")
    (d / "titulo e descricao.txt").write_text(txt, encoding="utf-8")
    return {"folder": str(d), "thumbnail": str(d / "thumbnail.jpg")}


# ---------------------------------------------------------------- estatísticas e painel

STATS = DATA / "_estatisticas.json"
_stats_lock = threading.Lock()
MIN_SAVED_PER_VIDEO_MIN = 25      # minutos de edição manual por minuto de vídeo de recap (estimativa)


def _read_json(f: Path, default):
    try:
        return json.loads(f.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def stat_event(kind: str, **kw) -> None:
    with _stats_lock:
        st = _read_json(STATS, {"events": []})
        st["events"].append({"kind": kind, "t": time.time(), **kw})
        st["events"] = st["events"][-5000:]
        _replace_write(STATS, json.dumps(st, ensure_ascii=False))


def _replace_write(f: Path, text: str) -> None:
    tmp = f.with_name(f.name + f".{threading.get_ident()}.tmp")
    tmp.write_text(text, encoding="utf-8")
    _replace(tmp, f)


@app.get("/api/dashboard")
def dashboard():
    ev = _read_json(STATS, {"events": []})["events"]
    exports = [e for e in ev if e["kind"] == "export"]
    seen = {e.get("slug") for e in exports}
    plist = projects()
    for p in plist:                                    # exportações de antes do painel existir
        le = p.get("exported")
        if le and p["slug"] not in seen:
            exports.append({"kind": "export", "t": le.get("at", p["updated"]), "slug": p["slug"], "name": p["name"],
                            "series": p["series"], "dur": float(le.get("duration") or 0), "scenes": p["scenes"]})
    now = time.time()
    week = 7 * 86400
    total_min = sum(e.get("dur", 0) for e in exports) / 60
    weeks = []
    for k in range(7, -1, -1):
        a, b = now - (k + 1) * week, now - k * week
        weeks.append({"start": a, "count": sum(1 for e in exports if a <= e["t"] < b)})
    series: dict[str, int] = {}
    for e in exports:
        series[e.get("series") or "Sem série"] = series.get(e.get("series") or "Sem série", 0) + 1
    posts = load_posts()
    upcoming = sorted((p for p in posts if p["status"] in ("aguardando", "enviando", "agendado")), key=lambda p: p["when"])[:6]
    chs = {c["id"]: c for c in channels_public()}
    return {
        "videos": len(exports), "videos_week": sum(1 for e in exports if e["t"] >= now - week),
        "minutes": round(total_min, 1), "hours_saved": round(total_min * MIN_SAVED_PER_VIDEO_MIN / 60, 1),
        "chapters": len(plist), "scenes_narrated": sum(p["voiced"] for p in plist),
        "in_progress": [p for p in plist if not p.get("exported") and p["pages"]][:4],
        "weeks": weeks, "series": sorted(series.items(), key=lambda kv: -kv[1])[:5],
        "posted": sum(1 for p in posts if p["status"] in ("publicado", "agendado")),
        "upcoming": [{**p, "channel_name": chs.get(p["channel"], {}).get("name", "?"),
                      "platform": chs.get(p["channel"], {}).get("platform", "")} for p in upcoming],
        "recent": sorted(exports, key=lambda e: -e["t"])[:5],
    }


# ---------------------------------------------------------------- canais e postagens

CHANNELS = SETTINGS.parent / "canais.json"     # tokens ficam junto da config, fora da pasta de capítulos
POSTS = DATA / "_postagens.json"
OAUTH_PORT = 53682
REDIRECT = f"http://127.0.0.1:{OAUTH_PORT}/callback"
_pub_lock = threading.Lock()
_oauth: dict = {}


def load_channels() -> dict:
    return _read_json(CHANNELS, {"creds": {}, "channels": []})


def save_channels(d: dict) -> None:
    _replace_write(CHANNELS, json.dumps(d, ensure_ascii=False, indent=1))


BUILTIN_APPS = ASSETS / "apps.json"     # app oficial do Recap Studio no Google e no TikTok (quando aprovado)


def creds_for(platform: str) -> dict:
    """Usa o app que o usuário configurou em Avançado; se não tiver, o app oficial embutido."""
    own = load_channels()["creds"].get(platform) or {}
    if own.get("client_id") and own.get("client_secret"):
        return own
    b = _read_json(BUILTIN_APPS, {})
    srv = b.get("server")
    if srv:
        cfg = _server_config(srv)
        cid = (cfg.get(platform) or {}).get("client_id")
        if cid:
            return {"client_id": cid, "server": srv}
    return b.get(platform) or {}


_srv_cache: dict = {}


def _server_config(srv: str) -> dict:
    """Pega no servidor do Recap Studio os IDs públicos dos apps oficiais (com cache de 10 min)."""
    hit = _srv_cache.get(srv)
    if hit and time.time() - hit[0] < 600:
        return hit[1]
    try:
        import urllib.request  # noqa: PLC0415
        with urllib.request.urlopen(urllib.request.Request(srv.rstrip("/") + "/config", headers={"User-Agent": "RecapStudio"}), timeout=10) as r:
            cfg = json.loads(r.read())
    except Exception:  # noqa: BLE001
        cfg = hit[1] if hit else {}
    _srv_cache[srv] = (time.time(), cfg)
    return cfg


def channels_public() -> list[dict]:
    return [{k: c.get(k) for k in ("id", "name", "platform", "avatar")} for c in load_channels()["channels"]]


def load_posts() -> list[dict]:
    return _read_json(POSTS, [])


def save_posts(ps: list[dict]) -> None:
    _replace_write(POSTS, json.dumps(ps, ensure_ascii=False, indent=1))


def update_post(pid: str, **kw) -> dict | None:
    with _pub_lock:
        ps = load_posts()
        for p in ps:
            if p["id"] == pid:
                p.update(kw)
                save_posts(ps)
                return p
    return None


@app.get("/api/channels")
def channels_get():
    d = load_channels()
    return {"channels": channels_public(), "redirect": REDIRECT,
            "creds": {k: {"client_id": v.get("client_id", ""), "has_secret": bool(v.get("client_secret"))} for k, v in d["creds"].items()},
            "builtin": {k: bool(not (d["creds"].get(k) or {}).get("client_secret") and creds_for(k).get("client_id")) or
                        bool((_read_json(BUILTIN_APPS, {}).get(k) or {}).get("client_id")) for k in ("youtube", "tiktok")},
            "pending": _oauth.get("result")}


@app.post("/api/channels/creds")
def channels_creds(body: dict):
    plat = body.get("platform")
    if plat not in ("youtube", "tiktok"):
        raise HTTPException(400)
    d = load_channels()
    cur = d["creds"].get(plat, {})
    cur["client_id"] = (body.get("client_id") or "").strip()
    if body.get("client_secret"):
        cur["client_secret"] = body["client_secret"].strip()
    d["creds"][plat] = cur
    save_channels(d)
    return channels_get()


def _oauth_server(platform: str, state: str) -> None:
    """Servidor de uma vez só na porta fixa, que recebe a volta do login."""
    import http.server  # noqa: PLC0415

    class H(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            if not self.path.startswith("/callback"):
                self.send_response(404)
                self.end_headers()
                return
            ok, msg = False, ""
            if q.get("state", [""])[0] != state:
                msg = "Esse login não foi pedido pelo app. Tente conectar de novo."
            elif q.get("error"):
                msg = "Você cancelou ou o site recusou o login: " + q["error"][0]
            else:
                try:
                    d = load_channels()
                    ch = publish.exchange(platform, creds_for(platform), q["code"][0], REDIRECT, state)
                    d["channels"] = [c for c in d["channels"] if not (c["platform"] == platform and c["id"] == ch["id"])] + [ch]
                    save_channels(d)
                    ok, msg = True, f"Canal \"{ch['name']}\" conectado."
                except Exception as e:  # noqa: BLE001
                    log_error("oauth", e)
                    msg = f"Não consegui conectar: {e}"
            _oauth["result"] = {"ok": ok, "message": msg, "t": time.time()}
            page = (f"<!doctype html><meta charset='utf-8'><title>Recap Studio</title><body style='font-family:system-ui;background:#111;color:#eee;"
                    f"display:grid;place-items:center;height:90vh;text-align:center'><div><h2>{'✅' if ok else '⚠️'} {html_escape(msg)}</h2>"
                    "<p>Pode fechar esta aba e voltar pro Recap Studio.</p></div>").encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(page)))
            self.end_headers()
            self.wfile.write(page)
            _oauth["done"] = True

    old = _oauth.get("server")
    if old:
        try:
            old.shutdown()
            old.server_close()
        except Exception:  # noqa: BLE001
            pass
    try:
        srv = http.server.HTTPServer(("127.0.0.1", OAUTH_PORT), H)
    except OSError:
        raise HTTPException(409, f"A porta {OAUTH_PORT} está ocupada. Feche outros programas e tente de novo.") from None
    _oauth.update(server=srv, done=False, result=None)

    def run():
        deadline = time.time() + 600
        srv.timeout = 1
        while not _oauth.get("done") and time.time() < deadline:
            srv.handle_request()
        srv.server_close()
        if _oauth.get("server") is srv:
            _oauth["server"] = None
    threading.Thread(target=run, daemon=True).start()


def html_escape(s: str) -> str:
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


@app.post("/api/channels/connect")
def channels_connect(body: dict):
    plat = body.get("platform")
    cr = creds_for(plat or "")
    if not cr.get("client_id") or not (cr.get("client_secret") or cr.get("server")):
        raise HTTPException(400, "Essa conexão ainda não está liberada nesta versão. Em Avançado dá pra usar um app próprio.")
    state = publish.new_state()
    _oauth_server(plat, state)
    return {"url": publish.auth_url(plat, cr["client_id"], REDIRECT, state)}


@app.get("/api/channels/{cid}/tiktok")
def channel_tiktok_info(cid: str):
    d = load_channels()
    ch = next((c for c in d["channels"] if c["id"] == cid and c["platform"] == "tiktok"), None)
    if not ch:
        raise HTTPException(404, "Canal não encontrado.")
    try:
        new = publish.refresh(ch, creds_for("tiktok"))
    except Exception as e:  # noqa: BLE001
        raise HTTPException(400, str(e)) from None
    if new is not ch:
        d["channels"] = [new if c["id"] == cid else c for c in d["channels"]]
        save_channels(d)
    return publish.tiktok_creator(new)


VIDEO_EXT = {".mp4", ".mov", ".m4v", ".webm"}


@app.get("/api/localvideo")
def local_video(path: str):
    f = Path(path)
    if f.suffix.lower() not in VIDEO_EXT or not f.is_file():
        raise HTTPException(404)
    return FileResponse(f, media_type="video/mp4" if f.suffix.lower() != ".webm" else "video/webm")


@app.delete("/api/channels/{cid}")
def channels_delete(cid: str):
    d = load_channels()
    d["channels"] = [c for c in d["channels"] if c["id"] != cid]
    save_channels(d)
    return channels_get()


@app.get("/api/posts")
def posts_get():
    chs = {c["id"]: c for c in channels_public()}
    return {"posts": sorted(({**p, "channel_name": chs.get(p["channel"], {}).get("name", "Canal removido"),
                              "platform": chs.get(p["channel"], {}).get("platform", "")} for p in load_posts()),
                            key=lambda p: -p["when"] if p["status"] in ("publicado", "erro", "agendado") else p["when"]),
            "channels": list(chs.values())}


@app.post("/api/posts")
def posts_add(body: dict):
    video = Path(body.get("video") or "")
    if not video.is_file():
        raise HTTPException(400, "Escolha o arquivo do vídeo (o MP4 que o CapCut exportou).")
    targets = body.get("channels") or ([body["channel"]] if body.get("channel") else [])
    chs = {c["id"]: c for c in channels_public()}
    targets = [t for t in targets if t in chs]
    if not targets:
        raise HTTPException(400, "Escolha pelo menos um canal.")
    title = (body.get("title") or "").strip()
    if not title:
        raise HTTPException(400, "Escreva o título do vídeo.")
    when = float(body.get("when") or time.time())
    thumb = body.get("thumb") or ""
    tt = body.get("tiktok") or {}
    for t in targets:
        if chs[t]["platform"] != "tiktok":
            continue
        o = tt.get(t) or {}
        if not o.get("privacy"):
            raise HTTPException(400, "Escolha quem pode ver o vídeo no TikTok.")
        if o.get("brand_content") and o["privacy"] == "SELF_ONLY":
            raise HTTPException(400, "Conteúdo de marca não pode ser \"Só eu\".")
        if not o.get("consent"):
            raise HTTPException(400, "Confirme o aviso do TikTok antes de agendar.")
    made = []
    with _pub_lock:
        ps = load_posts()
        for t in targets:
            p = {"id": uuid.uuid4().hex[:10], "channel": t, "video": str(video), "title": title,
                 "description": body.get("description") or "", "tags": [x.strip() for x in (body.get("tags") or "").split(",") if x.strip()],
                 "when": when, "kind": body.get("kind") or "video", "thumb": thumb if thumb and Path(thumb).is_file() else "",
                 "status": "aguardando", "progress": 0.0, "message": "", "url": "", "created": time.time(),
                 "slug": body.get("slug") or ""}
            if chs[t]["platform"] == "tiktok":
                o = tt.get(t) or {}
                p["tiktok"] = {k: o.get(k) for k in ("privacy", "comment", "duet", "stitch", "brand_organic", "brand_content")}
            ps.append(p)
            made.append(p)
        save_posts(ps)
    _pub_wake.set()
    return {"posts": made}


@app.delete("/api/posts/{pid}")
def posts_delete(pid: str):
    with _pub_lock:
        ps = load_posts()
        p = next((x for x in ps if x["id"] == pid), None)
        if p and p["status"] == "enviando":
            p["cancel"] = True
            save_posts(ps)
            return {"ok": True}
        save_posts([x for x in ps if x["id"] != pid])
    return {"ok": True}


@app.post("/api/posts/{pid}/retry")
def posts_retry(pid: str):
    update_post(pid, status="aguardando", message="", progress=0.0, cancel=False)
    _pub_wake.set()
    return {"ok": True}


_pub_wake = threading.Event()


def _due(p: dict, plat: str) -> bool:
    # YouTube: sobe assim que dá (ele mesmo publica na hora marcada). TikTok: sobe na hora marcada.
    return p["status"] == "aguardando" and (plat == "youtube" or p["when"] <= time.time())


def _tiktok_poll(chs: dict) -> None:
    """Confere no TikTok se os vídeos enviados já apareceram no perfil."""
    for p in load_posts():
        if p.get("status") != "processando" or not p.get("publish_id"):
            continue
        ch = chs.get(p["channel"])
        if not ch:
            continue
        try:
            st, why = publish.tiktok_check(publish.refresh(ch, creds_for("tiktok")), p["publish_id"])
        except Exception as e:  # noqa: BLE001
            log_error("status tiktok", e)
            continue
        if st == "PUBLISH_COMPLETE" or st == "SEND_TO_USER_INBOX":
            msg = ("Publicado como \"Só eu\". Depois que o TikTok aprovar o app, dá pra postar público."
                   if p.get("privacy") == "SELF_ONLY" else "Publicado no TikTok.")
            update_post(p["id"], status="publicado", message=msg)
        elif st == "FAILED":
            update_post(p["id"], status="erro", message=f"O TikTok recusou o vídeo: {why or 'sem motivo informado'}.")
        elif time.time() - p.get("sent", time.time()) > 3600:
            update_post(p["id"], status="publicado", message="Enviado. O TikTok ainda não confirmou: confira no app do TikTok.")


def _publisher() -> None:
    while True:
        _pub_wake.wait(20)
        _pub_wake.clear()
        try:
            d = load_channels()
            chs = {c["id"]: c for c in d["channels"]}
            _tiktok_poll(chs)
            for p in load_posts():
                ch = chs.get(p["channel"])
                if not ch or not _due(p, ch["platform"]):
                    continue
                plat = ch["platform"]
                update_post(p["id"], status="enviando", progress=0.0, message="Enviando...")
                try:
                    ch = publish.refresh(ch, creds_for(plat))
                    d2 = load_channels()
                    d2["channels"] = [ch if c["id"] == ch["id"] else c for c in d2["channels"]]
                    save_channels(d2)

                    def prog(x, pid=p["id"]):
                        update_post(pid, progress=round(x, 3), message=f"Enviando... {int(x * 100)}%")

                    def cancel(pid=p["id"]):
                        q = next((y for y in load_posts() if y["id"] == pid), None)
                        return not q or q.get("cancel")
                    video = Path(p["video"])
                    if not video.is_file():
                        raise publish.PublishError("O arquivo do vídeo não existe mais nesse lugar.")
                    if plat == "youtube":
                        r = publish.youtube_upload(ch, video, p["title"], p["description"], p["tags"], p["when"],
                                                   short=p["kind"] == "short", progress=prog, cancel=cancel)
                        if p.get("thumb"):
                            try:
                                publish.youtube_thumbnail(ch, r["id"], Path(p["thumb"]))
                            except publish.PublishError as e:
                                log_error("thumbnail", e)
                        future = p["when"] > time.time() + 60
                        update_post(p["id"], status="agendado" if future else "publicado", progress=1.0, url=r["url"],
                                    message="O YouTube publica sozinho na hora marcada." if future else "Publicado.")
                    else:
                        r = publish.tiktok_upload(ch, video, (p["title"] + " " + p["description"]).strip(), p.get("tiktok"),
                                                  progress=prog, cancel=cancel)
                        update_post(p["id"], status="processando", progress=1.0, publish_id=r["id"], privacy=r["privacy"],
                                    sent=time.time(), message="Enviado. O TikTok pode levar alguns minutos pra processar antes de aparecer no seu perfil.")
                    stat_event("post", platform=plat, post=p["id"])
                except Exception as e:  # noqa: BLE001
                    log_error(f"postagem {plat}", e)
                    msg = str(e)
                    if "uploadLimitExceeded" in msg or "quotaExceeded" in msg:
                        msg = "Limite diário do YouTube atingido. Tento de novo amanhã ou clique em Tentar de novo."
                    elif "Envio cancelado" in msg:
                        update_post(p["id"], status="cancelado", message="Envio cancelado.")
                        continue
                    update_post(p["id"], status="erro", message=msg[:400])
        except Exception as e:  # noqa: BLE001
            log_error("publisher", e)


threading.Thread(target=_publisher, daemon=True).start()


@app.get("/api/jobs/{jid}")
def job_status(jid: str):
    if jid not in jobs:
        raise HTTPException(404)
    return jobs[jid]


@app.post("/api/jobs/{jid}/cancel")
def job_cancel(jid: str):
    if jid in jobs:
        jobs[jid]["cancel"] = True
    return {"ok": True}


app.mount("/files", StaticFiles(directory=DATA), name="files")
app.mount("/", StaticFiles(directory=ROOT / "static", html=True), name="static")


def main():
    port = 8765
    if "--port" in sys.argv:
        port = int(sys.argv[sys.argv.index("--port") + 1])
    if sys.stdout is None:  # sem console
        log = open(DATA / "recap-studio.log", "w", encoding="utf-8", buffering=1)
        sys.stdout = sys.stderr = log
    print(f"Recap Studio {VERSION} em http://127.0.0.1:{port}  (dados: {DATA})", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")


if __name__ == "__main__":
    main()
