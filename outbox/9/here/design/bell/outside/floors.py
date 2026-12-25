import json
import sys
from collections import Counter

import numpy as np

from outer import HOLES, LINK, LIP, OUT, SHELL, orient
from proof import HERE, read
from web import bowls


SOLID = json.loads((HERE / "solid.json").read_text(encoding="utf-8"))


def inside(q, x, z):
    c = np.zeros(len(x), bool)
    for (a, b), (d, e) in zip(q, np.roll(q, 1, 0)):
        with np.errstate(divide="ignore", invalid="ignore"):
            c ^= ((b > z) != (e > z)) & (x < (d - a) * (z - b) / (e - b) + a)
    return c


def rim(q, x, z):
    m = np.full(len(x), 1e9)
    for a, b in zip(q, np.roll(q, -1, 0)):
        l = max(((b - a) ** 2).sum(), 1e-12)
        k = np.clip(((x - a[0]) * (b - a)[0] + (z - a[1]) * (b - a)[1]) / l, 0, 1)
        m = np.minimum(m, np.hypot(x - a[0] - k * (b - a)[0], z - a[1] - k * (b - a)[1]))
    return m


def objects(plan):
    out = []
    add = lambda why, void, names, high, on: out.append((why, void, names, high, on))
    disc = lambda x0, z0, r: lambda x, z: np.hypot(x - x0, z - z0) <= r
    x0, z0 = plan["chain"]["wide"] / 2 + .95, LINK[0] - LINK[2] + .36
    for s, side in ((-1, "west"), (1, "east")):
        add(f"collar where the {side} chain goes through the gate floor, with the link in it, beside the bridge", "gate", ("gilt@gate", "chain@chain-1"), .5, disc(s * x0, z0, .93))
    for s, pair in zip(("west", "east"), bowls()):
        for p, nm in zip(pair, ("inner", "outer")):
            add(f"{nm} fire bowl before the {s} disc", "gate", ("brass@gate",), .32, disc(p[0], p[2], .29))
    for d in SOLID:
        q, disc_ = np.array(d["poly"]), d["what"] == "open disc"
        side = d["id"][5:]
        names = tuple(f"{k}@gate-{side}" for k in ("rim", "bell", side)) if disc_ else ("market@" + d["id"],)
        add(f"lower edge of the open {side} disc" if disc_ else "counter of " + d["id"], d["void"], names, 1, lambda x, z, q=q, m=.1 if disc_ else .03: inside(q, x, z) | (rim(q, x, z) <= m))
    for h, w in HOLES:
        def pier(x, z, s, h=h, w=w):
            a = s * np.radians((np.degrees(np.arctan2(x, -z)) - h + 180) % 360 - 180) * 58.6
            r = np.hypot(x, z)
            return (a >= w - .02) & (a <= w + 1.64) & (r >= OUT(LIP) - SHELL - .15) & (r <= OUT(LIP) + .35)
        for s, side in ((-1, "one"), (1, "other")):
            for void in ("lip-west", "lip-east"):
                add(f"foot of the frame, {side} side, of the opening at {h:g} degrees, {2 * w:.2f} m clear", void, tuple(f"{k}@wall-{int((h + 22.5) % 360 // 45)}" for k in ("beam", "gilt")), 1, lambda x, z, s=s, f=pier: f(x, z, s))
    for i, (x1, z1) in enumerate(plan["stalls"]):
        M = orient([[x1, LIP, z1]], [np.array([x1, 0, z1]) / np.hypot(x1, z1)])[0]

        def place(x, z, M=M):
            d = np.stack([x - M[0, 3], z - M[2, 3]], -1)
            return d @ M[[0, 2], 0], d @ M[[0, 2], 2]
        add(f"posts of the awning of stall {i}", "lip-west", (f"market@stall-{i}",), 1, lambda x, z, f=place: np.min([np.hypot(f(x, z)[0] - a, f(x, z)[1] - b) for a in (-1.78, 1.78) for b in (-1.0, .85)], 0) <= .08)
    return out


