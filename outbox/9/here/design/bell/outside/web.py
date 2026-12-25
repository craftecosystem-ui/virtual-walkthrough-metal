import json
import math
import os
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

HERE =Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import outer
from outer import *
from mesh import split_normals
from openings import openings
from stalls import street

lv = lambda: outer.LEVEL
OUTDIR = BELL.parents[1] / "web/rooms/outside"
MOMENT = json.loads((HERE / "jobs/first.json").read_text(encoding="utf-8"))["moment"]
G = PLAN["gate"]
ALWAYS = [22.5, 67.5]


def plate(cell, zc, r, deep, taper, name):
    n = q3(72, 48, 24)
    a = span(0, 2 * pi, n + 1)
    k = np.array(q3([0, .25, .5, .75, 1 - .012 / r], [0, 1 - .012 / r], [0, 1 - .012 / r])) * r
    P = np.stack([k[:, None] * np.sin(a), 0 * k[:, None] * a, zc - k[:, None] * np.cos(a)], -1)
    R.grid(cell, W("deck"), P, P[..., [0, 2]] * [1, -1], f"{name}-top", None, 30, False)
    sec = [(r * taper, -deep), (r * (taper + .35 * (1 - taper)), -deep * .82), (r * .97, -.42), (r - .02, -.34), (r - .02, -.05), (r, -.03), (r, -.012), (r - .012, 0)]
    turn(cell, W("bronze"), sec, np.degrees(a), f"{name}-side", 8, (0, zc), ang=30)
    turn(cell, W("bronze"), [(0, -deep - .3), (r * taper, -deep)], np.degrees(a), f"{name}-low", 2, (0, zc))


def beam(cell, skin, sec, z, name, dense=8, x0=0.0, flip=False, ang=38):
    sec, z = np.asarray(sec, float), np.asarray(z, float)
    P = np.stack([np.stack([np.full(len(z), a + x0), np.full(len(z), b), z], -1) for a, b in sec], 1)
    T = np.stack(np.broadcast_arrays(length(sec)[0][None], z[:, None]), -1)
    R.grid(cell, skin, P, T, name, None, dense, flip, None, ang)


def deckline(cell, x, z, name):
    z = np.asarray(z, float)
    z = np.unique(np.concatenate([span(p, q, max(1, int(np.ceil((q - p) / q3(3.0, 3.6, 15)))) + 1) for p, q in zip(z[:-1], z[1:])]))
    a = np.array([-x, 0, x])
    P = np.stack([np.stack([np.full(len(z), v), np.full(len(z), SILL), z], -1) for v in a], 1)
    R.grid(cell, W("deck"), P, P[..., [0, 2]] * [1, -1], name + "-deck", None, 30, True)
    b = x + .10
    beam(cell, W("bronze"), [(-x, SILL), (-b, 0), (-b, -.16), (-x, -.28), (x, -.28), (b, -.16), (b, 0), (x, SILL)] if lv() == 2 else [(-x + .02, SILL - .001), (-x, .035), (-b + .02, .035), (-b, .015), (-b, -.16), (-x, -.28), (x, -.28), (b, -.16), (b, .015), (b - .02, .035), (x, .035), (x - .02, SILL - .001)], z, name + "-body", 6, flip=False)


def bridge():
    k = PLAN["chain"]
    x = k["wide"] / 2
    cuts = span(k["from"], k["to"], 5)
    cuts[0], cuts[-1] = 66.2, 140.5
    link(k, x, cuts)
    for i in range(4):
        c = f"chain-{i + 1}"
        a, b = cuts[i], cuts[i + 1]
        deckline(c, x, span(a, b, q3(7, 4, 2)), f"bridge-{i}")
        for zz in np.arange(k["from"] + 1.6, k["to"], 2.05):
            if a <= zz < b and lv() < 2:
                box(c, W("bronze"), (0, -.40, zz), (x + .85, .14, .12), chart=f"cross-{zz:.2f}", dense=3)
        lo, hi = max(a, k["from"]), min(b, k["to"])
        for s in (-1, 1):
            rail(c, np.stack([np.full(5, s * (x - .02)), np.zeros(5), span(lo, hi, 5)], 1), 2.05, name=f"bridgerail-{i}-{s}", ends=i == 3)
        zz = np.array([v for v in np.arange(LINK[0] + LINK[1] / 2, k["to"], LINK[1]) if a <= v < b])
        M = np.concatenate([orient([[s * (x + .16), 0, v]], [[0, 0, 1.0]]) for v in zz for s in (-1, 1)])
        lantern(c, M, f"lantern-{i}")


def lantern(c, M, name):
    n = q3(14, 8, 4)
    az = span(0, 360, n + 1)
    turn(c, W("brass"), q3([(.17, -.2), (.17, .10), (.12, .16), (.07, .26), (.055, .9), (.085, 1.02), (.055, 1.12), (.045, 2.0), (.09, 2.12), (.04, 2.2), (.03, 2.31)], [(.17, -.2), (.15, .14), (.06, .26), (.05, .9), (.08, 1.02), (.045, 1.2), (.045, 2.0), (.08, 2.12), (.03, 2.31)], [(.12, -.2), (.045, 2.3)]), az, f"{name}-post", 10, M=M, ang=50, even=True)
    turn(c, W("brass"), q3([(.18, 2.66), (.32, 2.555), (.33, 2.56), (.30, 2.62), (.20, 2.74), (.09, 2.84), (.05, 2.92), (.005, 2.97)], [(.18, 2.66), (.33, 2.56), (.20, 2.74), (0, 2.97)], [(.33, 2.56), (.005, 2.97)]), az, f"{name}-hood", 10, M=M, ang=50, even=True)
    if lv() < 2:
        for j in range(4):
            q = j * pi / 2 + pi / 4
            pipe(c, W("brass"), [(.04 * math.cos(q), 2.27, .04 * math.sin(q)), (.21 * math.cos(q), 2.36, .21 * math.sin(q)), (.26 * math.cos(q), 2.62, .26 * math.sin(q))], .012, q3(5, 3, 3), f"{name}-arm{j}", 8, M=M)
    b, T = ball(.13, *q3((14, 9), (8, 5), (4, 3)), (0, 2.46, 0))
    R.grid(c, W("globe"), b, T, f"{name}-glow", None, 6, True, None, 80, M)
    if lv() == 1:
        LAMPS.extend(dict(kind="lantern", at=[float(m[0, 3]), 2.46, float(m[2, 3])], size=.13) for m in M)


def forged(cell, name, line, k, M, closed=True, rubs=()):
    P = np.asarray(line, float)
    k = np.broadcast_to(np.asarray(k, float), (len(P),))
    if closed:
        P, k = np.concatenate([P, P[:1]]), np.r_[k, k[0]]
    d = np.gradient(P, axis=0)
    if closed:
        d[0] = d[-1] = P[1] - P[-2]
    d, X = unit(d), np.array([1.0, 0, 0])
    o, sec = np.cross(X, d), np.array(FORGED if lv() < 2 else [(.85, -.85), (.85, .85), (-.85, .85), (-.85, -.85), (.85, -.85)])
    G = P[:, None] + k[:, None, None] * (sec[None, :, :1] * o[:, None] - sec[None, :, 1:] * X)
    s, c = length(P)[0], length(sec)[0] * BAR_
    rows = R.rows.setdefault(cell, {}).setdefault(W("chain"), [])
    first = len(rows)
    R.grid(cell, W("chain"), G, np.stack(np.broadcast_arrays(s[:, None], c[None]), -1), name, None, 5, True, None, 30, M)
    inner = (sec[1:, 0] + sec[:-1, 0]) / 2 < -.5
    for x in rows[first:]:
        t = x[2]
        j = np.clip(np.searchsorted(c, t[..., 1].mean(1)) - 1, 0, len(c) - 2)
        at_ = t[..., 0].mean(1)
        t[..., 1] += .02
        for q in rubs:
            on = inner[j] & (np.abs(at_ - q) < 1.7)
            t[on] += np.array([2 - q, 2.4], np.float32)


