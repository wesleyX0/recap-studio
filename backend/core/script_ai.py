"""Roteiro do recap com Gemini (API grátis do Google AI Studio)."""
import base64
import io
import json
import re
import threading
import time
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


class Cancelled(Exception):
    """O usuário pediu pra parar."""


def _get_json(url: str, headers: dict | None = None, who: str = "IA", timeout: int = 30) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": "RecapStudio", **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{who} respondeu {e.code}: {e.read().decode(errors='replace')[:300]}") from None


def _post(url: str, body: dict, timeout: int = 240, stop=None, ollama_stream: bool = False,
          headers: dict | None = None, who: str | None = None) -> dict:
    """POST em JSON numa thread separada, pra dar pra cancelar no meio.
    Com ollama_stream, lê a resposta aos pedaços e fecha a conexão ao cancelar (o Ollama para de gerar)."""
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json", "User-Agent": "RecapStudio", **(headers or {})})
    box: dict = {}

    def run():
        try:
            r = urllib.request.urlopen(req, timeout=timeout)
            box["resp"] = r
            with r:
                if not ollama_stream:
                    box["data"] = json.loads(r.read())
                    return
                content, last = [], {}
                for line in r:
                    if box.get("stop"):
                        return
                    line = line.strip()
                    if not line:
                        continue
                    last = json.loads(line)
                    if last.get("error"):
                        raise RuntimeError(last["error"])
                    content.append((last.get("message") or {}).get("content", ""))
                last["message"] = {"content": "".join(content)}
                box["data"] = last
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors="replace")
            name = who or ("Ollama" if ollama_stream else "Gemini")
            box["err"] = RuntimeError(f"{name} respondeu {e.code}: {msg[:500]}")
        except Exception as e:  # noqa: BLE001
            box["err"] = e

    t = threading.Thread(target=run, daemon=True)
    t.start()
    while t.is_alive():
        t.join(0.25)
        if stop and stop():
            box["stop"] = True
            try:
                if box.get("resp"):
                    box["resp"].close()
            except Exception:  # noqa: BLE001
                pass
            raise Cancelled()
    if "err" in box:
        e = box["err"]
        if isinstance(e, urllib.error.URLError) and ollama_stream:
            raise RuntimeError("Não consegui falar com o Ollama. Ele está aberto?") from None
        raise e if isinstance(e, RuntimeError) else RuntimeError(str(e))
    return box.get("data", {})


def list_models(key: str) -> list[str]:
    req = urllib.request.Request(f"{API}/models?key={key}&pageSize=200")
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.loads(r.read())
    return sorted(m["name"].split("/", 1)[1] for m in data.get("models", [])
                  if "generateContent" in m.get("supportedGenerationMethods", []))


_BAD = ("image", "tts", "live", "audio", "embed", "exp", "computer", "robotics", "native", "veo", "imagen", "learnlm", "gemma")


def _ver(name: str) -> tuple:
    m = re.search(r"gemini-(\d+(?:\.\d+)?)", name)
    return (float(m.group(1)) if m else 0.0,)


def rank_models(names: list[str]) -> list[str]:
    """Modelos em ordem de preferência: Flash estável mais novo, Flash-Lite (cota grátis maior), depois o resto."""
    ok = [n for n in names if "gemini" in n and not any(b in n for b in _BAD)]
    def group(n):
        lite, prev = "lite" in n, ("preview" in n or "latest" in n)
        if "flash" in n and not lite and not prev and re.fullmatch(r"gemini-[\d.]+-flash", n):
            return 0
        if "flash" in n and lite and not prev:
            return 1
        if n in ("gemini-flash-latest", "gemini-flash-lite-latest"):
            return 2
        if "flash" in n:
            return 3
        return 4 if "pro" not in n else 5
    return sorted(ok, key=lambda n: (group(n), -_ver(n)[0], n))


def pick_model(names: list[str]) -> str | None:
    r = rank_models(names)
    return r[0] if r else None


model_fix: dict[str, str] = {}   # modelo que deu 404 -> modelo que funcionou (o app salva nas configurações)
_gone: set[str] = set()          # modelos aposentados (404)
_exhausted: dict[str, float] = {}  # modelo -> hora em que a cota grátis do dia acabou
_models_cache: dict[str, tuple[float, list[str]]] = {}


def _available(key: str) -> list[str]:
    hit = _models_cache.get(key)
    if hit and time.time() - hit[0] < 3600:
        return hit[1]
    r = rank_models(list_models(key))
    _models_cache[key] = (time.time(), r)
    return r


def resolve_model(key: str, model: str) -> str:
    if model in model_fix:
        return model_fix[model]
    if model and model != "auto":
        return model
    got = pick_model(list_models(key))
    if not got:
        raise RuntimeError("Sua chave do Gemini não tem nenhum modelo disponível.")
    model_fix[model] = got
    return got


