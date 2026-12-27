"""Rounder shapes in a finished bake, without a new bake.

    python facets.py <bake.zip> <new.zip> --mesh "wax,pad,l-top@*" --sides 24 [--most 155000] [--least .0004] [--file room.glb] [--near x,z,metres]
    python facets.py <bake.zip> <new.zip> --mesh "wax" --normals 55
    python facets.py <bake.zip>                    only tells, for each mesh, how coarse it is
    python facets.py test

--sides    an edge that bends more than a circle of so many sides is halved, up to three times; the new corner lies on the curve that the normals of its two ends describe,
           or, on a rim, on the curve of the rim. Old corners stay where they are. Both pictures (skin and light) are read between the old corners, so light.npy stays as it is.
--around   x,z,metres or x,z,metres,height (nothing above that height): what stands so near this upright axis was turned on a lathe round it. Whole rings are halved, each new corner on the true circle; the profile stays.
           For dishes, plates, rims that lie flat and stands, also where the normals look straight up. May be given several times; touches nothing else, unless --near does
--least    leaves alone what lies less than so many metres beside the curve
--most     the room's largest number of triangles: the coarsest places come first, until it is reached
--upright  for stands, drums and vessels that stand upright: rounds the girth and leaves the profile as it is. Without it a tall straight side whose end normals are soft
           is drawn in like a waist, by centimetres; neither the count nor the room check shows that.
           Not for thin rims, rings and whatever is tilted: those go without it, in a step of their own
--near     only what lies within so many metres of the place x, z; may be given several times
--normals  new normals instead, weighted by area, over edges that bend less than so many degrees. Look at the table first: where "split" is 0 % the normals are smooth already,
           and a limit below the bend of the shape makes hard edges of soft ones
--file     room.glb if not said otherwise; far.glb is only touched when named

With --most the coarsest edges of the whole choice come first, also where one hardly sees them. Run it in steps then, the nearest things first, each step on the archive of the one before.
check.txt and count.txt go over as they are and still tell the old count: run count.py and room-check.mjs again and pack their texts.

Meshes are named as in the file, * stands for anything. All other files go into the new archive byte for byte. Its SHA-256 is written beside it.
"""
import argparse
import fnmatch
import hashlib
import io
import json
import struct
import sys
import zipfile
from pathlib import Path

import numpy as np

KIND = {5126: "<f4", 5125: "<u4", 5123: "<u2"}
WIDE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
angle = lambda a, b: np.degrees(np.arccos(np.clip((a * b).sum(-1), -1, 1)))


def read(b):
    n = struct.unpack("<I", b[12:16])[0]
    g, B = json.loads(b[20:20 + n]), b[28 + n:]

    def take(i):
        a = g["accessors"][i]
        v = g["bufferViews"][a["bufferView"]]
        if "byteStride" in v:
            raise SystemExit("facets.py: interleaved corners are not read")
        c = WIDE[a["type"]]
        return np.frombuffer(B, KIND[a["componentType"]], a["count"] * c, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, c).copy()

    out = []
    for m in g["meshes"]:
        if len(m["primitives"]) != 1:
            raise SystemExit(f"facets.py: {m['name']} has more than one piece")
        p = m["primitives"][0]
        out.append((m["name"], {k: take(i) for k, i in p["attributes"].items()}, take(p["indices"]).astype(np.int64).reshape(-1, 3)))
    return g, out


def write(g, meshes):
    """The same file with new arrays: names, nodes, materials and order stay."""
    g = json.loads(json.dumps(g))
    blob, views, access = bytearray(), [], []

    def put(a, target, kind, box=False):
        blob.extend(b"\0" * (-len(blob) % 4))
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, "target": target})
        blob.extend(a.tobytes())
        q = {"bufferView": len(views) - 1, "componentType": {"f4": 5126, "u4": 5125, "u2": 5123}[a.dtype.str[1:]], "count": len(a), "type": kind}
        if box:
            q["min"], q["max"] = a.min(0).tolist(), a.max(0).tolist()
        access.append(q)
        return len(access) - 1

    for m, (_, A, I) in zip(g["meshes"], meshes):
        p = m["primitives"][0]
        p["attributes"] = {k: put(v.astype("<f4"), 34962, f"VEC{v.shape[1]}", k == "POSITION") for k, v in A.items()}
        p["indices"] = put(I.reshape(-1).astype("<u2" if len(A["POSITION"]) < 65535 else "<u4"), 34963, "SCALAR")
    blob.extend(b"\0" * (-len(blob) % 4))
    g["bufferViews"], g["accessors"], g["buffers"] = views, access, [{"byteLength": len(blob)}]
    head = json.dumps(g, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    return struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(blob)) + struct.pack("<I4s", len(head), b"JSON") + head + struct.pack("<I4s", len(blob), b"BIN\0") + bytes(blob)


