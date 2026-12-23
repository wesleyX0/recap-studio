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


def _activity(gray: np.ndarray) -> np.ndarray:
    """Quanto "desenho" tem em cada linha: média da diferença entre pixels vizinhos.
    Fundo liso, preto ou em degradê dá perto de zero; arte e texto dão alto."""
    step = max(1, gray.shape[1] // 400)
    out = np.empty(gray.shape[0], dtype=np.float32)
    for s in range(0, gray.shape[0], 4096):
        g = gray[s:s + 4096, ::step].astype(np.int16)
        out[s:s + 4096] = np.abs(np.diff(g, axis=1)).mean(axis=1)
    k = 9
    return np.convolve(out, np.ones(k, dtype=np.float32) / k, mode="same")


def _split_tall(act: np.ndarray, s: int, e: int, max_h: int, min_h: int) -> list[tuple[int, int]]:
    """Divide um pedaço alto demais na linha mais "vazia" (onde um quadro termina e outro começa)."""
    if e - s <= max_h:
        return [(s, e)]
    lo, hi = s + min_h, e - min_h
    if hi <= lo:
        return [(s, e)]
    # média numa janela larga: prefere uma faixa vazia de verdade a uma linha solta dentro de um quadro
    k = 41
    smooth = np.convolve(act[s:e], np.ones(k, dtype=np.float32) / k, mode="same")
    win = smooth[lo - s:hi - s]
    # prefere cortar perto do meio quando há empate
    mid = (lo + hi) / 2
    pos = np.arange(lo, hi)
    score = win + (np.abs(pos - mid) / (hi - lo)) * (win.mean() * 0.15 + 0.1)
    y = int(lo + int(np.argmin(score)))
    return _split_tall(act, s, y, max_h, min_h) + _split_tall(act, y, e, max_h, min_h)


def _trim_quiet(act: np.ndarray, s: int, e: int, quiet: float, keep: int = 12) -> tuple[int, int]:
    """Tira faixas vazias grandes do começo e do fim do quadro."""
    a, b = s, e
    while a < b - 40 and act[a] < quiet:
        a += 1
    while b > a + 40 and act[b - 1] < quiet:
        b -= 1
    return max(s, a - keep), min(e, b + keep)


def _art_rows(rgb: np.ndarray) -> np.ndarray:
    """Quanto de "desenho" cada linha tem, de 0 a 1. Não conta o fundo da calha (cor da borda
    da linha), o branco de dentro dos balões nem o preto do texto e do contorno dos balões.
    Balão de fala e caixa de narração dão perto de zero; quadro desenhado dá alto."""
    H, W = rgb.shape[:2]
    out = np.empty(H, dtype=np.float32)
    for s in range(0, H, 2048):
        c = rgb[s:s + 2048, ::2].astype(np.int16)
        edge = np.concatenate([c[:, :4], c[:, -4:]], axis=1)
        bg = np.median(edge, axis=1)[:, None, :]
        not_bg = np.abs(c - bg).max(axis=2) > 24
        mx, mn = c.max(axis=2), c.min(axis=2)
        white = (mn > 222) & (mx - mn < 26)
        black = mx < 34
        frac = (not_bg & ~white & ~black).mean(axis=1)
        # cena escura (muito preto e quase nada de branco) também é desenho
        bk, wh = (not_bg & black).mean(axis=1), (not_bg & white).mean(axis=1)
        out[s:s + 2048] = np.where((bk > 0.4) & (wh < 0.08), np.maximum(frac, bk), frac)
    k = 31
    return np.convolve(out, np.ones(k, dtype=np.float32) / k, mode="same")


def _art_spans(art: np.ndarray, a: int, b: int, thr: float, gap: int, min_h: int) -> list[tuple[int, int]]:
    """Partes de [a, b) que são desenho de verdade (corta fora balões e textos soltos)."""
    spans = []
    for s, e in _runs(art[a:b] >= thr, True):
        s, e = s + a, e + a
        if spans and s - spans[-1][1] <= gap:
            spans[-1] = (spans[-1][0], e)
        else:
            spans.append((s, e))
    return [(max(a, s - 6), min(b, e + 6)) for s, e in spans if e - s >= min_h]


def detect_panels(strip: Image.Image, min_gap: int = 10, min_panel: int = 150,
                  tol: float = 6.0, trim_sides: bool = True, max_ratio: float = 1.8,
                  skip_text: bool = True, art_thr: float = 0.12) -> list[dict]:
    """Encontra quadros separados por faixas de cor uniforme (calhas). Pedaços mais altos
    que max_ratio x largura (vários quadros num fundo escuro ou em degradê) são divididos
    nas linhas mais vazias, pra cada cena ter um quadro de tamanho bom pro vídeo."""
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

    W = strip.width
    act = _activity(gray)
    quiet = max(1.0, float(np.percentile(act, 20)) * 1.2)
    art = _art_rows(np.asarray(strip))
    pieces: list[tuple[int, int]] = []
    for y0, y1 in merged:
        for s0, s1 in (_art_spans(art, y0, y1, art_thr, 40, max(min_panel // 2, int(W * 0.2))) if skip_text else [(y0, y1)]):
            if skip_text:
                # balão encostado no quadro (sem calha entre os dois): leva o balão inteiro
                # em vez de cortar o texto no meio
                lim = int(W * 0.4)
                a0, b0 = s0, s1
                while s0 > y0 and not blank[s0 - 1] and a0 - s0 < lim:
                    s0 -= 1
                if a0 - s0 >= lim:  # balão grande demais: começa depois dele
                    s0 = a0
                    while s0 < s1 - W * 0.3 and art[s0] < 0.35:
                        s0 += 1
                while s1 < y1 and not blank[s1] and s1 - b0 < lim:
                    s1 += 1
                if s1 - b0 >= lim:
                    s1 = b0
                    while s1 > s0 + W * 0.3 and art[s1 - 1] < 0.35:
                        s1 -= 1
            s0, s1 = _trim_quiet(act, s0, s1, quiet)
            for a, b in _split_tall(act, s0, s1, int(W * max_ratio), int(W * 0.45)):
                a, b = _trim_quiet(act, a, b, quiet)
                if b - a < min_panel // 2:
                    continue
                # tira fina logo depois de outra (um balão dividiu o quadro): junta de volta
                if pieces and a - pieces[-1][1] < 60 and (b - a < W * 0.3 or pieces[-1][1] - pieces[-1][0] < W * 0.3):
                    pieces[-1] = (pieces[-1][0], b)
                else:
                    pieces.append((a, b))

    boxes = []
    for y0, y1 in pieces:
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
