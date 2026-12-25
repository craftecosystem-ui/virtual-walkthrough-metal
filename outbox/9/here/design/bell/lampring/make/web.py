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
    inner = np.array([w, h]) - 2 * pad - 1
    return ((np.array([x, y]) + pad + .5 + t * np.maximum(inner, 0)) / size).astype(np.float32)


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


def stitch(P, N, T, L, I, near=.002, off=.002):
    from scipy.spatial import cKDTree
    split = 0
    for _ in range(6):
        V, back = np.unique(np.round(P, 4), axis=0, return_inverse=True)
        back = back.reshape(-1)
        E = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
        S = np.sort(back[E], 1)
        _, first, many = np.unique(S, axis=0, return_index=True, return_counts=True)
        first = first[(many == 1) & (S[first, 0] != S[first, 1])]
        rim = np.unique(S[first])
        tree = cKDTree(V[rim])
        a, b = V[back[E[first, 0]]], V[back[E[first, 1]]]
        size = np.linalg.norm(b - a, axis=1)
        cut, extra, more = {}, [], []
        for i, hits in enumerate(tree.query_ball_point((a + b) / 2, size / 2 + near)):
            f = int(first[i] % len(I))
            if len(hits) < 3 or f in cut or size[i] < 2.5 * off:
                continue
            q = V[rim[hits]]
            d = (b[i] - a[i]) / size[i]
            t = (q - a[i]) @ d
            ok = (t > off) & (t < size[i] - off) & (np.linalg.norm(q - a[i] - t[:, None] * d, axis=1) < near)
            if not ok.any():
                continue
            k = np.argsort(t[ok])
            q, t = q[ok][k], t[ok][k] / size[i]
            keep = np.r_[True, np.diff(t) * size[i] > 1e-4]
            q, t = q[keep], t[keep]
            u, v = E[first[i]]
            w = next(c for c in I[f] if c != u and c != v)
            new = len(P) + sum(len(e[0]) for e in extra) + np.arange(len(q))
            blend = lambda x: x[u] + (x[v] - x[u]) * t[:, None]
            extra.append((q, blend(N), blend(T), blend(L)))
            chain = np.r_[u, new, v]
            more += [(chain[j], chain[j + 1], w) for j in range(len(chain) - 1)]
            cut[f] = 1
        if not cut:
            break
        split += len(cut)
        P, N, T, L = (np.concatenate([x] + [e[j].astype(x.dtype) for e in extra]) for j, x in enumerate((P, N, T, L)))
        I = np.concatenate([np.delete(I, list(cut), 0), np.array(more, I.dtype)])
    return P, N, T, L, I, split


def swap(P, N, I, low=.003, long_=.03):
    I = I.copy()
    turned = 0

    def tall(t):
        v = P[t].astype(np.float64)
        n = np.cross(v[1] - v[0], v[2] - v[0])
        a = np.linalg.norm(n)
        return a / max(np.linalg.norm(v - np.roll(v, 1, 0), axis=1).max(), 1e-12), n / max(a, 1e-15)

    for _ in range(12):
        v = P[I].astype(np.float64)
        e = np.linalg.norm(v - np.roll(v, 1, 1), axis=2).max(1)
        h = np.linalg.norm(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]), axis=1) / np.maximum(e, 1e-12)
        bad = np.flatnonzero((h < low) & (e > long_))
        if not len(bad):
            break
        near = np.flatnonzero(np.isin(I, np.unique(I[bad])).sum(1) >= 2)
        at = {}
        for f in near:
            for k in range(3):
                a, b = int(I[f, k]), int(I[f, (k + 1) % 3])
                at.setdefault((min(a, b), max(a, b)), []).append(int(f))
        used, done = set(), 0
        for f in bad[np.argsort(h[bad])]:
            f = int(f)
            if f in used:
                continue
            best = None
            for k in range(3):
                a, b, c = (int(I[f, (k + j) % 3]) for j in range(3))
                both = at.get((min(a, b), max(a, b)), [])
                if len(both) != 2:
                    continue
                g = both[0] if both[1] == f else both[1]
                if g in used or g == f:
                    continue
                d = [int(x) for x in I[g] if x not in (a, b)]
                if len(d) != 1 or d[0] == c or (min(c, d[0]), max(c, d[0])) in at:
                    continue
                d = d[0]
                (h0, n0), (h1, n1) = tall(I[f]), tall(I[g])
                new = np.array([[a, d, c], [d, b, c]], I.dtype)
                (h2, m0), (h3, m1) = tall(new[0]), tall(new[1])
                was = n1 if h1 > h0 else n0
                if min(h2, h3) < 1.15 * min(h0, h1) or min(m0 @ was, m1 @ was) < .90 or min(m0 @ N[new[0]].mean(0), m1 @ N[new[1]].mean(0)) <= 0:
                    continue
                if best is None or min(h2, h3) > best[0]:
                    best = min(h2, h3), g, new
            if best:
                I[f], I[best[1]] = best[2]
                used |= {f, best[1]}
                done += 1
        turned += done
        if not done:
            break
    return I, turned