def weld(P):
    _, r = np.unique(np.round(P, 5), axis=0, return_inverse=True)
    return r.reshape(-1)


def edges(P, N, I, upright=False, around=()):
    """Every edge of the shape once, by the places of its ends: its middle on the curve, how far it bends, how far the straight line lies beside the curve."""
    r = weld(P)
    S = np.stack([I, np.roll(I, -1, 1)], 2).reshape(-1, 2)             # the sides of the triangles, corner numbers
    R = r[S]
    S = np.where((R[:, 0] > R[:, 1])[:, None], S[:, ::-1], S)
    key, of, many = np.unique(np.sort(R, 1), axis=0, return_inverse=True, return_counts=True)
    of, n = of.reshape(-1), len(key)
    at = np.zeros((r.max() + 1, 3))
    at[r] = P
    a, b = at[key[:, 0]], at[key[:, 1]]
    d = b - a
    first = np.zeros(n, np.int64)
    first[of] = np.arange(len(of))
    na, nb = N[S[first][:, 0]].astype(float), N[S[first][:, 1]].astype(float)
    apart = np.zeros(n)
    np.maximum.at(apart, of, np.maximum(angle(N[S[:, 0]], na[of]), angle(N[S[:, 1]], nb[of])))
    soft = (many == 2) & (apart < 8)
    long = np.linalg.norm(d, axis=1)
    if upright:                                                        # only round an upright axis: the tilt of the normals is left out, or a tall straight side is drawn in like a waist
        side = (np.abs(na[:, 1]) < .95) & (np.abs(nb[:, 1]) < .95)
        flat = lambda n: np.where(side[:, None], unit(n * [1, 0, 1]), n)
        na, nb = flat(na), flat(nb)
    ta, tb = d - (d * na).sum(1)[:, None] * na, d - (d * nb).sum(1)[:, None] * nb
    ta, tb = unit(ta), unit(tb)
    rim = np.flatnonzero(~soft & (long > 1e-7))                        # an open or hard edge follows the line it belongs to
    u = unit(d)
    ta[rim], tb[rim] = u[rim], u[rim]
    at_end = np.bincount(key[rim].reshape(-1), minlength=len(at))
    together = np.zeros(len(at), np.int64)
    np.add.at(together, key[rim, 0], key[rim, 1])
    np.add.at(together, key[rim, 1], key[rim, 0])
    for end, t in ((0, ta), (1, tb)):
        e = rim[at_end[key[rim, end]] == 2]
        v, w = key[e, end], key[e, 1 - end]
        on, off = at[w] - at[v], at[v] - at[together[v] - w]
        keep = (unit(on) * unit(off)).sum(1) > .5                      # a corner of more than 60 degrees stays a corner
        e, on, off = e[keep], on[keep], off[keep]
        size = lambda x: np.maximum((x * x).sum(1, keepdims=True), 1e-12)
        t[e] = unit(on / size(on) + off / size(off)) * (1 if end == 0 else -1)
    bend = angle(ta, tb)
    move = (ta - tb) * long[:, None] / 8
    for x, z, m, *high in around:                                      # turned on a lathe round this axis: the true circle, for whole rings alike
        p, q = a - [x, 0, z], b - [x, 0, z]
        rp, rq = np.hypot(p[:, 0], p[:, 2]), np.hypot(q[:, 0], q[:, 2])
        here = (rp < m) & (rq < m) & (np.maximum(a[:, 1], b[:, 1]) < (high[0] if high else 1e9))
        true = lambda n, p, r: np.abs(n[:, 0] * p[:, 2] - n[:, 2] * p[:, 0]) < .12 * np.maximum(r, 1e-9)
        step = np.arctan2(p[:, 0] * q[:, 2] - p[:, 2] * q[:, 0], p[:, 0] * q[:, 0] + p[:, 2] * q[:, 2])
        good = here & (np.minimum(rp, rq) > .004) & (np.abs(step) < 1.1) & true(na, p, rp) & true(nb, q, rq)
        half = np.arctan2(p[:, 2], p[:, 0]) + step / 2
        to = np.stack([x + (rp + rq) / 2 * np.cos(half), (a[:, 1] + b[:, 1]) / 2, z + (rp + rq) / 2 * np.sin(half)], 1)
        bend = np.where(here, np.where(good, np.degrees(np.abs(step)), 0), bend)
        move = np.where(here[:, None], np.where(good[:, None], to - (a + b) / 2, 0), move)
    ok = (bend < 150) & (many <= 2)
    bend, move = np.where(ok, bend, 0), np.where(ok[:, None], move, 0)
    return of.reshape(-1, 3), (a + b) / 2 + move, bend, np.linalg.norm(move, axis=1), apart, many


