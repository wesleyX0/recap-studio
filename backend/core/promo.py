"""Pacote do YouTube: thumbnail, títulos, descrição e hashtags, tudo a partir do mesmo gancho."""
from __future__ import annotations

import json
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

from . import script_ai

W, H = 1280, 720
FONT = Path(__file__).parent / "assets" / "Anton-Regular.ttf"
STYLES = {"impacto": "Impacto", "dupla": "Antes x depois", "close": "Close dramático"}
COLORS = {"amarelo": (255, 214, 0), "vermelho": (255, 46, 46), "ciano": (0, 220, 255),
          "roxo": (190, 90, 255), "verde": (60, 255, 120), "laranja": (255, 140, 0)}

# ---------------------------------------------------------------- IA

LANG_RULES = {
    "pt": "Escreva tudo em português do Brasil, linguagem de YouTube brasileiro.",
    "es": "Escribe todo en español latino, lenguaje de YouTube.",
    "en": "Write everything in English, YouTube style.",
}

PROMPT = """You are a YouTube growth expert for manhwa / manga recap channels (videos like "he hid his power even though he was the strongest in the world").
Below is what happens in this chapter, scene by scene. Create ONE strong hook (the most shocking, curious or satisfying idea of the chapter) and build EVERYTHING around that same hook, so thumbnail, title and description tell the same story and nothing is out of context:

1. "hook": one sentence with the central idea.
2. "titles": 5 different clickable titles (max 90 characters), dramatic and curiosity-driven, in the style of big recap channels: the protagonist's situation + a twist ("Ele era o mais fraco do clã, mas despertou o poder proibido"). Use only facts from the chapter, no invented events. No emojis in the titles. No quotes.
3. "thumb_texts": 3 very short texts for the thumbnail (2 to 5 words, punchy, can be a phrase of a character or a shock statement), each matching the hook. Example: "ELE ESCONDEU TUDO", "O MAIS FORTE?".
4. "highlight": for each thumb_text, the single word that should be painted in color (must appear in that text).
5. "scenes": the numbers of the 4 most visually striking scenes for the thumbnail (action, a strong character close-up, a monster, a shocking moment), best first.
6. "description": 3 short paragraphs: a hook that repeats the title idea, a teaser of the chapter without telling the ending, and a call to like/subscribe/comment. Then nothing else.
7. "hashtags": 8 to 12 hashtags without spaces (manhwa, recap, genre, power theme, character names if known), each starting with #.
8. "tags": 10 to 15 YouTube search tags (plain words).

{lang_rule}
{extra}
Return JSON only, in this exact shape:
{{"hook": "...", "titles": ["..."], "thumb_texts": ["..."], "highlight": ["..."], "scenes": [1, 2], "description": "...", "hashtags": ["#..."], "tags": ["..."]}}

CHAPTER ({name}{series}):
{content}
"""


