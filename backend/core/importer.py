"""Importa capítulos de arquivos ZIP, CBZ e PDF, e acha páginas de créditos e repetidas."""
import io
import re
import zipfile
import zlib
from pathlib import Path

from PIL import Image

IMG_EXT = (".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif", ".avif")
ARCHIVE_EXT = (".zip", ".cbz", ".pdf")


def natural_key(s: str):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", s)]


# ------------------------------------------------------------------ ZIP / CBZ

def from_zip(path: Path) -> list[tuple[str, bytes]]:
    out = []
    with zipfile.ZipFile(path) as z:
        names = [n for n in z.namelist() if not n.endswith("/") and "__MACOSX" not in n
                 and Path(n).suffix.lower() in IMG_EXT and not Path(n).name.startswith(".")]
        for n in sorted(names, key=natural_key):
            out.append(("_".join(Path(n).parts), z.read(n)))
    if not out:
        raise RuntimeError(f"O arquivo {path.name} não tem imagens dentro.")
    return out


# ------------------------------------------------------------------ PDF
# Os PDFs de mangá/manhwa são quase sempre uma imagem por página: tiramos as imagens direto do arquivo.

_OBJ = re.compile(rb"(\d+)\s+(\d+)\s+obj\b(.*?)\bendobj", re.S)


def _dict_val(d: bytes, key: bytes) -> bytes | None:
    m = re.search(rb"/" + key + rb"\s*(/[A-Za-z0-9]+|\[[^\]]*\]|\d+(?:\s+\d+\s+R)?)", d)
    return m.group(1) if m else None


def from_pdf(path: Path) -> list[tuple[str, bytes]]:
    data = path.read_bytes()
    objs = {}
    for m in _OBJ.finditer(data):
        objs[int(m.group(1))] = m.group(3)

    def resolve_int(v: bytes | None) -> int | None:
        if v is None:
            return None
        parts = v.split()
        if len(parts) == 3 and parts[2] == b"R":
            body = objs.get(int(parts[0]), b"").strip()
            return int(body.split()[0]) if body[:1].isdigit() else None
        try:
            return int(v)
        except ValueError:
            return None

    out = []
    k = 0
    for num, body in sorted(objs.items()):
        if b"/Image" not in body or b"stream" not in body:
            continue
        head, _, rest = body.partition(b"stream")
        if not re.search(rb"/Subtype\s*/Image", head):
            continue
        rest = rest.lstrip(b"\r\n")
        length = resolve_int(_dict_val(head, b"Length"))
        raw = rest[:length] if length and length <= len(rest) else rest[:rest.rfind(b"endstream")]
        w, h = resolve_int(_dict_val(head, b"Width")), resolve_int(_dict_val(head, b"Height"))
        if not w or not h or w < 200 or h < 200:          # ícones e máscaras pequenas
            continue
        if re.search(rb"/SMask|/ImageMask\s*true", head) and b"/DCTDecode" not in head:
            pass
        filt = _dict_val(head, b"Filter") or b""
        try:
            if b"DCTDecode" in filt:
                img_bytes, ext = bytes(raw), ".jpg"
                if b"FlateDecode" in filt:
                    img_bytes = zlib.decompress(img_bytes)
            elif b"JPXDecode" in filt:
                img_bytes, ext = bytes(raw), ".jp2"
                im = Image.open(io.BytesIO(img_bytes))
                buf = io.BytesIO()
                im.convert("RGB").save(buf, "JPEG", quality=92)
                img_bytes, ext = buf.getvalue(), ".jpg"
            elif b"FlateDecode" in filt:
                px = zlib.decompress(bytes(raw))
                cs = _dict_val(head, b"ColorSpace") or b"/DeviceRGB"
                bpc = resolve_int(_dict_val(head, b"BitsPerComponent")) or 8
                if bpc != 8:
                    continue
                mode = "L" if b"Gray" in cs else "CMYK" if b"CMYK" in cs else "RGB"
                ch = {"L": 1, "RGB": 3, "CMYK": 4}[mode]
                if b"/Predictor" in head:          # PNG predictors: deixa o Pillow decodificar via PNG fake é complexo; pula
                    continue
                if len(px) < w * h * ch:
                    continue
                im = Image.frombytes(mode, (w, h), px[:w * h * ch])
                buf = io.BytesIO()
                im.convert("RGB").save(buf, "PNG", compress_level=1)
                img_bytes, ext = buf.getvalue(), ".png"
            else:
                continue
        except Exception:  # noqa: BLE001
            continue
        k += 1
        out.append((f"{path.stem}_{k:04d}{ext}", img_bytes))
    if not out:
        raise RuntimeError(f"Não consegui tirar as páginas do PDF {path.name}. "
                           "Se ele não for de imagens (texto digitado), exporte as páginas como imagem antes.")
    return out


def expand(path: Path) -> list[tuple[str, bytes]]:
    suf = path.suffix.lower()
    if suf in (".zip", ".cbz"):
        return from_zip(path)
    if suf == ".pdf":
        return from_pdf(path)
    raise RuntimeError(f"Formato não suportado: {path.name}")


# ------------------------------------------------------------------ créditos e repetidas

def dhash(img: Image.Image, size: int = 16) -> int:
    g = img.convert("L").resize((size + 1, size), Image.BILINEAR)
    px = list(g.getdata())
    bits = 0
    for y in range(size):
        row = px[y * (size + 1):(y + 1) * (size + 1)]
        for x in range(size):
            bits = (bits << 1) | (row[x] > row[x + 1])
    return bits


def hamming(a: int, b: int) -> int:
    return bin(a ^ b).count("1")


def _open(data) -> Image.Image | None:
    try:
        im = Image.open(data if isinstance(data, Path) else io.BytesIO(data))
        im.load()
        return im
    except Exception:  # noqa: BLE001
        return None


def find_junk(files: list[tuple[str, object]], known: list[int]) -> tuple[set[int], list[int]]:
    """Devolve (índices pra pular, hashes das pontas do capítulo pra lembrar na série).
    Pula: páginas iguais a outra já vista; páginas das pontas iguais às pontas de capítulos anteriores
    (créditos da scan se repetem); páginas das pontas com largura bem diferente do resto."""
    info = []
    for i, (_, data) in enumerate(files):
        im = _open(data)
        if im is None:
            info.append(None)
            continue
        info.append((im.width, im.height, dhash(im)))
    widths = sorted(x[0] for x in info if x)
    if not widths:
        return set(), []
    med = widths[len(widths) // 2]
    n = len(files)
    edge = set(range(min(3, n))) | set(range(max(0, n - 4), n))
    skip: set[int] = set()
    seen: list[int] = []
    for i, x in enumerate(info):
        if x is None:
            continue
        w, h, hs = x
        if any(hamming(hs, o) <= 6 for o in seen) and h < w * 6:
            skip.add(i)                                  # página repetida
            continue
        seen.append(hs)
        if i in edge and n > 6:
            if any(hamming(hs, o) <= 8 for o in known):
                skip.add(i)                              # mesma página de créditos de outro capítulo
            elif abs(w - med) / med > 0.15 and h < w * 2.2:
                skip.add(i)                              # página solta de outro tamanho (aviso, créditos)
    if n and len(skip) > n // 3:                         # algo deu errado: melhor não pular nada
        skip = set()
    edges = [info[i][2] for i in sorted(edge) if info[i]]
    return skip, edges
