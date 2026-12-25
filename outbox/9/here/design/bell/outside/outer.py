import json
import math
import re
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from forms import *
from mesh import Room, glb, lit, pack, unit, weld

pi, span = math.pi, np.linspace
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
NAMES = ("near", "room", "far")
R = Room()
LEVEL = 0
q3 = lambda *a: a[LEVEL]
W = lambda s: "outside-" + s
F = PLAN["floors"]
LIP, EDGE, SHELL = PLAN["lip"]["y"], PLAN["lip"]["to"] + .1, PLAN["shell"]
pairs = lambda s: [(float(a), float(b)) for a, b in re.findall(r"\[s \* ([\d.]+), ([\d.]+)\]", s)]


def numbers(start, stop=None):
    line = next(l for l in TEXT.splitlines() if start in l)
    i = line.index(start)
    return line[i:line.index(stop, i) if stop else None]


CORE = float(re.search(r"CORE = ([\d.]+)", TEXT).group(1))
HOLLOW = pairs(numbers("hollow = (s)", "[s * CORE, 15.9]")) + [(CORE, 15.9), (CORE, 13.2)]
YOKE = np.array(pairs(numbers("shape([[s * 29.7, 21.2]", "{ fill")))
DISH = [(float(a), F["fire"] - float(b or 0)) for a, b in re.findall(r"\[([\d.]+), F\.fire(?: - ([\d.]+))?\]", numbers("shape([[-26.2, F.fire]", "[-1.1"))]
LINK = [float(v) for v in re.search(r"const c = -([\d.]+) - i \* ([\d.]+), l = ([\d.]+)", TEXT).groups()]
BAR = [float(v) for v in re.search(r"\[c - l, (-[\d.]+)\], \[c \+ l, -[\d.]+\], \[c \+ l, (-[\d.]+)\]", TEXT).groups()]
LINKH = float(re.search(r"c - l \+ ([\d.]+) \+ ", TEXT).group(1))
BAR_ = .92 * .36
PIER = [(.005, -.15), (.005, .20), (.10, .26), (.30, .26), (.36, .14), (1.24, .14), (1.30, .26), (1.50, .26), (1.62, .16), (1.62, -.12)]
WINDOW = [(0, -.06), (.012, .30), (.03, .36), (.055, .39), (.085, .40), (.115, .385), (.130, .345), (.150, .335), (.200, .300), (.250, .205), (.262, .170), (.285, .160), (.305, .110), (.305, -.10)]
HOOD, HOODW, RIBBED = (4.55, 6.95), 1.12, (-.80, -.40, 0, .40, .80)
FORGED = [(1, -.55), (1, .55), (.55, 1), (-.55, 1), (-1, .55), (-1, -.55), (-.55, -1), (.55, -1), (1, -.55)]
DISCY = float(re.search(r"disc\(-58, ([\d.]+), 4\.5", TEXT).group(1))
RIBS, BAYS = [22.5 + 45 * k for k in range(8)], [45 * k for k in range(8)]
OPEN, SILL = 45.0, -.012
AWAY = lambda az, l: np.min(np.abs((np.asarray(az, float)[..., None] - np.array(l) + 180) % 360 - 180), -1)

ys = span(PROFILE[0, 0], PROFILE[-1, 0], 6000)
RS = np.stack([OUT(ys), ys], 1)
ARC = np.r_[0, np.cumsum(np.hypot(*np.diff(RS, axis=0).T))]
S = lambda y: np.interp(y, RS[:, 1], ARC)
RY = lambda s: (np.interp(s, ARC, RS[:, 0]), np.interp(s, ARC, RS[:, 1]))
ROLLS = [(18.4, .55, .27), (19.2, .28, .16), (23.8, .32, .20), (24.45, .32, .20), (28.35, .32, .20), (29.0, .32, .20)] + [(y, .34, .22) for y in MOULDS]
BIG = [v for v in ROLLS if v[2] >= .22 and v[0] not in (37.4, 43.7, 53.3, 61.9)]
TILES = json.loads((HERE / "flat/walls.json").read_text(encoding="utf-8"))
LAMPS, FLAMES, GLOW = [], [], []


def tangent(s):
    a, b = RY(np.asarray(s) - .12), RY(np.asarray(s) + .12)
    return unit(np.stack([b[0] - a[0], b[1] - a[1]], -1))


def seat(az, s, off=0.0, size=1.0, turn=0.0, curve=None):
    az, s = (v.ravel().astype(float) for v in np.broadcast_arrays(az, s))
    a = np.radians(az)
    if curve is None:
        (r, y), d = RY(s), tangent(s)
    else:
        L, C = curve
        r, y = np.interp(s, L, C[:, 0]), np.interp(s, L, C[:, 1])
        d = unit(np.stack([np.interp(s + .05, L, C[:, k]) - np.interp(s - .05, L, C[:, k]) for k in (0, 1)], -1))
    er, ey = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1), np.array([0, 1.0, 0])
    t, n = d[:, :1] * er + d[:, 1:] * ey, d[:, 1:] * er - d[:, :1] * ey
    x = np.cross(t, n)
    c, k = math.cos(turn), math.sin(turn)
    x, t = x * c + t * k, t * c - x * k
    return np.stack([x * size, t * size, n * size, r[:, None] * er + y[:, None] * ey + n * off], -1)


def length(C):
    C = np.asarray(C, float)
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))], C


