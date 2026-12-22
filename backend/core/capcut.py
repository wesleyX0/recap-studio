"""Cria um projeto (rascunho) do CapCut para PC, já montado: imagens com animação,
narração, legendas opcionais e música. O CapCut mostra o projeto na tela inicial.

O formato segue o rascunho vazio que o próprio CapCut 10 grava em
%LOCALAPPDATA%/CapCut/User Data/Projects/com.lveditor.draft/<nome>/ (assets/capcut_*.json).
Tempos em microssegundos. Posição em unidades de meia tela (y positivo = para cima).
Escala 1.0 = imagem encaixada inteira na tela.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import time
import uuid
from pathlib import Path

from PIL import Image

ASSETS = Path(__file__).parent / "assets"
SEC = 1_000_000


def default_drafts_dir() -> str:
    base = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
    return str(Path(base) / "CapCut" / "User Data" / "Projects" / "com.lveditor.draft")


def _id() -> str:
    return str(uuid.uuid4()).upper()


def _hex() -> str:
    return uuid.uuid4().hex


def _kf(offset: int, value: float) -> dict:
    return {"curveType": "Line", "graphID": "", "left_control": {"x": 0.0, "y": 0.0},
            "right_control": {"x": 0.0, "y": 0.0}, "id": _hex(), "time_offset": int(offset),
            "values": [float(value)]}


def _kf_list(prop: str, points: list[tuple[int, float]]) -> dict:
    return {"id": _hex(), "keyframe_list": [_kf(t, v) for t, v in points],
            "material_id": "", "property_type": prop}


# ------------------------------------------------------------------ animação

# velocidade máxima do movimento: fração da altura da tela por segundo (calmo, estilo recap)
PAN_SPEED = 0.05
ZOOM_AMOUNT = 0.07          # zoom total ao longo da cena (7%)


def motion(effect: str, pw: int, ph: int, W: int, H: int, dur: int, shake: bool = False) -> tuple[dict, list[dict]]:
    """Devolve (clip inicial, keyframes). Movimento lento e suave, do começo ao fim da cena."""
    secs = max(0.5, dur / SEC)
    fit = min(W / pw, H / ph)              # escala 1.0 do CapCut = imagem inteira na tela
    fw, fh = pw * fit, ph * fit
    cover = max(W / fw, H / fh)            # escala que preenche a tela toda
    landscape = W >= H
    r = ph / pw                            # altura / largura do quadro
    frame_r = H / W
    max_travel = PAN_SPEED * secs          # em telas (altura ou largura)

    # escala base: quadros "deitados" preenchem a tela; quadros altos ficam inteiros com fundo desfocado
    if r <= frame_r * 1.35:
        base = cover
    else:
        base = 1.0
    end = max(1, dur)
    kfs: list[dict] = []
    s0 = s1 = base
    x0 = x1 = y0 = y1 = 0.0

    tall = r > frame_r * 2.2 and effect != "none"
    if effect in ("pan_down", "pan_up", "reveal_tb") or tall:
        # aumenta só o bastante pra ter o que percorrer, sem passar da velocidade máxima
        want_h = min(H * (1 + max_travel), fh * max(base, (W * (0.55 if landscape else 1.0)) / fw))
        s0 = s1 = max(base, want_h / fh)
        span = max(0.0, (fh * s0 - H) / H)   # unidades de meia tela: deslocamento = sobra / altura
        y0, y1 = -span, span
        if effect == "pan_up":
            y0, y1 = y1, y0
        if span < 0.01:
            s1 = s0 * (1 + ZOOM_AMOUNT)
    elif effect in ("pan_lr", "pan_rl", "reveal_lr", "reveal_rl"):
        s0 = s1 = base * (1 + min(0.12, max_travel * 0.6))
        span = max(0.0, (fw * s0 - W) / W)
        span = min(span, max_travel)
        x0, x1 = span, -span
        if effect in ("pan_rl", "reveal_rl"):
            x0, x1 = x1, x0
    elif effect == "push_in":
        s0, s1 = base, base * (1 + ZOOM_AMOUNT)
    elif effect == "pull_back":
        s0, s1 = base * (1 + ZOOM_AMOUNT), base
    elif effect == "fast_pullback":
        s0, s1 = base * 1.18, base
        kfs.append(_kf_list("KFTypeScaleX", [(0, s0), (int(end * 0.5), s1 * 1.02), (end, s1)]))
        kfs.append(_kf_list("KFTypeScaleY", [(0, s0), (int(end * 0.5), s1 * 1.02), (end, s1)]))
        s1 = s0

    if s0 != s1:
        kfs.append(_kf_list("KFTypeScaleX", [(0, s0), (end, s1)]))
        kfs.append(_kf_list("KFTypeScaleY", [(0, s0), (end, s1)]))
    if x0 != x1:
        kfs.append(_kf_list("KFTypePositionX", [(0, x0), (end, x1)]))
    if y0 != y1:
        kfs.append(_kf_list("KFTypePositionY", [(0, y0), (end, y1)]))
    if shake:
        # tremor curto no começo da cena (impacto), depois segue o movimento normal
        kfs = [k for k in kfs if k["property_type"] not in ("KFTypePositionX", "KFTypePositionY", "KFTypeScaleX", "KFTypeScaleY")]
        lin = lambda a, b, tt: a + (b - a) * tt / end  # noqa: E731
        jit = [(0.0, 0.0), (0.035, -0.028), (0.07, 0.024), (0.11, -0.018), (0.15, 0.014), (0.2, -0.009), (0.26, 0.005), (0.34, 0.0)]
        jity = [(0.0, 0.0), (0.035, 0.022), (0.07, -0.026), (0.11, 0.017), (0.15, -0.012), (0.2, 0.008), (0.26, -0.004), (0.34, 0.0)]
        px = [(int(tt * SEC), lin(x0, x1, tt * SEC) + d) for tt, d in jit if tt * SEC < end] + [(end, x1)]
        py = [(int(tt * SEC), lin(y0, y1, tt * SEC) + d) for tt, d in jity if tt * SEC < end] + [(end, y1)]
        punch = s0 * 1.08
        ps = [(0, punch), (int(min(end * 0.5, 0.3 * SEC)), lin(s0, s1, 0.3 * SEC)), (end, s1)]
        kfs += [_kf_list("KFTypePositionX", px), _kf_list("KFTypePositionY", py),
                _kf_list("KFTypeScaleX", ps), _kf_list("KFTypeScaleY", ps)]
        s0 = punch
    clip = {"alpha": 1.0, "flip": {"horizontal": False, "vertical": False}, "rotation": 0.0,
            "scale": {"x": s0, "y": s0}, "transform": {"x": x0, "y": y0}}
    return clip, kfs


# ------------------------------------------------------------------ peças do json

def _speed() -> dict:
    return {"curve_speed": None, "id": _hex(), "mode": 0, "speed": 1.0, "type": "speed"}


def _segment(material_id: str, start: int, dur: int, refs: list[str], render_index: int,
             clip: dict | None, keyframes: list[dict], src_dur: int | None = None, volume: float = 1.0) -> dict:
    seg = {
        "enable_adjust": True, "enable_color_correct_adjust": False, "enable_color_curves": True,
        "enable_color_match_adjust": False, "enable_color_wheels": True, "enable_lut": True,
        "enable_smart_color_adjust": False, "last_nonzero_volume": 1.0, "reverse": False,
        "track_attribute": 0, "track_render_index": 0, "visible": True, "id": _hex(),
        "material_id": material_id, "target_timerange": {"start": int(start), "duration": int(dur)},
        "source_timerange": {"start": 0, "duration": int(src_dur if src_dur is not None else dur)},
        "common_keyframes": keyframes, "keyframe_refs": [], "speed": 1.0, "volume": volume,
        "extra_material_refs": refs, "render_index": render_index,
    }
    if clip is None:
        seg.update({"clip": None, "hdr_settings": None})
    else:
        seg.update({"clip": clip, "uniform_scale": {"on": True, "value": 1.0},
                    "hdr_settings": {"intensity": 1.0, "mode": 1, "nits": 1000}})
    return seg


def _track(kind: str, name: str, segments: list[dict], mute: bool = False) -> dict:
    return {"attribute": int(mute), "flag": 0, "id": _hex(), "is_default_name": not name,
            "name": name, "segments": segments, "type": kind}


def _photo(path: str, w: int, h: int) -> dict:
    mid = _hex()
    return {"audio_fade": None, "category_id": "", "category_name": "local", "check_flag": 63487,
            "crop": {"upper_left_x": 0.0, "upper_left_y": 0.0, "upper_right_x": 1.0, "upper_right_y": 0.0,
                     "lower_left_x": 0.0, "lower_left_y": 1.0, "lower_right_x": 1.0, "lower_right_y": 1.0},
            "crop_ratio": "free", "crop_scale": 1.0, "duration": 10800000000, "height": h, "id": mid,
            "local_material_id": "", "material_id": mid, "material_name": os.path.basename(path),
            "media_path": "", "path": path, "type": "photo", "width": w}


def _audio(path: str, dur: int, name: str) -> dict:
    mid = _hex()
    return {"app_id": 0, "category_id": "", "category_name": "local", "check_flag": 3,
            "copyright_limit_type": "none", "duration": int(dur), "effect_id": "", "formula_id": "",
            "id": mid, "local_material_id": mid, "music_id": mid, "name": name, "path": path,
            "source_platform": 0, "type": "extract_music", "wave_points": []}


def _text(content: str, size: float) -> dict:
    style = {"fill": {"alpha": 1.0, "content": {"render_type": "solid", "solid": {"alpha": 1.0, "color": [1.0, 1.0, 1.0]}}},
             "range": [0, len(content)], "size": size, "bold": True, "italic": False, "underline": False,
             "strokes": [{"content": {"solid": {"alpha": 1.0, "color": [0.0, 0.0, 0.0]}}, "width": 0.08}]}
    return {"id": _hex(), "content": json.dumps({"styles": [style], "text": content}, ensure_ascii=False),
            "typesetting": 0, "alignment": 1, "letter_spacing": 0.0, "line_spacing": 0.02, "line_feed": 1,
            "line_max_width": 0.82, "force_apply_line_max_width": False, "check_flag": 15,
            "type": "subtitle", "global_alpha": 1.0}


def safe_name(name: str) -> str:
    name = re.sub(r'[<>:"/\\|?*\x00-\x1f]', " ", name).strip().rstrip(".")
    return re.sub(r"\s+", " ", name)[:80] or "Recap"


# ------------------------------------------------------------------ exportar

def export_draft(*, drafts_dir: str, name: str, items: list[dict], W: int, H: int, fps: int = 30,
                 gap: float = 0.25, captions: bool = False, caption_pos: str = "bottom",
                 background: str = "blur", blur: float = 0.375, music: str | None = None,
                 music_vol: float = 0.12, sfx: list | None = None, progress=None) -> dict:
    """items: [{"image": caminho, "audio": caminho|None, "dur": s, "effect": str, "text": str}]
    Devolve {"folder", "name", "duration"}."""
    root = Path(drafts_dir)
    if not root.is_dir():
        raise RuntimeError("Não achei a pasta de projetos do CapCut. Abra o CapCut uma vez ou "
                           "escolha a pasta em Configurações.")
    base = safe_name(name)
    folder_name, k = base, 2
    while (root / folder_name).exists():
        folder_name, k = f"{base} ({k})", k + 1
    folder = root / folder_name
    media = folder / "Resources" / "recap"
    media.mkdir(parents=True)

    content = json.loads((ASSETS / "capcut_content.json").read_text(encoding="utf-8"))
    timeline_id = _id()
    content["id"] = timeline_id
    content["fps"] = float(fps)
    content["canvas_config"] = {"ratio": "original", "width": W, "height": H, "background": None}
    content["config"]["maintrack_adsorb"] = True
    mats = content["materials"]
    mats.setdefault("canvases", [])
    mats.setdefault("speeds", [])
    mats.setdefault("texts", [])
    mats.setdefault("material_animations", [])

    v_segs, a_segs, t_segs = [], [], []
    cuts = []
    t = 0
    total = len(items)
    for i, it in enumerate(items):
        dur = max(int(round(float(it["dur"]) * SEC)), SEC // 2)
        seg_dur = dur + int(gap * SEC)
        src = Path(it["image"])
        dst = media / f"{i + 1:04d}{src.suffix.lower()}"
        shutil.copy2(src, dst)
        with Image.open(dst) as im:
            pw, ph = im.size
        photo = _photo(str(dst), pw, ph)
        mats["videos"].append(photo)
        sp = _speed()
        mats["speeds"].append(sp)
        refs = [sp["id"]]
        if background == "blur":
            cv = {"id": _hex(), "type": "canvas_blur", "blur": float(blur), "color": "#00000000", "source_platform": 0}
            mats["canvases"].append(cv)
            refs.append(cv["id"])
        clip, kfs = motion(it.get("effect") or "none", pw, ph, W, H, seg_dur, shake=bool(it.get("shake")))
        v_segs.append(_segment(photo["id"], t, seg_dur, refs, 0, clip, kfs))

        if it.get("audio"):
            asrc = Path(it["audio"])
            adst = media / f"{i + 1:04d}{asrc.suffix.lower()}"
            shutil.copy2(asrc, adst)
            am = _audio(str(adst), dur, f"cena {i + 1}")
            mats["audios"].append(am)
            sp2 = _speed()
            mats["speeds"].append(sp2)
            a_segs.append(_segment(am["id"], t, dur, [sp2["id"]], 0, None, [], src_dur=dur))
        if captions and (it.get("text") or "").strip():
            tm = _text(it["text"].strip(), 7.0 if W > H else 9.0)
            mats["texts"].append(tm)
            y = {"bottom": -0.78, "middle": 0.0, "top": 0.78}.get(caption_pos, -0.78)
            tclip = {"alpha": 1.0, "flip": {"horizontal": False, "vertical": False}, "rotation": 0.0,
                     "scale": {"x": 1.0, "y": 1.0}, "transform": {"x": 0.0, "y": y}}
            t_segs.append(_segment(tm["id"], t, dur, [], 14000, tclip, []))
        t += seg_dur
        cuts.append(t)
        if progress:
            progress((i + 1) / total)

    tracks = [_track("video", "", v_segs)]
    if a_segs:
        tracks.append(_track("audio", "Narração", a_segs))
    if music and Path(music).is_file():
        mdst = media / ("musica" + Path(music).suffix.lower())
        shutil.copy2(music, mdst)
        mdur = _media_duration(mdst) or t
        m_segs, mt = [], 0
        while mt < t:                               # repete a música até o fim
            d = min(mdur, t - mt)
            mm = _audio(str(mdst), mdur, "música")
            mats["audios"].append(mm)
            sp3 = _speed()
            mats["speeds"].append(sp3)
            m_segs.append(_segment(mm["id"], mt, d, [sp3["id"]], 0, None, [], src_dur=d, volume=music_vol))
            mt += d
        tracks.append(_track("audio", "Música", m_segs))
    if sfx:
        # sfx: [(posição: "start" ou índice do corte, caminho, volume, ponto do pico 0..1)]
        f_segs, copied, busy_until = [], {}, -1
        for pos, path, vol, peak in sfx:
            src = Path(path)
            if not src.is_file():
                continue
            if src not in copied:
                dst = media / f"sfx_{src.stem}{src.suffix.lower()}"
                shutil.copy2(src, dst)
                copied[src] = (dst, _media_duration(dst) or SEC)
            dst, sdur = copied[src]
            at = 0 if pos == "start" else (cuts[pos] if pos < len(cuts) else None)
            if at is None:
                continue
            st0 = max(0, at - int(sdur * peak))
            if st0 < busy_until or st0 + sdur > t:
                continue
            fm = _audio(str(dst), sdur, "efeito")
            mats["audios"].append(fm)
            sp4 = _speed()
            mats["speeds"].append(sp4)
            f_segs.append(_segment(fm["id"], st0, sdur, [sp4["id"]], 0, None, [], src_dur=sdur, volume=vol))
            busy_until = st0 + sdur
        if f_segs:
            tracks.append(_track("audio", "Efeitos", f_segs))
    if t_segs:
        tracks.append(_track("text", "Legendas", t_segs))
    content["tracks"] = tracks
    content["duration"] = t
    now = int(time.time() * SEC)
    content["create_time"] = content["update_time"] = now // SEC

    _write_folder(root, folder, folder_name, content, timeline_id, t, items)
    return {"folder": str(folder), "name": folder_name, "duration": t / SEC}


def _media_duration(path: Path) -> int:
    try:
        from . import ff
        return int(ff.duration(path) * SEC)
    except Exception:  # noqa: BLE001
        return 0


def _write_folder(root: Path, folder: Path, name: str, content: dict, timeline_id: str,
                  duration: int, items: list[dict]) -> None:
    now_us = int(time.time() * SEC)
    draft_id = _id()
    txt = json.dumps(content, ensure_ascii=False)
    (folder / "draft_content.json").write_text(txt, encoding="utf-8")
    tl = folder / "Timelines" / timeline_id
    tl.mkdir(parents=True)
    (tl / "draft_content.json").write_text(txt, encoding="utf-8")
    project_id = _id()
    (folder / "Timelines" / "project.json").write_text(json.dumps({
        "config": {"color_space": -1, "hdr_vivid": False, "mixed_track_mode_on": False,
                   "render_index_track_mode_on": False, "use_float_render": False},
        "create_time": now_us, "id": project_id, "main_timeline_id": timeline_id,
        "timelines": [{"create_time": now_us, "id": timeline_id, "is_marked_delete": False,
                       "name": "Linha do tempo 01", "update_time": now_us}],
        "update_time": now_us, "version": 0}, ensure_ascii=False), encoding="utf-8")
    (folder / "timeline_layout.json").write_text(json.dumps({
        "dockItems": [{"dockIndex": 0, "ratio": 1, "timelineIds": [timeline_id],
                       "timelineNames": ["Linha do tempo 01"]}], "layoutOrientation": 1}), encoding="utf-8")
    (folder / "draft_settings").write_text(
        f"[General]\ndraft_create_time={now_us // SEC}\ndraft_last_edit_time={now_us // SEC}\n"
        "real_edit_seconds=0\nreal_edit_keys=0\n", encoding="utf-8")

    cover = folder / "draft_cover.jpg"
    if items:
        try:
            with Image.open(items[0]["image"]) as im:
                im = im.convert("RGB")
                im.thumbnail((640, 640))
                im.save(cover, "JPEG", quality=85)
        except Exception:  # noqa: BLE001
            pass

    fold = str(folder).replace("\\", "/")
    rootp = str(root).replace("/", "\\")
    meta = json.loads((ASSETS / "capcut_meta.json").read_text(encoding="utf-8"))
    meta.update({"draft_cover": "draft_cover.jpg", "draft_fold_path": fold, "draft_id": draft_id,
                 "draft_name": name, "draft_root_path": rootp, "tm_draft_create": now_us,
                 "tm_draft_modified": now_us, "tm_duration": duration,
                 "draft_timeline_materials_size_": 0})
    (folder / "draft_meta_info.json").write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")

    # registra na lista do CapCut (ele também procura pastas novas sozinho)
    rm = root / "root_meta_info.json"
    try:
        data = json.loads(rm.read_text(encoding="utf-8")) if rm.exists() else {
            "all_draft_store": [], "draft_ids": 0, "root_path": str(root).replace("\\", "/")}
        entry = {"cloud_draft_cover": False, "cloud_draft_sync": False,
                 "draft_cloud_last_action_download": False, "draft_cloud_purchase_info": "",
                 "draft_cloud_template_id": "", "draft_cloud_tutorial_info": "",
                 "draft_cloud_videocut_purchase_info": "", "draft_cover": fold + "\\draft_cover.jpg",
                 "draft_fold_path": fold, "draft_id": draft_id, "draft_is_ai_shorts": False,
                 "draft_is_cloud_temp_draft": False, "draft_is_infinite_canvas_draft": False,
                 "draft_is_invisible": False, "draft_is_pippit_draft": False,
                 "draft_is_web_article_video": False, "draft_json_file": fold + "\\draft_content.json",
                 "draft_name": name, "draft_new_version": "", "draft_root_path": rootp,
                 "draft_timeline_materials_size": 0, "draft_type": "",
                 "draft_web_article_video_enter_from": "", "pippit_avatar_url": "", "pippit_extra_info": "",
                 "pippit_id": "", "pippit_user_name": "", "streaming_edit_draft_ready": True,
                 "tm_draft_cloud_completed": "", "tm_draft_cloud_entry_id": -1, "tm_draft_cloud_modified": 0,
                 "tm_draft_cloud_parent_entry_id": -1, "tm_draft_cloud_space_id": -1,
                 "tm_draft_cloud_user_id": -1, "tm_draft_create": now_us, "tm_draft_modified": now_us,
                 "tm_draft_removed": 0, "tm_duration": duration}
        data.setdefault("all_draft_store", []).insert(0, entry)
        data["draft_ids"] = len(data["all_draft_store"])
        rm.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    except Exception:  # noqa: BLE001
        pass


def capcut_running() -> bool:
    if os.name != "nt":
        return False
    import subprocess
    try:
        out = subprocess.run(["tasklist", "/FI", "IMAGENAME eq CapCut.exe", "/NH"], capture_output=True,
                             text=True, timeout=10, creationflags=0x08000000).stdout
        return "capcut.exe" in out.lower()
    except Exception:  # noqa: BLE001
        return False

