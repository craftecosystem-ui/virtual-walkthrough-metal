"""The Split Bar: one great square bar for each group, split hot with the chisel into arms; every arm is hammered out at its end into a hollow leaf that holds a work.

Each group has its own frame: u metres to the side, y up, w metres away from the middle of the room. A visitor in the middle sees u to the right.
The leaves stand on a circle of the radius R round a point in front of the bar and look at it: a visitor there stands within the group.
The tongue under a work is slit out of the leaf below it and bent forward; the slit stays open.
"""
import math

import numpy as np
from scipy.interpolate import LinearNDInterpolator
from scipy.interpolate import PchipInterpolator

import layout as Y
from form import WORKS
from split import Arm, Body, collar
from parts import TAU, box, faces, spun, torus, tube, turned, unit, way

UP = np.array([0, 1.0, 0])
R, FORK, THICK = 2.75, .55, .42
CROTCH, WARM = .53, .19  # the bottom of the cut; the collar under which the heat ends
# at: the bar in the room, metres towards local 90 and local 0; face: the local bearing the group looks to, so that both doors see into the leaves
# stand: bearing on the circle, height of the tongue, breadth of the leaf, breadth and depth of the tongue, height of the leaf over the tongue before it curls
GROUPS = {
    0: dict(form="twist", at=(0, 6.35), face=180, stands={10: (-62, 1.30, .64, .40, .27, .46), 6: (-21, 1.30, .60, .30, .26, .46), 7: (21, 1.28, .62, .36, .26, .46), 2: (62, 1.32, .64, .36, .25, .44)}),
    90: dict(form="plain", at=(6.10, .75), face=194, stands={4: (-60, 1.18, .70, .40, .30, .56), 3: (0, 1.16, .64, .27, .23, .78), 8: (60, 1.24, .68, .36, .29, .50)}),
    270: dict(form="leaf", at=(-6.10, .75), face=166, stands={9: (-60, 1.26, .62, .28, .25, .52), 5: (0, 1.18, .94, .62, .38, .58), 11: (60, 1.28, .66, .36, .24, .46)}),
}
# the same work once more behind the true one, so many times its size
LARGE = {4: 5, 2: 2.6, 9: 2, 10: 3}
LAMP = {2: 10, 3: 20, 4: 1.05, 5: 38, 6: 10, 7: 7.5, 8: 9, 10: 1.6, 9: 6.2, 11: 5}
TRUE = {4: (1.0, 9), 9: (5.5, 14)}  # a narrow second light out of the same shade for the true piece, which stands lower and farther from the middle of the lamp than its enlargement: strength, width
# the second work on a stand: the number of the stand and a hundred


class Frame:
    def __init__(self, H, b):
        a = math.radians(GROUPS[b]["face"] + 180) + H.az
        self.out, self.side = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
        x, z = GROUPS[b]["at"]
        self.c = np.array([H.C[0] + x * math.cos(H.az) + z * math.sin(H.az), 0, H.C[2] + x * math.sin(H.az) - z * math.cos(H.az)])
        out = math.radians(GROUPS[b]["face"] + 180)
        self.land = (x + .47 * math.sin(out), z + .47 * math.cos(out))

    def at(self, u, y, w=0.0):
        u, y, w = np.broadcast_arrays(*(np.asarray(v, float) for v in (u, y, w)))
        return self.c + w[..., None] * self.out + u[..., None] * self.side + y[..., None] * UP

    def on(self, deg, y, back=0.0):
        """A point on the circle of the leaves, `back` metres behind it."""
        a = np.radians(np.asarray(deg, float))
        return self.at((R + back) * np.sin(a), y, (R + back) * np.cos(a) - R)

    def front(self, deg):
        a = np.radians(np.asarray(deg, float))
        return -np.cos(a)[..., None] * self.out - np.sin(a)[..., None] * self.side


def even(P, step, turn=15):
    """The way through the points, with one place about every `step` metres, closer where it bends hard."""
    L = way(P, 24)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]
    g = np.linspace(0, s[-1], 800)
    X = np.stack([np.interp(g, s, L[:, i]) for i in range(3)], 1)
    T = unit(np.gradient(X, axis=0))
    k = np.convolve(np.linalg.norm(np.gradient(T, g, axis=0), axis=1), np.ones(25) / 25, "same")
    c = np.r_[0, np.cumsum(np.maximum(1 / step, k / math.radians(turn))[1:] * np.diff(g))]
    t = np.interp(np.linspace(0, c[-1], max(4, int(c[-1]) + 1)), c, g)
    return np.stack([np.interp(t, s, L[:, i]) for i in range(3)], 1), t


def coil(p, heading, side, r0=.125, r1=.032, turn=430):
    """A closing scroll that begins at p in the given heading; side 1 turns left, -1 right."""
    n = 70
    t = np.linspace(0, 1, n)
    r = r0 * (r1 / r0) ** t
    a = math.radians(heading) + side * np.radians(turn) * t
    ds = r * math.radians(turn) / (n - 1)
    return np.array(p) + np.cumsum(np.stack([np.cos(a) * ds, np.sin(a) * ds], 1), 0)


FINE = 3  # so many times the points of light of the list in shapes.py for all that stands near the visitor
COUNT = [0]


def chart_(what):
    COUNT[0] += 1
    return f"{what}~{COUNT[0]}"


