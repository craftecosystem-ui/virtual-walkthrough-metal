"""Does every corner of a finished room still lie where its light was drawn?

The picture of the light belongs to the shapes it was baked with. Whoever changes a shape, a border or a skin afterwards may move the small pieces in that picture without a word:
a pedestal then wears the footprint of its neighbour. This draws, from the shapes AS BAKED, which place of the room each point of the picture stands for,
and asks for every corner and every middle of a face of the FINISHED room whether its point stands for the place where it is.

  python places.py keep <room.web or room.glb as baked> <places.npy>      beside light.npy, before the bake: three corners of each face, x y z u v
  python places.py check <finished room.glb> <places.npy, room.web or room.glb as baked> [more of them ...]
                                                                          ends with 1 where a corner lies wrong; a face whose light none of them has drawn is told apart
  options: --lent <mesh>:<faces>[,<mesh>:<faces>] so many faces of that mesh take the light of another piece on purpose
           --size 2048 points of the picture; --move .03 metres a corner may have been moved on purpose (rounder ribs, a bed lifted); --new ok where faces without a baked shape are expected
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np


def faces(path):
    """name of each face's mesh, and its corners: x y z u v"""
    path = Path(path)
    if path.suffix == ".npy":
        q = np.load(path, allow_pickle=False)
        return np.array(["baked"] * len(q)), q
    b = path.read_bytes()
    names, out = [], []
    if b[:4] == b"glTF":
        n = struct.unpack("<I", b[12:16])[0]
        g, blob = json.loads(b[20:20 + n]), b[28 + n:]

        def read(i):
            a = g["accessors"][i]
            v = g["bufferViews"][a["bufferView"]]
            if a.get("normalized") or "extensions" in v:
                raise SystemExit(f"{path}: a packed file; give the one of the bake")
            k = {"VEC3": 3, "VEC2": 2, "SCALAR": 1}[a["type"]]
            kind, start = np.dtype({5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]]), v.get("byteOffset", 0) + a.get("byteOffset", 0)
            return np.ndarray((a["count"], k), kind, blob, start, (v.get("byteStride", kind.itemsize * k), kind.itemsize))      # also where a corner's values lie side by side
        for m in g["meshes"]:
            for p in m["primitives"]:
                a = p["attributes"]
                if "TEXCOORD_1" in a:
                    I = read(p["indices"]).reshape(-1, 3).astype(np.int64)
                    out.append(np.concatenate([read(a["POSITION"]), read(a["TEXCOORD_1"])], 1)[I])
                    names += [m["name"]] * len(I)
    else:                                                                   # room.web, as the tools hand it to the bake
        with np.load(path, allow_pickle=False) as z:
            for s in z["names"]:
                I = z[f"{s}/I"].reshape(-1, 3)
                out.append(np.concatenate([z[f"{s}/P"], z[f"{s}/L"]], 1)[I])
                names += [str(s)] * len(I)
    return np.array(names), np.concatenate(out).astype(np.float32)