def _candidates(key: str, asked: str) -> list[str]:
    """O modelo escolhido primeiro; se ele sumir ou a cota do dia acabar, os outros da chave."""
    first = model_fix.get(asked, asked)
    if first in ("", "auto"):
        first = model_fix.get("auto")
    try:
        rest = _available(key)
    except Exception:  # noqa: BLE001
        rest = []
    out = []
    for m in ([first] if first else []) + rest:
        if m and m not in out and m not in _gone and time.time() - _exhausted.get(m, 0) > 6 * 3600:
            out.append(m)
    return out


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


READ_SCHEMA = {
    "type": "object",
    "properties": {"scenes": {"type": "array", "items": {
        "type": "object",
        "properties": {"scene": {"type": "integer"}, "dialogue": {"type": "string"}, "action": {"type": "string"}},
        "required": ["scene", "dialogue", "action"]}}},
    "required": ["scenes"],
}

READ_PROMPT = {
    "pt": """Você vai LER quadros de um manhwa/mangá, em ordem, cada um marcado como "CENA n".
Para cada cena devolva:
- "dialogue": o texto dos balões e caixas, exatamente como está (se estiver em outra língua, traduza para o português do Brasil). Vazio se não tiver texto.
- "action": UMA frase curta em português do Brasil dizendo o que acontece (quem aparece, o que faz, a emoção).
Não invente nada que não está na imagem.""",
    "es": """Vas a LEER viñetas de un manhwa/manga, en orden, marcadas como "CENA n".
Para cada escena devuelve "dialogue" (el texto de los globos, traducido al español si hace falta; vacío si no hay)
y "action" (UNA frase corta en español sobre lo que pasa). No inventes.""",
    "en": """You will READ manhwa/manga panels in order, each labeled "CENA n" (scene n).
For each scene return "dialogue" (the text in balloons and boxes, translated to English if needed; empty if none)
and "action" (ONE short English sentence of what happens). Do not invent anything.""",
}


def ask(provider: str, cfg: dict, parts: list[dict], lang: str = "pt", stop=None, temperature: float = 0.7,
        images: bool = False, schema: dict | None = None) -> dict:
    """Manda o pedido pra IA escolhida (Gemini, Ollama ou uma das pagas) e devolve o JSON."""
    if provider == "ollama":
        return _ollama(cfg, parts, lang, stop, schema=schema, temperature=temperature) if schema else _ollama(cfg, parts, lang, stop, temperature=temperature)
    if provider in ("gemini", "", None):
        return _gemini(cfg, parts, stop, temperature=temperature, images=images)
    from . import providers  # noqa: PLC0415
    return providers.chat(provider, cfg, parts, stop, temperature)


def salvage_json(txt: str) -> dict | None:
    """Recupera o que der de um JSON cortado ou com erro (resposta longa que parou no meio)."""
    t = txt.strip()
    if t.startswith("```"):
        t = re.sub(r"^```(json)?|```$", "", t).strip()
        try:
            return json.loads(t)
        except json.JSONDecodeError:
            pass
    objs = []
    for m in re.finditer(r"\{[^{}]*\}", t):
        try:
            o = json.loads(m.group())
        except json.JSONDecodeError:
            continue
        if isinstance(o, dict) and any(k in o for k in ("scene", "cena", "n")):
            objs.append(o)
    if not objs:
        return None
    out: dict = {"lines": objs, "scenes": objs}
    mm = re.search(r'"memory"\s*:\s*"((?:[^"\\]|\\.)*)"', t)
    if mm:
        try:
            out["memory"] = json.loads('"' + mm.group(1) + '"')
        except json.JSONDecodeError:
            pass
    return out


def _items(out, key: str) -> list:
    """A lista de itens da resposta, aceitando os formatos que cada modelo inventa:
    {"scenes": [...]}, uma lista direto, {"result": {"scenes": [...]}}, {"1": {...}, "2": {...}}..."""
    if isinstance(out, list):
        return out
    if not isinstance(out, dict):
        return []
    for k in (key, key.rstrip("s"), "cenas", "lines", "scenes", "items", "result", "data"):
        v = out.get(k)
        if isinstance(v, list):
            return v
        if isinstance(v, dict):
            inner = _items(v, key)
            if inner:
                return inner
    lists = [v for v in out.values() if isinstance(v, list) and v and isinstance(v[0], dict)]
    if lists:
        return max(lists, key=len)
    numbered = [(k, v) for k, v in out.items() if re.search(r"\d", str(k)) and isinstance(v, (dict, str))]
    if numbered:
        return [dict(v, scene=k) if isinstance(v, dict) else {"scene": k, "text": v} for k, v in numbered]
    return []


def _num(v) -> int:
    m = re.search(r"\d+", str(v))
    if not m:
        raise ValueError(v)
    return int(m.group())


