"""Small round things that stay round when the room is packed, in the near form of a finished room; the light stays as it is.

    python fine.py <folder of the room> <skins,with,commas> [--sides 44] [--ring 112] [--long .16] [--most 300] [--times 16] [--try]
    python fine.py <folder of the room> <skins,with,commas> --at x,y,z,metres [--at ...] [--long .16] [--times 16] [--try]      only the finer grid, nothing is drawn again

The packing lays all corners of a room on one grid; in a room of 44 m its points are 0.67 mm apart. A ring round a coin is 1.8 mm wide and comes out jagged.
A ring here is a piece of `--ring` triangles turned on a lathe: four loops with the same number of corners, two for its side and two for its top. It is drawn again with `--sides` sides on its true circle
(or oval); both pictures (skin and light) run evenly round it, so they are read at the same places as before.
Rings, and small pieces of the same skin beside them (no longer than `--long`, at most `--most` triangles, no frame of 40), become a mesh of their own for each cell. It is stored `--times` larger round the
middle of the room, and its node makes it small again and puts it in its place: so its grid is that many times finer, and the grid of everything else does not move.

With `--at` it takes every whole piece of these skins that lies within so many metres of the place and is no longer than `--long`, as it is: beads, wire, links of a chain. Corners, light and number of triangles
stay. Pieces that lie against each other without a gap should go together, so name all their skins."""
import argparse
import hashlib
import json
import struct
import sys
from pathlib import Path

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
import facets  # noqa: E402


def pieces(P, I):
    r = facets.weld(P)
    n, e = r.max() + 1, np.concatenate([r[I[:, :2]], r[I[:, 1:]]])
    of = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), False)[1][r[I[:, 0]]]
    return [np.flatnonzero(of == k) for k in np.unique(of)]


def bands(A, J):
    """The two strips of a lathe piece, its side and its top: their corners."""
    n = len(J) // 4
    v = np.unique(J)
    P = A["POSITION"][v].astype(float)
    if len(J) % 4 or not 4 * n <= len(v) <= 4 * (n + 1):   # a strip whose pictures do not break is closed and has no corner twice
        return None
    N = A["NORMAL"][v].astype(float)
    m = P.mean(0)
    up = np.linalg.svd(P - m, full_matrices=False)[2][2]
    top = np.abs(N @ up) > .9
    if any(s.sum() not in (2 * n, 2 * n + 2) for s in (top, ~top)):
        return None
    return n, [v[~top], v[top]]