def seam(mesh):
    names = list(mesh)
    at = np.cumsum([0] + [len(mesh[s][5]) for s in names])
    base = np.cumsum([0] + [len(mesh[s][1]) for s in names])
    P, N, T, L = (np.concatenate([mesh[s][i] for s in names]) for i in range(1, 5))
    I = np.concatenate([mesh[s][5] + b for s, b in zip(names, base)])
    own = np.repeat(np.arange(len(names)), np.diff(base))
    P, N, T, L, I, split = stitch(P, N, T, L, I)
    skin = own[np.minimum(I, len(own) - 1).min(1)]
    order_ = np.argsort(skin, kind="stable")
    I, skin = I[order_], skin[order_]
    for k in range(len(names)):
        i = np.flatnonzero(skin == k)
        I[i], _ = swap(P, N, I[i])
    out = {}
    for k, s in enumerate(names):
        J = I[skin == k]
        used, inv = np.unique(J, return_inverse=True)
        out[s] = (s, *order((P[used], N[used], T[used], L[used], inv.reshape(-1, 3))))
    return out, split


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


def export(me, parts, near, far, dense, size=2048, skip_far=(), turn=26, turn_far=60, far_too=True):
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
    done = {}
    for what, rules, ang in (("room", near, turn), ("far", far, turn_far))[:2 if far_too else 1]:
        skins, tally = {}, {}
        for name, skin, chart, x, m in rows:
            if what == "room" and m["only"] == "far" or what == "far" and (m["only"] == "near" or any(name.startswith(q) for q in skip_far)):
                continue
            tol = level(rules, name, skin, .002)
            P, N, T, L, I = thin(x, m, tol, math.radians(ang))
            if not len(I):
                continue
            L = light(L.astype(np.float64), charts[chart], at[chart], size)
            skins.setdefault(skin, []).append((P, N, T, L, I))
            tally[name] = tally.get(name, 0) + len(I)
        mesh, split = seam({s: (s, *weld(v)) for s, v in sorted(skins.items())})
        glb(out / f"{what}.glb", mesh)
        total = sum(len(v[5]) for v in mesh.values())
        print(what, total, "triangles,", split, "cut at joints,", round((out / f"{what}.glb").stat().st_size / 1e6, 2), "MB,", ", ".join(f"{a} {b}" for a, b in sorted(tally.items(), key=lambda q: -q[1])[:14]), flush=True)
        done[what] = mesh
    np.savez(BELLS / "shapes" / me / "web.npz.tmp", names=list(done["room"]), **{f"{s}/{k}": v for s, m in done["room"].items() for k, v in zip("PNTLI", m[1:])})
    (BELLS / "shapes" / me / "web.npz.tmp.npz").replace(BELLS / "shapes" / me / "room.web")
    print("exported in", round(time.time() - t0, 1), "s")
    return done


def room(me, skins, captures, hull, lamps, **more):
    out = ROOMS / me
    q = {"id": me, "covers": [me], "skins": skins, "captures": captures, "hull": hull, "lamps": lamps, "moves": {}, **more}
    (out / "room.json").write_text(json.dumps(q, indent=1), encoding="utf-8")
