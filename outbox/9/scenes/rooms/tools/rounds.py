"""Calm light on stands, plinths, cradles and cords: finer points, and the border of their light picture on the side that faces the wall.

    import rounds
    rounds.calm(q, back, ("stands", "bases"), {"stands": 36, "bases": 40})      just before H.finish(...)

`q` holds the parts. `back(p)` gives for a place [x, y, z] the way from the visitor to the wall. The names are those of the parts, or their beginnings.
The last argument repeats what `dense` says for them: points for each metre. A piece gets as many as put ROUND points round its girth, at least what it had, at most MOST for each metre;
an open sheet wider than FLAT metres keeps what it had. No piece gets longer than LONG points by it, or it would press the whole picture together;
`points=0` only moves the borders.
A piece that shares its chart with others keeps it. Shapes, triangles and pictures of the skins stay as they are; only the seam of the skin moves with the border.

Pieces that become wider than 64 points leave the pass with 256 samples (`narrow` in scene.py). Give the job 256 for all, "bake": {"samples": 256}, or they are finer but noisier.

    python rounds.py <room.glb> <light.npy>      how far the light differs where two borders meet on one smooth surface
"""
import json
import struct
import sys

import numpy as np

ROUND, MOST, FLAT, LONG = 96, 120, .30, 900


def turn(x, m, axis, way):
    """A closed piece begins anew at the line that lies farthest towards `way`."""
    P, N, T, I = x
    r, c = m["grid"]
    G = np.moveaxis(P.reshape(r, c, 3).astype(float), axis, 0)
    if len(G) < 5 or np.abs(G[0] - G[-1]).max() > 2e-5 or np.abs(G[0] - G[len(G) // 2]).max() < 1e-4:
        return x, m, False
    mid = G[:-1].mean(1)
    k = int(np.argmax((mid - mid.mean(0)) @ way))
    if k == 0:
        return x, m, True
    n = len(G)
    i = np.r_[np.arange(k, n), np.arange(1, k + 1)]

    def roll(a, wrap):
        a = np.moveaxis(a.reshape(r, c, -1), axis, 0)
        out = a[i].copy()
        if wrap:
            out[n - k:] += a[-1] - a[0]
        return np.moveaxis(out, 0, axis).reshape(-1, a.shape[-1]).astype(a.dtype)

    return (roll(P, False), roll(N, False), roll(T, True), I), {**m, "L": None if m["L"] is None else roll(m["L"], True)}, True


def calm(q, back, names, dense, points=ROUND, most=MOST):
    turned, finer = 0, 0
    for key in q.p:
        name = next((n for n in names if key[0].startswith(n)), None)
        if name is None:
            continue
        for i, (x, m) in enumerate(zip(q.p[key], q.m[key])):
            if m["grid"] is None or m["chart"]:
                continue
            m = dict(m)
            way = np.asarray(back(x[0].mean(0).astype(float)), float)
            way = way / max(np.linalg.norm(way), 1e-9)
            closed = False
            for axis in (0, 1):
                x, m, shut = turn(x, m, axis, way)
                turned, closed = turned + shut, closed or shut
            L = x[2] if m["L"] is None else m["L"]
            girth, long = (float(v) for v in sorted(L.max(0) - L.min(0)))
            now = dense[name]
            want = max(now, min(points / max(girth, 1e-6), most, LONG / max(long, 1e-6)))
            if want > now and (closed or girth < FLAT):
                m["L"] = (L * (want / now)).astype(np.float32)
                finer += 1
            q.p[key][i], q.m[key][i] = x, m
    print("rounds:", turned, "borders laid to the wall,", finer, "pieces with finer light", flush=True)


def read(f):
    b = open(f, "rb").read()
    n = struct.unpack("<I", b[12:16])[0]
    g, B = json.loads(b[20:20 + n]), b[28 + n:]

    def take(i):
        a = g["accessors"][i]
        c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
        return np.frombuffer(B, {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]], a["count"] * c, g["bufferViews"][a["bufferView"]].get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, c)

    for m in g["meshes"]:
        a = m["primitives"][0]["attributes"]
        yield m["name"], take(a["POSITION"]), take(a["NORMAL"]), take(a["TEXCOORD_1"])


def borders(room, light, say=print):
    """For each skin: pairs of corners at one place with one direction and two places in the light picture, and the ratio of their light."""
    A = np.load(light).astype(np.float32).mean(2)
    h, w = A.shape

    def at(u):
        x, y = u[:, 0] * w - .5, u[:, 1] * h - .5
        i, j = np.floor(x).astype(int), np.floor(y).astype(int)
        s, t = x - i, y - j
        g = lambda a, b: A[np.clip(b, 0, h - 1), np.clip(a, 0, w - 1)]
        return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t

    out = {}
    for name, P, N, U in read(room):
        _, r = np.unique(np.concatenate([np.round(P, 4), np.round(N, 2) + 0.], 1), axis=0, return_inverse=True)
        r, l = r.reshape(-1), at(U)
        o = np.lexsort((l, r))
        f = np.flatnonzero(np.r_[True, np.diff(r[o]) != 0])
        e = np.r_[f[1:], len(o)] - 1
        two = np.abs(U[o][f] - U[o][e]).max(1) > 1e-3
        if not two.any():
            continue
        lo, hi, p = l[o][f][two], l[o][e][two], P[o][f][two]
        k = (hi + .05) / (lo + .05)
        out[name] = k
        say(f"{name:12s} {len(k):6d} pairs, median {np.median(k):.2f}, 95 % under {np.percentile(k, 95):.2f}, over 1.5: {(k > 1.5).mean() * 100:.0f} %; worst", ", ".join(f"{p[i].round(2).tolist()} {lo[i]:.2f} to {hi[i]:.2f}" for i in np.argsort(-k)[:3]))
    return out


if __name__ == "__main__":
    borders(*sys.argv[1:3])
