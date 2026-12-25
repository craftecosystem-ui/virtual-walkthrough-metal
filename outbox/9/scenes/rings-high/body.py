"""Body: seven dark beads on a wire, in every bead one jewel. East grains and rosettes, west polished cups and mirrors."""
import math

import numpy as np

import skins
from parts import *
from ring import A0, A1, Room, plan, pt, r3, smooth, soften, unit

P_ = plan()
Y = P_["floors"]["body"]
EDGE = P_["lay"]["body"]["edge"]
D, RS, AZ = 18.6, (3.4, 3.75, 3.6, 4.35, 3.6, 3.75, 3.4), (24, 45, 67, 90, 113, 135, 156)  # design/plan.mjs
DOOR = dict(w=1.0, spring=1.78, rise=.70)
HIGH, STRAIGHT = 4.86, 2.30
vault = lambda r: Y + 4.9 + 0 * np.asarray(r, float)
azim = lambda v: math.atan2(v[0], -v[2])
DOORS = {"north": D * math.cos(rad(24 - A0)), "south": D * math.cos(rad(156 - A1))}
SEAM = 2.72
NB = 4  # columns to a lobe


# every bead its own metal: wall, cheeks. Copper, blue enamel, silver, green enamel, iron, wine-red enamel, bell metal
EAST = (("b-copper", "b-bell"), ("b-grain", "b-silver"), ("b-silver", "b-blue"), ("b-rose", "b-bell"), ("b-iron", "b-copper"), ("b-seed", "b-silver"), ("b-bell", "b-blue"))
WEST = (("b-bell", "b-copper"), ("b-blue", "b-silver"), ("b-copper", "b-iron"), ("b-lace", "b-bell"), ("b-silver", "b-blue"), ("b-green", "b-bell"), ("b-iron", "b-copper"))
STONE = ("b-garnet", "b-crystal", "b-emerald", "b-crystal", "b-garnet", "b-crystal", "b-lapis")
LIGHT = {"b-garnet": [1, .82, .68], "b-crystal": [1, .93, .82], "b-emerald": [.92, 1.0, .84], "b-lapis": [.86, .92, 1.0]}


class Bead:
    """A cup turned over a cup. Two flat cheeks where the wire goes through."""

    def __init__(s, k):
        s.k, s.R, s.c = k, RS[k], pt(D, AZ[k], Y)
        s.out = math.radians(AZ[k])
        s.cheeks = []
        for j in (k - 1, k + 1):
            if 0 <= j < 7:
                v = pt(D, AZ[j], Y) - s.c
                d = np.linalg.norm(v)
                s.cheeks.append((azim(v), (d * d + s.R ** 2 - RS[j] ** 2) / 2 / d - .18))
            else:
                a = A0 if j < 0 else A1
                foot = pt(D * math.cos(rad(AZ[k] - a)), a, Y)
                s.cheeks.append((azim(foot - s.c), float(np.linalg.norm(foot - s.c)) - .38))
        s.wide = [math.sqrt(s.R ** 2 - c * c) for _, c in s.cheeks]
        s.half = [math.acos(c / s.R) for _, c in s.cheeks]
        # arcs between the cheeks: the outer one holds the direction away from the bell
        a, b = s.cheeks[0][0], s.cheeks[1][0]
        s.arcs = []
        for mid in (s.out, s.out + math.pi):
            u, v = [(x - mid + math.pi) % TAU - math.pi for x in (a, b)]
            lo, hi = (0, 1) if u < v else (1, 0)
            e = (u, v)
            s.arcs.append((mid + e[lo] + s.half[lo], mid + e[hi] - s.half[hi]))

    H = HIGH - STRAIGHT
    EYE = math.acos(.155)

    def fall(s, v):
        """v runs up the wall and over the dome; gives how wide the cup still is, and the height."""
        q = np.clip((np.asarray(v, float) - STRAIGHT) / 3.0, 0, 1) * s.EYE
        return np.cos(q), np.where(np.asarray(v) < STRAIGHT, v, STRAIGHT + s.H * np.sin(q) / math.sin(s.EYE))

    TOP = STRAIGHT + 3.0

    def at(s, th, rho, v):
        g, y = s.fall(v)
        return s.c + np.stack(np.broadcast_arrays(rho * g * np.sin(th), y, -rho * g * np.cos(th)), -1)

    def cheek(s, i):
        a, c = s.cheeks[i]
        return lambda x, v: s.at(a + np.arctan2(x, c), np.hypot(x, c), v)

    def round(s, a, b, n, deep):
        def f(u, v):
            w = np.clip(u * n, 0, n)
            edge = smooth(0, 1, np.minimum(w, n - w))
            low, high = smooth(.60, 1.0, v) * (1 - np.exp(-((v - SEAM) / .24) ** 6)), 1 - .75 * smooth(STRAIGHT + .8, s.TOP, v)
            swell = deep * (np.abs(np.sin(np.pi * w)) ** .8) * low * high * np.where(deep > 0, 1, edge)
            return s.at(a + (b - a) * u, s.R - deep * low * high * edge + swell * 1.0, v)
        return f


