"""The Split Bar: one great square bar for each group, split hot with the chisel into arms that hold the works.

Each group has its own frame: u metres to the side, y up, w metres away from the middle of the room. A visitor in the middle sees u to the right.
An arm is a square bar with four hammered faces and four filed edges. It lies in the plane of the group, is twisted only in stretches, and ends in a scroll round a plate of watered steel.
"""
import math

import numpy as np

import layout as Y
from form import WORKS
from parts import TAU, box, faces, spun, torus, tube, turned, unit, way

UP = np.array([0, 1.0, 0])
FAR = 5.35
FORK = .70
GROUPS = {
    0: dict(form="twist", stands={10: (-1.56, 1.40), 6: (-.545, 1.60), 7: (.545, 1.60), 2: (1.56, 1.40)}, R=.43, bend=1.05),
    90: dict(form="plain", stands={4: (-1.27, 1.47), 3: (0, 1.58), 8: (1.27, 1.47)}, R=.46, mid=.52, bend=.62),
    270: dict(form="leaf", stands={9: (-1.27, 1.47), 5: (0, 1.58), 11: (1.27, 1.47)}, R=.46, mid=.52, bend=.62),
}
SLOPE = .42
LOW = {3: -.40, 5: -.20, 8: -.21}
LARGE = {4: 5}
LAMP = {3: 6.0, 4: 5.0, 5: 5.0, 8: 5.0}
EXTRA = {10: dict(id="iron-10", title="hammer head and hardy", size=(.1135, .0609, .0372)), 11: dict(id="iron-11", title="door lock", size=(.278, .148, .030))}


class Frame:
    def __init__(self, H, b, bend):
        a = math.radians(b) + H.az
        self.out, self.side = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
        self.c, self.bend = np.array([H.C[0], 0, H.C[2]]), bend

    def w(self, u):
        d = (np.abs(u) - self.bend) / .10
        return -SLOPE * .10 * np.where(d > 20, d, np.log1p(np.exp(np.clip(d, -30, 20))))

    def at(self, u, y, w=0.0):
        u = np.asarray(u, float)
        return self.c + (FAR + self.w(u) + w)[..., None] * self.out + u[..., None] * self.side + np.asarray(y, float)[..., None] * UP

    def front(self, u):
        e = 1e-3
        k = (self.w(np.asarray(u, float) + e) - self.w(np.asarray(u, float) - e)) / (2 * e)
        return unit(-self.out + np.asarray(k)[..., None] * self.side)


def even(P, step):
    """The way through the points, with one place about every `step` metres, closer where it bends hard."""
    L = np.asarray(P, float)
    L = L[np.r_[True, np.linalg.norm(np.diff(L, axis=0), axis=1) > 1e-6]]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]
    g = np.linspace(0, s[-1], 800)
    X = np.stack([np.interp(g, s, L[:, i]) for i in range(2)], 1)
    a = np.unwrap(np.arctan2(*np.gradient(X, axis=0).T[::-1]))
    k = np.convolve(np.abs(np.gradient(a, g)), np.ones(25) / 25, "same")
    c = np.r_[0, np.cumsum(np.maximum(1 / step, k / math.radians(17))[1:] * np.diff(g))]
    t = np.interp(np.linspace(0, c[-1], max(4, int(c[-1]) + 1)), c, g)
    return np.stack([np.interp(t, s, L[:, i]) for i in range(2)], 1), t


def arc(c, R, a0, a1, n=60):
    a = np.radians(np.linspace(a0, a1, n))
    return np.stack([c[0] + R * np.cos(a), c[1] + R * np.sin(a)], 1)


def coil(p, heading, side, r0=.125, r1=.032, turn=430):
    """A closing scroll that begins at p in the given heading; side 1 turns left, -1 right."""
    n = 70
    t = np.linspace(0, 1, n)
    r = r0 * (r1 / r0) ** t
    a = math.radians(heading) + side * np.radians(turn) * t
    ds = r * math.radians(turn) / (n - 1)
    return np.array(p) + np.cumsum(np.stack([np.cos(a) * ds, np.sin(a) * ds], 1), 0)


