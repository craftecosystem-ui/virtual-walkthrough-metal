import json
import math
import sys

import numpy as np
from scipy.interpolate import RegularGridInterpolator

from base import BASE, BAYS, BIG, BUDDHA, C, END, F, H, K, N, O, QUIET, RUB, SPOTS, TALL, UP, VERD, WET, WIDE, bearing, crest, edge, face, ground, q
from form import BELLS, WORKS
from parts import TAU, ball, bead, curve, faces, rail, soft, top, tube, turned, unit, works
from skins import paint
from solid import Parts, normals
from unroll import unroll

NEAR_WHITE, WARM = (1, .97, .92), (1, .88, .72)
dice = np.random.default_rng(7)


def walls():
    for k in range(4):
        a = math.pi / 2 * (k - 1)
        H.wall("wall", "wall", a, a + math.pi / 2, F.lip, F.y1, 18, 18, chart=f"wall{k}", u0=float(F.along(a) * F.ref))
    for k in range(2):
        H.cap("cap", "wall", -math.pi / 2 + k * math.pi, math.pi / 2 + k * math.pi, F.y1, 36, 18, chart="cap")
    # the joints of the pieces of the mould: one down each point of the bell, two round it
    for a in (math.pi / 2, 3 * math.pi / 2):
        y = F.y_of_s(np.linspace(0, float(F.S[-1]) - .8, 60))
        tube(q, "joints", "seam", np.array([H.at(a, float(F.factor(a)) * float(F.r(h)) - .015, h) for h in y]), .055, 8)
    for y in (6.9, 11.2):
        for side in O.sides:
            tube(q, "joints", "seam", np.stack([O.rim(float(F.r(y)) - .01, x, y) for x in side]), .026, 6)


def vent():
    """Where the metal came in and the air went out, at the very top; nothing hangs over the room."""
    y = F.lip + F.high
    turned(q, "vent", "seam", curve([(0, y - .13), (.16, y - .135), (.30, y - .11), (.34, y - .06), (.36, y + .02)], 4), C, 40)


def inward(P):
    n = normals(P)
    c = np.array(C) - P
    c[..., 1] = 0
    return n * np.where(np.einsum("...i,...i->...", n, c) < 0, -1.0, 1.0)[..., None]


ACROSS = np.r_[0, .025, .06, .10, np.linspace(.145, .855, 21), .90, .94, .975, 1]
DOWN = np.r_[np.linspace(0, .9, 37), .93, .96, .985, 1]


LAID = {}


def cloth():
    """Seventeen folds, no one like the next. Each is laid from hollow to hollow, so that the hollows stay sharp."""
    p, t = ACROSS, DOWN
    for i in range(N):
        m = K[i + 1] - K[i]
        P = face(i, p[None], t[:, None])
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, 8], axis=0), axis=1))]
        l = np.concatenate([np.zeros((len(t), 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), axis=1)], 1)
        d = np.concatenate([np.zeros((1, len(p))), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), axis=0)])
        x = l - np.array([np.interp(r, p, w) for r, w in zip(crest(i, t), l)])[:, None]   # metres from the ridge
        T = np.stack([x + 1.6 + (0 if i in RUB else .83 * i), d[-1:] - d + 1.37 * i], -1)
        T = unroll(P, T)
        if i in RUB:                                      # and stays there
            T[..., 0] += 1.6 - np.array([np.interp(r, p, w) for r, w in zip(crest(i, t), T[..., 0])])[:, None]
        if i in VERD:                                     # the green of the skin lies in the hollow and goes on over it into the next fold
            col, h = (0, i) if i in WET else (-1, i + 1)
            T[..., 0] -= T[:, col, 0][:, None]
            T[..., 1] += (d[-1, col] - d[:, col] + 1.37 * h - T[:, col, 1])[:, None]
        LAID[i] = T
        q.add("cloth", "clothn" if i == N - 1 else "clothr" if i in RUB else "clothv" if i in VERD else f"cloth{i * 3 % 5 % 2}", P, inward(P), T, faces(*P.shape[:2]), L=np.stack([p[None] * m * 9.5 + 0 * s[:, None], (s[-1] - s)[:, None] + 0 * p[None]], -1))
        u, v = np.linspace(0, 1, 5), np.linspace(0, 1, 9)    # its back, for those who look in from the neighbours
        B = face(i, u[None], v[:, None])
        q.add("back", "wall", B, -inward(B), np.stack([B[..., 0] + B[..., 2], B[..., 1]], -1), faces(*B.shape[:2]), only="far")