def turn(cell, skin, rows, az, chart=None, dense=6.0, centre=(0, 0), flip=False, ang=38, M=None, take=None, high=0.0, even=False):
    rows, az = np.asarray(rows, float), np.asarray(az, float)
    P = at(az[None], rows[:, :1], rows[:, 1:2] + high) + np.array([centre[0], 0, centre[1]])
    s, w = length(rows)[0], np.abs(rows[:, 0])
    mean = float((w[1:] + w[:-1]) @ np.diff(s) / 2 / max(s[-1], 1e-9))
    T = np.stack(np.broadcast_arrays(-np.radians(az)[None] * max(mean, .01), s[:, None]), -1)
    first = len(R.rows.get(cell, {}).get(skin, [])) if even else 0
    R.grid(cell, skin, P, T, chart, None, dense, not flip, None, ang, M, take=take)
    for x in R.rows[cell][skin][first:] if even else ():
        t = x[2]
        i = np.clip(np.searchsorted(s, t[..., 1].mean(1)) - 1, 0, len(s) - 2)
        t[..., 0] *= ((w[1:] + w[:-1]) / 2 / max(mean, .01))[i][:, None]


def pipe(cell, skin, path, r, sides=8, chart=None, dense=8.0, up=(0, 1, 0), M=None, closed=False):
    P = np.asarray(path, float)
    if closed:
        P = np.concatenate([P, P[:1]])
        r = np.r_[r, r[0]] if np.ndim(r) else r
    d = np.gradient(P, axis=0)
    if closed:
        d[0] = d[-1] = P[1] - P[-2]
    d = unit(d)
    x = np.cross(d, np.asarray(up, float))
    bad = np.linalg.norm(x, axis=1) < 1e-3
    x[bad] = np.cross(d[bad], [1.0, 0, 0])
    x = unit(x)
    z = np.cross(x, d)
    a = span(0, 2 * pi, sides + 1)
    rr = np.broadcast_to(np.asarray(r, float), (len(P),))
    G = P[:, None] + rr[:, None, None] * (np.cos(a)[None, :, None] * x[:, None] + np.sin(a)[None, :, None] * z[:, None])
    T = np.stack(np.broadcast_arrays((a * rr.mean())[None], length(P)[0][:, None]), -1)
    R.grid(cell, skin, G, T, chart, None, dense, True, None, 60, M)


def box(cell, skin, c, half, axes=None, chart=None, dense=8.0, M=None, sides=(1, 1, 1, 1, 1, 1)):
    c, h, A = np.asarray(c, float), np.asarray(half, float), np.eye(3) if axes is None else np.asarray(axes, float)
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3
        for n, s in enumerate((-1, 1)):
            if not sides[i * 2 + n]:
                continue
            P = np.array([[c + A[i] * s * h[i] + A[j] * u * h[j] + A[k] * v * h[k] for u in (-1, 1)] for v in (-1, 1)])
            T = np.array([[(u * h[j], v * h[k]) for u in (-1, 1)] for v in (-1, 1)])
            R.grid(cell, skin, P, T, chart and f"{chart}-{i}{n}", None, dense, s < 0, None, 38, M)


def leaf(w, l, h, nu, nv, curl=.2, sink=.08, blunt=3.4):
    u, v = span(-1, 1, nu * 2 + 1), 1 - (1 - span(0, 1, nv + 1)) ** 1.45
    f = w / 2 * (.80 + .24 * np.sin(pi * np.minimum(v / .8, 1))) * np.maximum(1 - v ** blunt, 0) ** .66
    f[-1] = .02 * w
    au = np.abs(u)[None]
    z = h * (1 - au ** 2.4) * (.40 + .60 * np.sin(pi * np.clip(v * .80 + .16, 0, 1)))[:, None] + curl * v[:, None] ** 3.2 * (1 - .35 * au ** 2)
    z = z * (np.maximum(1 - v ** 5, 0) ** .55)[:, None] - sink * (.25 * au + v[:, None] ** 8)
    z[:, 0], z[:, -1] = -sink, -sink
    if nv > 1:
        z[0] = -sink
    P = np.stack([u[None] * f[:, None], np.repeat(v[:, None] * l, len(u), 1), z], -1)
    return P, P[..., :2]


def ball(r, n, m, c=(0, 0, 0), squash=1.0):
    t = span(-pi / 2, pi / 2, m)
    a = span(0, 2 * pi, n + 1)
    k = r * np.maximum(np.cos(t), .0)
    P = np.stack([k[:, None] * np.sin(a) + c[0], np.repeat((r * squash * np.sin(t) + c[1])[:, None], n + 1, 1), -k[:, None] * np.cos(a) + c[2]], -1)
    return P, np.stack(np.broadcast_arrays(-(a * r * .7)[None], (t * r)[:, None]), -1)


def orient(p, ahead, up=(0, 1, 0), size=1.0):
    p, f, u = (np.atleast_2d(np.asarray(v, float)) for v in (p, ahead, up))
    f = unit(np.broadcast_to(f, p.shape))
    x = unit(np.cross(np.broadcast_to(u, p.shape), f))
    return np.stack([x * size, np.cross(f, x) * size, f * size, p], -1)


def arch(a, hs, ht, n):
    t = span(0, 1, n)
    left = np.stack([-a * (1 - t ** 1.9) ** .72, hs + (ht - hs) * (1 - (1 - t) ** 1.5 * (1 - .12 * np.sin(pi * t)))], 1)
    half = np.vstack([np.array([[-a, 0.0]]), left])
    half[-1, 0] = 0
    return np.vstack([half, (half * [-1, 1])[::-1][1:]])


