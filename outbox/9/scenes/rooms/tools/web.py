import json
import math
import struct
import time
from pathlib import Path

import numpy as np

from form import BELLS, PLAN, ROOMS
from solid import faces

unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def pick(P, N, tol, ang):
    n = len(P)
    if n <= 2:
        return np.arange(n)
    d = np.linalg.norm(np.diff(P, axis=0), axis=2)
    s = np.r_[0, np.cumsum(d.max(1))]
    if s[-1] <= 0:
        return np.array([0, n - 1])
    c = math.cos(ang)

    def ok(i, j):
        t = ((s[i + 1:j] - s[i]) / max(s[j] - s[i], 1e-12))[:, None, None]
        Q = P[i] + (P[j] - P[i]) * t
        if np.abs(P[i + 1:j] - Q).max() > tol and np.linalg.norm(P[i + 1:j] - Q, axis=2).max() > tol:
            return False
        if ang < 3 and (np.einsum("ijk,ijk->ij", unit(N[i] + (N[j] - N[i]) * t), N[i + 1:j]).min() < c or np.einsum("jk,jk->j", N[i], N[j]).min() < -.2):
            return False
        return True

    keep = [0]
    while keep[-1] < n - 1:
        i = keep[-1]
        lo, step = i + 1, 1
        while lo + step < n and ok(i, lo + step):
            lo += step
            step *= 2
        while step >= 1:
            if lo + step < n and ok(i, lo + step):
                lo += step
            step //= 2
        keep.append(min(lo, n - 1))
    return np.array(keep)


def thin(q, m, tol, ang):
    P, N, T, I = q
    L = m["L"] if m["L"] is not None else T
    if m["grid"] is None:
        return P, N, T, L, I
    r, c = m["grid"]
    G, H = P.reshape(r, c, 3).astype(np.float64), N.reshape(r, c, 3).astype(np.float64)
    few = np.unique(np.linspace(0, c - 1, min(c, 40)).round().astype(int))
    a = pick(G[:, few], H[:, few], tol, ang)
    b = pick(G[a].transpose(1, 0, 2), H[a].transpose(1, 0, 2), tol, ang)
    g = lambda v, k: v.reshape(r, c, k)[np.ix_(a, b)].reshape(-1, k)
    P, N, T, L = g(P, 3), g(N, 3), g(T, 2), g(L, 2)
    I = faces(len(a), len(b))
    v = P[I]
    n = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])
    keep = np.linalg.norm(n, axis=1) > 1e-9
    I, n = I[keep], n[keep]
    flip = np.einsum("ij,ij->i", n, N[I].mean(1)) < 0
    return P, N, T, L, np.where(flip[:, None], I[:, ::-1], I)


def level(rules, name, skin, default):
    for k, v in rules:
        if name.startswith(k) or skin == k:
            return v
    return default


def pack(charts, size, pad=2):
    names = list(charts)

    def lay(k):
        box = []
        for n in names:
            lo, hi, dens = charts[n]
            w, h = np.maximum(np.ceil((hi - lo) * dens * k), 2).astype(int) + 2 * pad
            box.append((n, int(max(w, h)), int(min(w, h)), h > w))
        box.sort(key=lambda b: (-b[2], -b[1]))
        shelves, at, y = [], {}, 0
        for n, w, h, turn in box:
            if w > size:
                return None
            for s in shelves:
                if s[2] + w <= size and h <= s[1]:
                    at[n] = (s[2], s[0], w, h, turn)
                    s[2] += w
                    break
            else:
                if y + h > size:
                    return None
                shelves.append([y, h, w])
                at[n] = (0, y, w, h, turn)
                y += h
        return at

    lo, hi = .05, 8.0
    for _ in range(24):
        m = math.sqrt(lo * hi)
        if lay(m) is None:
            hi = m
        else:
            lo = m
    return lay(lo), lo