def hollows():
    """Green stands only in the deep of a hollow, and not in every one along its whole length."""
    v = DOWN[1:-1]
    for i in sorted(WET):
        c = face(i, np.zeros(len(v)), v)
        w = .016 + .016 * np.clip(np.sin(v * (5 + i % 3) + i * 2.1), 0, 1)
        n = inward(np.stack([c, c + 1e-3 * np.cross(unit(np.gradient(c, axis=0)), unit((np.array(C) - c) * [1, 0, 1]))]))[0]
        tube(q, "hollows", "verd", c - n * w[:, None] * .72, w, 6)


def thick():
    """The edge of the sheet, three to five centimetres, rolled and in places broken."""
    p = ACROSS[:-1]
    for name, t, r, skin in (("edge", 0, .034, "lip"), ("hem", 1, .020, "hem")):
        c = np.concatenate([face(i, p, np.full(len(p), float(t))) for i in range(N)] + [face(N - 1, np.array([1.0]), np.array([float(t)]))])
        w = r * (1 + .28 * np.interp(np.arange(len(c)), np.arange(0, len(c) + 9, 9), dice.uniform(-1, 1, len(np.arange(0, len(c) + 9, 9)))))
        tube(q, name, skin, c, w, 8, up=UP)
    v = np.linspace(0, 1, 40)
    for i, e in ((0, 0.0), (N - 1, 1.0)):
        tube(q, "edge", "lip", face(i, np.full(40, e), v), .034 + .005 * np.sin(v * 31), 8)


def on(i, p, t, lift, keep={}):
    """A place on fold i as it is built, flat between its points, and lifted off it."""
    if i not in keep:
        keep[i] = RegularGridInterpolator((DOWN, ACROSS), face(i, ACROSS[None], DOWN[:, None]))
    p, t = np.broadcast_arrays(np.asarray(p, float), np.asarray(t, float))
    at = lambda dt, dp: keep[i](np.stack([np.clip(t + dt, 0, 1), np.clip(p + dp, 0, 1)], -1))
    P, n = at(0, 0), unit(np.cross(at(0, .02) - at(0, -.02), at(.01, 0) - at(-.01, 0)))
    c = np.array(C) - P
    c[..., 1] = 0
    n = n * np.where(np.einsum("...i,...i->...", n, c) < 0, -1.0, 1.0)[..., None]
    return P + n * np.asarray(lift)[..., None], n


def flash(i, p, t, high):
    """What is left of the thin fin where two pieces of the mould met: chased away by hand, so that only low pieces of it stand."""
    k, m = 0, len(p)
    while k < m - 3:
        n_ = int(dice.integers(4, 9))
        j = slice(k, min(k + n_, m))
        k += n_ + int(dice.integers(3, 10))
        if j.stop - j.start < 4:
            break
        A, n = on(i, p[j], t[j], np.zeros(j.stop - j.start))
        e = high * np.sin(np.linspace(.12, math.pi - .12, len(A))) ** .6 * dice.uniform(.6, 1.1)
        way = unit(np.cross(n, unit(np.gradient(A, axis=0))))
        G = np.stack([A + way * (w * .017) + n * (l * e[:, None] - (.004 if abs(w) > 1 else 0)) for w, l in ((-1.2, 0), (-.5, .6), (-.12, 1), (.12, 1), (.5, .6), (1.2, 0))])
        G[:, [0, -1]] -= n[[0, -1]] * .005
        N_ = normals(G)
        N_ = N_ * np.where(np.einsum("ijk,jk->ij", N_, n) < 0, -1.0, 1.0)[..., None]
        q.add("seams", f"cloth{i * 3 % 5 % 2}", G, N_, unroll(G, np.stack([np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))][None] + 0 * G[..., 0], np.linspace(0, .05, 6)[:, None] + 0 * G[..., 0]], -1)), faces(*G.shape[:2]))


