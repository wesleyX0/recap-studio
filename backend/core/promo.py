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
STYLES = {"versus": "Versus", "trio": "Trio", "heroi": "Herói + seta", "impacto": "Impacto", "dupla": "Antes x depois", "close": "Close"}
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
5a. "versus": a contrast pair for a split "before x after" / "hero x villain" thumbnail, 1 or 2 words each, mixed case allowed, like ["Rank F", "Rank SSS"], ["Fracassado", "Deus"], ["Rank SS", "BOSS"], ["Fraco", "Monarca"]. It must fit what happens in the chapter.
5b. "label": 1 to 3 words naming the protagonist's title or power for a thumbnail with an arrow pointing at him, like "MAGO NEGRO", "SKILL RANK SSS", "O MESTRE DOS MORTOS".
5. "scenes": the numbers of the 4 most visually striking scenes for the thumbnail (action, a strong character close-up, a monster, a shocking moment), best first.
6. "description": 3 short paragraphs: a hook that repeats the title idea, a teaser of the chapter without telling the ending, and a call to like/subscribe/comment. Then nothing else.
7. "hashtags": 8 to 12 hashtags without spaces (manhwa, recap, genre, power theme, character names if known), each starting with #.
8. "tags": 10 to 15 YouTube search tags (plain words).

