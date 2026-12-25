"""The ring of lamps: all shapes. Writes shapes/lamp/info.json, next/room.glb, flames.npy."""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np

import place
import web
from form import *
from parts import TAU, almond, bead, curve, disc, knee, loft, scallop, sheet, soft, spun, square, top, torus, tube, unit, way
from parts import turned as lathe
from solid import Parts, faces, normals

q = Parts()
FLAMES, POWER, TOPS, SEATS = [], [], {}, []
RNG = np.random.default_rng(20)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
wave = lambda a, k=0: .5 * np.sin(np.radians(a) * 7 + 1.3 + k) + .3 * np.sin(np.radians(a) * 13 + 4.1 * k) + .2 * np.sin(np.radians(a) * 23 + 2.2 + k * 1.7)


def turned(p, name, skin, prof, C, n=24, **k):
    """turned on the lathe; runs of like thickness get coordinates of their own, so that nothing is pulled long"""
    t = Parts()
    lathe(t, name, skin, prof, C, n, **k)
    for rows in t.p.values():
        for P, N, T, I in rows:
            nr = len(P) // (n + 1)
            if nr * (n + 1) != len(P):
                p.add(name, skin, P, N, T, I)
                continue
            P, N, T = (v.reshape(nr, n + 1, -1) for v in (P, N, T))
            arc = np.linalg.norm(np.diff(P, axis=1), axis=2).sum(1)
            i = 0
            while i < nr - 1:
                j = i + 1
                while j < nr - 1 and arc[i:j + 2].max() < 2.2 * max(arc[i:j + 2].min(), .004):
                    j += 1
                u = T[i:j + 1].copy()
                wide_ = u[..., 0].max() - u[..., 0].min()
                u[..., 0] *= arc[i:j + 1].mean() / max(wide_, 1e-6)
                p.add(name, skin, P[i:j + 1], N[i:j + 1], u, faces(j - i + 1, n + 1))
                i = j


def pol(r, a, y):
    r, a, y = np.broadcast_arrays(np.asarray(r, float), np.radians(np.asarray(a, float)), np.asarray(y, float))
    return np.stack([r * np.sin(a), FLOOR + y, -r * np.cos(a)], -1)


def out(a):
    a = np.radians(np.asarray(a, float))
    return np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)


def along(a):
    a = np.radians(np.asarray(a, float))
    return np.stack([np.cos(a), 0 * a, np.sin(a)], -1)


def net(name, skin, P, T, ref, chart=None, N=None, L=None):
    P = np.asarray(P, float)
    if N is None:
        N = normals(P)
        if P.shape[1] > 3 and np.abs(P[:, 0] - P[:, -1]).max() < 1e-6:
            N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
        ref = np.broadcast_to(np.asarray(ref, float), P.shape)
        N = N * np.where((N * ref).sum(-1, keepdims=True) < 0, -1.0, 1.0)
    q.add(name, skin, P, N, T, faces(*P.shape[:2]), chart=chart, L=L)


def fire(p, h, power=1.0):
    FLAMES.append([*map(float, p), float(h)])
    POWER.append(float(power))


class Thing:
    def __init__(self, make):
        self.p = Parts()
        self.wicks = make(self.p)

    def put(self, name, at_, turn=0.0, k=1.0, skins=None, lean=0.0):
        c, s = math.cos(turn), math.sin(turn)
        R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]) @ np.array([[1, 0, 0], [0, math.cos(lean), -math.sin(lean)], [0, math.sin(lean), math.cos(lean)]])
        o = np.asarray(at_, float)
        for (_, skin), rows in self.p.p.items():
            for (P, N, T, I), m in zip(rows, self.p.m[(_, skin)]):
                g = m["grid"]
                f = lambda v, w: v.reshape(*g, w) if g else v
                q.add(name, (skins or {}).get(skin, skin), f(P @ R.T * k + o, 3), f(N @ R.T, 3), f(T * k, 2), I)
        return [np.array(w) @ R.T * k + o for w in self.wicks]


def diya(sides, rows):
    def make(p):
        a = np.linspace(0, TAU, sides + 1)
        lip = 1 + .42 * np.exp(-(((a + math.pi) % TAU - math.pi) / .50) ** 2)
        for (r0, y0, k0), (r1, y1, k1), skin in rows:
            P = np.stack([np.stack([r * (1 + (lip - 1) * k) * np.sin(a), np.full(len(a), y) + .010 * (lip - 1) * k, -r * (1 + (lip - 1) * k) * np.cos(a)], -1) for r, y, k in ((r0, y0, k0), (r1, y1, k1))])
            e = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
            up = r1 < r0
            ref = np.broadcast_to([0, 1.0, 0], P.shape) if up else e[None] + [0, -.35, 0]
            N = normals(P)
            N *= np.where((N * ref).sum(-1, keepdims=True) < 0, -1.0, 1.0)
            p.add("d", skin, P, N, np.stack([P[..., 0], P[..., 1] - P[..., 2]], -1) if up else np.stack([np.repeat((a * (r0 + r1) / 2)[None], 2, 0), np.repeat(np.array([[0], [math.hypot(r1 - r0, y1 - y0)]]), len(a), 1)], -1), faces(*P.shape[:2]))
        return [(0, .046, -.062)]
    return make


SMALL = Thing(diya(7, [((.022, -.002, 0), (.050, .040, 1), "bright"), ((.050, .040, 1), (.012, .018, .3), "old")]))
BOWL = Thing(diya(12, [((.030, -.004, 0), (.020, .012, 0), "bright"), ((.020, .012, 0), (.050, .036, .9), "bright"), ((.050, .036, .9), (.052, .044, 1), "bright"), ((.052, .044, 1), (.010, .020, .3), "old")]))
LOOK = {"burn": {}, "low": {"bright": "old"}, "out": {"bright": "old"}, "new": {}}


def light(name, p, turn, k, state, thing=None, high=.074):
    """a bowl on its foot; turn: the way the spout looks, 0 = north"""
    if state == "gone":
        return
    old = state in ("out", "low") or (state == "burn" and RNG.random() < .38)
    w = (thing or SMALL).put(name, p, turn, k, {"bright": "old"} if old else None)[0]
    if state in ("burn", "low"):
        fire(w, high * (.8 + .2 * k) * (RNG.uniform(.80, 1.22) if state == "burn" else RNG.uniform(.34, .52)))


def anew(was, own, *lamp):
    """a lamp with chances of its own; the common ones move on as they did for the state it had before"""
    global RNG
    RNG.random({"burn": 2, "low": 1}.get(was, 0))
    kept, RNG = RNG, np.random.default_rng(own)
    light(*lamp)
    RNG = kept


RINGS = [10.58, 12.2, 13.75, 14.75, 15.45, 16.1, 16.7, 17.3, 17.85, 18.4, 18.95, 19.55, 20.2, 20.9, 21.75, 22.72]
HEIGHT = [7.62, 7.50, 7.36] + [float(roof((a + b) / 2)) for a, b in zip(RINGS[3:-1], RINGS[4:])]
HEIGHT[-1] = 2.84


def ceiling(r):
    r = np.asarray(r, float)
    return np.array(HEIGHT)[np.clip(np.searchsorted(RINGS, r, side="right") - 1, 0, len(HEIGHT) - 1)]