def joined():
    """The sheet was cast in pieces: joints with their flash left standing, and square patches where the metal did not run."""
    p = np.linspace(.02, .98, 65)
    for i in range(N):
        cuts = np.cumsum(np.r_[dice.uniform(.10, .24), dice.uniform(.21, .34, 4)])
        if i == N - 1:                                    # nothing on the field behind the Nataraja
            continue
        ways = [v + .012 * np.sin(p * 9 + i) + .016 * (p - .5) for v in cuts[cuts < .93]]
        if i in VERD:                                     # the green has long grown over them
            ways = []
        for t in ways:
            flash(i, p, t, .0014)
        if i % 3 == 1 and i not in VERD:
            v = np.linspace(cuts[0] + .01, cuts[2] - .01, 40)
            flash(i, np.full(40, .27 if i % 2 else .73), v, .0014)
        for _ in range(1 if i % 3 == 0 and i not in VERD else 0):    # few, small, level with the skin and of its own metal: only the edge tells
            wide, high = dice.uniform(.028, .048, 2)
            p0, t0 = dice.uniform(.16, .84), dice.uniform(.18, .86)
            L = np.linalg.norm(face(i, 0.0, t0) - face(i, 1.0, t0))
            S = np.linalg.norm(face(i, p0, t0 - .02) - face(i, p0, t0 + .02)) / .04
            g = np.array([-1.10, -1, -.94, 0, .94, 1, 1.10])
            X, Y = np.meshgrid(p0 + g * wide / L, t0 + g * high / S)
            G = np.maximum(np.abs(g)[None], np.abs(g)[:, None])
            P, n = on(i, X, Y, np.interp(G, [0, .94, 1, 1.10], [.0030, .0028, -.0004, -.010]))
            q.add("patches", "clothn" if i == N - 1 else "clothr" if i in RUB else f"cloth{i * 3 % 5 % 2}", P, unit(normals(P) * np.sign(np.einsum("...i,...i->...", normals(P), n))[..., None]), unroll(P, np.stack([g[None] * wide + 0 * g[:, None] + i, g[:, None] * high + 0 * g[None] + i], -1)), faces(7, 7))


def runners():
    """A few of the ways by which metal ran in and air came out, cut off or left standing on the upper edge."""
    for i, p, long, r in ((1, .4, .55, .036), (4, .6, .28, .030), (5, .3, .95, .024), (8, .5, .24, .034), (12, .55, .42, .040), (13, .5, 1.35, .024), (15, .45, .36, .036)):
        a = face(i, p, 0.0)
        out = unit((a - np.array(C)) * [1, 0, 1])
        c = np.array([a - UP * .03, a + UP * long * .5 + out * .02, a + UP * long + out * .05 * long])
        tube(q, "runners", "seam", c, np.array([r * 1.35, r, r * .94]), 12)
        turned(q, "runners", "edge", [(0, .004), (r * .80, .003), (r * .95, -.004)], c[-1], 12)


def riser(s, side, out, y0, y1, half, deep, seed, name="bays"):
    """A riser cut from a casting: rough sides as the mould left them, a little wider below, and a clean sawn top."""
    f = np.linspace(-math.pi, math.pi, 73)
    c, d = np.sin(f), -np.cos(f)
    k = (np.abs(c) ** 4.5 + np.abs(d) ** 4.5) ** (-1 / 4.5)
    rnd = np.random.default_rng(seed)
    turn_ = rnd.uniform(0, 6.28, 6)
    tall = y1 - y0
    v = np.r_[0, .012 / tall, np.linspace(.07, min(.93, 1 - .045 / tall), 8), 1 - .022 / tall, 1 - .010 / tall, 1 - .003 / tall, 1]
    inset = np.r_[-.004, .0, np.zeros(8), 0, .0015, .0075, .012]
    P = []
    for j, (h, i_) in enumerate(zip(v, inset)):
        rough = .006 * np.sin(2 * f + turn_[0] + 3 * h) + .004 * np.sin(5 * f + turn_[1] - 5 * h) + .005 * math.sin(9 * h + turn_[2])
        g = k * (1 + .10 * (1 - h) ** 1.4) + (rough * (1 if j < 9 else .5 if j == 9 else 0) - i_) / half
        P.append(s + (c * g * half)[:, None] * side + (d * g * deep)[:, None] * out + UP * (y0 + tall * h))
    P = np.array(P)
    n = normals(P)
    n[:, 0] = n[:, -1] = unit(n[:, 0] + n[:, -1])
    w = P - (s + UP * (y0 + tall * .5))
    n = n * np.where(np.einsum("ijk,ijk->ij", n, w) < 0, -1.0, 1.0)[..., None]
    l = np.concatenate([np.zeros((len(P), 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), axis=1)], 1)
    q.add(name, "riser", P, n, np.stack([l.mean(0)[None] + 0 * l, (P[..., 1] - y0) + seed * .37], -1), faces(*P.shape[:2]))
    e = np.array([0, .5, 1.0])[:, None, None] * (P[-1] - s - UP * y1)[None]
    D = s + UP * y1 + e
    q.add(name, "sawn", D, np.broadcast_to(UP, D.shape), np.stack([e @ side + seed * .31, e @ out + seed * .17], -1), faces(*D.shape[:2]))


