import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

B = Path(__file__).resolve().parents[1]
W = [q for q in json.loads((B / "works.json").read_text(encoding="utf-8"))["works"] if q["room"] in sys.argv[2:]]
L = B.parents[1] / "web/look"
n = 480
im = Image.new("RGB", (n * 5, (n + 26) * ((len(W) + 4) // 5)), "#222")
d = ImageDraw.Draw(im)
for i, q in enumerate(W):
    f = L / f"{q['id']}.jpg"
    if not f.exists():
        f = L.parent / "check" / f"{q['id']}.jpg"
    x, y = i % 5 * n, i // 5 * (n + 26)
    if f.exists():
        a = Image.open(f).convert("RGB")
        a.thumbnail((n, n))
        im.paste(a, (x, y))
    d.text((x + 4, y + n + 4), f"{q['room']}-{q['spot']} {q['title'][:46]} {q['height']}", fill="#fff")
im.save(sys.argv[1], quality=88)