VS = np.r_[np.linspace(-.05, DOOR["spring"], 4), 2.25, 2.52, SEAM, 2.92, 3.15, np.linspace(3.55, Bead.TOP, 5)]
VW = np.r_[VS[1], VS[3:]][:-1]
VC = np.r_[np.linspace(-.05, DOOR["spring"], 4), 2.25, SEAM, np.linspace(3.2, Bead.TOP, 6)]


def gem(R, skin, p, r, long_, n=10, axis=(0, -1, 0)):
    """A drop cut in flat faces: table, girdle, point."""
    ax = unit(np.asarray(axis, float))
    b = unit(np.cross(ax, [1, .2, .1]))
    c = np.cross(ax, b)
    ring = lambda q, h, off: [np.asarray(p) + ax * h + q * (math.cos(t) * b + math.sin(t) * c) for t in (np.arange(n) + off) * TAU / n]
    rows = [ring(r * .55, 0, 0), ring(r * .92, long_ * .16, .5), ring(r, long_ * .34, 0), ring(r * .72, long_ * .66, .5)]
    tip, cap = np.asarray(p) + ax * long_, np.asarray(p, float)
    T = []
    for k in range(3):
        o = k % 2
        for i in range(n):
            j = (i + 1) % n
            A, B = rows[k], rows[k + 1]
            if o == 0:
                T += [(A[i], A[j], B[i]), (B[i], A[j], B[j])]
            else:
                T += [(A[i], A[j], B[j]), (B[i], A[i], B[j])]
    for i in range(n):
        j = (i + 1) % n
        T += [(rows[3][i], rows[3][j], tip), (rows[0][i], rows[0][j], cap)]
    P = np.array(T)
    mid = np.asarray(p) + ax * long_ * .4
    N = unit(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]))
    N = N * np.sign(np.einsum("ij,ij->i", N, P.mean(1) - mid))[:, None]
    e = unit(P[:, 1] - P[:, 0])
    L = np.linalg.norm(P[:, [1, 2, 0]] - P[:, [2, 0, 1]], axis=2)
    heart = (P * L[..., None]).sum(1) / L.sum(1)[:, None]  # middle of the circle that fits into the facet
    o = np.random.default_rng(len(P)).uniform(0, .4, (len(P), 2))  # every facet looks into another part of the stone
    uv = np.stack([np.einsum("ijk,ik->ij", P - heart[:, None], e), np.einsum("ijk,ik->ij", P - heart[:, None], np.cross(N, e))], -1) + o[:, None]
    R.add(skin, P.reshape(-1, 3), np.repeat(N, 3, 0), uv.reshape(-1, 2), np.arange(len(P) * 3).reshape(-1, 3), dens=.8)


def ball(R, skin, p, r, n=10, m=6, axis=(0, 1, 0)):
    t = np.linspace(-np.pi / 2, np.pi / 2, m)
    R.turned(skin, np.stack([r * np.cos(t) + 1e-9, r * np.sin(t)], 1), p, n, axis=axis, dens=.6)