def framed(cell, skin, line, section, chart=None, dense=8.0, M=None):
    q = np.asarray(line, float)
    d = np.gradient(q, axis=0)
    n = unit(np.stack([-d[:, 1], d[:, 0]], 1))
    n[0], n[-1] = (-1, 0), (1, 0)
    sec = np.asarray(section, float)
    P = np.stack([np.stack([q[:, 0] + n[:, 0] * w, q[:, 1] + n[:, 1] * w, np.full(len(q), z)], -1) for w, z in sec])
    T = np.stack(np.broadcast_arrays(length(q)[0][None], length(sec)[0][:, None]), -1)
    R.grid(cell, skin, P, T, chart, None, dense, False, None, 38, M)


def pane(cell, skin, line, z, chart=None, M=None, metres=None):
    q = np.asarray(line, float)
    m = len(q) // 2
    a, b = q[:m + 1], q[::-1][:m + 1]
    P = np.stack([np.stack([v[:, 0], v[:, 1], np.full(m + 1, z)], -1) for v in (a, b)], 1)
    R.grid(cell, skin, P, P[..., :2], chart, None, 2.0, False, None, 38, M)


def bump(s):
    out = np.zeros(np.shape(s))
    n = q3(5, 5, 3)
    for y, w, h in ROLLS if LEVEL < 2 else BIG:
        a = span(-pi / 2, pi / 2, n)
        x, z = S(y) + w * .8 * np.sin(a), h * np.cos(a)
        out = np.maximum(out, np.interp(s, x, z, left=0, right=0))
    return out


def wallrows():
    n = q3(5, 5, 3)
    a = span(-pi / 2, pi / 2, n)
    rows = [S(y) + w * .8 * np.sin(a) for y, w, _ in (ROLLS if LEVEL < 2 else BIG)]
    rows += [S(np.array([LIP - .08, LIP, 16.5, 17.9])), [TILES[k][e] for k in ("walk", "wall-low", "wall-high") for e in ("s0", "s1")][1:]]
    free = span(S(19.35), ARC[-1] + .0, q3(30, 22, 9))
    s = np.unique(np.round(np.concatenate(rows), 5))
    s = s[(s >= S(LIP - .08) - 1e-6)]
    gaps = [f for f in free if np.abs(s - f).min() > .55]
    return np.unique(np.r_[s, gaps])


HOLES = [(0.0, 1.32), (180.0, 1.32)]
for v in PLAN["voids"]:
    if v["id"].startswith("landing-"):
        m = np.mean(v["poly"], 0)
        HOLES.append((round(math.degrees(math.atan2(m[0], -m[1])) % 360, 3), 1.32))
TOP = 17.9


def columns(lo, hi, n, r):
    az = span(lo, hi, n + 1)
    cut = [h + s * math.degrees(w / r) for h, w in HOLES for s in (-1, 1)]
    cut = [c + 360 * k for c in cut for k in (-1, 0, 1) if lo + .3 < c + 360 * k < hi - .3]
    keep = [a for a in az if not cut or min(abs(a - c) for c in cut) > .45 or a in (lo, hi)]
    return np.unique(np.r_[keep, cut])


def in_hole(az, y):
    ok = np.zeros(np.broadcast(az, y).shape, bool)
    for h, w in HOLES:
        ok |= (np.abs((az - h + 180) % 360 - 180) < math.degrees(w / 58.6)) & (y > LIP - .01) & (y < TOP)
    return ok