def bar(q, name, P, front, wide, deep, seed, twist=None, hot=None, edge=.015, plain="forged"):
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
    dent = lambda: 1 + np.convolve(r.normal(0, .030, n + 2), [.25, .5, .25], "valid")[:n]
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
        parts = [("fork", 0, n)] if h.max() <= 1.0 or h[0] < 1 and h[-1] < 1 else [("fork", 0, k + 1), (plain, k, n)] if h[0] < 1 else [(plain, 0, int(np.argmax(h < 1.0)) + 1), ("fork", int(np.argmax(h < 1.0)), n)]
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
                q.add(name, skin, Q[z], np.stack([M[z], M[z]], 1), t, faces(hi - lo, 2))
    for i in range(4):
        x0, y0 = corner(i, True)
        x1, y1 = corner(i, False)
        p0, p1 = put(x0, y0), put(x1, y1)
        d = unit(ring[i][2] * B + ring[i][3] * A)
        q.add(name, "filed", np.stack([p0, p1], 1), np.stack([d, d], 1), np.stack([np.stack([s + off[i], 0 * s], 1), np.stack([s + off[i], 0 * s + 1.4 * edge], 1)], 1), faces(n, 2))
    for k, z in ((0, -1), (-1, 1)):
        C = np.array([put(*corner(i, j))[k] for i, j in ((0, False), (0, True), (1, True), (1, False), (2, False), (2, True), (3, True), (3, False))])
        q.add(name, "filed", C, np.broadcast_to(T[k] * z, C.shape), np.stack([(C - P[k]) @ B[k], (C - P[k]) @ A[k]], 1) + .5, np.array([[0, j, j + 1] for j in range(1, 7)]))
    return s


def twisted(s, *stretches):
    """The angle of the twist along the bar: (from, to, quarter turns); it sets in and ends softly, between them the bar is plain."""
    f = np.zeros_like(s)
    for a, b, n in stretches:
        t = np.clip((s - a) / (b - a), 0, 1)
        f += n * math.pi / 2 * (t - np.sin(TAU * t) / TAU * .55)
    return f


def head(q, p, n, r, seed):
    g = Y.rng(78, int(abs(seed)) + 60 * (seed < 0))
    spun(q, "bars", "filed", np.array([(r * 1.05, -.004), (r, r * .20), (r * .62, r * .46), (0, r * .52)]) * [1, 1], p, unit(np.asarray(n) + g.normal(0, .05, 3)), 9)


def band(q, p, axis, front, wide, deep, high, seed, skin="collar"):
    """A collar: a flat bar laid hot round the bars, closed by one rivet in front."""
    z = unit(np.asarray(axis, float))
    A = unit(front - z * (front @ z))
    B = np.cross(z, A)
    a, b, c = wide / 2, deep / 2, .012
    o = np.array([(a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c), (-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b)])
    m = np.array([(0, 1), (-1, 0), (-1, 0), (0, -1), (0, -1), (1, 0), (1, 0), (0, 1)], float)
    for i in range(8):
        d = o[[i, i + 1]]
        nn = unit(np.array([d[1, 1] - d[0, 1], -(d[1, 0] - d[0, 0])]))
        nn = nn * (1 if nn @ d.mean(0) > 0 else -1)
        N = nn[0] * B + nn[1] * A
        for lo, hi, k, sk in ((-high / 2 + .006, high / 2 - .006, 0, "forged"), (high / 2 - .006, high / 2, .6, "filed"), (-high / 2 + .006, -high / 2, -.6, "filed")):
            P = np.array([[p + (e[0] * (1 - (.004 / a if j and k else 0))) * B + e[1] * (1 - (.004 / b if j and k else 0)) * A + y * z for e in d] for j, y in enumerate((lo, hi))])
            q.add("bars", sk, P, np.broadcast_to(unit(N + k * z), P.shape), np.array([[(np.linalg.norm(d[1] - d[0]) * e + i * .1, y + .3 * seed) for e in (0, 1)] for y in (lo, hi)]), faces(2, 2))
    for e in (-1, 1):
        C = np.array([p + x * B + y * A + e * high / 2 * z for x, y in o[:-1]])
        q.add("bars", "forged", C, np.broadcast_to(e * z, C.shape), o[:-1] + .5, np.array([[0, j, j + 1] for j in range(1, 7)]))
    head(q, p + A * b, A, .020, seed)


