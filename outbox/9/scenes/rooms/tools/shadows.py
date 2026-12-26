"""Shadows of the works and the room in the gleam of single lamps, for skins that are large and bare enough to show them.

python shadows.py <room>            for every skin named in job.json under "shadows": ["dishin", ...]; after beams.py
python shadows.py <room> <skin>...  for these skins
python shadows.py test              proves itself

A small lamp whose shadow is the point of the place may not be among the four strongest: "shadowLamps": {"dishin": ["dance"]} in job.json takes the lamps of that name first.

A gleam in the museum does not know what stands before its lamp. For each named skin the up to four lamps of `beams` that light it most are chosen here, and for every point of
the skin the share of the lamp's face is measured that can be seen from there (0 none, 1 all). `room.json` then says, at the skin:
  "shadow": {"file": "shadow-<skin>.npy", "box": [u0, v0, u1, v1], "beams": [7, 12, 3, 40]}
The file holds whole numbers 0 to 255 (255 = all of the lamp), rows x columns x lamps in the order of "beams" (places in `beams`, from 0). It covers only the box of the light
picture where the skin lies: a point with the light coordinates (u, v) is at column (u - u0) / (u1 - u0), row (v - v0) / (v1 - v0), the first row at v0, as in light.npy.
"""
import json
import math
import sys
import time
from pathlib import Path

import numpy as np
from scipy.ndimage import binary_erosion, distance_transform_edt

from beams import LUMA, points, sent

SIDE, MOST, LEAST, SAMPLES = 512, 4, .03, 16


def cover(U, w, h, most=3_000_000):
    """The points (column, row) each flat triangle U (n, 3, 2) covers, in portions: which triangle, point, the weights of its corners."""
    y0 = np.clip(np.ceil(U[..., 1].min(1) - .5), 0, h).astype(np.int64)
    y1 = np.clip(np.floor(U[..., 1].max(1) - .5) + 1, 0, h).astype(np.int64)
    e, f = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]
    D = e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]
    k = np.nonzero((y1 > y0) & (np.abs(D) > 1e-12) & (U[..., 0].max(1) > .5) & (U[..., 0].min(1) < w))[0]
    m = (y1 - y0)[k]
    t = np.repeat(k, m)                                   # one entry for each row of each triangle, then from edge to edge along it
    y = y0[t] + np.arange(len(t)) - np.repeat(np.cumsum(m) - m, m)
    lo, hi = np.full(len(t), np.inf), np.full(len(t), -np.inf)
    for i in range(3):
        a, b = U[t, i], U[t, (i + 1) % 3]
        d = b[:, 1] - a[:, 1]
        r = (y + .5 - a[:, 1]) / np.where(d == 0, 1, d)
        ok = (d != 0) & (r >= 0) & (r <= 1)
        x = a[:, 0] + r * (b[:, 0] - a[:, 0])
        lo, hi = np.where(ok, np.minimum(lo, x), lo), np.where(ok, np.maximum(hi, x), hi)
    ok = hi >= lo
    t, y, lo, hi = t[ok], y[ok], np.clip(np.ceil(lo[ok] - .5 - 1e-6), 0, w).astype(np.int64), np.clip(np.floor(hi[ok] - .5 + 1e-6) + 1, 0, w).astype(np.int64)
    ok = hi > lo
    t, y, lo, n = t[ok], y[ok], lo[ok], (hi - lo)[ok]
    ends, i = np.cumsum(n), 0
    while i < len(t):
        j = max(i + 1, int(np.searchsorted(ends, (ends[i - 1] if i else 0) + most, side="right")))
        q, r = np.repeat(t[i:j], n[i:j]), np.repeat(y[i:j], n[i:j])
        x = np.repeat(lo[i:j] - (np.cumsum(n[i:j]) - n[i:j]), n[i:j]) + np.arange(len(q))
        px, py = x + .5 - U[q, 0, 0], r + .5 - U[q, 0, 1]
        v, u = (px * f[q, 1] - py * f[q, 0]) / D[q], (py * e[q, 0] - px * e[q, 1]) / D[q]
        yield q, x, r, np.stack([1 - u - v, v, u], 1)
        i = j


def lay(P, N, L, I, side=SIDE):
    """Place and direction of every point of a skin's own picture."""
    lo, hi = L.min(0), L.max(0)
    size = np.maximum(16, np.round((hi - lo) / (hi - lo).max() * side)).astype(int)
    w, h = size
    pad = (hi - lo) * 2 / size
    box = np.r_[lo - pad, hi + pad]
    U = ((L - box[:2]) / (box[2:] - box[:2]) * size)[I]
    p, n, got = np.zeros((h, w, 3), np.float32), np.zeros((h, w, 3), np.float32), np.zeros((h, w), bool)
    for t, x, y, b in cover(U, w, h):
        p[y, x], n[y, x], got[y, x] = (P[I[t]] * b[..., None]).sum(1), (N[I[t]] * b[..., None]).sum(1), True
    n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9)
    return box, p, n, got