def _field(it: dict, *names) -> str:
    for n in names:
        if it.get(n):
            v = it[n]
            return " ".join(map(str, v)) if isinstance(v, list) else str(v)
    return ""


def read_scenes(provider: str, cfg: dict, scenes: list[tuple[int, Image.Image]], lang: str, stop=None,
                names: str = "") -> dict[int, str]:
    """Lê os quadros uma vez (falas + o que acontece). O roteiro depois é escrito só com esse texto."""
    L = lang if lang in READ_PROMPT else "en"
    parts: list[dict] = [{"text": READ_PROMPT[L]}]
    fixed = parse_names(names)
    if fixed:
        parts.append({"text": {"pt": "Nomes dos personagens desta série (use esta grafia): ", "es": "Nombres de los personajes (usa esta grafía): ",
                               "en": "Character names in this series (use this spelling): "}[L] + ", ".join(n for n, _ in fixed)})
    for num, img in scenes:
        parts.append({"text": f"CENA {num}"})
        parts.append(_img_part(img, 640 if provider == "ollama" else 768))
    parts.append({"text": 'JSON: {"scenes": [{"scene": N, "dialogue": "...", "action": "..."}]}'})
    out = ask(provider, cfg, parts, L, stop, temperature=0.2, images=True,
              schema=READ_SCHEMA if provider == "ollama" else None)
    nums = [n for n, _ in scenes]
    got = []
    for it in _items(out, "scenes"):
        try:
            got.append((_num(it.get("scene", it.get("cena", it.get("n")))),
                        clean_line(_field(it, "dialogue", "falas", "dialogo", "diálogo", "text")),
                        clean_line(_field(it, "action", "ação", "acao", "description", "descricao"))))
        except (TypeError, ValueError, AttributeError):
            continue
    if got and any(n not in nums for n, _, _ in got) and len(got) == len(nums):
        got = [(nums[i], d, a) for i, (_, d, a) in enumerate(got)]
    res = {}
    for n, d, a in got:
        if n in nums:
            res[n] = (f"Falas: {d}\n" if d else "") + (f"Ação: {a}" if a else "")
    if not any(res.values()):
        raise RuntimeError("A IA não devolveu a leitura das cenas. Resposta: " + json.dumps(out, ensure_ascii=False)[:600])
    for n in nums:                      # cena sem resposta: marca como lida, mas vazia
        res.setdefault(n, "")
    return res


PROMPTS = {
    "pt": """Você escreve a NARRAÇÃO de um vídeo de RECAP de manhwa/manhua/mangá para o YouTube.
ESCREVA TUDO EM PORTUGUÊS DO BRASIL. Nunca escreva em inglês. Traduza nomes de lugares e falas.
Tom: {tone}.
Você recebe os quadros do capítulo em ordem, cada um marcado como "CENA n".
Escreva UMA frase curta de narração para cada cena (1 ou 2 frases, 8 a 30 palavras), em terceira pessoa,
no presente, contando o que acontece para quem assiste entender a história sem ler o quadrinho.
Não descreva a arte ("neste quadro", "a imagem mostra"): conte a história. Use os nomes dos personagens quando souber.
Não comece as frases sempre do mesmo jeito. Se a cena não acrescenta nada (logo, créditos, quadro vazio),
devolva texto vazio para ela.""",
    "es": """Escribes la NARRACIÓN de un video RECAP de manhwa/manhua/manga para YouTube.
ESCRIBE TODO EN ESPAÑOL LATINOAMERICANO. Nunca escribas en inglés.
Tono: {tone}.
Recibes las viñetas del capítulo en orden, cada una marcada como "CENA n".
Escribe UNA línea corta de narración por escena (1 o 2 frases, 8 a 30 palabras), en tercera persona y presente,
contando lo que pasa para que el público entienda la historia sin leer el cómic.
No describas el dibujo, cuenta la historia. Usa los nombres de los personajes cuando los sepas.
Si la escena no aporta nada (logo, créditos, vacía), devuelve texto vacío.""",
    "en": """You write the NARRATION for a manhwa/manhua/manga RECAP video on YouTube.
Write everything in English.
Tone: {tone}.
You receive the chapter's panels in order, each labeled "CENA n" (scene n).
Write ONE short narration line per scene (1-2 sentences, 8-30 words), third person, present tense,
telling what happens so a viewer understands the story without reading the comic.
Do not describe the art, tell the story. Use character names when known.
If a scene adds nothing (logo, credits, blank), return an empty string for it.""",
}
MEMORY_RULE = {
    "pt": "Mantenha uma MEMÓRIA DA SÉRIE (em português): quem são os personagens, relações, poderes e a trama até agora. Atualize com os eventos deste capítulo e devolva (até ~200 palavras).",
    "es": "Mantén una MEMORIA DE LA SERIE (en español): personajes, relaciones, poderes y la trama. Actualízala y devuélvela (máx. ~200 palabras).",
    "en": "Keep a SERIES MEMORY: characters, relationships, powers and the plot so far. Update it and return it (max ~200 words).",
}
FINAL = {
    "pt": 'Responda só com JSON, exatamente assim: {"lines": [{"scene": NÚMERO_DA_CENA, "text": "frase em português", "mood": "normal"}], "memory": "...", "characters": []}. Use os números das cenas que recebeu. Lembre: português do Brasil.',
    "es": 'Responde solo con JSON, así: {"lines": [{"scene": NÚMERO, "text": "frase en español", "mood": "normal"}], "memory": "...", "characters": []}. Usa los números de escena recibidos.',
    "en": 'Return JSON only, exactly: {"lines": [{"scene": NUMBER, "text": "...", "mood": "normal"}], "memory": "...", "characters": []}. Use the scene numbers you received.',
}
TONES = {
    "pt": {"natural": "natural e claro, como um amigo contando a história", "dramatico": "dramático e intenso",
           "epico": "épico e grandioso, momentos de hype", "comedia": "engraçado e sarcástico",
           "misterio": "misterioso, cheio de suspense", "calmo": "calmo e suave"},
    "es": {"natural": "natural y claro", "dramatico": "dramático e intenso", "epico": "épico y grandioso",
           "comedia": "gracioso y sarcástico", "misterio": "misterioso, con suspenso", "calmo": "tranquilo"},
}

