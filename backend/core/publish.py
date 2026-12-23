"""Postagem no YouTube (YouTube Data API v3) e no TikTok (Content Posting API).

Os dois usam login OAuth no navegador. O app abre a página de login e o site volta para
http://127.0.0.1:<porta>/api/channels/callback com o código, que trocamos pelo token.
"""
import json
import os
import secrets
import time
import urllib.parse
import urllib.request
import urllib.error
from pathlib import Path

# endereços (dá pra trocar nos testes)
URLS = {
    "g_auth": "https://accounts.google.com/o/oauth2/v2/auth",
    "g_token": "https://oauth2.googleapis.com/token",
    "yt_api": "https://www.googleapis.com/youtube/v3",
    "yt_upload": "https://www.googleapis.com/upload/youtube/v3/videos",
    "tt_auth": "https://www.tiktok.com/v2/auth/authorize/",
    "tt_api": "https://open.tiktokapis.com/v2",
}
if os.environ.get("RECAP_PUBLISH_URLS"):          # só pra testes
    URLS.update(json.loads(os.environ["RECAP_PUBLISH_URLS"]))
YT_SCOPES = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly"
TT_SCOPES = "user.info.basic,video.publish"
CHUNK = 8 * 1024 * 1024


class PublishError(RuntimeError):
    pass


def _req(url: str, data=None, headers: dict | None = None, method: str | None = None, timeout: int = 60, raw: bool = False):
    if isinstance(data, dict):
        data = json.dumps(data).encode()
        headers = {"Content-Type": "application/json; charset=UTF-8", **(headers or {})}
    req = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            body = r.read()
            if raw:
                return r, body
            return json.loads(body) if body else {}
    except urllib.error.HTTPError as e:
        msg = e.read().decode(errors="replace")[:600]
        raise PublishError(f"{e.code}: {msg}") from None


def _form(url: str, fields: dict) -> dict:
    return _req(url, urllib.parse.urlencode(fields).encode(), {"Content-Type": "application/x-www-form-urlencoded"}, "POST")


# ------------------------------------------------------------------ login

def auth_url(platform: str, client_id: str, redirect: str, state: str) -> str:
    if platform == "youtube":
        q = {"client_id": client_id, "redirect_uri": redirect, "response_type": "code", "scope": YT_SCOPES,
             "access_type": "offline", "prompt": "consent select_account", "state": state, "include_granted_scopes": "true"}
        return URLS["g_auth"] + "?" + urllib.parse.urlencode(q)
    q = {"client_key": client_id, "redirect_uri": redirect, "response_type": "code", "scope": TT_SCOPES, "state": state,
         "code_challenge": pkce_challenge(state), "code_challenge_method": "S256"}
    return URLS["tt_auth"] + "?" + urllib.parse.urlencode(q)


_verifiers: dict[str, str] = {}


def pkce_challenge(state: str) -> str:
    """O TikTok exige PKCE em app de computador, com o desafio em hexadecimal (não base64)."""
    import hashlib  # noqa: PLC0415
    v = secrets.token_urlsafe(48)[:64]
    _verifiers[state] = v
    return hashlib.sha256(v.encode()).hexdigest()


