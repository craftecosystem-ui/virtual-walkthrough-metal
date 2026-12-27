"""Rounder outlines on the vessels of the Market in a finished bake: only what one sees as an edge from before a niche.

    python outlines.py <bake.zip> <new.zip> [most triangles]
    python outlines.py <bake.zip> <new.zip> under <height> [sides]    every vessel whose middle hangs lower than that over the floor, to 40 sides or more (or as told); the others stay

`rooms/tools/facets.py` halves the edges and carries both pictures over; here only the choice is another one. An edge counts by the angle at which its straight line lies beside
the curve, seen from the places where one stands before the twelve niches, and only if it is an outline or a rim there and nothing hides it. A vessel is rounded whole or not
at all: all its rings are halved, never a part of one, for beside a ring halved in part the triangles are uneven and the shading runs in a zigzag. The vessels that need it most
come first.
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


def vessels(P, I):
    """The number of the vessel each corner belongs to, by the triangles that hang together."""
    r = facets.weld(P)
    a = r[I]
    c = np.arange(r.max() + 1)
    while True:
        low = c[a].min(1)
        new = c.copy()
        np.minimum.at(new, a.reshape(-1), np.repeat(low, 3))
        new = new[new]
        if np.array_equal(new, c):
            return np.unique(c, return_inverse=True)[1].reshape(-1)[r]
        c = new


def round_(P, N, I, of, bend):
    """The vessel of each edge, and how many degrees it runs round it (0 if it does not): the axis is the line that all normals meet."""
    P, N = P.astype(float), unit(N.astype(float))
    n = len(bend)
    ends = np.zeros((n, 2), np.int64)
    ends[of.reshape(-1)] = np.stack([I, np.roll(I, -1, 1)], 2).reshape(-1, 2)
    v = vessels(P, I)
    out = np.zeros(n)
    for g in range(v.max() + 1):
        q = v == g
        o = P[q].mean(0)
        p = P[q] - o
        size = np.abs(p).max()
        x = np.linalg.svd(np.concatenate([np.cross(p / size, N[q]), N[q]], 1))[2][-1]
        if np.linalg.norm(x[:3]) < .5:
            continue
        a = x[:3] / np.linalg.norm(x[:3])
        c = o + np.cross(a, x[3:] / np.linalg.norm(x[:3])) * size
        e = np.flatnonzero(v[ends[:, 0]] == g)
        s, t = P[ends[e, 0]] - c, P[ends[e, 1]] - c
        s, t = s - (s @ a)[:, None] * a, t - (t @ a)[:, None] * a
        far = np.minimum(np.linalg.norm(s, axis=1), np.linalg.norm(t, axis=1))
        turn = facets.angle(unit(s), unit(t))
        out[e] = np.where((far > size * .01) & (turn > 4), turn, 0)
    return v[ends[:, 0]], out


def chooser(eyes, looks, plain):
    def edges(P, N, I, upright=False):
        of, mid, bend, beside, apart, many = plain(P, N, I, upright)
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
        v, around = round_(P, N, I, of, bend)
        around = around > 0
        most = np.zeros(v.max() + 1)
        np.maximum.at(most, v[around], best[around])
        return of, mid, np.where(around, np.maximum(bend, 10), bend), np.where(around, most[v], 0), apart, many
    return edges


def low(height, plain):
    """All edges that run round a vessel hung lower than `height`: such a vessel is close to who stands before the wall."""
    def edges(P, N, I, upright=False):
        of, mid, bend, beside, apart, many = plain(P, N, I, upright)
        v, around = round_(P, N, I, of, bend)
        g = vessels(P, I)
        y = np.array([P[g == k, 1].mean() for k in range(g.max() + 1)])
        return of, mid, around, np.where((around > 0) & (y[v] < FLOOR + height), 1.0, 0), apart, many  # the angle itself, not the bend of the normals: these are beaten
    return edges


def main(old, new, most=283000, under=None, wanted=40):
    with zipfile.ZipFile(old) as z:
        files = [(i, z.read(i)) for i in z.infolist()]
    k = next(k for k, (i, _) in enumerate(files) if i.filename.endswith("/room.glb"))
    g, meshes = facets.read(files[k][1])
    T = np.concatenate([A["POSITION"].astype(float)[I] for _, A, I in meshes])
    sides = 40
    if under:
        facets.edges, most, sides = low(under, facets.edges), None, wanted
    else:
        eyes = places()
        facets.edges = chooser(eyes, [depth(e, f, T) for e, f in eyes], facets.edges)
    out = facets.rounder(meshes, set(VESSELS), sides, LEAST, most, say=lambda t: print(t.replace("mm beside their curve", "thousandths of a radian beside their curve")))
    print("room.glb:", len(T), "triangles before,", sum(len(m[2]) for m in out), "now")
    files[k] = (files[k][0], facets.write(g, out))
    with zipfile.ZipFile(new, "w") as z:
        for i, b in files:
            z.writestr(i, b, i.compress_type)
    print(Path(new).name, hashlib.sha256(Path(new).read_bytes()).hexdigest())


if __name__ == "__main__":
    if sys.argv[3:4] == ["under"]:
        main(sys.argv[1], sys.argv[2], under=float(sys.argv[4]), wanted=int(sys.argv[5]) if len(sys.argv) > 5 else 40)
    else:
        main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 283000)