_STOP = {
    "pt": {" o ", " a ", " que ", " de ", " do ", " da ", " e ", " ele ", " ela ", " não ", " seu ", " sua ", " com ", " para ", " uma ", " um ", " é ", " em ", " os ", " as "},
    "es": {" el ", " la ", " que ", " de ", " y ", " no ", " su ", " con ", " para ", " una ", " un ", " es ", " en ", " los ", " las ", " del "},
    "en": {" the ", " and ", " he ", " she ", " his ", " her ", " is ", " of ", " to ", " with ", " as ", " a ", " in ", " was ", " that ", " it "},
}


def lang_score(text: str, lang: str) -> float:
    t = " " + re.sub(r"[^\w\s]", " ", text.lower()) + " "
    hits = {k: sum(t.count(w) for w in ws) for k, ws in _STOP.items()}
    tot = sum(hits.values()) or 1
    return hits.get(lang, 0) / tot


def clean_line(text: str) -> str:
    t = str(text or "").strip()
    t = re.sub(r'["\'\u201d\u201c]*\s*[}\]]+[,\]}\s]*$', "", t)  # restos de JSON no fim
    t = t.strip().strip('"').strip()
    return re.sub(r"\s+", " ", t)


NAMES_RULE = {
    "pt": "PERSONAGENS (nomes fixos, use EXATAMENTE estes nomes e grafias, nunca troque, traduza ou invente outro nome para eles):\n",
    "es": "PERSONAJES (nombres fijos, usa EXACTAMENTE estos nombres, nunca los cambies ni inventes otros):\n",
    "en": "CHARACTERS (fixed names, use EXACTLY these names and spellings, never change, translate or invent other names):\n",
}
CHARS_RULE = {
    "pt": 'Em "characters", liste personagens com nome que aparecem nestas cenas e NÃO estão na lista de nomes fixos: [{"name": "Nome", "who": "quem é, em poucas palavras"}]. Só nomes que aparecem escritos nas falas. Lista vazia se não tiver.',
    "es": 'En "characters", lista personajes con nombre que aparecen y NO están en la lista fija: [{"name": "Nombre", "who": "quién es"}]. Solo nombres escritos en los diálogos. Lista vacía si no hay.',
    "en": 'In "characters", list named characters who appear and are NOT in the fixed list: [{"name": "Name", "who": "who they are"}]. Only names written in the dialogue. Empty list if none.',
}


def parse_names(text: str) -> list[tuple[str, str]]:
    """'Nome = quem é' por linha -> [(nome, quem)]."""
    out = []
    for line in (text or "").splitlines():
        line = line.strip().lstrip("-•*").strip()
        if not line:
            continue
        name, _, who = line.partition("=")
        if not who and " - " in line:
            name, _, who = line.partition(" - ")
        name = name.strip()
        if name:
            out.append((name, who.strip()))
    return out


def merge_names(text: str, found) -> str:
    """Junta nomes novos que a IA achou na lista (sem repetir nem mexer nos que já estão)."""
    have = {n.lower() for n, _ in parse_names(text)}
    add = []
    for it in found or []:
        if isinstance(it, str):
            name, who = it, ""
        elif isinstance(it, dict):
            name, who = str(it.get("name") or it.get("nome") or ""), str(it.get("who") or it.get("quem") or "")
        else:
            continue
        name = clean_line(name)[:40]
        if not name or name.lower() in have or len(name.split()) > 4:
            continue
        have.add(name.lower())
        add.append(f"{name} = {clean_line(who)[:80]}" if who.strip() else name)
    if not add:
        return text
    return (text.rstrip() + "\n" if text.strip() else "") + "\n".join(add)


