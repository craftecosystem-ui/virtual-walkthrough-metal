import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import clear
from clear import *

def masks(eye, o, tilt, px=.15):
    eye = np.array(eye, float)
    d = np.hypot(eye[0], eye[2])
    b0 = np.degrees(np.arctan2(-eye[0], eye[2]))
    ys = np.linspace(16, 93.6, 120)
    rs = np.array([float(OUT(y)) if y < 69.6 else float(BUD(min(y, 93.4))) + .9 for y in ys])
    half = np.degrees(np.arcsin(np.minimum(rs / d, .99)))
    el = np.degrees(np.arctan2(ys - eye[1], np.sqrt(np.maximum(d * d - rs * rs, 1))))
    E = np.arange(4, 36, px); B = np.arange(-30, 30, px)
    H = np.interp(E, el, half, left=0, right=0)
    Y = np.interp(E, el, ys)
    bell = np.abs(B)[None] < H[:, None]
    n, e1, e2 = ring_axes(o["axis"], tilt)
    hit = np.zeros_like(bell)
    c = CENTRE + np.cos(t)[:, None] * e1 * o["r"] + np.sin(t)[:, None] * e2 * o["r"]
    out = (c - CENTRE) / o["r"]
    for w in np.linspace(-W, W, 13):
        for q in (-D, D):
            p = c + n * w + out * q - eye
            L = np.linalg.norm(p, axis=1)
            b = np.degrees(np.arctan2(p[:, 0], -p[:, 2])) - b0
            e = np.degrees(np.arcsin(p[:, 1] / L))
            ok = (np.hypot(p[:, 0], p[:, 2]) < d) & (np.abs(b) < 29.9) & (e > E[0]) & (e < E[-1])
            hit[((e[ok] - E[0]) / px).astype(int), ((b[ok] + 30) / px).astype(int)] = True
    return bell, hit, Y

for eye in ((6.8, 1.62, 146), (6.2, 1.62, 151.5), (4.5, 1.62, 154), (7.2, 1.62, 148)):
    print("eye", eye)
    for i in (0, 2, 4, 6):
        o = ORBITS[i]
        row = []
        for a in range(-64, 41, 4):
            bell, hit, Y = masks(eye, o, a)
            k = bell & hit
            leaf = (Y[:, None] > 73.5) & bell
            foot = (Y[:, None] > 69.5) & (Y[:, None] <= 73.5) & bell
            body = (Y[:, None] <= 69.5) & bell
            row.append(f"{a}:{100*(k&leaf).sum()/leaf.sum():.0f}/{100*(k&foot).sum()/foot.sum():.0f}/{100*(k&body).sum()/body.sum():.0f}")
        print("  ", o["id"], " ".join(row))