def vault():
    ref = 16.0
    s = 0.0
    for i, h in enumerate(HEIGHT):
        r0, r1 = RINGS[i], RINGS[i + 1]
        last = i == len(HEIGHT) - 1
        prof = [(r0 + (.035 if i else 0), h)]
        if r1 - r0 > 1.2:
            prof.append(((r0 + r1) / 2, h + .02))
        if last:
            prof.append((r1, h))
        else:
            prof += [(r1 - .01, h + .012)]
            d = h - HEIGHT[i + 1]
            n = HEIGHT[i + 1]
            prof += [(r1, n + min(.075, d * .55)), (r1 - .030, n + min(.045, d * .33)), (r1 - .022, n + .010), (r1 + .035, n)]
        prof = np.array(prof)
        v = s + np.r_[0, np.cumsum(np.hypot(*np.diff(prof, axis=0).T))]
        s = v[-1]
        spans = [(m - 180 / 13, m + 180 / 13, 8) for m in (0, 180)] if last else [(k * 45, k * 45 + 45, 13) for k in range(8)]
        for a0, a1, n in spans:
            a = np.linspace(a0, a1, n + 1)
            y = prof[:, 1:] + .013 * wave(a, i * .9)[None]
            if i == 0:
                y[0] = prof[0, 1]
            r = prof[:, :1] + .010 * wave(a, i * 1.7 + 3)[None]
            if not last:
                y[-1] = prof[-1, 1] + .013 * wave(a, (i + 1) * .9)
                r[-1] = prof[-1, 0] + .010 * wave(a, (i + 1) * 1.7 + 3)
            P = pol(r, a[None], y)
            T = np.stack([np.repeat((np.radians(a) * ref)[None], len(prof), 0), np.repeat(v[:, None], len(a), 1)], -1)
            t = np.gradient(prof, axis=0)
            net("vault", "vault", P, T, t[:, 1, None, None] * out(a)[None] - t[:, 0, None, None] * np.array([0, 1.0, 0]))
    return s


def ragged(a):
    return GUTTER[0] + .030 * wave(a * 5.1, 2) + .018 * np.sin(np.radians(a) * 171)


def floors():
    ref = 16.0
    def piece(a, rows, dip=None, chart=None):
        R = np.stack([np.broadcast_to(r(a) if callable(r) else r, a.shape) for r, _ in rows])
        Y = np.stack([np.full(a.shape, y) for _, y in rows])
        T = np.stack([np.repeat((np.radians(a) * ref)[None], len(rows), 0), R - 10], -1)
        P = pol(R, a, Y)
        N = np.zeros_like(P)
        N[..., 1] = 1
        for i, (r, y) in enumerate(rows):
            if y < -.03:
                N[i] = out(a) * .8 + [0, .6, 0]
        q.add("floor", "floor", P, unit(N), T, faces(*P.shape[:2]), chart=chart)
    mid = [11.13, 12.5, 14.0, 15.55, 17.05, 18.55, 19.9]
    for s in (0, 180):
        for b in range(4):
            a = np.linspace(SIDE + b * SEG, SIDE + (b + 1) * SEG, 33) + s
            piece(a, [(10.60, 0), (11.13, 0)] + [(r, 0) for r in mid[1:]] + [(lambda a: ragged(a) - .02, 0), (ragged, -.012), (lambda a: ragged(a) + .012, -.05)])
        w = np.r_[-SIDE, -HALL, np.linspace(-8.9, 8.9, 9), HALL, SIDE] + s
        piece(w, [(11.06, -.032), (11.13, 0)] + [(r, 0) for r in mid[1:]] + [(21.0, 0), (22.68, 0)])
        for sg in (-1, 1):
            piece(np.array([-SIDE, -8.9] if sg < 0 else [8.9, SIDE]) + s, [(10.60, 0), (11.06, 0), (11.13, 0)])
        d = deg(math.asin(1.62 / 22.7))
        piece(np.linspace(-d, d, 5) + s, [(22.68, 0), (24.06, 0)])
        for b in range(4):
            a = np.linspace(SIDE + b * SEG, SIDE + (b + 1) * SEG, 29) + s
            R = np.stack([ragged(a) - .05, np.full(len(a), 21.13), np.full(len(a), 21.62)])
            P = pol(R, a, -.016)
            N = np.zeros_like(P)
            N[..., 1] = 1
            q.add("gutter", "oil", P, N, np.stack([np.repeat((np.radians(a) * 21)[None], 3, 0), R - 20.5], -1), faces(*P.shape[:2]))
    for k, (a, r, size) in enumerate(((49, 20.72, .34), (78, 20.80, .26), (93.5, 20.55, .42), (121, 20.70, .30), (133, 20.75, .22), (152, 20.2, .20), (232, 20.74, .28), (263, 20.70, .36), (289, 20.78, .24), (314, 20.72, .30), (90.8, 18.55, .15))):
        g = np.linspace(0, TAU, 25)
        shape = 1 + .20 * np.sin(2 * g + k) + .13 * np.sin(3 * g + 2.1 * k) + .06 * np.sin(5 * g + k * 1.3)
        shape[-1] = shape[0]
        c = pol(r, a, 0.0)
        rows = [(0.0, .0062), (.72, .0060), (.95, .0045), (1.05, -.006)]
        P = np.stack([c + (np.sin(g) * f * size * shape * 1.35)[:, None] * along(a) + (np.cos(g) * f * size * shape * .72)[:, None] * out(a) + [0, y, 0] for f, y in rows])
        N = np.stack([np.stack([0 * g, 0 * g + 1, 0 * g], -1)] * 3 + [unit(np.sin(g)[:, None] * along(a) + np.cos(g)[:, None] * out(a) + [0, .7, 0])])
        q.add("puddle", "oil", P, N, np.stack([P[..., 0], P[..., 2]], -1), faces(*P.shape[:2]))


def wall_point(side0, k, u, v, lift=0.0):
    a = side0 + deg(np.asarray(u, float) / R_OUT)
    return pol(R_OUT - place.off(k, u, v) - lift, a, v)


def deg(x):
    return np.degrees(x)


def outer():
    global RNG
    kept = RNG
    for side, k, a0 in place.order():
        apart = side == "west" or k == 2
        RNG = np.random.default_rng(700 + k + 10 * (side == "east")) if apart else kept
        high = .092 if apart else .074
        u = np.linspace(0, SEG_LONG, 53)
        v = np.r_[-.08, 0, .12, .32, np.linspace(.62, 2.70, 8), WALL_HIGH]
        U, V = np.meshgrid(u, v)
        P = wall_point(a0, k, U, V)
        net("wall", f"wall{k}", P, np.stack([U, V + .10], -1), -out(a0 + deg(u / R_OUT)))
        w = np.array([-.055, -.046, .046, .055])
        rows = np.linspace(-.05, WALL_HIGH, 5)
        lift = np.array([-.03, .016, .016, -.03])
        base = np.array([max(place.off(k, 0.0, y), .11) for y in rows])
        P = np.stack([pol(R_OUT - b - lift, a0 + deg(w / R_OUT), y) for b, y in zip(base, rows)])
        net("straps", f"wall{k}", P, np.stack([np.repeat(np.cumsum([0, .05, .092, .05])[None], len(rows), 0), np.repeat(rows[:, None] + .10, 4, 1)], -1), -out(a0), N=np.broadcast_to(np.stack([unit(-out(a0) + along(a0) * e) for e in (-.8, 0, 0, .8)]), P.shape))
        for u0, u1, y, sag in place.SHELVES[k][0]:
            n = max(4, int((u1 - u0) / .62))
            uu = np.linspace(u0, u1, n + 1)
            yy = y - sag * np.sin(np.pi * (uu - u0) / (u1 - u0))
            aa = a0 + deg(uu / R_OUT)
            o = place.off(k, uu, yy)
            prof = [(-.03, .006), (.112, .006), (.118, 0), (.118, -.018), (.108, -.024), (-.03, -.030)]
            P = np.stack([pol(R_OUT - o - d, aa, yy + h) for d, h in prof])
            s = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(prof), axis=0).T))]
            ref = np.stack([np.array([0, 1.0, 0]) + 0 * out(aa), -out(aa) * .2 + [0, 1, 0], -out(aa) + [0, .2, 0], -out(aa) - [0, .3, 0], -out(aa) * .3 - [0, 1, 0], np.array([0, -1.0, 0]) + 0 * out(aa)])
            net("shelves", "iron", P, np.stack([np.repeat(uu[None], len(prof), 0), np.repeat(s[:, None], n + 1, 1)], -1), ref, N=unit(ref))
            for i, e in ((0, -1), (-1, 1)):
                c = P[:, i]
                q.add("shelves", "iron", np.stack([c[[0, 1, 2]], c[[5, 4, 3]]]), np.broadcast_to(along(aa[i]) * e, (2, 3, 3)), np.stack([np.array([[0, .14, .15]] * 2), np.array([[.04] * 3, [0] * 3])], -1), faces(2, 3))
        for s, state in zip(place.SPOTS[k], place.states(side, k)):
            a = a0 + deg(s["u"] / R_OUT)
            o = float(place.off(k, s["u"], s["v"]))
            if s["shelf"] < 0:
                c = pol(R_OUT - o - .150, a, s["v"])
                w = pol(R_OUT - o + .01, a, s["v"] - .10)
                tube(q, "brackets", "iron", way([w, w * .55 + c * .45 + [0, -.045, 0], c + [0, -.012, 0]], 3), np.array([.012, .011, .010, .010, .009, .008, .008]), 6, up=along(a))
                spun(q, "brackets", "iron", [(.050, 0), (.046, .012), (.012, .018)], w, -out(a), 7)
                spun(q, "brackets", "iron", [(.012, -.018), (.056, -.006), (.060, .002), (.004, .004)], c, (0, 1, 0), 8)
                light("walllamps", c + [0, .006, 0], math.radians(a + 180), 1.5, state, BOWL, .092)
            else:
                light("walllamps", pol(R_OUT - o - .058, a, s["v"]), math.radians(a + 180 + RNG.uniform(-34, 34)), s["size"], state, None, high)

    RNG = kept
    RNG.random(564 + 129)


