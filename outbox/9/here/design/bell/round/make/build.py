"""Builds the Round: shapes, lamps, room.glb, far.glb, room.json. build.py [json] - json alone writes only room.json"""
import json
import math
import sys

import numpy as np

import form as R
import web
from form import TAU
from parts import ball, bead, bracket, curve, disc, loft, soft, spun, top, tube, turned, unit
from solid import Parts, faces
from paint import table

q = Parts()
rad = math.radians
N = 144
RING = np.arange(N + 1) * TAU / N
lights, flames, bodies = [], [], []
WARM, EMBER, COOL = (1, .80, .56), (1, .50, .19), (.55, .75, 1.0)
P3 = lambda r, a, y: np.stack(np.broadcast_arrays(r * np.sin(a), y, -r * np.cos(a)), -1).astype(float)


middle = lambda k: k["top"] + k.get("hold", {}).get("lift", 0) + k["high"] / 2


def light(name, kind, at, to, watt, colour, **k):
    lights.append(dict(name=name, kind=kind, at=[float(v) for v in at], to=[float(v) for v in to], power=float(watt), colour=list(colour), **k))


def left(path):
    """Normals to the left of a path (r, y): it runs so that the open air lies on its left."""
    d = unit(np.diff(path, axis=0))
    n = np.stack([-d[:, 1], d[:, 0]], 1)
    return unit(np.concatenate([n[:1], n[:-1] + n[1:], n[-1:]]))


def cut_at(a0, a1):
    a = RING[(RING > a0 + 1e-6) & (RING < a1 - 1e-6)]
    return np.r_[a0, a, a1]


def sweep(name, skin, path, a, ref, v0=0.0, n=None, pieces=12, vmap=None, umap=None):
    """Turns a path (r, y) round the axis through the angles a. Skin coordinates in metres: along the ring at radius ref, and along the path."""
    path = np.asarray(path, float)
    n = left(path) if n is None else n
    v = (np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))] + v0) if vmap is None else vmap
    k = np.unique(np.linspace(0, len(a) - 1, min(pieces, len(a) - 1) + 1).round().astype(int))
    for i, j in zip(k[:-1], k[1:]):
        b = a[i:j + 1]
        P = P3(path[:, :1], b[None], path[:, 1:])
        M = np.stack([n[:, :1] * np.sin(b), np.repeat(n[:, 1:], len(b), 1), -n[:, :1] * np.cos(b)], -1)
        T = np.stack([np.repeat((b if umap is None else umap(b))[None] * ref, len(path), 0), np.repeat(v[:, None], len(b), 1)], -1)
        q.add(name, skin, P, M, T, faces(*P.shape[:2]))


SK = table("round")
fit = lambda skin, r: SK[skin]["metres"][0] * max(1, round(TAU * r / SK[skin]["metres"][0])) / TAU


def along(s0, s1, n):
    s = np.linspace(s0, s1, n + 1)
    return s, R.at_s(s)


def cordon(s, w, skin="cast", name="cordons", k=2):
    """A half-round moulding on the vault, its feet sunk 15 mm."""
    p = R.at_s(np.array([s - .01, s, s + .01]))
    t = unit(p[2] - p[0])
    n = np.array([-t[1], t[0]])
    g = np.radians(np.linspace(0, 180, k + 2))
    c = p[1] - n * .0
    path = np.array([c + w * (-math.cos(x) * t + math.sin(x) * n) for x in g])
    path[0] -= n * .015
    path[-1] -= n * .015
    m = np.array([-math.cos(x) * t + math.sin(x) * n for x in g])
    sweep(name, skin, path, RING, fit(skin, p[1][0]), n=m)


DOOR = 3 * TAU / N
FRONT, CLEAR = 1.86, R.DOOR_W / 2


def leaf(half, spring, top_, m=9):
    """Half an opening from its foot to its top: upright, then the shoulder of a bell."""
    g = np.linspace(0, math.pi / 2, m)
    return np.concatenate([[(half, 0), (half, spring * .5)], [(half * math.cos(x) ** .62, spring + (top_ - spring) * math.sin(x) ** .92) for x in g]])


def wall():
    s, p = along(0, R.S_DOOR, 9)
    n = left(p)
    ref = fit("lifts", 21.4)
    for k in range(2):
        a0, a1 = k * math.pi + DOOR, (k + 1) * math.pi - DOOR
        a = RING[(RING > a0 - 1e-6) & (RING < a1 + 1e-6)]
        sweep("wall", "lifts", p, a, ref, n=n, pieces=10)
    ys = p[:, 1]
    for k in range(2):
        o = leaf(FRONT, 1.75, 3.50)
        o = np.concatenate([o, o[-2::-1] * [-1, 1]])
        E = [(DOOR, y) for y in ys] + [(DOOR * (1 - i / 3), ys[-1]) for i in range(1, 6)] + [(-DOOR, y) for y in ys[::-1]]
        E = np.array(E)
        l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(E * [21, 1], axis=0), axis=1))]
        c = np.r_[0, np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]
        x = np.interp(l / l[-1], c / c[-1], o[:, 0])
        y = np.interp(l / l[-1], c / c[-1], o[:, 1])
        I = np.stack([np.arcsin(x / np.interp(y, ys, p[:, 0])), y], 1)
        g = np.linspace(0, 1, 5)[:, None, None]
        G = E[None] * (1 - g) + I[None] * g
        A, Y = G[..., 0], G[..., 1]
        r, sv = np.interp(Y, ys, p[:, 0]), np.interp(Y, ys, s)
        M = unit(np.stack([np.interp(Y, ys, n[:, 0]), np.interp(Y, ys, n[:, 1])], -1))
        t = A + k * math.pi
        q.add("wall", "lifts", P3(r, t, Y), np.stack([M[..., 0] * np.sin(t), M[..., 1], -M[..., 0] * np.cos(t)], -1), np.stack([t * ref, sv], -1), faces(*A.shape))
        o = leaf(FRONT, 1.75, 3.50, 40)
        o = np.concatenate([o, o[-2::-1] * [-1, 1]])
        c = np.r_[0, np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]
        o = np.stack([np.interp(np.linspace(0, c[-1], 49), c, o[:, i]) for i in (0, 1)], 1)
        r = np.interp(o[:, 1], ys, p[:, 0])
        door(k, np.stack([np.arcsin(o[:, 0] / r), o[:, 1]], 1), r)