def light(L, chart, box, size, pad=2):
    lo, hi, _ = chart
    x, y, w, h, turn = box
    t = (L - lo) / np.maximum(hi - lo, 1e-9)
    if turn:
        t = t[:, ::-1]
    # edge to edge of the chart's own points: a strip one point wide then still holds the middles of its points, and the bake gives it light
    inner = np.array([w, h]) - 2 * pad
    # a narrow chart lies a little to one side: a bar with twice as many sides as the chart has points would have an edge on the middle of every point, and no face would hold one
    t = np.where(inner <= 12, .0353 + t * .9542, t)
    return ((np.array([x, y]) + pad + t * inner) / size).astype(np.float32)


def glb(path, meshes):
    blob, views, access, out, nodes, mats = bytearray(), [], [], [], [], []

    def put(a, target, kind, box=False):
        while len(blob) % 4:
            blob.append(0)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, "target": target})
        blob.extend(a.tobytes())
        q = {"bufferView": len(views) - 1, "componentType": {"float32": 5126, "uint32": 5125, "uint16": 5123}[str(a.dtype)], "count": len(a) if a.ndim > 1 else a.size, "type": kind}
        if box:
            q["min"], q["max"] = a.min(0).tolist(), a.max(0).tolist()
        access.append(q)
        return len(access) - 1

    for name, (skin, P, N, T, L, I) in meshes.items():
        if skin not in mats:
            mats.append(skin)
        P, N, T, L, I = P.astype(np.float32), unit(N).astype(np.float32), T.astype(np.float32), L.astype(np.float32), I.reshape(-1)
        prim = {"attributes": {"POSITION": put(P, 34962, "VEC3", True), "NORMAL": put(N, 34962, "VEC3"), "TEXCOORD_0": put(T, 34962, "VEC2"), "TEXCOORD_1": put(L, 34962, "VEC2")}, "indices": put(I.astype(np.uint16) if len(P) < 65535 else I.astype(np.uint32), 34963, "SCALAR"), "material": mats.index(skin)}
        out.append({"name": name, "primitives": [prim]})
        nodes.append({"name": name, "mesh": len(out) - 1})
    g = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": out, "materials": [{"name": s, "pbrMetallicRoughness": {}} for s in mats], "buffers": [{"byteLength": len(blob)}], "bufferViews": views, "accessors": access}
    head = json.dumps(g, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    blob += b"\0" * (-len(blob) % 4)
    Path(path).write_bytes(struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(head) + 8 + len(blob)) + struct.pack("<I4s", len(head), b"JSON") + head + struct.pack("<I4s", len(blob), b"BIN\0") + bytes(blob))


def weld(parts):
    at = np.cumsum([0] + [len(x[0]) for x in parts[:-1]])
    P, N, T, L = (np.concatenate([x[i] for x in parts]) for i in range(4))
    I = np.concatenate([x[4] + a for x, a in zip(parts, at)])
    key = np.concatenate([np.round(P, 5), np.round(N, 3), np.round(T, 4), np.round(L, 6)], 1).astype(np.float32)
    _, first, back = np.unique(np.ascontiguousarray(key).view(np.dtype((np.void, key.dtype.itemsize * key.shape[1]))), return_index=True, return_inverse=True)
    I = back.reshape(-1)[I]
    I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    used, inv = np.unique(I, return_inverse=True)
    f = first[used]
    return P[f], N[f], T[f], L[f], inv.reshape(-1, 3)


def order(v):
    P, N, T, L, I = v
    c = P[I].mean(1)
    k = np.lexsort((c[:, 1].round(1), np.arctan2(c[:, 0] - P[:, 0].mean(), c[:, 2] - P[:, 2].mean()).round(1)))
    I = I[k]
    seen, first = np.unique(I.reshape(-1), return_index=True)
    rank = np.empty(len(P), np.int64)
    rank[seen[np.argsort(first)]] = np.arange(len(seen))
    s = np.argsort(rank)
    return P[s], N[s], T[s], L[s], rank[I]