def sides_of(I):
    """The sides of the triangles by corner number, and for each one that two triangles share its fellow, as triangle * 3 + side."""
    side, back = np.unique(np.sort(np.stack([I, np.roll(I, -1, 1)], 2), 2).reshape(-1, 2), axis=0, return_inverse=True)
    back = back.reshape(-1)
    order = np.argsort(back, kind="stable")
    n = np.bincount(back)
    start = np.r_[0, np.cumsum(n)[:-1]]
    two = np.flatnonzero(n == 2)
    x, y = order[start[two]], order[start[two] + 1]
    return side, back.reshape(-1, 3), x, y


def strips(P, I, cut, x, y):
    """Pairs of triangles that make up a strip across the bend: cut are the side they share and two sides that face each other."""
    i, t, j, v = x // 3, x % 3, y // 3, y % 3
    on = lambda k, q: cut[k, q % 3]
    a, b = I[i, t], I[i, (t + 1) % 3]
    ok = (cut[i].sum(1) == 2) & (cut[j].sum(1) == 2) & on(i, t) & on(j, v) & (I[j, v] == b) & (I[j, (v + 1) % 3] == a)
    ok &= (on(i, t + 1) & on(j, v + 1)) | (on(i, t + 2) & on(j, v + 2))
    long = lambda k, q: np.linalg.norm(P[I[k, (q + 1) % 3]] - P[I[k, q % 3]], axis=1)
    d = long(i, t)
    ok &= (d > np.where(on(i, t + 1), long(i, t + 1), long(i, t + 2))) & (d > np.where(on(j, v + 1), long(j, v + 1), long(j, v + 2)))
    return i[ok], t[ok], j[ok], v[ok]


def halve(A, I, of, mid, want, sides=None, only_count=False):
    """Halves the wanted edges. Two triangles that make up a strip across the bend become two strips, four triangles instead of six."""
    P, N = A["POSITION"], A["NORMAL"]
    cut = want[of]
    side, back, x, y = sides or sides_of(I)
    i, t, j, v = strips(P, I, cut, x, y)
    if only_count:
        return len(I) + int(cut.sum()) - 2 * len(i)
    if not cut.any():
        return A, I
    done = np.zeros(len(I), bool)
    done[i] = done[j] = True
    whole = np.zeros(len(side), bool)
    whole[back[i, t]] = True                                           # the side that a strip had across is gone
    split = np.zeros(len(side), bool)
    split[back[cut]] = True
    split &= ~whole
    here = np.zeros((len(side), 3))
    here[back.reshape(-1)] = mid[of.reshape(-1)]
    s = np.flatnonzero(split)
    number = np.full(len(side), -1)
    number[s] = len(P) + np.arange(len(s))
    a, b = side[s].T
    B = {}
    for k, q in A.items():
        more = here[s] if k == "POSITION" else unit(N[a].astype(float) + N[b]) if k == "NORMAL" else (q[a].astype(float) + q[b]) / 2
        B[k] = np.concatenate([q, more.astype(q.dtype)])
    m = number[back]
    at = lambda k, q: I[k, q % 3]
    new = lambda k, q: m[k, q % 3]
    out = [I[~(done | cut.any(1))]]
    put = lambda *f: out.append(np.concatenate([np.stack(q, 1) for q in f]))
    first = cut[i, (t + 1) % 3]
    for f in (True, False):
        g = first == f
        k, p, l, q = i[g], t[g], j[g], v[g]
        a, b, c, e = at(k, p), at(k, p + 1), at(k, p + 2), at(l, q + 2)
        if f:                                                          # around a, e, b, c the cut sides are a-e and b-c
            r, w = new(l, q + 1), new(k, p + 1)
            put((a, r, w), (a, w, c), (r, e, b), (r, b, w))
        else:                                                          # e-b and c-a
            r, w = new(l, q + 2), new(k, p + 2)
            put((a, e, r), (a, r, w), (w, r, b), (w, b, c))
    n = np.where(done, 0, cut.sum(1))
    k = np.flatnonzero(n == 3)
    a, b, c, d, e, f = I[k, 0], I[k, 1], I[k, 2], m[k, 0], m[k, 1], m[k, 2]
    put((a, d, f), (d, b, e), (f, e, c), (d, e, f))
    k = np.flatnonzero(n == 1)
    q = np.argmax(cut[k], 1)
    put((at(k, q), new(k, q), at(k, q + 2)), (new(k, q), at(k, q + 1), at(k, q + 2)))
    k = np.flatnonzero(n == 2)
    q = np.argmin(cut[k], 1)                                           # this side is whole
    r, w = new(k, q + 1), new(k, q + 2)
    put((at(k, q), at(k, q + 1), r), (at(k, q), r, w), (w, r, at(k, q + 2)))
    return B, np.concatenate(out)


