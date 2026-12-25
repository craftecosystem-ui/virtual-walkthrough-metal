"""The walls unrolled, as a sheet of lines: python elevation.py voice   ->  design sheet voice.svg beside the room's job.
Lines are the true edges of the shapes; what stands behind something else is left out. Metres on both sides."""
import importlib
import json
import sys

import numpy as np

from ring import HERE, OUT, plan

me = sys.argv[1]
M = importlib.import_module(me)
z = np.load(OUT / me / "room.npz")
Y, HIGH = plan()["floors"][me], {"voice": 9.8, "body": 5.0, "sky": 8.8}[me]
if me == "body":
    middle = lambda a: 18.6 + 0 * a
else:
    middle = lambda a: (M.inner(a) + M.outer(a)) / 2
TONE = {"gold": "#8a6410", "brass": "#8a6410", "line": "#8a6410", "pipe": "#8a6410", "gong": "#7a4a2a", "pearl": "#8a6410", "scale": "#8a6410", "glow": "#c8781e", "star": "#c8781e", "silver": "#55606e", "mirror": "#55606e", "garnet": "#a02a1c", "topaz": "#b06a10", "emerald": "#1f7a45", "lapis": "#24479a"}


def edges(part, sign):
    """Creases and rims of all shapes of one half, with the tone of their metal."""
    P, I, tone = [], [], []
    b = 0
    for m in z["names"]:
        if not str(m).endswith("." + part):
            continue
        p, i = z[f"{m}/P"].astype(float), z[f"{m}/I"].astype(int)
        skin = str(m).split(".")[0][2:]
        P.append(p), I.append(i + b), tone.append(np.full(len(i), list(TONE).index(skin) if skin in TONE else -1))
        b += len(p)
    P, I, tone = np.concatenate(P), np.concatenate(I), np.concatenate(tone)
    _, first, same = np.unique(np.round(P, 3), axis=0, return_index=True, return_inverse=True)
    W = same.reshape(-1)[I]
    N = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    E = np.sort(np.concatenate([W[:, [0, 1]], W[:, [1, 2]], W[:, [2, 0]]]), 1)
    f = np.tile(np.arange(len(W)), 3)
    k = np.lexsort((E[:, 1], E[:, 0]))
    E, f = E[k], f[k]
    new = np.r_[True, (E[1:] != E[:-1]).any(1)]
    at = np.flatnonzero(new)
    n = np.diff(np.r_[at, len(E)])
    c = np.ones(len(at))
    two = n == 2
    c[two] = np.einsum("ij,ij->i", N[f[at[two]]], N[f[at[two] + 1]])
    Q = P[first]
    see = Q[E[at, 0]] * [1, 0, 1] * sign  # outlines too: one side of the edge looks at us, the other does not
    see /= np.linalg.norm(see, axis=1, keepdims=True) + 1e-9
    rim = np.zeros(len(at), bool)
    s0, s1 = (np.einsum("ij,ij->i", N[f[at[two] + k]], see[two]) for k in (0, 1))
    rim[two] = s0 * s1 < 0
    keep = (n == 1) | (two & (c < .80)) | rim
    return P, I, Q[E[at[keep]]], tone[f[at[keep]]]


def unroll(p, side, sign):
    x = p[..., 0] * side
    a = np.degrees(np.arctan2(x, -p[..., 2]))
    r = np.hypot(p[..., 0], p[..., 2])
    return a, p[..., 1] - Y, (r - middle(a)) * sign