def spread_out(q, n):
    """n places spread evenly on the lamp's shining face."""
    at = np.asarray(q["at"], float)
    to = np.asarray(q["to"], float) - at if q.get("to") else np.array([0, -1.0, 0])
    to /= np.linalg.norm(to)
    x = np.cross(to, [0, 1, 0] if abs(to[1]) < .95 else [1, 0, 0])
    x /= np.linalg.norm(x)
    y = np.cross(x, to)
    i = np.arange(n) + .5
    s = q.get("size", .1)
    if hasattr(s, "__len__"):
        a, b = (i / n - .5) * s[0], ((i * .6180339887) % 1 - .5) * s[1]
    else:
        r, f = np.sqrt(i / n) * s * (.5 if q["kind"] == "AREA" else 1), i * 2.399963
        a, b = r * np.cos(f), r * np.sin(f)
    return at + a[:, None] * x + b[:, None] * y


def seen(eye, P, N, blocks, fine):
    """For every point P: does it see the place `eye`? blocks: lists of triangles (n, 3, 3); one answer for each list."""
    d = P - eye
    D = np.linalg.norm(d, axis=1)
    grain = np.abs((d * N).sum(1)) / np.maximum(D, 1e-9)
    ans = np.ones((len(blocks), len(P)), bool)
    mid = d.mean(0) / np.linalg.norm(d.mean(0))
    e1 = np.cross(mid, [0, 1, 0] if abs(mid[1]) < .9 else [1, 0, 0])
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(mid, e1)
    c = np.stack([d @ e1, d @ e2, d @ mid], 1)
    face = np.abs(c).argmax(1)
    back = np.take_along_axis(c, face[:, None], 1)[:, 0] < 0
    for f in range(6):
        k = np.nonzero((face == f // 2) & (back == bool(f % 2)))[0]
        if not len(k):
            continue
        z, x, y = f // 2, (f // 2 + 1) % 3, (f // 2 + 2) % 3
        way = -1 if f % 2 else 1
        Z = c[k, z] * way
        uv = c[k][:, [x, y]] / Z[:, None]
        lo, hi = uv.min(0) - 1e-3, uv.max(0) + 1e-3
        size = np.maximum(8, np.round((hi - lo) / (hi - lo).max() * fine)).astype(int)
        w, h = size
        cell = np.floor((uv - lo) / (hi - lo) * size).astype(int).clip(0, size - 1)
        for b, T in enumerate(blocks):
            q = T - eye
            q = np.stack([q @ e1, q @ e2, q @ mid], 2)
            q = q[..., [x, y, z]] * [1, 1, way]
            q = q[(q[..., 2] > .004).any(1) & (q[..., 2].min(1) < Z.max())]
            q = clip(q)
            S = q[..., :2] / q[..., 2:]
            g = ((S.max(1) > lo) & (S.min(1) < hi)).all(1)
            S, inv = (S[g] - lo) / (hi - lo) * size, 1 / q[g][..., 2]
            deep = np.zeros(w * h)
            for t, px, py, v in cover(S, w, h):
                np.maximum.at(deep, py * w + px, (inv[t] * v).sum(1))
            step = Z * ((hi - lo) / size).max() * D[k] / Z
            slack = .004 + 1.5 * step * np.minimum(np.sqrt(1 - grain[k] ** 2) / np.maximum(grain[k], .05), 12)
            ans[b, k] = deep[cell[:, 1] * w + cell[:, 0]] <= 1 / np.maximum(Z - slack * Z / D[k], 1e-3)
    return ans


def between(q, P, T):
    """The triangles that may stand between the lamp and the skin; the others need not be drawn."""
    eye = np.asarray(q["at"], float)
    s = float(np.max(q.get("size", .1)))
    d = P - eye
    D = np.linalg.norm(d, axis=1)
    mid = (d / D[:, None]).mean(0)
    mid /= np.linalg.norm(mid)
    wide = math.acos(np.clip((d @ mid / D).min(), -1, 1))
    m = T.mean(1) - eye
    r = np.linalg.norm(T - T.mean(1, keepdims=True), axis=2).max(1) + s
    M = np.linalg.norm(m, axis=1)
    return T[(M < D.max() + r) & ((M < 2 * r) | (np.arccos(np.clip(m @ mid / np.maximum(M, 1e-9), -1, 1)) < wide + s / D.min() + np.arcsin(np.minimum(r / np.maximum(M, 1e-9), 1))))]


def clip(q, near=.004):
    """Cuts off what lies behind the eye."""
    out = [q[(q[..., 2] > near).all(1)]]
    for r in q[(q[..., 2] > near).any(1) & ~(q[..., 2] > near).all(1)]:
        p = []
        for i in range(3):
            a, b = r[i], r[(i + 1) % 3]
            if a[2] > near:
                p.append(a)
            if (a[2] > near) != (b[2] > near):
                p.append(a + (b - a) * (near - a[2]) / (b[2] - a[2]))
        out.append(np.array([[p[0], p[i], p[i + 1]] for i in range(1, len(p) - 1)]))
    return np.concatenate([v for v in out if len(v)]) if any(map(len, out)) else np.zeros((0, 3, 3))


def strongest(beams, lights, P, N, must=()):
    """The lamps whose light falls most on the skin, with nothing in the way; some give no gleam. Those of a name in `must` come before all others."""
    e = []
    for b, q in zip(beams, lights):
        if b.get("gleam") is False:
            e.append(0)
            continue
        v, d, _ = sent(q, P)
        e.append(float((v * np.clip((d * N).sum(1), 0, None)).mean() * np.dot(q["colour"], LUMA)))
    e = np.array(e)
    first = np.array([q.get("name") in must for q in lights]) & (e > 0)
    return [(int(i), float(e[i] / e.sum())) for i in np.lexsort((-e, ~first))[:MOST] if first[i] or e[i] > LEAST * e.sum()]


def measure(lights, p, n, got, blocks, samples=SAMPLES, fine=900):
    """How much of each lamp arrives: with each list of blocks alone, and with all of them."""
    P, N = p[got].astype(float), n[got].astype(float)
    out = np.zeros((len(blocks) + 1, *got.shape, len(lights)), np.float32)
    inner = binary_erosion(got, iterations=2)             # at the very edge a point sees the wall it touches: it takes what its neighbour has
    far = distance_transform_edt(~(inner if inner.any() else got), return_distances=False, return_indices=True)
    for i, q in enumerate(lights):
        sum_ = np.zeros((len(blocks) + 1, len(P)), np.float32)
        way = [between(q, P, T) for T in blocks]
        many = samples * (4 if np.max(q.get("size", .1)) > .15 else 1)   # a wide lamp throws a wide edge, few places on it would show as steps
        for eye in spread_out(q, many):
            side = np.sign(((eye - P) * N).sum(1))[:, None]
            a = seen(eye, P + N * side * .003, N, way, fine)
            sum_ += np.concatenate([a, a.all(0)[None]])
        for b in range(len(sum_)):
            m = np.zeros(got.shape, np.float32)
            m[got] = sum_[b] / many
            out[b, ..., i] = m[tuple(far)]
    return out


def triangles(P, I):
    return P[I.reshape(-1, 3).astype(np.int64)].astype(np.float64)


def works(info, folder):
    out = []
    for w in info.get("works", []):
        d = folder / w["id"]
        if not (d / "info.json").exists():
            print("shadows.py:", w["id"], "is not here, it throws no shadow")
            continue
        a = math.radians(w.get("turn", 0))
        R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
        M = np.array(w.get("pose", np.eye(3)), float)
        for i in range(len(json.loads((d / "info.json").read_text(encoding="utf-8")))):
            P, I = np.fromfile(d / f"{i}.P", np.float32).reshape(-1, 3), np.fromfile(d / f"{i}.I", np.uint32)
            out.append(triangles((P * w.get("scale", 1) @ M.T + np.array(w.get("shift", (0, 0, 0)), float)) @ R.T + np.array([w["x"], w["y"], w["z"]]), I))
    return np.concatenate(out) if out else np.zeros((0, 3, 3))


def main(me, named):
    from beams import lights_of, stands_in
    from form import BELLS, ROOMS
    at, p = BELLS / "shapes" / me, ROOMS / me / "room.json"
    f = Path(__file__).resolve().parents[1] / me / "job.json"
    job = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    named = named or job.get("shadows", [])
    if not named:
        return
    t0 = time.time()
    info, room, z = json.loads((at / "info.json").read_text(encoding="utf-8")), json.loads(p.read_text(encoding="utf-8")), np.load(at / "room.web")
    lights = [q for q in lights_of(info, job) if stands_in(q, room.get("lamps", [])) in ("beams", "dark")]
    if len(lights) != len(room["beams"]):
        raise SystemExit(f"shadows.py: {len(room['beams'])} beams in room.json, {len(lights)} in the scene: run beams.py first")
    ghosts = set(info.get("ghosts", []))
    blocks = [np.concatenate([triangles(z[f"{s}/P"], z[f"{s}/I"]) for s in map(str, z["names"]) if s not in ghosts]), works(info, BELLS / "works")]
    print(f"shadows.py: {me}: {len(blocks[0])} triangles of the room, {len(blocks[1])} of its works")
    for s in named:
        P, N, L, I = (z[f"{s}/{k}"] for k in "PNLI")
        I = I.reshape(-1, 3).astype(np.int64)
        box, q, n, got = lay(P.astype(np.float64), N, L.astype(np.float64), I)
        best = strongest(room["beams"], lights, *points(P, N, I, 4000, np.random.default_rng(1)), job.get("shadowLamps", {}).get(s, ()))
        if not best:
            print("shadows.py:", s, "is lit by no lamp of `beams`")
            continue
        m = measure([lights[i] for i, _ in best], q, n, got, blocks)
        file = f"shadow-{s}.npy"
        np.save(p.parent / file, np.round(m[-1] * 255).astype(np.uint8))
        room["skins"][s]["shadow"] = {"file": file, "box": [round(float(v), 6) for v in box], "beams": [i for i, _ in best]}
        grain = float(np.median(np.linalg.norm(np.diff(q, axis=1)[got[:, 1:] & got[:, :-1]], axis=1))) * 100
        print(f"  {s}: {got.shape[1]} x {got.shape[0]}, one point {grain:.1f} cm, {got.mean() * 100:.0f} % of the picture used, {time.time() - t0:.0f} s")
        for k, (i, share) in enumerate(best):
            print(f"    beam {i} ({lights[i]['name']}): {share * 100:.0f} % of the lamps' light there; the room lets {m[0][got][:, k].mean() * 100:.0f} % of it arrive, with the works {m[-1][got][:, k].mean() * 100:.0f} %")
    p.write_text(json.dumps(room, indent=1), encoding="utf-8")


def test():
    g = np.linspace(-1, 1, 41)
    x, y = np.meshgrid(g, g)
    P = np.stack([x.ravel(), 0 * x.ravel(), y.ravel()], 1)
    k = (np.arange(40)[:, None] * 41 + np.arange(40)).ravel()
    I = np.concatenate([np.stack([k, k + 41, k + 1], 1), np.stack([k + 1, k + 41, k + 42], 1)])
    N, L = np.tile([0, 1.0, 0], (len(P), 1)), P[:, [0, 2]] * .1 + .3
    box, p, n, got = lay(P, N, L, I, 200)
    assert got.mean() > .95 and abs(p[got][:, 1]).max() < 1e-6 and abs(box[0] - .2) < .003
    row, col = 150, 50                                    # light coordinates and places belong together
    assert np.allclose(p[row, col, [0, 2]], ((box[:2] + (np.array([col, row]) + .5) / [200, 200] * (box[2:] - box[:2])) - .3) / .1, atol=1e-3)
    plate = P * [.2, 1, .2] + [0, .5, 0]                  # a board of 40 x 40 cm, half way to the lamp: its shadow is twice as large
    for size, soft in ((.001, 0), (.10, .1)):
        lamp = dict(name="a", kind="SPOT", at=[0, 1, 0], to=[0, 0, 0], power=1, colour=[1, 1, 1], wide=150, size=size)
        m = measure([lamp], p, n, got, [triangles(P, I), triangles(plate, I)], 32, 600)
        assert m[0][got].min() == 1, "the floor shades itself"
        s, q = m[-1][100, got[100], 0], p[100, got[100], 0]
        assert (s[np.abs(q) < .4 - soft * 1.1 - .02] == 0).all() and (s[(np.abs(q) > .4 + soft * 1.1 + .02)] == 1).all(), (size, s)
        assert soft == 0 or .3 < np.interp(.4, q[q > 0], s[q > 0]) < .7, s
    many = [dict(lamp, name="weak" if i == 5 else "strong", at=[0, 1.0, 0], power=.01 if i == 5 else 10 + i, blend=0) for i in range(6)]
    picked = [strongest([{}] * 6, many, P, N, must)[0][0] for must in ((), ("weak",))]
    assert picked == [4, 5], f"the lamp that was asked for is not taken: {picked}"
    print("shadows.py: place, size and soft edge of a shadow are right")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    test() if sys.argv[1:] == ["test"] else main(sys.argv[1], sys.argv[2:])
