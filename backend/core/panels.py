"""Junta as páginas do capítulo numa tira única e encontra os quadros (cenas)."""
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None  # tiras de webtoon são muito altas


def build_strip(paths: list[Path]) -> Image.Image:
    imgs = [Image.open(p).convert("RGB") for p in paths]
    if not imgs:
        raise ValueError("Nenhuma imagem no capítulo")
    widths = sorted(i.width for i in imgs)
    w = widths[len(widths) // 2]  # largura mais comum (mediana)
    w = min(w, 1200)
    out = []
    for im in imgs:
        if im.width != w:
            im = im.resize((w, max(1, round(im.height * w / im.width))), Image.LANCZOS)
        out.append(im)
    strip = Image.new("RGB", (w, sum(i.height for i in out)), "white")
    y = 0
    for im in out:
        strip.paste(im, (0, y))
        y += im.height
    return strip


def _blank_rows(gray: np.ndarray, tol: float) -> np.ndarray:
    res = np.empty(gray.shape[0], dtype=bool)
    step = 4096
    for s in range(0, gray.shape[0], step):
        chunk = gray[s:s + step].astype(np.float32)
        res[s:s + step] = chunk.std(axis=1) <= tol
    return res


def _runs(mask: np.ndarray, value: bool):
    """Lista (início, fim) das sequências onde mask == value."""
    runs, start = [], None
    for i, v in enumerate(mask):
        if v == value and start is None:
            start = i
        elif v != value and start is not None:
            runs.append((start, i))
            start = None
    if start is not None:
        runs.append((start, len(mask)))
    return runs


def detect_panels(strip: Image.Image, min_gap: int = 10, min_panel: int = 150,
                  tol: float = 6.0, trim_sides: bool = True) -> list[dict]:
    """Encontra quadros separados por faixas de cor uniforme (calhas)."""
    gray = np.asarray(strip.convert("L"))
    blank = _blank_rows(gray, tol)

    # calhas curtas não separam quadros
    content = ~blank
    for s, e in _runs(blank, True):
        if e - s < min_gap and s > 0 and e < len(blank):
            content[s:e] = True
    segs = _runs(content, True)

    # junta pedaços muito pequenos (balões soltos, etc.) ao vizinho
    merged: list[list[int]] = []
    for s, e in segs:
        if merged and (e - s < min_panel or merged[-1][1] - merged[-1][0] < min_panel) \
                and s - merged[-1][1] < min_gap * 6:
            merged[-1][1] = e
        else:
            merged.append([s, e])
    merged = [m for m in merged if m[1] - m[0] >= min_panel // 2]

    boxes = []
    W = strip.width
    for y0, y1 in merged:
        x0, x1 = 0, W
        if trim_sides:
            cols = gray[y0:y1:max(1, (y1 - y0) // 400)].astype(np.float32).std(axis=0) > tol
            idx = np.flatnonzero(cols)
            if idx.size:
                x0, x1 = int(max(0, idx[0] - 4)), int(min(W, idx[-1] + 5))
        boxes.append({"x0": x0, "y0": int(y0), "x1": x1, "y1": int(y1)})
    return boxes


def crop(strip: Image.Image, box: dict) -> Image.Image:
    return strip.crop((box["x0"], box["y0"], box["x1"], box["y1"]))