def wall():
    s = wallrows()
    r, y = RY(s)
    d, b = tangent(s), bump(s)
    P2 = np.stack([r + d[:, 1] * b, y - d[:, 0] * b], 1)
    for k in range(8):
        lo, hi = 45 * k - 22.5, 45 * k + 22.5
        az = columns(lo, hi, q3(24, 12, 8), 58.6)
        P = at(az[None], P2[:, :1], P2[:, 1:2])
        for t in ("walk", "wall-low", "wall-high"):
            q = TILES[t]
            i = np.nonzero((s >= (q["s0"] - .2 if t == "walk" else q["s0"] - 1e-4)) & (s <= q["s1"] + 1e-4))[0]
            T = np.stack(np.broadcast_arrays((az / q["step"] * q["wide"])[None], (s[i] - q["s0"])[:, None]), -1)
            L = np.stack(np.broadcast_arrays((np.radians(az) * r[i].mean())[None], s[i][:, None]), -1)
            mid, my = (az[1:] + az[:-1]) / 2, (y[i][1:] + y[i][:-1]) / 2
            hole = in_hole(mid[None], my[:, None])
            n = np.gradient(P2[i], axis=0)
            R.grid(f"wall-{k}", W(t), P[i], T, f"{t}-{k}", L, 8 if t == "walk" else 2.4, True, None, 38, take=lambda a, c: ~hole[a, c])
    skins = [("wall-low", (19.5, 23.5), 96, .98, 1.02, .62, .55, .10, pi, "b"), ("wall-high", (57.3, 61.0), 64, .98, 1.03, .55, .50, .10, 0, "a")]
    for t, (a, b), k, kw, kl, h, curl, off, tw, base in skins:
        q = TILES[t]
        L = S(b) - S(a)
        w = 2 * pi * float(OUT((a + b) / 2)) / k
        G, _ = leaf(w * kw, L * kl, h, *q3((3, 7), (2, 5), (1, 1)), curl, .16)
        az = (np.arange(k) + .5) * 360 / k
        s0 = S(b if tw else a)
        for z, m in zip(az, seat(az, s0, off, 1, tw)):
            X = G @ m[:, :3].T + m[:, 3]
            sign = -1 if not tw else 1
            T = np.stack([z / q["step"] * q["wide"] + sign * G[..., 0] * math.degrees(1 / float(OUT((a + b) / 2))) / q["step"] * q["wide"], s0 - q["s0"] + (-1 if tw else 1) * G[..., 1]], -1)
            R.grid(f"wall-{int((z + 22.5) % 360 // 45)}", W(t), X, T, f"petal-{t}-{z:.2f}", G[..., :2], 2.0)
    for i, (y0, y1, k) in enumerate(((62.2, 66.2, 56), (64.6, 68.2, 48), (67.0, 69.5, 40))):
        L, w = S(y1) - S(y0), 2 * pi * float(OUT(y0)) / k
        az = np.arange(k) * 360 / k + (180 / k if i % 2 else 0)
        az = az[AWAY(az, [0, 180]) > (3.9 if i < 2 else 0)]
        G, T = leaf(w * .97, L, .34, *q3((2, 5), (2, 3), (1, 1)), .30, .12)
        for c in range(8):
            z = az[(az + 22.5) % 360 // 45 == c]
            R.grid(f"wall-{c}", W("petal-gold"), G, T * [3.0 / (w * .97), 4.2 / L], f"shoulder-{i}-{c}", T, 2.0, M=seat(z, S(y0), .04 + .10 * i))
    if LEVEL == 0:
        q = arch(1.25 / 2, 2.3 * .62, 2.3, 9)
        for i in range(96):
            z = (i + .5) * 3.75
            if AWAY(z, [h for h, _ in HOLES]) < 2.9:
                continue
            M = seat(z, S(LIP + .02), 0)
            framed(f"wall-{int((z + 22.5) % 360 // 45)}", W("argent"), q, WINDOW, f"walkframe-{i}", 10, M)


def portals():
    s0, s1 = S(LIP - .08), S(TOP)
    for i, (h, w) in enumerate(HOLES):
        c = f"wall-{int((h + 22.5) % 360 // 45)}"
        ys_ = span(LIP - .08, TOP, q3(7, 5, 3))
        r = OUT(ys_)
        for sgn in (-1, 1):
            z = h + sgn * math.degrees(w / 58.6)
            a, b = at(z, r + .10, ys_), at(z, r - SHELL - .10, ys_)
            R.grid(c, W("gilt"), np.stack([a, b], 1), np.stack(np.broadcast_arrays(np.array([[0, SHELL + .2]]), ys_[:, None]), -1), f"portal-{i}-{sgn}", None, 14, sgn < 0)
            z1 = h + sgn * math.degrees((w + 1.62) / 58.6)
            sec = [(.005, -.15), (.05, .26), (1.55, .26), (1.62, -.12)] if LEVEL == 2 else PIER
            ss = span(s0, s1 + .42, len(ys_))
            r2, y2 = RY(ss)
            d = tangent(ss)
            P = np.stack([at(h + sgn * math.degrees((w + u) / 58.6), r2 + d[:, 1] * v, y2 - d[:, 0] * v) for u, v in sec], 1)
            wide = length(PIER)[0]
            R.grid(c, W("beam"), P, np.stack(np.broadcast_arrays((wide[[0, 2, 7, 9]] if LEVEL == 2 else wide)[None], ss[:, None] - s0 + .02), -1), f"portal-{i}-{sgn}-pier", None, 14, sgn > 0)
        az = h + np.degrees(span(-(w + 1.62), w + 1.62, 7) / 58.6)
        sec = [(-.14, .02), (-.14, .22), (.0, .34), (.16, .34), (.30, .20), (.42, .20), (.50, .08), (.50, -.12)]
        r2, y2 = RY(s1 + np.array([u for u, _ in sec]))
        d = tangent(s1 + np.array([u for u, _ in sec]))
        v = np.array([q[1] for q in sec])
        P = at(az[None], (r2 + d[:, 1] * v)[:, None], (y2 - d[:, 0] * v)[:, None])
        R.grid(c, W("gilt"), P, np.stack(np.broadcast_arrays((np.radians(az) * 58.6)[None], length(sec)[0][:, None]), -1), f"portal-{i}-top", None, 14, True)
        az = h + np.degrees(span(-w - .05, w + .05, 3) / 58.6)
        P = np.stack([at(az, float(OUT(TOP)) + .1, TOP), at(az, float(OUT(TOP)) - SHELL - .1, TOP)])
        R.grid(c, W("gilt"), P, np.stack(np.broadcast_arrays((np.radians(az) * 58)[None], np.array([[0], [1.0]])), -1), f"portal-{i}-lintel", None, 14, False)


def ribs():
    n = q3(26, 16, 8)
    s = span(S(18.7), S(69.2), n)
    r, y = RY(s)
    d = tangent(s)
    half = np.interp(s, [s[0], s[-1]], [1.15, .55])
    sec = np.array(q3([(-1, -.14), (-1, .36), (-.90, .52), (-.76, .52), (-.66, .30), (0, .36), (.66, .30), (.76, .52), (.90, .52), (1, .36), (1, -.14)], [(-1, -.14), (-1, .40), (-.86, .52), (-.66, .30), (.66, .30), (.86, .52), (1, .40), (1, -.14)], [(-1, -.14), (-.9, .48), (.9, .48), (1, -.14)]))
    for i, az in enumerate(RIBS):
        a = rad(az)
        er, ex = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
        N = d[:, 1:] * er - d[:, :1] * np.array([0, 1.0, 0])
        P = (r[:, None] * er + y[:, None] * np.array([0, 1.0, 0]))[:, None] + np.stack([-ex[None] * (u * half)[:, None] + N * z for u, z in sec], 1)
        q = np.stack([sec[None, :, 0] * half[:, None], np.repeat(sec[None, :, 1], n, 0)], -1)
        w = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(q, axis=1), axis=2), 1)], 1)
        T = np.stack([w - w[:, -1:] / 2, np.repeat(s[:, None], len(sec), 1)], -1)
        L = np.stack([np.repeat(length(sec * [.85, 1])[0][None], n, 0), np.repeat(s[:, None], len(sec), 1)], -1)
        R.grid(f"rib-{i}", W("gilt"), P, T, f"rib-{i}", L, 2.4)
        if LEVEL < 2:
            z = np.arange(s[0] + 1.6, s[-1] - .8, 1.75)
            m = q3(8, 6, 0)
            for j, (v, k) in enumerate(zip(z, np.interp(z, s, half) * .60)):
                e = span(0, 2 * pi, m + 1)
                G = np.stack([np.stack([k * f * np.sin(e), k * f * np.cos(e), np.full(m + 1, g * k)], -1) for f, g in q3(((.02, .40), (.45, .34), (.8, .14), (1, -.10)), ((0, .40), (.62, .26), (1, -.10)), ())])
                R.grid(f"rib-{i}", W("gilt"), G, G[..., :2], f"star-{i}-{j}", None, 2.0, M=seat(az, v, .32), ang=50)