def write_script(provider: str, cfg: dict, scenes: list, lang: str,
                 style: str, guidance: str, memory: str, previous: str = "",
                 restructure: bool = False, readings: dict | None = None, stop=None,
                 names: str = "", words: int = 0) -> dict:
    """Recebe [(numero_da_cena, imagem)] e devolve {"lines": {num: texto}, "memory": str}.
    Com readings ({num: texto lido}), escreve só a partir do texto: bem mais rápido."""
    L = lang if lang in PROMPTS else "en"
    tone = TONES.get(L, {}).get(style) or STYLES.get(style, style)
    rules = PROMPTS[L].format(tone=tone)
    if restructure:
        rules += {"pt": "\nPode mover informação entre as frases para a história fluir melhor, mas mantenha uma frase por cena.",
                  "es": "\nPuedes mover información entre líneas para que fluya mejor, una línea por escena.",
                  "en": "\nYou may move information between lines so it flows better, one line per scene."}[L]
    rules += "\n" + MEMORY_RULE[L]
    if guidance.strip():
        rules += {"pt": "\nInstruções extras do criador: ", "es": "\nInstrucciones extra: ",
                  "en": "\nExtra instructions: "}[L] + guidance.strip()
    if words:
        rules += "\n" + {"pt": f"TAMANHO: escreva frases com cerca de {words} palavras cada (o vídeo tem uma duração escolhida).",
                          "es": f"TAMAÑO: escribe líneas de unas {words} palabras cada una.",
                          "en": f"LENGTH: write lines of about {words} words each."}[L]
    rules += "\n" + CHARS_RULE[L]
    rules += "\n" + {"pt": 'Em "mood" diga o clima da cena para a voz do narrador: normal, calmo, tenso, epico, triste, engracado, misterio ou impacto (golpe forte, explosão, revelação chocante).',
                      "es": 'En "mood" indica el clima de la escena para la voz: normal, calmo, tenso, epico, triste, engracado, misterio o impacto (golpe, explosión, revelación).',
                      "en": 'In "mood" give the scene mood for the narrator voice: normal, calmo, tenso, epico, triste, engracado, misterio or impacto (big hit, explosion, shocking reveal).'}[L]
    parts: list[dict] = [{"text": rules}]
    fixed = parse_names(names)
    if fixed:
        parts.append({"text": NAMES_RULE[L] + "\n".join(f"- {n}" + (f": {w}" if w else "") for n, w in fixed)})
    if memory.strip():
        parts.append({"text": {"pt": "MEMÓRIA DA SÉRIE até agora:\n", "es": "MEMORIA DE LA SERIE:\n",
                               "en": "SERIES MEMORY so far:\n"}[L] + memory.strip()})
    if previous.strip():
        parts.append({"text": {"pt": "Narração escrita logo antes destas cenas:\n", "es": "Narración anterior:\n",
                               "en": "Narration written just before:\n"}[L] + previous.strip()})
    if readings is not None:
        intro = {"pt": "O que tem em cada cena (lido dos quadros):", "es": "Lo que hay en cada escena:",
                 "en": "What is in each scene (read from the panels):"}[L]
        parts.append({"text": intro + "\n\n" + "\n\n".join(
            f"CENA {num}\n{readings.get(num) or '(sem texto)'}" for num, _ in scenes)})
    else:
        for num, img in scenes:
            parts.append({"text": f"CENA {num}"})
            parts.append(_img_part(img, 640 if provider == "ollama" else 768))
    parts.append({"text": FINAL[L]})
    out = ask(provider, cfg, parts, L, stop, temperature=0.8, images=readings is None)
    lines: dict[int, str] = {}
    raw = _items(out, "lines")
    nums = [n for n, _ in scenes]
    got = []
    moods_raw = {}
    for l in raw:
        try:
            n_ = _num(l.get("scene", l.get("cena", l.get("n"))))
            got.append((n_, clean_line(_field(l, "text", "texto", "narration", "narração", "line"))))
            md = str(l.get("mood") or l.get("clima") or "").strip().lower()
            if md:
                moods_raw[len(got) - 1] = md
        except (TypeError, ValueError, AttributeError):
            continue
    if got and any(n not in nums for n, _ in got) and len(got) == len(nums):
        got = [(nums[i], t) for i, (_, t) in enumerate(got)]   # modelo numerou 1..k: usa a ordem
    moods: dict[int, str] = {}
    for i, (n, t) in enumerate(got):
        if n in nums:
            lines[n] = t
            if i in moods_raw:
                moods[n] = moods_raw[i]
    new_memory = (clean_line(out.get("memory", "") or out.get("memoria", "")) if isinstance(out, dict) else "") or memory
    if not any(lines.values()) and len(nums) > 2:
        raise RuntimeError("A IA não devolveu o roteiro. Resposta: " + json.dumps(out, ensure_ascii=False)[:600])
    if L != "en":
        bad = [n for n, t in lines.items() if t and lang_score(t, L) < 0.5]
        if bad:
            fixed = translate(provider, cfg, {n: lines[n] for n in bad}, L, stop)
            lines.update({n: t for n, t in fixed.items() if t})
        if new_memory and lang_score(new_memory, L) < 0.5:
            new_memory = translate(provider, cfg, {0: new_memory}, L, stop).get(0) or new_memory
    chars = (out.get("characters") or out.get("personagens") or []) if isinstance(out, dict) else []
    return {"lines": lines, "memory": new_memory, "characters": chars if isinstance(chars, list) else [], "moods": moods}