def turn(A, J, sides):
    b = bands(A, J)
    if not b:
        return None
    n, strips = b
    B, K, base, worst = {k: [] for k in A}, [], 0, 0.
    face = lambda P, I: np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    for w in strips:
        at = {int(x): i for i, x in enumerate(w)}
        T = np.array([[at[int(x)] for x in t] for t in J if int(t[0]) in at])
        P = A["POSITION"][w].astype(float)
        e = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
        count = np.zeros((len(w), len(w)), int)
        for t in T:
            for x, y in ((0, 1), (1, 2), (2, 0)):
                count[t[x], t[y]] += 1
                count[t[y], t[x]] += 1
        rim = [(x, y) for x, y in e if count[x, y] == 1]
        ends = {}
        for x, y in rim:
            ends.setdefault(x, []).append(y)
            ends.setdefault(y, []).append(x)
        # the outline of an opened strip is one loop: a row there, across, the other row back, across; a closed strip has two loops, one for each row
        loops, free = [], set(ends)
        while free:
            loop, before = [min(free)], -1
            while len(loop) <= len(w):
                nxt = [y for y in ends[loop[-1]] if y != before]
                before = loop[-1]
                if nxt[0] == loop[0]:
                    break
                loop.append(nxt[0])
            loops.append(np.array(loop))
            free -= set(loop)
        gap = lambda x, y: np.linalg.norm(P[x] - P[y])
        a = c = None
        if len(loops) == 1 and len(w) == 2 * n + 2 == len(loops[0]):
            for s in range(len(w)):                                    # it is cut where the ring closes: the two ends of a row are the same place
                R = np.roll(loops[0], -s)
                a, c = R[:n + 1], R[n + 1:][::-1]
                if gap(a[0], a[-1]) < 1e-5 and gap(c[0], c[-1]) < 1e-5:
                    break
            else:
                return None
        elif len(loops) == 2 and all(len(x) == n for x in loops):
            a, c = loops
            c = np.roll(c, -min(range(n), key=lambda i: gap(a[0], c[i])))
            if gap(a[1], c[1]) > gap(a[1], c[-1]):
                c = np.roll(c[::-1], 1)
            a, c = np.r_[a, a[0]], np.r_[c, c[0]]
        else:
            return None
        old, new = np.arange(n + 1) / n, np.arange(sides + 1) / sides
        wave = lambda t: np.stack([np.ones_like(t), t, np.cos(2 * np.pi * t), np.sin(2 * np.pi * t)], 1)
        rows = []
        for row in (a, c):
            q = {}
            for k, V in A.items():
                x = np.linalg.lstsq(wave(old), V[w][row].astype(float), rcond=None)[0]
                miss = np.abs(wave(old) @ x - V[w][row]).max()
                worst = max(worst, miss * (1 if k == "POSITION" else 0))
                if miss > {"POSITION": 3e-5, "NORMAL": .02}.get(k, 2e-4):
                    return None
                q[k] = wave(new) @ x
            q["NORMAL"] = facets.unit(q["NORMAL"])
            q["POSITION"][-1] = q["POSITION"][0]
            rows.append(q)
        for k in A:
            B[k].append(np.concatenate([rows[0][k], rows[1][k]]).astype(A[k].dtype))
        i, s = np.arange(sides), sides + 1
        F = np.concatenate([np.stack([i, i + 1, i + s], 1), np.stack([i + 1, i + s + 1, i + s], 1)])
        Q = B["POSITION"][-1].astype(float)
        if (face(P, T) * A["NORMAL"][w][T].mean(1)).sum() * (face(Q, F) * B["NORMAL"][-1][F].mean(1)).sum() < 0:
            F = F[:, ::-1]
        K.append(F + base)
        base += 2 * s
    return {k: np.concatenate(v) for k, v in B.items()}, np.concatenate(K), worst


def add(raw, more, whole):
    """The same file with more meshes at its end, and a place for the nodes of those that are all fine. Old bytes, names and numbers stay."""
    n = struct.unpack("<I", raw[12:16])[0]
    g, blob = json.loads(raw[20:20 + n]), bytearray(raw[28 + n:])

    def put(a, target, kind, box=False):
        blob.extend(b"\0" * (-len(blob) % 4))
        g["bufferViews"].append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, "target": target})
        blob.extend(a.tobytes())
        q = {"bufferView": len(g["bufferViews"]) - 1, "componentType": {"f4": 5126, "u4": 5125}[a.dtype.str[1:]], "count": len(a), "type": kind}
        if box:
            q["min"], q["max"] = a.min(0).tolist(), a.max(0).tolist()
        g["accessors"].append(q)
        return len(g["accessors"]) - 1

    for k, place in whole.items():
        for q in g["nodes"]:
            if q.get("mesh") == k:
                q.update(place)
    for name, like, A, I, place in more:
        old = g["meshes"][like]["primitives"][0]
        g["meshes"].append({"name": name, "primitives": [{**old, "attributes": {k: put(A[k].astype("<f4"), 34962, f"VEC{A[k].shape[1]}", k == "POSITION") for k in old["attributes"]}, "indices": put(I.reshape(-1).astype("<u4"), 34963, "SCALAR")}]})
        g["nodes"].append({"name": name, "mesh": len(g["meshes"]) - 1, **place})
        g["scenes"][g.get("scene", 0)]["nodes"].append(len(g["nodes"]) - 1)
    blob.extend(b"\0" * (-len(blob) % 4))
    g["buffers"][0]["byteLength"] = len(blob)
    head = json.dumps(g, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    return struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(blob)) + struct.pack("<I4s", len(head), b"JSON") + head + struct.pack("<I4s", len(blob), b"BIN\0") + bytes(blob)