def door(k, I, r):
    """The way out: a trumpet of scraped metal from the wall to exactly 3 m, up to the landing at r 22.5."""
    m = -1 if k == 0 else 1
    f = 1 if k == 0 else -1
    x0, y0, z0 = r * np.sin(I[:, 0]), I[:, 1], r * np.cos(I[:, 0])
    th = leaf(CLEAR, 1.86, 3.12, 40)
    th = np.concatenate([th, th[-2::-1] * [-1, 1]])
    c = np.r_[0, np.cumsum(np.linalg.norm(np.diff(th, axis=0), axis=1))]
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.stack([x0, y0], 1), axis=0), axis=1))]
    x1, y1 = np.interp(l / l[-1], c / c[-1], th[:, 0]), np.interp(l / l[-1], c / c[-1], th[:, 1])
    rows = []
    for e in np.linspace(0, 1, 5):
        w = 1 - (1 - e) ** 2.2
        rows.append(np.stack([x0 + (x1 - x0) * w, y0 + (y1 - y0) * w, z0 + (21.98 - z0) * e], -1))
    rows.append(np.stack([x1, y1, 0 * x1 + 22.56], -1))
    P = np.stack(rows)
    P[..., 1][:, [0, -1]] = 0
    G = P * [f, 1, m]
    du, dv = np.gradient(G, axis=1), np.gradient(G, axis=0)
    n = unit(np.cross(du, dv))
    want = np.array([0, 1.4, 0]) - G * [1, 1, 0]
    n = n * np.where(np.einsum("ijk,ijk->ij", n, want) < 0, -1.0, 1.0)[..., None]
    v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, 28], axis=0), axis=1))]
    q.add("doors", "scrape", G, n, np.stack([np.repeat(l[None], len(P), 0), np.repeat(v[:, None] * 1.25 + 2.75, len(l), 1)], -1), faces(*P.shape[:2]))
    c = np.stack([x0 * f, y0, z0 * m], -1) + np.array([0, 0, -m * .004])
    c[[0, -1], 1] = -.02
    tube(q, "doors", "kansa", c, .030, 6, up=np.array([0, 0, 1.0]))
    b = k * math.pi + np.r_[-math.asin(1.98 / 21.5), -TAU / 72, -TAU / 144, 0, TAU / 144, TAU / 72, math.asin(1.98 / 21.5)]
    sweep("floor", "plates", [(21.17, 0), (22.57, 0)], b, fit("plates", 15.5), n=np.array([[0, 1.0], [0, 1.0]]), vmap=np.array([8.6, 10.05]))
    X = np.linspace(-1.62, 1.62, 3)
    prof = np.array([(21.98, -.01), (21.985, .0056), (22.165, .0056), (22.17, -.01)])
    G = np.stack([np.stack([X * f, 0 * X + y, 0 * X + z * m], -1) for z, y in prof])
    q.add("floor", "kansa", G, np.broadcast_to([0, 1.0, 0], G.shape), np.stack([np.repeat(X[None], 4, 0), np.repeat(np.array([0, .01, .19, .20])[:, None], 3, 1)], -1), faces(4, 3))


def vault():
    s, p = along(R.S_DOOR, R.S_TOP, 9)
    sweep("vault", "forge", p, RING, fit("forge", 19.2), v0=R.S_DOOR)
    s, p = along(R.S_TOP, R.S_BOW, 11)
    sweep("lotus", "lotus", p, RING, 12 * SK["lotus"]["metres"][0] / TAU)
    s, p = along(R.S_BOW, R.LONG, 12)
    y0, y1, face, back = R.RIM
    up = soft([(face, y0), (face, y1, .02), (back, y1, .02), (back, 7.86)], .02, 3)
    ref = 12 * SK["scrape"]["metres"][0] / TAU
    sweep("bow", "scrape", p, RING, ref, vmap=(s - R.S_BOW) * .998)
    sweep("rim", "scrape", up, RING, ref, v0=3.38)
    for x, w, m in ((R.S_DOOR, .060, "cast"), (R.S_TOP, .055, "cast"), (R.S_BOW, .058, "kansa")):
        cordon(x, w, m)


