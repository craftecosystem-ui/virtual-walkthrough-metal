"""Two low flows of poured bronze on either side of the walking Buddha, for the finished Bronze Bell (bake 017c8ee), with places for twenty-two works.

Each looks as if the furnace had been emptied on the floor and the metal had stayed where it stopped: it runs out thin over the floor, rises over a low terrace to a shelf
at 0.8 m, and shows on its flank the round lips where one pour grew cold on the other. The works stand on plain stumps of the same metal, each hardly
wider than its work: a low one is one piece, a high one has a foot. Left: the figures of the subcontinent, all raised, none before the feet of another; its terrace stays bare. Right: the works from the Metropolitan Museum.
Drawn in metres from the middle of the bell: `side` to the right of who looks from its middle to the Buddha, `ahead` towards the Buddha.
"""
import math
import sys
from pathlib import Path

import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator, RegularGridInterpolator

from solid import Parts, faces, normals, tube

sys.path.append(str(Path(__file__).resolve().parents[1] / "bronze"))
from unroll import unroll

AZ, MIDDLE = math.radians(247.5), (-35.2922, 14.6185)
AHEAD, SIDE = np.array([math.sin(AZ), 0, -math.cos(AZ)]), np.array([math.cos(AZ), 0, math.sin(AZ)])
UP = np.array([0, 1.0, 0])
WHITE = (1, .95, .87)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
LONG = 3.2                                                # the skin repeats after so many metres; its shelf edge lies at EDGE
EDGE = 1.2
SHELF = .88                                               # here the skin is that of the shelf, without wear
# way of the flow, from the end at the wall to the end at the Buddha; to whom the works look; how high it stands after so many metres of its way
LEFT = dict(way=[(-7.10, -1.06), (-6.60, .10), (-5.95, .78), (-5.05, 1.18), (-4.15, 1.18), (-3.50, .78), (-3.13, .10)], look=(-5.55, -5.6), seed=5,
            rise=[(0, .02), (.45, .035), (1.00, .20), (1.42, .455), (1.60, .47), (1.92, .485), (2.10, .56), (2.42, .79), (2.60, .80), (4.36, .80), (4.56, .77), (4.96, .42), (5.29, .12), (5.60, .035), (6.3, .02)])
RIGHT = dict(way=[(3.02, .66), (3.26, 1.36), (3.86, 1.92), (4.70, 2.00), (5.52, 1.62), (6.16, .90), (6.50, .02), (6.62, -.70)], look=(.2, -6.2), seed=12,
             rise=[(0, .02), (.42, .035), (.82, .22), (1.06, .47), (1.20, .50), (2.26, .50), (2.44, .58), (2.72, .77), (2.88, .78), (4.24, .78), (4.42, .75), (4.82, .40), (5.20, .11), (5.62, .035), (6.3, .02)])
# work, its size where the museum does not know it yet (wide, high, deep), how far along the way, how far towards who looks, height of its place over the flow, its lamp
ON_LEFT = [("zen10300761", (.144, .249, .102), 3.36, -.27, 0.370, 1), ("dc468842", (.160, .200, .120), 3.66, -.11, 0.350, 1), ("b3c5a0b6", (.143, .150, .112), 2.72, -.10, 0.270, 2),
           ("zen10346408", (.127, .153, .078), 3.27, .06, 0.240, 0), ("9fde8186", (.098, .102, .083), 3.13, .24, 0.140, 2), ("8a2c2c1f", (.327, .173, .126), 2.84, .19, .060, 2),
           ("f54d3b40", (.083, .178, .081), 3.10, -.11, 0.300, 2), ("efc5f183", (.116, .139, .085), 4.12, -.18, 0.340, 3)]
