"""Draws elevation.svg: the wall from inside with the three vessels, to scale."""
import math
from pathlib import Path

import numpy as np

from base import BOWL, DISH, FAR, POT
from skins import BANDS, BODY, CENTRE, END, F, GREAT
from vessels import POT_OUT, SHAPE

K, MID, BASE = 34, 470, 640
X, Y = lambda x: MID + x * K, lambda y: BASE - y * K
o = []
say = lambda x, y, t, size=13, colour="#222", at="start": o.append(f'<text x="{x:.0f}" y="{y:.0f}" font-size="{size}" fill="{colour}" text-anchor="{at}">{t}</text>')


def shape(points, fill, line="#3a2018", width=.6):
    o.append(f'<polygon points="{" ".join(f"{X(a):.1f},{Y(b):.1f}" for a, b in points)}" fill="{fill}" stroke="{line}" stroke-width="{width}"/>')


def ring(s0, s1, fill, width=.3):
    p = [(float(F.r(y)), float(y)) for y in F.y_of_s(np.linspace(s0, s1, 12))]
    shape([(-a, b) for a, b in p] + p[::-1], fill, width=width)


edges = [0, *(e for band in BANDS for e in band), END]
for k, fill in enumerate(("#dda48c", "#8a4a35", "#d98f72", "#6d3a34", "#3d211c", "#cfcac2")):
    ring(edges[2 * k], edges[2 * k + 1], fill)
for a, b in BANDS:
    ring(a, b, "#f3c4a6", .8)
shape([(-F.floor_r, 0), (F.floor_r, 0), (F.floor_r, -.15), (-F.floor_r, -.15)], "#20140f")
for b, side, fill, name in ((BOWL, -1, "#c9672f", "bowl"), (DISH, 1, "#2c1a18", "dish")):
    R, D, _, tilt, high = SHAPE[b]
    x = side * 5.0
    shape([(x + .42 * R * math.cos(a), high + R * math.sin(a)) for a in np.linspace(0, math.tau, 48)], fill, "#ffd2b4", 3)
    shape([(x - .5, 0), (x + .5, 0), (x + .5, .46), (x - .5, .46)], "#5a3a22")
    say(X(x), Y(3.62), name, 13, "#20140f", "middle")
shape([(1.1, 0), (2.7, 0), (2.7, .26), (1.1, .26)], "#5a3a22")
p = POT_OUT
shape([(1.9 - r, y) for r, y in p] + [(1.9 + r, y) for r, y in p[::-1]], "#a83a22", "#ffd2b4", 1.5)
shape([(1.9 + .78 * math.sin(a), 1.52 + .74 * math.cos(a)) for a in np.linspace(0, math.tau, 40)], "#dcd8d0", "#ffd2b4", 2)
say(X(1.9), Y(3.62), "pot", 13, "#20140f", "middle")
p = [(r * GREAT, .14 + (.48 + y) * GREAT) for r, y in BODY]
shape([(-r, y) for r, y in p] + [(r, y) for r, y in p[::-1]], "#e8a585", "#3a2018", 1)
shape([(-1.45, 0), (1.45, 0), (1.45, .14), (-1.45, .14)], "#7a4a34")
shape([(-.7, .14), (.7, .14), (.7, .57), (-.7, .57)], "#5a3a22")
for y, r, t in ((5.05, .72, "sheet"), (5.85, .64, "dish"), (6.8, .57, "bowl"), (8.05, .55, "pot")):
    o.append(f'<ellipse cx="{MID}" cy="{Y(y):.0f}" rx="{r * K:.0f}" ry="6" fill="#2a150e" stroke="#ffd9b8"/>')
    say(X(.9), Y(y) + 4, t, 12, "#20140f" if t == "pot" else "#fff4e8")
o.append(f'<line x1="{X(-2.6):.0f}" x2="{X(-2.6):.0f}" y1="{Y(0):.0f}" y2="{Y(1.62):.0f}" stroke="#20140f" stroke-width="3"/>')
say(X(-2.6), Y(1.62) - 5, "eye 1.62 m", 11, "#20140f", "middle")
for s, t in ((.3, "polished lip"), (2.12, "burnished belt between rows of dents"), (4.2, "brown-red field"), (6.15, "band with bosses"), (8, "salmon field"), (9.85, "band with bosses"), (11.8, "brown field"), (15.4, "dark field"), (END - .35, "crown of bright tin")):
    y = float(F.y_of_s(s))
    o.append(f'<line x1="{X(float(F.r(y))):.0f}" x2="930" y1="{Y(y):.0f}" y2="{Y(y):.0f}" stroke="#555" stroke-width=".7"/>')
    say(936, Y(y) + 4, t)
say(24, 34, "The Copper Bell, wall from inside, drawn to scale", 20)
say(24, 56, f"lip {F.lip} m, top {F.lip + F.high:.1f} m; the vessels stand {FAR[DISH]} to {FAR[POT]} m from the middle and are moved together here", 13, "#444")
Path(__file__).with_name("elevation.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1180 680" font-family="Georgia, serif"><rect width="1180" height="680" fill="#f4eee4"/>{"".join(o)}</svg>', encoding="utf-8")