def translate(provider: str, cfg: dict, items: dict[int, str], lang: str, stop=None) -> dict[int, str]:
    """Traduz as frases que a IA escreveu na língua errada."""
    target = LANGS.get(lang, lang)
    prompt = (f"Translate each text to {target}. Keep names. Natural, fluent narration. "
              'Return JSON only: {"lines": [{"scene": n, "text": "..."}]}\n'
              + json.dumps([{"scene": n, "text": t} for n, t in items.items()], ensure_ascii=False))
    try:
        out = ask(provider, cfg, [{"text": prompt}], lang, stop, temperature=0.3)
        res = {}
        for l in out.get("lines", []):
            try:
                res[int(l["scene"])] = clean_line(l.get("text", ""))
            except (KeyError, TypeError, ValueError):
                pass
        return res
    except Cancelled:
        raise
    except Exception:  # noqa: BLE001
        return {}


_think: dict[str, dict | None] = {}   # nível de "pensamento" que cada modelo aceitou
_no_media: set[str] = set()


def _thinking(model: str) -> dict | None:
    """Desliga (ou reduz ao mínimo) o "pensamento" do modelo: pra narração ele só deixa tudo lento."""
    if model in _think:
        return _think[model]
    m = model.lower()
    if "2.5" in m or "2.0" in m:
        return None if "pro" in m else {"thinkingBudget": 0}
    if "pro" in m:
        return {"thinkingLevel": "low"}
    return {"thinkingLevel": "minimal"}


def _err_kind(msg: str) -> str:
    low = msg.lower()
    if " 404" in msg:
        return "gone"
    if " 429" in msg:
        return "day" if ("per day" in low or "perday" in low or "per_day" in low or "requests per day" in low) else "minute"
    if " 503" in msg or " 500" in msg or " 502" in msg or " 504" in msg or "timed out" in low:
        return "busy"
    if " 400" in msg and "thinking" in low:
        return "thinking"
    if " 400" in msg and "media" in low:
        return "media"
    return "other"


def _sleep(secs: float, stop) -> None:
    end = time.time() + secs
    while time.time() < end:
        if stop and stop():
            raise Cancelled()
        time.sleep(0.25)


def _gemini(cfg: dict, parts: list[dict], stop=None, temperature: float = 0.8, images: bool = False) -> dict:
    key, asked = cfg.get("gemini_key", "").strip(), (cfg.get("gemini_model") or "auto").strip()
    if not key:
        raise RuntimeError("Coloque sua chave do Gemini em Configurações.")
    models = _candidates(key, asked)
    if not models:
        if _exhausted:
            raise RuntimeError("A cota grátis de hoje do Gemini acabou em todos os modelos da sua chave. "
                               "O Google libera de novo amanhã. Enquanto isso, dá pra usar o Ollama (IA no seu PC).")
        raise RuntimeError("Não achei nenhum modelo do Gemini na sua chave. Confira a chave em Configurações.")
    last = None
    for model in models:
        busy = 0
        for _ in range(6):
            gen = {"temperature": temperature, "responseMimeType": "application/json", "maxOutputTokens": 32768}
            th = _thinking(model)
            if th:
                gen["thinkingConfig"] = th
            if images and model not in _no_media:
                gen["mediaResolution"] = "MEDIA_RESOLUTION_MEDIUM"
            body = {"contents": [{"role": "user", "parts": parts}], "generationConfig": gen}
            url = f"{API}/models/{model}:generateContent?key={key}"
            try:
                data = _post(url, body, stop=stop)
            except RuntimeError as e:
                last = e
                kind = _err_kind(str(e))
                if kind == "thinking" and th:
                    # ex.: "Thinking level MINIMAL is not supported" -> tenta "low", e depois sem a opção
                    _think[model] = {"thinkingLevel": "low"} if th.get("thinkingLevel") == "minimal" else None
                    continue
                if kind == "media" and "mediaResolution" in gen:
                    _no_media.add(model)
                    continue
                if kind == "busy" and busy < 2:
                    busy += 1
                    _sleep(4 * busy, stop)
                    continue
                if kind == "gone":
                    _gone.add(model)
                    if asked in (model, model_fix.get(asked)):
                        model_fix.pop(asked, None)
                    break
                if kind == "day":
                    _exhausted[model] = time.time()
                    break
                if kind == "busy":
                    break                       # sobrecarregado: tenta outro modelo
                raise
            else:
                if asked in ("", "auto"):
                    model_fix[asked] = model
                elif model != asked and asked in _gone:
                    model_fix[asked] = "auto"   # o escolhido foi aposentado: o app passa a escolher sozinho
                try:
                    txt = "".join(p.get("text", "") for p in data["candidates"][0]["content"]["parts"] if not p.get("thought"))
                except (KeyError, IndexError, TypeError):
                    raise RuntimeError(f"Resposta inesperada do Gemini: {str(data)[:500]}") from None
                try:
                    return json.loads(txt)
                except json.JSONDecodeError:
                    fixed = salvage_json(txt)
                    if fixed:
                        return fixed
                    fin = (data.get("candidates") or [{}])[0].get("finishReason")
                    raise RuntimeError(f"Resposta do Gemini veio quebrada ({fin}): ...{txt[-300:]}") from None
    if last and _err_kind(str(last)) == "day":
        raise RuntimeError("A cota grátis de hoje do Gemini acabou em todos os modelos da sua chave. "
                           "O Google libera de novo amanhã. Enquanto isso, dá pra usar o Ollama (IA no seu PC).")
    if last and _err_kind(str(last)) == "busy":
        raise RuntimeError("Os servidores do Gemini estão sobrecarregados agora. Tente de novo em alguns minutos.")
    raise last or RuntimeError("Não consegui usar o Gemini.")