PARTING = [(s * dx, y, s * a, k) for dx, y, a, k in ((1.50, 62.3, 14, 1.0), (1.42, 64.4, 28, 1.0), (1.16, 66.3, 40, .86), (.70, 62.8, 20, .90)) for s in (-1, 1)] + [(0, 67.7, 0, .74)]


def night_windows():
    leafline = [(0, 0), (.15, .06), (.30, .22), (.36, .45), (.30, .68), (.18, .84), (.07, .93), (0, 1)]
    y0, y1 = 65.68, 67.30
    h = y1 - y0
    t = np.array(leafline)
    k = np.unique(np.r_[span(0, 1, q3(15, 11, 8)), t[:, 1]]) if LEVEL < 2 else t[:, 1]
    w = pchip(t[:, 1], t[:, 0])(k)
    line = np.concatenate([np.stack([-w, k * h], 1), np.stack([w, k * h], 1)[::-1][1:]])
    front = float(OUT(y0)) + 1.05
    for i, sgn in enumerate((1, -1)):
        A = np.array([[sgn, 0, 0], [0, 1, 0], [0, 0, sgn]], float)
        M = np.concatenate([A, np.array([[0], [y0], [sgn * front]])], 1)[None]
        d = np.gradient(line, axis=0)
        n = unit(np.stack([-d[:, 1], d[:, 0]], 1))
        n[0] = n[-1] = (0, -1)
        c = "crown"
        skin = W("gilt")

        def loop(sec, name, sk=skin, dense=12):
            P = np.stack([np.concatenate([line + n * a, np.full((len(line), 1), z)], 1) for a, z in sec])
            T = np.stack(np.broadcast_arrays(length(line)[0][None], length(sec)[0][:, None]), -1)
            R.grid(c, sk, P, T, f"night-{i}-{name}", None, dense, False, None, 38, M)
        loop([(0, -SHELL), (0, .02), (.12, .02), (.22, -4.6)] if LEVEL == 2 else [(-.03, -SHELL), (-.03, -SHELL + .06), (0, -SHELL + .06), (0, .02), (.02, .06), (.06, .06), (.14, .02), (.20, -.06), (.22, -.30), (.22, -4.6)], "reveal")
        P = np.stack([np.stack([v[:, 0], v[:, 1], np.full(len(k), -SHELL + .02)], -1) for v in (np.stack([-w, k * h], 1), np.stack([w, k * h], 1))], 1)
        R.grid(c, W("lamplight"), P, P[..., :2], f"night-{i}-pane", None, 12, M=M)
        if LEVEL < 2:
            box(c, skin, (0, h * .48, -SHELL + .05), (.016, h * .47, .03), chart=f"night-{i}-bar", dense=12, M=M)
            for j, v in enumerate((.24, .45, .66)):
                box(c, skin, (0, h * v, -SHELL + .05), (float(np.interp(v, k, w)) + .01, .016, .026), chart=f"night-{i}-cross{j}", dense=12, M=M)
        s = S(y0 - 1.75)
        G, T = leaf(1.5, 1.7, .26, *q3((3, 5), (2, 4), (1, 1)), .3, .1)
        R.grid(c, skin, G, T, f"night-{i}-sill", T, 6, M=seat(180 if sgn > 0 else 0, s, .30))
        loop([(.19, -.40), (.27, -.27), (.37, -.30), (.43, -.46), (.38, -.72), (.24, -.95)] if LEVEL < 2 else [(.20, -.30), (.42, -.40), (.24, -.95)], "lip", W("gold"))
        face = 180 if sgn > 0 else 0
        for j, (dx, y, a, size) in enumerate(PARTING):
            G, T = leaf(1.95, 2.9, .34, *q3((3, 7), (2, 4), (1, 1)), .34, .12)
            z = face - sgn * math.degrees(dx / float(OUT(y)))
            R.grid(c, W("petal-gold"), G, T * [3.0 / 1.95, 4.2 / 2.9], f"night-{i}-leaf-{j}", T, 6, M=seat(z, S(y), .13 + .05 * (j % 3), size, -sgn * math.radians(a)))
        GLOW.append([0, y0 + h / 2, sgn * (front - SHELL + .35)])