def link(k, x, cuts):
    l, h, bar = LINK[2], LINKH, BAR_ / .92
    r, st = h - bar, l - h
    m = q3(13, 8, 3)
    t = span(-pi / 2, pi / 2, m)
    line = np.vstack([np.stack([0 * t, r * np.sin(t), st + r * np.cos(t)], 1), np.stack([0 * t, -r * np.sin(t), -st - r * np.cos(t)], 1)])
    wear = np.clip(np.abs(line[:, 2]) / (st + r) * 1.6 - .62, 0, 1)
    s = length(np.concatenate([line, line[:1]]))[0]
    rubs = (s[m - 1] / 2, s[m] + s[m - 1] / 2)
    y, z0, c, e = (BAR[0] + BAR[1]) / 2, LINK[0] - LINK[1] / 2, PLAN["start"]["z"], PLAN["start"]["r"]
    n = int((k["to"] - 15 - z0) / LINK[1])
    J = np.array([(x + .95, y, z0 + LINK[1] * i) for i in range(n + 1)] + [(x + 4.3, y + .30, c - 17.1), (e + 3.0, y + .70, c - 10.3), (e + 3.2, y + .70, c - 1.8)])
    for i, (a, b) in enumerate(zip(J[:-1], J[1:])):
        cell = f"chain-{min(4, max(1, int(np.searchsorted(cuts, (a[2] + b[2]) / 2))))}"
        M = []
        for g in (-1, 1):
            p, q = a * [g, 1, 1], b * [g, 1, 1]
            d = unit((q - p)[None])[0]
            up = unit((np.array([0, 1.0, 0]) - d[1] * d)[None])[0]
            B = np.stack([np.cross(up, d), up, d], -1)
            if i % 2:
                B = B @ np.array([[0, 1.0, 0], [-1, 0, 0], [0, 0, 1]])
            M.append(np.concatenate([B, ((p + q) / 2)[:, None]], 1))
        forged(cell, f"link-{i}", line, BAR_ * (1 - .08 * wear), np.array(M), rubs=rubs)
        if lv() < 2:
            scar = q3([(-.16, .97), (-.07, 1.12), (0, 1.03), (.07, 1.12), (.16, .97)], [(-.16, .97), (0, 1.12), (.16, .97)], [])
            forged(cell, f"weld-{i}", [(0, r, .9 + v) for v, _ in scar], [BAR_ * f for _, f in scar], np.array(M), closed=False)
    for g in (-1, 1):
        p = ((a + b) / 2 + unit((b - a)[None])[0] * (l - 2 * bar - .5)) * [g, 1, 1]
        box(cell, W("bronze"), (g * (e + 1.45), p[1] - .60, p[2]), (2.5, .20, .55), chart=f"anchor-arm-{g}", dense=5)
        turn(cell, W("gilt"), q3([(.75, -.41), (.75, -.30), (.52, -.24), (.46, .20), (.50, .40), (.68, .48), (.68, .58), (.50, .68), (0, .72)], [(.75, -.41), (.52, -.24), (.46, .30), (.68, .48), (.68, .58), (0, .72)], [(.55, -.41), (.55, .60), (0, .72)]), span(0, 360, q3(24, 12, 5) + 1), f"anchor-{g}", 10, (p[0], p[2]), ang=40, high=p[1])


def arrival():
    c = PLAN["start"]
    plate("arrival", c["z"], c["r"], 2.0, .56, "start")
    a = np.radians(span(14, 346, q3(61, 41, 21)))
    q = c["r"] - .15
    rail("arrival", np.stack([q * np.sin(a), 0 * a, c["z"] - q * np.cos(a)], 1), 1.45, 6, "startrail")
    lotus("arrival", c["z"], c["r"], 28, "start-lotus")


def lotus(cell, zc, r, k, name):
    s, C = length([(r * .55, -1.72), (r * .80, -1.30), (r - .10, -.50)])
    g, T = leaf(2 * pi * r / k * .95, 2.6, .26, *q3((3, 6), (2, 4), (1, 1)), .2, .12)
    M = seat((np.arange(k) + .5) * 360 / k, .35, .05, curve=(s, C))
    M[:, 2, 3] += zc
    R.grid(cell, W("petal-lotus"), g, T * [1.85 / (2 * pi * r / k * .95), 1], name, T, 5, M=M)


def dial(cell, skin, rows, n, M, name, dense=20, flip=False, planar=None, ang=38):
    rows = np.asarray(rows, float)
    a = span(0, 2 * pi, n + 1)
    P = np.stack([rows[:, :1] * np.sin(a), rows[:, :1] * np.cos(a), np.repeat(rows[:, 1:2], n + 1, 1)], -1)
    s = length(rows)[0]
    T = P[..., :2] + planar if planar is not None else np.stack(np.broadcast_arrays((a * np.abs(rows[:, 0]).mean())[None], s[:, None]), -1)
    R.grid(cell, skin, P, T, name, None, dense, flip, None, ang, M)


def discs():
    out = []
    for c in PLAN["cymbals"]:
        s, a = (1 if c["x"] > 0 else -1), rad(OPEN)
        n, u = np.array([s * math.cos(a), 0, -math.sin(a)]), np.array([0, 1.0, 0])
        out.append(np.stack([np.cross(n, u), u, -n, np.array([c["x"], DISCY, G["z"]])], -1))
    return np.array(out)


def bowls():
    return [[f @ np.array([math.copysign(v, f[0, 3]), -DISCY, 3.4, 1]) for v in (0, 2.4)] for f in discs()]


