import json
import math
import re
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
PLAN = json.loads((HERE.parent / "plan.json").read_text(encoding="utf-8"))
MAKE = (HERE.parent / "stairs/make/stairs.py").read_text(encoding="utf-8")
SAID = re.sub(r"\s+", " ", (HERE.parent / "stairs/README.md").read_text(encoding="utf-8"))
EDGE = .06


def openings():
    levels = re.findall(r'"(\w+)": [\d.]+', re.search(r"NICHE = \{([^}]*)\}", MAKE).group(1))
    wide, high = (float(v) for v in re.search(r"\(([\d.]+), ([\d.]+)\) if level in NICHE", MAKE).groups())
    niche = MAKE[MAKE.index("def niche("):]
    e = float(re.search(r"\be = ([\d.]+)", niche).group(1))
    low = float(re.search(r"lo, hi = (-?[\d.]+)", niche).group(1))
    out = [dict(level=l, az=az, half=round(wide + e, 4), low=round(PLAN["floors"][l] + low, 4), top=round(PLAN["floors"][l] + high + e, 4), floor=PLAN["floors"][l]) for l in levels for az in (0, 180)]
    want = re.search(r"An opening in the wall at r ([\d.]+), at 0 and 180 degrees, at Field and at Voice: ([\d.]+) m wide, from ([\d.]+) m under the floor \(([\d.]+) and ([\d.]+)\) to ([\d.]+) m above it", SAID)
    if not want:
        sys.exit("stairs/README.md no longer says where the niches need openings")
    r, w, under, f, v, up = (float(q) for q in want.groups())
    for o in out:
        if abs(o["half"] * 2 - w) > .002 or abs(o["floor"] - o["low"] - under) > .002 or abs(o["top"] - o["floor"] - up) > .002 or o["floor"] not in (f, v):
            sys.exit(f"the stairs' script and README do not agree: {o}")
    if sorted(levels) != ["field", "voice"]:
        sys.exit(f"other levels than Field and Voice: {levels}")
    for o in out:
        o |= dict(porch=False, turn=math.degrees(math.asin((o["half"] + EDGE) / 30.0)), cut=(o["low"], o["top"] + EDGE), clear=(29.3, 31.0), front=30.6, reveal=(29.70, 29.98), slack=0.0, foot=.006)
    wide, high = (float(v) for v in re.search(r'door_out = \{[^}]*"market": \(([\d.]+), ([\d.]+)\)', MAKE).groups())
    said = re.search(r"An opening in the wall at r ([\d.]+) at the Market, north and south: ([\d.]+) m wide, from y ([\d.]+) to ([\d.]+)\.", SAID)
    if not said:
        sys.exit("stairs/README.md no longer says where the Market needs an opening")
    r, w, lo, hi = (float(q) for q in said.groups())
    floor = PLAN["floors"]["market"]
    if abs(wide * 2 - w) > .002 or abs(floor - lo) > .002 or abs(floor + high - hi) > .002:
        sys.exit("the stairs' script and README do not agree about the Market")
    for az in (0, 180):
        out.append(dict(level="market", az=az, half=wide, low=lo - .02, top=round(floor + high, 4), floor=floor, porch=True, turn=math.degrees(1.32 / r), cut=(round(lo - .02, 4), round(hi + EDGE, 4)), clear=(r - .05, 28.15), front=28.3, reveal=(r - .04, 28.0), slack=.006, foot=.05))
    return out


def cover(P, F, Y, step):
    n = round(360 / step)
    hit = np.zeros((len(Y), n), bool)
    az, y = np.degrees(np.arctan2(P[:, 0], -P[:, 2])), P[:, 1]
    for t in F:
        a, h = az[t].copy(), y[t]
        a = a[0] + (a - a[0] + 180) % 360 - 180
        i = np.arange(math.ceil(a.min() / step - 1e-9), math.floor(a.max() / step + 1e-9) + 1)
        j = np.nonzero((Y >= h.min() - 1e-9) & (Y <= h.max() + 1e-9))[0]
        d = (a[1] - a[0]) * (h[2] - h[0]) - (a[2] - a[0]) * (h[1] - h[0])
        if not len(i) or not len(j) or abs(d) < 1e-12:
            continue
        A, H = np.meshgrid(i * step, Y[j])
        u = ((A - a[0]) * (h[2] - h[0]) - (a[2] - a[0]) * (H - h[0])) / d
        v = ((a[1] - a[0]) * (H - h[0]) - (A - a[0]) * (h[1] - h[0])) / d
        ok = (u >= -1e-4) & (v >= -1e-4) & (u + v <= 1 + 1e-4)
        J, I = np.meshgrid(j, i % n, indexing="ij")
        hit[J[ok], I[ok]] = True
    return hit