def leaf(q, p, along, front, long, seed):
    """A leaf beaten out of the bar: a ridge in the middle, the point turned a little to the visitor."""
    x = unit(along - front * (along @ front))
    y = np.cross(front, x)
    t = np.linspace(0, 1, 8)
    w = long * .30 * np.sin(math.pi * np.clip(t * .96 + .04, 0, 1)) ** .8 * (1 - .35 * t)
    lift = .10 * long * t + .30 * long * t ** 4
    P = np.stack([p + x * (long * t)[:, None] + y * (e * w)[:, None] + front * (lift - abs(e) * w * .38)[:, None] for e in (-1, 0, 1)], 1)
    for i in (0, 1):
        Q = P[:, i:i + 2]
        N = np.cross(np.gradient(Q, axis=0), np.broadcast_to((Q[:, 1:] - Q[:, :1]), Q.shape))
        N[np.linalg.norm(N, axis=-1) < 1e-9] = front
        N = unit(N)
        N = N * np.where(np.einsum("ijk,k->ij", N, front) < 0, -1, 1)[..., None]
        uv = np.stack([np.stack([(long * t), e * w + .3 * seed], 1) for e in (i - 1, i)], 1)
        q.add("bars", "filed", Q + front * .003, N, uv, faces(8, 2))
        q.add("bars", "forged", Q - front * .003, -N, uv, faces(8, 2))


def plate(q, fr, u, y, r, seed):
    """The plate behind a work: watered steel, a little hollow, its rim filed bright; the same behind."""
    f = fr.front(u)
    c = fr.at(u, y, .012)
    x = np.cross(UP, f)
    a = np.linspace(0, TAU, 49)
    rr = np.array([0, .35, .70, 1.0]) * (r - .012)
    hollow = .018 * (np.array([0, .35, .70, 1.0]) ** 2 - 1)
    ring = np.cos(a)[:, None] * x + np.sin(a)[:, None] * UP
    for side in (1, -1):
        P = c + rr[:, None, None] * ring[None] + (hollow + side * .004)[:, None, None] * f
        N = unit(side * f - side * (.036 * rr / r ** 2)[:, None, None] * ring[None])
        uv = np.stack([rr[:, None] * np.cos(a) + .55 + .23 * seed, rr[:, None] * np.sin(a) + .55 + .37 * seed], -1)
        q.add("plates", "watered", P, N, uv, faces(4, 49))
    spun(q, "plates", "filed", [(r - .014, .003), (r - .004, .010), (r, .004), (r, -.004), (r - .004, -.010), (r - .014, -.003)], c, f, 48)


def table(q, fr, u, y, wide, deep, seed, w=-.012):
    """The tongue on which a work stands: a flat piece of the bar beaten out, its edge filed; below it a small scroll carries it."""
    f = fr.front(u)
    x = np.cross(UP, f)
    base = fr.at(u, y, w)
    a = np.linspace(-math.pi / 2, math.pi / 2, 15)
    k = .55
    E = np.stack([np.sign(np.sin(a)) * np.abs(np.sin(a)) ** k * wide / 2, np.abs(np.cos(a)) ** k * deep], 1)
    P = lambda s, h: base + (E[:, :1] * s) * x + (E[:, 1:] * s) * f + h * UP
    side = np.stack([P(1, -.034), P(1, -.006)])
    m = unit(np.gradient(E, axis=0))
    N = m[:, 1:] * -x + m[:, :1] * f
    N = N * np.where(np.einsum("ij,ij->i", N, E[:, :1] * x + E[:, 1:] * f) < 0, -1, 1)[:, None]
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(E, axis=0), axis=1))]
    q.add("tables", "forged", side, np.stack([N, N]), np.stack([np.stack([l, 0 * l + v], 1) for v in (0, .028)]), faces(2, 15))
    q.add("tables", "filed", np.stack([P(1, -.006), P(.985, 0)]), np.stack([unit(N + UP)] * 2), np.stack([np.stack([l, 0 * l + v], 1) for v in (0, .010)]), faces(2, 15))
    for h, s, n, skin in ((0, .985, 1, "table"), (-.034, 1, -1, "forged")):
        C = np.concatenate([[base + h * UP + f * deep * .4], P(s, h)])
        q.add("tables", skin, C, np.broadcast_to(n * UP, C.shape), np.concatenate([[[0, deep * .4]], E * s]) + [.5 + seed * .13, .3], np.array([[0, i, i + 1] for i in range(1, 15)]))
    z = np.array([(.0, -.20), (.035, -.215), (.10, -.18), (.13, -.12), (.115, -.065), (deep * .55, -.038)])
    P = way([base + f * a_ + UP * b_ for a_, b_ in z], 4)
    bar(q, "tables", P, x, .030, .034, 300 + seed, edge=.005)
    return base