def bay(n):
    """Each small work stands on a riser of the great casting, sawn off clean; quieter than the cloth behind it."""
    a, h = math.radians(BAYS[n][0]), BAYS[n][1]
    R, s = WIDE.get(n, .33), SPOTS[n]
    out = unit(H.at(a, 1.0) - H.at(a, 0.0))
    side = np.cross(UP, out)
    riser(s, side, out, 0, h, R, min(R, .34), 300 + n)
    return s, h, side, out


def hood(p, d, glow=True):
    """The hood of a lamp, turned to what it lights; its mouth glows."""
    a = unit(np.cross(d, UP if abs(d[1]) < .95 else np.array([1.0, 0, 0])))
    b, f = np.cross(d, a), np.linspace(0, TAU, 17)
    R = np.array([(.006, -.075), (.022, -.066), (.034, -.030), (.040, .030), (.041, .036), (.037, .036), (.034, .026)])
    P = np.stack([p + d * z + r * (np.cos(f)[:, None] * a + np.sin(f)[:, None] * b) for r, z in R])
    n = normals(P)
    way = P - (p + d * 0)
    way -= np.einsum("ijk,k->ij", way, d)[..., None] * d
    n = n * np.where(np.einsum("ijk,ijk->ij", n, way) < 0, -1.0, 1.0)[..., None]
    n[-1] *= -1
    q.add("lamps", "iron", P, n, np.stack([f[None] * .04 + 0 * R[:, :1], R[:, 1:] + 0 * f[None]], -1), faces(*P.shape[:2]))
    M = np.stack([p + d * .024 + k * .0345 * (np.cos(f)[:, None] * a + np.sin(f)[:, None] * b) for k in (0, 1)])
    q.add("lamps", "lampglow", M, np.broadcast_to(d, M.shape), np.stack([(M - p) @ a, (M - p) @ b], -1), faces(2, 17))


def lamp(p, aim, power, wide, colour=NEAR_WHITE, body=True, name="work", size=.035):
    """A small dark cast lamp on a thin wire from the vault, never over the Buddha."""
    p, aim = np.asarray(p, float), np.asarray(aim, float)
    d = unit(aim - p)
    if body:
        r = math.hypot(p[0] - C[0], p[2] - C[2])
        y = float(np.interp(-r, -F.Rr, F.Y)) if r < F.r1 else 10.5
        y = min(y, F.lip + F.high - .4)
        tube(q, "wires", "iron", np.array([p + UP * .03, [p[0], y, p[2]]]), .004, 5)
        hood(p, d)
    s = float(np.linalg.norm(aim - p))
    H.light(name, "SPOT", p + d * .06, power * s * s * 45, colour, size=size, to=aim, wide=wide, blend=.85)


