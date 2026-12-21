"""Monta o vídeo: movimento (zoom/pan/revelar), fundo desfocado, legenda e áudio, via ffmpeg."""
import math
import random
import subprocess
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from . import ff


def _ok(r):
    if r.returncode != 0:
        raise RuntimeError("ffmpeg falhou: " + r.stderr.decode(errors='replace')[-800:])
    return r

EFFECTS = {
    "none": "Sem efeito",
    "push_in": "Zoom in",
    "pull_back": "Zoom out",
    "fast_pullback": "Zoom out rápido",
    "pan_down": "Pan pra baixo",
    "pan_up": "Pan pra cima",
    "pan_lr": "Pan esquerda → direita",
    "pan_rl": "Pan direita → esquerda",
    "reveal_tb": "Revelar de cima pra baixo",
    "reveal_lr": "Revelar da esquerda pra direita",
    "reveal_rl": "Revelar da direita pra esquerda",
}

ASPECTS = {"16:9": (16, 9), "9:16": (9, 16), "1:1": (1, 1), "4:5": (4, 5)}

ENCODERS = {
    "cpu": ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20"],
    "nvidia": ["-c:v", "h264_nvenc", "-preset", "p4", "-cq", "21"],
    "amd": ["-c:v", "h264_amf", "-quality", "balanced", "-rc", "cqp", "-qp_i", "20", "-qp_p", "22"],
    "intel": ["-c:v", "h264_qsv", "-global_quality", "21"],
}

