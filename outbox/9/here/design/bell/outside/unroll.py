import json
import math
import sys
import time
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from forms import *

OUTDIR = HERE / "flat"
ys = np.linspace(PROFILE[0, 0], PROFILE[-1, 0], 6000)
RS = np.stack([OUT(ys), ys], 1)
ARC = np.r_[0, np.cumsum(np.hypot(*np.diff(RS, axis=0).T))]
TAN = np.gradient(RS, axis=0)
TAN /= np.linalg.norm(TAN, axis=1, keepdims=True)
TREE = cKDTree(RS)
S = lambda y: float(np.interp(y, RS[:, 1], ARC))
R_AT = lambda s: np.interp(s, ARC, RS[:, 0])


def part(name):
    z = np.load(HERE / f"parts/{name}.npz")
    return {k: z[k] for k in z.files}


INDEX = json.loads((HERE / "parts/index.json").read_text(encoding="utf-8"))
SKIN = {p["name"]: p["skin"] for p in INDEX["parts"]}


def onto(P):
    r = np.hypot(P[:, 0], P[:, 2])
    q = np.stack([r, P[:, 1]], 1)
    i = TREE.query(q)[1]
    d = q - RS[i]
    t = TAN[i]
    return ARC[i] + (d * t).sum(1), d[:, 0] * t[:, 1] - d[:, 1] * t[:, 0]


def wall(names, az0, step, wide, s0, s1, extra, own=()):
    pieces = []
    mid = az0 + step * (1 + extra) / 2
    lim = step * (1 + extra) / 2 + 6
    for name in names:
        q = part(name)
        P, Q = q["P"].astype(float), q["Q"]
        for m in (q["M"].astype(float) if "M" in q else [None]):
            X = P if m is None else P @ m[:, :3].T + m[:, 3]
            seed = 0.0
            if m is not None:
                a = math.degrees(math.atan2(m[0, 3], -m[2, 3]))
                if abs((a - mid + 180) % 360 - 180) > lim:
                    continue
                k = round(((a - az0) % step) * 50) + 131 * round(float(m[1, 3]) * 10)
                seed = (math.sin(k * 12.9898) * 43758.5453) % 1
            az = np.degrees(np.arctan2(X[:, 0], -X[:, 2]))
            a = (az - mid + 180) % 360 - 180
            f = a[Q]
            keep = (f.max(1) - f.min(1) < 90) & (np.abs(f.mean(1)) < lim)
            if not keep.any():
                continue
            s, off = onto(X)
            F = np.stack([(a + mid - az0) / step * wide, s - s0, off], 1)
            keep &= (s[Q].max(1) > s0 - 1) & (s[Q].min(1) < s1 + 1)
            if keep.any():
                pieces.append(dict(skin=SKIN[name], own=name.startswith(tuple(own)) if own else False, P=F, Q=Q[keep], T=q["T"][keep], K=q["K"][keep], E=q["E"], H=q["H"], R=np.full(len(P), seed)))
    return pieces


def save(tile, pieces, wide, high, px, fade, **more):
    OUTDIR.mkdir(exist_ok=True)
    bag, rows = {}, []
    by = {}
    for p in pieces:
        by.setdefault((p["skin"], bool(p["own"])), []).append(p)
    for i, ((skin, own), l) in enumerate(sorted(by.items())):
        four = [np.concatenate([p["Q"], p["Q"][:, 2:]], 1) if p["Q"].shape[1] == 3 else p["Q"] for p in l]
        assert all(p["Q"].shape[1] == 4 for p in l)
        at = np.cumsum([0] + [len(p["P"]) for p in l[:-1]])
        for k in "PTKEHR":
            bag[f"{i}{k}"] = np.concatenate([p[k] for p in l]).astype(np.float32)
        bag[f"{i}Q"] = np.concatenate([q + a for q, a in zip(four, at)]).astype(np.int32)
        rows.append(dict(skin=skin, own=own))
    np.savez(OUTDIR / f"{tile}.npz", **bag)
    job = dict(tile=tile, pieces=rows, wide=wide, high=high, px=px, fade=fade, **more)
    (OUTDIR / f"{tile}.json").write_text(json.dumps(job), encoding="utf-8")
    print(tile, "pieces", len(rows), "faces", sum(len(bag[f"{i}Q"]) for i in range(len(rows))), "metres", round(wide, 3), "x", round(high, 3), "px", px, flush=True)


def plain(tile, skin, wide, high, px, E=.35, H=.25, fade=(.12, .12), z=None):
    n, m = 8, 8
    x, y = np.meshgrid(np.linspace(-.1, wide * (1 + fade[0]) + .1, n + 1), np.linspace(-.1, high * (1 + fade[1]) + .1, m + 1))
    P = np.stack([x, y, 0 * x], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(m), np.arange(n), indexing="ij")
    a = (i * (n + 1) + j).ravel()
    Q = np.stack([a, a + 1, a + n + 2, a + n + 1], 1)
    T = P[Q][..., :2]
    save(tile, [dict(skin=skin, own=False, P=P, Q=Q, T=T, K=np.zeros_like(T), E=np.full(len(P), E), H=np.full(len(P), H), R=np.zeros(len(P)))], wide, high, px, fade)


WALLS = {}


def walls():
    low, mid_, high = S(19.35), S(43.35), S(69.95)
    say = {}

    def one(tile, names, step, s0, s1, w, own=(), az0=0.0):
        k = np.linspace(s0, s1, 200)
        wide = 2 * math.pi * float(R_AT(k).mean()) * step / 360
        h = s1 - s0
        px = [w, max(4, round(w * h / wide / 4) * 4)]
        save(tile, wall([n for n in names if n in SKIN], az0, step, wide, s0, s1, .10, own), wide, h, px, (.10, 0), glow=True, ao=.8)
        say[tile] = dict(step=step, wide=wide, s0=s0, s1=s1, az0=az0)
    beads = [n for n in SKIN if n.startswith("beads")]
    rolls = [n for n in SKIN if n.startswith("rolls")]
    one("walk", ["field-bell", "field-copper", "walk-frames", "walk-panes"] + rolls + beads, 3.75, S(PLAN["lip"]["y"]), low, 2048)
    one("wall-low", ["field-bell", "field-copper", "field-brass", "field-iron", "field-bidri", "band-signs", "band-creeper", "hang-front", "hang-back", "medals", "medal-eyes", "garlands", "field-bells", "arcade", "gallery", "gallery-bars"] + rolls + beads, 45, low, mid_, 4096, ("hang-front",))
    one("wall-high", ["field-iron", "field-bidri", "field-silver", "field-gold", "band-creeper", "up-front", "up-back", "shoulder-0", "shoulder-1", "shoulder-2"] + rolls + beads, 45, mid_, high, 3072, ("up-front",))
    (OUTDIR / "walls.json").write_text(json.dumps(say, indent=1), encoding="utf-8")


if __name__ == "__main__":
    t0 = time.time()
    walls()
    print(round(time.time() - t0, 1), "s")