def bays():
    placed, larges, tops = {}, [], {}
    for n in BAYS:
        s, h, side, out = bay(n)
        w = WORKS["bronze"][n]
        tops[n] = h
        size = np.array([w["width"], w["height"], w["depth"]])
        at = s - out * (.13 if n in BIG else .02)
        away = math.degrees(math.atan2(-out[0], -out[2]))   # it looks to the middle of the bell
        placed[n] = dict(x=float(at[0]), y=h, z=float(at[2]), turn=away)
        hold(n, at, h, size, side, out)
        aim = at + UP * (h + size[1] * .55)
        wide = 2 * math.degrees(math.atan(.62 * math.hypot(size[0], size[1]) / 3.6)) + 1.6
        e = -1 if (BAYS[n][0] > 0 or n in (5, 12)) and n != 11 else 1    # away from the axis of the Buddha
        k = {10: 1.0, 2: .52, 3: .40, 4: .63, 5: .75, 6: .48, 11: .34, 12: .15, 13: .30}.get(n, .64)                 # measured by look.py: each work 1.2 to 1.6 times as light as its own file
        if n == 10:                                       # his own light, from low on the left: his shadow stands large on the calm field
            p = at - out * 1.42 + side * .85 + UP * (h + .11)
            to = at + UP * (h + .11) - (p - at - UP * (h + .11)) * 1.0 + UP * 1.70   # its lower edge ends at his feet: the block throws no shadow
            turned(q, "holders", "iron", soft([(.10, -h - .11), (.10, -h - .09), (.035, -h - .05), (.018, -h + .1), (.014, -.06), (.014, -.02)], .004), p, 20)
            hood(p, unit(to - p))
            H.light("dance", "SPOT", p + unit(to - p) * .06, 82, (1, .90, .76), size=.045, to=to, wide=74, blend=1.0)
            lamp(at - out * 2.2 - side * 1.5 + UP * (h + 2.4), aim, k, wide)
            continue
        lamp(at - out * 2.35 + side * e * 1.35 + UP * (h + (1.75 if n in (11, 12, 13) else 2.7)), aim, k, wide)     # lower for the three small figures: their shadow reaches the cloth
        if n in BIG:                                      # the other lamp also reaches the enlargement behind
            lamp(at - out * 1.35 - side * e * 1.75 + UP * (h + 2.1), s + out * .06 + UP * (h + size[1] * 1.5), k * .34, 15, (.80, .90, 1.0), body=False)
        else:
            lamp(at - out * 1.35 - side * e * 1.75 + UP * (h + 2.1), aim, k * .30, wide, (.80, .90, 1.0), body=False)
        if n in BIG:
            big = BIG[n]
            b = s + out * .20 + side * .02
            y = h + size[1] * 1.12
            riser(b, side, out, h - .02, y, max(size[0] * big * .42, .10), .10, 500 + n)
            larges.append(dict(spot=n, x=float(b[0]), y=y, z=float(b[2]), turn=away, scale=big, large=True))
            if n == 6:
                cradle(b, y, size * big, side, out)
    return placed, larges, tops


def cradle(at, y, size, side, out):
    """Two hooks under a round mirror and a rest behind it; it leans back a little."""
    for e in (-1, 1):
        x = e * size[0] * .27
        f = at + side * x + UP * y
        tube(q, "holders", "iron", np.array([f - out * (size[2] + .010) + UP * .030, f - out * (size[2] + .006) + UP * .008, f + out * .010 + UP * .006, f + out * .016 + UP * size[1] * .62]), .0028, 6)


