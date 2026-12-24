import json
import sys

from PIL import Image

from coat import HERE, WEB, show

names = sys.argv[2:]
rows = []
for n in names:
    d = WEB / "skins" / n
    show(d, {n: json.loads((d / "skin.json").read_text())}, HERE / "renders/t.png", 1000)
    rows.append(Image.open(HERE / "renders/t.png").convert("RGB"))
wide = 2000
x = y = high = 0
at = []
for r in rows:
    k = min(1, 990 / r.size[0], 900 / r.size[1])
    r = r.resize((int(r.size[0] * k), int(r.size[1] * k)))
    if x + r.size[0] > wide:
        x, y, high = 0, y + high + 8, 0
    at.append((r, x, y))
    x += r.size[0] + 8
    high = max(high, r.size[1])
o = Image.new("RGB", (wide, y + high), (20, 20, 20))
for r, x, y in at:
    o.paste(r, (x, y))
o.save(sys.argv[1])