def lobes(w, spring, apex, n_lobes, sag, tip, n):
    b = ogee(w, spring, apex, tip)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(b, axis=0).T))]
    k = np.linspace(0, s[-1], n_lobes + 1)
    c = np.stack([np.interp(k, s, b[:, 0]), np.interp(k, s, b[:, 1])], 1)
    c[-1, 0] = 0
    o = []
    for p, e1 in zip(c[:-1], c[1:]):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        e = e1 - p
        o.append(p + e * t + np.array([e[1], -e[0]]) * sag / 2 * 4 * t * (1 - t))
    return np.concatenate(o + [c[-1:]])


def outline(kind, w, spring, apex, foot=0.0, rows=4):
    b = {"ogee": lambda: ogee(w, spring, apex, .30, 12), "tre": lambda: lobes(w, spring, apex, 3, .40, .26, 4), "five": lambda: lobes(w, spring, apex, 5, .36, .34, 4), "round": lambda: np.stack([w / 2 * np.cos(np.linspace(0, np.pi / 2, 11)), spring + (apex - spring) * np.sin(np.linspace(0, np.pi / 2, 11)) ** .92], 1)}[kind]()
    side = np.stack([np.full(rows, w / 2), np.linspace(foot, spring, rows + 1)[:-1]], 1)
    r = np.concatenate([side, b])
    return np.concatenate([r, (r[::-1] * [-1, 1])[1:]])


def spread(c, X, Y, foot=0.0, k=.45):
    """the outer edge for a curve: each point goes out from the middle to the frame, two of them into its corners"""
    m = np.array([0, foot + (c[:, 1].max() - foot) * k])
    d = c - m
    t = np.minimum(X / np.maximum(np.abs(d[:, 0]), 1e-9), np.where(d[:, 1] > 1e-9, (Y - m[1]) / np.maximum(d[:, 1], 1e-9), 1e9))
    o = m + d * t[:, None]
    low = c[:, 1] <= m[1]
    o[low] = np.stack([np.sign(c[low, 0]) * X, c[low, 1]], 1)
    for s in (-1, 1):
        i = int(np.argmin(np.hypot(o[:, 0] - s * X, o[:, 1] - Y)))
        o[i] = [s * X, Y]
    return o


def arch_front(name, skin, c, X, Y, put, ref, uv=lambda p: p, rows=(0, .5, 1), ys=None):
    o = spread(c, X, Y)
    if ys is not None:
        o[:, 1] = np.where(o[:, 1] >= Y - 1e-6, ys(o[:, 0]), o[:, 1])
    G = np.stack([c + (o - c) * t for t in rows])
    net(name, skin, put(G), uv(G), ref(G[..., 0]))


def soffit(name, skin, c, put, depth, ref, vv=None):
    l = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
    P = np.stack([put(c, d) for d in depth])
    T = np.stack([np.repeat((np.asarray(depth) - depth[0])[:, None], len(c), 1), np.repeat((l if vv is None else vv(l))[None], len(depth), 0)], -1)
    net(name, skin, P, T, ref(P))


def roll(name, skin, c, put, wide, high, off_=0.0, m=3):
    """a moulding that follows an opening"""
    t = np.gradient(c, axis=0)
    n = np.stack([t[:, 1], -t[:, 0]], 1)
    n = -n if n[0, 0] < 0 else n
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    mid = len(c) // 2
    n[mid] = [0, 1]
    g = np.linspace(0, np.pi, m + 1)
    rows, N = [], []
    for x in g:
        e = c + n * (off_ + wide * (1 - math.cos(x)) / 2)
        rows.append((e, high * math.sin(x) - .012))
    P = np.stack([put(e, -h) for e, h in rows])
    l = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
    s = np.r_[0, np.cumsum([math.hypot(rows[i + 1][0][0, 0] - rows[i][0][0, 0], rows[i + 1][1] - rows[i][1]) for i in range(m)])]
    core = np.stack([put(c + n * (off_ + wide / 2), .03)] * (m + 1))
    net(name, skin, P, np.stack([np.repeat(l[None], m + 1, 0), np.repeat(s[:, None], len(c), 1)], -1), P - core)


KINDS = ["ogee", "tre", "ogee", "round", "five", "ogee", "tre", "round", "ogee", "five", "tre", "ogee", "round", "tre", "ogee", "five", "ogee", "round", "tre", "ogee", "five", "ogee"]


def cylinder(a0, r):
    """drawing on a wall round the axis: x along, y up, d away from the axis"""
    return lambda G, d=0.0: pol(r + d, a0 + deg(np.asarray(G)[..., 0] / r), np.asarray(G)[..., 1])