def hold(n, at, h, size, side, out):
    if n == 6:
        cradle(at, h, size, side, out)
    if n == 2:                                            # each head sits on the end of a pole, as it did; the poles lie on the riser
        for e in (-1, 1):
            c = at + side * e * .1365 + UP * (h + .035)
            tube(q, "holders", "iron", np.array([c + out * .060, c + out * .15, c + out * .215]), .0265, 14)
    if n == 9:                                            # its hollow back is closed by a dark plate on a pin; from the front neither shows
        px = np.array([(400, 215), (515, 245), (525, 335), (512, 410), (448, 560), (432, 640), (400, 670), (320, 640), (250, 640), (165, 670), (145, 695), (108, 700), (112, 640), (195, 440), (280, 295), (400, 215)])
        c = at - side * (320 / 4000 - .12) + UP * (h + .205 - 460 / 4000)     # the outline of the opening as measured on the scan, a few millimetres larger
        rim = -side * (px[:, :1] - 320) / 4000 + UP * (460 - px[:, 1:]) / 4000
        out_ = unit(np.cross(np.gradient(rim, axis=0), -out))
        out_ = out_ * np.sign(np.sum(out_ * rim))
        for k0, d0, k1, d1, m in ((0, .0395, 1, .0395, -out), (1, .0395, 1, .0425, None), (0, .0425, 1, .0425, out)):
            P = np.stack([c + rim * k0 + out * d0, c + rim * k1 + out * d1])
            n_ = np.broadcast_to(m if m is not None else out_, P.shape)
            run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(rim, axis=0), axis=1))]
            uv = np.stack([(P - c) @ side, (P - c) @ UP], -1) if m is not None else np.stack([np.broadcast_to(run, P.shape[:2]), (P - c) @ out], -1)
            q.add("holders", "iron", P, n_, uv, faces(2, len(px)))
        foot = at - side * (118 / 4000 - .12) + out * .046               # the pin stands behind the lower end of the neck
        tube(q, "holders", "iron", np.array([foot + UP * (h - .01), foot + UP * (h + .06)]), .004, 10)


def buddha():
    """The walking figure at its true size on a slim base; its eyes stand above the eyes of who comes."""
    s = SPOTS[1]
    turned(q, "base", "base", soft([(.335, 0), (.335, .030), (.300, .048), (.262, .085), (.246, .20), (.240, BASE - .17), (.252, BASE - .085), (.292, BASE - .045), (.300, BASE - .030), (.300, BASE - .006), (.294, BASE)], .008), s, 72, a0=H.az)       # the border of its light picture looks to the cloth, away from who comes
    top(q, "base", "base", .2945, BASE, s, n=72)
    c = np.array([[s[0] + QUIET * math.sin(a), s[2] - QUIET * math.cos(a)] for a in np.linspace(0, TAU, 145)])
    H.strip("ring", "band", c, .34, .0, lift=.006)
    for w in (-.125, .125):                              # two fine grooves left dark
        H.strip("inlay", "ring", s[[0, 2]] + (c - s[[0, 2]]) * (1 + w / QUIET), .012, .0, lift=.0085)
    head = s + UP * (BASE + 1.10)
    mid = s + UP * (BASE + .74)
    ins = unit(H.at(math.pi, 1.0) - H.at(0, 0.0))
    side = np.cross(UP, ins)
    lamp(s + ins * 3.0 + side * 1.5 + UP * 5.1, mid, .18, 19, (1, .86, .68), size=.09)
    lamp(s + ins * 2.2 - side * 2.9 + UP * 4.2, mid, .077, 19, (1, .80, .58), size=.05, body=False)
    lamp(s - ins * 1.9 + side * 1.3 + UP * 5.9, head, .23, 9, (.92, .96, 1.0), size=.03, body=False)    # steep: it ends at the foot of the base, not before it
    # one soft pool on the cloth, behind head and shoulders seen from both doors
    for g, k in ((-26, 240), (0, 270), (26, 240)):       # low, like a glow round him, from each door and from the front
        a = math.radians(g)
        H.light("pool", "SPOT", H.at(a * .8, 4.3, 3.6), k, (1, .84, .62), size=.30, to=H.at(a, float(ground(a, 1.0)), 1.05), wide=66, blend=1.0)
    for n, turn_, k in ((2, -13, 580), (3, -13, 640), (11, 13, 460), (12, 20, 180)):    # and one behind the finials, the bells, the ewer and the kneeling man: narrow, it passes above them
        a = math.radians(BAYS[n][0])
        H.light("pool", "SPOT", H.at(a + math.radians(turn_), 5.0, 2.5), k, (1, .84, .62), size=.25, to=H.at(a, float(ground(a, 1.0)), BAYS[n][1] + .68), wide=32, blend=1.0)


def rake():
    """Light along the cloth, from the pool outwards to both ends: one flank of every fold is lit, the other falls away."""
    for e, high in ((1, 1.0), (-1, .82)):
        for g, y, k in ((16, 5.0, 170), (40, 5.8, 400), (64, 6.8, 540), (86, 7.8, 560)):
            a, b, low = math.radians(e * g), math.radians(e * (g + 27)), 1.9 + .012 * g
            H.light("rake", "SPOT", H.at(a, float(ground(a, y * high)) - 1.7, y * high), k, WARM, size=.25, to=H.at(b, float(ground(b, low)) - .1, low), wide=84, blend=1.0)


