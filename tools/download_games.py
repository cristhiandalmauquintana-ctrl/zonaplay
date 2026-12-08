#!/usr/bin/env python3
"""Descarga los .swf listados en tools/urls.txt a games/swf/ y actualiza games.json.

Formato de tools/urls.txt (una por línea; # para comentarios):
    https://ejemplo.com/juego.swf
    https://ejemplo.com/otro.swf   Accion      <- segundo campo opcional: categoría (subcarpeta)

Usa SOLO enlaces de juegos que sean tuyos, de licencia libre o con permiso de su autor.

Uso:  python3 tools/download_games.py [archivo_de_urls]
"""
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SWF_DIR = ROOT / "games" / "swf"
MAGIC = (b"FWS", b"CWS", b"ZWS")  # cabeceras válidas de un SWF
MAX_BYTES = 150 * 1024 * 1024


def safe_name(url: str) -> str:
    name = Path(urllib.parse.unquote(urllib.parse.urlparse(url).path)).name
    name = "".join(c for c in name if c.isalnum() or c in " ._-()") or "juego.swf"
    return name if name.lower().endswith(".swf") else name + ".swf"


def download(url: str, dest: Path) -> bool:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 ZonaPlay-downloader"})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = r.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        print("  ✗ demasiado grande, omitido")
        return False
    if data[:3] not in MAGIC:
        print("  ✗ no parece un .swf válido (¿página HTML?), omitido")
        return False
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    print(f"  ✓ {dest.relative_to(ROOT)} ({len(data) // 1024} KB)")
    return True


def main() -> None:
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "tools" / "urls.txt"
    if not src.exists():
        sys.exit(f"No existe {src}. Crea el archivo con una URL de .swf por línea.")
    ok = 0
    for line in src.read_text(encoding="utf-8").splitlines():
        line = line.split("#", 1)[0].strip()
        if not line:
            continue
        parts = line.split()
        url = parts[0]
        category = " ".join(parts[1:]).strip()
        folder = SWF_DIR / "".join(c for c in category if c.isalnum() or c in " _-") if category else SWF_DIR
        dest = folder / safe_name(url)
        print(url)
        if dest.exists():
            print("  · ya existe, omitido")
            continue
        try:
            ok += download(url, dest)
        except Exception as e:  # red caída, 404, etc.
            print(f"  ✗ error: {e}")
    print(f"\n{ok} archivo(s) nuevo(s).")
    subprocess.run([sys.executable, str(ROOT / "tools" / "scan_games.py")], check=True)


if __name__ == "__main__":
    main()