def along(P, F, axis, Q, lo, hi):
    j, k = [i for i in range(3) if i != axis]
    t = P[F]
    t = t[(t[..., axis].min(1) <= hi) & (t[..., axis].max(1) >= lo)]
    best = np.full(len(Q), np.nan)
    for a, b, c in t:
        d = (b[j] - a[j]) * (c[k] - a[k]) - (c[j] - a[j]) * (b[k] - a[k])
        if abs(d) < 1e-12:
            continue
        u = ((Q[:, 0] - a[j]) * (c[k] - a[k]) - (c[j] - a[j]) * (Q[:, 1] - a[k])) / d
        v = ((b[j] - a[j]) * (Q[:, 1] - a[k]) - (Q[:, 0] - a[j]) * (b[k] - a[k])) / d
        at = a[axis] + u * (b[axis] - a[axis]) + v * (c[axis] - a[axis])
        ok = (u >= 0) & (v >= 0) & (u + v <= 1) & (at >= lo) & (at <= hi)
        best[ok] = np.fmin(best[ok], at[ok])
    return best


def faults(parts, want, core):
    out = []
    skin = [(P, F) for n, P, F in parts if n == "core@core"]
    if not skin:
        return ["no core wall in this file"]
    P, F = skin[0]
    step = .1
    Y = np.arange(P[:, 1].min() + .03, P[:, 1].max() - .03, .05)
    hit, az = cover(P, F, Y, step), np.arange(round(360 / step)) * step
    may = np.zeros_like(hit)
    far = lambda c: np.abs((az - c + 180) % 360 - 180)
    for o in want:
        may |= (far(o["az"]) <= o["turn"] + step)[None] & ((Y >= o["cut"][0] - .06) & (Y <= o["cut"][1] + .06))[:, None]
    for c in (0, 180):
        may |= (far(c) <= math.degrees(1.32 / core) + step)[None] & ((Y >= -.06) & (Y <= 3.31))[:, None]
    bad = np.argwhere(~hit & ~may)
    if len(bad):
        i, j = bad[0]
        out.append(f"the core wall is open where nobody asked: {len(bad)} places, first at {az[j]:.1f} degrees, y {Y[i]:.2f}")
    X = np.concatenate([p for _, p, _ in parts])
    k = np.cumsum([0] + [len(p) for _, p, _ in parts[:-1]])
    G = np.concatenate([f + s for (_, _, f), s in zip(parts, k)])
    for o in want:
        name, s, w = f"{o['level']} {o['az']}", -1 if o["az"] == 0 else 1, o["half"]
        z0, z1 = o["clear"]
        V = X * [1, 1, s]
        T = V[G]
        near = (T[..., 2].max(1) > z0 - .3) & (T[..., 2].min(1) < z1 + .3) & (np.abs(T[..., 0]).min(1) < 3) & (T[..., 1].max(1) > o["low"] - 1) & (T[..., 1].min(1) < o["top"] + 1)
        H = G[near]
        x, y = np.meshgrid(np.linspace(-w + .004, w - .004, 25), np.linspace(o["floor"] + o["foot"], o["top"] - .004, 25))
        shut = np.isfinite(along(V, H, 2, np.stack([x.ravel(), y.ravel()], 1), z0, z1))
        if shut.any():
            i = int(np.argmax(shut))
            out.append(f"{name}: not open at {shut.sum()} of {len(shut)} places, first x {x.ravel()[i]:.2f}, y {y.ravel()[i]:.2f}")
        yy = np.linspace(o["floor"] + .05, o["top"] - .05, 15)
        q = np.concatenate([np.stack([np.full(15, g * (w + b)), yy], 1) for g in (-1, 1) for b in (.02, .05, .09, .20)] + [np.stack([np.linspace(-w, w, 15), np.full(15, o["top"] + b)], 1) for b in (.02, .05, .09, .20)])
        gap = np.isnan(along(V, H, 2, q, z0, o["front"]))
        if gap.any():
            out.append(f"{name}: {gap.sum()} gaps beside the opening, first x {q[gap][0][0]:.2f}, y {q[gap][0][1]:.2f}")
        z, w = np.linspace(*o["reveal"], 9), w + o["slack"]
        ceil = o["top"] + o["slack"]
        q = np.array([(a, b) for a in yy for b in z])
        for g in (-1, 1):
            a = along(V, H, 0, q, *sorted((g * (w - .02), g * (w + .02))))
            if np.isnan(a).any() or np.abs(a - g * w).max() > .003:
                out.append(f"{name}: no finished reveal on the {'right' if g > 0 else 'left'}")
        q = np.array([(a, b) for a in np.linspace(-w + .05, w - .05, 15) for b in z])
        a = along(V, H, 1, q, ceil - .02, ceil + .02)
        if np.isnan(a).any() or np.abs(a - ceil).max() > .003:
            out.append(f"{name}: no finished reveal above")
        if o["porch"] and np.isnan(along(V, H, 1, q, o["floor"] - .05, o["floor"] + .05)).any():
            out.append(f"{name}: no floor under the porch")
    return out