def jewel(R, b, skin, light, west):
    """The one jewel of the bead: a cut drop in claws under a small cup, with smaller drops round it."""
    big = b.R / 3.75
    p = b.c + [0, 2.98, 0]
    r = .20 * big
    gem(R, skin, p, r, .62 * big, 12)
    R.turned("b-gold", [(.02, .34 * big), (.06 * big, .29 * big), (.10 * big, .19 * big), (.18 * big, .13 * big), (.27 * big, .07 * big), (.31 * big, .0), (.29 * big, -.015), (.16 * big, .035), (1e-9, .035)][::-1], p, 20, dens=.9)
    for i in range(6):
        t = i * TAU / 6
        d = np.array([math.cos(t), 0, math.sin(t)])
        R.tube("b-gold", [p + d * r * .75 + [0, .03, 0], p + d * r * 1.10 + [0, -.09 * big, 0], p + d * r * 1.10 + [0, -.21 * big, 0], p + d * r * .92 + [0, -.30 * big, 0]], [.014, .014, .012, .007], 5, dens=.4)
    for i in range(12):
        t = (i + .5) * TAU / 12
        q = p + np.array([math.cos(t), 0, math.sin(t)]) * .29 * big
        R.tube("b-gold", [q, q - [0, .07, 0]], .004, 4, dens=.2)
        ball(R, "b-nacre", q - [0, .09, 0], .021 * big, 5, 4)
        if i % 2:
            gem(R, skin, q - [0, .105, 0], .024 * big, .085 * big, 6)
    ball(R, "b-gold", p + [0, .38 * big, 0], .045 * big, 12, 7)
    top = Y + HIGH - .02
    links = 5
    for i in range(links):
        y = p[1] + .42 * big + (top - p[1] - .42 * big) * (i + .5) / links
        ball(R, "b-gold", [p[0], y, p[2]], .017 if i % 2 else .026, 6, 4)
    R.tube("b-gold", [p + [0, .36 * big, 0], [p[0], top + .05, p[2]]], .006, 4, dens=.2)
    R.lamps.append(dict(name="jewel", at=r3(p - [0, .30 * big, 0]), size=.17 * big, power=240 * big, colour=light, kind="lamp"))


def ear(R, b, th, skin, k=1.0, off=.02):
    """East: a flower for the ear, raised in one sheet, grown as large as a shield."""
    n = -np.array([math.sin(th), 0, -math.cos(th)])
    p = b.at(th, b.R - off, 1.95)
    up_ = np.array([0, 1., 0])
    s = np.cross(up_, n)
    R.turned("b-gold", soften([(.74 * k, -.22), (.74 * k, .04, .02), (.69 * k, .06, .02), (.66 * k, .02)], .02), p, 32, axis=n, dens=.8)
    def leaf(u, v, r0, r1, m, high, j, turn):
        w = (2 * u - 1)
        t = (j + turn + .5 * w * (.98 * np.abs(np.sin(np.pi * (.12 + .80 * v))) ** .7)) * TAU / m
        r = r0 + (r1 - r0) * v
        z = .03 + high * np.sin(np.pi * (.15 + .75 * v)) * np.maximum(0, 1 - w * w) ** .6 + .014 * np.exp(-(w / .12) ** 2) * (1 - v)
        return p + (np.sin(t) * r)[..., None] * s + (np.cos(t) * r)[..., None] * up_ + z[..., None] * n
    for m, r0, r1, high, turn in ((16, .34, .67, .055, 0), (12, .16, .42, .085, .5)):
        for j in range(m):
            R.surface("b-gold", lambda u, v: leaf(u, v, r0 * k, r1 * k, m, high, j, turn), np.linspace(0, 1, 5), np.linspace(0, 1, 4), n, dens=1.0, shift=(j * .13, 0))
    R.turned("b-bronze", [(.68 * k, .015), (.30, .02), (1e-9, .02)], p, 32, axis=n, dens=.6)
    for i in range(16):
        t = (i + .5) * TAU / 16
        ball(R, "b-nacre", p + (math.sin(t) * s + math.cos(t) * up_) * .60 * k + n * .05, .030, 6, 4)
    R.turned("b-pearl", half(.19 * k, .028, 7, -90, 270), p + n * .10, 24, axis=n, dens=.8)
    R.turned("b-gold", [(.19 * k, .0), (.185 * k, .10), (.13 * k, .12)], p, 20, axis=n, dens=.6)
    gem(R, skin, p + n * .16, .15 * k, -.12, 12, axis=n)
    beam(R, p + n * 1.5 + up_ * 1.6, p, 46, (1, .80, .56), (.10, .10), 46)