FONT_CANDIDATES = [
    "C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/segoeuib.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]


def pick_effects(n: int, allowed: list[str], seed: int | None = None) -> list[str]:
    rnd = random.Random(seed)
    allowed = allowed or ["none"]
    out: list[str] = []
    for _ in range(n):
        choices = [e for e in allowed if not out or e != out[-1]] or allowed
        out.append(rnd.choice(choices))
    return out


def out_size(aspect: str, height: int) -> tuple[int, int]:
    a, b = ASPECTS.get(aspect, (16, 9))
    if a >= b:  # paisagem: height = lado menor
        h = height
        w = round(h * a / b)
    else:
        w = height
        h = round(w * b / a)
    return w - w % 2, h - h % 2


def _font(size: int) -> ImageFont.FreeTypeFont:
    for f in FONT_CANDIDATES:
        try:
            return ImageFont.truetype(f, size)
        except OSError:
            continue
    return ImageFont.load_default(size)


def _ease(p: float) -> float:
    return p * p * (3 - 2 * p)


def _ease_out(p: float) -> float:
    return 1 - (1 - p) ** 3


class SceneRenderer:
    def __init__(self, img: Image.Image, W: int, H: int, effect: str, opts: dict):
        self.W, self.H, self.effect, self.o = W, H, effect, opts
        margin = opts.get("margin", 0.06)
        self.maxW, self.maxH = W * (1 - 2 * margin), H * (1 - 2 * margin)
        if opts.get("captions") and opts.get("caption_pos", "bottom") == "bottom":
            self.maxH -= H * 0.12  # espaço pra legenda
        src = img.convert("RGB")
        pw, ph = src.size
        fit = min(self.maxW / pw, self.maxH / ph)
        self.mode = "fit"
        if ph * fit > 0 and pw * fit < 0.5 * self.maxW and ph > pw * 1.6:
            self.mode = "vwin"  # quadro muito alto: janela que desce
            s = min(self.maxW * 0.8, self.maxH * 0.9) / pw
            self.bw, self.bh = pw * s, min(self.maxH, ph * s)
        elif ph * fit < 0.5 * self.maxH and pw > ph * 2.2:
            self.mode = "hwin"
            s = self.maxH / ph
            self.bw, self.bh = min(self.maxW, pw * s), ph * s
        else:
            self.bw, self.bh = pw * fit, ph * fit
        self.bw, self.bh = max(2, round(self.bw)), max(2, round(self.bh))
        # reduz a fonte pra no máximo ~1.6x do tamanho exibido (mais rápido, sem perder nitidez no zoom)
        need = max(self.bw / pw, self.bh / ph) if self.mode == "fit" else (self.bw / pw if self.mode == "vwin" else self.bh / ph)
        k = min(1.0, need * 1.6)
        if k < 0.95:
            src = src.resize((max(2, round(pw * k)), max(2, round(ph * k))), Image.LANCZOS)
        self.src = src
        self.pw, self.ph = src.size
        self.ox = (W - self.bw) // 2
        self.oy = round((self.maxH - self.bh) / 2 + H * margin)
        self.bg = self._background(img)
        self.overlay = self._overlay(opts.get("text", ""))

    def _background(self, img: Image.Image) -> Image.Image:
        W, H = self.W, self.H
        if self.o.get("background", "blur") == "black":
            return Image.new("RGB", (W, H), "black")
        small = img.convert("RGB")
        small.thumbnail((480, 480))
        s = max(W / small.width, H / small.height)
        cw, ch = W / s, H / s
        x0, y0 = (small.width - cw) / 2, (small.height - ch) / 2
        q = small.resize((max(2, W // 4), max(2, H // 4)), Image.BILINEAR, box=(x0, y0, x0 + cw, y0 + ch))
        q = q.filter(ImageFilter.GaussianBlur(max(1, self.o.get("blur", 40) / 4)))
        q = Image.blend(q, Image.new("RGB", q.size, "black"), self.o.get("darken", 0.35))
        return q.resize((W, H), Image.BILINEAR)

    def _overlay(self, text: str) -> Image.Image | None:
        W, H = self.W, self.H
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        used = False
        if self.o.get("captions") and text.strip():
            size = max(18, int(min(W, H) * 0.045))
            f = _font(size)
            chars = max(12, int(W * 0.86 / (size * 0.55)))
            lines = textwrap.wrap(text.strip(), chars)[:4]
            lh = int(size * 1.25)
            pos = self.o.get("caption_pos", "bottom")
            y = H - H * 0.05 - lh * len(lines) if pos == "bottom" else (H - lh * len(lines)) / 2
            for ln in lines:
                tw = d.textlength(ln, font=f)
                d.text(((W - tw) / 2, y), ln, font=f, fill=(255, 255, 255, 255),
                       stroke_width=max(2, size // 12), stroke_fill=(0, 0, 0, 255))
                y += lh
            used = True
        wm = self.o.get("watermark", "").strip()
        if wm:
            f = _font(max(14, int(min(W, H) * 0.028)))
            tw = d.textlength(wm, font=f)
            d.text((W - tw - W * 0.02, H * 0.02), wm, font=f, fill=(255, 255, 255, 150),
                   stroke_width=1, stroke_fill=(0, 0, 0, 120))
            used = True
        return ov if used else None

    def _crop(self, p: float) -> tuple[float, float, float, float]:
        pw, ph, e = self.pw, self.ph, self.effect
        if self.mode == "vwin":
            chh = pw * self.bh / self.bw
            t = _ease(p)
            if e == "pan_up":
                t = 1 - t
            y = (ph - chh) * t
            return 0, y, pw, y + chh
        if self.mode == "hwin":
            cww = ph * self.bw / self.bh
            t = _ease(p)
            if e in ("pan_rl",):
                t = 1 - t
            x = (pw - cww) * t
            return x, 0, x + cww, ph
        z, cx, cy = 1.0, 0.5, 0.5
        if e == "push_in":
            z = 1 + 0.18 * _ease(p)
        elif e == "pull_back":
            z = 1.18 - 0.18 * _ease(p)
        elif e == "fast_pullback":
            z = 1.4 - 0.4 * _ease_out(min(1, p * 1.6))
        elif e in ("pan_lr", "pan_rl", "pan_down", "pan_up"):
            z = 1.22
            t = _ease(p)
            lo, hi = 0.5 / z, 1 - 0.5 / z
            v = lo + (hi - lo) * (t if e in ("pan_lr", "pan_down") else 1 - t)
            if e in ("pan_lr", "pan_rl"):
                cx = v
            else:
                cy = v
        z = max(1.0, z)
        cw, ch = pw / z, ph / z
        x0 = max(0.0, min(cx * pw - cw / 2, pw - cw))
        y0 = max(0.0, min(cy * ph - ch / 2, ph - ch))
        return x0, y0, x0 + cw, y0 + ch

    def frame(self, t: float, dur: float) -> Image.Image:
        p = 0 if dur <= 0 else min(1.0, max(0.0, t / dur))
        fg = self.src.resize((self.bw, self.bh), Image.BILINEAR, box=self._crop(p))
        out = self.bg.copy()
        e = self.effect
        if e.startswith("reveal_"):
            r = _ease_out(min(1.0, p / 0.35))
            if r < 1:
                if e == "reveal_tb":
                    h = max(1, round(self.bh * r))
                    out.paste(fg.crop((0, 0, self.bw, h)), (self.ox, self.oy))
                elif e == "reveal_lr":
                    w = max(1, round(self.bw * r))
                    out.paste(fg.crop((0, 0, w, self.bh)), (self.ox, self.oy))
                else:
                    w = max(1, round(self.bw * r))
                    out.paste(fg.crop((self.bw - w, 0, self.bw, self.bh)), (self.ox + self.bw - w, self.oy))
                fg = None
        if fg is not None:
            out.paste(fg, (self.ox, self.oy))
        if self.overlay is not None:
            out = Image.alpha_composite(out.convert("RGBA"), self.overlay).convert("RGB")
        return out


def render_segment(img: Image.Image, audio: Path | None, dur: float, out: Path, W: int, H: int,
                   fps: int, effect: str, opts: dict, encoder: str = "cpu", progress=None) -> None:
    sr = SceneRenderer(img, W, H, effect, opts)
    n = max(1, math.ceil(dur * fps))
    cmd = ["-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{W}x{H}", "-r", str(fps), "-i", "-"]
    if audio and audio.exists():
        cmd += ["-i", str(audio)]
    else:
        cmd += ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"]
    cmd += ["-map", "0:v", "-map", "1:a", "-af", "apad", "-t", f"{n / fps:.3f}",
            *ENCODERS.get(encoder, ENCODERS["cpu"]), "-pix_fmt", "yuv420p", "-r", str(fps),
            "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2", str(out)]
    proc = ff.popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        for i in range(n):
            proc.stdin.write(sr.frame(i / fps, dur).tobytes())
            if progress and i % 10 == 0:
                progress(i / n)
        proc.stdin.close()
    except BrokenPipeError:
        pass
    err = proc.stderr.read().decode(errors="replace")
    if proc.wait() != 0:
        raise RuntimeError(f"ffmpeg falhou: {err[-800:]}")


def concat(segments: list[Path], out: Path, music: Path | None = None, music_vol: float = 0.12) -> None:
    lst = out.with_suffix(".txt")
    lst.write_text("".join(f"file '{s.resolve().as_posix()}'\n" for s in segments), encoding="utf-8")
    if not music:
        _ok(ff.run(["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(lst),
                        "-c", "copy", "-movflags", "+faststart", str(out)]))
    else:
        _ok(ff.run(["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(lst),
                        "-stream_loop", "-1", "-i", str(music), "-filter_complex",
                        f"[1:a]volume={music_vol}[m];[0:a][m]amix=inputs=2:duration=first:normalize=0[a]",
                        "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                        "-movflags", "+faststart", str(out)]))
    lst.unlink(missing_ok=True)


def srt(entries: list[tuple[float, float, str]]) -> str:
    def ts(x: float) -> str:
        ms = round(x * 1000)
        return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"
    out, i = [], 1
    for a, b, text in entries:
        if text.strip():
            out.append(f"{i}\n{ts(a)} --> {ts(b)}\n{text.strip()}\n")
            i += 1
    return "\n".join(out)
