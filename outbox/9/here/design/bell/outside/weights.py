import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

from proof import HERE, read

Image.MAX_IMAGE_PIXELS = None
BASE = HERE.parents[2] / "web"
ROOM = BASE / "rooms/outside"
EYE, HIGH, FOV = 1.62, 1080, 60


def eyes(plan, covers):
    out = []
    for v in plan["voids"]:
        if v["id"] not in covers or v.get("stair"):
            continue
        q = np.array(v["poly"], float)
        X, Z = (g.ravel() for g in np.meshgrid(np.arange(q[:, 0].min() + .2, q[:, 0].max(), .8), np.arange(q[:, 1].min() + .2, q[:, 1].max(), .8)))
        hit = np.zeros(len(X), bool)
        for a, b in zip(q, np.roll(q, -1, 0)):
            if a[1] != b[1]:
                hit ^= ((a[1] > Z) != (b[1] > Z)) & (X < a[0] + (Z - a[1]) * (b[0] - a[0]) / (b[1] - a[1]))
        out.append(np.stack([X, np.full(len(X), v["floor"] + EYE), Z], 1)[hit])
    for s in plan["stairs"]:
        l = np.array(s["line"], float)
        a = np.radians(l[:, 0])
        out.append(np.stack([l[:, 2] * np.sin(a), l[:, 1] + EYE, -l[:, 2] * np.cos(a)], 1))
    return np.concatenate(out + [np.array([[0, 64 + EYE, 13.9], [0, 64 + EYE, -13.9]])])


def spread(P, F, step=.6):
    t = P[F]
    big = np.linalg.norm(t - np.roll(t, 1, 1), axis=2).max(1)
    out = [P]
    for k in (2, 4, 8, 16):
        q = t[(big > step * k / 2) & ((big <= step * k) | (k == 16))]
        for i in range(k + 1):
            for j in range(k + 1 - i):
                out.append(q[:, 0] * (i / k) + q[:, 1] * (j / k) + q[:, 2] * ((k - i - j) / k))
    return np.concatenate(out)


if __name__ == "__main__":
    plan = json.loads((HERE.parent / "plan.json").read_text(encoding="utf-8"))
    room = json.loads((ROOM / "room.json").read_text(encoding="utf-8"))
    tree = cKDTree(eyes(plan, room["covers"]))
    near = {}
    for name, P, F in read(ROOM / "room.glb"):
        s = "outside-" + name.split("@")[0]
        d = float(tree.query(spread(P, F))[0].min())
        near[s] = min(near.get(s, 1e9), d)
    rows, total = [], 0
    for s in room["skins"]:
        f = BASE / "skins" / s
        if not (f / "skin.json").exists():
            print("no skin yet:", s)
            continue
        q = json.loads((f / "skin.json").read_text(encoding="utf-8"))
        size = {k: Image.open(f / q[k]).size for k in ("colour", "normal", "rough", "metal") if isinstance(q.get(k), str)}
        c, n = size["colour"], max((size[k] for k in size if k != "colour"), default=(4, 4))
        mb = (c[0] * c[1] + 2 * n[0] * n[1]) * 4 / 3 / 1e6
        d = near.get(s, float("nan"))
        need = 1 / (200 * d * math.tan(math.radians(FOV / 2)) / HIGH)
        have = [min(k[i] / q["metres"][i] for i in (0, 1)) / 100 for k in (c, n)]
        rows.append((mb, s[8:], c, n, d, have, need))
        total += mb
    print(f"| Skin | Colour | Relief | MB | Nearest eye, m | Points per cm, colour | relief | A screen of {HIGH} lines shows |")
    print("| --- | --- | --- | --- | --- | --- | --- | --- |")
    for mb, s, c, n, d, have, need in sorted(rows, reverse=True):
        print(f"| {s} | {c[0]} x {c[1]} | {n[0]} x {n[1]} | {mb:.1f} | {d:.1f} | {have[0]:.2f} | {have[1]:.2f} | {need:.2f} |")
    print("in all", round(total, 1), "MB")
    if total > 385:
        sys.exit("the skins are over the ceiling of 385 MB")