def _ollama(cfg: dict, parts: list[dict], lang: str = "pt", stop=None, schema: dict | None = None,
            temperature: float = 0.7) -> dict:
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
    system = {"pt": "Você é um roteirista brasileiro. Responda sempre em português do Brasil, em JSON.",
              "es": "Eres un guionista latino. Responde siempre en español, en JSON.",
              "en": "You are a script writer. Answer in English, in JSON."}.get(lang, "Answer in JSON.")
    msg = {"role": "user", "content": "\n".join(text)}
    if images:
        msg["images"] = images
    body = {"model": model, "stream": True, "format": schema or SCHEMA, "keep_alive": "30m",
            "options": {"temperature": temperature, "num_ctx": 8192},
            "messages": [{"role": "system", "content": system}, msg]}
    data = _post(f"{url}/api/chat", body, timeout=1800, stop=stop, ollama_stream=True)
    try:
        return json.loads(data["message"]["content"])
    except (KeyError, json.JSONDecodeError):
        raise RuntimeError(f"Resposta inesperada do Ollama: {str(data)[:500]}") from None


def ollama_models(url: str) -> list[str]:
    with urllib.request.urlopen(url.rstrip("/") + "/api/tags", timeout=10) as r:
        return sorted(m["name"] for m in json.loads(r.read()).get("models", []))


def ollama_on_gpu(url: str) -> bool | None:
    """True se o modelo carregado está na placa de vídeo, False se só no processador, None se não sabe."""
    try:
        with urllib.request.urlopen(url.rstrip("/") + "/api/ps", timeout=5) as r:
            models = json.loads(r.read()).get("models", [])
        if not models:
            return None
        return any(int(m.get("size_vram") or 0) > 0 for m in models)
    except Exception:  # noqa: BLE001
        return None


SHORT_PROMPT = {
    "pt": """Você edita SHORTS (vídeo vertical de até 60 segundos) a partir da narração de um recap de manhwa.
Abaixo estão as falas do capítulo, numeradas, com a duração de cada uma em segundos.
Escolha UM trecho seguido (de "start" até "end") que seja o momento mais forte e chamativo
(luta, revelação, virada, humilhação, poder escondido), que se entenda sozinho e que some entre 35 e 52 segundos.
Escreva também:
- "hook": uma frase curta (até 12 palavras) pra abrir o Short e prender quem está rolando a tela, em português do Brasil.
- "cta": uma frase curta (até 12 palavras) pro final, chamando pra ver o vídeo completo no canal.
Responda só com JSON: {"start": N, "end": N, "hook": "...", "cta": "..."}""",
    "es": """Editas SHORTS (video vertical de hasta 60 s) a partir de la narración de un recap de manhwa.
Elige UN tramo seguido ("start" a "end") con el momento más fuerte, que se entienda solo y sume entre 35 y 52 segundos.
"hook": frase corta (máx. 12 palabras) para abrir. "cta": frase corta para el final invitando a ver el video completo en el canal.
Responde solo JSON: {"start": N, "end": N, "hook": "...", "cta": "..."}""",
    "en": """You edit SHORTS (vertical video up to 60 s) from a manhwa recap narration.
Pick ONE continuous stretch ("start" to "end") with the strongest moment, understandable on its own, totaling 35-52 seconds.
"hook": a short opening line (max 12 words). "cta": a short closing line inviting viewers to watch the full video on the channel.
Return JSON only: {"start": N, "end": N, "hook": "...", "cta": "..."}""",
}


