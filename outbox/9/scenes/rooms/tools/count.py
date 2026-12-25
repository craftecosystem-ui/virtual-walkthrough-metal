import json
import math
import struct
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

KIND = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def read(path):
    b = Path(path).read_bytes()
    n = struct.unpack("<I", b[12:16])[0]
    g, bin_ = json.loads(b[20:20 + n]), b[28 + n:]
    if any("bufferView" not in a or "sparse" in a for a in g["accessors"]) or g.get("extensionsRequired"):
        raise SystemExit(f"{path}: packed or sparse, count the file as the tools wrote it")

    def get(i):
        a = g["accessors"][i]
        v, t, w = g["bufferViews"][a["bufferView"]], np.dtype(KIND[a["componentType"]]), WIDE[a["type"]]
        at, step = v.get("byteOffset", 0) + a.get("byteOffset", 0), v.get("byteStride") or t.itemsize * w
        return np.ndarray((a["count"], w), t, bin_, at, (step, t.itemsize)).copy()

    out = []

    def walk(i, M):
        q = g["nodes"][i]
        m = np.eye(4)
        if "matrix" in q:
            m = np.array(q["matrix"], float).reshape(4, 4).T
        else:
            x, y, z, w = q.get("rotation", [0, 0, 0, 1])
            R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
            m[:3, :3], m[:3, 3] = R * np.array(q.get("scale", [1, 1, 1])), q.get("translation", [0, 0, 0])
        M = M @ m
        if "mesh" in q:
            for p in g["meshes"][q["mesh"]]["primitives"]:
                P = get(p["attributes"]["POSITION"]).astype(float) @ M[:3, :3].T + M[:3, 3]
                I = get(p["indices"]).astype(np.int64).reshape(-1, 3) if "indices" in p else np.arange(len(P)).reshape(-1, 3)
                out.append((q.get("name") or g["meshes"][q["mesh"]].get("name", "?"), P, I))
        for c in q.get("children", []):
            walk(c, M)

    for i in g["scenes"][g.get("scene", 0)]["nodes"]:
        walk(i, np.eye(4))
    return out


def join(meshes, tol=2e-5):
    P = np.concatenate([m[1] for m in meshes])
    at = np.cumsum([0] + [len(m[1]) for m in meshes])
    I = np.concatenate([m[2] + a for m, a in zip(meshes, at)])
    who = np.repeat(np.arange(len(meshes)), [len(m[2]) for m in meshes])
    _, first, back = np.unique(np.round(P / tol).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    I = back.reshape(-1)[I]
    ok = (I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])
    return P[first], I[ok], who[ok]


def joints(P, I, who, off=2e-4, end=1e-3):
    E = np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1)
    w = np.tile(who, 3)
    k, first, n = np.unique(E[:, 0] * len(P) + E[:, 1], return_index=True, return_counts=True)
    rim, w = E[first[n == 1]], w[first[n == 1]]
    if not len(rim):
        return []
    v = np.unique(rim)
    tree = cKDTree(P[v])
    A, B = P[rim[:, 0]], P[rim[:, 1]]
    L = np.linalg.norm(B - A, axis=1)
    out = []
    for i in np.flatnonzero(L > 2 * end):
        near = v[tree.query_ball_point((A[i] + B[i]) / 2, L[i] / 2)]
        if len(near) < 3:
            continue
        d = (B[i] - A[i]) / L[i]
        t = (P[near] - A[i]) @ d
        h = np.linalg.norm(P[near] - A[i] - t[:, None] * d, axis=1)
        for j in np.flatnonzero((t > end) & (t < L[i] - end) & (h < off)):
            out.append((w[i], P[near[j]]))
    return out


def needles(P, I, high=2e-3, slim=30):
    v = P[I]
    a = np.linalg.norm(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]), axis=1)
    l = np.linalg.norm(v - np.roll(v, 1, 1), axis=2).max(1)
    return np.flatnonzero((a / l < high) & (l * l / np.maximum(a, 1e-12) > slim))