ON_RIGHT = [("met329077", (.220, .344, .225), 3.54, .10, .150, 0), ("met254613", (.331, .638, .196), 1.40, .04, .070, 1), ("met244562", (.285, .375, .313), 3.96, -.13, .170, 3),
            ("met244502", (.074, .070, .059), 3.81, .22, .100, 3), ("met244498", (.086, .099, .072), 4.01, .22, .120, 3), ("met244453", (.049, .140, .117), 3.03, .22, .070, 2),
            ("met244454", (.071, .214, .138), 3.22, .225, .070, 2), ("met244563", (.568, .234, .403), 3.13, -.175, .045, 2),
            ("met485529", (.603, .380, .330), 1.93, .03, .050, 1)]
# later ones, numbered after those on the right: the Padmapani has the best place, small, near and high
ON_LEFT += [("cf5710fa", (.071, .164, .051), 3.48, .19, 0.300, 0), ("e9b974a6", (.086, .149, .061), 3.90, -.24, 0.400, 1), ("dbd76b2d", (.046, .114, .041), 3.31, .26, 0.180, 0),
            ("c259433d", (.051, .114, .049), 3.74, .23, 0.200, 3), ("7785f990", (.113, .150, .055), 4.28, .09, 0.220, 3)]
FIRST = 14
SPOTS = {id_: n for n, id_ in enumerate([v[0] for v in ON_LEFT[:6]] + ["967d3399"] + [v[0] for v in ON_LEFT[6:8] + ON_RIGHT + ON_LEFT[8:]], FIRST)}      # one that was planned here is too large for it; the others keep their numbers
PLAIN = {"dbd76b2d", "c259433d"}                           # figures of which no page says that they are sacred
# what does not stand by itself, in the work's own directions (right, up, to its front): how far it is lifted, its posts (right, front, height, thickness), how wide its place is
HELD = {"met254613": (-.010, [], None),                                            # a boy: the white supports of the scan sink into the metal, the shoes stay seen
        "met329077": (.004, [(-.008, -.018, .090, .0125)], None),                     # a head: one post behind the beard, up to the old stub under the neck
        "met244563": (.012, [(.093, .160, .2335, .0030), (-.090, .156, .2325, .0030), (0, -.185, .2330, .0030)], (.39, .39))}      # a rim with its handles hanging down: three pins under the rim, away from them


def world(side, ahead, y=0.0):
    side, ahead, y = np.broadcast_arrays(np.asarray(side, float), np.asarray(ahead, float), np.asarray(y, float))
    return np.array([MIDDLE[0], 0, MIDDLE[1]]) + side[..., None] * SIDE + ahead[..., None] * AHEAD + y[..., None] * UP


def waves(rng, long, short, much=1.0):
    """A soft line without a pattern: about -1 to 1."""
    f, p, a = 1 / np.geomspace(2.2 * short, 4.5 * long, 5) * rng.uniform(.85, 1.15, 5), rng.uniform(0, 2 * math.pi, 5), np.geomspace(.35, 1, 5)
    return lambda x: much * (a * np.sin(np.asarray(x, float)[..., None] * f * 2 * math.pi + p)).sum(-1) / 1.6