def arcade():
    n = 0
    for s0 in (0, 180):
        for i, b in enumerate(INNER):
            a = b + s0
            kind = KINDS[n]
            w, spring, apex = 2.0, (1.95, 1.80, 2.05)[n % 3], (3.16, 3.02, 3.22, 3.10)[n % 4]
            c = outline(kind, w, spring, apex, rows=3)
            X = rad(PITCH) / 2 * R_PIER
            f = cylinder(a, R_PIER)
            arch_front("arcade", "pier", c, X, LEDGE + .02, f, lambda x: out(a + deg(x / R_PIER)), uv=lambda p: p + [n * 1.7, 0], rows=(0, .55, 1))
            back = lambda G, d=0.0: pol(R_PIER - d, a + deg(np.asarray(G)[..., 0] / R_PIER), np.asarray(G)[..., 1])
            l = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
            fold = lambda s: np.minimum(s, l[-1] - s) * 3.62 / (l[-1] / 2)
            mid = pol(12.0, a, 1.5)
            deep = np.array([0, .34, R_PIER - R_NICHE])
            P = np.stack([back(c, d) for d in deep])
            net("niches", "niche", P, np.stack([2.25 + np.repeat(deep[:, None], len(c), 1), np.repeat(fold(l)[None], 3, 0)], -1), mid - P, L=np.stack([np.repeat(deep[:, None], len(c), 1), np.repeat(l[None], 3, 0)], -1))
            m = np.array([0, 1.45])
            G = np.stack([m + (c - m) * t for t in (0, .5, 1)])
            G[0, :, 1] = 1.45
            flip = -1 if n % 2 else 1
            net("niches", "niche", back(G, R_PIER - R_NICHE), np.stack([1.1 + flip * G[..., 0], G[..., 1] + .04], -1), out(a))
            q.add("niches", "niche", np.stack([back(m[None], R_PIER - R_NICHE)[0], back(c[-1:], R_PIER - R_NICHE)[0], back(c[:1], R_PIER - R_NICHE)[0]])[None].repeat(1, 0).reshape(-1, 3), np.broadcast_to(out(a), (3, 3)), np.array([[1.1, 1.49], [1.1 - flip * w / 2, .04], [1.1 + flip * w / 2, .04]]), np.array([[0, 1, 2]]))
            roll("arches", "bright" if n % 5 == 2 else "old", c, back, .085, .040, .012)
            image(n, a, b)
            n += 1
        for j in range(12):
            a = SIDE + j * PITCH + s0
            wide = 1 if 0 < j < 11 else 0
            if not wide:
                continue
            foot = pol(R_PIER + .015, a, 0)
            h = LEDGE - .02
            prof = [(.150, 0), (.150, .10), (.112, .16), (.098, .22), (.086, h * .52), (.104, h * .54), (.104, h * .56), (.082, h * .58), (.074, h - .34), (.108, h - .27), (.082, h - .22), (.150, h - .04), (.150, h)]
            turned(q, "columns", "pier", prof, foot, 8, a0=math.radians(a - 90), share=.5)
            r = RNG.random()
            c = pol(R_PIER + .27, a, 1.98 + .10 * math.sin(j * 2.4 + s0))
            w = pol(R_PIER + .09, a, 1.80)
            tube(q, "brackets", "iron", way([w, (w + c) / 2 - [0, .05, 0], c - [0, .01, 0]], 3), .010, 6, up=along(a))
            spun(q, "brackets", "iron", [(.010, -.02), (.058, -.006), (.060, .002), (.004, .004)], c, (0, 1, 0), 8)
            if s0 == 0:
                light("pierlamps", c + [0, .006, 0], math.radians(a), 1.5, "burn" if r < .66 else "out", BOWL, .092)
            else:
                anew("burn" if r < .50 else "out", 1000 + j, "pierlamps", c + [0, .006, 0], math.radians(a), 1.5, "burn" if r < .82 else "out", BOWL, .105)


def upper():
    """ledge over the images, the wall over it, and the face towards the shaft"""
    long_, high_ = place.UPPER
    for s0 in (0, 180):
        a = np.linspace(SIDE - .3, 180 - SIDE + .3, 78) + s0
        a[0], a[-1] = SIDE - 1.2 + s0, 180 - SIDE + 1.2 + s0
        prof = [(12.44, LEDGE - .02), (12.60, LEDGE), (12.66, LEDGE + .05), (12.66, LEDGE + .11), (12.60, LEDGE + .15), (12.40, LEDGE + .155), (R_UPPER, LEDGE + .16)]
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(prof), axis=0).T))]
        P = np.stack([pol(r, a, y) for r, y in prof])
        ref = np.stack([out(a) * k + [0, m, 0] for k, m in ((0, -1), (.7, -.7), (1, -.3), (1, .3), (.6, .8), (0, 1), (0, 1))])
        net("ledge", "old", P, np.stack([np.repeat((np.radians(a) * 12.3)[None], len(prof), 0), np.repeat(s[:, None], len(a), 1)], -1), ref, N=unit(ref))
        v = np.r_[0, .5, 1.4, 2.6, 3.4, 7.68 - LEDGE - .15]
        T = np.radians(a - s0 - SIDE) * R_UPPER
        P = np.stack([pol(R_UPPER - .05 * math.sin(math.pi * y / 4) + .012 * wave(a, y), a, LEDGE + .15 + y) for y in v])
        net("upper", "upper", P, np.stack([np.repeat(T[None], len(v), 0), np.repeat(v[:, None], len(a), 1)], -1), out(a))
        rng = np.random.default_rng(8 + s0)
        for j in range(4):
            for sp in place.LEDGE_SPOTS:
                u = sp["u"] + j * long_
                if u > rad(180 - 2 * SIDE) * R_UPPER - .3:
                    continue
                b = SIDE + deg(u / R_UPPER) + s0
                x = rng.random()
                fate = lambda burn: "burn" if x < burn else "low" if x < .82 else "out" if x < .94 else "gone"
                lamp = lambda st, h: ("ledgelamps", pol(R_UPPER + .20, b, LEDGE + .165), math.radians(b + rng.uniform(-60, 60)), sp["size"] * 1.5, st, None, h)
                if s0 == 0:
                    light(*lamp(fate(.74), .088))
                else:
                    anew(fate(.46), 1100 + int(u * 100), *lamp(fate(.76), .105))


def behind():
    """what one sees from the gong through the pierced walls: a limewashed back with lamps, as in the storeys below"""
    g = 9.0
    for a0, a1, y0, n in [(g + s, 180 - g + s, -.02, 54) for s in (0, 180)] + [(-g + s, g + s, 3.36, 6) for s in (0, 180)]:
        a = np.linspace(a0, a1, n + 1)
        y = np.r_[y0, 3.36, 5.4, 7.70] if y0 < 1 else np.r_[3.36, 5.4, 7.70]
        P = np.stack([pol(BACK, a, h) for h in y])
        net("behind", "lime", P, np.stack([np.repeat((np.radians(a) * 11.4592)[None], len(y), 0), np.repeat(y[:, None], n + 1, 1)], -1), -out(a))
    rng = np.random.default_rng(3)
    cup = Thing(diya(5, [((.016, 0, 0), (.050, .040, 1), "bright")]))
    for y, m, lo in ((0, 88, 12), (3.32, 80, 0), (6.05, 72, 0)):
        if y:
            for k in range(8):
                a = np.linspace(k * 45, k * 45 + 45, 9)
                prof = [(BACK + .04, y - .05), (10.95, y - .05), (10.95, y - .008), (BACK + .04, y - .008)]
                ref = [[0, -1.0, 0]] * 2 + [[0, 1.0, 0]] * 2
                for i, r in ((0, [0, -1.0, 0]), (1, None), (2, [0, 1.0, 0])):
                    P = np.stack([pol(*prof[i][:1], a, prof[i][1]), pol(*prof[i + 1][:1], a, prof[i + 1][1])])
                    w = math.hypot(prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1])
                    N = -out(a) if r is None else np.broadcast_to(r, (len(a), 3))
                    q.add("behindshelf", "lime", P, np.stack([N, N]), np.stack([np.repeat((np.radians(a) * 11)[None], 2, 0), np.repeat(np.array([[0], [w]]), len(a), 1)], -1), faces(2, len(a)))
        for a in (np.arange(m) + .5) * 360 / m:
            if abs((a + 90) % 180 - 90) < lo or rng.random() < .07:
                continue
            light("behindlamps", pol(11.09, a, y), math.radians(a + 180), 1.0, "burn" if rng.random() < .82 else "out", cup, .080)