def plane(P, I, gap=5e-3, cell=.5, step=.10, most=400000):
    v = P[I]
    n = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])
    a = np.linalg.norm(n, axis=1) / 2
    n /= np.maximum(2 * a, 1e-15)[:, None]
    rng = np.random.default_rng(1)
    k = 1 + np.floor(a / step ** 2).astype(int)
    k = np.minimum(k, 2000)
    if k.sum() > most:
        k = np.maximum(1, (k * most / k.sum()).astype(int))
    own = np.repeat(np.arange(len(I)), k)
    s = rng.random((len(own), 2))
    s = np.where((s.sum(1) > 1)[:, None], 1 - s, s) * .98 + .0066
    p = v[own, 0] + s[:, :1] * (v[own, 1] - v[own, 0]) + s[:, 1:] * (v[own, 2] - v[own, 0])
    lo, hi = np.floor((v.min(1) - gap) / cell).astype(int), np.floor((v.max(1) + gap) / cell).astype(int)
    base = lo.min(0)
    size = hi.max(0) - base + 1
    key = lambda c: ((c - base) * [size[1] * size[2], size[2], 1]).sum(-1)
    box = {}
    for i in range(len(I)):
        x, y, z = (np.arange(lo[i, j], hi[i, j] + 1) for j in range(3))
        c = np.stack(np.meshgrid(x, y, z, indexing="ij"), -1).reshape(-1, 3)
        if len(c) > 8:
            c = c[np.abs((c * cell + cell / 2 - v[i, 0]) @ n[i]) < cell * .87 + gap]
        for q in key(c):
            box.setdefault(int(q), []).append(i)
    ks = key(np.floor(p / cell).astype(int))
    o = np.argsort(ks, kind="stable")
    cut = np.flatnonzero(np.r_[True, np.diff(ks[o]) > 0, True])
    hit = []
    for a0, b0 in zip(cut[:-1], cut[1:]):
        t = np.array(box.get(int(ks[o[a0]]), []), int)
        for a1 in range(a0, b0, 256):
            r = o[a1:min(b0, a1 + 256)]
            if len(t) < 2:
                continue
            q = p[r][:, None] - v[t, 0][None]
            near = (np.abs(np.einsum("ijk,jk->ij", q, n[t])) < gap) & (n[own[r]] @ n[t].T > .9995) & (own[r][:, None] != t[None])
            x, y = np.nonzero(near)
            if not len(x):
                continue
            tt, d = t[y], q[x, y]
            e1, e2 = v[tt, 1] - v[tt, 0], v[tt, 2] - v[tt, 0]
            c11, c12, c22 = (e1 * e1).sum(1), (e1 * e2).sum(1), (e2 * e2).sum(1)
            d1, d2 = (d * e1).sum(1), (d * e2).sum(1)
            m = np.maximum(c11 * c22 - c12 ** 2, 1e-18)
            u, w = (c22 * d1 - c12 * d2) / m, (c11 * d2 - c12 * d1) / m
            ok = (u > 1e-3) & (w > 1e-3) & (u + w < 1 - 1e-3)
            ok &= ~(I[own[r[x]]][:, :, None] == I[tt][:, None, :]).any((1, 2))
            hit += list(zip(own[r[x[ok]]], tt[ok], p[r[x[ok]]]))
    return hit


def view(meshes, C, s, tall=1080):
    e = np.array(s.get("eye", [0, 0, 0]), float)
    if "from" in s:
        a = math.radians(s["from"][0])
        e = np.array([C[0] + s["from"][1] * math.sin(a), s.get("high", 1.62), C[1] - s["from"][1] * math.cos(a)])
    if "az" in s:
        a, b = math.radians(s["az"]), math.radians(s["pitch"])
        z = np.array([math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)])
    else:
        z = np.array(s["at"], float) - e
        z /= np.linalg.norm(z)
    x = np.cross(z, [0, 1, 0])
    x /= np.linalg.norm(x)
    y = np.cross(x, z)
    w, h = s.get("size", [1280, 720])
    f = 1 / math.tan(math.radians(s.get("fov", 90)) / 2)
    seen = draws = small = 0
    for _, P, I in meshes:
        q = (P - e) @ np.stack([x, y, z], 1)
        c = np.stack([q[:, 0] * f, q[:, 1] * f * w / h], 1)
        v, d = c[I], q[I][:, :, 2]
        out = (d < .05).all(1) | (v[:, :, 0] > d).all(1) | (v[:, :, 0] < -d).all(1) | (v[:, :, 1] > d).all(1) | (v[:, :, 1] < -d).all(1)
        n = int((~out).sum())
        seen, draws = seen + n, draws + (n > 0)
        k = ~out & (d > .05).all(1)
        r = v[k] / d[k][:, :, None] * [tall * w / h / 2, tall / 2]
        a, b = r[:, 1] - r[:, 0], r[:, 2] - r[:, 0]
        small += int((np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / 2 < 4).sum())
    return seen, draws, small