def sort(found, things):
    named, rest = Counter(), []
    for void, n, x, h, z in found:
        k = next((t[0] for t in things if t[1] == void and n in t[2] and -.3 <= h <= t[3] and bool(np.all(t[4](np.array([x]), np.array([z]))))), None)
        if k is None or (void == "gate" and abs(x) <= WAY):
            rest.append((void, n, round(x, 2), round(h, 2), round(z, 2)))
        else:
            named[k] += 1
    return named, rest


if __name__ == "__main__":
    plan = json.loads((HERE.parent / "plan.json").read_text(encoding="utf-8"))
    room = HERE.parents[2] / "web/rooms/outside"
    covers = json.loads((room / "room.json").read_text(encoding="utf-8"))["covers"]
    parts = read(room / (sys.argv[1] if len(sys.argv) > 1 else "room.glb"))
    WAY = plan["chain"]["wide"] / 2
    found, tried, low = [], 0, []
    for v in plan["voids"]:
        if v["id"] not in covers or v.get("stair") or v.get("ramp"):
            continue
        q = np.array(v["poly"], float)
        X, Z = (g.ravel() for g in np.meshgrid(np.arange(q[:, 0].min() + .25, q[:, 0].max(), .5), np.arange(q[:, 1].min() + .25, q[:, 1].max(), .5)))
        k = inside(q, X, Z) & (rim(q, X, Z) >= .55)
        X, Z = X[k], Z[k]
        tried += len(X)
        best, name = np.full(len(X), -1e9), np.full(len(X), "", object)
        over, what = np.full(len(X), 9.0), np.full(len(X), "", object)
        for n, P, F in parts:
            t = P[F]
            y = t[..., 1]
            t = t[(y.min(1) < v["floor"] + 2.1) & (y.max(1) > v["floor"] - .3) & (t[..., 0].max(1) > X.min()) & (t[..., 0].min(1) < X.max()) & (t[..., 2].max(1) > Z.min()) & (t[..., 2].min(1) < Z.max())]
            for a, b, c in t:
                i = np.nonzero((X >= min(a[0], b[0], c[0])) & (X <= max(a[0], b[0], c[0])) & (Z >= min(a[2], b[2], c[2])) & (Z <= max(a[2], b[2], c[2])))[0]
                d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])
                if not len(i) or abs(d) < 1e-9:
                    continue
                s = ((X[i] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (Z[i] - a[2])) / d
                w = ((b[0] - a[0]) * (Z[i] - a[2]) - (X[i] - a[0]) * (b[2] - a[2])) / d
                h = a[1] + s * (b[1] - a[1]) + w * (c[1] - a[1])
                on = (s >= 0) & (w >= 0) & (s + w <= 1)
                up = on & (h > v["floor"] + .3) & (h < v["floor"] + 2.1) & (h - v["floor"] < over[i])
                over[i[up]], what[i[up]] = h[up] - v["floor"], n
                ok = on & (h < v["floor"] + 1) & (h > best[i])
                best[i[ok]], name[i[ok]] = h[ok], n
        for x, z, b, n in zip(X, Z, best, name):
            if abs(b - v["floor"]) > .06:
                found.append((v["id"], n, float(x), float(b - v["floor"]), float(z)))
        inner = np.zeros(len(X), bool)
        for d in SOLID:
            if d["void"] == v["id"]:
                inner |= inside(np.array(d["poly"]), X, Z)
        for i in np.nonzero((over < 2.1) & ~inner & (np.abs(best - v["floor"]) <= .06))[0]:
            low.append((v["id"], what[i], round(float(X[i]), 2), round(float(over[i]), 2), round(float(Z[i]), 2)))
        if v["id"] == "gate" and not ((over < 2.1) & inner).any():
            sys.exit("the test does not notice the low discs")
    print(tried, "places tried,", len(found), "not at the plan's height")
    things = objects(plan)
    named, rest = sort(found, things)
    if named and len(sort(found, [t[:4] + (lambda x, z, f=t[4]: f(x + 5, z + 5),) for t in things])[1]) == len(rest):
        sys.exit("the test does not notice a thing in the wrong place")
    for k, n in named.most_common():
        print(n, "on the", k)
    for q in rest:
        print("in the way:", *q)
    for q in low:
        print("less than 2.1 m above a place where one can stand:", *q)
    print(len(low), "low places outside the outlines of solid.json")
    sys.exit(1 if rest or low else 0)