def main():
    a = argparse.ArgumentParser()
    a.add_argument("folder"), a.add_argument("skin"), a.add_argument("--sides", type=int, default=44), a.add_argument("--ring", type=int, default=112), a.add_argument("--long", type=float, default=.16)
    a.add_argument("--most", type=int), a.add_argument("--at", action="append", default=[]), a.add_argument("--times", type=int, default=16), a.add_argument("--try", dest="only", action="store_true")
    o = a.parse_args()
    places = [[float(v) for v in q.split(",")] for q in o.at]
    o.most = o.most or (10 ** 9 if places else 300)
    f = Path(o.folder) / "room.glb"
    g, meshes = facets.read(f.read_bytes())
    if any("scale" in n or "matrix" in n or "translation" in n for n in g["nodes"]):
        raise SystemExit("fine.py: this room has nodes with a place of their own already")
    low, high = np.min([m[1]["POSITION"].min(0) for m in meshes], 0).astype(float), np.max([m[1]["POSITION"].max(0) for m in meshes], 0).astype(float)
    middle, grid = (low + high) / 2, (high - low).max() / 65534
    was, more, whole, rings, left = sum(len(m[2]) for m in meshes), [], {}, 0, 0
    for k, (name, A, I) in enumerate(meshes):
        if name.split("@")[0] not in o.skin.split(","):
            continue
        P, take, new = A["POSITION"].astype(float), [], []
        all_ = pieces(P, I)
        for q in all_:
            if len(q) == o.ring and not places:
                t = turn(A, I[q], o.sides)
                if t:
                    new.append(t), take.append(q)
                else:
                    left += 1
        if not new and not places:
            continue
        at = np.array([q[:3] for q in places]) if places else np.array([t[0]["POSITION"].mean(0) for t in new])
        B, J, base = {n: [] for n in A}, [], 0
        for X, F, _ in new:
            [B[n].append(X[n]) for n in A], J.append(F + base)
            base += len(X["POSITION"])
        beside = 0
        for q in all_:
            v = np.unique(I[q])
            size = np.ptp(P[v], axis=0)
            far = np.linalg.norm(at - (P[v].min(0) + P[v].max(0)) / 2, axis=1)
            if any(q is t for t in take) or len(q) > o.most or (not places and len(q) == 40) or np.linalg.norm(size) > o.long * 1.2 or not (far < (np.array([q[3] for q in places]) if places else .22)).any():
                continue
            [B[n].append(A[n][v]) for n in A], J.append(np.searchsorted(v, I[q]) + base)
            base += len(v)
            take.append(q)
            beside += 1
        if not take:
            continue
        B, J = {n: np.concatenate(v) for n, v in B.items()}, np.concatenate(J)
        Q = B["POSITION"].astype(float)
        home = (Q.min(0) + Q.max(0)) / 2
        big = middle + (Q - home) * o.times
        if (big < low).any() or (big > high).any():
            raise SystemExit(f"fine.py: {name}: {o.times} times is too large for this room; {int(min(((high - low) / 2 / np.maximum(np.ptp(Q, axis=0) / 2, 1e-9))))} would do")
        keep = np.ones(len(I), bool)
        keep[np.concatenate(take)] = False
        put = {"translation": (home - middle / o.times).tolist(), "scale": [1 / o.times] * 3}
        rings += len(new)
        if not keep.any():                                             # nothing else is in this mesh: it takes the finer grid itself
            meshes[k] = (name, {**B, "POSITION": big.astype("<f4")}, J)
            whole[k] = put
            print(f"{name}: all of it, {beside} pieces and {len(new)} rings, {len(J):,} triangles")
            continue
        v = np.unique(I[keep])
        meshes[k] = (name, {n: x[v] for n, x in A.items()}, np.searchsorted(v, I[keep]))
        cell = name.split("@")
        more.append(("@".join([cell[0] + "-fine", *cell[1:]]), k, {**B, "POSITION": big.astype("<f4")}, J, put))
        print(f"{name}: {beside} pieces, {len(J):,} triangles") if places else print(f"{name}: {len(new)} rings with {o.sides} sides, {beside} small pieces beside them; the farthest corner of the old rings lies {max(t[2] for t in new) * 1e6:.1f} thousandths of a millimetre from the new curve")
    now = sum(len(m[2]) for m in meshes) + sum(len(m[3]) for m in more)
    print(("" if places else f"{rings} rings, {left} pieces of {o.ring} triangles that are none; ") + f"the room {was:,} triangles, now {now:,}; the grid of the packing {grid * 1000:.2f} mm, for these {grid / o.times * 1000:.3f} mm")
    if not o.only:
        raw = add(facets.write(g, meshes), more, whole)
        f.write_bytes(raw)
        print("room.glb", hashlib.sha256(raw).hexdigest())


if __name__ == "__main__":
    main()