def sheet(part, sign, wide, cell=.035):
    side = 1 if part == "east" else -1
    P, I, E, tone = edges(part, sign)
    a0, a1 = 13.4, 166.6
    X = lambda a: (a - a0) / (a1 - a0) * wide * (sign if side > 0 else -sign) + (0 if sign * side > 0 else wide)
    T = P[I]
    area = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2
    rng = np.random.default_rng(1)
    Z = np.full((int(HIGH / cell) + 2, int(wide / cell) + 2), 99.0)
    n = np.minimum(np.ceil(area / cell ** 2 * 3).astype(int) + 2, 4000)
    for s in np.array_split(np.arange(len(T)), 40):
        k = np.repeat(s, n[s])
        u, v = rng.random(len(k)), rng.random(len(k))
        o = u + v > 1
        u[o], v[o] = 1 - u[o], 1 - v[o]
        p = T[k, 0] + (T[k, 1] - T[k, 0]) * u[:, None] + (T[k, 2] - T[k, 0]) * v[:, None]
        a, y, d = unroll(p, side, sign)
        ok = (d > 0) & (a > a0) & (a < a1) & (y > 0) & (y < HIGH)
        np.minimum.at(Z, ((y[ok] / cell).astype(int), (X(a[ok]) / cell).astype(int)), d[ok])
    out = {}
    m = 7
    t_ = np.linspace(0, 1, m)[None, :, None]
    p = E[:, None, 0] + (E[:, None, 1] - E[:, None, 0]) * t_
    a, y, d = unroll(p, side, sign)
    ok = (d > 0) & (a > a0) & (a < a1) & (y >= -.01) & (y < HIGH)
    x = X(np.clip(a, a0, a1))
    ok &= d < Z[np.clip((y / cell).astype(int), 0, Z.shape[0] - 1), np.clip((x / cell).astype(int), 0, Z.shape[1] - 1)] + .08
    all_ = ok.sum(1) >= m - 1
    long_ = np.hypot(x[:, -1] - x[:, 0], y[:, -1] - y[:, 0]) > (.05 if me == "body" else .02)
    segs = [(all_ & long_, 0, m - 1)] + [(~all_ & long_ & ok[:, q] & ok[:, q + 1], q, q + 1) for q in range(m - 1)]
    for k, i, j in segs:
        v = np.round(np.stack([x[k, i], HIGH - y[k, i], x[k, j], HIGH - y[k, j]], 1) * 100).astype(int)
        for t in np.unique(tone[k]):
            w_ = np.unique(v[tone[k] == t], axis=0)
            out.setdefault(int(t), []).extend(f"M{q[0]} {q[1]}l{q[2] - q[0]} {q[3] - q[1]}" for q in w_.tolist())
    q = {}
    for t, v in out.items():
        c = list(TONE.values())[t] if t >= 0 else "#3a332c"
        q[c] = q.get(c, "") + "".join(v)
    return dict(sorted(q.items()))


rows = [("east", 1, "East, outer wall"), ("east", -1, "East, wall of the shaft"), ("west", 1, "West, outer wall"), ("west", -1, "West, wall of the shaft")]
wide = {1: 2.67 * {"voice": 24, "body": 21.5, "sky": 21}[me], -1: 2.67 * {"voice": 13, "body": 15.5, "sky": 11.3}[me]}
gap, w = 190, int(max(wide.values()) * 100) + 200
svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {int(4 * (HIGH * 100 + gap) + 60)}" font-family="Georgia, serif">', f'<rect width="100%" height="100%" fill="#f7f2e8"/>']
for k, (part, sign, title) in enumerate(rows):
    svg.append(f'<g transform="translate(100 {int(k * (HIGH * 100 + gap) + 130)})"><text y="-30" font-size="60" fill="#3a332c">{M.__name__.title()}: {title}</text><path d="M0 {HIGH * 100:.0f}H{wide[sign] * 100:.0f}" stroke="#3a332c" stroke-width="5"/>')
    for c, d in sheet(part, sign, wide[sign]).items():
        svg.append(f'<path d="{d}" fill="none" stroke="{c}" stroke-width="1.6"/>')
    for m in range(0, int(HIGH) + 1):
        svg.append(f'<path d="M-30 {(HIGH - m) * 100:.0f}h20" stroke="#3a332c" stroke-width="3"/>')
    svg.append("</g>")
svg.append("</svg>")
f = HERE.parent / "rooms" / me / f"{me}-walls.svg"
f.parent.mkdir(exist_ok=True)
f.write_text("\n".join(svg), encoding="utf-8")
print(f, f.stat().st_size // 1024, "KB")
