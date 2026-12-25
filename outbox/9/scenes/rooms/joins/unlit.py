"""How much of a room has no light of its own in the light picture?

    python unlit.py <folder with room.glb and light.npy, or the zip of a baked room> [name]
    python unlit.py test

The bake gives a point of the picture its light only if the middle of that point lies in a face, and carries it 3 points further.
A face whose own place lies further than that from every such point has no light of its own. It is then black, or, where the
denoiser has drawn light over from pieces beside it in the picture, it carries the light of a stranger. Both are counted, by area.
Without light.npy only the first figure is given: it can be reckoned from the shapes, before any bake."""
import collections
import io
import json
import struct
import sys
import zipfile
from pathlib import Path

import numpy as np
from scipy.ndimage import distance_transform_edt

MARGIN, KIND, WIDE = 3, {5126: "<f4", 5125: "<u4", 5123: "<u2", 5121: "u1"}, {"SCALAR": 1, "VEC2": 2, "VEC3": 3}


def meshes(b):
    n = struct.unpack_from("<I", b, 12)[0]
    g, data = json.loads(b[20:20 + n]), b[28 + n:]
    if g.get("extensionsRequired"):
        raise SystemExit("packed shapes: take room.glb as the tools wrote it")

    def get(i):
        a = g["accessors"][i]
        v, w = g["bufferViews"][a["bufferView"]], WIDE[a["type"]]
        return np.frombuffer(data, KIND[a["componentType"]], a["count"] * w, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, w)

    for m in g["meshes"]:
        for p in m["primitives"]:
            yield m["name"], get(p["attributes"]["POSITION"]).astype(float), get(p["attributes"]["TEXCOORD_1"]).astype(float), get(p["indices"]).reshape(-1, 3).astype(int)


def points(tri, cov):
    """Marks every point whose middle lies in one of the faces (given in points of the picture)."""
    n = len(cov)
    for q in tri - .5:
        lo, hi = np.maximum(np.ceil(q.min(0)).astype(int), 0), np.minimum(np.floor(q.max(0)).astype(int), n - 1)
        a, b = q[1] - q[0], q[2] - q[0]
        d = a[0] * b[1] - b[0] * a[1]
        if (hi < lo).any() or abs(d) < 1e-9:
            continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1) - q[0, 0], np.arange(lo[1], hi[1] + 1) - q[0, 1])
        u, v = (X * b[1] - b[0] * Y) / d, (a[0] * Y - X * a[1]) / d
        cov[lo[1]:hi[1] + 1, lo[0]:hi[0] + 1] |= (u > 1e-5) & (v > 1e-5) & (u + v < 1 - 1e-5)


def judge(shapes, light=None, n=2048):
    n = n if light is None else light.shape[0]
    cov, at, area, who = np.zeros((n, n), bool), [], [], []
    for name, P, L, I in shapes:
        points(L[I] * n, cov)
        at.append(L[I].mean(1) * n)
        area.append(np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) / 2)
        who += [name] * len(I)
    at, area, who = np.clip(np.concatenate(at).astype(int), 0, n - 1), np.concatenate(area), np.array(who)
    lost = distance_transform_edt(~cov)[at[:, 1], at[:, 0]] > MARGIN
    most = collections.Counter()
    for k in np.flatnonzero(lost):
        most[who[k]] += area[k]
    out = dict(lost=100 * area[lost].sum() / area.sum(), most=[(k, round(float(v), 1)) for k, v in most.most_common(4)])
    if light is not None:
        out["black"] = 100 * area[lost & (light[..., :3].astype(np.float32).sum(-1)[at[:, 1], at[:, 0]] == 0)].sum() / area.sum()
    return out


def test():
    """Two plates, side by side in the picture; the second one is laid out wide enough, then as a line between two rows of points."""
    P = np.array([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)], float)
    I = np.array([(0, 1, 2), (0, 2, 3)])
    box = lambda x0, y0, x1, y1: np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], float) / 64
    good = judge([("a", P, box(2, 2, 20, 20), I), ("b", P, box(40, 2, 44, 20), I)], n=64)
    bad = judge([("a", P, box(2, 2, 20, 20), I), ("b", P, box(40, 2, 40, 20), I)], n=64)
    ok = good["lost"] == 0 and abs(bad["lost"] - 50) < .01 and bad["most"] == [("b", 1.0)]
    print("the count sees a piece without light" if ok else f"THE COUNT IS BLIND: {good} {bad}")
    return ok


if __name__ == "__main__":
    if sys.argv[1:] == ["test"]:
        raise SystemExit(0 if test() else 1)
    f = Path(sys.argv[1])
    if f.is_file():
        z = zipfile.ZipFile(f)
        find = lambda e: next((z.read(n) for n in z.namelist() if n.endswith("/" + e)), None)
    else:
        find = lambda e: (f / e).read_bytes() if (f / e).exists() else None
    raw = find("light.npy")
    r = judge(meshes(find("room.glb")), None if raw is None else np.load(io.BytesIO(raw), allow_pickle=False))
    print(f"{sys.argv[2] if len(sys.argv) > 2 else f.stem}: {r['lost']:.2f} % of the area has no light of its own" + (f", {r['black']:.2f} % is black" if "black" in r else "") + "; most in " + ", ".join(f"{k} {v} m2" for k, v in r["most"]))