def sheen():
    """Broad and faint: something for the metal to mirror, so that every fold is seen as a form."""
    for g, k in ((180, 280), (-125, 260)):
        a = math.radians(g)
        H.light("sheen", "AREA", H.at(a, 5.2, 9.0), k, (1, .88, .72), size=(6.0, 2.2), to=H.at(a + math.pi, 3.5, 1.5), spread=150)
    # daylight, grey and cool, through the open band beside one door
    for g, k in ((138, 380), (112, 150)):
        a = math.radians(g)
        H.light("day", "AREA", H.at(a, float(F.factor(a)) * 9.2, 1.75), k, (.56, .74, 1.0), size=(3.6, 1.3), to=H.at(math.radians(-10), 5.5, 2.6), spread=120)
    H.light("vault", "AREA", H.at(0, 0, 5.6), 210, (1, .84, .66), size=(5.0, 5.0), to=H.at(0, .01, 12.0), spread=170)


def floors():
    H.floor("floor", rings=6)
    for b in F.entrances():
        a = math.radians(b) - H.az
        p, s = H.at(a, 9.2)[[0, 2]], SPOTS[1][[0, 2]]
        d = (s - p) / np.linalg.norm(s - p)
        k = np.linspace(0, 1, 9)[:, None]
        H.strip("inlay", "line", p + (s - d * (QUIET + .16) - p) * k, .060, 0.0, lift=.006)
    r = Parts()
    rail(r, F, O, F.floor_r - .16, "fence", "ring", "ring", 1.45, posts_n=10)
    for key, pieces in r.p.items():
        for x, m in zip(pieces, r.m[key]):
            c = x[0].mean(0)
            a = (math.atan2(c[0] - C[0], -(c[2] - C[2])) - H.az + math.pi) % TAU - math.pi
            if abs(a) < END - .10:
                m["only"] = "far"
            q.p.setdefault(key, []).append(x)
            q.m.setdefault(key, []).append(m)