def pick_short(provider: str, cfg: dict, lines: list[tuple[int, str, float]], lang: str, stop=None) -> dict:
    """lines: [(n, texto, duração)]. Devolve {"start", "end", "hook", "cta"}."""
    L = lang if lang in SHORT_PROMPT else "en"
    body = "\n".join(f"{n}. ({d:.1f}s) {t}" for n, t, d in lines)
    out = ask(provider, cfg, [{"text": SHORT_PROMPT[L]}, {"text": body}], L, stop, temperature=0.5)
    if not isinstance(out, dict):
        raise RuntimeError("A IA não escolheu o trecho do Short.")
    return {"start": _num(out.get("start", 0)), "end": _num(out.get("end", 0)),
            "hook": clean_line(out.get("hook", "")), "cta": clean_line(out.get("cta", ""))}


EXTRAS_PROMPT = {
    "pt": """Você escreve a ABERTURA e o FINAL da narração de um vídeo de recap de manhwa no YouTube, em português do Brasil.
Abaixo está a narração do capítulo (cenas numeradas){prev_note}.
Devolva JSON com:
- "hook": UM gancho de abertura de 1 ou 2 frases (até 25 palavras) que prenda quem acabou de abrir o vídeo, sem contar o final do capítulo. Ex.: "Ele era o caçador mais fraco do mundo... até o dia em que entrou na masmorra errada."
- "hook_scene": o número da cena mais impactante pra mostrar durante o gancho.
- "previously": {prev_rule}
- "ending": UMA ou DUAS frases (até 30 palavras) fechando o vídeo: um gancho pro próximo capítulo e um pedido natural pra se inscrever e deixar o like.
Responda só com o JSON.""",
    "es": """Escribes la APERTURA y el FINAL de un video recap de manhwa en YouTube, en español.
Abajo está la narración del capítulo{prev_note}. Devuelve JSON con "hook" (gancho inicial, máx. 25 palabras, sin revelar el final),
"hook_scene" (número de la escena más impactante), "previously" ({prev_rule}) y "ending" (1-2 frases: gancho para el próximo capítulo y pedir suscripción y like).""",
    "en": """You write the OPENING and the ENDING of a manhwa recap video narration on YouTube, in English.
Below is the chapter narration{prev_note}. Return JSON with "hook" (opening hook, max 25 words, no spoilers of the ending),
"hook_scene" (number of the most striking scene), "previously" ({prev_rule}) and "ending" (1-2 sentences: tease the next chapter and ask to subscribe and like).""",
}


def write_extras(provider: str, cfg: dict, lines: list[tuple[int, str]], lang: str, prev_memory: str, stop=None) -> dict:
    L = lang if lang in EXTRAS_PROMPT else "en"
    has_prev = bool(prev_memory.strip())
    prev_note = {"pt": " e o que aconteceu nos capítulos anteriores", "es": " y lo que pasó antes", "en": " and what happened before"}[L] if has_prev else ""
    prev_rule = ({"pt": "um resumo de 2 ou 3 frases (até 45 palavras) do que aconteceu ANTES deste capítulo, começando com \"Anteriormente\"",
                  "es": "resumen de 2-3 frases de lo que pasó ANTES, empezando con \"Anteriormente\"",
                  "en": "a 2-3 sentence summary of what happened BEFORE this chapter, starting with \"Previously\""}[L]
                 if has_prev else {"pt": "texto vazio", "es": "texto vacío", "en": "empty string"}[L])
    parts = [{"text": EXTRAS_PROMPT[L].format(prev_note=prev_note, prev_rule=prev_rule)}]
    if has_prev:
        parts.append({"text": {"pt": "CAPÍTULOS ANTERIORES:\n", "es": "ANTES:\n", "en": "BEFORE:\n"}[L] + prev_memory.strip()})
    parts.append({"text": "\n".join(f"CENA {n}: {t}" for n, t in lines if t)})
    out = ask(provider, cfg, parts, L, stop, temperature=0.8)
    if not isinstance(out, dict):
        raise RuntimeError("A IA não escreveu a abertura e o final.")
    try:
        hs = _num(out.get("hook_scene", 0))
    except (TypeError, ValueError):
        hs = 0
    return {"hook": clean_line(out.get("hook", "")), "hook_scene": hs,
            "prev": clean_line(out.get("previously", "") or out.get("anteriormente", "")) if has_prev else "",
            "end": clean_line(out.get("ending", "") or out.get("final", ""))}
