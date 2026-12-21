"""Gera updates/manifest.json com o sha256 de cada arquivo de app/ e backend/."""
import hashlib, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP = {"icon.ico"}
MIN_SHELL = "2.0.0"


def main():
    version, notes = sys.argv[1], sys.argv[2:]
    files = []
    for top in ("backend", "app"):
        for p in sorted((ROOT / top).rglob("*")):
            if p.is_file() and p.name not in SKIP and "__pycache__" not in p.parts:
                rel = p.relative_to(ROOT).as_posix()
                files.append({"path": rel, "url": "../" + rel,
                              "sha256": hashlib.sha256(p.read_bytes()).hexdigest()})
    manifest = {"version": version, "notes": notes, "min_shell": MIN_SHELL,
                "installer": {"url": "https://github.com/wesleyX0/recap-studio/releases/latest"},
                "files": files, "remove": []}
    out = ROOT / "updates" / "manifest.json"
    out.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{out}: {len(files)} arquivos, versão {version}")


if __name__ == "__main__":
    main()
