"""The chart of the Sky, one picture for its vault, its walls and its floor: the true sky as an astrolabe lays it out, the pole in the shaft.
red: stars; green: lines of the constellations, the equator and the sun's path; blue: the dial of the 24 hours on the floor. Each channel tells the distance to the drawn edge, so that it stays sharp from near.
usage: chart.py <folder with stars.6.json and constellations.lines.json> <points> <out.png>"""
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
F = {k: np.full((N, N), REACH, np.float32) for k in "rgb"}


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
        return put("r", s, r - R * .62)
    d = r - R * .30
    for k in range(8):
        long, g = R * (1 if k % 2 == 0 else .62), k * math.pi / 4
        u, v = px * math.cos(g) + pz * math.sin(g), abs(-px * math.sin(g) + pz * math.cos(g))
        w = R * .15
        d = np.minimum(d, np.where(u > 0, (v - w * (1 - u / long)) * long / math.hypot(long, w), REACH))
    put("r", s, d)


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
    if m < 5.3 and 7 < math.hypot(*p) < HALF - .5:
        star(p, max(.050, .42 * 10 ** (-.165 * m)))
        n += 1
print(n, "stars")
for f in json.loads((SRC / "constellations.lines.json").read_text())["features"]:
    for line in f["geometry"]["coordinates"]:
        for a, b in zip(line, line[1:]):
            p, q = np.array(sky(*a)), np.array(sky(*b))
            l = np.linalg.norm(q - p)
            if l > .5 and 7 < np.hypot(*p) < HALF and 7 < np.hypot(*q) < HALF:
                g = (q - p) / l * .17
                seg("g", p + g, q - g, .015)
# the sun's path: a double line with the borders of the twelve signs and their thirds
ob = math.radians(23.44)
ecl = lambda l, off=0: sky(math.degrees(math.atan2(math.sin(l) * math.cos(ob), math.cos(l))), math.degrees(math.asin(math.sin(ob) * math.sin(l))) + off)
g = np.radians(np.arange(0, 361, 1.0))
for off in (-1.1, 1.1):
    for a, b in zip(g, g[1:]):
        seg("g", ecl(a, off), ecl(b, off), .016)
for d in range(0, 360, 2):
    a = math.radians(d)
    seg("g", ecl(a, 1.1), ecl(a, -1.1 if d % 30 == 0 else .1 if d % 10 == 0 else .7), .016 if d % 30 == 0 else .008)
ring("g", EQ, .010)

# the floor: the hours round the shaft, noon in the south. A numeral stands upright for whoever walks with the sun
at = lambda r, b: (r * math.sin(math.radians(b)), -r * math.cos(math.radians(b)))
for r, w in ((12.15, .020), (12.55, .034), (14.35, .020), (14.52, .034), (14.86, .020), (16.35, .020), (16.50, .034), (18.9, .020)):
    ring("b", r, w)
for k in range(360):
    seg("b", at(14.52, k), at(14.86, k), .014 if k % 5 else .024)
for k in range(96):
    b = k * 3.75
    seg("b", at(12.15 if k % 4 else 11.6, b), at(12.55, b), .012)
for h in range(24):
    b = 180 + (h - 12) * 15
    seg("b", at(16.50, b), at(18.9, b), .020)
    seg("b", at(12.55, b), at(14.35, b), .020)
    seg("b", at(16.35, b + 7.5), at(16.1, b + 7.5), .014)
    r, e = 15.60, math.radians(b)
    out, on = np.array([math.sin(e), -math.cos(e)]), np.array([math.cos(e), math.sin(e)])      # outwards; with the sun
    put_ = lambda u, v: np.array(at(r, b)) - out * u * -1 * -1 + on * v
    text = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"][h % 12]
    H, wide = .52, {"I": .24, "V": .50, "X": .50}
    u = -sum(wide[c] for c in text) / 2
    k = min(1, .62 / -u)                         # the longest, VIII, is drawn narrower
    for c in text:
        w, a, z = wide[c] * k, u * k, u * k + wide[c] * k
        q = lambda s, v: np.array(at(r, b)) + out * s + on * v      # walking with the sun, the right hand is towards the shaft
        L = lambda s: -s
        m_, i = (a + z) / 2, .05 * k
        if c == "I":
            seg("b", q(L(m_), -H), q(L(m_), H), .040)
        if c == "V":
            seg("b", q(L(a + i), H), q(L(m_), -H), .044)
            seg("b", q(L(z - i), H), q(L(m_), -H), .018)
        if c == "X":
            seg("b", q(L(a + i), H), q(L(z - i), -H), .044)
            seg("b", q(L(z - i), H), q(L(a + i), -H), .018)
        for v in (-H, H):
            for e_ in ([m_] if c == "I" else [a + i, z - i] if c == "X" or v > 0 else [m_]):
                seg("b", q(L(e_ - .085 * k), v), q(L(e_ + .085 * k), v), .012)
        u += wide[c]
img = np.stack([np.clip(.5 - F[k] / (2 * REACH), 0, 1) for k in "rgb"], -1)
Image.fromarray((img * 255 + .5).astype(np.uint8)).save(OUT, optimize=True)
