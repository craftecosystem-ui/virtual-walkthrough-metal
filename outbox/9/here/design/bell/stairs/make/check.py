import io
import json
import math
import sys
from contextlib import redirect_stdout
from pathlib import Path

import numpy as np

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE.parent / "bells2/make"))
sys.path.insert(0, str(HERE / "make"))
import joints
from measure import HALF, LAND, PLAN, RINGS, Leg

CORE = 25.9


def cast(T, o, D, far=60.0):
    a, e1, e2 = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
    s = o - a
    q = np.cross(s, e1)
    best, face = np.full(len(D), far), np.full(len(D), -1)
    for i in range(0, len(D), 20):
        d = D[i:i + 20]
        p = np.cross(d[:, None], e2[None])
        det = (p * e1[None]).sum(-1)
        ok = np.abs(det) > 1e-12
        inv = 1 / np.where(ok, det, 1)
        u = (p * s[None]).sum(-1) * inv
        v = (d @ q.T) * inv
        t = (q * e2).sum(-1)[None] * inv
        t = np.where(ok & (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 1e-4), t, far)
        k = t.argmin(1)
        best[i:i + 20] = t[np.arange(len(d)), k]
        face[i:i + 20] = np.where(best[i:i + 20] < far, k, -1)
    return best, face


def local(g, P):
    az = (np.degrees(np.arctan2(P[..., 0], -P[..., 2])) - g.a0 + 30) % 360 - 30
    t = az / 180
    return t, np.hypot(P[..., 0], P[..., 2]) - g.r(np.clip(t, 0, 1)), P[..., 1] - g.y(np.clip(t, 0, 1))


def walk(g, T):
    c = T.mean(1)
    t, x, h = local(g, c)
    level, low, holes, n = [], [], 0, 0
    for a in np.linspace(g.land0 + .004, 1 - g.land1 - .004, 200):
        near = T[np.abs(t - a) < .03]
        if np.abs(g.t_riser - a).min() * math.pi * g.r0 < .06:
            continue
        for b in (-1.1, -.6, 0, .6, 1.1):
            y = float(g.tread(a))
            o = g.place(a, b, y + 1.0)
            d, _ = cast(near, o, np.array([[0, -1., 0], [0, 1., 0]]))
            n += 1
            if d[0] > 1.3:
                holes += 1
                continue
            level.append(1.0 - d[0])
            low.append(1.0 + d[1] - (1.0 - d[0]))
    V = T.reshape(-1, 3)
    t, x, h = local(g, V)
    i = (h > .35) & (h < 2.0) & (t > g.land0 + .001) & (t < 1 - g.land1 - .001)
    gate = (h > .35) & (h < 1.5) & (np.abs(t - g.land0) < .004)
    wide = lambda v: v[v > 0].min() - v[v < 0].max()
    return n, holes, np.array(level), np.array(low), wide(x[i]), wide(x[gate])


def door(g, e, d, top):
    s = np.arange(0, 60, .05)[:, None]
    P = e + d * s
    t, x, h = local(g, P)
    az = ((np.degrees(np.arctan2(P[:, 0], -P[:, 2])) - g.a0) + 540) % 360 - 180
    end = 1 + LAND if top else 1 - g.land1
    if not hasattr(g, "behind"):
        g.behind = 9 if g.ring == "fire" else Leg(RINGS[RINGS.index(g.ring) - 1], "west").land1
    gone = (t < -g.behind) | (t > end)
    if gone.any():
        i = int(np.argmax(gone))
        if abs(x[max(0, i - 1)]) < 1.45 and h[max(0, i - 1)] < 3.3:
            return True
    for lv, a in ((g.ring, 0), (g.next, 180)):
        q = np.radians((az - a + 180) % 360 - 180)
        r = np.hypot(P[:, 0], P[:, 2])
        side = np.abs(r * np.sin(q)) < 1.52
        y = P[:, 1] - PLAN["floors"][lv]
        ok = side & (np.abs(q) < .2) & (y > -.1) & (y < 2.6)
        out = {"mouth": CORE, "market": CORE, "field": 31.0, "voice": 31.0}.get(lv, 99)
        if ((r < PLAN["lay"][lv]["edge"] + .03) & ok).any() or ((r > out - .03) & ok).any():
            return True
    return False