def bar(q, name, P, front, wide, deep, seed, twist=None, hot=None, edge=.015, plain="forged", rough=.030):
    """A square bar along P with four faces and four filed edges. hot: metres from the cut; where it is near, the skin shows the colours of the heat."""
    P = np.asarray(P, float)
    n = len(P)
    T = unit(np.gradient(P, axis=0))
    A = np.broadcast_to(front, P.shape)
    A = unit(A - T * np.einsum("ij,ij->i", A, T)[:, None])
    B = np.cross(T, A)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    f = np.zeros(n) if twist is None else np.asarray(twist, float)
    A, B = np.cos(f)[:, None] * A + np.sin(f)[:, None] * B, np.cos(f)[:, None] * B - np.sin(f)[:, None] * A
    r = Y.rng(77, seed)
    a, b = (np.broadcast_to(np.asarray(v, float), n) / 2 for v in (wide, deep))
    e = np.minimum(edge, .30 * np.minimum(a, b) * 2)
    dent = lambda: 1 + np.convolve(r.normal(0, rough, n + 2), [.15, .7, .15], "valid")[:n]
    ring = []
    for sa, sb in ((1, 1), (1, -1), (-1, -1), (-1, 1)):
        x, y = sa * a * dent(), sb * b * dent()
        ring.append((x, y, sa, sb))
    corner = lambda k, along: (ring[k][0] - (ring[k][2] * e if along else 0), ring[k][1] - (0 if along else ring[k][3] * e))
    put = lambda x, y: P + x[:, None] * B + y[:, None] * A
    walls = [((0, 0), (1, 0), B, 1), ((1, 1), (2, 1), A, -1), ((2, 0), (3, 0), B, -1), ((3, 1), (0, 1), A, 1)]
    off = r.uniform(0, 2, 5)
    h = None if hot is None else np.asarray(hot, float)
    parts = [(plain, 0, n)]
    if h is not None and h.min() < 1.0:
        k = int(np.argmax(h > 1.0)) if h[0] < 1 and h.max() > 1.0 else 0
        parts = [("fork", 0, n)] if h.max() <= 1.0 or h[0] < 1 and h[-1] < 1 else [("fork", 0, k), (plain, k - 1, n)] if h[0] < 1 else [(plain, 0, int(np.argmax(h < 1.0)) + 1), ("fork", int(np.argmax(h < 1.0)), n)]
    # the eight strips of a bar are one piece of the light picture, parted at an edge of its back
    long = [np.linalg.norm(put(*corner(c1[0], bool(c1[1]))) - put(*corner(c0[0], bool(c0[1]))), axis=1) for c0, c1, _, _ in walls]
    bevel = [np.linalg.norm(put(*corner(i, True)) - put(*corner(i, False)), axis=1) for i in range(4)]
    x = np.cumsum([0 * s, long[1], bevel[2], long[2], bevel[3], long[3], bevel[0], long[0], bevel[1]], 0)
    x = x - (x[5] + x[4]) / 2
    side = {1: (x[0], x[1]), 2: (x[2], x[3]), 3: (x[4], x[5]), 0: (x[6], x[7])}
    arris = {2: (x[1], x[2]), 3: (x[4], x[3]), 0: (x[5], x[6]), 1: (x[8], x[7])}
    own = chart_("bar")
    lie = lambda two, z: (1 if name == "tree" else FINE) * np.stack([np.stack([v[z], s[z]], 1) for v in two], 1)
    for i, (c0, c1, N, sign) in enumerate(walls):
        p0, p1 = put(*corner(c0[0], bool(c0[1]))), put(*corner(c1[0], bool(c1[1])))
        Q = np.stack([p0, p1], 1)
        M = np.cross(unit(np.gradient(Q[:, 0] + Q[:, 1], axis=0)), unit(p1 - p0))
        M = M * np.where(np.einsum("ij,ij->i", M, N * sign) < 0, -1.0, 1.0)[:, None]
        w = np.linalg.norm(p1 - p0, axis=1)
        for skin, lo, hi in parts:
            z = slice(lo, hi)
            v = np.clip(h[z], .008, .995) if skin == "fork" else s[z] + off[4]
            t = np.stack([np.stack([-w[z] / 2 + .25 + off[i], v], 1), np.stack([w[z] / 2 + .25 + off[i], v], 1)], 1)
            if hi - lo > 1:
                q.add(name, skin, Q[z], np.stack([M[z], M[z]], 1), t, faces(hi - lo, 2), L=lie(side[i], z), chart=own)
    for i in range(4):  # the arris is worn round: its light goes over from one face to the next
        x0, y0 = corner(i, True)
        x1, y1 = corner(i, False)
        p0, p1 = put(x0, y0), put(x1, y1)
        u0, u1 = unit(ring[i][3] * A * .97 + ring[i][2] * B * .26), unit(ring[i][2] * B * .97 + ring[i][3] * A * .26)
        for skin, lo, hi in parts:
            z = slice(lo, hi)
            v = np.clip(h[z], .008, .995) if skin == "fork" else s[z] + off[4]
            if hi - lo > 1:
                q.add(name, skin, np.stack([p0, p1], 1)[z], np.stack([u0, u1], 1)[z], np.stack([np.stack([0 * v + off[i], v], 1), np.stack([0 * v + off[i] + 1.4 * edge, v], 1)], 1), faces(hi - lo, 2), L=lie(arris[i], z), chart=own)
    for k, z in ((0, -1), (-1, 1)):
        C = np.array([put(*corner(i, j))[k] for i, j in ((0, False), (0, True), (1, True), (1, False), (2, False), (2, True), (3, True), (3, False))])
        q.add(name, plain, C, np.broadcast_to(T[k] * z, C.shape), np.stack([(C - P[k]) @ B[k], (C - P[k]) @ A[k]], 1) + .5, np.array([[0, j, j + 1] for j in range(1, 7)]))
    return s


def twisted(s, *stretches):
    """The angle of the twist along the bar: (from, to, quarter turns); it sets in and ends softly, between them the bar is plain."""
    f = np.zeros_like(s)
    for a, b, n in stretches:
        t = np.clip((s - a) / (b - a), 0, 1)
        f += n * math.pi / 2 * (t - np.sin(TAU * t) / TAU * .55)
    return f


def head(q, p, n, r, seed, m=14):
    g = Y.rng(78, int(abs(seed)) + 60 * (seed < 0))
    spun(q, "bars", "forged", np.array([(r * 1.05, -.004), (r, r * .20), (r * .62, r * .46), (r * .28, r * .512), (0, r * .52)]) * [1, 1], p, unit(np.asarray(n) + g.normal(0, .05, 3)), m)


def band(q, p, axis, front, wide, deep, high, seed, rivet=.020):
    """A collar: a flat bar laid hot round the bars, closed by one rivet in front."""
    z = unit(np.asarray(axis, float))
    A = unit(front - z * (front @ z))
    B = np.cross(z, A)
    a, b, c = wide / 2, deep / 2, .012
    o = np.array([(a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c), (-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b)])
    m = np.array([(0, 1), (-1, 0), (-1, 0), (0, -1), (0, -1), (1, 0), (1, 0), (0, 1)], float)
    own, ways = chart_("band"), np.linalg.norm(np.diff(o, axis=0), axis=1)
    for i in range(8):
        d = o[[i, i + 1]]
        before = ways[4:i].sum() if i >= 4 else ways[4:].sum() + ways[:i].sum()  # parted at the back
        nn = unit(np.array([d[1, 1] - d[0, 1], -(d[1, 0] - d[0, 0])]))
        nn = nn * (1 if nn @ d.mean(0) > 0 else -1)
        N = nn[0] * B + nn[1] * A
        for lo, hi, k, sk in ((-high / 2 + .006, high / 2 - .006, 0, "forged"), (high / 2 - .006, high / 2, .6, "filed"), (-high / 2 + .006, -high / 2, -.6, "filed")):
            P = np.array([[p + (e[0] * (1 - (.004 / a if j and k else 0))) * B + e[1] * (1 - (.004 / b if j and k else 0)) * A + y * z for e in d] for j, y in enumerate((lo, hi))])
            q.add("bars", sk, P, np.broadcast_to(unit(N + k * z), P.shape), np.array([[(np.linalg.norm(d[1] - d[0]) * e + i * .1, y + .3 * seed) for e in (0, 1)] for y in (lo, hi)]), faces(2, 2), L=FINE * np.array([[(before + ways[i] * e, y) for e in (0, 1)] for y in (lo, hi)]), chart=own)
    for e in (-1, 1):
        C = np.array([p + x * B + y * A + e * high / 2 * z for x, y in o[:-1]])
        q.add("bars", "forged", C, np.broadcast_to(e * z, C.shape), o[:-1] + .5, np.array([[0, j, j + 1] for j in range(1, 7)]))
    head(q, p + A * b, A, rivet, seed)


