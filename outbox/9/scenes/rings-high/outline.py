"""Before and after, seen from the eyes of a visitor: python outline.py <before.glb> <after.glb> <to.jpg> x,z,height[,metres] ...
Plain shading by the normals of the file, no light of the room: it shows corners and nothing else."""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.append(str(Path(__file__).resolve().parents[1] / "rooms" / "tools"))
from facets import read

TONE = {"v-felt": (38, 32, 30), "v-bronze": (176, 116, 74), "v-brass": (226, 180, 104), "v-pale": (214, 190, 150)}
PLAN = json.loads((Path(__file__).resolve().parents[2] / "design" / "plan.json").read_text(encoding="utf-8"))
WAY = [(a[0] + (b[0] - a[0]) * k / 20, a[1] + (b[1] - a[1]) * k / 20) for l in PLAN["routes"]["voice"] for a, b in zip(l, l[1:]) for k in range(21)]
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def view(meshes, at, eye, w=900, h=560, fov=20):
    z = unit(at - eye)
    x = unit(np.cross(z, [0, 1., 0]))
    y = np.cross(x, z)
    s = h / 2 / math.tan(math.radians(fov / 2))
    deep, out = np.full((h, w), 1e9), np.zeros((h, w, 3)) + (24, 44, 38)
    for name, A, I in meshes:
        P, N = A["POSITION"].astype(float), A["NORMAL"].astype(float)
        I = I[np.linalg.norm(P[I].mean(1) - at, axis=1) < 1.0]
        tone = np.array(TONE.get(name.split(".")[0], (120, 100, 80)), float)
        for t in I:
            q = P[t] - eye
            d = q @ z
            if d.min() < .2:
                continue
            u, v = w / 2 + (q @ x) / d * s, h / 2 - (q @ y) / d * s
            a, b, c, e = max(0, int(u.min())), min(w - 1, int(u.max()) + 1), max(0, int(v.min())), min(h - 1, int(v.max()) + 1)
            k = (v[1] - v[2]) * (u[0] - u[2]) + (u[2] - u[1]) * (v[0] - v[2])
            if a > b or c > e or abs(k) < 1e-9:
                continue
            X, V = np.meshgrid(np.arange(a, b + 1) + .5, np.arange(c, e + 1) + .5)
            l = ((v[1] - v[2]) * (X - u[2]) + (u[2] - u[1]) * (V - v[2])) / k
            m = ((v[2] - v[0]) * (X - u[2]) + (u[0] - u[2]) * (V - v[2])) / k
            W = np.stack([l, m, 1 - l - m], -1)
            D = 1 / (W @ (1 / d))
            ok = (W.min(-1) >= 0) & (D < deep[c:e + 1, a:b + 1])
            if not ok.any():
                continue
            n = unit(W[ok] @ N[t])
            n = np.where((n @ z)[:, None] > 0, -n, n)
            r = z - 2 * (n @ z)[:, None] * n
            g = .22 + .5 * np.clip(n @ unit(np.array([.2, .9, .1]) - z * .8), 0, 1) + .55 * np.clip(r @ unit(np.array([.1, .8, 0]) - z * .5), 0, 1) ** 14
            deep[c:e + 1, a:b + 1][ok] = D[ok]
            out[c:e + 1, a:b + 1][ok] = tone * g[:, None]
    return Image.fromarray(out.clip(0, 255).astype("uint8"))


if __name__ == "__main__":
    files, rows = [read(open(f, "rb").read())[1] for f in sys.argv[1:3]], []
    for q in sys.argv[4:]:
        x, z, y, *far = map(float, q.split(","))
        at = np.array([x, y, z])
        to = min(WAY, key=lambda q: math.dist(q, (x, z)))  # from the nearest point of the walk
        d = unit(np.array([to[0] - x, 0, to[1] - z]))
        eye = at + d * (far or [1.5])[0]
        eye[1] = 29.8 + 1.62
        rows.append([view(f, at, eye) for f in files])
    w, h = rows[0][0].size
    s = Image.new("RGB", (w * 2 + 8, (h + 8) * len(rows)))
    for i, r in enumerate(rows):
        for j, im in enumerate(r):
            s.paste(im, (j * (w + 8), i * (h + 8)))
    s.save(sys.argv[3], quality=88)
