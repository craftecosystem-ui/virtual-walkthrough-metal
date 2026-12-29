"""The chart of the Sky, one picture for its vault, its walls and its floor: the true sky as an astrolabe lays it out, the pole in the shaft.
chart.png: stars and the lines of the constellations, the equator and the sun's path; hours.png: the twelve numerals side by side. Each tells the distance to the drawn edge, so that it stays sharp from near; a star is known by lying deeper than half a line.
usage: chart.py <folder with stars.6.json and constellations.lines.json> <points> <folder for chart.png and hours.png>"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SRC, N, OUT = Path(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
HALF, EQ = 23.5, 13.5                     # metres from the axis to the picture's edge; where the equator runs
REACH = .30                               # metres that the distance reaches to each side
M = 2 * HALF / N
x = (np.arange(N) + .5) * M - HALF
X, Z = np.meshgrid(x, x)
F = {k: np.full((N, N), REACH, np.float32) for k in "s"}


def near(p, r):
    a = [int(np.clip((v - r + HALF) / M, 0, N)) for v in p]
    b = [int(np.clip((v + r + HALF) / M + 1, 0, N)) for v in p]
    return slice(a[1], b[1]), slice(a[0], b[0])


def put(k, s, d):
    F[k][s] = np.minimum(F[k][s], d)


def seg(k, a, b, w):
    a, b = np.array(a, float), np.array(b, float)
    r = np.linalg.norm(b - a) / 2 + w + REACH
    s = near((a + b) / 2, r)
    px, pz = X[s] - a[0], Z[s] - a[1]
    d = b - a
    t = np.clip((px * d[0] + pz * d[1]) / max(d @ d, 1e-9), 0, 1)
    put(k, s, np.hypot(px - t * d[0], pz - t * d[1]) - w)


def star(p, R):
    """Eight rays, four of them short, as they are cut on the instruments."""
    s = near(p, R + REACH)
    px, pz = X[s] - p[0], Z[s] - p[1]
    r, a = np.hypot(px, pz), np.arctan2(pz, px)
    if R < .10:
        return put("s", s, r - R * .62)
    d = r - R * .30
    for k in range(8):
        long, g = R * (1 if k % 2 == 0 else .62), k * math.pi / 4
        u, v = px * math.cos(g) + pz * math.sin(g), abs(-px * math.sin(g) + pz * math.cos(g))
        w = R * .15
        d = np.minimum(d, np.where(u > 0, (v - w * (1 - u / long)) * long / math.hypot(long, w), REACH))
    put("s", s, d)


def sky(ra, dec):
    r, a = EQ * math.tan(math.radians(90 - dec) / 2), math.radians(-ra)      # bearing 0 looks to -z, 90 to +x; the hall turns the picture to the hour
    return r * math.sin(a), -r * math.cos(a)


def ring(k, r, w):
    F[k] = np.minimum(F[k], abs(np.hypot(X, Z) - r) - w).astype(np.float32)


stars = json.loads((SRC / "stars.6.json").read_text())["features"]
n = 0
for f in sorted(stars, key=lambda f: f["properties"]["mag"]):
    m, (ra, dec) = float(f["properties"]["mag"]), f["geometry"]["coordinates"]
    p = sky(ra, dec)
    if m < 5.3 and math.hypot(*p) < HALF - .5:
        star(p, max(.075, .42 * 10 ** (-.165 * m)))
        n += 1
print(n, "stars")
for f in json.loads((SRC / "constellations.lines.json").read_text())["features"]:
    for line in f["geometry"]["coordinates"]:
        for a, b in zip(line, line[1:]):
            p, q = np.array(sky(*a)), np.array(sky(*b))
            l = np.linalg.norm(q - p)
            if l > .5 and np.hypot(*p) < HALF and np.hypot(*q) < HALF:
                g = (q - p) / l * .17
                seg("s", p + g, q - g, .018)
# the sun's path: a double line with the borders of the twelve signs and their thirds
ob = math.radians(23.44)
ecl = lambda l, off=0: sky(math.degrees(math.atan2(math.sin(l) * math.cos(ob), math.cos(l))), math.degrees(math.asin(math.sin(ob) * math.sin(l))) + off)
g = np.radians(np.arange(0, 361, 1.0))
for off in (-1.1, 1.1):
    for a, b in zip(g, g[1:]):
        seg("s", ecl(a, off), ecl(b, off), .018)
for d in range(0, 360, 2):
    a = math.radians(d)
    seg("s", ecl(a, 1.1), ecl(a, -1.1 if d % 30 == 0 else .1 if d % 10 == 0 else .7), .020 if d % 30 == 0 else .012)
ring("s", EQ, .014)

Image.fromarray((np.clip(.5 - F["s"] / (2 * REACH), 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + "/chart.png", optimize=True)

# the numerals of the floor: twelve cells of 1.4 m, upright for whoever walks with the sun; to the right of the cell the sun goes on, downwards it is farther from the shaft
C, H = 160, .52
step = 1.4 / C
sheet = np.zeros((C, 12 * C), np.float32)
u, w = np.meshgrid((np.arange(C) + .5) * step - .7, (np.arange(C) + .5) * step - .7)
for h, text in enumerate(["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"]):
    d = np.full((C, C), 1., np.float32)

    def cut(a, b, half):                             # a, b: (to the reader's right, up). The reader walks with the sun: up is on, right is towards the shaft
        global d
        a, b = np.array([a[1], -a[0]]), np.array([b[1], -b[0]])
        e = b - a
        t = np.clip(((u - a[0]) * e[0] + (w - a[1]) * e[1]) / (e @ e), 0, 1)
        d = np.minimum(d, np.hypot(u - a[0] - t * e[0], w - a[1] - t * e[1]) - half)

    wide = {"I": .24, "V": .50, "X": .50}
    total = sum(wide[c] for c in text)
    k = min(1, 1.20 / total)
    x0 = -total * k / 2
    for c in text:
        a, z = x0 + .05 * k, x0 + (wide[c] - .05) * k
        m = (a + z) / 2
        if c == "I":
            cut((m, -H), (m, H), .040)
        if c == "V":
            cut((a, H), (m, -H), .042)
            cut((z, H), (m, -H), .017)
        if c == "X":
            cut((a, H), (z, -H), .042)
            cut((z, H), (a, -H), .017)
        for v in (-H, H):
            for q in ([m] if c == "I" else [a, z] if c == "X" or v > 0 else [m]):
                cut((q - .085 * k, v), (q + .085 * k, v), .011)
        x0 += wide[c] * k
    sheet[:, h * C:(h + 1) * C] = np.clip(.5 - d / .2, 0, 1)
Image.fromarray((sheet * 255 + .5).astype(np.uint8)).save(OUT + "/hours.png", optimize=True)