{lang_rule}
{extra}
Return JSON only, in this exact shape:
{{"hook": "...", "titles": ["..."], "thumb_texts": ["..."], "highlight": ["..."], "versus": ["...", "..."], "label": "...", "scenes": [1, 2], "description": "...", "hashtags": ["#..."], "tags": ["..."]}}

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
    vs = [re.sub(r"\s+", " ", str(x)).strip()[:18] for x in (out.get("versus") or []) if str(x).strip()][:2]
    if len(vs) < 2:
        vs = ["Fraco", "Mais forte"] if lang == "pt" else (["Débil", "El más fuerte"] if lang == "es" else ["Weak", "Strongest"])
    label = re.sub(r"\s+", " ", str(out.get("label") or "")).strip()[:28] or texts[0]
    return {
        "versus": vs, "label": label,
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


# ---------------------------------------------------------------- estilos novos (inspirados nas thumbs do canal)

YELLOW, RED = (255, 224, 0), (255, 40, 40)


def _grade(img: Image.Image, tone: str) -> Image.Image:
    """Correção de cor: frio (azul), quente (vermelho), neon (ciano/roxo) ou só mais contraste."""
    from PIL import ImageEnhance
    img = ImageEnhance.Contrast(img.convert("RGB")).enhance(1.2)
    img = ImageEnhance.Color(img).enhance(1.35)
    a = np.asarray(img, dtype=np.float32)
    if tone == "frio":
        a = a * np.array([0.78, 0.95, 1.18]) + np.array([0, 6, 22])
    elif tone == "quente":
        a = a * np.array([1.22, 0.86, 0.78]) + np.array([24, 0, 0])
    elif tone == "neon":
        a = a * np.array([0.85, 1.05, 1.2]) + np.array([10, 10, 30])
    elif tone in COLORS:
        c = np.array(COLORS[tone], dtype=np.float32) / 255
        lum = a.mean(2, keepdims=True)
        a = a * 0.8 + lum * c * 0.4
    a = np.clip(a, 0, 255).astype(np.uint8)
    return ImageEnhance.Sharpness(Image.fromarray(a)).enhance(1.4)


def _edge_glow(canvas: Image.Image, color: tuple, strength: int = 150, width: int = 60) -> None:
    """Brilho colorido nas bordas da imagem (aquele "aura" das thumbs)."""
    m = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(m)
    d.rectangle([0, 0, W - 1, H - 1], outline=255, width=width)
    m = m.filter(ImageFilter.GaussianBlur(width * 0.8)).point(lambda v: int(v * strength / 255))
    canvas.alpha_composite(Image.merge("RGBA", (*Image.new("RGB", (W, H), color).split(), m)))


def _label(canvas: Image.Image, text: str, color: tuple, anchor: tuple[int, int], max_w: int, size: int = 120,
           align: str = "center", italic: float = 0.16) -> tuple[int, int, int, int]:
    """Texto curto inclinado, contorno preto grosso e sombra (estilo "Rank SSS"). Devolve a caixa ocupada."""
    text = re.sub(r"\s+", " ", text).strip()
    if not text:
        return (*anchor, *anchor)
    f = _font(size)
    while size > 40 and f.getlength(text) > max_w:
        size -= 4
        f = _font(size)
    stroke = max(6, size // 10)
    tw = int(f.getlength(text)) + stroke * 2 + int(size * italic) + 20
    th = int(size * 1.35) + stroke * 2
    layer = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.text((stroke + 10, stroke), text, font=f, fill=color, stroke_width=stroke, stroke_fill=(0, 0, 0))
    # inclina (itálico) e faz a sombra
    layer = layer.transform(layer.size, Image.AFFINE, (1, italic, -italic * th * 0.6, 0, 1, 0), Image.BICUBIC)
    shadow = Image.new("RGBA", layer.size, (0, 0, 0, 0))
    shadow.putalpha(layer.getchannel("A").point(lambda v: int(v * 0.75)))
    shadow = shadow.filter(ImageFilter.GaussianBlur(7))
    x, y = anchor
    if align == "center":
        x -= tw // 2
    elif align == "right":
        x -= tw
    y -= th // 2
    canvas.alpha_composite(shadow, (max(0, min(W - tw, x + 6)), max(0, min(H - th, y + 8))))
    canvas.alpha_composite(layer, (max(0, min(W - tw, x)), max(0, min(H - th, y))))
    return x, y, x + tw, y + th


def _two_tone(canvas: Image.Image, text: str, highlight: str, y_center: int, max_w: int) -> None:
    """Texto central em 2 linhas: a primeira amarela e a palavra de destaque em vermelho (ex.: O MESTRE DOS / MORTOS)."""
    words = text.split()
    if not words:
        return
    hl = (highlight or "").upper()
    if hl and hl in [w.upper() for w in words] and len(words) > 1:
        i = [w.upper() for w in words].index(hl)
        l1, l2 = " ".join(words[:i] or words[i + 1:]), " ".join(words[i:i + 1] + (words[i + 1:] if i else []))
    elif len(words) > 2:
        cut_at = (len(words) + 1) // 2
        l1, l2 = " ".join(words[:cut_at]), " ".join(words[cut_at:])
    else:
        l1, l2 = text, ""
    if l2:
        _label(canvas, l1, YELLOW, (W // 2, y_center - 52), max_w, 104)
        _label(canvas, l2, RED if l2.upper() == hl else YELLOW, (W // 2, y_center + 52), max_w, 112)
    else:
        _label(canvas, l1, YELLOW, (W // 2, y_center), max_w, 130)


def _arrow(canvas: Image.Image, start: tuple[int, int], end: tuple[int, int], color=YELLOW) -> None:
    """Seta curva grossa (amarela com contorno preto) apontando pro personagem."""
    (x0, y0), (x1, y1) = start, end
    cx, cy = (x0 + x1) / 2 - (y1 - y0) * 0.35, (y0 + y1) / 2 + (x1 - x0) * 0.35 * -1
    pts = []
    for i in range(41):
        t = i / 40
        pts.append(((1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1))
    import math
    ang = math.atan2(pts[-1][1] - pts[-4][1], pts[-1][0] - pts[-4][0])
    head = [(x1 + 52 * math.cos(ang), y1 + 52 * math.sin(ang)),
            (x1 + 46 * math.cos(ang + 2.3), y1 + 46 * math.sin(ang + 2.3)),
            (x1 + 46 * math.cos(ang - 2.3), y1 + 46 * math.sin(ang - 2.3))]
    d = ImageDraw.Draw(canvas)
    d.line(pts, fill=(0, 0, 0), width=24, joint="curve")
    d.polygon(head, fill=(0, 0, 0))
    d.polygon([(x1 + 40 * math.cos(ang), y1 + 40 * math.sin(ang)),
               (x1 + 33 * math.cos(ang + 2.3), y1 + 33 * math.sin(ang + 2.3)),
               (x1 + 33 * math.cos(ang - 2.3), y1 + 33 * math.sin(ang - 2.3))], fill=color)
    d.line(pts[:-2], fill=color, width=13, joint="curve")


def _focus_point(img: Image.Image) -> tuple[float, float]:
    """Onde está o "assunto" da imagem (0..1), pela mesma busca de detalhe usada no recorte."""
    x0, y0, x1, y1 = _focus_box(img, 1.0, 2.2)
    return ((x0 + x1) / 2 / img.width, (y0 + y1) / 2 / img.height)


def _slant_mask(x_top: float, x_bot: float, left: bool) -> Image.Image:
    m = Image.new("L", (W, H), 0)
    poly = [(0, 0), (x_top, 0), (x_bot, H), (0, H)] if left else [(x_top, 0), (W, 0), (W, H), (x_bot, H)]
    ImageDraw.Draw(m).polygon(poly, fill=255)
    return m


def _divider(canvas: Image.Image, x_top: float, x_bot: float, color: tuple) -> None:
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).line([(x_top, -10), (x_bot, H + 10)], fill=color + (255,), width=26)
    canvas.alpha_composite(glow.filter(ImageFilter.GaussianBlur(14)))
    ImageDraw.Draw(canvas).line([(x_top, -10), (x_bot, H + 10)], fill=(255, 255, 255, 255), width=7)


def render_versus(imgs: list[Image.Image], left: str, right: str, color: str) -> Image.Image:
    """Duas cenas lado a lado, corte inclinado, cada uma com sua cor e seu rótulo (Rank F x Rank SSS)."""
    a = imgs[0]
    b = imgs[1] if len(imgs) > 1 else imgs[0]
    xt, xb = W * 0.54, W * 0.46
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    la = _grade(_cover(a, (int(W * 0.56), H)), "frio")
    rb = _grade(_cover(b, (int(W * 0.56), H)), "quente")
    lft = Image.new("RGB", (W, H)); lft.paste(la, (0, 0))
    rgt = Image.new("RGB", (W, H)); rgt.paste(rb, (W - rb.width, 0))
    canvas.paste(lft, (0, 0), _slant_mask(xt, xb, True))
    canvas.paste(rgt, (0, 0), _slant_mask(xt, xb, False))
    _vignette(canvas, "bottom", 200)
    _divider(canvas, xt, xb, COLORS.get(color, YELLOW))
    _label(canvas, left, YELLOW, (int(W * 0.25), int(H * 0.83)), int(W * 0.42), 118)
    _label(canvas, right, RED, (int(W * 0.75), int(H * 0.83)), int(W * 0.42), 118)
    return canvas


def render_trio(imgs: list[Image.Image], text: str, highlight: str, color: str) -> Image.Image:
    """Três cenas com cortes inclinados, a do meio em destaque com brilho, texto em 2 cores embaixo."""
    while len(imgs) < 3:
        imgs = imgs + imgs[:1]
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    cuts = [(W * 0.30, W * 0.24), (W * 0.76, W * 0.70)]
    side = [_grade(_cover(imgs[1], (int(W * 0.36), H)), "quente"), _grade(_cover(imgs[2], (int(W * 0.36), H)), "frio")]
    mid = _grade(_cover(imgs[0], (int(W * 0.56), H), zoom=1.1), color if color in COLORS else "neon")
    L = Image.new("RGB", (W, H)); L.paste(side[0], (0, 0))
    M = Image.new("RGB", (W, H)); M.paste(mid, (int(W * 0.22), 0))
    R = Image.new("RGB", (W, H)); R.paste(side[1], (W - side[1].width, 0))
    canvas.paste(L, (0, 0), _slant_mask(*cuts[0], True))
    mm = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mm).polygon([(cuts[0][0], 0), (cuts[1][0], 0), (cuts[1][1], H), (cuts[0][1], H)], fill=255)
    canvas.paste(M, (0, 0), mm)
    canvas.paste(R, (0, 0), _slant_mask(*cuts[1], False))
    acc = COLORS.get(color, COLORS["ciano"])
    for xt, xb in cuts:
        _divider(canvas, xt, xb, acc)
    _vignette(canvas, "bottom", 210)
    _two_tone(canvas, text.upper(), highlight, int(H * 0.8), int(W * 0.8))
    return canvas


def render_heroi(imgs: list[Image.Image], label: str, color: str, tag: str = "") -> Image.Image:
    """Uma cena grande com cor forte, brilho nas bordas, rótulo com seta apontando pro personagem."""
    img = imgs[0]
    base = _cover(img, (W, H), zoom=1.0)
    fx, fy = _focus_point(base)
    canvas = _grade(base, color if color in COLORS else "neon").convert("RGBA")
    _edge_glow(canvas, COLORS.get(color, COLORS["ciano"]), 170, 70)
    _vignette(canvas, "bottom", 150)
    # rótulo do lado oposto ao personagem, seta apontando pra ele
    left_side = fx > 0.45
    lx = int(W * 0.06) if left_side else int(W * 0.94)
    box = _label(canvas, label.upper(), YELLOW, (lx, int(H * 0.74)), int(W * 0.5), 116, "left" if left_side else "right")
    sx = box[0] + (box[2] - box[0]) * (0.35 if left_side else 0.65)
    tx, ty = fx * W + (-60 if left_side else 60), max(110, min(H * 0.6, fy * H))
    _arrow(canvas, (int(sx), int(box[1] + 10)), (int(tx), int(ty)))
    if tag.strip():
        _label(canvas, tag.upper(), YELLOW, (int(W * 0.97), 50), int(W * 0.3), 52, "right", 0.1)
    return canvas


def render_thumb(images: list[Image.Image], text: str, highlight: str = "", style: str = "impacto",
                 color: str = "amarelo", pair: list[str] | None = None, tag: str = "") -> Image.Image:
    """Monta a thumbnail 1280x720. images: cenas escolhidas, a principal primeiro."""
    col = COLORS.get(color, COLORS["amarelo"])
    raw = [i.convert("RGB") for i in images if i is not None] or [Image.new("RGB", (W, H), (30, 30, 40))]
    if style == "versus":
        p = (pair or []) + ["", ""]
        return render_versus(raw, p[0], p[1], color).convert("RGB")
    if style == "trio":
        return render_trio(raw, text, highlight, color).convert("RGB")
    if style == "heroi":
        return render_heroi(raw, text, color, tag).convert("RGB")
    imgs = [_enhance(i) for i in raw]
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


PICK_PROMPT = """These are panels from a manhwa chapter, each labeled "IMG n".
Pick the panels that would make the BEST YouTube thumbnail for a recap video: a character's face or upper body in close-up,
an epic action moment, a monster or villain, a strong emotion, a power aura. The art must be clear and impressive.
NEVER pick panels that are mostly text: speech balloons, narration boxes, big sound-effect lettering, system windows
or game-status screens. Never pick blurry, dark, empty or background-only panels.
Return JSON only: {"best": [n, n, n, n, n, n]} with up to 6 numbers, best first. If none is good, return {"best": []}."""


def pick_scenes_ai(provider: str, cfg: dict, items: list[tuple[str, Image.Image]], stop=None) -> list[str]:
    """A IA de visão olha as cenas candidatas e escolhe as que dão uma boa thumbnail (sem quadro de texto)."""
    parts = [{"text": PICK_PROMPT}]
    for i, (_, im) in enumerate(items, 1):
        parts.append({"text": f"IMG {i}"})
        parts.append(script_ai._img_part(im, 384))
    out = script_ai._ollama(cfg, parts, "en", stop) if provider == "ollama" else script_ai._gemini(cfg, parts, stop, temperature=0.2, images=True)
    best = out.get("best") if isinstance(out, dict) else out
    res = []
    for x in best or []:
        try:
            n = script_ai._num(x)
        except ValueError:
            continue
        if 1 <= n <= len(items) and items[n - 1][0] not in res:
            res.append(items[n - 1][0])
    return res