def exchange(platform: str, creds: dict, code: str, redirect: str, state: str = "") -> dict:
    """Troca o código do login por tokens e descobre o nome do canal."""
    now = time.time()
    srv = creds.get("server")
    if platform == "youtube":
        if srv:
            t = _req(srv.rstrip("/") + "/google/token", {"code": code}, method="POST")
        else:
            t = _form(URLS["g_token"], {"code": code, "client_id": creds["client_id"], "client_secret": creds["client_secret"],
                                        "redirect_uri": redirect, "grant_type": "authorization_code"})
        ch = {"platform": "youtube", "access": t["access_token"], "refresh": t.get("refresh_token", ""),
              "expires": now + int(t.get("expires_in", 3600)) - 60}
        info = _req(URLS["yt_api"] + "/channels?part=snippet&mine=true", headers={"Authorization": f"Bearer {ch['access']}"})
        items = info.get("items") or []
        if not items:
            raise PublishError("Essa conta do Google não tem canal no YouTube.")
        ch.update(id=items[0]["id"], name=items[0]["snippet"]["title"],
                  avatar=((items[0]["snippet"].get("thumbnails") or {}).get("default") or {}).get("url", ""))
        return ch
    verifier = _verifiers.pop(state, "")
    if srv:
        t = _req(srv.rstrip("/") + "/tiktok/token", {"code": code, "code_verifier": verifier}, method="POST")
    else:
        t = _form(URLS["tt_api"] + "/oauth/token/", {"client_key": creds["client_id"], "client_secret": creds["client_secret"],
                                                      "code": code, "grant_type": "authorization_code", "redirect_uri": redirect,
                                                      "code_verifier": verifier})
    if t.get("error"):
        raise PublishError(f"TikTok: {t.get('error_description') or t['error']}")
    ch = {"platform": "tiktok", "access": t["access_token"], "refresh": t.get("refresh_token", ""),
          "expires": now + int(t.get("expires_in", 86400)) - 60, "id": t.get("open_id", "")}
    try:
        u = _req(URLS["tt_api"] + "/user/info/?fields=open_id,display_name,avatar_url",
                 headers={"Authorization": f"Bearer {ch['access']}"})
        user = (u.get("data") or {}).get("user") or {}
        ch.update(name=user.get("display_name") or "TikTok", avatar=user.get("avatar_url", ""))
    except PublishError:
        ch["name"] = "TikTok"
    return ch


def refresh(ch: dict, creds: dict) -> dict:
    if time.time() < ch.get("expires", 0):
        return ch
    if not ch.get("refresh"):
        raise PublishError(f"O login do canal {ch.get('name')} venceu. Conecte o canal de novo.")
    srv = (creds.get("server") or "").rstrip("/")
    if ch["platform"] == "youtube":
        t = (_req(srv + "/google/refresh", {"refresh_token": ch["refresh"]}, method="POST") if srv else
             _form(URLS["g_token"], {"client_id": creds["client_id"], "client_secret": creds["client_secret"],
                                     "refresh_token": ch["refresh"], "grant_type": "refresh_token"}))
    else:
        t = (_req(srv + "/tiktok/refresh", {"refresh_token": ch["refresh"]}, method="POST") if srv else
             _form(URLS["tt_api"] + "/oauth/token/", {"client_key": creds["client_id"], "client_secret": creds["client_secret"],
                                                       "refresh_token": ch["refresh"], "grant_type": "refresh_token"}))
        if t.get("error"):
            raise PublishError(f"O login do TikTok venceu ({t.get('error_description') or t['error']}). Conecte de novo.")
    ch["access"] = t["access_token"]
    ch["refresh"] = t.get("refresh_token") or ch["refresh"]
    ch["expires"] = time.time() + int(t.get("expires_in", 3600)) - 60
    return ch


def new_state() -> str:
    return secrets.token_urlsafe(16)


# ------------------------------------------------------------------ YouTube

