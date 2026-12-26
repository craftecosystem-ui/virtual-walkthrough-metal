"""A quick look at a room's shape without Blender: points on the faces, nearest wins. python glance.py house x y z tx ty tz [fov] [name]"""
import json
import math
import sys

import numpy as np
from PIL import Image

from lib import HERE, OUT, unit

TONE = {"brass": (.80, .58, .20), "lime": (.62, .42, .20), "floor": (.33, .17, .09), "scale": (.20, .46, .40), "bronze": (.22, .17, .11), "mould": (.70, .50, .22), "pot": (.42, .30, .16), "coal": (.30, .29, .28), "ember": (1.0, .35, .08), "lattice": (.16, .28, .42), "shell": (.75, .52, .22), "hearth": (.16, .10, .07), "roof": (.36, .22, .12), "strip": (.75, .55, .25), "cream": (.78, .72, .60), "blue": (.16, .20, .30), "cast": (.80, .56, .20), "teak": (.30, .15, .07), "lacquer": (.45, .05, .03), "inlay": (.16, .09, .05), "indigo": (.08, .11, .25), "madder": (.38, .07, .06), "ochre": (.62, .38, .10), "steel": (.40, .43, .47), "slat": (.22, .26, .36), "red": (.45, .10, .07), "worn": (.45, .10, .07), "felt": (.40, .37, .33), "tin": (.62, .63, .64), "line": (.8, .9, 1.0), "day": (.8, .88, 1.0)}


def load(me):
    z = np.load(OUT / "shapes" / me / "room.web")
    out = []
    for n, s in zip(z["names"], z["names"]):
        out.append((str(s), z[f"{n}/P"], z[f"{n}/N"], z[f"{n}/I"]))
    return out


def look(me, eye, at, fov=74, size=(960, 540), path=None, parts=None):
    W, H = size
    eye, at = np.array(eye, float), np.array(at, float)
    f = unit(at - eye)
    r = unit(np.cross(f, [0, 1, 0]))
    u = np.cross(r, f)
    k = W / 2 / math.tan(math.radians(fov) / 2)
    Z, C = np.full(W * H, 1e9), np.zeros((W * H, 3), np.float32)
    rng = np.random.default_rng(1)
    for skin, P, N, I in parts or load(me):
        base = np.array(next((v for a, v in TONE.items() if a in skin), (.5, .5, .5)))
        v = P[I].astype(np.float64)
        c = v.mean(1) - eye
        g = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])
        area = np.linalg.norm(g, axis=1) / 2
        g = g / np.maximum(area * 2, 1e-12)[:, None]
        rad = np.sqrt(area) * 1.5
        ok = (c @ f > -np.linalg.norm(v - v.mean(1, keepdims=True), axis=2).max(1)) & (np.linalg.norm(c, axis=1) < 40)
        dist = np.maximum(np.linalg.norm(v - eye, axis=2).min(1), .25)
        n = np.ceil(np.minimum(area * k * k / dist ** 2 * 1.8 + 2, 160000) * ok).astype(int)
        for part in np.array_split(np.arange(len(v)), max(1, int(n.sum() // 1500000) + 1)):
            if not n[part].sum():
                continue
            i = np.repeat(part, n[part])
            a, b = rng.random(len(i)), rng.random(len(i))
            flip = a + b > 1
            a, b = np.where(flip, 1 - a, a), np.where(flip, 1 - b, b)
            p = v[i, 0] + a[:, None] * (v[i, 1] - v[i, 0]) + b[:, None] * (v[i, 2] - v[i, 0]) - eye
            z = p @ f
            m = z > .05
            p, z, i, a, b = p[m], z[m], i[m], a[m], b[m]
            x, y = (p @ r) / z * k + W / 2, H / 2 - (p @ u) / z * k
            m = (x >= 0) & (x < W) & (y >= 0) & (y < H)
            p, z, i, a, b = p[m], z[m], i[m], a[m], b[m]
            j = y[m].astype(int) * W + x[m].astype(int)
            o = np.argsort(-z)
            j, z, i, p, a, b = j[o], z[o], i[o], p[o], a[o], b[o]
            q, last = np.unique(j[::-1], return_index=True)
            last = len(j) - 1 - last
            near = z[last] < Z[q]
            q, last = q[near], last[near]
            t = I[i[last]]
            nn = unit(N[t[:, 0]] * (1 - a - b)[last][:, None] + N[t[:, 1]] * a[last][:, None] + N[t[:, 2]] * b[last][:, None])
            d = unit(-p[last])
            back = np.einsum("ij,ij->i", g[i[last]], d) < 0
            s = .28 + .5 * np.abs(np.einsum("ij,ij->i", nn, d)) + .25 * nn[:, 1] + .18 * nn[:, 0]
            col = base * np.clip(s, .08, 1.3)[:, None] / (1 + z[last] / 40)[:, None]
            col[back] = (1, 0, 1)
            Z[q], C[q] = z[last], col
    im = (np.clip(C, 0, 1) ** (1 / 1.6) * 255).astype(np.uint8).reshape(H, W, 3)
    path = path or HERE / "renders" / f"glance-{me}.png"
    path.parent.mkdir(exist_ok=True)
    Image.fromarray(im).save(path)
    print(path, "empty", round(float((Z > 1e8).mean()), 4))


if __name__ == "__main__":
    q = sys.argv
    look(q[1], [float(v) for v in q[2:5]], [float(v) for v in q[5:8]], float(q[8]) if len(q) > 8 else 74, path=HERE / "renders" / f"{q[9]}.png" if len(q) > 9 else None)