def where(points, k=4):
    c = {}
    for p in points:
        q = tuple(np.round(p, 0).astype(int).tolist())
        c[q] = c.get(q, 0) + 1
    return "; ".join(f"{', '.join(map(str, a))} ({n})" for a, n in sorted(c.items(), key=lambda q: -q[1])[:k])


def tell(folder, job=None):
    out, meshes = [], read(folder / "room.glb")
    P, I, who = join(meshes)
    name = [m[0] for m in meshes]
    by = lambda w: ", ".join(f"{name[k]} {n}" for k, n in sorted(zip(*np.unique(w, return_counts=True)), key=lambda q: -q[1])[:6])
    j = joints(P, I, who)
    out.append(f"T-joints: {len(j)}" + (f" ({by([q[0] for q in j])}) near {where([q[1] for q in j])}" if j else ""))
    s = needles(P, I)
    out.append(f"needle faces: {len(s)} of {len(I)}" + (f" ({by(who[s])}) near {where(P[I[s]].mean(1))}" if len(s) else ""))
    h = plane(P, I)
    out.append(f"faces in one plane, closer than 5 mm: {len({(min(a, b), max(a, b)) for a, b, _ in h})} pairs" + (f" ({by(who[[q[0] for q in h]])}) near {where([q[2] for q in h])}" if h else ""))
    lists = []
    for what in ("room", "middle", "far"):
        f = folder / f"{what}.glb"
        lists.append(f"{what} {sum(len(m[2]) for m in read(f)):,}" if f.exists() else f"{what} missing")
    out.append("lists by distance: " + ", ".join(lists))
    if job:
        mid = read(folder / "middle.glb") if (folder / "middle.glb").exists() else None
        info = next((f for f in (folder.parent / "info.json", folder.parents[1] / "shapes" / folder.name / "info.json") if f.exists()), None)
        centre = json.loads(info.read_text(encoding="utf-8")).get("centre") if info else None
        for v in job.get("shots", []):
            if "from" in v and centre is None:
                out.append(f"view {v['name']}: not counted, no centre in info.json")
                continue
            n, d, k = view(meshes, centre, v)
            out.append(f"view {v['name']}: {n:,} triangles, {d} draws, {k / max(1, n):.0%} of them smaller than 4 points at 1080 lines (walls hide nothing in this count)")
            if mid:
                n, d, k = view(mid, centre, v)
                out.append(f"  the same view all from the middle list: {n:,} triangles, {d} draws, {k / max(1, n):.0%} smaller than 4 points")
    return out


def proof():
    P = np.array([[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 2, 0], [2, 1, 0], [4, 0, 0], [4, 2, 0]], float)
    good = np.array([[0, 1, 4], [0, 4, 3], [4, 2, 3], [1, 5, 4], [4, 5, 6], [4, 6, 2]])
    bad = np.array([[0, 1, 2], [0, 2, 3], [1, 5, 4], [4, 5, 6], [4, 6, 2]])
    w = lambda I: np.zeros(len(I), int)
    thin = np.array([[0, 0, 0], [1, 0, 0], [.5, .001, 0]], float)
    flat = np.concatenate([P[:4], P[:4] * .5 + [.3, .3, .002]])
    two = np.array([[0, 1, 2], [0, 2, 3], [4, 5, 6], [4, 6, 7]])
    apart = flat + np.repeat([[0, 0, 0], [0, 0, .01]], 4, 0)
    got = [len(joints(P, good, w(good))), len(joints(P, bad, w(bad))), len(needles(P, good)), len(needles(thin, np.array([[0, 1, 2]]))), len(plane(apart, two)), len(plane(flat, two))]
    if not (got[0] == got[2] == got[4] == 0 and got[1] and got[3] and got[5]):
        raise SystemExit(f"the count does not see its own faults: {got}")
    print("the count sees a T-joint, a needle and two faces in one plane", got)


if __name__ == "__main__":
    proof()
    if len(sys.argv) > 1:
        d = Path(sys.argv[1]).resolve()
        lines = tell(d, json.loads(Path(sys.argv[2]).read_text(encoding="utf-8")) if len(sys.argv) > 2 else None)
        (d / "count.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
        print("\n".join(lines))