def youtube_upload(ch: dict, video: Path, title: str, description: str, tags: list[str], publish_at: float | None,
                   short: bool = False, progress=None, cancel=None, made_for_kids: bool = False) -> dict:
    """Sobe o vídeo. Com publish_at no futuro, ele fica privado e o YouTube publica sozinho na hora."""
    if short and "#shorts" not in (title + description).lower():
        description = (description.rstrip() + "\n\n#Shorts").strip()
    status = {"selfDeclaredMadeForKids": made_for_kids, "embeddable": True}
    if publish_at and publish_at > time.time() + 60:
        status.update(privacyStatus="private",
                      publishAt=time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime(publish_at)))
    else:
        status["privacyStatus"] = "public"
    meta = {"snippet": {"title": title[:100], "description": description[:5000], "tags": tags[:30], "categoryId": "1"},
            "status": status}
    size = video.stat().st_size
    r, _ = _req(URLS["yt_upload"] + "?uploadType=resumable&part=snippet,status", json.dumps(meta).encode(),
                {"Authorization": f"Bearer {ch['access']}", "Content-Type": "application/json; charset=UTF-8",
                 "X-Upload-Content-Length": str(size), "X-Upload-Content-Type": "video/*"}, "POST", raw=True)
    up = r.headers.get("Location")
    if not up:
        raise PublishError("O YouTube não aceitou começar o envio.")
    sent = 0
    with open(video, "rb") as f:
        while sent < size:
            if cancel and cancel():
                raise PublishError("Envio cancelado.")
            chunk = f.read(CHUNK)
            end = sent + len(chunk) - 1
            req = urllib.request.Request(up, data=chunk, method="PUT",
                                         headers={"Content-Length": str(len(chunk)), "Content-Range": f"bytes {sent}-{end}/{size}"})
            try:
                with urllib.request.urlopen(req, timeout=300) as resp:
                    body = resp.read()
                    sent = size
                    res = json.loads(body)
            except urllib.error.HTTPError as e:
                if e.code == 308:                      # pedaço recebido, continua
                    rng = e.headers.get("Range", "")
                    sent = int(rng.split("-")[-1]) + 1 if rng else end + 1
                    f.seek(sent)
                else:
                    raise PublishError(f"{e.code}: {e.read().decode(errors='replace')[:600]}") from None
            if progress:
                progress(sent / size)
    return {"id": res.get("id"), "url": f"https://youtu.be/{res.get('id')}",
            "status": res.get("status", {}).get("privacyStatus"), "upload_status": res.get("status", {}).get("uploadStatus")}


def youtube_thumbnail(ch: dict, video_id: str, image: Path) -> None:
    ext = image.suffix.lower()
    mime = "image/png" if ext == ".png" else "image/jpeg"
    _req(f"{URLS['yt_upload'].replace('/videos', '/thumbnails/set')}?videoId={video_id}", image.read_bytes(),
         {"Authorization": f"Bearer {ch['access']}", "Content-Type": mime}, "POST")


# ------------------------------------------------------------------ TikTok

PRIVATE_ONLY_CODES = ("unaudited_client_can_only_post_to_private_accounts",)


def tiktok_creator(ch: dict) -> dict:
    """Dados atuais da conta (o TikTok pede que a tela de postagem sempre use os de agora)."""
    try:
        info = _req(URLS["tt_api"] + "/post/publish/creator_info/query/", {}, {"Authorization": f"Bearer {ch['access']}"}, "POST")
    except PublishError as e:
        return {"can_post": False, "error": str(e), "nickname": ch.get("name", ""), "avatar": ch.get("avatar", ""),
                "username": "", "privacy": [], "comment_disabled": True, "duet_disabled": True, "stitch_disabled": True, "max_duration": 0}
    err = info.get("error") or {}
    d = info.get("data") or {}
    ok = err.get("code") in (None, "", "ok")
    return {"can_post": ok, "error": "" if ok else (err.get("message") or err.get("code") or "erro"),
            "nickname": d.get("creator_nickname") or ch.get("name", ""), "username": d.get("creator_username", ""),
            "avatar": d.get("creator_avatar_url") or ch.get("avatar", ""), "privacy": d.get("privacy_level_options") or [],
            "comment_disabled": bool(d.get("comment_disabled")), "duet_disabled": bool(d.get("duet_disabled")),
            "stitch_disabled": bool(d.get("stitch_disabled")), "max_duration": int(d.get("max_video_post_duration_sec") or 0)}