def bent(parts, line):
    P = np.concatenate([p for n, p, _ in parts if n == "core@core"] or [np.zeros((0, 3))])
    if not len(P):
        return ["no core wall in this file"]
    line = np.array(sorted(line, key=lambda q: q[1]), float)
    r, y = np.hypot(P[:, 0], P[:, 2]), P[:, 1]
    off = np.abs(r - np.interp(y, line[:, 1], line[:, 0]))
    out = [f"no corner of the core wall at the bend r {a:.2f}, y {b:.2f}" for a, b in line if np.abs(y - b).min() > .01]
    if off.max() > .01:
        i = int(off.argmax())
        out.append(f"the core wall leaves the section by {off[i]:.2f} m at y {y[i]:.2f}")
    return out


def shut(parts, want, line):
    line = np.array(sorted(line, key=lambda q: q[1]), float)
    out = list(parts)
    for o in want:
        r = float(np.interp((o["low"] + o["top"]) / 2, line[:, 1], line[:, 0]))
        w, s = o["half"] + .1, -1 if o["az"] == 0 else 1
        P = np.array([(-w, o["low"] - .1, s * r), (w, o["low"] - .1, s * r), (w, o["top"] + .1, s * r), (-w, o["top"] + .1, s * r)])
        out.append(("plate", P, np.array([[0, 1, 2], [0, 2, 3]])))
    return out


if __name__ == "__main__":
    from outer import HOLLOW
    from proof import read
    want = openings()
    core = float(re.search(r"CORE = ([\d.]+)", (HERE.parent / "section.mjs").read_text(encoding="utf-8")).group(1))
    room = HERE.parents[2] / "web/rooms/outside"
    whole = {f: read(room / f"{f}.glb") for f in ("room", "near", "far")}
    line = [(core, -.75), (core, 0.0)] + HOLLOW
    pipe = [(n, np.stack([P[:, 0] / np.hypot(P[:, 0], P[:, 2]) * 32.6, P[:, 1], P[:, 2] / np.hypot(P[:, 0], P[:, 2]) * 32.6], 1) if n == "core@core" else P, F) for n, P, F in whole["room"]]
    if not bent(pipe, line):
        sys.exit("the test does not notice a core wall that has lost its shape")
    bad = [f"{f}: {q}" for f in whole for q in bent(whole[f], line)]
    if bad:
        sys.exit("\n".join(bad))
    wrong = [dict(o, az=o["az"] + 12) for o in want]
    if not any("open where nobody asked" in q for q in faults(whole["room"], wrong, core)):
        sys.exit("the test does not notice an opening in the wrong place")
    if sum("not open" in q for q in faults(shut(whole["room"], want, line), want, core)) != len(want):
        sys.exit("the test does not notice a closed wall")
    if sum("not open" in q for q in faults(whole["far"], want, core)) != len(want):
        sys.exit("the far list has no wall where its openings should be closed")
    bare = [p for p in whole["room"] if p[0] not in ("gilt@core", "frame@core", "bronze@core")]
    if sum("no finished reveal" in q for q in faults(bare, want, core)) < len(want):
        sys.exit("the test does not notice a bare edge")
    print("the core wall follows the section in all three lists; the test finds a lost shape, a wrong place, a closed wall and a bare edge")
    bad = [f"{f}: {q}" for f in ("room", "near") for q in faults(whole[f], want, core)]
    print("\n".join(bad) or "open at Market, Field and Voice, north and south, as the stairs say; closed everywhere else")
    sys.exit(1 if bad else 0)