def sprig(q, p, along, front, long, seed):
    """A small leaf beaten out of the bar: a ridge in the middle, the point turned a little to the visitor."""
    x = unit(along - front * (along @ front))
    y = np.cross(front, x)
    t = np.linspace(0, 1, 8)
    w = long * .30 * np.sin(math.pi * np.clip(t * .96 + .04, 0, 1)) ** .8 * (1 - .35 * t)
    lift = .10 * long * t + .30 * long * t ** 4
    P = np.stack([p + x * (long * t)[:, None] + y * (e * w)[:, None] + front * (lift - abs(e) * w * .38)[:, None] for e in (-1, 0, 1)], 1)
    fore, rear = chart_("sprig"), chart_("sprig")
    for i in (0, 1):
        Q = P[:, i:i + 2]
        N = np.cross(np.gradient(Q, axis=0), np.broadcast_to((Q[:, 1:] - Q[:, :1]), Q.shape))
        N[np.linalg.norm(N, axis=-1) < 1e-9] = front
        N = unit(N)
        N = N * np.where(np.einsum("ijk,k->ij", N, front) < 0, -1, 1)[..., None]
        uv = np.stack([np.stack([(long * t), e * w + .3 * seed], 1) for e in (i - 1, i)], 1)
        q.add("bars", "filed", Q + front * .003, N, uv, faces(8, 2), L=uv * FINE, chart=fore)
        q.add("bars", "forged", Q - front * .003, -N, uv, faces(8, 2), L=uv * FINE, chart=rear)


def soft_(P, ref):
    N = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1))
    ref = np.broadcast_to(ref[:, None], P.shape)
    bad = np.linalg.norm(N, axis=-1) < 1e-12
    N[bad] = ref[bad]
    N = unit(N)
    return N * np.where(np.einsum("ijk,ijk->ij", N, ref) < 0, -1, 1)[..., None]


def wire(q, name, P, front, a, b):
    """A thin square rod, a thick where it begins and b where it ends."""
    P = np.asarray(P, float)
    n = len(P)
    T = unit(np.gradient(P, axis=0))
    A = np.empty_like(P)
    f = np.asarray(front, float)
    for i in range(n):
        f = unit(f - T[i] * (f @ T[i]))
        A[i] = f
    B = np.cross(T, A)
    w = np.linspace(a, b, n)[:, None] * .5
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    ring = [P + w * (x * B + y * A) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
    for i, N in enumerate((A, -B, -A, B)):
        q.add(name, "filed" if i == 0 else "forged", np.stack([ring[i], ring[(i + 1) % 4]], 1), np.stack([N, N], 1), np.stack([np.stack([s, 0 * s + .1 * i], 1), np.stack([s, 0 * s + .1 * i + a], 1)], 1), faces(n, 2))


def petal(q, name, p, along, front, long, kind, seed):
    """A leaf without a work, three shapes: a pointed one, a lobed one, a round one; hollow, with a crease in the middle, its edge filed."""
    r = Y.rng(83, seed)
    x = unit(np.asarray(along, float))
    f = unit(front - x * (front @ x))
    y = np.cross(f, x)
    t = np.array([0, .10, .24, .40, .58, .78, 1.0]) if kind != 1 else np.array([0, .10, .24, .36, .46, .60, .70, .86, 1.0])
    half = {0: np.interp(t, [0, .10, .24, .40, .58, .78, 1], [.03, .10, .21, .245, .20, .11, .004]), 1: np.array([.03, .11, .24, .27, .17, .22, .11, .10, .004]), 2: np.interp(t, [0, .10, .24, .40, .58, .78, 1], [.03, .17, .30, .335, .30, .18, .004])}[kind] * long
    if seed < 900:  # far up a few faces are enough
        few = [0, 1, 3, 4, 5, 6] if kind != 1 else [0, 2, 3, 4, 5, 6, 8]
        t, half = t[few], half[few]
    half = half * (1 + r.normal(0, .04, len(t)))
    bow = r.uniform(.10, .34) * long * t ** 2.4 - .10 * long * np.sin(math.pi * t)
    v = np.array([-1, -.92, 0, .92, 1])
    P = p + x * (long * t)[:, None, None] + (half[:, None] * v)[..., None] * y + (bow[:, None] + .32 * half[:, None] * np.abs(v) ** 1.5)[..., None] * f
    uv = np.stack([half[:, None] * v + .5 + .17 * seed, np.repeat((long * t)[:, None], 5, 1) + .23 * seed], -1)
    N = soft_(P, np.broadcast_to(f, (len(t), 3)))
    k = [0, 2, 4]
    if seed < 900:  # high in the tree nobody sees the filed edge
        q.add(name, "leaf", P[:, k], N[:, k], uv[:, k], faces(len(t), 3), only="near")
    else:
        own = chart_("petal")
        for skin, a, b in (("filed", 0, 2), ("leaf", 1, 4), ("filed", 3, 5)):
            q.add(name, skin, P[:, a:b], N[:, a:b], uv[:, a:b], faces(len(t), b - a), L=uv[:, a:b] * FINE, chart=own, only="near")
    q.add(name, "leaf", P[:, k] - f * .004, -N[:, k], uv[:, k], faces(len(t), 3), L=uv[:, k] * (1 if seed < 900 else FINE), only="near")
    m = [0, 3, len(t) - 1]
    for s in (0, 1):
        q.add(name, "leaf", P[np.ix_(m, k)] - f * .004 * s, N[np.ix_(m, k)] * (1 - 2 * s), uv[np.ix_(m, k)], faces(3, 3), only="far")


def rim(q, name, A, B, ref, turn=0.0, skin="filed"):
    """The narrow filed strip between two lines."""
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]
    w = np.linalg.norm(A - B, axis=1)
    P = np.stack([A, B], 1)
    T = np.gradient(A, axis=0)
    N = np.cross(T, B - A)
    ref = np.broadcast_to(ref, A.shape)
    bad = np.linalg.norm(N, axis=-1) < 1e-10
    N[bad] = ref[bad]
    N = unit(N)
    N = N * np.where(np.einsum("ij,ij->i", N, ref) < 0, -1, 1)[:, None]
    q.add(name, skin, P, np.stack([N, N], 1), np.stack([np.stack([s + turn, 0 * s], 1), np.stack([s + turn, w], 1)], 1), faces(len(A), 2))