def chapter_digest(scenes: list[dict], limit: int = 14000) -> str:
    """Resumo cena a cena (o que a IA leu + a narração) para caber no pedido."""
    rows = []
    for n, s in enumerate(scenes, 1):
        if s.get("skip"):
            continue
        read = ((s.get("read") or {}).get("t") or "").replace("\n", " ").strip()
        text = (s.get("text") or "").strip()
        bit = " | ".join(x for x in (read, f"Narração: {text}" if text else "") if x)
        if bit:
            rows.append(f"[{n}] {bit}")
    out = "\n".join(rows)
    if len(out) > limit:          # capítulo grande: pega começo, meio e fim
        third = limit // 3
        out = out[:third] + "\n...\n" + out[len(out) // 2 - third // 2: len(out) // 2 + third // 2] + "\n...\n" + out[-third:]
    return out


def _clean_list(v, n=None) -> list[str]:
    if isinstance(v, str):
        v = [x for x in re.split(r"[\n,]+", v) if x.strip()]
    out = [re.sub(r"\s+", " ", str(x)).strip().strip('"') for x in (v or []) if str(x).strip()]
    return out[:n] if n else out


def generate(provider: str, cfg: dict, project: dict, lang: str, extra: str = "", stop=None) -> dict:
    content = chapter_digest(project["scenes"])
    if not content:
        raise RuntimeError("Escreva o roteiro (ou deixe a IA ler o capítulo) antes de criar o pacote do YouTube.")
    prompt = PROMPT.format(lang_rule=LANG_RULES.get(lang, LANG_RULES["pt"]),
                           extra=f"Extra instructions from the creator: {extra}" if extra.strip() else "",
                           name=project.get("name", ""), series=f" · {project['series']}" if project.get("series") else "",
                           content=content)
    parts = [{"text": prompt}]
    out = script_ai._ollama(cfg, parts, lang, stop) if provider == "ollama" else script_ai._gemini(cfg, parts, stop, temperature=0.9)
    total = len(project["scenes"])
    texts = [t.upper() for t in _clean_list(out.get("thumb_texts"), 3)] or ["VOCÊ NÃO VAI ACREDITAR"]
    hl = _clean_list(out.get("highlight"), 3)
    highlight = []
    for i, t in enumerate(texts):
        w = (hl[i] if i < len(hl) else "").upper()
        words = re.findall(r"[\wÀ-ÿ?!]+", t)
        highlight.append(w if w and w in t else (max(words, key=len) if words else ""))
    scenes = []
    for x in out.get("scenes") or []:
        try:
            n = int(x)
        except (TypeError, ValueError):
            continue
        if 1 <= n <= total and not project["scenes"][n - 1].get("skip") and n not in scenes:
            scenes.append(n)
    tags = []
    for h in _clean_list(out.get("hashtags"), 14):
        h = "#" + re.sub(r"[^\wÀ-ÿ]", "", h.lstrip("#"))
        if len(h) > 2 and h.lower() not in [t.lower() for t in tags]:
            tags.append(h)
    return {
        "hook": str(out.get("hook") or "").strip(),
        "titles": [t[:100] for t in _clean_list(out.get("titles"), 6)],
        "thumb_texts": texts, "highlight": highlight,
        "scenes": scenes,
        "description": str(out.get("description") or "").strip(),
        "hashtags": tags,
        "tags": _clean_list(out.get("tags"), 20),
    }


def full_description(pkg: dict, desc: str | None = None) -> str:
    d = (desc if desc is not None else pkg.get("description", "")).strip()
    tags = " ".join(pkg.get("hashtags") or [])
    return f"{d}\n\n{tags}".strip()


# ---------------------------------------------------------------- thumbnail

def _font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONT), size)


