import sys

import numpy as np

from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from forms import *

yy = np.linspace(70.6, 93.6, 40)
rr = np.array([float(OUT(y)) if y < 69.6 else float(BUD(min(y, 93.4))) + (1.6 if 78 < y < 89 else .9) for y in yy])
t = np.radians(np.arange(0, 360, .25))
W = SPHERE["wide"] / 2
D = SPHERE["deep"] / 2


def covered(eye, o, tilt, px=.12):
    eye = np.array(eye, float)
    d = np.hypot(eye[0], eye[2])
    b0 = np.degrees(np.arctan2(-eye[0], eye[2]))
    half = np.degrees(np.arcsin(np.minimum(rr / d, .99)))
    el = np.degrees(np.arctan2(yy - eye[1], np.sqrt(d * d - rr * rr)))
    E = np.arange(el.min(), el.max(), px)
    H = np.interp(E, el, half)
    B = np.arange(-9, 9, px)
    crown = np.abs(B)[None] < H[:, None]
    n, e1, e2 = ring_axes(o["axis"], tilt)
    hit = np.zeros_like(crown)
    c = CENTRE + np.cos(t)[:, None] * e1 * o["r"] + np.sin(t)[:, None] * e2 * o["r"]
    out = (c - CENTRE) / o["r"]
    for w in np.linspace(-W, W, 13):
        for q in (-D, D):
            p = c + n * w + out * q - eye
            L = np.linalg.norm(p, axis=1)
            b = np.degrees(np.arctan2(p[:, 0], -p[:, 2])) - b0
            e = np.degrees(np.arcsin(p[:, 1] / L))
            ok = (np.hypot(p[:, 0], p[:, 2]) < d) & (np.abs(b) < 9) & (e > E[0]) & (e < E[-1] + px)
            i, j = ((e[ok] - E[0]) / px).astype(int), ((b[ok] + 9) / px).astype(int)
            k = (i < len(E)) & (j < len(B))
            hit[i[k], j[k]] = True
    return (hit & crown).sum() / crown.sum()


if __name__ == "__main__":
    for eye in ((-6.5, 1.62, 150), (-6, 1.62, 145), (-5, 1.62, 143.5), (-4.5, 1.62, 142.2), (-2.4, 1.62, 151), (6.5, 1.62, 150)):
        print("eye", eye)
        for o in ORBITS:
            tilts = np.arange(o["low"], o["high"] + 1, 2)
            f = np.array([covered(eye, o, a) for a in tilts])
            free = tilts[f == 0]
            print("  ", o["id"], "free at", free.tolist() if len(free) < 40 else f"{len(free)} of {len(tilts)}: {free.min()}..{free.max()}", "| least", tilts[f.argmin()], round(float(f.min()), 3), flush=True)
