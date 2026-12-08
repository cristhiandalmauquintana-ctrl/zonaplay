#!/usr/bin/env python3
"""Genera games/games.json a partir de los .swf que haya en games/swf/.

- Una subcarpeta de games/swf/ se usa como categoría: games/swf/Accion/mi-juego.swf -> categoría "Accion".
- Si existe games/thumbs/<nombre>.png|jpg|jpeg|webp se usa como miniatura.
- Lo que ya estaba en games.json (título, categoría, miniatura editados a mano) se conserva.

Uso:  python3 tools/scan_games.py
"""
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SWF_DIR = ROOT / "games" / "swf"
THUMB_DIR = ROOT / "games" / "thumbs"
OUT = ROOT / "games" / "games.json"
THUMB_EXT = (".png", ".jpg", ".jpeg", ".webp")


def slug(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "juego"


def nice_title(stem: str) -> str:
    return re.sub(r"[_\-]+", " ", stem).strip().title()


def find_thumb(stem: str) -> str:
    for ext in THUMB_EXT:
        p = THUMB_DIR / (stem + ext)
        if p.exists():
            return p.relative_to(ROOT).as_posix()
    return ""


def main() -> None:
    existing = {}
    if OUT.exists() and OUT.read_text(encoding="utf-8").strip():
        for g in json.loads(OUT.read_text(encoding="utf-8")):
            existing[g.get("swf")] = g

    games, used_ids = [], set()
    for swf in sorted(SWF_DIR.rglob("*.swf")):
        rel = swf.relative_to(ROOT).as_posix()
        old = existing.get(rel, {})
        parent = swf.parent.relative_to(SWF_DIR).as_posix()
        category = old.get("category") or (parent if parent != "." else "Flash")
        gid = old.get("id") or slug(swf.stem)
        base, n = gid, 2
        while gid in used_ids:
            gid, n = f"{base}-{n}", n + 1
        used_ids.add(gid)
        games.append({
            "id": gid,
            "title": old.get("title") or nice_title(swf.stem),
            "category": category,
            "swf": rel,
            "thumb": old.get("thumb") or find_thumb(swf.stem),
        })

    games.sort(key=lambda g: g["title"].lower())
    OUT.write_text(json.dumps(games, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(games)} juego(s) registrados en {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
