"""The walls unrolled as one sheet: four lobes with their drawings, the slits, the heights. python sheet.py <folder with A.jpg and B.jpg> <out>"""
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

os.environ.setdefault("SILVER_FINE", "900")
import build as B

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
W, Hh, F = B.WIDE, B.HIGH, B.F
for w in "AB":
    Image.open(src / f"{w}.jpg").convert("L").resize((1200, int(1200 * Hh / W)), Image.LANCZOS).save(out / f"drawing-{w}.jpg", quality=80)
x0, k = 2.2, 40
X, Y = lambda u: round((x0 + u) * k, 1), lambda v: round((Hh + 1.0 - v) * k, 1)
s = [f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 {(4 * W + 3) * k:.0f} {(Hh + 3) * k:.0f}" font-family="sans-serif" font-size="15">', '<rect width="100%" height="100%" fill="#f4f4f2"/>']
order = [2, 3, 0, 1]
for n, i in enumerate(order):
    w, side = B.LOBES[i]
    a = f'x="0" y="0" width="{W * k:.1f}" height="{Hh * k:.1f}" href="drawing-{w}.jpg"'
    t = f'translate({X(n * W)} {Y(Hh)})' if side > 0 else f'translate({X(n * W + W)} {Y(Hh)}) scale(-1 1)'
    s.append(f'<image {a} transform="{t}"' + ('' if side > 0 else ' style="filter:invert(1) brightness(1.15)"') + '/>')
    s.append(f'<text x="{X(n * W + W / 2)}" y="{Y(-.45)}" text-anchor="middle">{"front" if side > 0 else "back, mirrored, hollow"} of {w}, bearing {45 + 90 * i}</text>')
y = np.linspace(B.SLIT["lo"], B.SLIT["hi"], 90)
v, r = F.q(y) * F.ref, B.half(y) * F.ref / F.r(y)
for n in range(5):
    p = [(X(n * W + d), Y(q)) for d, q in zip(r, v)] + [(X(n * W - d), Y(q)) for d, q in zip(r[::-1], v[::-1])]
    s.append('<path d="M' + 'L'.join(f'{a},{b}' for a, b in p) + 'Z" fill="#9fc3e6" stroke="#223" stroke-width="2"/>')
    s.append(f'<text x="{X(n * W)}" y="{Y(-.95)}" text-anchor="middle">slit at {(180 + 90 * n) % 360}</text>')
for h in range(3, 14, 2):
    q = float(F.q(h) * F.ref)
    s.append(f'<path d="M{X(-1.2)} {Y(q)}H{X(-.5)}" stroke="#223"/><text x="{X(-2.1)}" y="{Y(q) + 5}">{h} m</text>')
s.append('</svg>')
(out / "elevation.svg").write_text("\n".join(s), encoding="utf-8")
