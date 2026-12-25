"""Triangles, points and flames for light.mjs, from the trial shape and the works in their places."""
import json
import math
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np

from form import *

TMP = BELLS / "reckon"
MAP = 768
WIDE = {"vault", "floor", "wall0", "wall1", "wall2", "wall3", "upper", "side", "lime", "pier", "niche", "oil"}
WHITE = {"wall0": .34, "wall1": .13, "wall2": .06, "wall3": .09, "vault": .07, "floor": .05, "upper": .06, "side": .09, "lime": .30, "niche": .20, "pier": .07, "oil": .02, "bright": .55, "old": .12, "dark": .06, "iron": .05, "shell": .60, "stand": .15, "standb": .15}


def glb(path):
    b = path.read_bytes()
    n = struct.unpack_from("<I", b, 12)[0]
    g, at_ = json.loads(b[20:20 + n]), 28 + n
    def get(i, w):
        a = g["accessors"][i]
        return np.frombuffer(b, {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a["componentType"]], a["count"] * w, at_ + g["bufferViews"][a["bufferView"]]["byteOffset"]).reshape(-1, w)
    for m in g["meshes"]:
        p = m["primitives"][0]
        I = get(p["indices"], 1).reshape(-1, 3).astype(int)
        yield (m["name"], *(get(p["attributes"][k], w)[I].astype(np.float32) for k, w in (("POSITION", 3), ("NORMAL", 3), ("TEXCOORD_0", 2), ("TEXCOORD_1", 2))))


def works():
    info = json.loads((BELLS / "shapes" / ME / "info.json").read_text(encoding="utf-8"))
    for w in info["works"]:
        d = BELLS / "works" / w["id"]
        a = math.radians(w["turn"])
        R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
        for i, q in enumerate(json.loads((d / "info.json").read_text())):
            P, N, T = (np.fromfile(d / f"{i}.{x}", np.float32).reshape(-1, c) for x, c in (("P", 3), ("N", 3), ("T", 2)))
            I = np.fromfile(d / f"{i}.I", np.uint32).astype(int).reshape(-1, 3)
            yield w, d / q["colour"], (P @ R.T + [w["x"], w["y"], w["z"]])[I].astype(np.float32), (N @ R.T)[I].astype(np.float32), T[I]


def texels(P, N, L, first):
    """points of a coarse light picture on wide faces"""
    X, D, F, C = [], [], [], []
    U = L * MAP - .5
    lo, hi = np.ceil(U.min(1)).astype(int), np.floor(U.max(1)).astype(int)
    for i in range(len(P)):
        (x0, y0), (x1, y1) = lo[i], hi[i]
        if x1 < x0 or y1 < y0:
            continue
        a, b, c = U[i]
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9:
            continue
        x, y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        s = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d
        t = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d
        m = (s >= 0) & (t >= 0) & (s + t <= 1)
        if m.any():
            s, t = s[m][:, None], t[m][:, None]
            X.append(P[i, 0] + (P[i, 1] - P[i, 0]) * s + (P[i, 2] - P[i, 0]) * t)
            D.append(N[i, 0] + (N[i, 1] - N[i, 0]) * s + (N[i, 2] - N[i, 0]) * t)
            F.append(np.full(m.sum(), first + i))
            C.append(y[m] * MAP + x[m])
    return X, D, F, C


def main():
    TMP.mkdir(exist_ok=True)
    tri, white, X, D, F, C, n, names = [], [], [], [], [], [], 0, []
    groups = [(k, P, N, L) for k, P, N, _, L in glb(BELLS / "shapes" / ME / "next/room.glb")] + [(f"work-{w['spot']}", P, N, None) for w, _, P, N, _ in works()]
    for k, P, N, L in groups:
        X.append(P.mean(1)); D.append(N.mean(1)); F.append(np.arange(n, n + len(P))); C.append(np.full(len(P), -1))
        if k in WIDE:
            for q, r in zip((X, D, F, C), texels(P, N, L, n)):
                q.extend(r)
        tri.append(P); white.append(np.full(len(P), WHITE.get(k, .12), np.float32)); names.append((k, n, len(P)))
        n += len(P)
    X, D, F, C = (np.concatenate(v) for v in (X, D, F, C))
    D = D / np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-9)
    np.concatenate(tri).astype(np.float32).tofile(TMP / "tri.f32")
    np.concatenate(white).tofile(TMP / "white.f32")
    np.c_[X, D].astype(np.float32).tofile(TMP / "points.f32")
    F.astype(np.int32).tofile(TMP / "face.i32")
    C.astype(np.int32).tofile(TMP / "cell.i32")
    np.load(BELLS / "shapes" / ME / "flames.npy").astype(np.float32).tofile(TMP / "flames.f32")
    (TMP / "names.json").write_text(json.dumps(names))
    print(n, "triangles,", len(X), "points,", (C >= 0).sum(), "of them on the coarse picture")


if __name__ == "__main__":
    main()