def side_walls():
    """the walls between the halls and the ring, with their doors"""
    w, spring, apex = DOOR_W, 2.02, 3.06
    c = outline("five", w, spring, apex, rows=3)
    X, Y = 1.86, 3.60
    cap = lambda r: np.array([max(ceiling(x - .10), ceiling(x + .10)) + .07 for x in np.atleast_1d(r)])
    for s0 in (0, 180):
        for sg in (-1, 1):
            for a, face in ((sg * HALL + s0, -sg), (sg * SIDE + s0, sg)):
                n = along(a) * face
                f = lambda G, d=0.0, a=a: pol(DOOR_R + np.asarray(G)[..., 0], a, np.asarray(G)[..., 1])
                uv = lambda p: p + [DOOR_R - 10, .1]
                arch_front("side", "side", c, X, Y, f, lambda x: np.broadcast_to(n, (*np.shape(x), 3)), uv)
                r_in, r_out = (11.30, 22.70) if abs(a - s0) < 12 else (11.44, 21.66)
                for x0, x1, y0 in ((r_in, DOOR_R - X, -.03), (DOOR_R + X, r_out, -.03), (DOOR_R - X, DOOR_R + X, Y)):
                    r = np.unique(np.r_[x0, x1, [e + d for e in RINGS for d in (-.11, .11) if x0 + .05 < e + d < x1 - .05], np.linspace(x0, x1, 5)].round(4))
                    tops_ = cap(r)
                    rows = np.stack([y0 + (tops_ - y0) * t for t in ((0, .5, 1) if y0 < 1 else (0, 1))])
                    G = np.stack([np.repeat((r - DOOR_R)[None], len(rows), 0), rows], -1)
                    net("side", "side", f(G), uv(G), n)
                t = lambda G, d=0.0, a=a, n=n: pol(DOOR_R + np.asarray(G)[..., 0], a, np.asarray(G)[..., 1]) - n * d
                roll("frames", "bright", c, t, .10, .045, .005)
                roll("frames", "old", c, t, .06, .030, .125)
            d = np.linspace(sg * HALL, sg * SIDE, 4) + s0
            P = np.stack([pol(DOOR_R + c[:, 0], a, c[:, 1]) for a in d])
            l = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
            net("reveals", "side", P, np.stack([np.repeat((np.radians(np.abs(d - s0)) * DOOR_R)[:, None], len(c), 1), np.repeat(l[None], 4, 0)], -1), pol(DOOR_R, sg * (HALL + SIDE) / 2 + s0, 1.4) - P)


def ends():
    """the wall round the gong's gate and the wall round the door to the landing"""
    for s0 in (0, 180):
        c = lobes(2 * GATE_HALF - .16 - .05, 2.65, 3.32 - .03, 5, .36, .34, 7)
        side_ = np.stack([np.full(3, c[0, 0]), np.linspace(0, 2.65, 4)[:-1]], 1)
        r = np.concatenate([side_, c])
        c = np.concatenate([r, (r[::-1] * [-1, 1])[1:]])
        f = lambda G, d=0.0: pol(11.36 + d, s0 + deg(np.asarray(G)[..., 0] / FACE), np.asarray(G)[..., 1])
        arch_front("ends", "side", c, rad(HALL + .25) * FACE, 7.68, f, lambda x: out(s0 + deg(x / FACE)), uv=lambda p: p * [11.36 / FACE, 1] + [3.1, .1], rows=(0, .25, .6, 1))
        P = np.stack([f(c, d) for d in (0, -.16, -.32)])
        l = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
        net("ends", "old", P, np.stack([np.repeat(np.array([[0], [.16], [.32]]), len(c), 1), np.repeat(l[None], 3, 0)], -1), pol(11.2, s0, 1.5) - P)
        roll("frames", "bright", c, lambda G, d=0.0: f(G, -d), .10, .045, .004)
        w = 2.96
        c = outline("tre", w, 1.72, 2.58, rows=3)
        g = lambda G, d=0.0: pol(R_HALL + d, s0 + deg(np.asarray(G)[..., 0] / R_HALL), np.asarray(G)[..., 1])
        arch_front("ends", "side", c, rad(HALL + .25) * R_HALL, 2.93, g, lambda x: -out(s0 + deg(x / R_HALL)), uv=lambda p: p + [8.2, .1])
        P = np.stack([g(c, d) for d in (0, .5, 1.0, R_LAND + .05 - R_HALL)])
        l = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
        net("ends", "side", P, np.stack([np.repeat(np.array([[0], [.5], [1.0], [1.45]]), len(c), 1), np.repeat(l[None], 4, 0)], -1), pol(23.3, s0, 1.3) - P)
        roll("frames", "bright", c, lambda G, d=0.0: g(G, d), .10, .045, .004)


SQUARE = square(4.6)
SHAPES = {"round": (None, 18), "square": (SQUARE, 20), "almond": (almond(.80), 20), "leaf": (scallop(6, .10), 24)}


def drum(name, skin, x, z, prof, shape="round", turn=0.0, flat="stand"):
    f, n = SHAPES[shape]
    loft(q, name, skin, prof, (x, FLOOR, z), f, turn, n)
    top(q, name, flat, prof[-1][0], prof[-1][1], (x, FLOOR, z), f, turn, n)


def pedestal(x, z, R, y0, y1, form, shape, turn):
    H = y1 - y0
    f, n = SHAPES[shape]
    body = {0: [(1.10, 0), (1.10, .05), (.86, .10), (.78, .20), (.78, H - .16), (.90, H - .08)], 1: [(1.14, 0), (1.14, .045), (.72, .11), (.62, .24), (.70, H * .52), (.60, H * .70), (.66, H - .14), (.94, H - .07)], 2: [(1.04, 0), (1.04, .06), (.94, .08), (.88, H * .45), (.80, H - .20), (.98, H - .07)]}[form]
    prof = [(R * a, y0 + b) for a, b in body]
    loft(q, "stands", ("stand", "standb", "stand")[form], prof, (x, FLOOR, z), f, turn, n)
    ring = [(R * body[-1][0] * .98, y1 - .072), (R + .012, y1 - .060), (R + .014, y1 - .012), (R, y1)]
    loft(q, "stands", "bright", ring, (x, FLOOR, z), f, turn, n)
    top(q, "stands", "stand", R, y1, (x, FLOOR, z), f, turn, n)


def tall(w, base):
    """height of the seat over the floor: the middle of the work at 1.62 m, small ones a little lower than the eye"""
    return round(float(np.clip(1.62 - .52 * w["height"], base + .72, 1.46)), 3)


def seat(spot, s, face, y, lift=0.0):
    w = WORKS[spot]
    TOPS[s["id"]] = dict(top=round(y + lift, 4), turn=round(face, 2))
    SEATS.append(dict(spot=spot, id=w["id"], x=s["x"], y=FLOOR + y + lift, z=s["z"], turn=face, size=[w["width"], w["height"], w["depth"]], sacred=w["sacred"], title=w["title"], stand=s["id"]))


def frame(s, turn):
    t = math.radians(turn)
    return np.array([s["x"], FLOOR, s["z"]]), np.array([math.cos(t), 0, -math.sin(t)]), np.array([math.sin(t), 0, math.cos(t)])


def five(o, x, z, side, fwd, y, foot, state, k=1.0):
    """a stem with a dish of five wicks: the light from the side"""
    c = o + x * side + z * fwd
    f = c + [0, foot, 0]
    h = y - foot
    turned(q, "worklamps", "bright", [(.085 * k, 0), (.085 * k, .012), (.034 * k, .040), (.012, .10), (.011, h * .48), (.021, h * .50), (.011, h * .52), (.010, h - .05), (.086 * k, h + .006), (.092 * k, h + .020)], f, 8)
    disc(q, "worklamps", "old", .089 * k, c + [0, y + .014, 0], (0, 1, 0), 10)
    p = -unit(x * side + (z - .02) * fwd)
    t0 = math.atan2(p[0], -p[2])
    for i, st in enumerate(state):
        t = t0 + (i - (len(state) - 1) / 2) * .56
        e = np.array([math.sin(t), 0, -math.cos(t)])
        a, b = c + e * .072 * k + [0, y + .012, 0], c + e * .118 * k + [0, y + .026, 0]
        tube(q, "worklamps", "bright", np.stack([a, b]), np.array([.016, .008]) * k, 5, up=np.array([0, 1.0, 0]))
        if st:
            fire(b + [0, .004, 0], .086 * RNG.uniform(.86, 1.16) * k)
    return c + [0, y + .06, 0]


