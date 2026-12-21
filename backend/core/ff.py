"""Acesso ao ffmpeg (embutido no app ou do sistema), sem abrir janelas pretas no Windows."""
import os
import re
import subprocess
import sys
from pathlib import Path

FFMPEG = os.environ.get("RECAP_FFMPEG") or "ffmpeg"
NO_WINDOW = {"creationflags": 0x08000000} if sys.platform == "win32" else {}  # CREATE_NO_WINDOW


def run(args: list[str], **kw) -> subprocess.CompletedProcess:
    return subprocess.run([FFMPEG, *args], capture_output=True, **NO_WINDOW, **kw)


def popen(args: list[str], **kw) -> subprocess.Popen:
    return subprocess.Popen([FFMPEG, *args], **NO_WINDOW, **kw)


def duration(path: Path) -> float:
    """Duração de um arquivo de áudio/vídeo (lendo o arquivo inteiro, preciso pra mp3)."""
    r = run(["-hide_banner", "-i", str(path), "-f", "null", "-"], text=True, errors="replace")
    times = re.findall(r"time=(\d+):(\d+):(\d+(?:\.\d+)?)", r.stderr)
    if not times:
        m = re.search(r"Duration: (\d+):(\d+):(\d+(?:\.\d+)?)", r.stderr)
        if not m:
            raise RuntimeError(f"Não consegui ler a duração de {path.name}")
        times = [m.groups()]
    h, m_, s = times[-1]
    return int(h) * 3600 + int(m_) * 60 + float(s)
