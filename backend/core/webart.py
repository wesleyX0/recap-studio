"""Artes prontas do manhwa na internet (capas e banners oficiais) para usar nas thumbnails.

Fontes públicas, sem chave: AniList (capa + banner) e MangaDex (capas de todos os volumes).
"""
from __future__ import annotations

import hashlib
import io
import json
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

UA = {"User-Agent": "RecapStudio/2.8 (desktop app)"}


def _get(url: str, timeout: int = 20, data: bytes | None = None, headers: dict | None = None) -> bytes:
    req = urllib.request.Request(url, data=data, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def _anilist(q: str) -> list[dict]:
    query = """query ($s: String) { Page(perPage: 4) { media(search: $s, type: MANGA, sort: SEARCH_MATCH) {
      id title { romaji english } coverImage { extraLarge } bannerImage } } }"""
    body = json.dumps({"query": query, "variables": {"s": q}}).encode()
    data = json.loads(_get("https://graphql.anilist.co", data=body,
                           headers={"Content-Type": "application/json", "Accept": "application/json"}))
    out = []
    for i, m in enumerate(data.get("data", {}).get("Page", {}).get("media", [])[:3]):
        name = (m.get("title") or {}).get("english") or (m.get("title") or {}).get("romaji") or ""
        if m.get("bannerImage"):
            out.append({"url": m["bannerImage"], "thumb": m["bannerImage"], "source": "AniList", "title": name, "kind": "banner", "rank": i})
        cov = (m.get("coverImage") or {}).get("extraLarge")
        if cov:
            out.append({"url": cov, "thumb": cov, "source": "AniList", "title": name, "kind": "capa", "rank": i})
    return out


def _mangadex(q: str) -> list[dict]:
    qs = urllib.parse.urlencode([("title", q), ("limit", "3"), ("order[relevance]", "desc"),
                                 ("contentRating[]", "safe"), ("contentRating[]", "suggestive")])
    data = json.loads(_get(f"https://api.mangadex.org/manga?{qs}"))
    out = []
    for i, m in enumerate(data.get("data", [])[:2]):
        mid = m["id"]
        titles = (m.get("attributes") or {}).get("title") or {}
        name = titles.get("en") or next(iter(titles.values()), "")
        cq = urllib.parse.urlencode([("manga[]", mid), ("limit", "40"), ("order[volume]", "desc")])
        covers = json.loads(_get(f"https://api.mangadex.org/cover?{cq}")).get("data", [])
        for c in covers:
            fn = (c.get("attributes") or {}).get("fileName")
            if fn:
                base = f"https://uploads.mangadex.org/covers/{mid}/{fn}"
                out.append({"url": base, "thumb": base + ".512.jpg", "source": "MangaDex", "title": name,
                            "kind": "capa vol. " + str((c.get("attributes") or {}).get("volume") or "?"), "rank": i})
    return out


def search(q: str) -> list[dict]:
    """Busca nas duas fontes ao mesmo tempo. Nunca levanta erro: fonte que falhar só não aparece."""
    q = (q or "").strip()
    if not q:
        return []
    res: list[dict] = []
    with ThreadPoolExecutor(2) as pool:
        futs = [pool.submit(f, q) for f in (_anilist, _mangadex)]
        for f in futs:
            try:
                res += f.result()
            except Exception:  # noqa: BLE001
                pass
    seen, out = set(), []
    for r in sorted(res, key=lambda r: (r["rank"], r["source"] != "AniList", r["kind"] != "banner")):
        if r["url"] not in seen:
            seen.add(r["url"])
            out.append(r)
    for r in out:
        r["id"] = "web_" + hashlib.sha1(r["url"].encode()).hexdigest()[:12]
    return out[:40]


def download(url: str, folder: Path) -> str:
    """Baixa a arte (só de AniList/MangaDex) e guarda como JPG. Devolve o id."""
    host = urllib.parse.urlparse(url).hostname or ""
    if not (host.endswith("anilist.co") or host.endswith("mangadex.org")):
        raise RuntimeError("Endereço de imagem não permitido.")
    wid = "web_" + hashlib.sha1(url.encode()).hexdigest()[:12]
    folder.mkdir(parents=True, exist_ok=True)
    f = folder / f"{wid}.jpg"
    if not f.exists():
        im = Image.open(io.BytesIO(_get(url, timeout=60))).convert("RGB")
        if max(im.size) > 2400:
            im.thumbnail((2400, 2400), Image.LANCZOS)
        im.save(f, quality=93)
        th = im.copy()
        th.thumbnail((300, 300))
        th.save(folder / f"{wid}_t.jpg", quality=85)
    return wid