def _focus_box(img: Image.Image, ratio: float, zoom: float = 1.0) -> tuple[int, int, int, int]:
    """Janela com mais detalhe (bordas) na proporção pedida: costuma pegar rosto/ação em vez de fundo."""
    w, h = img.size
    if w / h > ratio:
        cw, ch = h * ratio, h
    else:
        cw, ch = w, w / ratio
    cw, ch = cw / zoom, ch / zoom
    sc = 160 / max(w, h)
    sz = (max(1, int(w * sc)), max(1, int(h * sc)))
    small = img.convert("L").resize(sz)
    e = np.asarray(small.filter(ImageFilter.FIND_EDGES), dtype=np.float32)
    # cor e "não é balão": evita focar em caixas de texto (fundo branco com letras pretas)
    hsv = np.asarray(img.convert("RGB").resize(sz).convert("HSV"), dtype=np.float32)
    white = Image.fromarray(((np.asarray(small) > 225) * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(4))
    e = (e * 0.6 + hsv[..., 1] * 0.5 + 20) * (1 - np.asarray(white, dtype=np.float32) / 255) ** 2
    e[:2, :], e[-2:, :], e[:, :2], e[:, -2:] = 0, 0, 0, 0
    ii = e.cumsum(0).cumsum(1)
    ii = np.pad(ii, ((1, 0), (1, 0)))
    bw, bh = max(1, int(cw * sc)), max(1, int(ch * sc))
    sh, sw = e.shape
    if bw >= sw and bh >= sh:
        return 0, 0, w, h
    bw, bh = min(bw, sw), min(bh, sh)
    s = ii[bh:, bw:] - ii[:-bh, bw:] - ii[bh:, :-bw] + ii[:-bh, :-bw]
    ys, xs = np.mgrid[0:s.shape[0], 0:s.shape[1]]
    cy, cx = (s.shape[0] - 1) / 2, (s.shape[1] - 1) / 2
    s = s * (1 - 0.25 * (np.abs(ys - cy) / max(1, cy) + np.abs(xs - cx) / max(1, cx)) / 2)  # leve preferência pelo centro
    y, x = np.unravel_index(int(s.argmax()), s.shape)
    x0, y0 = x / sc, y / sc
    return int(x0), int(y0), int(min(w, x0 + cw)), int(min(h, y0 + ch))


def visual_score(img: Image.Image) -> float:
    """Quanto a cena "chama atenção": cor + detalhe. Quadro só de texto (fundo branco) fica com nota baixa."""
    a = np.asarray(img.convert("RGB").resize((96, 96)), dtype=np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    rg, yb = r - g, 0.5 * (r + g) - b
    color = np.sqrt(rg.std() ** 2 + yb.std() ** 2) + 0.3 * np.sqrt(rg.mean() ** 2 + yb.mean() ** 2)
    gray = a.mean(2)
    flat = ((gray > 235) | (gray < 15)).mean()          # fundo liso (balão, tela branca/preta)
    edges = np.abs(np.diff(gray, axis=1)).mean() + np.abs(np.diff(gray, axis=0)).mean()
    return float(color * 1.2 + edges * 1.5 + gray.std() * 0.3) * (1 - 0.85 * flat)


def _cover(img: Image.Image, size: tuple[int, int], zoom: float = 1.0, focus: bool = True) -> Image.Image:
    r = size[0] / size[1]
    box = _focus_box(img, r, zoom) if focus else None
    if box:
        img = img.crop(box)
    return ImageOps.fit(img, size, Image.LANCZOS)


def _blur_bg(img: Image.Image, dark: float = 0.5) -> Image.Image:
    small = ImageOps.fit(img.convert("RGB"), (W // 4, H // 4), Image.BILINEAR).filter(ImageFilter.GaussianBlur(6))
    bg = small.resize((W, H), Image.BILINEAR)
    return Image.blend(bg, Image.new("RGB", (W, H), (0, 0, 0)), dark)


def _enhance(img: Image.Image) -> Image.Image:
    """Mais contraste e cor: thumbnail precisa saltar aos olhos."""
    from PIL import ImageEnhance
    img = ImageEnhance.Contrast(img).enhance(1.15)
    img = ImageEnhance.Color(img).enhance(1.25)
    return ImageEnhance.Sharpness(img).enhance(1.3)


def _wrap(text: str, font_size: int, max_w: int, max_lines: int) -> list[str] | None:
    f = _font(font_size)
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = f"{cur} {w}".strip()
        if f.getlength(t) <= max_w:
            cur = t
        else:
            if not cur:
                return None
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    if len(lines) > max_lines or any(f.getlength(l) > max_w for l in lines):
        return None
    return lines


def _fit_text(text: str, max_w: int, max_h: int, max_lines: int = 3, start: int = 190) -> tuple[int, list[str]]:
    size = start
    while size > 40:
        lines = _wrap(text, size, max_w, max_lines)
        if lines and len(lines) * size * 1.02 <= max_h:
            return size, lines
        size -= 6
    return 40, _wrap(text, 40, max_w, 6) or [text]


def _draw_text(canvas: Image.Image, text: str, highlight: str, color: tuple, box: tuple[int, int, int, int],
               align: str = "left", max_lines: int = 3) -> None:
    x0, y0, x1, y1 = box
    size, lines = _fit_text(text, x1 - x0, y1 - y0, max_lines)
    f = _font(size)
    lh = int(size * 1.02)
    total = lh * len(lines)
    y = y0 + ((y1 - y0) - total) // 2
    stroke = max(6, size // 11)
    shadow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    hl = (highlight or "").upper()
    for line in lines:
        lw = f.getlength(line)
        x = x0 if align == "left" else x0 + ((x1 - x0) - lw) / 2
        cx = x
        for i, word in enumerate(line.split(" ")):
            piece = word + (" " if i < len(line.split(" ")) - 1 else "")
            fill = color if hl and re.sub(r"[^\wÀ-ÿ]", "", word) == re.sub(r"[^\wÀ-ÿ]", "", hl) else (255, 255, 255)
            sd.text((cx + size * 0.05, y + size * 0.07), piece, font=f, fill=(0, 0, 0, 200), stroke_width=stroke, stroke_fill=(0, 0, 0, 200))
            d.text((cx, y), piece, font=f, fill=fill, stroke_width=stroke, stroke_fill=(0, 0, 0))
            cx += f.getlength(piece)
        y += lh
    shadow = shadow.filter(ImageFilter.GaussianBlur(8))
    canvas.alpha_composite(shadow)
    canvas.alpha_composite(layer)


def _glow_frame(canvas: Image.Image, img: Image.Image, pos: tuple[int, int], color: tuple, border: int = 8) -> None:
    w, h = img.size
    glow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.rectangle([pos[0] - border * 3, pos[1] - border * 3, pos[0] + w + border * 3, pos[1] + h + border * 3], fill=color + (170,))
    canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(22)))
    d = ImageDraw.Draw(canvas)
    d.rectangle([pos[0] - border, pos[1] - border, pos[0] + w + border - 1, pos[1] + h + border - 1], fill=color + (255,))
    canvas.paste(img, pos)


def _vignette(canvas: Image.Image, side: str = "left", strength: int = 230) -> None:
    g = Image.new("L", (256, 1))
    for i in range(256):
        g.putpixel((i, 0), int(strength * max(0, 1 - i / 200) ** 1.4))
    if side == "left":
        mask = g.resize((W, H))
    elif side == "bottom":
        mask = g.rotate(90, expand=True).resize((W, H))
    else:  # top
        mask = g.rotate(90, expand=True).resize((W, H)).transpose(Image.FLIP_TOP_BOTTOM)
    canvas.alpha_composite(Image.merge("RGBA", (*Image.new("RGB", (W, H), (0, 0, 0)).split(), mask)))


def render_thumb(images: list[Image.Image], text: str, highlight: str = "", style: str = "impacto",
                 color: str = "amarelo") -> Image.Image:
    """Monta a thumbnail 1280x720. images: cenas escolhidas, a principal primeiro."""
    col = COLORS.get(color, COLORS["amarelo"])
    imgs = [_enhance(i.convert("RGB")) for i in images if i is not None] or [Image.new("RGB", (W, H), (30, 30, 40))]
    main = imgs[0]
    text = re.sub(r"\s+", " ", (text or "").upper()).strip()
    canvas = _blur_bg(main).convert("RGBA")

    if style == "dupla" and len(imgs) > 1:
        a = _cover(imgs[0], (W // 2 + 80, H))
        b = _cover(imgs[1], (W // 2 + 80, H))
        canvas.paste(a, (0, 0))
        mask = Image.new("L", (W, H), 0)
        ImageDraw.Draw(mask).polygon([(W // 2 + 60, 0), (W, 0), (W, H), (W // 2 - 60, H)], fill=255)
        right = Image.new("RGB", (W, H))
        right.paste(b, (W - b.width, 0))
        canvas.paste(right, (0, 0), mask)
        d = ImageDraw.Draw(canvas)
        d.line([(W // 2 + 60, 0), (W // 2 - 60, H)], fill=col + (255,), width=14)
        _vignette(canvas, "bottom", 245)
        if text:
            _draw_text(canvas, text, highlight, col, (50, int(H * 0.52), W - 50, H - 30), "center", 2)
    elif style == "close":
        canvas.paste(_cover(main, (W, H), zoom=1.45), (0, 0))
        _vignette(canvas, "top", 235)
        d = ImageDraw.Draw(canvas)
        d.rectangle([0, H - 16, W, H], fill=col + (255,))
        if text:
            _draw_text(canvas, text, highlight, col, (50, 24, W - 50, int(H * 0.42)), "center", 2)
    else:  # impacto: cena em destaque à direita com brilho, texto grande à esquerda
        fh = H - 90
        r = main.width / main.height
        fw = int(min(W * 0.56, max(fh * 0.75, fh * r)))
        fg = _cover(main, (fw, fh), zoom=1.0 if 0.6 < r < 2 else 1.15)
        pos = (W - fw - 45, 45)
        _vignette(canvas, "left", 200)
        _glow_frame(canvas, fg, pos, col)
        if text:
            _draw_text(canvas, text, highlight, col, (40, 40, pos[0] - 40, H - 40), "left", 4)
    return canvas.convert("RGB")
