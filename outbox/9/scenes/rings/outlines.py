"""Rounder outlines on the vessels of the Market in a finished bake: only what one sees as an edge from before a niche.

    python outlines.py <bake.zip> <new.zip> [most triangles]

`rooms/tools/facets.py` halves the edges and carries both pictures over; here only the choice is another one. An edge counts by the angle at which its straight line lies beside
the curve, seen from the places where one stands before the twelve niches, and only if it is an outline or a rim there and nothing hides it.
"""
import hashlib
import json
import math
import sys
import zipfile
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "rooms/tools"))
import facets  # noqa: E402

VESSELS, FLOOR, LEAST = ("market-lota", "market-tamba", "market-thali"), 15.4, .0006  # LEAST in radians: about one point of a screen 1080 lines high
unit = facets.unit
W, H, K = 520, 520, 170  # a wide look, 113 degrees, only to know what hides what


def places():
    out = []
    for s in json.loads((HERE / "../../design/plan.json").read_text(encoding="utf-8"))["stands"]:
        if s["level"] == "market" and s["r"] < .3:
            o = np.array([s["x"], 0, s["z"]])
            f = unit(o)
            r = np.array([-f[2], 0, f[0]])
            for back, side in ((.8, 0), (1.1, -.45), (1.1, .45), (1.6, 0)):
                out.append((o - f * back + r * side + [0, FLOOR + 1.62, 0], f))
    return out


def depth(eye, f, T):
    """How far away the nearest thing is, in a wide look along f."""
    r = np.array([-f[2], 0, f[0]])
    near = T[np.linalg.norm(T.mean(1) - eye, axis=1) < 3]
    v = near - eye
    z = v @ f
    v, z = v[z.min(1) > .05], z[z.min(1) > .05]
    x, y = v @ r / z * K + W / 2, H / 2 - v[..., 1] / z * K
    D = np.full((H, W), 1e9)
    for a, b, c in zip(x, y, 1 / z):
        x0, x1, y0, y1 = max(0, int(a.min())), min(W - 1, int(a.max()) + 1), max(0, int(b.min())), min(H - 1, int(b.max()) + 1)
        q = (a[1] - a[0]) * (b[2] - b[0]) - (a[2] - a[0]) * (b[1] - b[0])
        if x0 > x1 or y0 > y1 or abs(q) < 1e-9:
            continue
        X, Y = np.arange(x0, x1 + 1)[None] + .5, np.arange(y0, y1 + 1)[:, None] + .5
        u = ((X - a[0]) * (b[2] - b[0]) - (a[2] - a[0]) * (Y - b[0])) / q
        w = ((a[1] - a[0]) * (Y - b[0]) - (X - a[0]) * (b[1] - b[0])) / q
        s = c[0] + u * (c[1] - c[0]) + w * (c[2] - c[0])
        inside = (u >= 0) & (w >= 0) & (u + w <= 1)
        part = D[y0:y1 + 1, x0:x1 + 1]
        part[inside] = np.minimum(part[inside], 1 / np.maximum(s[inside], 1e-9))
    return D, r


def chooser(eyes, looks, plain):
    def edges(P, N, I):
        of, mid, bend, beside, apart, many = plain(P, N, I)
        P = P.astype(float)
        T = P[I]
        G = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
        n = len(bend)
        line = np.zeros((n, 3))
        line[of.reshape(-1)] = ((T + np.roll(T, -1, 1)) / 2).reshape(-1, 3)
        move, best = mid - line, np.zeros(n)
        for (eye, f), (D, r) in zip(eyes, looks):
            front = ((eye - T[:, 0]) * G).sum(1) > 0
            some = np.zeros((n, 2), bool)
            for k in (0, 1):
                some[of[front == bool(k)].reshape(-1), k] = True
            v = line - eye
            far, z = np.linalg.norm(v, axis=1), v @ f
            seen = some[:, 1] & (some[:, 0] | (many == 1) | (apart > 8)) & (far < 2) & (z > .1)
            e = np.flatnonzero(seen)
            x, y = (v[e] @ r / z[e] * K + W / 2).astype(int), (H / 2 - v[e, 1] / z[e] * K).astype(int)
            ok = (x > 1) & (x < W - 2) & (y > 1) & (y < H - 2)
            e, x, y = e[ok], x[ok], y[ok]
            free = np.max([D[y + a, x + b] for a in (-2, 0, 2) for b in (-2, 0, 2)], 0) > z[e] - .02
            e = e[free]
            u = v[e] / far[e][:, None]
            across = move[e] - (move[e] * u).sum(1)[:, None] * u
            best[e] = np.maximum(best[e], np.linalg.norm(across, axis=1) / far[e])
        return of, mid, bend, best, apart, many
    return edges


def main(old, new, most=283000):
    with zipfile.ZipFile(old) as z:
        files = [(i, z.read(i)) for i in z.infolist()]
    k = next(k for k, (i, _) in enumerate(files) if i.filename.endswith("/room.glb"))
    g, meshes = facets.read(files[k][1])
    T = np.concatenate([A["POSITION"].astype(float)[I] for _, A, I in meshes])
    eyes = places()
    facets.edges = chooser(eyes, [depth(e, f, T) for e, f in eyes], facets.edges)
    out = facets.rounder(meshes, set(VESSELS), 40, LEAST, most, say=lambda t: print(t.replace("mm beside their curve", "thousandths of a radian beside their curve")))
    print("room.glb:", len(T), "triangles before,", sum(len(m[2]) for m in out), "now")
    files[k] = (files[k][0], facets.write(g, out))
    with zipfile.ZipFile(new, "w") as z:
        for i, b in files:
            z.writestr(i, b, i.compress_type)
    print(Path(new).name, hashlib.sha256(Path(new).read_bytes()).hexdigest())


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 283000)