class Flow:
    def __init__(self, way, look, rise, seed):
        p = np.array(way, float)
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
        u = np.linspace(0, t[-1], 2001)
        q = CubicSpline(t, p)(u)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
        self.long, self.look, self.high = float(s[-1]), look, max(h for _, h in rise)
        self.rise = PchipInterpolator([v for v, _ in rise], [h for _, h in rise])
        self.at_ = lambda x: np.stack([np.interp(x, s, q[:, k]) for k in (0, 1)], -1)
        r = np.random.default_rng(seed)
        self.lift = waves(r, 1.1, .7, .018)
        self.ribs = [waves(r, .42, .17), waves(r, .50, .22), waves(r, .60, .25)]
        self.lips = [waves(r, .55, .25), waves(r, .60, .30)]
        self.tongue = waves(r, .46, .22)
        self.back = waves(r, .60, .30)
        self.wide = waves(r, .70, .35)
        self.dip = waves(r, .75, .40)

    def place(self, x):
        x = np.asarray(x, float)
        d = self.at_(np.clip(x + .02, 0, self.long)) - self.at_(np.clip(x - .02, 0, self.long))
        d = unit(d[..., :1] * SIDE + d[..., 1:] * AHEAD)
        out = np.cross(UP, d)
        p = self.at_(x)
        p = world(p[..., 0], p[..., 1])
        to = world(*self.look) - world(*self.at_(self.long / 2))
        return p, d, out * (1 if (self.middle_out(d, out) * to).sum() > 0 else -1)

    @staticmethod
    def middle_out(d, out):
        o = np.asarray(out).reshape(-1, 3)
        return o[len(o) // 2]

    def full(self, x):
        """How much of its whole height the flow has here: 0 to 1."""
        return np.clip(self.rise(np.asarray(x, float)) / self.high, 0, 1)

    def section(self, x):
        """From the thin lip in front over the shelf to the lip behind: (towards who looks, height)."""
        e = self.full(x)
        tip = np.sqrt(np.clip(np.minimum(x, self.long - x) / .30, 0, 1) * (2 - np.clip(np.minimum(x, self.long - x) / .30, 0, 1)))
        w = tip * (.30 + .70 * e ** .60) * (1 + .20 * self.wide(x) * (1 - .6 * e))                  # how wide it is here
        h = np.maximum(self.high * e + self.lift(x) * e + .02 * self.dip(x) * np.sin(math.pi * e), .017 * np.minimum(1, tip * 3))
        k = np.clip(h / .40, 0, 1)                        # what is small on the flank grows small with it
        s = np.clip((h - .30) / .30, 0, 1)
        s = s * s * (3 - 2 * s)                            # the lips fade out before the flow runs thin, where they would crowd into beaded lines
        F, B = .55 * w, .46 * w
        R = (.07 + .13 * (1 + np.tanh(1.3 * self.tongue(x) - .2))) * (.60 + .40 * e) * tip
        low, mid, up = (b(x) * a * k * (.08 + .92 * s) for b, a in zip(self.ribs, (.050, .034, .018)))
        y1, y2 = h * (.31 + .10 * self.lips[0](x)), h * (.68 + .085 * self.lips[1](x))
        z = lambda a, y: np.stack([a, np.minimum(y, h)], -1)
        lean = .15 * k
        l1, l2 = F - .25 * lean + low, F - .60 * lean + mid
        t = np.minimum(1, h / .017)
        P = [z(F + low + R, 0 * x), z(F + low + R + .004 * tip, .006 * t), z(F + low + R - .008 * tip, .0125 * t), z(F + low + .55 * R, (.015 + .006 * k) * t), z(F + low + .16 * R + .01 * k, .018 + .022 * k), z(F + low + .012 * k, .024 + .075 * k),
             z(l1 + .015 * s, y1 - .046 * k), z(l1 + .012 * s, y1 - .020 * k), z(l1 + .004 * s, y1 - .006 * k), z(l1 - .009 * s, y1 + .005 * k), z(l1 - .008 * s, y1 + .028 * k),
             z(l2 + .014 * s, y2 - .044 * k), z(l2 + .011 * s, y2 - .019 * k), z(l2 + .003 * s, y2 - .006 * k), z(l2 - .008 * s, y2 + .005 * k), z(l2 - .008 * s, y2 + .026 * k),
             z(F - .85 * lean + up, h - .085 * k), z(F - 1.0 * lean + up - .012 * k, h - .036 * k), z(F - 1.0 * lean + up - .045 * k, h - .008 * k), z(F - lean - .10 * k, h), z(.02 * w, h), z(-.55 * B, h), z(-B + .115 * k, h),
             z(-B + .055 * k, h - .010 * k), z(-B + .012 * k, h - .045 * k), z(-B - .012 * k, h - .12 * k)]
        b = self.back(x) * .035 * k
        P += [z(-B - .045 * k + b, .52 * h), z(-B - .060 * k + b, .47 * h), z(-B - .078 * k + b, .20 * h + .01), z(-B - .10 * k - .05 * w + b, .016 + .012 * k), z(-B - .10 * k - .11 * w + b, .0125 * t), z(-B - .10 * k - .125 * w + b, .006 * t), z(-B - .10 * k - .12 * w + b, 0 * x)]
        return np.stack(P), 18

    def skin(self, xs):
        P, edge = self.section(xs)
        t = np.r_[0, np.cumsum(np.maximum(np.linalg.norm(np.diff(P[:, len(xs) // 2], axis=0), axis=1), 1e-4))]
        T = np.concatenate([np.linspace(a, b, max(2, min(7, int((b - a) / .014) + 2)), endpoint=False) for a, b in zip(t[:-1], t[1:])] + [t[-1:]])
        Q = PchipInterpolator(t, P)(T)
        p, _, out = self.place(xs)
        return p[None] + out[None] * Q[..., :1] + UP * Q[..., 1:], int(np.argmin(np.abs(T - t[edge])))

    def height(self, x):
        return float(self.high * self.full(x) + self.lift(x) * self.full(x))

    def top(self, x, off):
        """How high the flow lies at these places: along it, and towards who looks."""
        P, _ = self.section(np.asarray(x, float))
        a, y = P[16:26, :, 0][::-1], P[16:26, :, 1][::-1]
        return np.array([np.interp(o, a[:, k], y[:, k]) for k, o in enumerate(off)])

    def build(self, q, seed):
        n = int(self.long / .020)
        ends = .22 * (1 - np.cos(np.linspace(0, math.pi / 2, 14)))
        xs = np.r_[ends, np.linspace(.22, self.long - .22, n)[1:-1], self.long - ends[::-1]]
        xs[0], xs[-1] = .0012, self.long - .0012
        P, edge = self.skin(xs)
        N = normals(P)
        N = N * (1 if N[edge + 12, len(xs) // 2, 1] > 0 else -1)
        over = np.concatenate([np.zeros((1, len(xs))), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), axis=0)])
        T = np.stack([xs[None] + 0 * over, over[edge] - over], -1)
        # laid flat on a coarse grid, so that the skin is not drawn long where the flow bends and thins
        a, b = (np.unique(np.linspace(0, m - 1, k).round().astype(int)) for m, k in ((len(P), 46), (len(xs), 90)))
        move = RegularGridInterpolator((a, b), unroll(P[np.ix_(a, b)], T[np.ix_(a, b)], 25) - T[np.ix_(a, b)])
        T = T + move(np.stack(np.meshgrid(np.arange(len(P)), np.arange(len(xs)), indexing="ij"), -1))
        T = T + [seed * .37, EDGE - T[edge][self.full(xs) > .9, 1].mean()]          # the edge of its shelf lies where the skin is worn bright
        w = over.max(1)
        q.add("flow", "poured", P, N, T, faces(*P.shape[:2]), L=np.stack([xs[None] + 0 * over, w[:, None] + 0 * over], -1))
        return xs

    def stump(self, q, x, off, tall, wide, deep, turn, n):
        """A plain stump of the same metal: one piece, or a high one with a foot. Its top is level and of the same skin."""
        _, along, out = (v[0] for v in self.place(np.array([x])))
        base = float(self.top([x], [off])[0])
        c = self.place(np.array([x]))[0][0] + out * off
        c[1] = base
        a, b = np.array([math.cos(turn), 0, -math.sin(turn)]), np.array([math.sin(turn), 0, math.cos(turn)])
        r = np.random.default_rng(900 + n)
        cuts = [0, tall] if tall < .17 else [0, float(r.uniform(.26, .32)) * tall, tall]
        many = len(cuts) - 1
        g = np.linspace(-math.pi, math.pi, 57)
        k = (np.abs(np.cos(g)) ** 2.8 + np.abs(np.sin(g)) ** 2.8) ** (-1 / 2.8)
        for i in range(many):
            y0, y1, last = cuts[i], cuts[i + 1], i == many - 1
            more = 0 if last else .016
            move = np.zeros(2)
            f = r.uniform(0, 6.28, 3)
            rough = .0018 * np.sin(2 * g + f[0]) + .0012 * np.sin(3 * g + f[1]) + .0006 * np.sin(5 * g + f[2])
            h = y1 - y0
            low = -.030 if i == 0 else -.006
            foot = .010 if i == 0 else .004                # it widens a little where it stands, as cast metal does
            prof = [(foot, low), (.55 * foot, .010), (.0020, .30 * h), (.0010, .60 * h), (0, h - .011), (-.0012, h - .0045), (-.0045, h - .0008)] + ([(-.0080, h)] if last else [(-.0090, h), (-.030, h + .001)])
            prof = PchipInterpolator(np.arange(len(prof)), np.array(prof))(np.linspace(0, len(prof) - 1, 3 * len(prof) - 2))
            R = np.stack([c + ((k * np.cos(g) * wide / 2 + np.cos(g) * (d + more + rough) + move[0])[:, None] * a + (k * np.sin(g) * deep / 2 + np.sin(g) * (d + more + rough) + move[1])[:, None] * b) + UP * (y0 + y) for d, y in prof])
            if i == 0:                                    # its foot goes down into the flow, however that slopes
                ground = np.stack([self.top(x + (v - c) @ along, off + (v - c) @ out) for v in R]) - base
                R[..., 1] += np.minimum(ground, 0) * np.clip(1 - prof[:, 1] / h, 0, 1)[:, None]
            N = normals(R)
            way = R - (c + UP * (y0 + .45 * h))
            N = N * np.where(np.einsum("ijk,ijk->ij", N, way) < 0, -1.0, 1.0)[..., None]
            run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R[len(R) // 2], axis=0), axis=1))]
            up = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R[:, 0], axis=0), axis=1))]
            q.add("stump", "poured", R, N, np.stack([run[None] + 0 * R[..., 0] + n * .83 + i * .41, SHELF - up[:, None] + 0 * R[..., 0]], -1), faces(*R.shape[:2]), L=np.stack([run[None] + 0 * R[..., 0], up[:, None] + 0 * R[..., 0]], -1))
        o = c + UP * tall
        D = o + np.array([0, .5, 1.0])[:, None, None] * (R[-1] - o)[None]
        q.add("place", "poured", D, np.broadcast_to(UP, D.shape), np.stack([(D - o) @ a + n * .31, (D - o) @ b + SHELF - .25], -1), faces(*D.shape[:2]))
        return o

    def outline(self):
        """The ground it takes, without the thin run-out one can step on."""
        xs = np.linspace(.25, self.long - .25, 30)
        P, _ = self.section(xs)
        p, _, out = self.place(xs)
        F, B = p + out * P[5, :, :1], p + out * P[-5, :, :1]
        return [[round(float(v), 3) for v in w[[0, 2]]] for w in np.concatenate([F, B[::-1]])]


def hood(q, p, d):
    """The hood of a lamp as all others in this bell have it."""
    a = unit(np.cross(d, UP if abs(d[1]) < .95 else np.array([1.0, 0, 0])))
    b, f = np.cross(d, a), np.linspace(0, 2 * math.pi, 17)
    R = np.array([(.006, -.075), (.022, -.066), (.034, -.030), (.040, .030), (.041, .036), (.037, .036), (.034, .026)])
    P = np.stack([p + d * z + r * (np.cos(f)[:, None] * a + np.sin(f)[:, None] * b) for r, z in R])
    n, way = normals(P), P - p
    way -= np.einsum("ijk,k->ij", way, d)[..., None] * d
    n = n * np.where(np.einsum("ijk,ijk->ij", n, way) < 0, -1.0, 1.0)[..., None]
    n[-1] *= -1
    q.add("lamps", "iron", P, n, np.stack([f[None] * .04 + 0 * R[:, :1], R[:, 1:] + 0 * f[None]], -1), faces(*P.shape[:2]))
    M = np.stack([p + d * .024 + k * .0345 * (np.cos(f)[:, None] * a + np.sin(f)[:, None] * b) for k in (0, 1)])
    q.add("lamps", "lampglow", M, np.broadcast_to(d, M.shape), np.stack([(M - p) @ a, (M - p) @ b], -1), faces(2, 17))


def poured(t):
    """The old bronze of the great cloth on metal that ran: its brown, its soft swells and hardly any grain; rubbed a little along the shelf, green where water stood."""
    from paint import V, Area, mix, save, smooth, wide
    n = 1280                                              # 2.5 mm a point
    px = LONG / n
    y = ((np.arange(n) + .5) * px)[:, None].astype(np.float32)
    even = lambda a: np.clip(a * .22 + .5, 0, 1).astype(np.float32)
    big, mid, fine = (even(wide(n, n, px, *k, wrap=True)) for k in ((1.6, .25, 1.8, 611), (.40, .05, 1.6, 612), (.05, .008, 1.0, 618)))
    pits = smooth(2.7, 3.6, wide(n, n, px, .030, .007, .7, 619, wrap=True)) * smooth(.50, .72, mid)
    high = wide(n, n, px, .60, .045, 1.35, 613, wrap=True) * .00080 + wide(n, n, px, .020, .006, .6, 617, wrap=True) * .00006 - .0006 * pits      # the swells of the cloth, a fifth of its grain
    ground = smooth(1.55, 2.30, y) * smooth(3.18, 2.80, y)     # low on both flanks
    wet = np.clip(smooth(.40, .78, .50 * big + .32 * mid + .18 * fine + .16 * ground - .07) * (.30 + .70 * ground) + .6 * pits, 0, 1)
    off = np.abs((y - EDGE + LONG / 2) % LONG - LONG / 2)
    worn = np.exp(-(off / (.05 + .08 * big)) ** 2) * smooth(.30, .80, .45 * big + .35 * mid + .20 * fine) * (1 - wet)
    shelf = smooth(.20, .34, y) * smooth(1.12, .92, y)         # the shelf and the stumps on it, a step darker than the works
    c = mix(V(.075, .047, .031) * 1.10, V(.170, .103, .062) * 1.20, np.clip(.32 + .52 * smooth(.05, .95, big) + .20 * (mid - .5) + .08 * (fine - .5), 0, 1))
    c = mix(c, V(.400, .250, .135), worn * .50) * (1 - .22 * shelf)[..., None]
    c = mix(c, mix(V(.044, .067, .048), V(.092, .124, .094), .25 + .55 * mid), wet * .75)
    save("bronze", "poured", c, np.clip(.47 - .10 * worn + .06 * (big - .5) + .05 * (mid - .5) + .04 * (fine - .5) + .22 * wet + .04 * shelf, .30, .9), np.clip(.94 - .80 * wet, 0, 1), Area(n, n, px).relief(high, True), (LONG, LONG), t)


def group(sizes, vault):
    """The parts, the works on them, their lamps and the ground they take. `vault(x, z)`: how high the bell is there, for the wires."""
    q, works, lights, blocked = Parts(), [], [], []
    for told, on in ((LEFT, ON_LEFT), (RIGHT, ON_RIGHT)):
        f = Flow(**told)
        f.build(q, SPOTS[on[0][0]])
        middle = 3.48 if told is LEFT else 3.54
        high = max(t + s_[1] for _, s_, _, _, t, _ in on) + f.high
        blocked.append(dict(what=f"the {'left' if told is LEFT else 'right'} flow of poured bronze", floor=0, high=round(high, 2), poly=f.outline()))
        here = []
        for id_, size, x, off, tall, lamp in on:
            size, n = sizes.get(id_, size), SPOTS[id_]
            p, _, out = (v[0] for v in f.place(np.array([x])))
            to = world(*f.look) - (p + out * off)
            turn = math.atan2(to[0], to[2])
            o = f.stump(q, x, off, tall, *(HELD.get(id_, (0, (), None))[2] or (max(size[0], .055) + .018, max(size[2], .050) + .018)), turn, n)
            if id_ in HELD:
                right, front = np.array([math.cos(turn), 0, -math.sin(turn)]), np.array([math.sin(turn), 0, math.cos(turn)])
                for r, z, h, thick in HELD[id_][1]:
                    foot = o + right * r + front * z
                    tube(q, "pins", "iron", np.array([foot - UP * .004, foot + UP * h]), thick, 7 if thick < .01 else 18)
                o = o + UP * HELD[id_][0]
            works.append(dict(spot=n, id=id_, x=float(o[0]), y=round(float(o[1]), 4), z=float(o[2]), turn=math.degrees(turn), size=size, sacred=told is LEFT and id_ not in PLAIN, title=""))
            here.append((o, size, unit(np.array([to[0], 0, to[2]])), lamp))
        for k in range(4):                                # four lamps for each flow; the ones that belong together share one
            who = [v for v in here if v[3] == k]
            aim = np.mean([o + UP * s[1] * .52 for o, s, *_ in who], axis=0)
            half = max(np.linalg.norm(o + UP * s[1] * .5 - aim) + .55 * math.hypot(s[0], s[1]) for o, s, *_ in who)
            d = np.cross(UP, who[0][2])
            p = aim + who[0][2] * 1.30 + d * ((.15, .55, -.55, .75) if told is LEFT else (.15, 1.10, -.55, .62))[k] + UP * 1.50      # the boy on the right gets his from the side
            t = unit(aim - p)
            tube(q, "wires", "iron", np.array([p + UP * .03, [p[0], vault(p[0], p[2]), p[2]]]), .004, 5)
            hood(q, p, t)
            s = float(np.linalg.norm(aim - p))
            lights.append(dict(name="flow", kind="SPOT", at=(p + t * .06).tolist(), power=.46 * s * s * 45 * 1.52, colour=list(WHITE), size=.04, to=aim.tolist(), wide=round(2 * math.degrees(math.atan(1.12 * half / s)) + 5, 1), blend=.9, dark=True))          # they light the works; the floor behind the flow would mirror them through it
        # soft and high from behind, so that the back is seen as metal too
        c = f.place(np.array([middle]))[0][0]
        p = c - out * 1.5 + UP * 4.3
        tube(q, "wires", "iron", np.array([p + UP * .03, [p[0], vault(p[0], p[2]), p[2]]]), .004, 5)
        aim = c - out * .30 + UP * .30
        hood(q, p, unit(aim - p))
        lights.append(dict(name="flow-back", kind="SPOT", at=(p + unit(aim - p) * .06).tolist(), power=330, colour=[1, .84, .64], size=.10, to=aim.tolist(), wide=48, blend=1.0, dark=told is RIGHT))      # before the right flow the floor showed it as two bright spots
    near = [("flow", .0020), ("stump", .0014), ("pins", .001), ("wires", .002), ("lamps", .002)]
    middle = [("flow", .007), ("stump", .004), ("pins", .003), ("wires", .004), ("lamps", .006)]
    far = [("flow", .022), ("stump", .010), ("pins", .003), ("wires", .004), ("lamps", .02)]
    dense = [("flow", 175), ("stump", 200), ("place", 230), ("pins", 40), ("wires", 12), ("lamps", 60)]
    return dict(parts=q, works=works, lights=lights, blocked=blocked, near=near, middle=middle, far=far, dense=dense, skip_far=("wires", "lamps", "pins"), skip_middle=(), skins={"poured": ("cap-1.npy", poured)})