def mirror(R, b, th, skin, k=1.0, off=.02):
    """West: a round mirror of polished metal in a frame of pearls."""
    n = -np.array([math.sin(th), 0, -math.cos(th)])
    p = b.at(th, b.R - off, 1.62)
    t = np.linspace(0, 1, 6)
    R.turned("b-mirror", np.stack([.66 * k * (1 - t) + 1e-9, .10 + .055 * (1 - (1 - t) ** 2)], 1), p, 36, axis=n, dens=1.2)
    R.turned("b-pearl", half(.70 * k, .034, 6), p + n * .10, 36, axis=n, dens=.9)
    R.turned("b-gold", soften([(.86 * k, -.22), (.86 * k, .05, .02), (.80 * k, .09, .02), (.735 * k, .10, .01), (.60 * k, .06)], .02), p, 36, axis=n, dens=.8)
    up_ = np.array([0, 1., 0])
    s = np.cross(up_, n)
    for i in range(16):
        a = i * TAU / 16
        d = math.sin(a) * s + math.cos(a) * up_
        L = .17 if i % 2 else .11
        R.turned("b-gold", [(.045, 0), (.052, .02), (.030, L * .7), (1e-9, L)], p + d * .85 * k + n * (.045 if off < .1 else 0), 6, axis=d, dens=.5)
    gem(R, skin, p + up_ * .80 * k + n * .13, .045, -.05, 8, axis=n)
    beam(R, p + n * 1.7 + up_ * 1.9, p, 20, (1, .80, .56), (.10, .10), 46)