def single(o, x, z, side, fwd, y, foot, state, own=None):
    global RNG
    c = o + x * side + z * fwd
    h = y - foot
    turned(q, "worklamps", "old", [(.060, 0), (.060, .012), (.022, .030), (.010, .07), (.009, h - .03), (.034, h - .008), (.040, h)], c + [0, foot, 0], 8)
    disc(q, "worklamps", "old", .039, c + [0, y - .002, 0], (0, 1, 0), 8)
    d = -(x * side + z * fwd)
    kept, RNG = RNG, np.random.default_rng(own) if own else RNG
    light("worklamps", c + [0, y + .002, 0], math.atan2(d[0], -d[2]), 1.15, state, BOWL, .084)
    RNG = kept


def mirror(c, axis, R, deep, petals, kind, stem):
    """a dish of beaten brass behind the image that gathers the light of its two lamps"""
    z = unit(np.asarray(axis, float))
    x = unit(np.cross([0, 1.0, 0], z))
    y = np.cross(z, x)
    petals = {16: 12, 12: 10, 24: 12, 20: 10, 14: 9}[petals]
    n = 4 * petals if kind == "lotus" else 4 * 10
    petals = petals if kind == "lotus" else 10
    a = np.linspace(0, TAU, n + 1)
    ang = a - math.pi / 2
    edge = {"round": lambda: 1 + 0 * a, "leaf": lambda: 1 + .26 * np.exp(-(((a + math.pi) % TAU - math.pi) / .42) ** 2) - .05 * np.cos(2 * a), "lotus": lambda: 1 - .075 + .075 * np.abs(np.cos(petals * a / 2)) ** .8}[kind]()
    e = np.sin(a)[:, None] * x + np.cos(a)[:, None] * y
    t = np.array([0, .42, .76, 1.0])
    rib = lambda k: 1 + (.10 * k * k) * np.cos(petals * a) * .5
    P = np.stack([c + e * (R * k * (1 + (edge - 1) * k ** 2))[:, None] - z * (deep * (1 - k * k) * rib(k))[:, None] for k in t])
    T = np.stack([np.stack([.5 + .5 * k * np.sin(a), .5 + .5 * k * np.cos(a)], -1) * 1.4 for k in t]) * (R / .7)
    net("mirrors", "shell", P, T, z)
    B = np.stack([c + e * (R * k * (1 + (edge - 1) * k ** 2))[:, None] - z * (deep * (1 - k * k) + .012) for k in t[::-1]])
    net("mirrors", "old", B, np.stack([np.stack([k * np.sin(a), k * np.cos(a)], -1) * R for k in t[::-1]]), -z)
    g = np.linspace(0, TAU, 4)
    rim = c + e * (R * edge)[:, None]
    P = np.stack([rim + .012 * (math.cos(v) * e + math.sin(v) * z) for v in g])
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(rim, axis=0), axis=1))]
    net("mirrors", "bright", P, np.stack([np.repeat(l[None], 4, 0), np.repeat((g * .012)[:, None], n + 1, 1)], -1), P - rim)
    a_, b_ = c - z * (deep + .005), c - z * stem
    tube(q, "mirrors", "iron", np.stack([a_, (a_ + b_) / 2, b_]), .016, 6, up=y)


def tiers(x, z, turn, shape, r1, r2, h1=.15, h2=.30):
    drum("tiers", "dark", x, z, [(r1, 0), (r1, h1 - .02), (r1 - .02, h1)], "round", 0, "dark")
    f, n = SHAPES[shape]
    loft(q, "tiers", "bright", [(r2 + .01, h1 - .004), (r2 + .012, h1 + .02), (r2, h1 + .03)], (x, FLOOR, z), f, turn, n)
    drum("tiers", "dark", x, z, [(r2, h1 + .03), (r2, h2 - .02), (r2 - .02, h2)], shape, turn, "dark")


OUT_FILL = {6, 13, 19, 22, 9}
DIM = {2, 5, 9, 10, 16, 22}
BODY = ["round", "square", "almond", "leaf"]