def collars():
    x = PLAN["chain"]["wide"] / 2 + .95
    for i, z in enumerate((LINK[0] - LINK[2] + .36,)):
        for s in (-1, 1):
            M = np.array([[1, 0, 0, s * x], [0, 1, 0, 0], [0, 0, 1.0, z]])[None]
            turn("gate", W("gilt"), [(.92, -.06), (.92, .03), (.84, .09), (.72, .10), (.66, .17), (.54, .20), (.44, .17), (.30, .02)], span(0, 360, q3(40, 24, 10) + 1), f"collar-{i}-{s}", 16, M=M, ang=50)


def crown():
    y0, y1 = PROFILE[-1, 0] - .4, 88.0

    def blade(az, top, off, curl, wide, thick, name):
        t = span(0, 1, q3(18, 11, 5))
        y = y0 + (top - y0) * t
        r = np.where(y < PROFILE[-1, 0], OUT(np.minimum(y, PROFILE[-1, 0])), BUD(np.maximum(y, PROFILE[-1, 0]))) + off + curl * smooth(.62, 1, t) ** 1.6
        u = span(-1, 1, q3(13, 7, 5))
        f = np.where(t < .42, 1, np.maximum(1 - np.clip((t - .42) / .58, 0, 1) ** 2.1, 0) ** .72) * wide
        f[-1] = 0
        a = np.radians(az + u[None] * f[:, None])
        q = r[:, None] + .46 * (1 - np.abs(u)[None] ** 2.2) * np.clip(f / wide * 3, 0, 1)[:, None]
        P = np.stack([q * np.sin(a), np.repeat(y[:, None], len(u), 1), -q * np.cos(a)], -1)
        x = u[None] * f[:, None] * r[:, None] * pi / 180
        T = np.stack([x / 12.6 + .5, np.repeat(((y - y0) / 21.6)[:, None], len(u), 1)], -1)
        L = np.stack([x, np.repeat((y - y0)[:, None], len(u), 1)], -1)
        R.grid("crown", W("leaf"), P, T * [12.6, 21.6], name, L, 2.4, True)
        if LEVEL == 2:
            return
        back = P - np.stack([np.sin(a), 0 * a, -np.cos(a)], -1) * (thick + (q - r[:, None]) * .9)[..., None]
        R.grid("crown", W("leaf"), back, T * [12.6, 21.6], name + "-back", L, 1.6)
        for j in (0, -1):
            R.grid("crown", W("gold"), np.stack([P[:, j], back[:, j]], 1), np.stack(np.broadcast_arrays(np.array([[0, thick]]), y[:, None]), -1), f"{name}-edge{j}", None, 1.6, j < 0)
    for az in RIBS:
        blade(az, y1, 1.15, 3.0, 20.6, .28, f"leaf-out-{az}")
        LAMPS.append(dict(kind="crown", at=at(az, float(BUD(72.0)) + 4.2, 69.9).tolist(), power=1.1, size=.3))
    for az in BAYS:
        blade(az, 91.2, -.30, .5, 21.0, .25, f"leaf-in-{az}")
        for yy, k in ((71.0, .8), (75.5, 1), (80.5, .8), (85.0, .5)):
            LAMPS.append(dict(kind="crown", at=at(az, float(BUD(yy)) + 1.0, yy).tolist(), power=k, size=.22))
    y = span(86.2, DOME[-1][0], q3(40, 24, 10))
    r = BUD(y) * .62 + .02 + .42 * np.exp(-((y - 88.6) / .28) ** 2) + .34 * np.exp(-((y - 89.7) / .22) ** 2) + .55 * np.exp(-((y - 90.8) / .42) ** 2) + .16 * np.exp(-((y - 91.9) / .16) ** 2)
    turn("crown", W("gold"), np.stack([r, y], 1), span(0, 360, q3(24, 14, 8) + 1), "finial", 4, ang=60)
    yy = span(69.0, 88, q3(12, 8, 5))
    v = np.maximum(np.where(yy < PROFILE[-1, 0], OUT(np.minimum(yy, PROFILE[-1, 0])), BUD(np.maximum(yy, PROFILE[-1, 0]))) - 1.5, .2)
    turn("crown", W("gold"), np.stack([v, yy], 1), span(0, 360, q3(32, 24, 12) + 1), "crown-heart", 1.6, ang=60)
    a = span(-pi * .6, pi * .6, q3(9, 6, 4))
    turn("crown", W("gold"), np.stack([float(OUT(69.3)) + .95 + .62 * np.cos(a), 69.25 + .46 * np.sin(a)], 1), span(0, 360, q3(96, 48, 24) + 1), "crown-roll", 2.4, ang=60)
    turn("crown", W("gold"), [(16.9, 69.62), (12.0, 69.8)], span(0, 360, q3(32, 24, 12) + 1), "crown-floor", 1.6)


