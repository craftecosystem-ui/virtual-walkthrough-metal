"""How many triangles one view draws, as the program takes them: python views.py <voice|body> <folder with room.glb, far.glb, middle.glb, steps.json> [--write]
Every named part (what follows @ in the name of a mesh) shows one of its files, by the distance of the eye from its box (steps.json); what has no name, or has no distances, is near as long as one stands in the room.
A mesh counts as soon as the sphere round it touches the view, as the program leaves things out; what stands before it spares nothing. A step is counted up to where the program gives it up when one walks away (8 % and 25 cm further), on a screen of 1080 lines.
From every half metre of the walk and from before every stand, in 24 directions, 60 degrees high on a screen of 16 to 9."""
import json
import math
import sys
from pathlib import Path

import numpy as np

from ring import HERE, plan, unit

sys.path.append(str(HERE.parent / "rooms/tools"))
from count import read

LIMIT = 150_000
FOV, WIDE = 60, 16 / 9  # what the program opens upright, and its picture


def cells(me, folder):
    """Part -> its distances and, for each step, the boxes and numbers of its meshes."""
    f = Path(folder)
    steps = {s["part"]: (s["near"], s["middle"]) for s in json.loads((f / "steps.json").read_text(encoding="utf-8"))} if (f / "steps.json").exists() else {}
    files = [f / n for n in (("room.glb", "middle.glb", "far.glb") if steps else ("room.glb",))]
    out = {}
    for k, file in enumerate(files):
        for name, P, I in read(file):
            part = name.split("@")[-1] if "@" in name else name.rsplit(".", 1)[-1] if "." in name else ""
            c = out.setdefault(part, dict(at=steps.get(part), of=[[], [], []]))
            q = P[np.unique(I)]
            mid = (q.min(0) + q.max(0)) / 2
            c["of"][k].append((q.min(0), q.max(0), len(I), name, mid, float(np.linalg.norm(q - mid, axis=1).max())))
    for c in out.values():
        b = [m for l in c["of"] for m in l]
        c["box"] = np.min([m[0] for m in b], 0), np.max([m[1] for m in b], 0)
    return out


def step(c, eye):
    if c["at"] is None:
        return 0
    d = np.linalg.norm(np.maximum(np.maximum(c["box"][0] - eye, eye - c["box"][1]), 0))
    near, middle = (1.08 * v + .25 for v in c["at"])
    return 0 if d < near else 1 if d < middle else 2


def frustum(az, pitch=0.0):
    a, p = math.radians(az), math.radians(pitch)
    z = np.array([math.sin(a) * math.cos(p), math.sin(p), -math.cos(a) * math.cos(p)])
    x = unit(np.cross(z, [0, 1.0, 0]))
    y = np.cross(x, z)
    v = math.tan(math.radians(FOV / 2))
    h = v * WIDE
    return unit(np.array([z * h + x, z * h - x, z * v + y, z * v - y, z]))


def places(me):
    P = plan()
    Y, out = P["floors"][me], []
    for way in P["routes"][me]:
        w = np.asarray(way, float)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(w, axis=0), axis=1))]
        out += [(np.interp(t, s, w[:, 0]), np.interp(t, s, w[:, 1]), "walk") for t in np.arange(0, s[-1], .5)]
    b = np.array([q[:2] for q in out])
    for q in P["stands"]:
        if q["level"] == me:
            p = np.array([q["x"], q["z"]])
            n = b[np.argmin(np.linalg.norm(b - p, axis=1))]
            out.append((*(p + (n - p) / max(np.linalg.norm(n - p), 1e-6) * (q["r"] + .7)), q["id"]))
    return [(np.array([x, Y + 1.62, z]), w) for x, z, w in out]


AROUND = np.arange(0, 360, 15)
PLANES = np.stack([frustum(a) for a in AROUND])


def table(C):
    """All meshes of all steps in one row: the sphere round it, triangles, part, step."""
    rows = [(m[4], m[5], m[2], i, k) for i, c in enumerate(C.values()) for k, l in enumerate(c["of"]) for m in l]
    return [np.array(v) for v in zip(*rows)]


def look(C, T, eye):
    """Direction by part: the triangles drawn from here."""
    mid, r, n, part, k = T
    now = np.array([step(c, eye) for c in C.values()])
    on = (np.einsum("apj,mj->apm", PLANES, mid - eye) >= -r).all(1) & (k == now[part])
    out = np.zeros((len(AROUND), len(C)), int)
    for a in range(len(AROUND)):
        np.add.at(out[a], part[on[a]], n[on[a]])
    return out, now, int(on.sum(1).max())


if __name__ == "__main__":
    me, folder = sys.argv[1:3]
    C = cells(me, folder)
    T, names, all_, meshes = table(C), list(C), [], 0
    for eye, what in places(me):
        g, now, m = look(C, T, eye)
        meshes = max(meshes, m)
        all_ += [(int(q.sum()), what, [round(float(v), 1) for v in eye[[0, 2]]], int(a), q, now) for a, q in zip(AROUND, g)]
    all_.sort(key=lambda q: -q[0])
    n = np.array([q[0] for q in all_])
    print(f"{me}: {sum(m[2] for c in C.values() for m in c['of'][0]):,} triangles near; most in one view {n[0]:,}, half of the views under {int(np.median(n)):,}, {np.mean(n > LIMIT):.1%} of {len(n)} over {LIMIT:,}; at most {meshes} meshes in one view")
    for t, what, at, az, q, now in all_[:3]:
        print(f"  {t:,} from {at} ({what}) to {az} degrees: " + ", ".join(f"{names[i] or 'whole'} {q[i]:,}{('', ' middle', ' far')[now[i]]}" for i in np.argsort(-q)[:14] if q[i]))
    raise SystemExit(int(n[0] > LIMIT))
