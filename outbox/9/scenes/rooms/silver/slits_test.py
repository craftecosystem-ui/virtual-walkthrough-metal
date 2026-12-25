"""Is the shell shut everywhere but in the four slits? The looks are those of room-check (four eyes, a point every 20 cm).

python slits_test.py [mm]   the slits are taken wider by so much, 120 by itself, because a look rises while it crosses the thickness of the wall
A shell with one sheet taken away must fail, or the test proves nothing."""
import json
import math
import sys

import numpy as np

import build
from form import BELLS, PLAN

C = build.C
TAU = 2 * math.pi
SHELL = ("frontA", "frontB", "backA", "backB", "sheet", "ring")


def glb(f):
    b = f.read_bytes()
    n = int.from_bytes(b[12:16], "little")
    g, B = json.loads(b[20:20 + n]), b[28 + n:]

    def get(i):
        a = g["accessors"][i]
        v = g["bufferViews"][a["bufferView"]]
        return np.frombuffer(B, {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]], a["count"] * (3 if a["type"] == "VEC3" else 1), v.get("byteOffset", 0) + a.get("byteOffset", 0))
    return {m.get("name", str(i)): np.concatenate([get(p["attributes"]["POSITION"]).reshape(-1, 3)[get(p["indices"]).reshape(-1, 3).astype(int)] for p in m["primitives"]]) for i, m in enumerate(g["meshes"])}


def aims(b):
    cx, cz = b["centre"]
    end, q, n0 = b["lip"] + b["high"], np.array(b["radius"]), b["out"]
    out = []
    for y in np.arange(b["lip"] + .35, end - .3, .2):
        w = np.interp(y, q[:, 0], q[:, 1])
        n = math.ceil(TAU * w / .2)
        for k in range(n):
            a = TAU * (k + .5) / n
            f0 = n0[int(k / n * len(n0) + .5) % len(n0)][0]
            t = a + math.radians(b["az"])
            out.append((cx + w * f0 * math.sin(t), y, cz - w * f0 * math.cos(t)))
    return np.array(out)


def opened(V, p, M):
    """which of the looks from p to the points M meet nothing"""
    D = M - p
    D /= np.linalg.norm(D, axis=1, keepdims=True)
    ang = lambda d: (np.arctan2(d[..., 0], -d[..., 2]), np.arcsin(np.clip(d[..., 1] / np.maximum(np.linalg.norm(d, axis=-1), 1e-9), -1, 1)))
    ta, te = ang(V - p)
    a, e = ang(D)
    wrap = ta.max(1) - ta.min(1) > math.pi
    ta = np.where(wrap[:, None] & (ta < 0), ta + TAU, ta)
    lo, hi, el, eh = ta.min(1) - 1e-4, ta.max(1) + 1e-4, te.min(1) - 1e-3, te.max(1) + 1e-3
    high = eh > 1.35
    free = np.ones(len(M), bool)
    step = .02
    for i in np.unique(np.floor(a / step)):
        rays = np.where(np.floor(a / step) == i)[0]
        x0, x1 = i * step, (i + 1) * step
        near = high | ((lo < x1) & (hi > x0)) | ((lo < x1 + TAU) & (hi > x0 + TAU))
        T = V[near]
        e1, e2, s = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0], p - T[:, 0]
        q = np.cross(s, e1)
        for j in np.array_split(rays, max(1, len(rays) // 24)):
            h = np.cross(D[j][:, None], e2[None])
            det = np.einsum("ijk,jk->ij", h, e1)
            det = np.where(np.abs(det) < 1e-14, 1e-14, det)
            u = np.einsum("ijk,jk->ij", h, s) / det
            v = D[j] @ q.T / det
            t = np.einsum("jk,jk->j", e2, q)[None] / det
            free[j] = ~((u >= 0) & (v >= 0) & (u + v <= 1) & (t > .01)).any(1)
    return free


def outside_slits(P, more):
    """open points that are not in one of the slits"""
    t = np.arctan2(P[:, 0] - C[0], -(P[:, 2] - C[2])) - build.H.az
    d = (t + TAU / 8) % (TAU / 4) - TAU / 8
    w = np.hypot(P[:, 0] - C[0], P[:, 2] - C[2]) * np.abs(np.sin(d))
    y = np.clip(P[:, 1], build.SLIT["lo"], build.SLIT["hi"])
    wide = np.maximum(build.half(y), build.SLIT["half"] * .7)
    return (w > wide + more) | (P[:, 1] < build.SLIT["lo"] - more) | (P[:, 1] > build.SLIT["hi"] + more)


def main(more=.12):
    b = next(b for b in PLAN["bells"] if b["id"] == "silver")
    G = glb(BELLS / "shapes" / "silver" / "next" / "room.glb")
    M = aims(b)
    ok = True
    for what in ("whole", "one piece away"):
        V = np.concatenate([v for k, v in G.items() if k in SHELL and (what == "whole" or k != "frontA")]).astype(np.float64)
        n = bad = 0
        for g in (20, 110, 200, 290):
            p = np.array([C[0] + 3 * math.sin(math.radians(g)), PLAN["eye"], C[2] - 3 * math.cos(math.radians(g))])
            P = M[opened(V, p, M)]
            n += len(P)
            o = outside_slits(P, more)
            bad += int(o.sum())
            if what == "whole" and o.any():
                print("  not a slit:", P[o][:6].round(2).tolist())
        print(f"{what}: {n} of {4 * len(M)} looks go out, {bad} of them not through a slit")
        ok &= (bad == 0) if what == "whole" else (bad > 0)
    print("shut but for the slits" if ok else "FAILS")
    return ok


if __name__ == "__main__":
    sys.exit(not main(float(sys.argv[1]) / 1000 if len(sys.argv) > 1 else .12))
