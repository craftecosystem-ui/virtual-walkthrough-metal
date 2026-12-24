"""Two sheets of the painted skins under one plain lamp, to look at before anything is rendered: python brass_see.py <folder>"""
import sys
from pathlib import Path

from PIL import Image

from paint import see

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
a = Image.new("RGB", (4 * 420 + 1110, 1110))
for i in range(4):
    a.paste(see("brass", f"petal{i}", 420), (i * 420, 0))
a.paste(see("brass", "cap", 1110), (1680, 0))
a.save(out / "all.jpg", quality=88)
b = Image.new("RGB", (2100, 1400))
for i, (k, w) in enumerate((("petal1", (0, .55, 1, .85)), ("petal2", (0, .8, 1, 1)), ("petal0", (0, .8, .5, 1)))):
    b.paste(see("brass", k, 700, w).crop((0, 0, 700, 700)), (i * 700, 0))
for i, k in enumerate(("floor", "standb", "fence")):
    b.paste(see("brass", k, 700).crop((0, 0, 700, 700)), (i * 700, 700))
b.save(out / "near.jpg", quality=88)
