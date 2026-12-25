"""Keeps a drawn picture beside its room as a small JPG: python keep.py market west.png [name]"""
import sys
from pathlib import Path

from PIL import Image

room, src = sys.argv[1], Path(sys.argv[2])
d = Path(__file__).resolve().parents[1] / "rooms" / room / "pictures"
d.mkdir(exist_ok=True)
f = d / f"{sys.argv[3] if len(sys.argv) > 3 else src.stem}.jpg"
Image.open(src).convert("RGB").save(f, quality=90, optimize=True)
print(f, f.stat().st_size // 1024, "KB")
