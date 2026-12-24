import math
from pathlib import Path

import numpy as np

from base import BAY, C, F, FRINGE, HIGH, N, REF, TIP, TOP, V0, drop, length

S = 62
W, HH = 1500, 1230
out = []
X0, Y0 = 60, HH - 60
sx = lambda r: X0 + r * S
sy = lambda y: Y0 - y * S


def path(P, stroke, w=1, fill="none", close=False, more=""):
    out.append(f'<path d="M' + "L".join(f"{x:.1f} {y:.1f}" for x, y in P) + ("Z" if close else "") + f'" fill="{fill}" stroke="{stroke}" stroke-width="{w}" {more}/>')


def text(x, y, s, size=15, fill="#e8d6b0", anchor="start"):
    out.append(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{fill}" text-anchor="{anchor}">{s}</text>')


def dot(x, y, r, fill="#d9a83f"):
    out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.2f}" fill="{fill}"/>')


ys = np.r_[np.linspace(F.lip, 16.9, 90)]
rad = np.array([float(F.r(y)) for y in ys])
MID = sx(11.9)
path([(MID - r * S, sy(y)) for r, y in zip(rad, ys)] + [(MID + r * S, sy(y)) for r, y in zip(rad[::-1], ys[::-1])], "#b98a35", 2, "#171110", True)


def on(k, u, y):
    a = (k * 2 * math.pi / N) + u / REF
    return MID + math.sin(a) * float(F.r(y)) * S, sy(y)


y_of = lambda v: float(F.y_of_q((v + V0) / REF))
for k in range(-6, 7):
    if abs(k) < 6:
        path([on(k + .5, 0, y) for y in np.linspace(F.lip, HIGH, 50)], "#c99a3f", 2.2)
    if abs(k) > 5:
        continue
    t = np.linspace(0, 2 * math.pi, 50)
    w, v = drop(np.minimum(t, 2 * math.pi - t))
    P = [on(k, (-1 if q > math.pi else 1) * a, y_of(b)) for q, a, b in zip(t, w, v)]
    if k % 2 == 0:
        path(P, "#d9a83f", 2.4, "#5d0d10", True)
        x, y = on(k, 0, 6.95)
        f = max(.25, math.cos(k * 2 * math.pi / N))
        path([(x, y - 26), (x + 17 * f, y + 22), (x - 17 * f, y + 22)], "#f0c45c", 1.5, "#d9a83f", True)
        path([(x, y - 26), on(k, 0, y_of(TIP) - .1)], "#d9a83f", 1)
    else:
        path(P, "#d9a83f", 1.4, "none", True, 'stroke-dasharray="1.5 2.5"')
        dot(*on(k, 0, 6.05), 6 * max(.3, math.cos(k * 2 * math.pi / N)))
    for i in range(5):
        u = ((i + 1) / 6 - .5) * BAY
        low = 9.9 + .9 * ((i * 7 + k * 3) % 5) / 4
        path([on(k, u, y) for y in np.linspace(low + .4, 15.1, 20)], "#d9a83f", 1.1, "none", False, 'stroke-dasharray="1.5 2.5"')
        dot(*on(k, u, low + .15), 2.6)
    for i in range(8):
        u = ((i + .5) / 8 - .5) * BAY
        l = length(i)
        a, b = on(k, u, FRINGE - .05), on(k, u, FRINGE - .05 - l)
        path([a, b], "#e0b14a", .8)
        dot(b[0], b[1], 3.4)
path([(MID + math.sin(q) * float(F.r(FRINGE)) * S, sy(FRINGE)) for q in np.linspace(-1.57, 1.57, 30)], "#e0b14a", 4)
for r, y0, y1 in ((1.30, 0, .15), (.92, .15, .30)):
    path([(MID - r * S, sy(y0)), (MID + r * S, sy(y0)), (MID + r * S, sy(y1)), (MID - r * S, sy(y1))], "#d9a83f", 1, "#241513", True)
path([(MID - .33 * S, sy(.3)), (MID + .33 * S, sy(.3)), (MID + .26 * S, sy(1.04)), (MID - .26 * S, sy(1.04))], "#d9a83f", 1, "#5d0d10", True)
prof = [(1.66, 6.34), (1.44, 6.80), (1.30, 7.38), (1.10, 8.08), (.80, 8.64), (.40, 9.0), (.2, 9.3)]
path([(MID - a * S, sy(b)) for a, b in prof] + [(MID + a * S, sy(b)) for a, b in prof[::-1]], "#f0c45c", 2, "#7d1a14", True)
path([(MID, sy(9.4)), (MID, sy(16))], "#d9a83f", 2)
for i in range(13):
    x = (i / 6 - 1) * 1.62
    path([(MID + x * S, sy(6.3)), (MID + x * S, sy(5.85 - .1 * (i % 2)))], "#e0b14a", 1)
    dot(MID + x * S, sy(5.85 - .1 * (i % 2)), 3)
dot(MID, sy(6.17), 25, "#ffe6b0")
path([(sx(-.5), sy(0)), (sx(24.3), sy(0))], "#7a4a3a", 3)
for x in (-9.6, 9.6):
    q = MID + x * S
    path([(q - 11, sy(0)), (q - 13, sy(1.35)), (q + 13, sy(1.35)), (q + 11, sy(0))], "none", 0, "#6b7a80", True)
    dot(q, sy(1.52), 10, "#6b7a80")
    text(q, sy(0) + 20, "1.62 m eye", 13, "#a99", "middle")
for y in (0, 2.2, 3.95, 9.5, 14.8, 17):
    path([(20, sy(y)), (34, sy(y))], "#a98", 1)
    text(38, sy(y) + 5, f"{y:g}", 14, "#cbb")
text(60, 40, "The Gold Bell, section and wall. One form at five sizes: the drop.", 22)
text(W - 50, 40, "one square = 1 m", 13, "#a99", "end")
path([(W - 50 - S, 50), (W - 50, 50), (W - 50, 50 + S), (W - 50 - S, 50 + S)], "#a98", 1, "none", True)
f = Path(__file__).with_name("elevation.svg")
f.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W + 40} {HH}" font-family="Georgia, serif"><rect width="{W + 40}" height="{HH}" fill="#0d0a0a"/>' + "\n".join(out) + "</svg>", encoding="utf-8")
print(f, round(f.stat().st_size / 1024), "KB")
