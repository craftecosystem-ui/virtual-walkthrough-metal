import math
from pathlib import Path

import numpy as np

from skins import BELT, CENTRE, F, ROW, ROWS, TURN

K, MID, BASE = 34, 470, 640
X, Y = lambda r: MID + r * K, lambda y: BASE - y * K
top = F.lip + F.high
o = []
line = lambda p, **k: o.append(f'<polyline points="{" ".join(f"{a:.1f},{b:.1f}" for a, b in p)}" ' + " ".join(f'{n.replace("_", "-")}="{v}"' for n, v in k.items()) + "/>")
say = lambda x, y, t, size=13, **k: o.append(f'<text x="{x:.0f}" y="{y:.0f}" font-size="{size}" ' + " ".join(f'{n.replace("_", "-")}="{v}"' for n, v in k.items()) + f">{t}</text>")
colour = lambda s: next(c for k, c in ((.03, "#6f9a86"), (.16, "#cf8a72"), (.38, "#dda48c"), (.58, "#9a5b3d"), (.74, "#7a4433"), (.96, "#6b3f58"), (9, "#f0c4a8")) if s / CENTRE < k)
ss = np.arange(0, float(F.S[-1]), ROW)
for a, b in zip(ss, ss[1:]):
    y0, y1 = float(F.y_of_s(a)), float(F.y_of_s(b))
    r0, r1 = float(F.r(y0)), float(F.r(y1))
    o.append(f'<polygon points="{X(-r0):.1f},{Y(y0):.1f} {X(r0):.1f},{Y(y0):.1f} {X(r1):.1f},{Y(y1):.1f} {X(-r1):.1f},{Y(y1):.1f}" fill="{colour(a)}" stroke="#3a2018" stroke-width=".35"/>')
for k in range(4):
    runs = [[]]
    for s in ss:
        a = math.tau / 4 * k + s / ROW * TURN
        r = float(F.r(F.y_of_s(s)))
        if math.cos(a) > 0:
            runs[-1].append((X(r * math.sin(a)), Y(float(F.y_of_s(s)))))
        elif runs[-1]:
            runs.append([])
    for p in runs:
        if len(p) > 1:
            line(p, fill="none", stroke="#fff0e0", stroke_width=2.4, stroke_dasharray="4 3")
p = [(float(F.r(F.y_of_s(s))), float(F.y_of_s(s))) for s in np.linspace(*BELT, 7)]
o.append(f'<polygon points="{" ".join(f"{X(-a):.1f},{Y(b):.1f}" for a, b in p)} {" ".join(f"{X(a):.1f},{Y(b):.1f}" for a, b in p[::-1])}" fill="#f3cdb2"/>')
for s in ROWS:
    y = float(F.y_of_s(s))
    line([(X(-float(F.r(y))), Y(y)), (X(float(F.r(y))), Y(y))], stroke="#3a2018", stroke_width=1.6, stroke_dasharray="2 4")
line([(X(-F.floor_r), Y(0)), (X(F.floor_r), Y(0))], stroke="#20140f", stroke_width=6)
for y, r, t in ((5.05, .72, "sheet"), (5.85, .64, "dish"), (6.8, .57, "bowl"), (8.05, .55, "pot")):
    o.append(f'<ellipse cx="{MID}" cy="{Y(y):.0f}" rx="{r * K:.0f}" ry="6" fill="#2a150e" stroke="#ffd9b8"/>')
    say(X(.9), Y(y) + 4, t, 12, fill="#fff4e8")
for i in range(-5, 6):
    o.append(f'<circle cx="{X(10.72 * math.sin(i * .28)):.0f}" cy="{Y(.12):.0f}" r="4" fill="#ffb45e"/>')
line([(X(-3), Y(0)), (X(-3), Y(1.62))], stroke="#fff", stroke_width=3)
say(X(-3) - 40, Y(1.62) - 5, "eye 1.62 m", 11, fill="#222")
for s, t in ((.2, "polished lip, verdigris only in its two grooves"), (2.12, "burnished belt between rows of dents"), (6, "fine blows over 15 cm courses; salmon"), (10.5, "brown, from the fire"), (15.5, "violet, seen from the middle"), (19.4, "the first blow: four lines meet")):
    y = float(F.y_of_s(s))
    x = X(float(F.r(y)))
    line([(x, Y(y)), (930, Y(y))], stroke="#555", stroke_width=.7)
    say(936, Y(y) + 4, t, 13, fill="#222")
say(24, 34, "The Copper Bell, wall from inside, drawn to scale", 20, fill="#222")
say(24, 56, f"lip {F.lip} m, top {top:.1f} m, {len(ss)} courses of blows, each {ROW * 100:.0f} cm high", 13, fill="#444")
Path(__file__).with_name("elevation.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1180 680" font-family="Georgia, serif"><rect width="1180" height="680" fill="#f4eee4"/>{"".join(o)}</svg>', encoding="utf-8", newline="\n")