def bead(R, k, west):
    b = Bead(k)
    skin = STONE[k]
    light = LIGHT[skin]
    kind = "melon" if k % 2 == 0 else "plain"
    wall, cheek = (WEST if west else EAST)[k]
    deep = (.16 if kind == "melon" else 0) * (1 if not west else .75)
    # floor: one plate to the bead, the wire runs through all of them
    th = [np.linspace(*a, 15) for a in b.arcs]
    edge = []
    order = sorted([(np.unwrap([b.out, a[0]])[1], "arc", i) for i, a in enumerate(th)], key=lambda q: q[0])
    out = np.concatenate([b.at(t, b.R + .04, 0) for t in th])
    g = np.unwrap(np.sort(np.array([azim(p - b.c) % TAU for p in out])))
    g = np.r_[g, g[0] + TAU]
    rho = np.array([np.min([b.R + .04] + [(c + .02) / math.cos(q) for q, c in [((x - a + math.pi) % TAU - math.pi, c) for a, c in b.cheeks] if math.cos(q) > .3]) for x in g])
    v = np.array([.001, .30, .62, 1])
    P = b.c + np.stack(np.broadcast_arrays(v[:, None] * rho * np.sin(g), 0.0, -v[:, None] * rho * np.cos(g)), -1)
    R.add("b-floor", P, np.broadcast_to([0, 1, 0], P.shape), np.stack([P[..., 0], -P[..., 2]], -1), look=(0, 1, 0))
    for r, w in ((1.25, .016), (b.R - .42, .012)):
        t = np.linspace(0, TAU, 29)
        q = np.stack([np.sin(t), 0 * t, -np.cos(t)], 1)
        if r < b.R - .6 or min(c for _, c in b.cheeks) > r + .05:
            inlay(R, b.c + q * r + [0, .0014, 0], q, w)
    # cheeks with the way through
    for i, (a, c) in enumerate(b.cheeks):
        n = -np.array([math.sin(a), 0, -math.cos(a)])
        f = b.cheek(i)
        w = b.wide[i]
        pierced(R, cheek, f, -w, w, 0, DOOR["w"], DOOR["spring"], DOOR["rise"], lambda x: 0 * x + Bead.TOP, n, side=2, n=6, rows=(3, 0), ups=(VS if kind == "melon" else VC)[3:])
        frame(R, "b-gold", f, n, 0, DOOR["w"], DOOR["spring"], DOOR["rise"], prof=((.018, .036),), n=5, steps=7)
        frame(R, "b-pearl", f, n, 0, DOOR["w"], DOOR["spring"], DOOR["rise"], prof=((.085, .024),), n=4, steps=7)
        if i == 1 and k < 6:
            nb = Bead(k + 1)
            g_ = nb.cheek(0)
            turn = (lambda x, y, g_=g_: g_(-x, y))
            reveal(R, "b-bronze", f, turn, 0, DOOR["w"], DOOR["spring"], DOOR["rise"], n=6, rows=3)
        elif not 0 < k + i < 7:
            m = A0 if k == 0 else A1
            C, e = b.c, np.array([math.sin(a), 0, -math.cos(a)])
            s = np.cross([0, 1., 0], e)
            far = lambda x, y, c=c, e=e, a=a: C + e * (c + .38) + np.stack([np.cos(a) * x, y, np.sin(a) * x], -1)
            reveal(R, "b-bronze", f, far, 0, DOOR["w"], DOOR["spring"], DOOR["rise"], n=6, rows=3)
        # half columns hide the fold between cheek and cup
        for s_ in (-1, 1):
            C = f(np.full(7, s_ * w), np.r_[0, 1.2, 2.3, 2.8, 3.4, 4.2, Bead.TOP - .3])
            R.tube("b-bronze", C, np.linspace(.085, .030, 7), 5, dens=.7)
            q = C[0]
            R.turned("b-gold", [(.13, 0), (.13, .15), (.10, .19), (.085, .30)], q, 8, dens=.6)
    # the cups
    for j, (a0, a1) in enumerate(b.arcs):
        n = max(4, round((a1 - a0) * b.R / (.90 if kind == "melon" else 1.0)))
        f = b.round(a0, a1, n, deep)
        for h in range(2):
            u = np.linspace(h * .5, .5 + h * .5, n * NB // 2 + 1) if kind == "melon" and n % 2 == 0 else np.linspace(h * .5, .5 + h * .5, max(8, n * 2) + 1)
            V = VS if kind == "melon" else VC
            m = list(V).index(SEAM)
            for q in (V[:m + 1], V[m:]):  # two cups: each takes its picture for itself
                R.surface(wall, f, u, q, lambda P: b.c + [0, 2, 0] - P, dens=1.1, shift=(j * .37 + k * .21, q[0]))
        if kind == "melon":
            for i in range(1, n):
                C = f(np.full(len(VW), i / n), VW)
                R.tube("b-gold", C + unit((b.c + [0, 2, 0] - C) * [1, .3, 1]) * .004, np.linspace(.015, .009, len(VW)), 3, dens=.35)
        t = np.linspace(a0, a1, 13)
        C = b.at(t, b.R, 0)
        S = -np.stack([np.sin(t), 0 * t, -np.cos(t)], 1)
        R.swept("b-bronze", C, S, soften([(.15, -.02), (.15, .08, 0), (.10, .12, 0), (.07, .13)], .02), dens=.8)
        R.swept("b-petals", C, S, [(.07, .125), (.05, .525)], tile=1.6)
        R.swept("b-gold", C, S, [(.05, .52), (.095, .53), (.112, .565), (.095, .60), (.02, .63), (-.02, .63)], dens=.7)
    # the seam where the two cups are soldered
    v = 2.72
    g_, y = b.fall(v)
    t = np.linspace(0, TAU, 29)
    rho = np.array([min([b.R] + [c / math.cos(q) for q, c in [((x - a + math.pi) % TAU - math.pi, c) for a, c in b.cheeks] if math.cos(q) > .3]) for x in t]) * float(g_)
    d = np.stack([np.sin(t), 0 * t, -np.cos(t)], 1)
    C = b.c + d * rho[:, None] + [0, float(y), 0]
    R.swept("b-gold", C, -d, [(-.10, -.10), (.045, -.10), (.055, -.075), (.055, .075), (.045, .10), (-.14, .10)], dens=.5)
    R.swept("b-pearl", C, -d, [(.055 + .030 * math.cos(q), .040 * math.sin(q)) for q in np.linspace(-1.5, 1.5, 5)], dens=.7)
    # the eye
    e = b.R * math.cos(Bead.EYE)
    R.turned("b-gold", [(e + .22, -.03), (e + .20, -.075), (e + .05, -.10), (e - .05, -.06), (e - .06, .10)][::-1], b.c + [0, HIGH, 0], 22, dens=.7)
    R.turned("b-bronze", [(e, .08), (1e-9, .08)], b.c + [0, HIGH, 0], 22, axis=(0, 1, 0), dens=.4, inside=True)
    jewel(R, b, skin, light, west)
    beam(R, b.c + [0, 4.35, 0], b.c, 95 * (b.R / 3.75) ** 2, (1, .93, .84), (1.5, 1.5), 150)  # soft light from the eye: floor and stands are read from the door
    (mirror if west else ear)(R, b, b.out, skin, 1.0 if k != 3 else 1.25, .02 + deep)
    for a0, a1 in b.arcs:
        for t in np.linspace(a0, a1, 4)[:-1] + (a1 - a0) / 6:
            p = b.at(t, b.R - .16, .72)
            beam(R, p, b.at(t, b.R * .8, 3.6), 27, (1, .92, .80), (1.1, .05), 140)
    side = "west" if west else "east"
    for s in P_["stands"]:
        if s["room"] == f"body-{side}" and (int(s["id"].rsplit("-", 1)[1]) - 1) // 4 == k:
            x, z = abs(s["x"]), s["z"]
            stand(R, s["id"], x, z, Y, s["r"], 1.08, n=11)
            q = np.array([x, Y + 1.08, z])
            R.guests.append(dict(stand=s["id"], at=r3(q), size=[.24, .26, .24]))
            to = unit((b.c - q) * [1, 0, 1])
            beam(R, q + to * .75 + [0, 1.75, 0], q + [0, .12, 0], 15, (1, .84, .62), (.05, .05), 26)


def gallery(R, west):
    for k in range(7):
        bead(R, k, west)
    a = np.linspace(A0 + .05, A1 - .05, 141)  # the wire
    inlay(R, pt(np.full(141, D), a, Y + .0085), pt(1, a, 0), .030, .004)
    for k in range(6):  # the plate in every neck
        a_, b_ = Bead(k), Bead(k + 1)
        x = np.array([-1.0, -.35, .35, 1.0]) * (DOOR["w"] + .03)
        P = np.stack([a_.cheek(1)(x, 0 * x), b_.cheek(0)(-x, 0 * x)])
        P[..., 1] = Y + .006
        R.add("b-bronze", P, np.broadcast_to([0, 1, 0], P.shape), np.stack([P[..., 0], -P[..., 2]], -1), look=(0, 1, 0), dens=.8)
    for k, i, a in ((0, 0, A0), (6, 1, A1)):
        b = Bead(k)
        x = np.array([-1.0, -.35, .35, 1.0]) * (DOOR["w"] + .03)
        near = b.cheek(i)(x, 0 * x)
        P = np.stack([near, near + np.array([math.sin(b.cheeks[i][0]), 0, -math.cos(b.cheeks[i][0])]) * .42])
        P[..., 1] = Y + .006
        R.add("b-bronze", P, np.broadcast_to([0, 1, 0], P.shape), np.stack([P[..., 0], -P[..., 2]], -1), look=(0, 1, 0), dens=.8)


def ceiling(R, a0, a1):
    lobes(R, "b-silver", "b-gold", lambda r: Y + 4.62 + 0 * np.asarray(r, float), lambda a: 0 * a + 11.27, lambda a: 0 * a + EDGE + .1, a0, a1, 7, deep=.28, nr=7, na=8, rr=.035)


def lead(R, part, z):
    """The hall is the clasp: one large rosette over the door to the landing, the wire begins in the floor."""
    s = 1 if part == "north" else -1
    a = np.linspace(-A0, A0, 25) + z
    inlay(R, pt(np.full(25, D), a, Y + .0085), pt(1, a, 0), .030, .004)
    t = np.linspace(0, TAU, 57)
    c, q = pt(D, z, Y + .0014), np.stack([np.sin(t), 0 * t, -np.cos(t)], 1)
    for r, w in ((1.22, .016), (1.32, .008), (2.2, .012)):
        inlay(R, c + q * r, q, w)
    beam(R, pt(EDGE - 1.6, z, Y + 4.3), pt(EDGE, z, Y + 2.0), 170, (1, .90, .76), (2.4, .3), 150)
    beam(R, pt(17.4, z, Y + 4.25), pt(17.4, z, Y), 190, (1, .93, .84), (3.0, 3.0), 150)
    beam(R, pt(16.6, z, Y + 3.0), pt(11.3, z, Y + 2.6), 45, (1, .90, .76), (2.4, .5), 120)  # low: whoever comes back sees its mirror image in the open gate and not on the wall above


def room():
    R = Room("body")
    R.pre = "b-"
    both(R, gallery)
    halls(R, P_, "body", Y, EDGE, vault, DOORS, DOOR, ceiling, side="b-bell", end="b-rose", post=(12.4, 15.2, 21.6, 24.2), lampy=(3.15, 3.15), win=None, extra=lead, parts=(3, 6))
    return R


HULL = {"axis": [0, 0], "profile": [[25.2, round(Y, 2)], [25.2, round(Y + 4.9, 2)], [11.3, round(Y + 4.9, 2)]]}
W_ = np.array([-1, 1, 1])
_b = [Bead(k) for k in range(7)]
look = lambda k, da, r, y: _b[k].c + [r * math.sin(_b[k].out + rad(da)), y, -r * math.cos(_b[k].out + rad(da))]
SHOTS = {
    "gate": (pt(18.6, 4, Y + 1.62), pt(11.3, 0, Y + 2.3), 78),
    "door": (pt(18.3, 14.6, Y + 1.62), look(0, 60, .8, 1.95), 88),
    "ear": (look(1, 200, 2.7, 1.62), look(1, 12, 3.4, 2.05), 86),
    "great": (look(3, 235, 3.3, 1.62), look(3, 38, 3.4, 2.10), 90),
    "west": (look(2, 215, 2.6, 1.62) * W_, look(2, 25, 3.2, 2.0) * W_, 88),
    "mirror": (look(3, 225, 3.2, 1.62) * W_, look(3, 20, 3.6, 2.0) * W_, 90),
    "jewel": (_b[0].c + np.array([-.95, 1.95, -.75]), _b[0].c + np.array([0, 2.80, 0]), 46),
    "hall": (pt(13.2, 3, Y + 1.62), pt(21.5, -5, Y + 2.0), 86),
}
CAPTURES = [{"file": f"cap-{i + 1}.npy", "at": r3(p + [0, 1.30, 0])} for i, p in enumerate((_b[1].c, _b[3].c, _b[5].c, _b[1].c * W_, _b[3].c * W_, _b[5].c * W_, pt(18.2, 0, Y + .9), pt(18.2, 180, Y + .9)))]


def export():
    room().export(skins.table("body"), covers=["body-hall-north", "body-hall-south", "body-east", "body-west"], captures=CAPTURES, hull=HULL,
                  shots=[dict(name=k, eye=r3(e), at=r3(a), fov=f) for k, (e, a, f) in SHOTS.items()])


if __name__ == "__main__":
    export()