def image(n, a, b):
    """n: place in the arcade from the north door round the east, 0 to 21"""
    side, k = ("east", n + 1) if n < 11 else ("west", 22 - n)
    s = STANDS[f"lamp-{side}-{k}"]
    spot = k + 11 if side == "east" else k
    w = WORKS[spot]
    face = math.degrees(math.atan2(s["x"], s["z"]))
    o, x, z = frame(s, face)
    shape = BODY[(n * 5 + n // 4) % 4]
    turn = math.radians(a)
    R = float(np.clip(.52 * math.hypot(w["width"], w["depth"]) + .055, .15, .40))
    tiers(s["x"], s["z"], turn, shape, .80, max(R + .16, .42))
    y = tall(w, .30)
    lift = hold(spot, o, x, z, y)
    pedestal(s["x"], s["z"], R, .30, y, n % 3, shape, turn)
    seat(spot, s, face, y, lift)
    mid = y + lift + w["height"] * .56
    size = float(np.clip(.74 * w["height"] + .16, .27, .66))
    mirror(o + [0, mid, 0] - z * .60, z + [0, -.06, 0], size, size * .30, (16, 12, 24, 20, 14)[n % 5], ("leaf", "round", "lotus", "lotus")[(n * 3 + 1) % 4], .48)
    sg = 1 if (n * 7 + 3) % 5 < 3 else -1
    key = y + w["height"] * .40 + .06
    far = max(.50, R + .13)
    big = 1.0 if w["height"] > .15 else .8
    five(o, sg * far, .42 if spot in DIM else .16, x, z, key, .15, [1, 1, 1, 1, 1] if n % 4 else [1, 1, 0, 1, 1], 1.0 if spot in DIM else big)
    single(o, -sg * (far + .02), .22 + .06 * (n % 3), x, z, max(.62, y - .22 - .05 * (n % 4)), .15, "burn", 900 + spot if spot in OUT_FILL else None)


def hold(spot, o, x, z, y):
    """holders for the works that cannot stand by themselves; answers how far the work is lifted over the stand"""
    p = lambda a, b, c: o + a * x + [0, y + b, 0] + c * z
    if spot == 15:
        for e in (-1, 1):
            tube(q, "holders", "dark", way([p(e * .055, -.01, -.050), p(e * .055, .16, -.046), p(e * .050, .30, -.036), p(e * .046, .312, -.026)], 4), .0045, 6, up=x)
            tube(q, "holders", "dark", np.stack([p(e * .060, -.004, .032), p(e * .060, .010, .031), p(e * .060, .022, .029)]), .0040, 6, up=x)
        tube(q, "holders", "dark", np.stack([p(-.055, .16, -.046), p(0, .16, -.047), p(.055, .16, -.046)]), .0040, 6, up=z)
        return .004
    if spot == 21:
        c = p(0, 0, 0)
        turned(q, "holders", "dark", [(.052, -.002), (.052, .012), (.026, .022), (.020, .09), (.034, .112), (.034, .118)], c, 14)
        disc(q, "holders", "dark", .034, c + [0, .118, 0], (0, 1, 0), 14)
        return 0.0
    if spot == 23:
        h = .16
        t = WORKS[23]["height"] + h
        line = way([p(-.175, -.01, -.04), p(-.180, .22, -.04), p(-.150, t + .03, -.03), p(-.07, t + .115, -.012), p(0, t + .075, 0), p(0, t + .012, 0)], 5)
        tube(q, "holders", "iron", line, np.linspace(.011, .006, len(line)), 7, up=z)
        turned(q, "holders", "iron", [(.045, -.002), (.040, .012), (.012, .022)], p(-.175, 0, -.04), 10)
        return h
    return 0.0


def outer_works():
    for spot in range(23, 37):
        s = STANDS[SPOT(spot)]
        w = WORKS[spot]
        face = math.degrees(math.atan2(-s["x"], -s["z"]))
        o, x, z = frame(s, face)
        shape = BODY[(spot * 3 + 1) % 4]
        turn = math.radians(az((s["x"], s["z"])))
        R = float(np.clip(.52 * math.hypot(w["width"], w["depth"]) + .06, .15, .36))
        if spot == 23:
            R = .25
        base = 0.0
        if w["sacred"]:
            base = .30
            tiers(s["x"], s["z"], turn, shape, .66, max(R + .16, .40))
            if spot == 32:
                drum("tiers", "bright", s["x"], s["z"], [(R + .10, .296), (R + .10, .40), (R + .08, .42)], shape, turn, "dark")
                base = .42
        y = tall(w, base)
        if spot == 23:
            y = 1.02
        lift = hold(spot, o, x, z, y)
        pedestal(s["x"], s["z"], R, base, y, spot % 3, shape, turn)
        seat(spot, s, face, y, lift)
        sg = 1 if spot % 2 else -1
        if spot >= 35:
            sg = -1 if (spot == 36) else 1
        far, foot = (max(.47, R + .12), .15 if w["sacred"] else 0)
        big = 1.0 if w["height"] > .15 else .8
        west = spot < 29
        five(o, sg * far, .46 if west else .30, x, z, y + lift + w["height"] * .42 + .05, foot, [1, 1, 1, 1, 1] if spot % 3 else [1, 0, 1, 1, 1], big * (1.25 if west else 1))
        single(o, -sg * far, .16, x, z, max(.62, y - .14), foot, "burn", 900 + spot if spot in (26, 30, 34) else None)


def hanging(p):
    turned(p, "h", "bright", [(.003, -.20), (.018, -.185), (.012, -.160), (.040, -.128), (.030, -.108), (.105, -.074), (.160, -.026), (.176, .006)], (0, 0, 0), 12)
    turned(p, "h", "old", [(.176, .006), (.150, -.004), (.060, -.030), (.012, -.030)][::-1], (0, 0, 0), 12, outward=False)
    turned(p, "h", "bright", [(.014, -.03), (.012, .07), (.030, .09), (.012, .11), (.010, .30), (.026, .33), (.010, .36), (.006, .42)], (0, 0, 0), 7)
    w = []
    for k in range(7):
        a = k * TAU / 7
        e = np.array([math.sin(a), 0, -math.cos(a)])
        tube(p, "h", "bright", np.stack([e * .150 + [0, -.014, 0], e * .182 + [0, .002, 0], e * .212 + [0, .020, 0]]), np.array([.021, .017, .008]), 5)
        w.append(tuple(e * .205 + [0, .022, 0]))
    return w


HANG = Thing(hanging)
HUNG = []


def chain(a, b):
    """forged rods, hooked into each other"""
    d = b[1] - a[1]
    n = max(1, int(round(d / 1.1)))
    for i in range(n):
        lo, hi = a[1] + d * i / n, a[1] + d * (i + 1) / n
        e = np.array([1.0, 0, 0]) if i % 2 else np.array([0, 0, 1.0])
        tube(q, "chains", "iron", np.stack([[a[0], lo + .05, a[2]], [a[0], (lo + hi) / 2, a[2]], [a[0], hi - .05, a[2]]]), .0065, 4, up=e)
        for m in (lo + .022, hi - .022):
            g = np.linspace(0, TAU, 7)
            tube(q, "chains", "iron", np.array([a[0], m, a[2]]) + np.cos(g)[:, None] * e * .020 + np.sin(g)[:, None] * np.array([0, .034, 0]), .0055, 3, closed=True, up=np.cross(e, [0, 1.0, 0]))


def hang():
    rows = [(27, 15.9, 3.05, 7), (41, 17.6, 2.66, 5), (52, 14.9, 3.55, 7), (63, 16.9, 2.80, 7), (71, 15.4, 3.30, 6), (84, 17.9, 2.62, 7), (96, 15.2, 3.42, 7), (108, 16.6, 2.86, 4), (119, 17.5, 2.70, 7), (134, 15.6, 3.25, 7), (149, 16.8, 2.78, 7),
            (209, 16.2, 2.95, 7), (226, 15.1, 3.40, 7), (243, 17.3, 2.70, 7), (258, 15.7, 3.20, 7), (276, 16.9, 2.80, 7), (296, 15.3, 3.35, 7), (311, 17.5, 2.66, 7), (330, 16.0, 3.00, 7),
            (3.5, 14.2, 3.75, 7), (-4.5, 18.4, 2.85, 7), (6.5, 20.9, 2.42, 7), (183.5, 14.2, 3.75, 7), (174.5, 18.4, 2.85, 7), (186.5, 20.9, 2.42, 7),
            (142, 17.7, 2.70, 7), (157, 15.6, 3.10, 7), (218, 17.8, 2.68, 7), (235, 15.3, 3.35, 7), (251, 18.0, 2.64, 7), (267, 16.0, 3.10, 7), (286, 15.4, 3.30, 7), (303, 17.9, 2.64, 7), (321, 15.3, 3.30, 7), (342, 17.3, 2.74, 7)]
    rng = np.random.default_rng(61)
    for a, r, y, lit in rows:
        p = pol(r, a, y)
        t = rng.uniform(0, TAU)
        w = HANG.put("hanging", p, t, 1.0, {"bright": "old"} if lit < 5 else None)
        order_ = rng.permutation(7)
        for i in order_[:lit]:
            fire(w[i], (.080 if 14 < a % 360 < 120 else .125) * rng.uniform(.84, 1.2))
        up_ = float(ceiling(r)) + .06
        chain(p + [0, .41, 0], pol(r, a, up_))
        HUNG.append((a % 360, r, y, lit))


def tree(a, r, living):
    """the lamp tree: seven storeys of arms; on the east all wicks burn; on the west somebody has begun again from below"""
    o = pol(r, a, 0)
    mat = {"bright": "bright" if living else "old"}
    drum("trees", "dark", o[0], o[2], [(.62, 0), (.62, .13), (.60, .15)], "leaf", 0, "dark")
    turned(q, "trees", mat["bright"], [(.44, .146), (.44, .19), (.30, .26), (.16, .32), (.11, .42), (.13, .46), (.085, .52), (.075, 1.0), (.10, 1.04), (.07, 1.08), (.06, 1.9), (.085, 1.94), (.055, 1.98), (.045, 2.7), (.075, 2.74), (.05, 2.80), (.09, 2.90), (.06, 3.02), (.014, 3.16), (.007, 3.22)], o, 12)
    levels = [(.62, .72, 17), (.98, .64, 15), (1.32, .56, 13), (1.64, .48, 12), (1.94, .40, 11), (2.22, .31, 9), (2.48, .22, 7)]
    n = 0
    cup = Thing(diya(6, [((.016, 0, 0), (.046, .034, 1), "bright"), ((.046, .034, 1), (.008, .016, .3), "old")]))
    for j, (y, R, m) in enumerate(levels):
        torus(q, "trees", mat["bright"], tuple(o), R * .80, .010, y - .012, 24, 5)
        for k in range(m):
            b = (k + .5 * (j % 2)) * TAU / m + .21 * j
            e = np.array([math.sin(b), 0, -math.cos(b)])
            c = np.stack([o + e * .05 + [0, y - .15, 0], o + e * R * .55 + [0, y - .075, 0], o + e * R + [0, y, 0]])
            tube(q, "trees", mat["bright"], c, np.array([.013, .010, .008]), 4, up=np.array([0, 1.0, 0]))
            if not living and j == 0:
                fire(cup.put("trees", o + e * R + [0, y, 0], b)[0], .112 * RNG.uniform(.88, 1.12))
            else:
                st = "gone" if not living and (n * 7) % 23 == 3 else "burn" if living and n % 19 != 4 else "out"
                light("trees", o + e * R + [0, y, 0], b, 1.0, st, cup, .080)
            n += 1
    return n


def standing(a, r, state):
    o = pol(r, a, 0)
    turned(q, "standing", "bright", [(.22, 0), (.22, .03), (.12, .08), (.05, .15), (.062, .19), (.034, .24), (.027, .60), (.050, .64), (.026, .68), (.024, 1.02), (.044, 1.05), (.022, 1.08), (.018, 1.60), (.034, 1.66), (.012, 1.74), (.006, 1.80)], o, 10)
    i = 0
    for y, R, m in ((.96, .23, 9), (1.24, .17, 7), (1.48, .11, 5)):
        turned(q, "standing", "bright", [(.022, y - .05), (R * .7, y - .022), (R, y + .012), (R * 1.02, y + .022)], o, 12)
        turned(q, "standing", "old", [(.020, y + .004), (R * .7, y + .002), (R * 1.02, y + .022)], o, 12, outward=False)
        for k in range(m):
            b = k * TAU / m + y * 3
            e = np.array([math.sin(b), 0, -math.cos(b)])
            tube(q, "standing", "bright", np.stack([o + e * R * .92 + [0, y + .012, 0], o + e * R * 1.06 + [0, y + .024, 0], o + e * R * 1.18 + [0, y + .036, 0]]), np.array([.014, .012, .006]), 4, up=np.array([0, 1.0, 0]))
            if (i * 7 + state) % 10 < 8:
                fire(o + e * R * 1.17 + [0, y + .040, 0], .078 * RNG.uniform(.85, 1.2))
            i += 1


def keeper():
    """where the oil is kept and the next lamps wait: the east, before the south door"""
    o = pol(20.30, 157.5, 0)
    turned(q, "keeper", "old", curve([(.10, 0), (.14, .01), (.205, .12), (.215, .24), (.17, .36), (.085, .43), (.080, .47), (.115, .50), (.118, .515)], 2), o, 16)
    turned(q, "keeper", "old", [(.118, .515), (.095, .50), (.070, .44)][::-1], o, 16, outward=False)
    disc(q, "keeper", "oil", .078, o + [0, .455, 0], (0, 1, 0), 14)
    p = pol(20.05, 156.0, 0)
    turned(q, "keeper", "bright", curve([(.055, 0), (.085, .015), (.095, .08), (.060, .15), (.030, .19), (.040, .215)], 2), p, 12)
    disc(q, "keeper", "oil", .036, p + [0, .205, 0], (0, 1, 0), 10)
    e = along(156 + 40)
    tube(q, "keeper", "bright", way([p + e * .07 + [0, .10, 0], p + e * .15 + [0, .15, 0], p + e * .21 + [0, .235, 0]], 3), np.linspace(.016, .006, 7), 6, up=np.array([0, 1.0, 0]))
    tube(q, "keeper", "bright", way([p - e * .035 + [0, .205, 0], p - e * .13 + [0, .19, 0], p - e * .125 + [0, .09, 0], p - e * .080 + [0, .045, 0]], 3), .006, 5, up=np.cross(e, [0, 1.0, 0]))
    rng = np.random.default_rng(12)
    for (a, r, n) in ((158.9, 20.05, 7), (159.5, 20.22, 5), (158.75, 20.40, 9), (155.2, 20.45, 3)):
        c = pol(r, a, 0)
        for i in range(n):
            SMALL.put("keeper", c + [rng.normal(0, .004), .003 + i * .020, rng.normal(0, .004)], rng.uniform(0, TAU), 1.12)
    for i in range(3):
        BOWL.put("keeper", pol(20.0 - .14 * i, 154.4 - .3 * i, .006 + (.034 if i == 1 else 0)), rng.uniform(0, 6), 1.2, {"bright": "old"}, lean=.5 if i == 1 else 0)
    c = pol(20.32, 154.0, 0)
    turned(q, "keeper", "dark", [(.17, 0), (.17, .03), (.14, .05), (.14, .30), (.19, .33), (.19, .365), (.18, .375)], c, 14)
    disc(q, "keeper", "stand", .18, c + [0, .375, 0], (0, 1, 0), 14)
    light("keeper", c + [.03, .379, .02], 2.0, 1.4, "burn", BOWL, .09)
    for i in range(6):
        t = rng.uniform(-.2, .2) + 1.0
        m = c + [-.07 + .012 * (i % 3), .384 + .012 * (i // 3), -.05 + .022 * i]
        d = np.array([math.sin(t), 0, math.cos(t)]) * .05
        tube(q, "keeper", "lime", np.stack([m - d, m, m + d]), np.array([.004, .006, .003]), 5, up=np.array([0, 1.0, 0]))


def hall_lights():
    """a few lamps on the floor lead from the gate to the door"""
    for s0 in (0, 180):
        for i, (a, r, st) in enumerate(((9.6, 12.4, "burn"), (-9.5, 12.9, "burn"), (9.9, 13.6, "out"), (-9.8, 14.2, "burn"), (10.1, 14.6, "burn"), (10.2, 19.4, "burn"), (-10.2, 19.8, "burn"), (-10.3, 20.6, "out"), (-10.3, 21.5, "burn"), (10.3, 20.9, "burn"), (8.4, 22.25, "burn"), (-5.6, 22.3, "burn"))):
            light("hallights", pol(r, a + s0, .004), RNG.uniform(0, TAU), 1.5, st, BOWL, .09)
        for a, r in ((8.9, 21.4), (-8.3, 12.0)):
            standing(a + s0, r, 3 if s0 else 1)


STEPS = [vault, floors, outer, arcade, upper, behind, side_walls, ends, outer_works, hang, hall_lights, keeper]
DENSE = [("wall", 55), ("floor", 48), ("gutter", 30), ("vault", 26), ("arcade", 50), ("niches", 46), ("mirrors", 60), ("upper", 36), ("behind", 20), ("side", 44), ("ends", 44), ("reveals", 40), ("tiers", 60), ("stands", 60), ("walllamps", 26), ("behindlamps", 16), ("hanging", 26), ("chains", 8), ("trees", 26), ("shelves", 44)]
NEAR = [("mirrors", 1e-6), ("vault", 1e-6), ("floor", 1e-6), ("gutter", 1e-6), ("wall", 1e-6), ("upper", 1e-6), ("arcade", 1e-6), ("niches", 1e-6), ("side", 1e-6), ("ends", 1e-6), ("reveals", 1e-6), ("behind", 1e-6)]


def main():
    for f in STEPS:
        f()
    n = tree(90, 19.95, True)
    tree(270, 19.95, False)
    here = BELLS / "shapes" / ME
    f = np.array(FLAMES, np.float32)
    np.save(here / "flames.npy", f)
    np.save(here / "power.npy", np.array(POWER, np.float32))
    info = dict(centre=[0, 0], works=SEATS, tops=TOPS, hung=HUNG, arms=n)
    (here / "info.json").write_text(json.dumps(info), encoding="utf-8")
    print(len(f), "flames,", len(SEATS), "works,", n, "arms on each tree")
    if "web" in sys.argv:
        web.export(ME, q, NEAR, [], DENSE, size=4096, turn=40, far_too=False)


if __name__ == "__main__":
    main()