def smooth(A, I, limit):
    P = A["POSITION"].astype(float)
    F = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    U, r = unit(F), weld(P)
    corner = r[I].reshape(-1)
    order = np.argsort(corner, kind="stable")
    cuts = np.flatnonzero(np.diff(corner[order])) + 1
    out = np.zeros((len(corner), 3))
    c = np.cos(np.radians(limit))
    for g in np.split(order, cuts):
        f = g // 3
        out[g] = (U[f] @ U[f].T >= c) @ F[f]
    out = unit(out)
    old = A["NORMAL"][I.reshape(-1)]
    out = np.where((np.linalg.norm(out, axis=1) < .5)[:, None], old, out)
    q = np.concatenate([I.reshape(-1, 1), np.round(out, 3)], 1)
    _, first, back = np.unique(q, axis=0, return_index=True, return_inverse=True)
    v = I.reshape(-1)[first]
    return {k: (out[first].astype(a.dtype) if k == "NORMAL" else a[v]) for k, a in A.items()}, back.reshape(-1, 3)


def close(P, I, near):
    if callable(near):                                                 # a room's own choice of triangles: near(P, I) gives yes or no for each
        return near(P, I)
    if not near:
        return np.ones(len(I), bool)
    c = P[I].mean(1)
    return np.any([(np.hypot(c[:, 0] - x, c[:, 2] - z) < m) & (c[:, 1] < (high[0] if high else 1e9)) for x, z, m, *high in near], 0)


def rounder(meshes, chosen, sides, least=.0004, most=None, near=(), say=print, upright=False, around=()):
    meshes = [list(m) for m in meshes]
    for turn in range(3):
        E, off = {}, []
        for i, (name, A, I) in enumerate(meshes):
            if name not in chosen:
                continue
            of, mid, bend, beside, *_ = edges(A["POSITION"], A["NORMAL"], I, upright, around)
            here = np.zeros(len(bend), bool)
            here[of[close(A["POSITION"], I, near or around)]] = True
            E[i] = (of, mid, np.where((bend > 360 / sides * 1.02) & (beside > least) & here, beside, 0), sides_of(I))
            off.append(E[i][2][E[i][2] > 0])
        off = np.sort(np.concatenate(off))[::-1] if off else np.array([])
        if not len(off):
            break
        rest = sum(len(m[2]) for i, m in enumerate(meshes) if i not in E)
        size = lambda q: sum(len(m[2]) for m in q)

        def count(k):
            return rest + sum(halve(meshes[i][1], meshes[i][2], of, mid, b >= off[k - 1], s, True) for i, (of, mid, b, s) in E.items())

        lo, hi = 0, len(off)
        if most is None or count(hi) <= most:
            lo = hi
        while lo < hi:
            k = (lo + hi + 1) // 2
            lo, hi = (k, hi) if count(k) <= most else (lo, k - 1)
        if not lo:
            break
        line = off[lo - 1]
        best = [[m[0], *halve(m[1], m[2], *E[i][:2], E[i][2] >= line, E[i][3])] if i in E else m for i, m in enumerate(meshes)]
        meshes = best
        say(f"pass {turn + 1}: {lo} of {len(off)} edges halved, those that lie {off[lo - 1] * 1000:.2f} to {off[0] * 1000:.2f} mm beside their curve; {size(meshes)} triangles")
        if lo < len(off):
            break
    return [tuple(m) for m in meshes]


