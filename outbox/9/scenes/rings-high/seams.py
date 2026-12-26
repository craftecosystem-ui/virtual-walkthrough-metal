"""How far the stored light jumps where a round thing's light picture begins and ends: python seams.py <room.glb> <light.npy> <stands.json of the room> [floor of the room]
Two corners at one place, with one normal and in one piece of metal, but at two places of the light picture, make a border. It is measured half a point inside, as the engine reads it.
Told for every stand: the worst jump in light on the side that looks to the walk, and on the side that looks away."""
import json
import math
import sys
from pathlib import Path

import numpy as np

sys.path.append(str(Path(__file__).resolve().parents[1] / "rooms" / "tools"))


def corners(path):
    """Name, place, normal, light place and faces of every mesh, as the file has them."""
    import struct
    from count import KIND, WIDE
    b = Path(path).read_bytes()
    n = struct.unpack("<I", b[12:16])[0]
    g, bin_ = json.loads(b[20:20 + n]), b[28 + n:]

    def get(i):
        a = g["accessors"][i]
        v, t, w = g["bufferViews"][a["bufferView"]], np.dtype(KIND[a["componentType"]]), WIDE[a["type"]]
        return np.ndarray((a["count"], w), t, bin_, v.get("byteOffset", 0) + a.get("byteOffset", 0), (v.get("byteStride") or t.itemsize * w, t.itemsize)).copy()
    for q in g["nodes"]:
        if "mesh" in q:
            for p in g["meshes"][q["mesh"]]["primitives"]:
                a = p["attributes"]
                yield q.get("name", "?"), get(a["POSITION"]), get(a["NORMAL"]), get(a["TEXCOORD_1"]), get(p["indices"]).astype(int).reshape(-1, 3)


def sample(light, uv):
    h, w = light.shape[:2]
    x, y = np.clip(uv[:, 0] * w - .5, 0, w - 1.001), np.clip(uv[:, 1] * h - .5, 0, h - 1.001)
    i, j = y.astype(int), x.astype(int)
    a, b = (y - i)[:, None], (x - j)[:, None]
    return (light[i, j] * (1 - a) * (1 - b) + light[i, j + 1] * (1 - a) * b + light[i + 1, j] * a * (1 - b) + light[i + 1, j + 1] * a * b).mean(1)


def borders(path, light):
    """Each stretch of border: its middle, normal, length, and the light on both sides."""
    out, names = [], []
    for name, P, N, L, I in corners(path):
        E = np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1)
        E, times = np.unique(E, axis=0, return_counts=True)
        E = E[times == 1]
        if not len(E):
            continue
        key = lambda k: np.round(np.c_[P[k], N[k] * .02], 3)  # one place and one normal
        a, b = key(E[:, 0]), key(E[:, 1])
        turn = np.array([tuple(p) > tuple(q) for p, q in zip(a, b)])
        E = np.where(turn[:, None], E[:, ::-1], E)
        k = np.where(turn[:, None], np.c_[b, a], np.c_[a, b]) + 0.0
        _, who, many = np.unique(k, axis=0, return_inverse=True, return_counts=True)
        who = who.ravel()
        order = np.argsort(who, kind="stable")
        start = np.r_[0, np.cumsum(many)][:-1]
        for s in start[many == 2]:
            e, f = E[order[s]], E[order[s + 1]]
            if np.abs(L[e] - L[f]).max() < 1e-5:
                continue
            m = np.stack([L[e], L[f]]).mean(1)
            v = sample(light, m)
            names.append(name)
            out.append((*P[e].mean(0), *N[e].mean(0), np.linalg.norm(P[e[0]] - P[e[1]]), *v))
    return np.array(out), np.array(names)


if __name__ == "__main__":
    light = np.load(sys.argv[2]).astype(np.float32)
    S = json.loads(Path(sys.argv[3]).read_text(encoding="utf-8"))
    plan = json.loads((Path(__file__).resolve().parents[2] / "design" / "plan.json").read_text(encoding="utf-8"))
    me = next(iter(S)).split("-")[0]
    B, M = borders(sys.argv[1], light)
    J = np.maximum(B[:, 7], B[:, 8]) / np.maximum(np.minimum(B[:, 7], B[:, 8]), .02)
    print(len(B), "stretches of border in the room; jump, the middle one", round(float(np.median(J)), 2), "nine tenths under", round(float(np.quantile(J, .9)), 2))
    way = np.array([p for line in plan["routes"][me] for a, b in zip(line, line[1:]) for p in np.linspace(a, b, max(2, int(math.dist(a, b) / .3)))])
    spots = {q["id"]: (q["x"], q["z"]) for q in plan["stands"] if q["level"] == me}
    for k, v in S.items():
        w = v.get("small")
        c = np.array([w["at"][0], w["at"][2]] if w else spots[k])
        near = np.hypot(B[:, 0] - c[0], B[:, 2] - c[1]) < (float(sys.argv[4]) if len(sys.argv) > 4 else .45)
        eyes = way[np.hypot(*(way - c).T) < 3.5]
        if not near.any() or not len(eyes):
            print(f"{k:20} no border near, or no walk")
            continue
        b, j = B[near], J[near]
        d = eyes[None] - b[:, None, [0, 2]]
        seen = ((d * b[:, None, [3, 5]]).sum(2) / np.linalg.norm(d, axis=2) + b[:, None, 4] * .5 > .15).any(1) & (np.maximum(b[:, 7], b[:, 8]) > .05)
        told = []
        for skin in sorted({n.split(".")[0].split("@")[0] for n in M[near]}):
            m = np.array([n.split(".")[0].split("@")[0] == skin for n in M[near]]) & seen & (j > 1.3)
            if b[m][:, 6].sum() > .02:
                q = b[m][j[m].argmax()]
                told.append((b[m][:, 6].sum(), f"{skin} {b[m][:, 6].sum() * 100:.0f} cm up to {j[m].max():.1f} ({q[7]:.2f}|{q[8]:.2f} at {', '.join(f'{v:.2f}' for v in q[:3])})"))
        print(f"{k:20}", "; ".join(t for _, t in sorted(told, reverse=True)) or "none over 1.3 in sight")