def seen(g, T, every=10):
    M = 420
    i = np.arange(M)
    y = 1 - (2 * i + 1) / M
    D = np.stack([np.sqrt(1 - y * y) * np.cos(i * 2.399963), y, np.sqrt(1 - y * y) * np.sin(i * 2.399963)], 1)
    top = g.next == "lamp"
    c = T.mean(1)
    N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    gaps, back, doors, shots, where, behind = 0, 0, 0, 0, [], []
    spots = [(0, .0), (0, .8), (.012, -.8)] + [(a, b) for a, b in zip(np.linspace(.04, .96, every), [0, .7, -.7] * every)] + ([(1, 0), (.99, .8)] if top else [])
    for a, b in spots:
        e = g.place(a, b, float(g.tread(a)) + 1.62)
        near = np.linalg.norm(c - e, axis=1) < 32
        d, f = cast(T[near], e, D)
        shots += M
        n = N[near]
        hit = f >= 0
        b_ = hit.copy()
        b_[hit] = (n[f[hit]] * D[hit]).sum(1) > 0
        back += int(b_.sum())
        behind += [np.round(e + D[k] * d[k], 1).tolist() for k in np.flatnonzero(b_)[:2]]
        for k in np.flatnonzero(~hit):
            if door(g, e, D[k], top):
                doors += 1
            else:
                gaps += 1
                where.append((np.round(e, 1).tolist(), np.round(D[k], 2).tolist()))
    return shots, gaps, back, doors, where, behind


def main(me):
    ring, _, side = me.split("-")
    g = Leg(ring, side)
    lines, bad = [], []
    for f in ("room", "far"):
        T, names = joints.read(HERE / "trial/rooms" / me / f"{f}.glb")
        out = io.StringIO()
        with redirect_stdout(out):
            c = joints.check(T, names, f"{f}.glb: ")
        lines += out.getvalue().rstrip().split("\n")
        for n, what in zip(c, ("corners in an edge", "needles", "in one plane")):
            if n:
                bad.append(f"{f}: {n} {what}")
        if f == "far":
            s, gaps, back, doors, where, _ = seen(g, T, 6)
            lines.append(f"far list from inside: {gaps} gaps, {back} faces from behind in {s} looks")
            continue
        n, holes, lv, lo, wide, gate = walk(g, T)
        lines.append(f"walk: {n} places, {holes} without a floor; floor off its tread {np.abs(lv).max() * 1000:.1f} mm at most; headroom {lo.min():.2f} m least; clear between the fittings {wide:.2f} m, in the drawplate {gate:.2f} m")
        s, gaps, back, doors, where, behind = seen(g, T)
        lines.append(f"looks: {s}, {doors} through doors, {gaps} gaps {where[:3]}, {back} faces from behind {behind[:4]}")
        if holes or np.abs(lv).max() > .012 or lo.min() < 2.1 or wide < 2.4:
            bad.append("walk")
        if gaps > s / 1000:
            bad.append(f"{gaps} gaps")
        if back > s / 1000:
            bad.append(f"{back} faces from behind")
        if "proof" in sys.argv:
            t, x, h = local(g, T.mean(1))
            keep = ~((np.abs(t - .5) < .04) & (h > 1.4))
            print("broken case, a piece of vault taken out: gaps", seen(g, T[keep])[1])
            keep = ~((np.abs(t - .5) < .01) & (np.abs(h) < .15) & (np.abs(x) < 1.0))
            print("broken case, a tread taken out: places without a floor", walk(g, T[keep])[1])
    text = f"{me}: {'; '.join(bad) if bad else 'holds'}\n" + "\n".join(lines) + "\n"
    (HERE / "shapes" / me / "check.txt").write_text(text, encoding="utf-8")
    print(text)


if __name__ == "__main__":
    for a in sys.argv[1:]:
        if a != "proof":
            main(a)