if __name__ == "__main__":
    if "shapes" not in sys.argv:
        paint()
    walls()
    H.crown = vent
    floors()
    H.lip("wall", "hem")
    cloth()
    hollows()
    thick()
    joined()
    runners()
    buddha()
    placed, larges, tops = bays()
    rake()
    sheen()
    for v in H.lights:                                    # the pictures and the engine show the room at exposure 0
        v["power"] *= 1.52
    tops[1] = BASE
    look = lambda n: placed.get(n, dict(turn=math.degrees(math.atan2(*(H.at(math.pi, 1.0) - H.at(0, 0.0))[[0, 2]]))))
    shown = works(F, tops)
    for w in shown:
        w.update(look(w["spot"]))
    shown += [{**next(w for w in shown if w["spot"] == b["spot"]), **b} for b in larges]
    near = [("cloth", .0025), ("hollows", .003), ("edge", .0025), ("hem", .003), ("seams", .0012), ("patches", .0008), ("runners", .002), ("bays", .003), ("base", .0008), ("holders", .0006), ("ring", .001), ("wires", .002), ("lamps", .002), ("inlay", .001), ("rail", .010), ("wall", .012), ("cap", .012), ("joints", .008), ("vent", .004), ("lid", .002), ("lip", .004), ("floor", .002), ("outer", .02)]
    far = [("cloth", .05), ("hollows", .03), ("back", .06), ("edge", .03), ("hem", .04), ("bays", .03), ("base", .01), ("runners", .02), ("rail", .012), ("wall", .05), ("cap", .05), ("joints", .04), ("vent", .02), ("lid", .01), ("lip", .012), ("inlay", .01), ("ring", .01), ("outer", .03)]
    middle = [("cloth", .012), ("hollows", .012), ("edge", .010), ("hem", .012), ("seams", .010), ("patches", .003), ("runners", .006), ("bays", .010), ("base", .003), ("holders", .003), ("wires", .004), ("lamps", .006), ("inlay", .003), ("ring", .003), ("rail", .010), ("wall", .02), ("cap", .02), ("joints", .015), ("vent", .01), ("lid", .004), ("lip", .008), ("floor", .002), ("outer", .02)]
    # the blocks and the base are small and round: they get more than twice the points along each length, taken from the smooth wall, the vault and what nobody sees
    dense = [("bays", 150), ("cloth", 34), ("hollows", 24), ("base", 150), ("floor", 34), ("inlay", 24), ("ring", 40), ("edge", 30), ("hem", 24), ("patches", 30), ("seams", 24), ("holders", 60), ("runners", 24), ("wall", 10), ("cap", 7), ("joints", 12), ("rail-panel", 14), ("rail", 14), ("lip", 12), ("back", 1), ("outer", 3), ("wires", 4), ("lamps", 20)]
    ring_ = [[round(float(v), 3) for v in SPOTS[1][[0, 2]] + .36 * np.array([math.sin(k * TAU / 20), -math.cos(k * TAU / 20)])] for k in range(20)]
    seats = []
    for n in BAYS:                                        # the riser, and the slit behind it
        out = unit(SPOTS[n] - np.array(C))[[0, 2]]
        side = np.array([-out[1], out[0]])
        r = WIDE.get(n, .33) + (.12 if WIDE.get(n, .33) > .3 else .06)
        deep = .95 if r > .4 else r + .10
        round_ = [side * r * math.sin(k * math.pi / 8) - out * r * math.cos(k * math.pi / 8) for k in range(-4, 5)]
        seats.append(dict(what=f"the riser under bronze-{n}", floor=0, high=round(tops[n], 2), poly=[[round(float(v), 3) for v in SPOTS[n][[0, 2]] + p] for p in [*round_, side * r + out * deep, -side * r + out * deep]]))
    g = np.linspace(-END, END, 80)
    foot = np.concatenate([face(i, np.linspace(0, 1, 40), np.ones(40)) for i in range(N)])
    fr = np.hypot(foot[:, 0] - C[0], foot[:, 2] - C[2])
    fa = np.angle(np.exp(1j * (np.arctan2(foot[:, 0] - C[0], C[2] - foot[:, 2]) - H.az)))
    inner = [min(fr[np.abs(fa - x) < .03]) - .02 for x in np.clip(g, fa.min(), fa.max())]
    hang = np.concatenate([[H.at(x, r) for x, r in zip(g, inner)], [H.at(x, float(F.factor(x)) * F.floor_r - .02) for x in g[::-1]]])
    seats.append(dict(what="the foot of the great cloth", floor=0, high=9.0, poly=[[round(float(v), 3) for v in p[[0, 2]]] for p in hang]))
    H.finish(shown, dict(tops=tops, blocked=[dict(what="the base of the Buddha", floor=0, high=2.1, poly=ring_), *seats]), near, far, dense, skip=("wires", "lamps", "holders", "patches", "seams"), export=True, middle=middle)
    # five places for the panoramas: metal mirrors what lies round it
    places = (
        (H.at(0, .6, 2.6), "the middle", ("cloth0", "cloth1", "clothr", "clothv", "floor", "seam", "verd", "hem", "edge", "fence")),
        (H.at(math.radians(BAYS[10][0]), 6.0, 1.7), "before the Nataraja", ("clothn",)),
        (H.at(0, .9, 1.2), "before the Buddha's base", ("base", "band", "ring", "line")),
        (H.at(math.radians(-55), 6.2, 1.5), "before the risers", ("riser", "sawn", "iron", "lip")),
        (H.at(0, 0, 7.0), "under the vault", ("wall",)),
    )
    p = BELLS / "shapes/bronze/info.json"
    caps = [{"file": f"cap-{k + 1}.npy", "at": [round(float(v), 4) for v in a], "what": w, "for": list(f)} for k, (a, w, f) in enumerate(places)]
    p.write_text(json.dumps({**json.loads(p.read_text(encoding="utf-8")), "captures": caps}), encoding="utf-8")
    print("captures", json.dumps([{k: c[k] for k in ("file", "at")} for c in caps]))
    print("places", {n: [round(float(v), 4) for v in p[[0, 2]]] for n, p in SPOTS.items()})