def lamp(H, fr, u, y, R, aim, value, wide=78):
    q = H.q
    f = fr.front(u)
    root = fr.at(u, y + R + .01, -.01)
    p = fr.at(u, y + R - .01, 0) + f * .60
    P = way([root, root + f * .10 + UP * .085, root + f * .40 + UP * .11, p + UP * .055], 5)
    tube(q, "arms", "bar", P, .0085, 5, up=np.cross(f, UP))
    d = unit(aim - p)
    spun(q, "arms", "forged", [(.012, -.060), (.026, -.050), (.032, 0), (.040, .022)], p, d, 14)
    spun(q, "arms", "filed", [(.040, .022), (.036, .022), (.030, .004)], p, d, 14)
    spun(q, "arms", "lampglow", [(.031, .006), (0, .007)], p, d, 12)
    L = float(np.linalg.norm(aim - p))
    H.light("work", "SPOT", p + d * .03, value * L * L / .12, (1, .90, .76), size=.025, to=aim, wide=wide, blend=1.0)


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


class Group:
    def __init__(self, H, b):
        self.H, self.b, self.g = H, b, GROUPS[b]
        self.fr = Frame(H, b, self.g["bend"])
        self.q, self.seed = H.q, b + 1

    def arm(self, P2, wide, deep, back, twist=(), heat=True, name="bars"):
        """P2: the way in u and y, from the fork outwards; wide and deep: (at the fork, soon after, at the end)."""
        self.seed += 1
        fr = self.fr
        L, s = even(P2, .040)
        end = s[-1]
        k = lambda v: np.interp(s, [0, .10, .55, end * .72, end], [v[0], v[0], v[1], v[1], v[2]])
        f = fr.front(L[:, 0])
        P = fr.at(L[:, 0], L[:, 1]) - f * np.interp(s, [0, .15, .60, end], [back, back, 0, 0])[:, None]
        tw = twisted(s, *twist) if twist else None
        bar(self.q, name, P, f, k(wide), k(deep), self.seed, tw, hot=.012 + 1.35 * s if heat else None)
        return L, s

    def trunk(self, wide, deep, back, n):
        q, fr = self.q, self.fr
        y = np.arange(0, FORK + .001, .035)
        grow = 1 + .30 * np.exp(-y / .06)
        P = fr.at(0 * y, y, back)
        f = fr.front(0.0)
        bar(q, "bars", P, f, wide * grow, deep * grow, self.seed + 40, hot=.012 + 1.8 * (FORK - y), edge=.018)
        x = np.cross(UP, f)
        band(q, fr.at(0, .36, back), UP, f, wide + .040, deep + .040, .075, self.seed)
        c = fr.at(0, 0, back)
        a, b = (c - x * .34)[[0, 2]], (c + x * .34)[[0, 2]]
        box(q, "bars", "forged", a, b, .50, .028, 0, .008)
        for e in (-1, 1):
            for g in (-1, 1):
                head(q, c + x * e * .28 + f * g * .19 + UP * .028, UP, .026, 5 * e + g)
        self.foot = [[round(float(v), 3) for v in (c + x * i * .36 + f * j * .27)[[0, 2]]] for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        ember = fr.at(0, FORK + .030, back)
        self.H.light("fork", "POINT", ember + f * (deep / 2 + .05), 1.3, (1, .34, .09), size=.03)

    def build(self):
        g, q, fr = self.g, self.q, self.fr
        form, R, back = g["form"], g["R"], .13
        n = 4 if len(g["stands"]) == 4 else 3
        W, D = .30, .20
        self.trunk(W, D, back, n)
        for e in (-1, 1):
            m = lambda P: np.asarray(P, float) * [e, 1]
            if n == 3:
                u, y = [v for k, v in g["stands"].items() if v[0] > 0][0]
                a = W / 3
                way_ = way([(a, FORK - .02), (a + .002, FORK + .05), (.175, .862), (.36, .950), (.66, .985), *arc((u, y), R, -108, -92, 3)], 8)
                P = np.concatenate([way_[:-1], arc((u, y), R, -92, 128), (coil(arc((u, y), R, 128, 128, 1)[0], 218, -1, .105, .070, 215) if form == "plain" else coil(arc((u, y), R, 128, 128, 1)[0], 218, -1))[1:]])
                tw = {"plain": [], "leaf": [(.62, 1.05, 4)], "twist": []}[form]
                self.arm(m(P), (a * .985, *((.118, .078) if form == "plain" else (.094, .038))), (D, *((.092, .080) if form == "plain" else (.084, .050))), back, tw)
                M = g["mid"]
                c = (0, [v for k, v in g["stands"].items() if v[0] == 0][0][1])
                up = FORK + .20
                w2 = way([(a / 4, up - .02), (a / 4 + .002, up + .035), (.105, up + .12), *arc(c, M, -60, -46, 3)], 7)
                P = np.concatenate([w2[:-1], arc(c, M, -46, 64), (coil(arc(c, M, 64, 64, 1)[0], 154, -1, .125, .080, 215) if form == "plain" else coil(arc(c, M, 64, 64, 1)[0], 154, -1, .16, .036))[1:]])
                self.arm(m(P), (a / 2 * .97, *((.100, .070) if form == "plain" else (.084, .036))), (D * .96, *((.086, .076) if form == "plain" else (.078, .046))), back, {"plain": [], "leaf": [(1.02, 1.42, 4)]}[form])
                f = fr.front(e * .62)
                if form == "plain":
                    p, k = fr.at(e * .60, .982), unit(fr.at(e * .64, .985) - fr.at(e * .56, .978))
                    band(q, p + f * -.004, k, f, .150, .122, .060, 11 + e)
                if form == "leaf":
                    for ang, ln, off in ((-62, .24, -1), (30, .22, 1)):
                        p = arc((u, y), R + .035, ang, ang, 1)[0]
                        h = math.radians(ang + 66)
                        f = fr.front(e * p[0])
                        x = np.cross(UP, f)
                        leaf(q, fr.at(e * p[0], p[1], -.030), x * e * math.cos(h) + UP * math.sin(h), f, ln, int(ang) % 7)
                        t = math.radians(ang + 90)
                        band(q, fr.at(e * arc((u, y), R, ang, ang, 1)[0][0], arc((u, y), R, ang, ang, 1)[0][1]), x * e * math.cos(t) + UP * math.sin(t), f, .125, .105, .030, int(ang) % 7)
            else:
                out = [v for v in g["stands"].values() if v[0] > 1][0]
                inn = [v for v in g["stands"].values() if 0 < v[0] < 1][0]
                a = W / 4
                w1 = way([(1.5 * a, FORK - .02), (1.5 * a + .002, FORK + .04), (.20, .83), (.40, .895), (.95, .935), *arc(out, R, -108, -92, 3)], 8)
                P = np.concatenate([w1[:-1], arc(out, R, -92, 128), coil(arc(out, R, 128, 128, 1)[0], 218, -1, .115)[1:]])
                self.arm(m(P), (a * .98, .086, .036), (D, .080, .046), back, [(.66, 1.12, 6), (1.75, 2.25, 7)])
                w2 = way([(.5 * a, FORK - .02), (.5 * a, FORK + .10), (.040, 1.02), (.070, 1.32), *arc(inn, R, 188, 176, 3)], 7)
                P = np.concatenate([w2[:-1], arc(inn, R, 176, -52), coil(arc(inn, R, -52, -52, 1)[0], 218, 1, .10, .03, 380)[1:]])
                self.arm(m(P), (a * .98, .082, .036), (D, .076, .046), back, [(.70, 1.15, 6), (1.62, 2.10, 7)])
        if n == 3:
            y = np.arange(FORK - .02, FORK + .19, .035)
            bar(q, "bars", fr.at(0 * y, y, back), fr.front(0.0), W / 3 * .985, D, self.seed + 50, hot=.012 + 1.6 * np.minimum(y - FORK + .02, FORK + .17 - y))
            f = fr.front(0.0)
            v, z = arc((0, 0), M, 66, 66, 1)[0]
            tie = lambda k: fr.at(k * (v + .02), c[1] + z, .0)
            bar(q, "bars", np.array([tie(-1), tie(0) + UP * .012, tie(1)]), f, .062, .034, self.seed + 60, edge=.008)
            for i in (-1, 1):
                head(q, tie(i * .86) + f * .042, f, .018, i + 3)
            self.H.light("fork", "POINT", fr.at(0, FORK + .24, back) + f * (D / 2 + .04), .6, (1, .34, .09), size=.02)
        else:
            f = fr.front(0.0)
            band(q, fr.at(0, inn[1] + .02, 0), UP, f, .250, .118, .075, 9)
        self.places()
        b = math.radians(self.b) + self.H.az
        p = np.array([self.H.C[0] + .5 * math.sin(b), 5.95, self.H.C[2] - .5 * math.cos(b)])
        aim = fr.at(0, 1.30, 0)
        self.H.light("wash", "SPOT", p, 24 * float(np.linalg.norm(aim - p)) ** 2, (1, .84, .64), size=.35, to=aim, wide=48, blend=1.0)
        return self.foot

    def places(self):
        g, q, fr, H = self.g, self.q, self.fr, self.H
        self.placed = {}
        for i, (n, (u, y)) in enumerate(g["stands"].items()):
            R = g["mid"] if u == 0 and "mid" in g else g["R"]
            w = WORKS["iron"].get(n)
            size = (w["width"], w["height"], w["depth"]) if w else EXTRA[n]["size"]
            f = fr.front(u)
            x = np.cross(UP, f)
            plate(q, fr, u, y, R - .062, n)
            middle = "mid" in g and u == 0
            for a in ((0, 48, 132, 180) if middle else (176, 100, 25, -40) if abs(u) < 1 else (-78, -15, 45, 108)):
                a = a if u >= 0 else 180 - a
                d = math.cos(math.radians(a)) * x + math.sin(math.radians(a)) * UP
                c = fr.at(u, y, .020)
                bar(q, "bars", np.array([c + d * (R - .105), c + d * (R - .06), c + d * (R - .020)]), f, .046, .012, 700 + a + n, edge=.003)
                head(q, c + d * (R - .084) + f * .010, f, .013, a + n)
            back = [fr.at(u, y, .034) + v for v in ((x * k + UP * h) for k, h in ((0, -(R - .10)), (0, 0), (0, R - .10)))]
            bar(q, "bars", np.array(back), f, .055, .014, 800 + n, edge=.005)
            for e in (-1, 1):
                for h in (-1, 1):
                    P = np.array([fr.at(u, y + h * v, .036) + x * e * k for k, v in ((.004, R * .30), (.030, R * .44), (.105, R * .60), (.165, R * .62), (.185, R * .54), (.165, R * .49))])
                    bar(q, "bars", way(P, 3), f, np.linspace(.030, .018, 16), .012, 820 + n + 3 * e + h, edge=.004)
                head(q, fr.at(u, y + e * R * .24, .041), -f, .014, 40 + n + e)
            lean = {4: 12, 2: 14, 7: -62, 9: 14, 11: 8}.get(n, 0)
            lay, room = leaning(size, lean)
            k = LARGE.get(n)
            lay2, room2 = leaning([v * (k or 0) for v in size], 10)
            deep = max(.17, room[2] + .06 + (room2[2] + .05 if k else 0))
            wide = max(.24, 1.12 * max(size[0], .62 * room2[0]))
            h = y + LOW.get(n, -.17 if not k else -.30)
            base = table(q, fr, u, h, wide, deep, n)
            spot = base + f * (deep - room[2] / 2 - .035 if k else deep / 2 + .012)
            big = None
            if k:
                high = room[1] + .03
                big = base + f * (room2[2] / 2 + .025) + UP * high
                c = big - UP * high
                box(q, "tables", "forged", (c - x * .055)[[0, 2]], (c + x * .055)[[0, 2]], .042, high, float(c[1]), .004)
                easel(q, big, f, x, room2, 10, .005)
            if n in (4, 2, 9, 11, 7):
                easel(q, spot, f, x, room, lean, max(.0014, .010 * room[1]))
            if n == 3:
                turned(q, "holder", "filed", [(.052, 0), (.052, .018), (.046, .024), (.043, .018)], spot, 20)
                m = spot + UP * .33
                torus(q, "holder", "filed", m, .018, .0045, 0, 18, 5)
                tube(q, "holder", "filed", np.array([m - f * .020, fr.at(u, h + .33, .008)]), .006, 5, up=UP)
            if n == 8:
                turned(q, "holder", "forged", [(.060, 0), (.056, .014), (.030, .030), (.024, .075), (.040, .095), (.075, .108), (.078, .112), (0, .118)], spot, 20)
                spot = spot + UP * .02
            mid = (big + UP * room2[1] * .45) if k else spot + UP * room[1] * .5
            lamp(H, fr, u, y - (.03 if middle else 0), R, mid, LAMP.get(n, 4.5))
            turn = -math.degrees(math.atan2(f[0], f[2])) if False else math.degrees(math.atan2(f[0], f[2]))
            self.placed[n] = dict(at=spot, big=big, k=k, lay=lay, lay2=lay2, turn=turn, size=size, f=f, x=x)


def everything(H):
    placed, blocked = {}, []
    for b in GROUPS:
        G = Group(H, b)
        blocked.append({"what": "split bar", "floor": 0, "high": 1.0, "poly": G.build()})
        placed.update(G.placed)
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