def table(meshes, say=print):
    for name, A, I in meshes:
        _, _, bend, beside, apart, many = edges(A["POSITION"], A["NORMAL"], I)
        s = (bend > 5)
        say(f"{name:14s} {len(I):6d} triangles" + (f"; {s.sum()} edges bend, half of them more than {np.median(bend[s]):.0f} degrees; the worst tenth lies {np.percentile(beside[s], 90) * 1000:.1f} mm beside its curve" if s.any() else "") + f"; split normals on {((apart > 8) & (many == 2)).mean() * 100:.0f} % of the edges")


def test():
    def disc(n, high=.1, r=.3):
        a = np.arange(n + 1) / n * 2 * np.pi
        c, s = np.cos(a) * r, np.sin(a) * r
        ring = lambda y: np.stack([c, 0 * c + y, s], 1)
        out = np.stack([c / r, 0 * c, s / r], 1)
        P = np.concatenate([ring(0), ring(high), ring(high), [[0, high, 0]]])
        N = np.concatenate([out, out, np.tile([0, 1, 0], (n + 2, 1))])
        U = np.concatenate([np.stack([a * r, 0 * a], 1), np.stack([a * r, 0 * a + high], 1), np.stack([c, s], 1), [[0, 0]]])
        i = np.arange(n)
        m = n + 1
        I = np.concatenate([np.stack([i, i + m, i + 1], 1), np.stack([i + 1, i + m, i + m + 1], 1), np.stack([i + 2 * m, np.full(n, 3 * m), i + 1 + 2 * m], 1)])
        return dict(POSITION=P.astype("<f4"), NORMAL=N.astype("<f4"), TEXCOORD_0=U.astype("<f4"), TEXCOORD_1=U.astype("<f4")), I

    quiet = lambda *_: None
    A, I = disc(14)
    [(_, B, J)] = rounder([("a", A, I)], {"a"}, 28, say=quiet)
    assert len(J) == 14 * 4 + 14 * 2, len(J)                           # strips doubled, the top's wedges halved
    assert np.array_equal(B["POSITION"][:len(A["POSITION"])], A["POSITION"])
    r = np.hypot(*B["POSITION"][:, [0, 2]].T)
    assert abs(r[r > .1] - .3).max() < .0003, r[r > .1].min()
    open_ = lambda P, I: (np.unique(np.sort(weld(P)[np.stack([I, np.roll(I, -1, 1)], 2).reshape(-1, 2)], 1), axis=0, return_counts=True)[1] == 1).sum()
    assert open_(B["POSITION"], J) == 28 and open_(A["POSITION"], I) == 14      # only the lower rim is open, and has no gaps
    face = lambda P, I: np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    assert ((face(B["POSITION"], J) * B["NORMAL"][J].mean(1)).sum(1) > 0).all() == ((face(A["POSITION"], I) * A["NORMAL"][I].mean(1)).sum(1) > 0).all()
    side = B["NORMAL"][:, 1] < .5
    a = np.arctan2(B["POSITION"][side][:, 2], B["POSITION"][side][:, 0]) % (2 * np.pi)
    d = np.abs(a * .3 - B["TEXCOORD_1"][side][:, 0])
    assert np.minimum(d, abs(d - .6 * np.pi)).max() < 1e-5             # skin and light are read at the same places as before
    lying = {**A, "NORMAL": A["NORMAL"].copy()}
    lying["NORMAL"][15:30] = [0, 1, 0]                                 # the upper edge looks straight up, as on a rim that lies flat
    one = lambda **k: rounder([("a", lying, I)], {"a"}, 28, say=quiet, **k)[0]
    out = lambda P: np.hypot(*P[:, [0, 2]].T)[(P[:, 1] > .099) & (np.hypot(*P[:, [0, 2]].T) > .1)].min()
    _, B, J = one(around=[(0, 0, .5)])
    assert out(B["POSITION"]) > .2999 and len(J) == 14 * 6 and open_(B["POSITION"], J) == 28, (out(B["POSITION"]), len(J))
    assert len(rounder([("a", lying, I)], {"a"}, 28, say=quiet, around=[(5, 0, .5)])[0][2]) == len(I) == len(one(around=[(0, 0, .5, .01)])[2])
    m = 15
    T = {**A, "NORMAL": A["NORMAL"].copy()}                            # a tall shaft with soft ends: they flare, so the normals look up below and down above
    T["POSITION"] = A["POSITION"] * np.array([1, 9, 1], "<f4")
    T["NORMAL"][:m, 1], T["NORMAL"][m:2 * m, 1] = .6, -.6
    T["NORMAL"] = unit(T["NORMAL"]).astype("<f4")
    girth = lambda up: min(np.hypot(*q[:, [0, 2]].T)[(q[:, 1] > .1) & (q[:, 1] < .8)].min(initial=.3) for _, B, _ in rounder([("a", T, I)], {"a"}, 28, say=quiet, upright=up) for q in [B["POSITION"]])
    assert girth(False) < .28 and girth(True) > .295, (girth(False), girth(True))
    [(_, _, K)] = rounder([("a", A, I)], {"a"}, 28, most=len(I) + 20, say=quiet)
    assert len(K) <= len(I) + 20
    flat = {**A, "NORMAL": np.tile(np.array([[0, 0, 1]], "<f4"), (len(A["NORMAL"]), 1))}
    C, K = smooth(flat, I, 50)
    side = np.abs(C["NORMAL"][:, 1]) < .5
    assert angle(np.abs(C["NORMAL"][side]), np.abs(unit(C["POSITION"][side] * [1, 0, 1]))).max() < 8 and (np.abs(C["NORMAL"][~side][:, 1]) > .99).all()
    b = np.array([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], "<f4")
    q = dict(POSITION=b, NORMAL=np.tile(np.array([[0, 0, 1]], "<f4"), (4, 1)), TEXCOORD_0=b[:, :2], TEXCOORD_1=b[:, :2])
    assert len(rounder([("b", q, np.array([[0, 1, 2], [0, 2, 3]]))], {"b"}, 60, say=quiet)[0][2]) == 2        # a flat square stays
    g = {"meshes": [{"name": "a", "primitives": [{"attributes": {}, "indices": 0}]}]}
    [(n, D, K)] = read(write(g, [("a", B, J)]))[1]
    assert n == "a" and np.array_equal(K, J) and all(np.array_equal(D[k], B[k]) for k in B)
    print("facets.py: a stand of 14 sides gets 28, its rim stays closed, corners, normals and both pictures stay in place, a tall shaft gets no waist with --upright, a lying rim is round with --around, a flat square stays flat")