def lip():
    e = EDGE
    pts = np.array([(float(OUT(13.2)) - SHELL - .15, 13.95), (e - 5.55, 13.05), (e - 5.1, 12.78), (e - 4.4, 12.78), (e - 3.8, 13.0), (e - 2.5, 13.4), (e - 1.6, 13.85), (e - .9, 14.4), (e - .45, 14.95), (e - .02, 15.08), (e + .06, 15.24), (e, LIP), (e - .3, LIP)])
    s, C = length(pts)
    flat = [(e - .3, LIP)] + q3([(e - 1.8, LIP), (e - 3.4, LIP)], [], []) + [(float(OUT(LIP)) - .25, LIP)]
    s0, s1 = np.interp([e - 3.55, e - .5], pts[1:9, 0], s[1:9])
    for k in range(8):
        lo, hi = 45 * k - 22.5, 45 * k + 22.5
        c, az = f"lip-{k}", span(lo, hi, q3(24, 16, 8) + 1)
        turn(c, W("bell"), pts if LEVEL < 2 else pts[[0, 2, 3, 5, 7, 9, 11, 12]], az, f"lip-{k}", 5, ang=50)
        turn(c, W("deck"), flat, az, f"lipfloor-{k}", 16)
        z = (np.arange(16) + .5) * 2.8125 + lo
        w = 2 * pi * (e - 2) / 128
        G, T = leaf(w * .98, (s1 - s0) * 1.06, .42, *q3((3, 6), (2, 4), (1, 1)), .16, .12)
        R.grid(c, W("petal-bell"), G, T * [3.15 / (w * .98), 5.4 / ((s1 - s0) * 1.06)], f"lip-front-{k}", T, 4, M=seat(z, s0, .06, curve=(s, C)))
        if LEVEL < 2:
            z = np.arange(24) * 1.875 + lo + .5
            p = at(z, float(pts[2:4, 0].mean()), 12.78 - .98)
            M = orient(p, at(z, 1.0))
            n = q3(10, 6, 0)
            prof = q3([(.02, .74), (.26, .60), (.37, .10), (.42, -.016), (.62, 0), (.64, .04), (.54, .11), (.43, .26), (.38, .48), (.32, .64), (.17, .75), (.06, .80), (.05, .98)], [(.44, 0), (.63, .02), (.40, .32), (.30, .66), (0, .84)], [])
            turn(c, W("gilt"), prof, span(0, 360, n + 1), f"lipbell-{k}", 4, M=M, ang=60)
            G, T = ball(.13, *q3((8, 5), (4, 3), (0, 0)), (0, -.06, 0))
            if LEVEL == 1:
                G, T = G[:2], T[:2]
            R.grid(c, W("gilt"), G, T, f"clapper-{k}", None, 4, True, None, 80, M)
            G = np.array([[(-.02, 0, 0), (.02, 0, 0)], [(-.24, -.30, .03), (.24, -.30, .03)], [(-.20, -.52, .02), (.20, -.52, .02)], [(-.012, -.85, 0), (.012, -.85, 0)]], float)
            for f in (False, True):
                R.grid(c, W("gilt"), G + [0, 0, -.012 if f else .012], G[..., :2], f"lipleaf-{k}-{f}", None, 4, not f, None, 38, orient(at(z + .9375, float(pts[2:4, 0].mean()), 12.80), at(z, 1.0)))
        rail(f"liprail-{k}", at(span(lo, hi, 25), e - .22, LIP), 2.36, lamps=9, name=f"liprail-{k}", ends=False)
        if LEVEL < 2:
            walk_bays(c, k, lo)