def tiktok_upload(ch: dict, video: Path, title: str, opts: dict | None = None, progress=None, cancel=None) -> dict:
    """opts = escolhas da pessoa: privacy, comment, duet, stitch, brand_organic, brand_content."""
    opts = opts or {}
    h = {"Authorization": f"Bearer {ch['access']}"}
    cr = tiktok_creator(ch)
    if not cr["can_post"]:
        raise PublishError(f"O TikTok não deixou postar agora: {cr['error']}. Tente de novo mais tarde.")
    privacy = opts.get("privacy") or ("SELF_ONLY" if "SELF_ONLY" in cr["privacy"] else "")
    if not privacy or (cr["privacy"] and privacy not in cr["privacy"]):
        raise PublishError("A opção de quem pode ver o vídeo não está mais disponível nessa conta. Apague e agende de novo.")
    if opts.get("brand_content") and privacy == "SELF_ONLY":
        raise PublishError("Conteúdo de marca não pode ser postado como \"Só eu\".")
    size = video.stat().st_size
    chunk = min(size, 10 * 1024 * 1024) if size > 5 * 1024 * 1024 else size
    count = max(1, size // chunk)
    init = _req(URLS["tt_api"] + "/post/publish/video/init/", {
        "post_info": {"title": title[:2200], "privacy_level": privacy,
                      "disable_comment": cr["comment_disabled"] or not opts.get("comment"),
                      "disable_duet": cr["duet_disabled"] or not opts.get("duet"),
                      "disable_stitch": cr["stitch_disabled"] or not opts.get("stitch"),
                      "brand_organic_toggle": bool(opts.get("brand_organic")),
                      "brand_content_toggle": bool(opts.get("brand_content"))},
        "source_info": {"source": "FILE_UPLOAD", "video_size": size, "chunk_size": chunk, "total_chunk_count": count},
    }, h, "POST")
    err = (init.get("error") or {})
    if err.get("code") in PRIVATE_ONLY_CODES:
        raise PublishError("Enquanto o TikTok não aprovar o app, só dá pra postar como \"Só eu\". Apague e agende de novo escolhendo \"Só eu\".")
    if err.get("code") not in (None, "", "ok"):
        raise PublishError(f"TikTok: {err.get('message') or err.get('code')}")
    d = init.get("data") or {}
    up, pid = d.get("upload_url"), d.get("publish_id")
    if not up:
        raise PublishError("O TikTok não aceitou começar o envio.")
    with open(video, "rb") as f:
        for i in range(count):
            if cancel and cancel():
                raise PublishError("Envio cancelado.")
            start = i * chunk
            part = f.read(chunk if i < count - 1 else size - start)
            end = start + len(part) - 1
            req = urllib.request.Request(up, data=part, method="PUT",
                                         headers={"Content-Type": "video/mp4", "Content-Length": str(len(part)),
                                                  "Content-Range": f"bytes {start}-{end}/{size}"})
            try:
                urllib.request.urlopen(req, timeout=300).read()
            except urllib.error.HTTPError as e:
                if e.code not in (200, 201, 206):
                    raise PublishError(f"TikTok {e.code}: {e.read().decode(errors='replace')[:400]}") from None
            if progress:
                progress((i + 1) / count)
    return {"id": pid, "privacy": privacy, "private_only": privacy == "SELF_ONLY"}


def tiktok_check(ch: dict, publish_id: str) -> tuple[str, str]:
    r = _req(URLS["tt_api"] + "/post/publish/status/fetch/", {"publish_id": publish_id},
             {"Authorization": f"Bearer {ch['access']}"}, "POST")
    d = r.get("data") or {}
    return d.get("status") or "PROCESSING_UPLOAD", d.get("fail_reason") or ""


def tiktok_status(ch: dict, publish_id: str) -> str:
    r = _req(URLS["tt_api"] + "/post/publish/status/fetch/", {"publish_id": publish_id},
             {"Authorization": f"Bearer {ch['access']}"}, "POST")
    return ((r.get("data") or {}).get("status")) or "PROCESSING"
