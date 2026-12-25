"""Drawn elevations, taken from the shape itself: the ring's walls unrolled, seen from the middle of the walk.
python sheets.py house        ->  sheets/house-outer.svg, house-inner.svg (a few bays, true to scale) and house.jpg (the whole east side)"""
import sys

import numpy as np
from PIL import Image, ImageDraw

from glance import TONE, load
from lib import A0, A1, HERE, PLAN

WALK = {"house": 16.2, "market": 16.4, "field": 17.2}
PART = {"house": (A0 + 3 * (A1 - A0) / 7, A0 + 4 * (A1 - A0) / 7), "market": (A0 + 5 * (A1 - A0) / 13, A0 + 9 * (A1 - A0) / 13), "field": (A0 + 2 * (A1 - A0) / 8, A0 + 3 * (A1 - A0) / 8)}
SHAPE = {"house": lambda r: 5.9, "market": lambda r: 4.5, "field": lambda r: 8.1}


def small(v, most=.55):
    """Large faces cut in halves until each is small enough to be sorted by its distance."""
    done = []
    while len(v):
        e = np.stack([np.linalg.norm(v[:, (i + 1) % 3] - v[:, i], axis=1) for i in range(3)], 1)
        big = e.max(1) > most
        done.append(v[~big])
        v, k = v[big], e[big].argmax(1)
        i = np.arange(len(v))
        a, b, c = v[i, k], v[i, (k + 1) % 3], v[i, (k + 2) % 3]
        m = (a + b) / 2
        v = np.concatenate([np.stack([a, m, c], 1), np.stack([m, b, c], 1)])
    return np.concatenate(done)


def faces(me, side):
    """Triangles of one wall of the east side as (along, high), furthest first, each with its tone."""
    y0 = PLAN["lay"][me]["floor"] if "floor" in PLAN["lay"][me] else {"house": 8.6, "market": 15.4, "field": 20.8}[me]
    R = WALK[me]
    T, D, C = [], [], []
    for skin, P, N, I in load(me):
        v = small(P[I].astype(float))
        if v[..., 1].min() > y0 - 1:
            v[..., 1] -= y0
        r = np.hypot(v[..., 0], v[..., 2])
        a = np.degrees(np.arctan2(v[..., 0], -v[..., 2]))
        g = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])
        g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-12)
        c = v.mean(1)
        out = c[:, [0, 2]] / np.hypot(c[:, 0], c[:, 2])[:, None]
        n = (g[:, 0] * out[:, 0] + g[:, 2] * out[:, 1]) * (-1 if side == "outer" else 1)
        ok = (a.min(1) > A0 - .5) & (a.max(1) < A1 + .5) & (n > .02) & ((r.mean(1) > R) if side == "outer" else (r.mean(1) < R))
        tone = np.array(next((x for k, x in TONE.items() if k in skin), (.5, .5, .5)))
        T.append(np.stack([np.radians(a[ok] - A0) * R * (1 if side == "outer" else -1), v[ok][..., 1]], -1))
        D.append(np.abs(r[ok].mean(1) - R) - {"field-stars": .3, "field-line": .3, "field-edge": .4, "field-iron": .3}.get(str(skin), 0))  # what lies on a slanted sheet is drawn after it
        C.append(np.clip(tone * (.45 + .55 * n[ok])[:, None] * 1.25, 0, 1) * 255)
    T, D, C = np.concatenate(T), np.concatenate(D), np.concatenate(C).astype(int)
    o = np.argsort(-D)
    return T[o], C[o]


def svg(me, side, T, C):
    R, h = WALK[me], SHAPE[me](0) + .3
    a, b = (np.radians(np.array(PART[me]) - A0) * R) * (1 if side == "outer" else -1)
    a, b = min(a, b), max(a, b)
    k = 100
    x = T[..., 0]
    p, q = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
    area = np.abs(p[:, 0] * q[:, 1] - p[:, 1] * q[:, 0]) / 2
    ok = (x.max(1) > a) & (x.min(1) < b) & (area > (6e-4 if me != "market" else 1.5e-4))
    w = b - a
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w * k:.0f} {(h + .7) * k:.0f}" font-family="sans-serif" font-size="16"><title>{me}, {side} wall, unrolled at r {R} m; 100 units are 1 m</title><rect width="100%" height="100%" fill="#f4efe4"/>']
    last, run = None, []
    for t, c in zip(T[ok], C[ok]):
        c = "#%02x%02x%02x" % tuple(c // 6 * 6)
        d = "M" + "L".join(f"{(p[0] - a) * k:.0f} {(h - p[1]) * k:.0f}" for p in t) + "z"
        if c != last and run:
            out.append(f'<path fill="{last}" stroke="{last}" stroke-width=".6" d="{"".join(run)}"/>')
            run = []
        last = c
        run.append(d)
    out.append(f'<path fill="{last}" d="{"".join(run)}"/>')
    for i in range(int(w) + 1):
        out.append(f'<path stroke="#333" d="M{i * k} {(h + .12) * k:.0f}v14"/><text x="{i * k + 4}" y="{(h + .42) * k:.0f}">{i}</text>')
    out.append(f'<text x="{w * k / 2:.0f}" y="{(h + .62) * k:.0f}" text-anchor="middle">{me}, {side} wall, metres along the walk (r {R})</text></svg>')
    p = HERE / "sheets" / f"{me}-{side}.svg"
    p.write_text("\n".join(out), encoding="utf-8")
    return p.stat().st_size // 1024


def main(me):
    (HERE / "sheets").mkdir(exist_ok=True)
    k, h = 90, SHAPE[me](0) + .3
    w = np.radians(A1 - A0) * WALK[me]
    im = Image.new("RGB", (int(w * k), int((h * 2 + .3) * k)), (244, 239, 228))
    d = ImageDraw.Draw(im)
    for i, side in enumerate(("outer", "inner")):
        T, C = faces(me, side)
        X = T[..., 0] + (0 if side == "outer" else w)
        Y = (h - T[..., 1] + i * (h + .3))
        for q, c in zip(np.stack([X, Y], -1) * k, C):
            d.polygon([tuple(p) for p in q], fill=tuple(int(v) for v in c))
        print(me, side, len(T), "faces,", svg(me, side, T, C), "KB")
    im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
    im.save(HERE / "sheets" / f"{me}.jpg", quality=82)


if __name__ == "__main__":
    for m in sys.argv[1:]:
        main(m)