def drawn(q, n):
    """Which place of the room each point of the picture stands for: x y z, not a number where nothing lies. A point outside every face, up to one beyond its edge, takes the nearest place in it."""
    at = np.full((n, n, 3), np.nan, np.float32)
    sure = np.zeros((n, n), bool)
    uv = q[..., 3:].astype(np.float64) * n
    lo = np.floor(uv.min(1)).astype(int) - 1
    wide = (np.ceil(uv.max(1)).astype(int) + 1 - lo).max(1)
    a, e, g = uv[:, 0], uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
    det = e[:, 0] * g[:, 1] - g[:, 0] * e[:, 1]
    long = np.maximum(np.maximum(np.hypot(*e.T), np.hypot(*g.T)), np.hypot(*(g - e).T))
    size = 2 ** np.ceil(np.log2(np.maximum(wide, 4))).astype(int)
    size[np.abs(det) < 1e-9] = 0
    for S in np.unique(size[size > 0]):                                    # faces of about one size together
        many = np.nonzero(size == S)[0]
        Y, X = np.mgrid[0:S, 0:S].reshape(2, -1)
        step = max(1, 2_000_000 // S ** 2)
        for f in (many[k:k + step] for k in range(0, len(many), step)):
            ix, iy = lo[f, :1] + X, lo[f, 1:] + Y
            x, y = ix + .5 - a[f, :1], iy + .5 - a[f, 1:]
            d = det[f, None]
            u, v = (x * g[f, 1:] - g[f, :1] * y) / d, (e[f, :1] * y - x * e[f, 1:]) / d
            w = np.stack([1 - u - v, u, v], -1)
            least = w.min(-1)
            there = (ix >= 0) & (iy >= 0) & (ix < n) & (iy < n)
            for own in (False, True):                                      # one point beyond the edge first, then what lies in the face
                k, m = np.nonzero(there & ((least >= 0) if own else (least >= -long[f, None] / np.abs(d))))
                r, c = iy[k, m], ix[k, m]
                if not own:
                    free = ~sure[r, c]
                    k, m, r, c = k[free], m[free], r[free], c[free]
                b = np.clip(w[k, m], 0, None)
                at[r, c] = np.einsum("ij,ijk->ik", b / b.sum(1, keepdims=True), q[f[k], :, :3])
                sure[r, c] |= own
    return at


def wrong(q, at, move=.03):
    """For each corner and middle of each face: metres between where it is and the nearest place its point (or one beside it) was drawn for. Not a number: nothing was drawn there."""
    n = len(at)
    p = np.concatenate([q * .96 + q.mean(1, keepdims=True) * .04, q.mean(1, keepdims=True)], 1).astype(float)
    i = (p[..., 3:] * n).astype(int)
    best = np.full(p.shape[:2], np.inf)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            k = np.clip(i + [dx, dy], 0, n - 1)
            d = np.linalg.norm(at[k[..., 1], k[..., 0]] - p[..., :3], axis=-1)
            best = np.fmin(best, d)
    best[np.isinf(best)] = np.nan
    e1, e2, u1, u2 = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0], (q[:, 1] - q[:, 0])[:, 3:] * n, (q[:, 2] - q[:, 0])[:, 3:] * n
    area, flat = np.linalg.norm(np.cross(e1[:, :3], e2[:, :3]), axis=1), np.abs(u1[:, 0] * u2[:, 1] - u1[:, 1] * u2[:, 0])
    point = np.sqrt(area / np.maximum(flat, 1e-9))                          # metres of one point of the picture
    return best, best > move + 2.5 * np.clip(point, 0, .25)[:, None]


def kept(q, was):
    """Faces whose three corners lie, in the room and in the picture, just where a corner of the baked shapes lay. They fit whatever else shares their points: a few charts lie over one another in some bakes, and that is a matter of the bake."""
    from scipy.spatial import cKDTree
    put = np.array([1, 1, 1, 100, 100], np.float32)                        # a tenth of a millimetre, a millionth of the picture
    d = cKDTree(np.unique(was.reshape(-1, 5), axis=0) * put).query(q.reshape(-1, 5) * put, distance_upper_bound=3e-4)[0]
    return np.isfinite(d).reshape(-1, 3).all(1)


def main(argv):
    opt = {k: argv[argv.index(k) + 1] for k in ("--size", "--move", "--new", "--lent") if k in argv}
    args = [a for i, a in enumerate(argv) if not a.startswith("--") and (i == 0 or argv[i - 1] not in opt)]
    if args[0] == "keep":
        q = faces(args[1])[1]
        np.save(args[2], q)
        print(f"places of the light kept: {len(q)} faces")
        return 0
    n, move = int(opt.get("--size", 2048)), float(opt.get("--move", .03))
    name, q = faces(args[1])
    d = bad = None
    for f in args[2:]:
        was = faces(f)[1]
        a, b = wrong(q, drawn(was, n), move)
        same = (b | np.isnan(a)).any(1)                                    # only what looks wrong is asked again
        same[same] = kept(q[same], was) if same.any() else False
        a[same], b[same] = 0, False
        if d is None:
            d, bad = a, b
        else:                                                              # each piece holds to the one of them that fits it
            better = np.isnan(d) | (a < d)
            d, bad = np.where(better, a, d), np.where(better, b, bad)
    none = np.isnan(d)
    bad &= ~none
    print(f"{args[1]}: {d.size} places asked, {int(bad.sum())} lie wrong ({bad.mean() * 100:.2f} %), {int(none.sum())} where no light was drawn")
    for m in dict.fromkeys(name):
        k = name == m
        if bad[k].any() or none[k].any():
            far = d[k][bad[k]]
            print(f"  {m}: {int(bad[k].sum())} of {d[k].size} wrong" + (f", up to {far.max():.2f} m, middle {np.median(far):.2f} m" if len(far) else "") + (f"; {int(none[k].sum())} without light" if none[k].any() else ""))
    lent = dict(v.rsplit(":", 1) for v in opt["--lent"].split(",")) if "--lent" in opt else {}
    for m, most in lent.items():
        k = (name == m) & (bad | none).any(1)
        if k.sum() <= int(most):
            print(f"  {m}: {int(k.sum())} faces with the light of another piece, {most} allowed")
            bad[k], none[k] = False, False
    fail = bad.any() or none.any() and opt.get("--new") != "ok"
    print("THE LIGHT DOES NOT FIT THE SHAPES" if fail else "the light fits the shapes")
    return int(fail)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