def floors():
    r = np.array([11.118, 12.4, 13.9, 15.5, 17.2, 19.2, 21.17])
    p = np.stack([r, 0 * r], 1)
    sweep("floor", "plates", p, RING, 12 * SK["plates"]["metres"][0] / TAU, n=np.tile([0, 1.0], (len(r), 1)), vmap=r - 11.09)
    a, b, h = R.KERB
    path = np.array([(a, -.03), (a + .012, h * .55), (a + .022, h * .85), (a + .055, h), (b - .012, h), (b, h - .02), (b, .06)])
    e = math.asin((FRONT + .16) / 21.4)
    ref = fit("lifts", 21.2)
    for k in range(2):
        ang = cut_at(k * math.pi + e, (k + 1) * math.pi - e)
        sweep("kerb", "lifts", path, ang, ref, pieces=10, vmap=.45 + np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        sweep("seam", "ember", [(R.KERB[1] - .01, .235), (21.51, .235)], ang, fit("ember", 21.4), n=np.array([[0, 1.0], [0, 1.0]]), pieces=10)
        for w, sg in ((ang[0], -1), (ang[-1], 1)):
            f = np.array([(a, -.03), (a + .012, h * .55), (a + .040, h), (21.53, h), (21.53, -.03)])
            u = np.array([math.cos(w), 0, math.sin(w)]) * sg
            c0 = P3(f[:, 0], w, f[:, 1])
            c1 = c0 + u * .05
            c1[:, 1] = np.minimum(c1[:, 1], h - .015)
            P = np.stack([c0, c1])
            nn = np.array([[-1, .1], [-1, .3], [0, 1], [0, 1], [0, 1]], float)
            q.add("kerb", "lifts", P, np.broadcast_to(np.stack([nn[:, 0] * math.sin(w), nn[:, 1], -nn[:, 0] * math.cos(w)], -1), P.shape), np.stack([np.array([[0], [.05]]) + 0 * f[None, :, 0], np.repeat((.45 + np.r_[0, np.cumsum(np.linalg.norm(np.diff(f, axis=0), axis=1))])[None], 2, 0)], -1), faces(2, 5))
            C = np.stack([np.stack([c1[1], c1[2], c1[3]]), np.stack([c1[0], (c1[0] + c1[4]) / 2, c1[4]])])
            q.add("kerb", "lifts", C, np.broadcast_to(u, C.shape), np.stack([np.array([[0, .06, .4], [0, .2, .4]]), .5 + C[..., 1]], -1), faces(2, 3))
    n = 24
    for i in range(n):
        w = (i + .5) * TAU / n
        if min(abs(math.sin(w)) * 21.4, 99) < 3.2:
            continue
        for k in range(-2, 3):
            b = w + k * TAU / 120
            light("seam", "AREA", P3(21.445, b, .262), P3(21.10, b, 3.4), 26, EMBER, size=[.40, .09], spread=150, mid=k == 0)


def strip(name, skin, C, w, lift=.0055):
    """Brass let into the floor plates: one width, square sides, a fine chamfer, 5 mm proud."""
    C = np.asarray(C, float)
    t = unit(np.gradient(C, axis=0))
    n = np.stack([-t[:, 1], t[:, 0]], 1)
    e = [(-.5, -.012), (-.5, lift - .002), (-.475, lift), (.475, lift), (.5, lift - .002), (.5, -.012)]
    P = np.stack([np.stack([C[:, 0] + n[:, 0] * w * k, np.full(len(C), h), C[:, 1] + n[:, 1] * w * k], -1) for k, h in e])
    M = np.stack([unit(np.stack([n[:, 0] * k * s_, np.full(len(C), 1.0 if s_ < 1 else .15), n[:, 1] * k * s_], -1)) for (k, _), s_ in zip(e, (2, 2, .1, .1, 2, 2))])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    q.add(name, skin, P, M, np.stack([np.repeat(s[None], 6, 0), np.repeat(np.r_[0, np.cumsum([math.hypot((q1[0] - q0[0]) * w[0], q1[1] - q0[1]) for q0, q1 in zip(e, e[1:])])][:, None] + .4, len(C), 1)], -1), faces(6, len(C)))


def runners():
    """The gating of the mould: from the pit to each riser, and round from riser to riser."""
    size = R.tops()
    for i, (s, a) in enumerate(zip(R.STANDS, R.AZ)):
        r1 = 17.2 - size[s["id"]]["r"] - .12
        r = np.array([11.142, r1 + .10])
        w = np.full(2, .12)
        strip("runners", "cut", np.stack([r * math.sin(a), -r * math.cos(a)], 1), w)
        b = a + TAU / 6
        d = (size[s["id"]]["r"] + .02) / 17.2
        t = np.linspace(a + d, b - d, 27)
        w = np.full(27, .12)
        strip("runners", "cut", np.stack([17.2 * np.sin(t), -17.2 * np.cos(t)], 1), w)


GATE = math.asin((R.GATE_W / 2) / R.LEAF)
SILL_A = R.SILL[2]


def mouth():
    r0, r1, _, up = R.SILL
    for k in range(2):
        a = cut_at(k * math.pi + SILL_A, (k + 1) * math.pi - SILL_A)
        sweep("mouth", "kansa", soft([(R.PIT, -.16), (R.PIT, .012), (11.125, .012), (11.135, -.02)], .010, 3), a, fit("kansa", 10.9))
        sweep("pit", "cast", [(R.PIT + .02, -1.02), (R.PIT + .02, -.15)], a, fit("cast", 10.8))
    g = math.asin(R.SLOT[2] / 2 / R.LEAF)
    for k in range(2):
        c = k * math.pi
        flat_ = np.array([[0, 1.0]] * 2)
        ends = [c - SILL_A, c - g, c + g, c + SILL_A]
        mid = np.linspace(c - g, c + g, 7)
        side0, side1 = np.linspace(ends[0], ends[1], 3), np.linspace(ends[2], ends[3], 3)
        ref = fit("kansa", 10.7)
        whole = np.r_[side0, mid[1:-1], side1]
        A, B = R.SLOT[0], R.SLOT[1]
        plate = lambda p0, p1, a: sweep("sill", "kansa", [(p0, up), (p1, up)], a, ref, n=flat_, pieces=1, v0=p0 - r0)
        plate(r0 + .006, A, whole)
        for s_ in (side0, side1):
            plate(A, B, s_)
        plate(B, r1 - .007, whole)
        sweep("sill", "kansa", [(r0 + .006, -.028), (r0, -.022), (r0, up - .006), (r0 + .006, up)], whole, ref, pieces=1)
        sweep("sill", "kansa", [(r1 - .007, up), (r1, up - .006), (r1 + .004, -.02)], whole, ref, pieces=1)
        sweep("sill", "cast", [(A - .02, -.028), (r0 + .006, -.028)], whole, fit("cast", 10.6), n=np.array([[0, -1.0]] * 2), pieces=1)
        lo = -R.SLOT[3]
        m2 = mid
        sweep("slot", "cast", [(A, up), (A, lo)], m2, fit("cast", 10.8), pieces=1)
        sweep("slot", "cast", [(B, lo), (B, up)], m2, fit("cast", 10.8), pieces=1)
        sweep("slot", "cast", [(A, lo), (B, lo)], m2, fit("cast", 10.8), n=flat_, pieces=1)
        for e, sg in ((ends[1], 1), (ends[2], -1)):
            G = np.stack([P3(np.array([A, B]), e, y) for y in (lo, up)])
            q.add("slot", "cast", G, np.broadcast_to(np.array([math.cos(e), 0, math.sin(e)]) * sg, G.shape), np.array([[(0, 0), (.12, 0)], [(0, 1.42), (.12, 1.42)]]), faces(2, 2))
        w0, w1 = c - g - .012, c + g + .012
        o = np.r_[w0, mid[1:-1], w1]
        sweep("slot", "cast", [(A - .02, lo - .02), (A - .02, -.024)], o, fit("cast", 10.8), pieces=1)
        sweep("slot", "cast", [(R.PIT + .1, lo - .02), (A - .02, lo - .02)], o, fit("cast", 10.8), n=np.array([[0, -1.0]] * 2), pieces=1)
        for w, sg in ((w0, -1), (w1, 1)):
            G = np.stack([P3(np.array([A - .02, R.PIT + .1]), w, y) for y in (lo - .02, -.02)])
            q.add("slot", "cast", G, np.broadcast_to(np.array([math.cos(w), 0, math.sin(w)]) * sg, G.shape), np.array([[(0, 0), (.18, 0)], [(0, 1.42), (.18, 1.42)]]), faces(2, 2))
        for a in (np.linspace(c - SILL_A, w0, 3), np.linspace(w1, c + SILL_A, 3)):
            sweep("pit", "cast", [(R.PIT + .02, -1.02), (R.PIT + .02, -.02)], a, fit("cast", 10.8), pieces=1)


BOARDS = {202.5: [.100, .118, .126, .124, .110, .086, .064, .060, .066], 247.5: [.128, .112, .098, .090, .084, .078, .064, .038, .030],
          292.5: [.112, .104, .104, .112, .104, .090, .074, .050, .030], 337.5: [.090, .110, .108, .100, .092, .080, .062, .040, .026],
          22.5: [.120, .118, .112, .104, .096, .086, .072, .050, .034], 67.5: [.124, .098, .082, .078, .082, .084, .070, .044, .030],
          112.5: [.070, .102, .122, .126, .118, .098, .070, .044, .030], 157.5: [.130, .120, .092, .072, .066, .066, .056, .036, .028]}


def parapet():
    """Strickle boards on edge, the templates a bell is swept with. Toward each bell stands that bell's own outline; between them one passes into the next."""
    rc = 10.965
    keys = sorted(BOARDS)
    T = np.array([np.interp(np.linspace(0, 8, 7), np.arange(9), BOARDS[k]) for k in keys])
    e0 = GATE + .105 / rc
    y = np.linspace(.075, .945, 7)
    n = 0
    for k in range(2):
        a0, a1 = k * math.pi + e0, (k + 1) * math.pi - e0
        m = int(round((a1 - a0) * rc / .27))
        for a in a0 + (np.arange(m) + .5) * (a1 - a0) / m:
            d = math.degrees(a) % 360
            x = (d - keys[0]) / 45 % 8
            i, f = int(x) % 8, x - int(x)
            f = f * f * (3 - 2 * f)
            w = T[i] * (1 - f) + T[(i + 1) % 8] * f
            out, back = rc - .055 + w, np.full(7, rc - .062)
            back[0] = rc - .085
            u = np.array([math.cos(a), 0, math.sin(a)])
            t = .0075
            for sg in (1, -1):
                G = np.stack([P3(back, a, y), P3(out, a, y)]) + u * t * sg
                q.add("parapet", "cast", G, np.broadcast_to(u * sg, G.shape), np.stack([np.stack([0 * y, w + .007]), np.stack([y, y])], -1) + n * .13, faces(2, 7))
            for line, nn in ((out, 1), (back, -1)):
                G = np.stack([P3(line, a, y) - u * t, P3(line, a, y) + u * t])
                nr = np.array([math.sin(a), 0, -math.cos(a)]) * nn
                sl = np.gradient(line, y)
                M = unit(nr[None] + np.array([0, 1.0, 0])[None] * (-sl * nn)[:, None])
                q.add("parapet", "kansa", G, np.broadcast_to(M, G.shape), np.stack([np.stack([y, y]), np.stack([0 * y, 0 * y + .015])], -1) + n * .07, faces(2, 7))
            n += 1
        a = cut_at(k * math.pi + GATE + .100 / rc, (k + 1) * math.pi - GATE - .100 / rc)
        g = np.radians(np.linspace(-150, 210, 8))[::-1]
        hand = np.stack([rc + .040 * np.cos(g), .955 + .026 * np.sin(g)], 1)
        sweep("rail", "kansa", hand, a, fit("kansa", rc), n=unit(np.stack([np.cos(g) * .026, np.sin(g) * .040], 1)), pieces=8)
        sweep("rail", "cast", np.array([(rc - .095, .0), (rc - .090, .066), (rc - .076, .085), (rc + .076, .085), (rc + .090, .066), (rc + .095, .0)]), a, fit("cast", rc), pieces=8)
    for k in range(2):
        for sg in (-1, 1):
            a = k * math.pi + sg * (GATE + .100 / rc)
            c = P3(rc, a, 0.0)
            turned(q, "posts", "cast", [(.094, -.01), (.094, .05), (.064, .095), (.050, .22), (.046, .62), (.052, .80), (.080, .925), (.082, .995)], c, 14)
            turned(q, "posts", "kansa", bead(.105, .062, .014, 4), c, 14)
            turned(q, "posts", "kansa", bead(.972, .080, .014, 4), c, 14)
            bowl(c + [0, .990, 0], 1.75)
    print(n, "boards")


def bowl(c, k=1.0):
    turned(q, "bowls", "kansa", curve([(.030 * k, 0), (.018 * k, .010 * k), (.016 * k, .020 * k), (.040 * k, .036 * k), (.052 * k, .056 * k)], 2), c, 16)
    turned(q, "bowls", "kansa", [(.052 * k, .056 * k), (.047 * k, .055 * k), (.030 * k, .040 * k), (.0, .036 * k)][::-1], c, 16, outward=False)
    flames.append([*(c + [0, .060 * k, 0]).tolist(), .076 * k])


def risers():
    size = R.tops()
    out = {}
    for i, (s, a) in enumerate(zip(R.STANDS, R.AZ)):
        H, r = size[s["id"]]["top"], size[s["id"]]["r"]
        at = (s["x"], 0.0, s["z"])
        rng = np.random.default_rng(40 + i)
        ph = rng.uniform(0, TAU, 5)
        foot = min(.795, 1.34 * r)
        prof = curve([(foot, -.010), (foot - .035, .022), (r * 1.09, .060), (r * .965, .150), (r * .925, .32), (r * .975, H - .115)], 2)
        wave = lambda t, y: 1 + (.014 * np.sin(2 * t + ph[0])[None] + .009 * np.sin(5 * t + ph[1])[None] + .006 * np.sin(9 * t + ph[3])[None]) * np.clip(1.6 - y / H * 1.7, 0, 1)
        loft(q, "stands", "cast", prof, at, None, a, 90, wave=lambda t, y: wave(t, y[:, None]), scale=r * .95)
        turned(q, "stands", "cast", [(r * .975, H - .115), (r * .955, H - .092)], at, 90)
        turned(q, "stands", "cut", [(r * .955, H - .092), (r - .003, H - .084), (r, H - .078), (r, H - .014), (r - .010, H)], at, 90)
        top(q, "stands", "cut", r - .010, H, at, None, 0, 90, rings=2)
        hold = size[s["id"]].get("hold")
        if hold:
            e, b = hold["lift"], rad(hold["tilt"])
            inward = np.array([-math.sin(a), 0, math.cos(a)])
            axis = inward * math.sin(b) + np.array([0, math.cos(b), 0])
            c = np.array([s["x"], H + e, s["z"]])
            turned(q, "stands", "cast", [(.062, -.004), (.058, .006), (.022, .016), (.014, .030)], (s["x"], H, s["z"]), 16)
            tube(q, "stands", "cast", np.array([[s["x"], H + .02, s["z"]], [s["x"], H + e * .6, s["z"]], c - axis * .012]), .012, 8, up=inward)
            spun(q, "stands", "cast", [(.010, -.024), (.050, -.012), (.052, -.004)], c, axis, 20)
            disc(q, "stands", "cast", .052, c - axis * .004, axis, 20)
            out[s["id"]] = {"top": round(H + e, 3), "turn": round(-math.degrees(a) % 360, 2), "tilt": {"by": hold["tilt"], "to": "front"}}
        else:
            out[s["id"]] = {"top": H, "turn": round(-math.degrees(a) % 360, 2)}
    return out


BELL_LAMPS = []


def bells():
    """Three octaves of twenty-two steps: 67 bells, each smaller by the 22nd root of two, hung on one ring of iron."""
    D = 1.20 * 2 ** (-np.arange(67) / 22)
    gap = (TAU * R.R_BELLS - D.sum() - .5) / 67
    x = np.r_[0, np.cumsum(D[:-1] / 2 + D[1:] / 2 + gap)] + D[0] / 2 + .25
    az = math.pi + x / R.R_BELLS
    y0 = 6.62
    a = RING
    g = np.radians(np.linspace(180, -180, 6))
    sweep("hanger", "cast", np.stack([R.R_BELLS + .030 * np.cos(g), y0 + .030 * np.sin(g)], 1), a, fit("cast", R.R_BELLS), n=np.stack([np.cos(g), np.sin(g)], 1), pieces=12)
    yv = float(np.interp(R.R_BELLS, R._p[R._i:, 0][::-1], R._p[R._i:, 1][::-1]))
    for i in range(24):
        w = (i + .5) * TAU / 24
        c = P3(R.R_BELLS, w, y0)
        u = np.array([math.cos(w), 0, math.sin(w)])
        tube(q, "hanger", "cast", np.array([c - [0, .045, 0], c + [0, yv - y0 + .03, 0]]), .020, 6, up=u)
        turned(q, "hanger", "cast", [(.052, -.050), (.040, .070)], c, 6)
    want = [t + d for t in R.AZ for d in (-rad(5.5), rad(5.5))] + [0, math.pi - .035, rad(60), rad(120), rad(240), rad(300)]
    pick = {int(np.argmin(np.abs((az - w + math.pi) % TAU - math.pi))) for w in want}
    for i, (d, w) in enumerate(zip(D, az)):
        r = d / 2
        h = d * .80
        n = int(np.clip(8 + d * 11, 10, 20))
        n += n % 2
        c = P3(R.R_BELLS, w, y0 - .070 - .16 * d - h)
        out = np.array([(1.0, 0), (.985, .05), (.82, .25), (.71, .62), (.63, 1.15), (.48, 1.46), (.10, 1.60)]) * r
        if d < .5:
            out = out[[0, 1, 2, 4, 5, 6]]
        inn = np.array([(1.0, 0), (.86, .09), (.60, .72), (0, 1.48)]) * r
        turned(q, "bells", "cast", out[1:-1], c, n)
        turned(q, "bells", "kansa", out[:2], c, n)
        turned(q, "bells", "kansa" if i in pick else "cast", inn, c, n, outward=False)
        if d > .55:
            turned(q, "bells", "kansa", bead(1.15 * r, .630 * r, .020 * d + .004, 3), c, n)
        k = .040 + .055 * d
        t = np.linspace(0, TAU, 6)
        o = c + [0, 1.58 * r, 0]
        top_ = y0 + .045
        mid = (o[1] + top_) / 2
        rr = np.array([math.sin(w), 0, -math.cos(w)])
        tube(q, "loops", "kansa", np.array([o[0], mid, o[2]]) + np.cos(t)[:, None] * rr * max(k, .045) + np.sin(t)[:, None] * np.array([0, (top_ - o[1]) / 2 + .010, 0]), .007 + .011 * d, 4 if d > .6 else 3, closed=True, up=np.array([math.cos(w), 0, math.sin(w)]))
        if i in pick:
            b = max(.036, .11 * d)
            y = c[1] + max(.05, .16 * d)
            tube(q, "clappers", "cast", np.array([[c[0], y, c[2]], [c[0], c[1] + 1.46 * r, c[2]]]), .006 + .008 * d, 5, up=rr)
            v = np.linspace(0, math.pi, 6)
            turned(q, "clappers", "lampglow", np.stack([b * np.sin(v), -b * 1.25 * np.cos(v)], 1), (c[0], y, c[2]), 10)
            BELL_LAMPS.append((w, np.array([c[0], y - b * 1.3, c[2]]), d))
        elif d > .42:
            b = .075 * d
            y = c[1] + .03 * d
            tube(q, "clappers", "cast", np.array([[c[0], y, c[2]], [c[0], c[1] + 1.46 * r, c[2]]]), .012 * d, 4, up=rr)
            v = np.linspace(0, math.pi, 4)
            turned(q, "clappers", "cast", np.stack([b * np.sin(v), -b * 1.3 * np.cos(v)], 1), (c[0], y, c[2]), 6)
    size = R.tops()
    for w, p, d in BELL_LAMPS:
        j = int(np.argmin([abs((w - t + math.pi) % TAU - math.pi) for t in R.AZ]))
        if abs((w - R.AZ[j] + math.pi) % TAU - math.pi) < rad(12):
            s = R.STANDS[j]
            to = [s["x"], middle(size[s["id"]]), s["z"]]
            light("bells", "SPOT", p, to, 26 * float(np.sum((p - to) ** 2)), WARM, size=.05, wide=44, blend=.8)
            light("bells", "SPOT", p, P3(21.3, w, 1.9), 620, WARM, size=.12, wide=120, blend=1.0)
        else:
            if min(abs(w % math.pi), math.pi - w % math.pi) > .3:
                light("bells", "SPOT", p, P3(21.3, w, .9), 1000, WARM, size=.12, wide=130, blend=1.0)
            else:
                light("bells", "SPOT", p, [p[0] * 1.1, 0, p[2] * 1.1], 420, WARM, size=.05, wide=96, blend=1.0)
    print(len(BELL_LAMPS), "bells with a light; gap", round(gap, 3), "deepest", D[0], "highest", round(float(D[-1]), 3))


from skins import GONGS as SHEET, MARKED, REACH, STATES
SIDE = rad(9.2)
LAMP_Y = 3.05


def gongs():
    total = 0
    ref = 21.2
    for j, a0 in enumerate(R.AZ):
        rng = np.random.default_rng(100 + j)
        done = []
        plan = [(rng.uniform(-.5, .5), rng.uniform(2.75, 3.1), rng.uniform(1.00, 1.12), 0)]
        for r, m, kind in ((.72, 2, 1), (.50, 3, 2), (.37, 1, 3), (.27, 3, 4), (.21, 3, 5), (.25, 2, 6)):
            tries = 0
            got = 0
            while got < m and tries < 500:
                tries += 1
                rr = r * rng.uniform(.86, 1.12)
                x = rng.normal(0, 1.9)
                y = rng.uniform(.62 + rr, 4.36 - rr) if kind < 6 else rng.uniform(4.56 + rr, 5.35)
                if abs(x) > 4.4 or (abs(abs(x) - SIDE * ref) < rr + .22 and abs(y - LAMP_Y) < rr + .34):
                    continue
                gap = [math.hypot(x - X, y - Y) - rr - Q for X, Y, Q, _ in plan]
                deep = min(gap)
                if deep < -.50 * rr or deep > (-.02 + .02 * got if kind < 4 else .10 if kind < 6 else .45):
                    continue
                if sum(v < -.02 for v in gap) > 2:
                    continue
                plan.append((x, y, rr, kind))
                got += 1
        used = {}
        for x, y, r, kind in plan:
            under = [z + .045 * Q for X, Y, Q, z in done if math.hypot(x - X, y - Y) < Q + r - .01]
            lift = max([.012 + r * r / (2 * ref) + (r * r / 9 if y > 3 else 0) + edge(r) + .015] + [z + edge(r) + .025 + .030 * r for z in under])
            if lift > .45:
                continue
            done.append((x, y, r, lift + .05 * r))
            plate(a0 + x / ref, y, r, lift, kind, rng, choose(j, kind, y - r, used))
            total += 1
    print(total, "gongs")


edge = lambda r: .020 + .10 * r


NEARBY = 3.55


FITS = {0: (0, 7), 1: (7, 8, 1, 0), 2: (2, 9, 8, 1), 3: (4, 10, 3, 9, 11, 2), 4: (12, 3, 11, 5, 10, 4, 6, 13), 5: (5, 13, 4, 6, 12, 11), 6: (6, 4, 13, 11)}


def choose(j, kind, low, used):
    """The drawing whose state this wall has least of; finger marks only within reach."""
    if kind == 0:
        k = (0, 0, 7, 0, 7, 7)[j]
    elif kind == 1 and j == 1:
        k = 1 if low < 1 else 7
    else:
        can = [d for d in FITS[kind] if d not in MARKED or low < REACH]
        s = 0 if kind == 1 else j % len(can)
        k = min(can[s:] + can[:s], key=lambda d: used.get(STATES[d], 0) + .5 * used.get(d, 0))
    used[STATES[k]] = used.get(STATES[k], 0) + 1
    used[k] = used.get(k, 0) + 1
    return k


def plate(a, y, r, lift, kind, rng, which):
    """A gong: a level face, a boss standing up from it, an edge turned back. Within reach the rim has 90 sides, 4 degrees each."""
    s = R.s_wall(y)
    p = R.at_s(np.array([s - .02, s, s + .02]))
    t = unit(p[2] - p[0])
    n2 = np.array([-t[1], t[0]])
    n = np.array([n2[0] * math.sin(a), n2[1], -n2[0] * math.cos(a)])
    c = P3(p[1][0], a, p[1][1]) + n * lift
    up = np.array([t[0] * math.sin(a), t[1], -t[0] * math.cos(a)])
    side = np.cross(up, n)
    tilt = rng.uniform(-1, 1, 2) * min(.085, .036 / r)
    z = unit(n + side * tilt[0] + up * tilt[1])
    x = unit(np.cross(up, z))
    yy = np.cross(z, x)
    near = y - r < NEARBY
    u, v, R0 = SHEET[which]
    turn = rng.uniform(-.09, .09) if kind < 2 else rng.uniform(-.30, .30)
    chart = f"gong {a:.4f} {y:.4f}"
    arm = lambda g: np.cos(g)[:, None] * x + np.sin(g)[:, None] * yy
    slope = lambda x0, z0, x1, z1: unit(np.array([z0 - z1, x1 - x0]))

    def face(m, b, only):
        """Boss with b sides, rim with m = b * k sides, no corner in the middle of an edge."""
        gb, gm = np.arange(b) * TAU / b, np.arange(m) * TAU / m
        n1, n2_, n3 = slope(0, .165, .13, .118), slope(.13, .118, .20, .024), slope(.20, .024, 1, .004)
        rows = [(np.zeros(1), 0, .165, 0, np.array([0, 1.0])), (gb, .13, .118, .155, unit(n1 + n2_)), (gb, .20, .024, .235, n2_), (gb, .20, .024, .235, n3), (gm, 1.0, .004, .985, n3)]
        P = np.concatenate([c + arm(g) * q_ * r + z * h * r for g, q_, h, _, _ in rows])
        N_ = np.concatenate([arm(g) * k[0] + z * k[1] for g, _, _, _, k in rows])
        T = np.concatenate([np.stack([u + w * R0 * np.cos(g + turn), v + w * R0 * np.sin(g + turn)], -1) for g, _, _, w, _ in rows])
        i, j = np.arange(b), (np.arange(b) + 1) % b
        A, B, C_, E = 1, 1 + b, 1 + 2 * b, 1 + 3 * b
        I = [np.stack([0 * i, A + i, A + j], 1), np.stack([A + i, B + i, B + j], 1), np.stack([A + i, B + j, A + j], 1)]
        k = m // b
        half = k // 2
        for e in range(k):
            I.append(np.stack([C_ + (i if e < half else j), E + (i * k + e) % m, E + (i * k + e + 1) % m], 1))
        I.append(np.stack([C_ + i, E + (i * k + half) % m, C_ + j], 1))
        q.add("gongs", "gongs", P, N_, T, np.concatenate(I), chart=chart, only=only)

    if near:
        face(90, 30 if kind == 0 else 18, "near")
        g = np.linspace(0, TAU, 91)
        e = arm(g)
        G = np.stack([c + e * r + z * .004 * r, c + e * r * .985 - z * edge(r)])
        q.add("gongs", "cast", G, np.broadcast_to(e, G.shape), np.stack([np.repeat(g[None] * r, 2, 0), np.repeat(np.array([[0], [edge(r)]]), 91, 1)], -1), faces(2, 91), only="near")
    else:
        face(*((48, 16) if y - r < 4.55 else (24, 8)), "near")
    face(12, 6, "far")
    if kind < 2:
        peg = c + yy * (r + .13 + .05 * r) - z * .01
        spun(q, "cords", "cast", [(.020, -lift - .02), (.020, .045), (.027, .055), (0, .062)], peg, z, 8)
        for sg in (-1, 1):
            g0 = math.pi / 2 + sg * .24 - turn
            h = c + (math.cos(g0) * x + math.sin(g0) * yy) * r * .955 + z * (.006 * r + .004)
            tube(q, "cords", "cast", np.array([h - (peg - h) * .02, peg + z * .03]), .0065, 4, up=x)


def arm_(wall_, at, to):
    """A wall lamp: a forged arm and a small gong turned to the work, its hollow glowing."""
    d = unit(to - at)
    c = np.array([wall_, wall_ + (at - wall_) * .45 + [0, .15, 0], wall_ + (at - wall_) * .85 + [0, .14, 0], at - d * .05])
    tube(q, "brackets", "cast", c, .015, 6, up=unit(np.cross(at - wall_, [0, 1, 0])))
    spun(q, "brackets", "cast", [(.066, .0), (.060, .022), (.018, .040)], wall_, at - wall_, 12)
    spun(q, "brackets", "cast", [(.012, -.068), (.050, -.050), (.094, .010), (.110, .085)], at, d, 12)
    spun(q, "brackets", "kansa", [(.110, .085), (.100, .070), (.076, .030)], at, d, 12, inside=True)
    disc(q, "brackets", "lampglow", .080, at + d * .032, d, 12)
    return at + d * .10


def lamps():
    size = R.tops()
    for s, a in zip(R.STANDS, R.AZ):
        to = np.array([s["x"], middle(size[s["id"]]), s["z"]])
        for sg in (-1, 1):
            w = a + sg * SIDE
            r = float(np.interp(LAMP_Y, R._p[:R._i, 1], R._p[:R._i, 0]))
            p = arm_(P3(r + .01, w, LAMP_Y), P3(r - .42, w, LAMP_Y - .02), to)
            light("work", "SPOT", p, to, 9 * float(np.sum((p - to) ** 2)), (1, .88, .72), size=.068, wide=46, blend=.7)
    e = math.asin((FRONT + .16) / 21.4)
    for k in range(2):
        for sg in (-1, 1):
            bowl(P3(21.25, k * math.pi + sg * (e + .012), R.KERB[2]), 1.6)


NEAR = [("wall", 1e-6), ("vault", 1e-6), ("lotus", 1e-6), ("bow", .0022), ("rim", .001), ("floor", 1e-6), ("gongs", 1e-6), ("bells", 1e-6), ("loops", 1e-6), ("clappers", 1e-6), ("sill", 1e-6), ("slot", 1e-6), ("pit", 1e-6), ("parapet", .0022), ("rail", .0015), ("cordons", 1e-6), ("kerb", .002), ("seam", 1e-6), ("stands", .0025), ("hanger", 1e-6), ("cords", 1e-6), ("mouth", .001), ("runners", .003)]
FAR = [("wall", .006), ("vault", .030), ("lotus", .030), ("bow", .030), ("rim", .012), ("floor", .02), ("gongs", .018), ("bells", .030), ("cordons", .03), ("rail", .012), ("stands", .020), ("mouth", .012), ("sill", 1e-6), ("doors", .02), ("hanger", .03), ("kerb", .025), ("seam", .02), ("runners", .02)]
DENSE = [("floor", 26), ("lotus", 16), ("wall", 18), ("vault", 13), ("bow", 20), ("doors", 20), ("stands", 40), ("gongs", 18), ("bells", 13), ("parapet", 14), ("rail", 18), ("kerb", 16), ("sill", 34), ("mouth", 20), ("runners", 14), ("cordons", 12), ("hanger", 8), ("loops", 8), ("clappers", 12), ("cords", 8), ("slot", 8), ("pit", 8), ("seam", 8), ("rim", 16), ("bowls", 24), ("posts", 28), ("brackets", 20)]
SKIP = ("loops", "clappers", "cords", "slot", "pit", "parapet", "bowls", "posts", "brackets", "hanger")


def room(tops):
    names = sorted({s for _, s in q.p})
    skins = {}
    r3 = lambda v: [round(float(x), 3) for x in v]
    beams = [dict(R.FIRE_BEAM)]
    for l in lights:
        if l["name"] == "seam":
            if not l["mid"]:
                continue
            l = l | dict(power=l["power"] * 5, size=[TAU * 21.4 / 24 * .96, .09])
        b = {"at": r3(l["at"]), "to": r3(l["to"]), "power": [round(l["power"] * c, 3) for c in l["colour"]]}
        b |= {"cone": l["wide"], "blend": l["blend"]} if l["kind"] == "SPOT" else {"size": r3(l["size"]), "spread": l["spread"]}
        beams.append(b)
    a = 21.5
    prof = [[21.4, 0], [20.9, 4.0], [17.5, 7.5], [10.6, 7.6], [10.5, 8.4]]
    out = {
        "id": "round", "covers": ["round"],
        "skins": {k: SK[k] for k in names},
        "captures": [{"file": "cap-1.npy", "at": [0, 1.75, 14.0], "turns": [0, 0]}],
        "hull": {"axis": [0, 0], "profile": prof},
        "lamps": [{"at": r3(p), "size": round(.22 * d, 3), "kind": "lantern"} for _, p, d in BELL_LAMPS] + [{"at": r3(f[:3]), "size": .05, "power": .5, "kind": "flame"} for f in flames],
        "flames": "flames.npy",
        "stands": tops,
        "beams": beams, "moves": {}, "open": True,
        "known": ["open: the shaft goes up through the middle, and the neighbours are not in this file; make/gaps.mjs checks the gaps with them in place"],
    }
    d = R.ROOMS / "round"
    (d / "room.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    np.save(d / "flames.npy", np.array(flames, np.float32))
    shape = R.BELLS / "shapes/round"
    shape.mkdir(parents=True, exist_ok=True)
    (shape / "info.json").write_text(json.dumps(dict(centre=[0, 0], lights=lights, flames=flames, tops=tops)), encoding="utf-8")
    print("room.json", len(beams), "beams", len(flames), "flames", len(BELL_LAMPS), "bell lamps")


if __name__ == "__main__":
    wall()
    vault()
    floors()
    runners()
    mouth()
    parapet()
    tops = risers()
    bells()
    gongs()
    lamps()
    light("cool", "AREA", (0, 16.6, 0), (0, 0, 0), .42 * math.pi * math.pi * 4.3 ** 2, COOL, size=[8.6, 8.6], spread=180)
    room(tops)
    if "json" not in sys.argv:
        web.export("round", q, NEAR, FAR, DENSE, size=4096, skip_far=SKIP, turn=32)
        for f in ("room.glb", "far.glb"):
            (R.ROOMS / "round" / f).write_bytes((R.BELLS / "shapes/round/next" / f).read_bytes())