def walk_bays(c, k, lo):
    y, r, gap = 18.85, .19, 1.05
    n = 8 * round(2 * pi * float(OUT(y)) / (r * 2 * gap) / 8)
    if LEVEL == 0:
        z = np.arange(n) * 360 / n
        z = z[((z + 22.5) % 360 // 45 == k)]
        t, a = span(0, pi / 2, 4), span(0, 2 * pi, 13)
        k_ = r * 1.07
        P = np.stack([np.stack([k_ * np.cos(v) * np.sin(a), k_ * np.cos(v) * np.cos(a), np.full(13, k_ * math.sin(v))], -1) for v in t])
        T = np.stack(np.broadcast_arrays((-a * r)[None], (t * r)[:, None]), -1)
        R.grid(c, W("bell"), P, T, f"walkbead-{k}", None, 6, True, None, 80, M=seat(z, S(y), r * .35))
    for j in range(4):
        z = lo + 5.625 + j * 11.25
        if AWAY(z, [h for h, _ in HOLES]) < 4.5 or AWAY(z, [138.4, 221.6]) < 4:
            continue
        foot = 58.0
        M = orient(at(z, foot, LIP)[None], at(z, 1.0)[None])
        w = HOODW
        ribs = np.array(RIBBED)
        t = np.unique(np.concatenate([[-1, 1], ribs, ribs - .055, ribs + .055])) if LEVEL == 0 else span(-1, 1, q3(0, 7, 3))
        rise = 1 - np.abs(t) ** 1.7
        eave = np.stack([w * t, 2.10 + .34 * rise, 1.15 - .14 * t ** 2], 1)
        y_ = 2.62 + .30 * rise
        back = np.stack([w * .84 * t, y_, OUT(LIP + y_) - foot - .10], 1)
        mid = (eave + back) / 2 + [0, .08, .03]
        P = np.stack([eave, mid, back])
        if LEVEL == 0:
            v = np.array([0, .28, .62, 1.0])[:, None, None]
            P = eave + (back - eave) * v + (mid - (eave + back) / 2) * 4 * v * (1 - v)
            beaten = np.min(np.abs(t[:, None] - ribs), 1) < 1e-6
            P = P + np.array([0, .026, 0]) * (beaten[None, :, None] * np.array([.35, 1, 1, .6])[:, None, None])
        deep = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1))]
        tt = np.stack([np.stack([w * t + 1.25, 0 * t + HOOD[0] + q * min(1, (HOOD[1] - HOOD[0]) / deep[-1])], -1) for q in deep])
        for f in (False, True):
            R.grid(c, W("beam"), P - [0, .025 if f else 0, 0], tt, f"hood-{k}-{j}-{f}", None, 8, f, None, 60, M)
        if LEVEL == 2:
            lip_ = np.stack([eave - [0, .12, 0], eave + [0, .02, .015]])
            T = np.stack(np.broadcast_arrays((w * t)[None], np.array([[0], [.14]])), -1)
            R.grid(c, W("gilt"), lip_, T, f"hoodlip-{k}-{j}", None, 8, False, None, 60, M)
            R.grid(c, W("gilt"), lip_ - [0, 0, .012], T, f"hoodlip-{k}-{j}-in", None, 8, True, None, 60, M)
            continue
        edge = np.concatenate([P[:0:-1, 0], P[0], P[1:, -1]]) - [0, .0125, 0]
        pipe(c, W("gilt"), edge, q3(.034, .036, 0), q3(6, 3, 0), f"hoodrim-{k}-{j}", 8, M=M)
        for g in (-1, 1):
            h = 1.15
            r_ = lambda v: float(OUT(LIP + v)) - foot
            up_ = unit(np.array([0, .10, r_(h + .05) - r_(h - .05)]))
            out = np.array([0, -up_[2], up_[1]])
            wall_ = np.array([g * 1.0, h, r_(h) - .5 / 58.8])
            tip = np.array([g * w, 2.0875, 1.01])
            q = np.stack([wall_ - out * .03, wall_ + out * .30, tip + [0, -.40, .08], tip])
            v = span(0, 1, q3(8, 3, 0))[:, None]
            arm = (1 - v) ** 3 * q[0] + 3 * v * (1 - v) ** 2 * q[1] + 3 * v * v * (1 - v) * q[2] + v ** 3 * q[3]
            pipe(c, W("bronze"), arm, [.056, .040, .036, .046, .036, .033, .031, .034] if LEVEL == 0 else .042, q3(7, 4, 0), f"hoodarm-{k}-{j}-{g}", 8, M=M)
            if LEVEL == 0:
                G, T = ball(.055, 7, 5, tip)
                R.grid(c, W("gilt"), G, T, f"hoodknob-{k}-{j}-{g}", None, 8, True, None, 80, M)
                side = np.array([1.0, 0, 0])
                axes = np.stack([side, up_, np.cross(side, up_)])
                box(c, W("bronze"), wall_ + out * .008, (.070, .125, .020), axes, f"hoodfoot-{k}-{j}-{g}", 8, M)
                for a_ in (-1, 1):
                    for b_ in (-1, 1):
                        G, T = ball(.016, 6, 4, wall_ + out * .026 + side * .044 * a_ + up_ * .092 * b_)
                        R.grid(c, W("bronze"), G, T, f"hoodrivet-{k}-{j}-{g}{a_}{b_}", None, 8, True, None, 80, M)


def rail(cell, path, every, lamps=0, name="", high=1.05, rods=(.16, .46, .76), ends=True):
    P = np.asarray(path, float)
    m = q3(1, 1, 2)
    Q = P[::m] if (len(P) - 1) % m == 0 else P
    if LEVEL == 0:
        s = length(Q)[0]
        s = np.unique(np.concatenate([span(a, b, max(1, math.ceil((b - a) / 2.2)) + 1) for a, b in zip(s[:-1], s[1:])]).round(6))
        Q = np.stack([np.interp(s, length(Q)[0], Q[:, i]) for i in range(3)], 1)
    L = length(P)[0]
    n = max(1, round(L[-1] / every))

    def bay(move):
        t = R.rows[cell][W("rail")][-1][2]
        t[..., 0] += move
        t[..., 1] *= 1.9 * n / L[-1]
    pipe(cell, W("rail"), Q + [0, high, 0], .048, q3(8, 5, 3), f"{name}-top", 14)
    bay(0)
    if LEVEL < 2:
        for i, h in enumerate(rods):
            pipe(cell, W("rail"), Q + [0, h, 0], .016, q3(4, 3, 3), f"{name}-rod{i}", 10)
            bay(.31)
    s = span(0, L[-1], n + 1)[: None if ends else -1]
    p = np.stack([np.interp(s, L, P[:, i]) for i in range(3)], 1)
    ahead = np.stack([np.interp(np.minimum(s + .2, L[-1]), L, P[:, i]) - np.interp(np.maximum(s - .2, 0), L, P[:, i]) for i in range(3)], 1) * [1, 0, 1]
    M = orient(p, ahead)
    if LEVEL < 2:
        prof = q3([(.075, -.06), (.075, .05), (.045, .10), (.030, .16), (.032, .30), (.048, .42), (.036, .54), (.026, .70), (.034, .88), (.060, .96), (.060, 1.02), (.03, 1.06)], [(.075, -.06), (.066, .08), (.030, .18), (.050, 1.0)], [])
        turn(cell, W("rail"), prof, span(0, 360, q3(10, 6, 0) + 1), f"{name}-post", 10, M=M, ang=60)
    if lamps:
        G = M[::lamps].copy()
        G[:, 1, 3] += high + .17
        LAMPS.extend(dict(kind="globe", at=g[:, 3].tolist(), size=.092) for g in G if LEVEL == 1)
        if LEVEL < 2:
            turn(cell, W("rail"), [(.02, -.13), (.09, -.055), (.10, -.03), (.03, -.02)], span(0, 360, q3(10, 6, 3) + 1), f"{name}-cup", 8, M=G)
        b, T = ball(.092, *q3((12, 8), (8, 5), (4, 3)))
        R.grid(cell, W("globe"), b, T, f"{name}-globe", None, 4, True, None, 80, G)