def belongs(what, name, only, skip_far=(), skip_middle=()):
    out = lambda skip: any(name.startswith(q) for q in skip)
    if what == "room":
        return only not in ("far", "middle")
    if what == "far":
        return only not in ("near", "middle") and not out(skip_far)
    return only == "middle" or only != "far" and not out(skip_middle)


def export(me, parts, near, far, dense, size=2048, skip_far=(), turn=26, turn_far=60, middle=None, turn_middle=40, skip_middle=()):
    t0 = time.time()
    out = BELLS / "shapes" / me / "next"
    out.mkdir(parents=True, exist_ok=True)
    rows = []
    for (name, skin), q in parts.p.items():
        for i, (x, m) in enumerate(zip(q, parts.m[(name, skin)])):
            if m["only"] == "fine":
                continue
            rows.append((name, skin, m["chart"] or f"{name}|{skin}|{i}", x, m))
    charts = {}
    for name, skin, chart, x, m in rows:
        L = m["L"] if m["L"] is not None else x[2]
        lo, hi, d = L.min(0).astype(np.float64), L.max(0).astype(np.float64), level(dense, name, skin, 20)
        if chart in charts:
            a = charts[chart]
            lo, hi, d = np.minimum(lo, a[0]), np.maximum(hi, a[1]), max(d, a[2])
        charts[chart] = (lo, hi, d)
    at, k = pack(charts, size)
    print(me, len(rows), "pieces", len(charts), "charts, scale", round(k, 3), flush=True)
    if skip_middle and not middle:
        raise ValueError("skip_middle needs the tolerances of the middle list: middle=[...]")
    done = {}
    for what, rules, ang in [("room", near, turn), ("far", far, turn_far)] + ([("middle", middle, turn_middle)] if middle else []):
        skins, tally = {}, {}
        for name, skin, chart, x, m in rows:
            if not belongs(what, name, m["only"], skip_far, skip_middle):
                continue
            tol = level(rules, name, skin, .002)
            P, N, T, L, I = thin(x, m, tol, math.radians(ang))
            if not len(I):
                continue
            L = light(L.astype(np.float64), charts[chart], at[chart], size)
            skins.setdefault(skin, []).append((P, N, T, L, I))
            tally[name] = tally.get(name, 0) + len(I)
        mesh = {s: (s, *order(weld(v))) for s, v in sorted(skins.items())}
        glb(out / f"{what}.glb", mesh)
        total = sum(len(v[5]) for v in mesh.values())
        print(what, total, "triangles,", round((out / f"{what}.glb").stat().st_size / 1e6, 2), "MB,", ", ".join(f"{a} {b}" for a, b in sorted(tally.items(), key=lambda q: -q[1])[:14]), flush=True)
        done[what] = mesh
    np.savez(BELLS / "shapes" / me / "web.npz.tmp", names=list(done["room"]), **{f"{s}/{k}": v for s, m in done["room"].items() for k, v in zip("PNTLI", m[1:])})
    (BELLS / "shapes" / me / "web.npz.tmp.npz").replace(BELLS / "shapes" / me / "room.web")
    print("exported in", round(time.time() - t0, 1), "s")
    return done


def room(me, skins, captures, hull, lamps, **more):
    out = ROOMS / me
    out.mkdir(parents=True, exist_ok=True)
    """Files that lie ready beside it are named by themselves: middle (shapes of the middle step), steps (which part shows which step), motion (moving parts, sparks, embers)."""
    there = {k: f for k, f in (("middle", "middle.glb"), ("steps", "steps.json"), ("motion", "motion.json")) if (out / f).exists()}
    q = {"id": me, "covers": [me], "skins": skins, "captures": captures, "hull": hull, "lamps": lamps, "moves": {}, **there, **more}
    (out / "room.json").write_text(json.dumps(q, indent=1), encoding="utf-8")