def gate():
    r = G["r"]
    collars()
    plate("gate", G["z"], r, 1.2, .55, "gate")
    lotus("gate", G["z"], r, 24, "gate-lotus")
    ring = lambda a: np.stack([(r - .18) * np.sin(np.radians(a)), 0 * a, G["z"] - (r - .18) * np.cos(np.radians(a))], 1)
    for i, (a0, a1) in enumerate(((13.5, 71.0), (92.0, 167.5), (192.5, 268.0), (289.0, 346.5))):
        rail("gate", ring(span(a0, a1, q3(17, 13, 7))), 1.45, 4, f"gaterail-{i}")
    q = json.loads((HERE / "gate/places.json").read_text(encoding="utf-8"))
    field, rr = 3.9, 4.5
    F_ = discs()
    n = q3(128, 72, 24)
    for i, s in enumerate(("west", "east")):
        dial(f"gate-{s}", W(s), [(0, 0), (field + .02, 0)], n, F_[i][None], f"disc-{s}", 40, planar=[field, field])
    rim = q3([(field - .012, -.02), (field - .008, .040), (field + .010, .060), (field + .030, .064), (field + .048, .024), (field + .127, .024), (field + .146, .066), (field + .170, .066), (field + .190, .020), (rr - .165, .020), (rr - .140, .092), (rr - .105, .112), (rr - .060, .108), (rr - .025, .080), (rr, -.02), (rr - .04, -.12)], [(field - .01, -.02), (field + .005, .058), (field + .032, .062), (field + .048, .024), (field + .127, .024), (field + .158, .066), (field + .190, .020), (rr - .165, .020), (rr - .125, .105), (rr - .05, .105), (rr, -.02), (rr - .04, -.12)], [(field - .01, -.02), (field + .02, .062), (field + .19, .02), (rr - .16, .02), (rr - .08, .112), (rr, -.02), (rr - .04, -.12)])
    for i, s in enumerate(("west", "east")):
        dial(f"gate-{s}", W("rim"), rim, n, F_[i][None], f"disc-rim-{s}", 30, ang=50)
    k, r0 = 84, field + .195
    g, T = leaf(2 * pi * (r0 + .12) / k * .97, rr - .170 - r0, .050, *q3((2, 5), (1, 3), (0, 0)), .012, .010) if lv() < 2 else (None, None)
    if g is not None:
        a = np.arange(k) * 2 * pi / k
        Z = np.zeros(k)
        m = np.stack([np.stack([np.cos(a), np.sin(a), Z], -1), np.stack([-np.sin(a), np.cos(a), Z], -1), np.stack([Z, Z, Z + 1], -1), np.stack([-r0 * np.sin(a), r0 * np.cos(a), Z + .022], -1)], -1)
        for i, f in enumerate(F_):
            M = np.concatenate([f[:, :3] @ m[:, :, :3], (f[:, :3] @ m[:, :, 3:]) + f[:, 3:]], 2)
            R.grid(("gate-west", "gate-east")[i], W("petal-copper"), g, T * [.31 / (2 * pi * (r0 + .12) / k * .97), .235 / (rr - .170 - r0)], f"disc-petal-{i}", T, 20, M=M)
    if lv() < 2:
        z = np.load(HERE / f"gate/land-{q3('web', 'mid', '')}.npz")
        P, T = z["P"].astype(float), z["T"]
        P = P - [0, 0, .003]
        N, _ = split_normals(P, T, 60)
        own = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
        own = unit(own)
        flat_ = own[:, 2] > .62
        side = unit(np.stack([-own[:, 1], own[:, 0], 0 * own[:, 0]], -1) + [1e-9, 0, 0])
        rise = np.cross(own, side)
        q3d = P[T]
        img = np.asarray(Image.open(HERE / "gate/west.png"))[::-1]
        ink, b = img[..., 2], len(img) // 64
        plain = ((img[..., 0] > 250) & (ink < 5)).reshape(b, 64, b, 64).all((1, 3))
        core_ = plain[1:-1, 1:-1] & plain[:-2, 1:-1] & plain[2:, 1:-1] & plain[1:-1, :-2] & plain[1:-1, 2:]
        spots = np.argwhere(core_)
        spot = (spots[len(spots) // 2][::-1] + 1.5) * 64 / len(img) * 2 * field
        look = np.concatenate([q3d, (q3d + np.roll(q3d, 1, 1)) / 2, q3d.mean(1)[:, None]], 1)[..., :2] + field
        look = np.clip((look / (2 * field) * len(ink)).astype(int), 0, len(ink) - 1)
        shore = flat_ & (z["P"][T][..., 2] == 0).any(1) & (ink[look[..., 1], look[..., 0]].max(1) < 50)
        near_ = q3d - q3d.mean(1)[:, None]
        uv = q3d[..., :2] + field
        uv[shore] = near_[shore][..., :2] + spot
        uv[~flat_] = np.stack([(near_ * side[:, None]).sum(-1), (near_ * rise[:, None]).sum(-1)], -1)[~flat_] + spot
        R.add("gate-west", W("west"), q3d.reshape(-1, 3), np.arange(q3d.shape[0] * 3).reshape(-1, 3), uv, "land", q3d[..., :2], 40, N=N.reshape(-1, 3), M=F_[0][None])
        for p in q["places"]:
            m = F_[0].copy()
            m[:, 3] = F_[0] @ np.r_[p["xy"], p["top"] - .002, 1]
            dial("gate-west", W("stone"), q3([(.0005, .034), (.014, .032), (.027, .025), (.036, .012), (.039, -.012)], [(0, .034), (.024, .027), (.039, -.012)], []), q3(16, 8, 0), m[None], "stone-" + p["name"], 60, ang=80)
            dial("gate-west", W("gold"), q3([(.037, .004), (.040, .017), (.046, .020), (.052, .014), (.060, -.012)], [(.037, .006), (.046, .020), (.060, -.012)], []), q3(20, 10, 0), m[None], "bed-" + p["name"], 60, ang=60)
    deep = PLAN["cymbals"][1].get("deep") or np.abs(np.array(PLAN["cymbals"][1]["poly"])[:, 0]).max() - abs(PLAN["cymbals"][1]["x"])
    x = span(1.5, rr - .1, q3(5, 3, 3))
    back = [(q3(.08, 0, 0), -deep), (.35, -deep * .98), (.75, -deep * .80), (1.02, -deep * .42), (1.14, -.30)] + [(a, -.26 + .06 * (a - 1.5) / 3) for a in x] + [(rr - .04, -.115)]
    for i, f in enumerate(F_):
        m = f[None]
        dial(("gate-west", "gate-east")[i], W("bell"), back if lv() < 2 else back[::2] + back[-1:], n, m, f"disc-back-{i}", 12, True, planar=[field, field], ang=50)
        pipe("gate", W("cloth"), [(0, 0, -deep + .08), (0, 0, -deep - .25), (0, -.5, -deep - .35), (0, -1.3, -deep - .30)], [.10, .14, .09, .16], q3(10, 7, 4), f"strap-{i}", 10, M=m)
        pipe("gate", W("brass"), [(f[0, 3], DISCY + rr - .25, f[2, 3]), (f[0, 3], 13.2, f[2, 3])], .09, q3(10, 6, 4), f"disc-rod-{i}", 4)
        ringlet = [(0, .30 * math.cos(b), .30 * math.sin(b)) for b in span(0, 2 * pi, q3(13, 9, 5))[:-1]]
        pipe("gate", W("brass"), np.array(ringlet) @ f[:, :3].T + f[:, 3] + [0, rr + .05, 0], .07, q3(8, 6, 4), f"disc-ring-{i}", 6, f[:, 0], closed=True)
        for j, p in enumerate(bowls()[i]):
            bowl("gate", p, f"bowl-{i}-{j}")
            if lv() == 1:
                LAMPS.append(dict(kind="face", at=[float(p[0]), .41, float(p[2])], power=1, size=.10))
                FLAMES.append([float(p[0]), .29, float(p[2]), .16])


def bowl(cell, p, name):
    M = orient([[p[0], 0, p[2]]], [[0, 0, 1.0]])
    rows = q3([(.15, 0), (.15, .02), (.13, .05), (.07, .08), (.055, .12), (.075, .16), (.15, .19), (.23, .235), (.265, .29), (.27, .305), (.255, .305), (.21, .265), (.10, .225), (.01, .215)], [(.15, 0), (.13, .05), (.055, .12), (.23, .235), (.27, .305), (.21, .265), (0, .215)], [(.15, 0), (.055, .12), (.27, .305), (.01, .215)])
    turn(cell, W("brass"), rows, span(0, 360, q3(28, 14, 6) + 1), name, 20, M=M, ang=60, even=True)


def causeway():
    v = np.array(next(v for v in PLAN["voids"] if v["id"] == "causeway")["poly"])
    x, z0, z1 = v[:, 0].max(), v[:, 1].min(), v[:, 1].max()
    deckline("causeway", x, span(30.15, 49.85, q3(5, 4, 2)), "causeway")
    for s in (-1, 1):
        rail("causeway", np.stack([np.full(5, s * (x - .02)), np.zeros(5), span(z0 + .4, z1, 5)], 1), 1.6, 4, f"causerail-{s}")


def stairs():
    for q in PLAN["stairs"]:
        side, L, half = q["side"], np.array(q["line"], float), q["wide"] / 2
        c, west_ = f"stair-{side}", q["side"] == "west"
        n = len(L)
        top = [(L[0, 0], L[0, 1], L[0, 2])]
        for i in range(1, n):
            top += [(L[i, 0], L[i - 1, 1], L[i, 2]), (L[i, 0], L[i, 1], L[i, 2])]
        T = np.array(top)
        w = np.array([-half, 0, half])
        P = at(T[:, :1], T[:, 2:] + w[None], T[:, 1:2])
        s = length(P[:, 1])[0]
        if lv() < 2:
            R.grid(c, W("deck"), P, np.stack(np.broadcast_arrays(w[None], s[:, None]), -1), c + "-steps", None, 24, west_, None, 20)
        else:
            P = at(L[::8, :1], L[::8, 2:] + w[None], L[::8, 1:2])
            R.grid(c, W("deck"), P, np.stack(np.broadcast_arrays(w[None], length(P[:, 1])[0][:, None]), -1), c + "-steps", np.stack(np.broadcast_arrays(w[None], (np.linspace(0, s[-1], len(P)))[:, None]), -1), 24, west_, None, 38)
        k = q3(2, 4, 8)
        l = L[::k]
        sec = [(half - .03, -.10), (half - .03, .13), (half + .10, .10), (half + .12, -.20), (half - .05, -.45), (half * .5, -.72), (0, -.80), (-half * .5, -.72), (-half + .05, -.45), (-half - .12, -.20), (-half - .10, .10), (-half + .03, .13), (-half + .03, -.10)]
        P = np.stack([at(l[:, 0], l[:, 2] + a, l[:, 1] + b) for a, b in sec], 1)
        t = np.stack(np.broadcast_arrays(length(sec)[0][None], length(P[:, 6])[0][:, None]), -1)
        R.grid(c, W("bronze"), P, t, c + "-body", None, 6, west_, None, 30)
        for g in (-1, 1):
            cut = [round(v) for v in span(0, len(l) - 1, 4)]
            for j, (i0, i1) in enumerate(zip(cut[:-1], cut[1:])):
                rail(f"{c}-{j}", at(l[i0:i1 + 1, 0], l[i0:i1 + 1, 2] + g * (half + .03), l[i0:i1 + 1, 1]), 1.5, 5, f"{c}-rail{g}-{j}", high=1.12, ends=j == 2)
        a = np.array([L[0, 0] - (1.1 if west_ else -1.1), L[0, 0] + (.12 if west_ else -.12)])
        P = at(a[:, None], L[0, 2] + w[None], SILL)
        R.grid(c, W("deck"), P, np.stack(np.broadcast_arrays(w[None], np.radians(np.abs(a - a[0]))[:, None] * L[0, 2]), -1), c + "-sill", None, 30, west_)
    for v in PLAN["voids"]:
        if v["id"].startswith("landing-"):
            p = np.array(v["poly"])
            c = "stair-" + v["id"][8:]
            m = p.mean(0)
            o = np.argsort([math.atan2(a[1] - m[1], a[0] - m[0]) for a in p])
            p = p[o]
            u = unit(m[None])[0]
            e = np.array([-u[1], u[0]])
            far = np.array([(b @ e, b @ u) for b in p])
            wide = (far[:, 0].max() - far[:, 0].min()) / 2 + .12
            lo, hi = far[:, 1].min() - .15, float(OUT(LIP)) + .15
            quad = np.array([[(e * s + u * t) for s in (-wide, wide)] for t in (lo, hi)])
            P = np.stack([quad[..., 0], np.full((2, 2), LIP + SILL), quad[..., 1]], -1)
            T = np.array([[(-wide, 0), (wide, 0)], [(-wide, hi - lo), (wide, hi - lo)]])
            R.grid(c, W("deck"), P, T, v["id"], None, 24, False)
            R.grid(c, W("bronze"), P - [0, .35, 0], T, v["id"] + "-low", None, 4, True)
            for s in (-1, 1):
                z = np.array([lo, hi])
                f = np.stack([np.stack([e[0] * s * wide + u[0] * z, np.full(2, LIP + b), e[1] * s * wide + u[1] * z], -1) for b in (-.36, SILL)])
                R.grid(c, W("bronze"), f, np.stack(np.broadcast_arrays(z[None], np.array([[0], [.35]])), -1), f"{v['id']}-side{s}", None, 6, s < 0)
                b = float(OUT(LIP)) - SHELL - .55
                rail(c, np.stack([np.array([e[0] * s * min(wide - .06, 1.24) + u[0] * t, LIP, e[1] * s * min(wide - .06, 1.24) + u[1] * t]) for t in span(lo + 3.0 if s == (1 if v["id"].endswith("west") else -1) else lo + .2, b, 3)]), 1.2, name=f"{v['id']}-rail{s}")
    for v in PLAN["voids"]:
        if v["id"].startswith("span-"):
            p = np.array(v["poly"])
            sg = 1 if p[:, 1].mean() > 0 else -1
            z = np.sort(np.array([float(OUT(LIP)) + .15, 26.3 - .5]))
            half = np.abs(p[:, 0]).max()
            zz = span(z[0], z[1], q3(13, 9, 5))
            t = (zz - z[0]) / (z[1] - z[0])
            low = LIP - .35 - .45 * np.sin(pi * t)
            A = lambda x, y: np.stack([x * np.ones_like(zz), y * np.ones_like(zz), sg * zz], -1)
            P = np.stack([A(-half, LIP + SILL), A(half, LIP + SILL)], 1)
            R.grid(v["id"], W("deck"), P, np.stack(np.broadcast_arrays(np.array([[-half, half]]), zz[:, None]), -1), v["id"] + "-deck", None, 16, sg > 0)
            sec = [(half - .02, -.02), (half, .04), (half + .08, .04), (half + .08, -.10)]
            P = np.stack([A(a, LIP + b) for a, b in sec] + [A(half, low), A(-half, low)] + [A(-a, LIP + b) for a, b in sec[::-1]], 1)
            R.grid(v["id"], W("bronze"), P, np.stack(np.broadcast_arrays(length(P[len(zz) // 2])[0][None], zz[:, None]), -1), v["id"] + "-body", None, 4, sg > 0, None, 30)
            for s in (-1, 1):
                e = np.array([28.30, float(OUT(LIP)) - SHELL - .55])
                rail(v["id"], np.stack([np.full(7, s * min(half - .02, 1.24)), np.full(7, LIP), sg * span(e[0], e[1], 7)], 1), 2.2, 5, name=f"{v['id']}-rail{s}")


def dress(cell, sec, key, make):
    rows = R.rows.setdefault(cell, {}).setdefault(W("frame"), [])
    first = len(rows)
    make()
    s, q = length(sec)
    mid = (q[1:, key] + q[:-1, key]) / 2
    deep = mid < min(q[:, key].max() - .025, mid.max() - 1e-9)
    for x in rows[first:]:
        t = x[2]
        k = float(t[..., 1].max()) / s[-1]
        j = np.clip(np.searchsorted(s, t[..., 1].mean(1) / k) - 1, 0, len(s) - 2)
        t[..., 1] += (.02 + 1.25 * deep[j] - s[j] * k)[:, None]


def hollow():
    y = np.unique(np.r_[span(13.9, 45.0, q3(16, 11, 4)), [LIP - .01, TOP, 46.2, HOLLOW[0][1] + .12]])
    r = np.where(y > 46.3, HOLLOW[0][0] - .10, OUT(y) - SHELL)
    for k in range(8):
        az = columns(45 * k - 22.5, 45 * k + 22.5, q3(16, 12, 6), 58.6)
        P = at(az[None], r[:, None], y[:, None])
        mid, my = (az[1:] + az[:-1]) / 2, (y[1:] + y[:-1]) / 2
        hole = in_hole(mid[None], my[:, None])
        T = np.stack(np.broadcast_arrays((np.radians(az) * r.mean())[None], length(np.stack([r, y], 1))[0][:, None]), -1)
        R.grid(f"hollow-{k}", W("inner"), P, T, f"inner-{k}", None, 2.0, False, take=lambda a, c: ~hole[a, c])
    if lv() < 2:
        yy = span(18.3, 45, q3(13, 9, 0))
        for i in range(64):
            a = rad((i + .5) * 5.625)
            rr = OUT(yy) - SHELL - .08
            pipe(f"hollow-{int(((i + .5) * 5.625 + 22.5) % 360 // 45)}", W("gilt"), np.stack([rr * math.sin(a), yy, -rr * math.cos(a)], 1), np.interp(yy, [13, 45], [.26, .15]), q3(5, 3, 0), f"hollow-rib-{i}", 2.4)
    for v in q3((18.3, 20.3, 23.4, 26.6, 30, 33.4, 36.8, 40.2), (18.3, 20.3, 23.4, 26.6, 30, 33.4, 36.8, 40.2), (18.3, 26.6)):
        rr, t = float(OUT(v)) - SHELL - .06, np.radians(np.arange(0, 360, q3(5.0, 7.5, 15.0)))
        pipe("hollow", W("gilt"), np.stack([rr * np.sin(t), 0 * t + v, -rr * np.cos(t)], 1), .20, q3(5, 3, 3), f"hoop-{v}", 2.4, closed=True)
    strings()
    ring = [(HOLLOW[0][0], HOLLOW[0][1])] + HOLLOW[1:]
    rows = [(CORE, -.75), (CORE, 0.0), (CORE, 3.25)] + ring[::-1]
    dense = np.concatenate([np.stack([span(a[0], b[0], m)[:-1], span(a[1], b[1], m)[:-1]], 1) for a, b in zip(rows[:-1], rows[1:]) for m in [2 if abs(b[1] - a[1]) < 3 else q3(4, 2, 2)]] + [np.array(rows[-1:])])
    niches = openings() if lv() < 2 else []
    y = np.unique(np.r_[dense[:, 1], [v for o in niches for v in o["cut"]]].round(6))
    floors = [F[k] for k in ("mouth", "house", "market", "field", "voice", "body")]
    y = np.unique(np.r_[y, [v for v in floors if np.abs(y - v).min() > .12]])
    drum = [int(np.abs(y - v).argmin()) for v in floors]
    dense = np.stack([np.interp(y, dense[:, 1], dense[:, 0]), y], 1)
    side = niches[0]["turn"] if niches else 0
    w = math.degrees(1.32 / CORE)

    def solid(a, c, az, d):
        off, lo, hi = np.abs((az[c] + az[c + 1]) / 2 - d), dense[a, 1], dense[a + 1, 1]
        gone = (off < w) & (lo >= -1e-6) & (hi <= 3.2501)
        for o in niches:
            if o["az"] == d:
                gone |= (off < o["turn"]) & (lo >= o["cut"][0] - 1e-5) & (hi <= o["cut"][1] + 1e-5)
        return ~gone
    for k in range(4):
        lo = 90 * k - 45
        az = span(lo, lo + 90, q3(40, 24, 12) + 1)
        d = 90 * k
        door = k in (0, 2)
        if door:
            az = np.unique(np.r_[az[np.abs(az - d) > w + .6], d - w, d, d + w, [d - side, d + side] if side else []])
        turn("core", W("core"), dense, az, f"core-{k}", 3, ang=25, take=(lambda a, c, az=az, d=d: solid(a, c, az, d)) if door else None)
        if door:
            sec = [(0, -.75), (0, .10), (.08, .18), (.30, .18), (.36, .08), (.36, -.12)]
            q = np.array([(-1.32, 0), (-1.32, 1.1), (-1.32, 2.2), (-1.32, 3.25), (0, 3.25), (1.32, 3.25), (1.32, 2.2), (1.32, 1.1), (1.32, 0)], float)
            sgn = 1 if k == 2 else -1
            A = np.array([[sgn, 0, 0], [0, 1, 0], [0, 0, sgn]], float)
            M = np.concatenate([A, [[0], [0], [sgn * (CORE - .02)]]], 1)[None]
            nx = np.array([(-1, 0), (-1, 0), (-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, 0), (1, 0)], float)
            P = np.stack([np.concatenate([q + nx * a, np.full((9, 1), b)], 1) for a, b in sec])
            dress("core", sec, 1, lambda: R.grid("core", W("frame"), P, np.stack(np.broadcast_arrays(length(q)[0][None], length(sec)[0][:, None]), -1), f"core-door-{k}", None, 12, False, M=M))
            P = np.array([[(-1.4, SILL * 2, sgn * v), (1.4, SILL * 2, sgn * v)] for v in (CORE - .75, 27.4)])
            R.grid("core", W("deck"), P, P[..., [0, 2]], f"core-sill-{k}", None, 24, sgn > 0)
    for o in niches:
        if o["porch"]:
            porch(o)
            continue
        sgn, w_, lo, hi = (-1 if o["az"] == 0 else 1), o["half"], o["low"], o["top"]
        sec = q3([(0, -.36), (0, .045), (.012, .075), (.035, .092), (.075, .095), (.110, .070), (.150, .060), (.235, .060), (.262, .098), (.300, .112), (.345, .094), (.372, .040), (.380, -.30)], [(0, -.36), (0, .050), (.035, .092), (.110, .070), (.235, .060), (.300, .112), (.380, .030), (.380, -.30)], [])
        m = (lo + hi) / 2
        q = np.array([(-w_, lo), (-w_, m), (-w_, hi), (0, hi), (w_, hi), (w_, m), (w_, lo)], float)
        nx = np.array([(-1, 0), (-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, 0)], float)
        M = np.array([[[sgn, 0, 0, 0], [0, 1, 0, 0], [0, 0, sgn, sgn * (HOLLOW[3][0] - .03)]]], float)
        P = np.stack([np.concatenate([q + nx * a, np.full((len(q), 1), b)], 1) for a, b in sec])
        dress("core", sec, 1, lambda: R.grid("core", W("frame"), P, np.stack(np.broadcast_arrays(length(q)[0][None], length(sec)[0][:, None]), -1), f"niche-{o['level']}-{o['az']}", None, 16, False, M=M))
    mean = float((dense[1:, 0] + dense[:-1, 0]) @ np.diff(length(dense)[0]) / 2 / length(dense)[0][-1])
    s, C = length(dense)
    ends = np.r_[s[drum], s[-1]]
    for x in R.rows["core"][W("core")]:
        t = x[2]
        az, v = np.degrees(-t[..., 0] / mean), t[..., 1].copy()
        i = np.clip(np.searchsorted(ends, v.mean(1)) - 1, -1, len(ends) - 2)
        k = np.round(az.mean(1) / 22.5).astype(int)
        lo, hi = ends[np.maximum(i, 0)][:, None], ends[np.maximum(i, 0) + 1][:, None]
        hand = (k % 8 == 0) & np.isin(i, (0, 2, 3, 4))
        t[..., 0] = 11 * (.5 - np.clip(az / 22.5 - k[:, None], -.5, .5)) + 11 * hand[:, None]
        t[..., 1] = np.where(i[:, None] < 0, 8 + v - lo, (v - lo) / (hi - lo) * 8)
    of = lambda v: float(np.interp(v, C[:, 1], s))
    f1, f2 = arch(.75, 2.55 * .62, 2.55, q3(6, 4, 2)), arch(.475, 1.7 * .62, 1.7, q3(6, 4, 2))
    sec = q3([(0, .02), (0, .30), (.05, .36), (.15, .36), (.20, .24), (.29, .12), (.29, -.10)], [(0, .02), (0, .34), (.17, .34), (.29, -.10)], [])
    axes, between = np.arange(16) * 22.5 + 11.25, np.arange(16) * 22.5
    t = span(0, 2 * pi, q3(21, 13, 6))
    eye = np.stack([-.42 * np.sin(t), .42 - .42 * np.cos(t)], 1)
    rows = (("arcade", f1, axes, .02, 1.18), ("arcade-side", f1, np.r_[axes - 6.2, axes + 6.2], .02, .80), ("house", f2, np.r_[between - 2.7, between + 2.7], F["house"] + .9, 1.0), ("eye", eye, axes, F["house"] + 1.5, 1.0), ("low", f2, axes, 4.6, 1.35), ("low-eye", eye, between, 5.4, .75))
    for nm, line, az, v, size in rows:
        if nm.startswith("arcade"):
            az = az[AWAY(az, [0, 180]) > 6]
        M = seat(az, of(v), 0, size, curve=(s, C))
        if nm.endswith("eye"):
            mid_ = [0, .42, 0]
            if lv() < 2:
                P = np.stack([np.concatenate([(line - [0, .42]) * (1 + a / .42) + [0, .42], np.full((len(line), 1), z)], 1) for a, z in sec])
                dress("core", sec, 1, lambda: R.grid("core", W("frame"), P, np.stack(np.broadcast_arrays(length(line)[0][None], length(sec)[0][:, None]), -1), "frame-" + nm, None, 5, False, None, 38, M))
            P = np.stack([np.repeat([mid_], len(line), 0), np.concatenate([line, 0 * line[:, :1]], 1)]) + [0, 0, .06]
            R.grid("core", W("pane"), P, P[..., :2], "pane-" + nm, None, 2.0, True, None, 38, M)
        else:
            if lv() < 2:
                dress("core", sec, 1, lambda: framed("core", W("frame"), line, sec, "frame-" + nm, 5, M))
            pane("core", W("pane"), line, .06, "pane-" + nm, M)
        GLOW.extend(M[::4, :, 3].tolist() if lv() == 1 else [])
    if lv() < 2:
        for v, k_ in ((3.9, .20), (F["house"] - .35, .24), (F["house"] + 4.0, .18)):
            r0 = float(np.interp(v, C[:, 1], C[:, 0]))
            for j in range(4):
                lo = 90 * j - 45
                hoop = [(r0 - .05, v - k_), (r0 + k_ * .8, v - k_ * .7), (r0 + k_, v), (r0 + k_ * .7, v + k_ * .7), (r0 - .05, v + k_)][::q3(1, 2, 1)]
                dress("core", hoop, 0, lambda: turn("core", W("frame"), hoop, span(lo, lo + 90, q3(37, 17, 9)), f"core-hoop-{v:.1f}-{j}", 3, ang=60))
    k = 48
    pw = 2 * pi * 28.4 / k * .98
    g, T = leaf(pw, 4.6, .4, *q3((3, 6), (2, 4), (1, 1)), .3, .14)
    az = (np.arange(k) + .5) * 360 / k
    R.grid("core", W("petal-gilt"), g, T * [3.64 / pw, 1], "core-lotus", T, 3, M=seat(az[AWAY(az, [0, 180]) > 4], of(16.2), .05, curve=(s, C)))
    for j, (d, g_, off_, wide, long, lean, bend, up_, curl) in enumerate(PARTED):
        g, T = leaf(wide, long, up_, *q3((3, 8), (2, 5), (1, 1)), curl, .10)
        v = T[..., 1] / long
        g[..., 0] += g_ * -bend * v ** 2
        R.grid("core", W("petal-gilt"), g, T * [3.64 / wide, 4.6 / long], f"core-parted-{j}", T, 5, M=seat(d + g_ * off_, of(16.2) - .05 * (j % 2), .17, 1, g_ * math.radians(lean), curve=(s, C)))
    if lv() < 2:
        for j, (d, wide, long, lean) in enumerate(((0, 1.16, 1.36, 2.0), (180, 1.10, 1.42, -1.5))):
            g, T = leaf(wide, long, .20, *q3((3, 6), (2, 4), (1, 1)), .16, .10)
            R.grid("core", W("petal-gilt"), g, T * [3.64 / wide, 4.6 / long], f"core-crest-{j}", T, 5, M=seat(d, of(18.12), .10, 1, math.radians(lean), curve=(s, C)))
    for id_ in ("field", "voice"):
        for az0 in (0, 180):
            yb = F[id_]
            rb = float(np.interp(yb, C[:, 1], C[:, 0]))
            wide = 20
            az = span(az0 - wide, az0 + wide, q3(13, 9, 5))
            nm = f"balcony-{id_}-{az0}"
            turn("core", W("bronze"), [(rb - .3, yb - 1.4), (rb + .6, yb - 1.2), (rb + 2.4, yb - .3), (rb + 2.4, yb), (rb - .3, yb)], az, nm, 3)
            for g in (-1, 1):
                p = np.array([(rb - .3, yb - 1.4), (rb + .6, yb - 1.2), (rb + 2.4, yb - .3), (rb + 2.4, yb), (rb - .3, yb)])
                X = at(az0 + wide * g, p[:, 0], p[:, 1])
                Fc = np.array([[0, 1, 2], [0, 2, 3], [0, 3, 4]])
                R.add("core", W("bronze"), X, Fc, p, f"{nm}-end{g}", p, 3, flip=g < 0)
            if lv() < 2:
                rail("core", at(az, rb + 2.3, yb), 1.6, name=nm + "-rail")
    yokes()


def strings():
    if lv() > 1:
        return
    k = 48
    az = (np.arange(k) + .5) * 360 / k
    n = q3(8, 5, 0)
    for j, (v, L) in enumerate(((23.4, 3.6), (30.0, 5.2))):
        p = at(az, float(OUT(v)) - SHELL - .5, v)
        long = L * (.75 + .25 * np.sin(np.arange(k) * 2.4))
        for i in range(k):
            top, l, cell = p[i], long[i], f"hollow-{int((az[i] + 22.5) % 360 // 45)}"
            pipe(cell, W("brass"), [top + [0, .1, 0], top - [0, l, 0]], .018, 3, f"string-{j}-{i}", 2)
            M = np.concatenate([orient((top - [0, l * f, 0])[None], at(az[i], 1.0)[None], size=.34) for f in (.28, .52, .76)])
            turn(cell, W("gilt"), q3([(.02, .60), (.60, 0), (.64, .05), (.44, .28), (.36, .66), (.05, .84)], [(.62, 0), (.40, .32), (0, .84)], []), span(0, 360, n + 1), f"string-bell-{j}-{i}", 3, M=M, ang=70)
            if i % 3 == j:
                q = orient((top - [0, l + .16, 0])[None], [[0, 0, 1.0]])
                turn(cell, W("brass"), [(q3(.02, 0, 0), .22), (.12, .10), (.14, .02)][::-1], span(0, 360, n + 1), f"string-cup-{j}-{i}", 4, M=q)
                b, T = ball(.13, *q3((10, 6), (6, 4), (0, 0)))
                R.grid(cell, W("globe"), b, T, f"string-lamp-{j}-{i}", None, 4, True, None, 80, q)
                if lv() == 1:
                    LAMPS.append(dict(kind="string", at=q[0, :, 3].tolist(), size=.13))


PARTED = ((180, 1, 5.40, 1.55, 4.35, 11.0, .16, .30, .30), (180, -1, 5.32, 1.47, 4.55, 13.0, .24, .27, .36), (0, 1, 5.44, 1.50, 4.50, 12.5, .20, .32, .26), (0, -1, 5.36, 1.58, 4.22, 10.0, .12, .28, .33))


def porch(o):
    sgn, w, lo, hi = (-1 if o["az"] == 0 else 1), o["half"], o["floor"] - .04, o["top"]
    M = np.array([[[sgn, 0, 0, 0], [0, 1, 0, 0], [0, 0, sgn, 0]]], float)
    e, m, name = o["slack"], (lo + hi) / 2, f"porch-{o['az']}"
    q = np.array([(-w, lo), (-w, m), (-w, hi), (0, hi), (w, hi), (w, m), (w, lo)], float)
    nx = np.array([(-1, 0), (-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, 0)], float)
    front = q3([(e, 28.02), (e, 28.055), (.018, 28.095), (.050, 28.130), (.090, 28.130), (.125, 28.100), (.260, 28.100), (.295, 28.132), (.345, 28.125), (.385, 28.080), (.400, 28.000), (.400, 26.80), (.400, 25.60)], [(e, 28.02), (e, 28.060), (.050, 28.130), (.125, 28.100), (.260, 28.100), (.320, 28.132), (.400, 28.000), (.400, 26.80), (.400, 25.60)], [])
    for nm, skin, sec in (("way", "bronze", [(e, 25.80), (e, 26.90), (e, 28.02)]), ("front", "frame", front)):
        P = np.stack([np.concatenate([q + nx * a, np.full((len(q), 1), z)], 1) for a, z in sec])
        lay = lambda: R.grid("core", W(skin), P, np.stack(np.broadcast_arrays(length(q)[0][None], length(sec)[0][:, None]), -1), f"{name}-{nm}", None, 16, False, M=M)
        dress("core", sec, 1, lay) if skin == "frame" else lay()
    foot = np.array([(25.60, 15.42), (28.15, 15.42), (28.15, 15.27), (28.03, 15.19), (27.60, 15.08), (27.05, 14.90), (26.55, 14.58), (26.15, 14.12), (25.86, 13.62), (25.60, 13.55)]) + [0, o["floor"] - 15.4]
    for g in (-1, 1):
        x = np.sort([g * (w + .016), g * (w + .390)])
        P = np.stack([np.stack([np.full(len(foot), v), foot[:, 1], foot[:, 0]], -1) for v in x], 1)
        R.grid("core", W("frame"), P, np.stack(np.broadcast_arrays(length(foot)[0][:, None], x[None] - x[0] + .02), -1), f"{name}-foot{g}", None, 10, True, None, 30, M)
        for i, v in enumerate(x):
            k = np.arange(1, len(foot) - 1)
            R.add("core", W("bronze"), P[:, i], np.stack([0 * k, k, k + 1], 1), foot, f"{name}-foot{g}-{i}", None, 10, M=M, flip=i == 0)


def yokes():
    q = YOKE
    h = len(q) // 2
    top, low = q[:h], q[h:][::-1]
    mid = float(q[np.argmin(np.where(np.arange(len(q)) >= h, q[:, 1], 99)), 0])
    x = span(top[0, 0], top[-1, 0], q3(17, 9, 3))
    x[np.abs(x - mid).argmin()] = mid
    t, l = pchip(top[:, 0], top[:, 1])(x), pchip(low[:, 0], low[:, 1])(np.clip(x, low[0, 0], low[-1, 0]))
    x_ = lambda v: (float(np.interp(v, x, t)), float(np.interp(v, x, l)))
    for b in PLAN["bells"]:
        rd, C, c, n = np.array([math.sin(rad(b["az"])), 0, -math.cos(rad(b["az"]))]), np.array(b["centre"]), "yoke", b["id"]
        tg, up = np.array([-rd[2], 0, rd[0]]), np.array([0, 1.0, 0])
        A = np.stack([tg, up, rd], 0)
        A = np.stack([-tg, up, rd], -1)
        M = np.concatenate([A, np.zeros((3, 1))], 1)[None]

        def bar(skin, path, thick, wide, name, bevel=.05):
            path = np.asarray(path, float)
            d = unit(np.gradient(path, axis=0))
            nn = np.stack([-d[:, 1], d[:, 0]], 1)
            k, w = thick / 2, wide / 2
            sec = [(k, -w + bevel), (k, w - bevel), (k - bevel, w), (-k + bevel, w), (-k, w - bevel), (-k, -w + bevel), (-k + bevel, -w), (k - bevel, -w), (k, -w + bevel)] if lv() < 2 else [(k, -w), (k, w), (-k, w), (-k, -w), (k, -w)]
            P = np.stack([np.stack([np.full(len(path), g), path[:, 1] + nn[:, 1] * f, path[:, 0] + nn[:, 0] * f], -1) for f, g in sec])
            T = np.stack(np.broadcast_arrays(length(path)[0][None], length(sec)[0][:, None]), -1)
            R.grid(c, skin, P, T, f"yoke-{n}-{name}", None, 3, False, None, 30, M)
            for j, f in ((0, True), (-1, False)):
                E = P[:-1, j]
                F_ = np.array([[0, i, i + 1] for i in range(1, len(E) - 1)])
                R.add(c, skin, E, F_, E[:, :2], f"yoke-{n}-{name}-cap{j}", None, 3, M=M, flip=f)
        line = np.stack([x, t - .16], 1)
        bar(W("bronze"), line, .32, 1.55, "back")
        for g in ((-1, 1) if lv() < 2 else (0,)):
            off = M.copy()
            belly = np.stack([x, np.minimum(l + .13, t - .36)], 1)
            keep, M = M, np.concatenate([A, (A @ np.array([g * .50, 0, 0]))[:, None]], 1)[None]
            bar(W("gilt"), belly, .24, .40 if lv() < 2 else 1.4, f"belly{g}", .06)
            M = keep
        for g in (-1, 1):
            P = np.stack([np.stack([np.full(len(x), g * .26), e, x], -1) for e in (l + .16, t - .30)])
            R.grid(c, W("bronze"), P, np.stack(np.broadcast_arrays(x[None], np.stack([l, t])), -1), f"yoke-{n}-web{g}", None, 3, g > 0, None, 38, M)
        if lv() < 2:
            for j, v in enumerate((-6.2, -3.3, 3.3, 6.2)):
                a, e = x_(mid + v)
                s = [(-.17, 0), (-.17, .10), (-.11, .16), (.11, .16), (.17, .10), (.17, 0)]
                loop = np.array([(-.76, a - .30), (-.76, e + .02), (-.60, e - .05), (.60, e - .05), (.76, e + .02), (.76, a - .30), (.72, a + .02), (-.72, a + .02)]) if lv() == 0 else np.array([(-.76, a), (-.76, e), (.76, e), (.76, a)])
                m = loop.mean(0)
                o = unit(loop - m)
                loop, o = np.vstack([loop, loop[:1]]), np.vstack([o, o[:1]])
                P = np.stack([np.stack([loop[:, 0] + o[:, 0] * g, loop[:, 1] + o[:, 1] * g, np.full(len(loop), mid + v + z)], -1) for z, g in (s if lv() == 0 else s[1:3:1] + s[3:5])])
                R.grid(c, W("gilt"), P, np.stack(np.broadcast_arrays(length(loop)[0][None], length(s if lv() == 0 else s[1:5])[0][:, None]), -1), f"yoke-{n}-clamp{j}", None, 3, False, None, 40, M)
        a, e = x_(mid)
        pin = [(.46, 0), (.46, .10), (.36, .17), (.30, .17), (.27, .30), (.12, .36), (0, .37)]
        for g in (-1, 1):
            f = np.stack([rd * -g, np.cross(-tg * g, rd * -g), -tg * g], -1)
            f = np.stack([np.cross(-tg * g, -rd), -tg * g, -rd], -1)
            p = rd * mid + up * ((a + e) / 2) - tg * g * .24
            turn(c, W("gilt"), pin if lv() == 0 else [pin[0], pin[1], pin[4], pin[6]] if lv() == 1 else [pin[1], pin[6]], span(0, 360, q3(20, 10, 5) + 1), f"yoke-{n}-pin{g}", 6, M=np.concatenate([f, p[:, None]], 1)[None], ang=50)
            if lv() < 2:
                y = np.array([a - .06, (a + e) / 2, e - .55])
                P = np.stack([rd * mid + up * v - tg * g * .56 for v in y])
                w = .26
                sec = [(-w, 0), (-w, .10), (w, .10), (w, 0)]
                X = np.stack([P + rd * u * np.array([.75, 1.25, .6])[:, None] - tg * g * v for u, v in sec], 1)
                R.grid(c, W("gilt"), X, np.stack(np.broadcast_arrays(length(sec)[0][None], length(np.stack([0 * y, -y], 1))[0][:, None]), -1), f"yoke-{n}-cheek{g}", None, 6, g < 0)
        for j, (z0, z1) in enumerate(((x[0] - .12, x[0] + 1.0), (x[-1] - 1.0, x[-1] + .12))):
            u = (x_(np.clip((z0 + z1) / 2, x[0], x[-1])))[1]
            for k, (y0, y1, w) in enumerate(((u - .34, u + .05, 1.0), (u - .62, u - .30, .78)) if lv() < 2 else ()):
                box(c, W("bronze"), (0, (y0 + y1) / 2, (z0 + z1) / 2), (w, (y1 - y0) / 2, (z1 - z0) / 2 + .10 * (1 - k)), chart=f"yoke-{n}-shoe{j}{k}", dense=3, M=M)
        lt = b["lip"] + b["high"]
        a_ = span(0, 2 * pi, q3(21, 13, 6))[:-1]
        c1 = np.array([C[0], (lt + 1.9 + e + .35) / 2, C[1]])
        hh = max(.8, (e + .85 - lt - 1.4) / 2)
        for g in ((-1, 1) if lv() < 2 else (0,)):
            pipe(c, W("bronze"), c1 - tg * g * .40 + np.sin(a_)[:, None] * rd * .62 + np.cos(a_)[:, None] * [0, hh, 0], (.13 + .05 * np.abs(np.cos(a_))) if lv() < 2 else .16, q3(8, 6, 3), f"hanger-{n}-{g}", 3, closed=True)


def fire():
    f = F["fire"]
    az = span(0, 360, q3(72, 48, 16) + 1)
    turn("fire", W("ember"), [(CORE - .5, f - .1), (CORE - 1.6, f + .05), (12, f + .12), (0, f + .12)], az, "ember", 1)
    turn("fire", W("bronze"), [(0, -1.2), (6, -1.175), (14, -1.125), (CORE - .4, -.98), (CORE + .05, -.95), (CORE + .05, -.70)], az, "fire-roof", 1.6, even=True)
    y = span(f, -.9, 2)
    for k in range(32):
        a = (k + .5) * 11.25
        pipe("fire", W("gilt"), at(a, CORE - .30, y), .22, q3(8, 6, 4), f"fire-column-{k}", 3)
        if lv() < 2:
            turn("fire", W("gilt"), [(.22, -.02), (.34, .06), (.34, .22), (.22, .34)], span(0, 360, q3(8, 6, 0) + 1), f"fire-foot-{k}", 3, M=np.concatenate([orient(at(a, CORE - .30, f + .1)[None], [[0, 0, 1.0]]), orient(at(a, CORE - .30, -1.3)[None], [[0, 0, 1.0]])]))
    for v, h in ((f + .15, .4), (f + 1.15, .12)):
        r = CORE - .3
        turn("fire", W("gilt"), [(r - .1, v - h), (r + h * .7, v - h * .5), (r + h * .7, v + h * .5), (r - .1, v + h)], az, f"fire-hoop-{v}", 3, ang=60)
    d = np.array(DISH)
    t = length(d)[0]
    u = span(0, t[-1], q3(16, 11, 6))
    u = np.unique(np.r_[u[np.abs(u[:, None] - t[None]).min(1) > .25], t])
    C = np.stack([np.maximum(pchip(t, d[:, 0])(u), 0), pchip(t, d[:, 1])(u)], 1)[::-1]
    turn("fire", W("bronze"), C, az, "dish", 1.6, ang=50, even=True)
    s, C = length(C)
    a, b = s[-1] - 1.0, s[-1] - 11.5
    for nm, off, w, h, l, z in (("front", .14, 5.0, .8, a - b, (np.arange(32) + .5) * 11.25), ("back", .06, 4.8, .4, (a - b) * 1.16, np.arange(32) * 11.25)):
        g, T = leaf(w, l, h, *q3((3, 7), (2, 5), (1, 1)), .6, .16)
        R.grid("fire", W("petal-dish"), g, T * [5.0 / w, 10.5 / l], f"dish-{nm}", T, 2, M=seat(z, a, off, 1, pi, curve=(s, C)))
    if lv() == 1:
        FLAMES.extend([q[0], q[1], q[2], q[3]] for q in json.loads((HERE / "parts/index.json").read_text(encoding="utf-8"))["flames"])
        for k in range(12):
            LAMPS.append(dict(kind="fire", at=at(k * 30, CORE + 6.5, f + 3.6).tolist(), power=1, size=1.4))


def stalls():
    street(LAMPS)


MOVES, KEPT = {}, []


def rings():
    w, d = SPHERE["wide"] / 2, SPHERE["deep"] / 2
    for o in ORBITS:
        r, id_, tilt = o["r"], o["id"], MOMENT[o["id"]]
        n, e1, _ = ring_axes(o["axis"], tilt)
        B = np.stack([e1, n, np.cross(e1, n), CENTRE], -1)
        cell, skin = "ring-" + id_, W("ring-" + id_)
        az = span(0, 360, q3(180, 104, 48) + 1)
        a = np.radians(az)
        q = lambda rr, y: np.stack([rr[:, None] * np.sin(a), np.repeat(y[:, None], len(a), 1), -rr[:, None] * np.cos(a)], -1)
        flat = np.array([[.5, .5]])
        rep = round(2 * pi * r / 20.4)

        def strip(rows, v, flip, sk=skin, sgn=1):
            rows = np.asarray(rows, float)
            T = np.stack(np.broadcast_arrays((sgn * a / (2 * pi) * rep * 20.4)[None], np.asarray(v, float)[:, None]), -1)
            R.grid(cell, sk, q(rows[:, 0], rows[:, 1]), T, "moving", np.broadcast_to(flat, T.shape), 8, flip, None, 50, B[None])
        for s in (-1, 1):
            strip([(r + s * (d - q3(.09, .09, 0)), -q3(.92, .92, w)), (r + s * (d - q3(.09, .09, 0)), q3(.92, .92, w))], [0, 1.84], s > 0, sgn=-s)
            edge = q3([(-d + .10, .90), (-d, .92), (-d, w - .06), (-d + .06, w), (d - .06, w), (d, w - .06), (d, .92), (d - .10, .90)], [(-d + .10, .90), (-d, .92), (-d, w), (d, w), (d, .92), (d - .10, .90)], [(-d, .90), (-d, w), (d, w), (d, .90)][1:3])
            e = np.array(edge)
            strip(np.stack([r + e[:, 0], s * e[:, 1]], 1), 1.86 + length(e)[0] * 1.08 / length(e)[0][-1], s < 0)
        if lv() < 2:
            for k in range(24):
                g = math.radians((k + .5) * 15)
                er, x = np.array([math.sin(g), 0, -math.cos(g)]), np.array([0, 1.0, 0])
                m = np.stack([x, er, np.cross(x, er), er * r], -1)
                M = np.concatenate([B[:, :3] @ m[:, :3], (B[:, :3] @ m[:, 3:]) + B[:, 3:]], 1)[None]
                for j, (cc, h) in enumerate((((0, d + .05, 0), (w + .10, .07, .50)), ((0, -d - .05, 0), (w + .10, .07, .50)), ((w + .05, 0, 0), (.07, d, .51)), ((-w - .05, 0, 0), (.07, d, .51)))):
                    for i in range(3):
                        if lv() == 1 and j > 1 and i == 1:
                            continue
                        A = np.eye(3)
                        jj, kk = (i + 1) % 3, (i + 2) % 3
                        for t in (-1, 1):
                            if i == j // 2 ^ 1 and t == (-1 if j in (0, 2) else 1):
                                continue
                            P = np.array([[np.array(cc) + A[i] * t * h[i] + A[jj] * u * h[jj] + A[kk] * v * h[kk] for u in (-1, 1)] for v in (-1, 1)])
                            T = np.array([[(u * h[jj], v * h[kk]) for u in (-1, 1)] for v in (-1, 1)])
                            R.grid(cell, W("gilt"), P, T, "moving", np.full((2, 2, 2), .5), 8, t < 0, M=M)
                if k % 3 == 0:
                    b, T = ball(.20, *q3((10, 6), (6, 4), (0, 0)))
                    for s in (-1, 1):
                        R.grid(cell, W("globe"), b + [0, s * (d + .34), 0], T, "moving", np.full(T.shape, .5), 8, True, None, 80, M)
        pivot = [0, 0, 1] if o["axis"] == "north-south" else [1, 0, 0]
        MOVES[cell] = dict(at=CENTRE.tolist(), axis=pivot, degrees=round(16 / r, 3), swing=[o["low"], o["high"]], start=tilt)


def sign_of_turn():
    o = ORBITS[0]
    for o in ORBITS[:2]:
        n0, n1 = ring_axes(o["axis"], 0)[0], ring_axes(o["axis"], 10)[0]
        MOVES["ring-" + o["id"]]["_"] = float(np.cross(n0, n1) @ np.array(MOVES["ring-" + o["id"]]["axis"]))
    for o in ORBITS:
        k = MOVES["ring-" + (ORBITS[0] if o["axis"] == ORBITS[0]["axis"] else ORBITS[1])["id"]]["_"]
        if k < 0:
            m = MOVES["ring-" + o["id"]]
            m["axis"] = [-v if v else 0 for v in m["axis"]]
    for m in MOVES.values():
        m.pop("_", None)


def card(tally):
    g = PLAN["gate"]
    skins = sorted({W(k) for rows in KEPT for c in rows.values() for k in [q[8:] for q in c]})
    wide = max(o["r"] for o in ORBITS) + SPHERE["deep"]
    reach = max(wide, PLAN["start"]["z"] + PLAN["start"]["r"] + 4)
    hull = [[round(float(reach), 2), round(float(CENTRE[1] - wide), 2)], [round(float(reach), 2), round(float(CENTRE[1] + wide), 2)]]
    covers = [v["id"] for v in PLAN["voids"] if v["id"] in ("start", "chain", "gate", "causeway") or v["id"].split("-")[0] in ("stair", "landing", "lip", "span")]
    room = {
        "id": "outside", "covers": covers, "hull": {"axis": [0, 0], "profile": hull}, "glb": "room.glb", "far": "far.glb", "near": "near.glb",
        "light": "light.npy", "captures": [{"at": [0, 1.7, 112], "file": "cap-1.npy"}],
        "skins": {k: {} for k in skins},
        "flames": "flames.npy",
        "lists": {"files": ["near.glb", "room.glb", "far.glb"], "metres": {"stall": [7, 45], "disc": [10, 160], "rail": [10, 100], "small": [10, 160], "hollow": [20, 110], "wall": [45, 220], "ring": [50, 260]}, "stall": ["stall-"], "disc": ["gate-west", "gate-east"], "rail": ["liprail-"], "small": ["arrival", "chain-", "causeway", "gate", "stair-", "span-", "lip-", "core", "fire", "yoke"], "hollow": ["hollow", "hollow-"], "wall": ["wall-", "rib-", "crown"], "ring": ["ring-"]},
        "turns": MOVES,
        "lamps": [{"at": [round(v, 3) for v in q["at"]], "size": q["size"], "power": q.get("power", 1), "kind": q["kind"]} for q in LAMPS if q["kind"] in ("globe", "lantern", "stall", "face")],
        "open": True,
    }
    (OUTDIR / "room.json").write_text(json.dumps(room, indent=1), encoding="utf-8")


def main():
    t0 = time.time()
    size = 4096
    OUTDIR.mkdir(parents=True, exist_ok=True)
    kept = KEPT
    R.charts["moving"] = (np.zeros(2), np.ones(2), 24.0)
    for outer.LEVEL in (0, 1, 2):
        R.rows = {}
        if outer.LEVEL == 1:
            LAMPS.clear(); FLAMES.clear(); GLOW.clear()
        for f in (wall, portals, ribs, night_windows, crown, lip, hollow, fire, arrival, bridge, gate, causeway, stairs, stalls, rings):
            f()
            if outer.LEVEL == 2 and f is crown:
                pass
        kept.append(R.rows)
    sign_of_turn()
    print("built", round(time.time() - t0, 1), "s charts", len(R.charts), flush=True)
    boxes, k = pack(R.charts, size)
    print("light picture: scale", round(k, 3), "so a floor has", round(100 / (30 * k), 1), "cm a point", flush=True)
    tally = {}
    for name, rows in zip(NAMES, kept):
        nodes = {}
        for cell in sorted(rows):
            for skin in sorted(rows[cell]):
                l = rows[cell][skin]
                L = np.concatenate([lit(x[3].astype(np.float64), R.charts[x[4]], boxes[x[4]], size) for x in l])
                m = weld(*(np.concatenate([x[i] for x in l]) for i in range(3)), L)
                node = cell if cell.startswith("ring-") else f"{skin[8:]}@{cell}"
                nodes.setdefault(node, {})[skin] = m
                tally.setdefault(cell, [0, 0, 0])[NAMES.index(name)] += len(m[4])
        glb(OUTDIR / f"{name}.glb", nodes)
        print(name, "triangles", sum(len(m[4]) for p in nodes.values() for m in p.values()), "nodes", len(nodes), "draws", sum(len(p) for p in nodes.values()), round((OUTDIR / f"{name}.glb").stat().st_size / 1e6, 1), "MB", flush=True)
    for c, v in sorted(tally.items()):
        print(f"{c:14s}", *(f"{q:7d}" for q in v))
    card(tally)
    (HERE / "flat/web.json").write_text(json.dumps(dict(book=dict(moving=[int(v) for v in boxes["moving"][:4]], like=[[int(v) for v in boxes[k][:4]] for k in sorted(boxes) if k.startswith("wall-high-")]), lamps=LAMPS, glow=GLOW, flames=FLAMES, moves=MOVES, triangles=tally), indent=1), encoding="utf-8")
    np.save(OUTDIR / "flames.npy", np.array(FLAMES, np.float32))
    print(round(time.time() - t0, 1), "s")


if __name__ == "__main__":
    main()