def blade(q, root, x, f, wide, tongue, high, form, seed, bar_=(.13, .11)):
    """The end of an arm, beaten out into a broad hollow leaf. root: where the bar ends; its inner side looks along f.

    tongue: height above the root, breadth, depth. high: the leaf's height over the tongue before its tip curls forward.
    Returns the middle of the fold of the tongue, the point of the tip and the way the tip looks."""
    r = Y.rng(79, seed)
    up, broad, deep = tongue
    curl, end = .29, math.radians(138)
    flat = up + high
    S = flat + curl * end
    s1, s0 = up, up - deep
    k = np.sin(np.linspace(math.pi / 2, 0, 21)) ** .625  # even steps along the round edge of the tongue
    s = np.r_[0, s0 * .35, s0 * .7, s1 - deep * k, np.linspace(s1, flat, 19 if form == "leaf" else 13)[1:], flat + curl * end * np.linspace(0, 1, 10)[1:]]
    fold = 2 + len(k)
    n = len(s)
    lean_ = np.radians(-9 * np.sin(math.pi * np.clip(s / flat, 0, 1)) * (1 - 2 * np.clip(s / flat, 0, 1))) + np.clip((s - flat) / curl, 0, end)
    g = np.linspace(0, S, 1200)
    h = np.interp(g, s, lean_)
    z = np.interp(s, g, np.r_[0, np.cumsum(np.sin(h[1:]) * np.diff(g))])
    y = np.interp(s, g, np.r_[0, np.cumsum(np.cos(h[1:]) * np.diff(g))])
    mid = root + z[:, None] * f + y[:, None] * UP
    inner = np.cos(lean_)[:, None] * f - np.sin(lean_)[:, None] * UP
    t = s / S
    b0 = bar_[0] / 2
    half = PchipInterpolator([0, .05, .12, .20, .29, .40, .52, .64, .76, .89, 1], np.r_[b0, b0 * 1.3, wide * .30, wide * .455, wide * .5, wide * .46, wide * .36, wide * .235, wide * .125, wide * .05, .012])(t)
    v0 = np.where((s >= s0 - 1e-9) & (s <= s1 + 1e-9), broad / 2 * np.clip(1 - np.clip((s1 - s) / deep, 0, 1) ** 3.2, 0, 1) ** .5, 0)
    v0 = np.where(s > s1 + 1e-9, broad / 2 * (1 - .25 * np.clip((s - s1) / (S - s1), 0, 1)), v0) / half
    v0 = np.where(s < s0 - 1e-9, .02, np.clip(v0, .004, .80))
    v0 = np.where(s > s1 + 1e-9, np.minimum(v0, .55), v0)
    col = [np.zeros(n), np.where(s > s1 + 1e-9, np.minimum(.030 / half, v0 * .5), v0 * .5), v0, v0 + (.86 - v0) * .40, np.maximum(.86, v0 + .02), np.full(n, .95), np.ones(n)]
    V = np.stack([-c for c in col[:0:-1]] + col, 1)
    m = V.shape[1]
    out = lambda a: 1 + a * PchipInterpolator(np.linspace(0, 1, 13), r.normal(0, .8, 13))(t) * np.clip(t / .15, 0, 1) * np.clip((1 - t) / .1, 0, 1)
    if form == "leaf":
        lobes = 1 + .055 * np.sin(s * TAU / .235 + .6) * np.clip((t - .16) / .1, 0, 1) * np.clip((.95 - t) / .15, 0, 1)
    else:
        lobes = 1
    side = np.where(V < 0, (half * out(.014) * lobes)[:, None], (half * out(.014) * lobes)[:, None])  # each edge has its own unevenness
    hollow = np.interp(t, [0, .07, .25, .6, 1], [0, .02, .34, .40, .34])[:, None] * half[:, None] * np.abs(V) ** 2.1
    hollow = hollow + .0015 * (np.abs(V) > .9) * r.normal(0, 1, (n, m)) * np.clip(t / .2, 0, 1)[:, None]
    rib = .017 * np.clip(1 - np.abs(V * side) / .030, 0, 1) * np.clip((s - s1) / .06, 0, 1)[:, None] * np.clip((1 - t) / .12, 0, 1)[:, None]
    swell = np.exp(-(s / .085) ** 2)[:, None]
    I = mid[:, None] + (V * side)[..., None] * x + (hollow + rib)[..., None] * inner[:, None]
    I = I + (swell * bar_[1] / 2)[..., None] * inner[:, None]
    ridge = .022 * np.exp(-(V * side / .05) ** 2) * np.clip((t - .1) / .15, 0, 1)[:, None] * (1 - t)[:, None]
    thick = (.005 + .013 * (1 - V ** 2)) * (1 - .55 * t)[:, None] + ridge + swell * bar_[1] * .9
    B = I - (thick + rib)[..., None] * inner[:, None]
    uv = np.stack([V * side + .55 + .23 * seed, np.repeat(s[:, None], m, 1) + .37 * seed], -1)
    c = m // 2
    a0, a1 = c - 2, c + 2
    i0 = 3
    whole = [(0, i0 + 1, 0, m - 1), (i0, fold + 1, 0, a0), (i0, fold + 1, a1, m - 1), (fold, n, 0, m - 1)]
    water = lambda i, j: i >= i0 and i < n - 4 and 2 <= j < m - 3
    own = chart_("blade"), chart_("blade")  # each side of the leaf is one piece of the light picture, whatever skins it wears: so it has no border, and twice the points are enough before, once behind
    for lo, hi, j0, j1 in whole:
        z = np.s_[lo:hi, j0:j1 + 1]
        for P, N, sign in ((I, soft_(I, inner), 1), (B, soft_(B, -inner), 0)):
            G = P[z]
            J = faces(hi - lo, j1 - j0 + 1)
            w = j1 - j0 + 1
            row, colm = J.min(1) // w + lo, (J % w).min(1) + j0
            skin = np.array(["watered" if sign and water(i, j) else "table" if sign and i > 1 else "forged" for i, j in zip(row, colm)])
            for name in np.unique(skin):
                own_, K = np.unique(J[skin == name], return_inverse=True)
                q.add("blades", str(name), *(v.reshape(-1, v.shape[-1])[own_] for v in (G, N[z], uv[z])), K.reshape(-1, 3), L=uv[z].reshape(-1, 2)[own_] * (2 if sign else 1), chart=own[1 - sign], only="near")
    # from across the room: the same leaf in few faces, its slit open
    R_ = np.unique(np.r_[0, i0, i0 + 3, fold, np.arange(fold, n, 3), n - 1])
    C_ = np.array([0, a0, c, a1, m - 1])
    J = faces(len(R_), 5)
    row, colm = R_[J.min(1) // 5], (J % 5).min(1)
    J = J[~((row >= i0) & (row < fold) & ((colm == 1) | (colm == 2)))]
    for P, N, skin in ((I, soft_(I, inner), "watered"), (B, soft_(B, -inner), "forged")):
        own_, K = np.unique(J, return_inverse=True)
        q.add("blades", skin, *(v[np.ix_(R_, C_)].reshape(-1, v.shape[-1])[own_] for v in (P, N, uv)), K.reshape(-1, 3), L=uv[np.ix_(R_, C_)].reshape(-1, 2)[own_] * (2 if skin == "watered" else 1), chart=own[skin == "forged"], only="far")
    for j, e in ((0, -1), (m - 1, 1)):
        rim(q, "rims", I[:, j], B[:, j], e * x)
    on = np.cos(lean_[-1]) * UP + np.sin(lean_[-1]) * f
    rim(q, "rims", I[-1], B[-1], on)
    for j, e in ((a0, 1), (a1, -1)):
        rim(q, "rims", I[i0:fold + 1, j], B[i0:fold + 1, j], e * x)
    rim(q, "rims", I[fold, a0:a1 + 1], B[fold, a0:a1 + 1], -UP)
    # the tongue: the same outline, turned forward round its fold
    base = I[fold, a0:a1 + 1]
    d = s1 - s[i0:fold + 1][::-1]
    rows = np.arange(i0, fold + 1)[::-1]
    off = ((base - I[fold, c]) @ f)
    X = np.stack([(V * side)[i, a0:a1 + 1] for i in rows])
    Z = d[:, None] + off[None] * np.clip(1 - d / (deep * .6), 0, 1)[:, None]
    o = I[fold, c]
    # beaten out thin towards its edge, which is nowhere straight
    e_ = np.abs(X) / np.maximum(np.abs(X).max(1), 1e-6)[:, None]
    out_ = np.clip(d / (deep * .25), 0, 1)
    even_ = np.r_[0, np.cumsum(np.hypot(np.diff(np.abs(X).max(1)), np.diff(d)))]
    even_ = even_ / even_[-1]
    X = X * (1 + .022 * PchipInterpolator(np.linspace(0, 1, 8), r.normal(0, 1, 8))(even_) * out_)[:, None]
    dip = -.0045 * out_[:, None] * np.maximum(e_ ** 3, np.clip((d / d.max() - .6) / .4, 0, 1)[:, None] ** 2) * (1 + .5 * PchipInterpolator(np.linspace(0, 1, 8), r.normal(0, 1, (8, X.shape[1])))(even_))
    top_ = o + X[..., None] * x + Z[..., None] * f + dip[..., None] * UP
    low = o + X[..., None] * x + Z[..., None] * f - (.0055 + .0125 * (1 - np.maximum(e_ ** 4, np.clip(d / d.max(), 0, 1)[:, None] ** 6)))[..., None] * UP
    Tuv = np.stack([X + .4 + .13 * seed, Z + .2], -1)
    up_ = np.broadcast_to(UP, top_.shape)
    TRAY.update(o=o, x=x, f=f, X=X, Z=Z, high=LinearNDInterpolator(np.stack([X.ravel(), Z.ravel()], 1), top_[..., 1].ravel()))
    q.add("tables", "table", top_, soft_(top_, np.broadcast_to(UP, (len(top_), 3))), Tuv, faces(*top_.shape[:2]), L=Tuv * FINE)
    q.add("tables", "forged", low, -up_, Tuv, faces(*top_.shape[:2]))
    E = np.concatenate([top_[:, 0], top_[::-1, -1]])
    L = np.concatenate([low[:, 0], low[::-1, -1]])
    rim(q, "rims", E, L, unit((E - (o + f * deep * .3)) * [1, 0, 1]), skin="forged")
    return o, I[-1, c], on


def lamp(H, tip, along, f, x, aim, value, across):
    """A small shade under the curled tip; the light falls on the work from in front and above. across: the size of what it lights, so that the hollow behind stays dark."""
    q = H.q
    p = tip + along * .012 - UP * .030
    d = unit(aim - p)
    tube(q, "arms", "bar", np.array([tip - along * .05, tip + along * .01, p - d * .035]), .009, 5, up=x)
    spun(q, "arms", "forged", [(.012, -.050), (.028, -.040), (.034, 0), (.042, .022)], p, d, 24)
    spun(q, "arms", "filed", [(.042, .022), (.038, .022), (.032, .004)], p, d, 24)
    spun(q, "arms", "lampglow", [(.033, .006), (0, .007)], p, d, 10)
    L = float(np.linalg.norm(aim - p))
    H.light("work", "SPOT", p + d * .03, value * L * L / .12, (1, .86, .68), size=.025, to=aim, wide=round(max(24, math.degrees(2 * math.atan(.62 * across / L)) + 10), 1), blend=.7)


def leaning(size, lean):
    """The turn that leans a work back (or tips it forward), its lowest point on the table; and the box it takes."""
    w, h, d = size
    a = math.radians(lean)
    pose = [[1, 0, 0], [0, math.cos(a), math.sin(a)], [0, -math.sin(a), math.cos(a)]]
    return dict(pose=pose, shift=[0, d / 2 * abs(math.sin(a)), h / 2 * math.sin(a)]), (w, h * math.cos(a) + d * abs(math.sin(a)), d * math.cos(a) + h * abs(math.sin(a)))


def easel(q, at, f, x, box_, lean, t):
    w, h, d = box_
    for e in (-1, 1):
        c = at + x * e * .28 * w
        P = [c + f * (d / 2 + t) + UP * .16 * h, c + f * (d / 2 + t) + UP * t, c - f * (d / 2 + t) + UP * t, c - f * (d / 2 + t) + UP * .5 * h]
        tube(q, "holder", "filed", np.array(P), t, 5, up=x)


def post(q, c, f, x, high, deep, seed):
    """A forged upright: its foot beaten broad, drawn thin upwards, the end bent forward under the work with a small lip."""
    P = [c - f * deep * .5, c - f * deep * .5 + UP * high * .30, c - f * deep * .5 + UP * high * .68, c - f * deep * .46 + UP * (high - .022), c - f * deep * .20 + UP * (high - .006), c + f * deep * .28 + UP * (high - .006), c + f * deep * .52 + UP * (high + .008)]
    L, s = even(np.array(P), .012, 20)
    t = s / s[-1]
    bar(q, "holder", L, x * .02 + f, np.interp(t, [0, .05, .16, .5, .8, 1], [.030, .026, .016, .012, .014, .019]), np.interp(t, [0, .05, .16, .5, .8, 1], [.022, .018, .015, .012, .008, .005]), seed, edge=.003, rough=.09, plain="table")


TRAY = {}  # the tongue made last: its middle, its ways across and forward, and how high it lies at every place
SEGMENTS = {"1": "bc", "2": "abged", "3": "abgcd", "5": "afgcd", "6": "afgedc", ".": ".", ":": ":"}


def free(text, across, taken, high=.011):
    """A place for a mark on the tongue: as near its front edge as can be, clear of the edge and before the things that stand there, not behind them. taken: (across, forward, half breadth, half depth)."""
    h = np.array([breadth(text, high) / 2 + .006, high / 2 + .007])
    best = None
    for t in np.arange(TRAY["Z"].max(), .02, -.003):
        for u in across + np.arange(-.08, .081, .005):
            rim_ = [(u + a * h[0], t + b * h[1]) for a in (-1, 0, 1) for b in (-1, 0, 1)]
            if np.isnan(TRAY["high"](rim_)).any() or any(abs(u - a) < h[0] + c and t < b + h[1] + d for a, b, c, d in taken):
                continue
            cost = 3 * abs(u - across) + .8 * (TRAY["Z"].max() - t)
            if best is None or cost < best[0]:
                best = cost, u, t
    assert best, ("no place for the mark", text)
    return best[1:]


def breadth(text, high=.011):
    w, t = high * .55, high * .15
    return sum(t * 2.4 if c in ".:" else t * 1.4 if c == "1" else w + t * 1.6 for c in text)


def mark(q, place, text, high=.011):
    """How many times its true size a piece has, in small bright strokes laid into the tongue: 1:1 before the work itself, 3:1 before its enlargement."""
    f, x = TRAY["f"], TRAY["x"]
    at = TRAY["o"] + x * place[0] + f * place[1]
    # a small plate leaning towards the visitor carries them
    b, back = breadth(text, high) / 2 + .004, high / 2 + .003
    foot = [(place[0] + i * b, place[1] + back) for i in (-1, 0, 1)]
    at = TRAY["o"] + x * place[0] + f * (place[1] + back)
    at[1] = TRAY["high"](foot).min() - .0005
    rise, n = unit(.57 * UP - .82 * f), unit(.82 * UP + .57 * f)
    lie = lambda P: at + ((P - at) @ x)[:, None] * x + (back - (P - at - f * -back) @ f)[:, None] * rise + n * .0009
    C = np.array([at + x * i * b + rise * j * 2 * back for i, j in ((-1, 0), (1, 0), (1, 1), (-1, 1))])
    q.add("holder", "table", C, np.broadcast_to(n, C.shape), np.stack([(C - at) @ x, (C - at) @ rise], 1) + .3, np.array([[0, 1, 2], [0, 2, 3]]))
    D_ = C.copy()
    D_[:, 1] = at[1] - .004
    for i in range(4):
        E = np.array([D_[i], D_[(i + 1) % 4], C[(i + 1) % 4], C[i]])
        o = unit(np.cross(E[1] - E[0], UP))
        o = o * np.sign(o @ ((E[0] + E[1]) / 2 - C.mean(0)) or 1)
        q.add("holder", "table", E, np.broadcast_to(o, E.shape), np.stack([(E - E[0]) @ unit(E[1] - E[0]), E[:, 1] - at[1]], 1) + .3, np.array([[0, 1, 2], [0, 2, 3]]))
    w, t = high * .55, high * .15
    s = {"a": (0, 1, w, 1), "g": (0, .5, w, .5), "d": (0, 0, w, 0), "f": (0, .5, 0, 1), "b": (w, .5, w, 1), "e": (0, 0, 0, .5), "c": (w, 0, w, .5)}
    wide = lambda c: breadth(c, high)
    u = -breadth(text, high) / 2
    for c in text:
        parts = [(0, v, 0, v) for v in ((.28, .72) if c == ":" else (.02,))] if c in ".:" else [(w, 0, w, 1)] if c == "1" else [s[k] for k in SEGMENTS[c]]
        for a, b, d, e in parts:
            left = w if c == "1" else 0
            m = at - f * back + x * (u + (a + d) / 2 - left) - f * high * ((b + e) / 2 - .5)
            h = np.array([abs(d - a) / 2 + t / 2, abs(e - b) * high / 2 + t / 2 * (1 if e == b or c == "1" else -1)])  # the strokes meet, none lies on another
            P = lie(np.array([m + x * i * h[0] - f * j * h[1] for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))
            q.add("holder", "mark", P, np.broadcast_to(n, P.shape), np.stack([(P - at) @ x, (P - at) @ f], 1) + .2, np.array([[0, 1, 2], [0, 2, 3]]))
        u += wide(c)


class Group:
    def __init__(self, H, b):
        self.H, self.b, self.g = H, b, GROUPS[b]
        self.fr, self.q, self.seed = Frame(H, b), H.q, b + 1

    def arm(self, P, deg, cell, square, end, twist=()):
        """An arm from the cut to the root of its leaf: first a third of the bar, then drawn out square."""
        self.seed += 1
        L, s = even(P, .050 if twist else .085)
        z = s[-1]
        stay = min(.60, z * .55)
        k = lambda v: np.interp(s, [0, .07, stay, max(z * .8, stay), z], [v[0], v[0], v[1], v[1], v[2]])
        f = self.fr.front(np.interp(s, [0, z * .85, z], [0, deg, deg]))
        self.arms.append(Arm(L, s, f, k((cell[1] - cell[0], square, end[0])), k((THICK, square, end[1])), cell, twisted(s, *twist) if twist else None))
        return L, s, f

    def trunk(self):
        q, fr = self.q, self.fr
        f = fr.front(0.0)
        y = np.r_[0, .05, .11, WARM, CROTCH - np.array([.27, .20, .14, .09, .05, .02])]
        self.H.bodies[f"slit{self.b}"] = B = Body(fr.at(0, 0), f, THICK / 2, CROTCH, y, WARM, self.arms, corner=.018, swell=.012, open_=.022, m=2, foot=(.26, .07), seed=self.b + 7, long=.42, bend=2, blow=.046, deep=.6)
        B.add(q, "split", f"slit{self.b}", fine=FINE, back=-f)
        collar(q, "split", fr.at(0, WARM), f, THICK / 2 + .004, .022, .024, .085, self.b + 3, fine=FINE)
        x = np.cross(UP, f)
        c = fr.at(0, 0)
        box(q, "bars", "forged", (c - x * .43)[[0, 2]], (c + x * .43)[[0, 2]], .86, .030, 0, .010)
        for e in (-1, 1):
            for g in (-1, 1):
                head(q, c + x * e * .35 + f * g * .35 + UP * .030, UP, .036, 5 * e + g)
        self.H.light("fork", "POINT", fr.at(0, FORK - .02, -THICK / 2 - .34), 6.0, (1, .36, .10), size=.16)

    def tie(self, L, s, f, at, square, seed, high=.07, rivet=.026):
        """A collar round an arm, `at` metres from the cut."""
        i = int(np.argmin(np.abs(s - at)))
        band(self.q, L[i], unit(L[min(i + 1, len(L) - 1)] - L[max(i - 1, 0)]), f[i], square * 1.24, square * 1.24, high, seed, rivet=rivet)

    def scrolls(self, L, s, f, at, e):
        """Fine work of gates: two scrolls and two small leaves spring from one collar."""
        i = int(np.argmin(np.abs(s - at)))
        t = unit(L[i + 1] - L[i - 1])
        t = unit(t - UP * (t @ UP))
        for up, r0, long, deg in ((1, .165, .26, 38), (-1, .125, .20, -34)):
            c = coil((0, 0), deg, up, r0, .030, 470)[::2]
            P = L[i] + UP * up * .055 + c[:, :1] * t + c[:, 1:] * UP
            n = len(P)
            bar(self.q, "bars", P, f[i], np.linspace(.058, .026, n), np.linspace(.062, .034, n), self.seed + 90 + up, edge=.009)
            d = unit(-t + UP * up * .55)
            sprig(self.q, L[i] + UP * up * .070 + f[i] * .035, d, f[i], long, up + 2)
        self.tie(L, s, f, at, .140, int(at * 10), .075)

    def build(self):
        g, q, fr = self.g, self.q, self.fr
        form, stands = g["form"], g["stands"]
        four = len(stands) == 4
        a = THICK / len(stands)
        self.placed, self.arms = {}, []
        square = {"plain": .185, "twist": .150, "leaf": .140}[form]
        for n, (deg, high, wide, broad, deep, over) in stands.items():
            e = 1 if deg > 0 else -1
            u = 0 if deg == 0 else e * a * (1 if not four else .5 if abs(deg) < 30 else 1.5)
            cell = (u - a / 2, u + a / 2, -THICK / 2, THICK / 2)
            cell = tuple(math.copysign(THICK / 2, v) if abs(abs(v) - THICK / 2) < 1e-6 else v for v in cell)
            low = {0: .10}.get(deg, .13)
            root = high - deep - low
            f, x = fr.front(deg), np.cross(UP, fr.front(deg))
            end = (.130, .105)
            T = np.radians(abs(deg))
            if deg == 0:
                P = [fr.at(0, y, -.01 * i) for i, y in enumerate((FORK - .02, (FORK + root) / 2, root + .02))]
                twist = ()
            elif four and abs(deg) < 30:
                P = [fr.at(e * a / 2, FORK - .02), fr.at(e * (a / 2 + .012), FORK + .10), fr.at(e * .20, .80), fr.at(e * .50, .865, -.05), *(fr.on(e * v, y) for v, y in ((15.5, .800), (19.5, .845), (21, root + .02)))]
                twist = [(.42, .92, 3)]
            elif four:
                P = [fr.at(e * 1.5 * a, FORK - .02), fr.at(e * (1.5 * a + .015), FORK + .04), fr.at(e * .36, .650, .03), *(fr.on(e * v, y, .04) for v, y in ((17, .600), (32, .560), (46, .585), (55, .67))), *(fr.on(e * v, y) for v, y in ((60.6, .82), (62, root + .02)))]
                twist = [(.70, 1.35, 4), (1.75, 2.40, 4)]
            else:
                P = [fr.at(e * a, FORK - .02), fr.at(e * (a + .015), FORK + .05), fr.at(e * .34, .735, .02), *(fr.on(e * v, y, .02) for v, y in ((14, .775), (28, .700), (42, .640), (52, .665))), *(fr.on(e * v, y) for v, y in ((58.6, .77), (60, root + .02)))]
                twist = [(.66, 1.22, 3)] if form == "leaf" else ()
            L, s, F = self.arm(P, deg, cell, square, end, twist)
            if form == "plain" and deg:
                self.tie(L, s, F, .80, square, n, .095, .034)
                self.tie(L, s, F, 1.95, square * .98, n + 3, .095, .034)
            if form == "leaf" and deg:
                self.scrolls(L, s, F, 1.62, e)
            fold, tip, along = blade(q, fr.on(deg, root), x, f, wide, (deep + low, broad, deep), over, form, n, end)
            band(q, fr.on(deg, root + .005), UP, f, end[0] * 1.30, end[1] * 1.36, .060, n + 20, rivet=.022)
            self.place(n, fold, tip, along, f, x, broad, deep)
        self.trunk()
        self.shoots(form)
        p = fr.at(-5.4 if self.b == 90 else 5.4, 4.6, -R + .25)  # from the side and steep: what misses the works falls on the floor and out of the mouth of the bell, not on its wall
        aim = fr.at(0, .50, -.8)
        self.H.light("wash", "SPOT", p, 9 * float(np.linalg.norm(aim - p)) ** 2, (1, .93, .84) if self.b == 0 else (1, .86, .68), size=.18, to=aim, wide=42, blend=1.0)
        plan = lambda P: [[round(float(v), 3) for v in p[[0, 2]]] for p in P]
        w = max(abs(v[0]) for v in stands.values())
        d = np.linspace(-w - 5, w + 5, 7)
        return [plan([fr.at(i * .46, 0, j * .46) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])] + [plan([fr.on(d[i], 0, -.20), fr.on(d[i + 1], 0, -.20), fr.on(d[i + 1], 0, .12), fr.on(d[i], 0, .12)]) for i in range(6)]

    def shoots(self, form):
        """Small empty leaves and a tendril spring from the arms: the group is a branch of the tree, not a row of holders."""
        fr = self.fr
        four = len(self.g["stands"]) == 4
        for i, (deg, y, long, kind, lean) in enumerate(((-34, .66, .62, 0, -.5), (35, .68, .52, 2, .5), (-43, .62, .40, 1, .7), (41, .60, .46, 1, -.4)) if not four else ((-43, .60, .56, 0, -.4), (42, .60, .60, 2, .4), (3, .98, .44, 1, .1))):
            p, f = fr.on(deg, y + .05), fr.front(deg)
            x = np.cross(UP, f)
            petal(self.q, "leaves", p, UP + x * lean, f, long, kind, 900 + self.b + i)
        for i, (deg, e) in enumerate(((-27, 1), (28, -1))):
            p, f = fr.on(deg, .74 if not four else .66), fr.front(deg)
            x = np.cross(UP, f)
            u = np.linspace(0, 1, 7)
            G = np.stack([.10 * np.sin(math.pi * u), .42 * u], 1)
            G = np.concatenate([G, coil(G[-1], 105, 1, .115, .022, 500)[1::3]])
            P = p + e * G[:, :1] * x + G[:, 1:] * UP
            wire(self.q, "tendrils", P, f, .046, .020)

    def place(self, n, fold, tip, along, f, x, broad, deep):
        """A work on the tongue of its leaf, with the holder it needs."""
        q, H = self.q, self.H
        w = WORKS["iron"][n]
        size = (w["width"], w["height"], w["depth"])
        if n == 10:
            # two tools of one smithy, side by side in their true size; behind them, three times as large, first the hardy, then the head of the hammer
            k = LARGE[10]
            for i, w, side, big in ((10, w, -.075, (.035, .165)), (110, WORKS["iron"][110], .085, (.105, .070))):
                size = (w["width"], w["height"], w["depth"])
                lay, _ = leaning(size, 12)
                lay2, room2 = leaning([v * k for v in size], 12)
                at = fold + f * (deep - .068) + x * side
                b_ = fold + f * big[0] + UP * big[1]
                for e in (-1, 1):
                    c = b_ + x * e * .28 * room2[0]
                    post(q, c - UP * big[1], f, x, big[1], .055, 40 + i + e)
                mark(q, free("1:1", side, [(side, deep - .068, size[0] / 2, .016)]), "1:1")
                self.placed[i] = dict(at=at, big=b_, k=k, lay=lay, lay2=lay2, turn=math.degrees(math.atan2(f[0], f[2])), size=size, f=f, x=x)
            lamp(H, tip, along, f, x, fold + f * deep * .45 + UP * .11, LAMP.get(n, 17), .40)
            mark(q, (.02, .150), "3:1")
            for p, aim, value, wide in (
                    (f * .27 + x * .56 + UP * .34, f * .15 + x * .04 + UP * .06, 5.5, 26),  # the hardy is dark: it reads only with light that grazes it
                    # across the hammer, so that the blows on it show: two narrow ones, which pass over the hardy
                    (f * .22 - x * .62 + UP * .40, f * .035 - x * .08 + UP * .205, 24, 11),
                    (f * .22 - x * .62 + UP * .40, f * .035 + x * .08 + UP * .205, 24, 11),
                    (f * .22 - x * .62 + UP * .40, f * (deep - .068) - x * .075 + UP * .012, 21, 10),  # the true hammer
                    (f * .27 + x * .56 + UP * .34, f * (deep - .068) + x * .085 + UP * .010, 8, 9)):  # the true hardy
                H.light("work", "SPOT", fold + p, value * float(np.linalg.norm(aim - p)) ** 2 / .12, (1, .90, .76), size=.03, to=fold + aim, wide=wide, blend=.8)
            return
        lean = {4: 12, 2: 14, 7: -62, 9: 14, 11: 8}.get(n, 0)
        lay, room = leaning(size, lean)
        k = LARGE.get(n)
        lay2, room2 = leaning([v * (k or 0) for v in size], 10)
        spot = fold + f * (deep - room[2] / 2 - .045 if k else max(deep * .50, room[2] / 2 + .08))
        big = None
        if k:
            high = room[1] + .03
            big = fold + f * (room2[2] / 2 + .035) + UP * high
            c = big - UP * high
            for e in (-1, 1):
                post(q, c + x * e * .28 * room2[0], f, x, high, min(.05, room2[2] + .02), 60 + n + e)
            easel(q, big, f, x, room2, 10, .005)
            there = [(0, float((spot - fold) @ f), room[0] / 2, room[2] / 2)]
            one = free("1:1", 0, there)
            mark(q, one, "1:1")
            text = f"{k:g}:1"
            mark(q, free(text, broad * .27, [(0, there[0][1], room[0] / 2 + .012, there[0][3])] + [(*one, breadth("1:1") / 2 + .012, .012)] + [(e * .28 * room2[0], float((c - fold) @ f), .02, .04) for e in (-1, 1)]), text)
        if n in (4, 2, 9, 11, 7):
            easel(q, spot, f, x, room, lean, max(.0014, .010 * room[1]))
        if n == 3:
            turned(q, "holder", "filed", [(.052, 0), (.052, .018), (.046, .024), (.043, .018)], spot, 48)
            m = spot + UP * .33
            torus(q, "holder", "filed", m, .018, .0045, 0, 18, 5)
            tube(q, "holder", "filed", np.array([m - f * .020, m - f * (deep * .5 + .01)]), .006, 5, up=UP)
        if n == 8:
            turned(q, "holder", "forged", [(.060, 0), (.056, .014), (.030, .030), (.024, .075), (.040, .095), (.075, .108), (.078, .112), (0, .118)], spot, 48)
            spot = spot + UP * .02
        mid = (big + UP * room2[1] * .45) if k else spot + UP * room[1] * .5
        lamp(H, tip, along, f, x, mid, LAMP.get(n, 17), math.hypot(max(room[0], room2[0] if k else 0), room[1] + (room2[1] if k else 0)))
        if n in TRUE:
            p, aim, (value, wide) = np.array(H.lights[-1]["at"]), spot + UP * room[1] * .5, TRUE[n]
            H.light("work", "SPOT", p, value * float(np.linalg.norm(aim - p)) ** 2 / .12, (1, .86, .68), size=.025, to=aim, wide=wide, blend=.7)
        self.placed[n] = dict(at=spot, big=big, k=k, lay=lay, lay2=lay2, turn=math.degrees(math.atan2(f[0], f[2])), size=size, f=f, x=x)


def everything(H):
    placed, blocked, H.bodies = {}, [], {}
    for b in GROUPS:
        G = Group(H, b)
        blocked += [{"what": "split bar", "floor": 0, "high": 1.0, "poly": p} for p in G.build()]
        placed.update(G.placed)
    from tree import Tree
    blocked += Tree(H, {b: Frame(H, b).land for b in GROUPS}).build()
    return placed, blocked


def body(q, n, p):
    """Plain bodies of the true size in place of works that have no file yet; never exported."""
    w, h, d = p["size"]
    c, f, x = np.array(p["at"], float), p["f"], p["x"]
    M = np.array(p["lay"]["pose"])
    A = np.stack([x, UP, f], 1)
    go = lambda P: c + (np.asarray(P) @ M.T + p["lay"]["shift"]) @ A.T

    class Turned:
        def add(self, name, skin, P, N, T, I, **k):
            q.add(name, skin, go(P), np.asarray(N) @ M.T @ A.T, T, I, **k)

    t = Turned()
    q.only = "fine"
    if n == 8:
        g = np.linspace(0, math.pi / 2, 12)
        spun(t, "only-work", "standin", np.r_[[(.98, .0), (1.0, .10), (.80, .22), (.74, .32)], np.stack([.74 * np.cos(g) ** .7, .32 + .64 * np.sin(g)], 1)] * [w / 2, h], (0, 0, 0), UP, 36)
    elif n == 3:
        spun(t, "only-work", "standin", np.array([(0, 0), (.24, .005), (.26, .03), (.16, .05), (.15, .25), (.19, .26), (.15, .28), (.15, .74), (.40, .76), (.40, .97), (.2, 1), (0, 1)]) * [w / 2, h], (0, 0, 0), UP, 20)
        for i in range(8):
            a = i * TAU / 8
            o = np.array([math.cos(a), 0, math.sin(a)])
            e = np.array([(.3, .75), (.95, .80), (1, .86), (.95, .93), (.3, .98)]) * [w / 2, h]
            P = np.array([o * r + UP * y for r, y in e])
            for s in (-1, 1):
                nn = np.cross(o, UP) * s
                t.add("only-work", "standin", P + nn * .002, np.broadcast_to(nn, P.shape), e, np.array([[0, i, i + 1] for i in range(1, 4)]))
    elif n == 4:
        spun(t, "only-work", "standin", np.array([(.16, -.5), (.92, -.5), (1, -.2), (1, .2), (.92, .5), (.16, .5), (.16, -.5)]) * [h / 2, d], (0, h / 2, 0), (0, 0, 1), 40)
    else:
        box(t, "only-work", "standin", (-w / 2, 0), (w / 2, 0), d, h, 0, min(w, h, d) * .25)
    q.only = None