def main():
    if sys.argv[1:] == ["test"]:
        return test()
    a = argparse.ArgumentParser()
    a.add_argument("bake"), a.add_argument("new", nargs="?")
    a.add_argument("--mesh", default=""), a.add_argument("--file", default="room.glb"), a.add_argument("--near", action="append", default=[]), a.add_argument("--around", action="append", default=[])
    a.add_argument("--sides", type=int), a.add_argument("--most", type=int), a.add_argument("--least", type=float, default=.0004), a.add_argument("--normals", type=float), a.add_argument("--upright", action="store_true")
    a = a.parse_args()
    with zipfile.ZipFile(a.bake) as z:
        inside = next(n for n in z.namelist() if n.split("/")[-1] == a.file)
        g, meshes = read(z.read(inside))
        if not a.new:
            return table(meshes)
        if Path(a.new).exists():
            raise SystemExit(f"{a.new} is there already and stays as it is")
        chosen = {n for n, *_ in meshes if any(fnmatch.fnmatchcase(n, q.strip()) for q in a.mesh.split(","))}
        if not chosen or not (a.sides or a.normals):
            raise SystemExit("no such mesh, or neither --sides nor --normals; the meshes: " + " ".join(n for n, *_ in meshes))
        was = {n: len(I) for n, _, I in meshes}
        if a.normals:
            meshes = [(n, *smooth(A, I, a.normals)) if n in chosen else (n, A, I) for n, A, I in meshes]
        if a.sides:
            meshes = rounder(meshes, chosen, a.sides, a.least, a.most, [[float(v) for v in q.split(",")] for q in a.near], upright=a.upright, around=[[float(v) for v in q.split(",")] for q in a.around])
        b = write(g, meshes)
        with zipfile.ZipFile(a.new, "w", zipfile.ZIP_DEFLATED) as k:
            for i in z.infolist():
                k.writestr(i, b if i.filename == inside else z.read(i), compress_type=i.compress_type)
    for n, _, I in meshes:
        if n in chosen:
            print(f"{n}: {was[n]} triangles before, {len(I)} now")
    print(f"{a.file}: {sum(was.values())} triangles before, {sum(len(m[2]) for m in meshes)} now")
    s = hashlib.sha256(Path(a.new).read_bytes()).hexdigest()
    Path(a.new + ".sha256").write_text(f"{s}  {Path(a.new).name}\n", encoding="utf-8", newline="\n")
    print(Path(a.new).name, s)


if __name__ == "__main__":
    main()
