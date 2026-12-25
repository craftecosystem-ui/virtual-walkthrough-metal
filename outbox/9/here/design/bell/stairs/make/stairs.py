import json
import math
import sys
import time
from pathlib import Path

import numpy as np

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE.parent / "bells2/make"))
sys.path.insert(0, str(HERE / "make"))
import web
from measure import HALF, LAND, PLAN, RINGS, Leg
from solid import Parts, faces

TRIAL = HERE / "trial"
TAU = 2 * math.pi
SIDE = HALF + .05
DEEP = .08
unit = web.unit
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
WIRE = dict(zip(RINGS, (.030, .0275, .025, .0225, .020, .0175, .015, .012)))
EDGE = {k: v["edge"] for k, v in PLAN["lay"].items()}
CORE = 25.9
PANE, RAY = 34, 260
LINE = {"fire": 5.0, "mouth": 5.0, "house": 5.0, "market": 5.0, "field": 5.0, "voice": 5.0, "body": 5.0, "sky": 5.0}
WALL = 30.0
BEAD, PLEAT = .20, .15
NICHE = {"field": 31.0, "voice": 31.0}
SPUN = {"fire": "spun-iron", "mouth": "spun", "house": "spun-silver", "market": "spun-iron", "field": "spun", "voice": "spun", "body": "spun-silver", "sky": "spun"}


def bow(spring, rise, n=17, half=HALF, power=2.0, foot=-.22, low=4):
    a = np.linspace(0, math.pi, n)
    c, s = np.cos(a), np.sin(a)
    x = half * np.sign(c) * np.abs(c) ** (2 / power)
    h = spring + rise * np.abs(s) ** (2 / power)
    v = np.linspace(foot, spring, low + 1)[:-1]
    return np.concatenate([np.stack([np.full(low, half), v], 1), np.stack([x, h], 1), np.stack([np.full(low, -half), v[::-1]], 1)])


def pointed(spring, top, n=8, k=.55, foot=-.22, low=4):
    t = np.linspace(0, 1, n + 1)[:, None]
    A, B, C, D = np.array([HALF, spring]), np.array([HALF, spring + (top - spring) * k]), np.array([HALF * .42, top - (top - spring) * .16]), np.array([0, top])
    q = (1 - t) ** 3 * A + 3 * t * (1 - t) ** 2 * B + 3 * t ** 2 * (1 - t) * C + t ** 3 * D
    v = np.linspace(foot, spring, low + 1)[:-1]
    r = np.concatenate([np.stack([np.full(low, HALF), v], 1), q])
    return np.concatenate([r, r[-2::-1] * [-1, 1]])


def opening():
    a = np.linspace(0, math.pi, 13)[1:-1]
    k = .72
    arch = np.stack([1.3 * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** k, 1.60 + .76 * np.sin(a) ** k], 1)
    side = np.array([(1.3, h) for h in (-.06, .5, 1.0, 1.60)])
    return np.concatenate([side, arch, side[::-1] * [-1, 1]])


FOLD = [(1.4, -.22), (1.4, .85), (1.4, 1.85), (1.10, 2.36), (.50, 2.64), (0, 2.66)]
HALL = [(1.4, -.22), (1.4, .66), (1.4, 1.50), (1.4, 2.27), (1.28, 2.42)]
SLOT = [(1.4, -.22), (1.4, .33), (1.4, .88), (1.4, 1.43), (1.4, 1.98), (1.385, 2.18), (1.31, 2.37), (1.17, 2.53), (.98, 2.66), (.78, 2.76), (.60, 2.86), (.46, 2.98), (.385, 3.12)]


def slot(top):
    k = (top - .26 - 2.18) / (3.12 - 2.18) if top < 3.38 else 1.0
    side = [(x, h if h <= 2.18 else 2.18 + (h - 2.18) * k) for x, h in SLOT]
    y = side[-1][1]
    side += [(.36, y + (top - .10 - y) * f) for f in (.34, .67, 1.0)] + [(.20, top - .03)]
    return np.array(side + [(0, top)] + [(-x, h) for x, h in side[::-1]])


def leaning():
    a = np.linspace(0, math.pi / 2, 14)[:-1]
    arch = [(-1.28 + 2.68 * math.cos(v), 1.76 + 1.19 * math.sin(v)) for v in a]
    return np.array([(1.4, -.22), (1.4, .44), (1.4, 1.10)] + arch + [(-1.28, 2.95), (-1.365, 2.915), (-1.4, 2.83), (-1.4, 2.0), (-1.4, 1.2), (-1.4, .5), (-1.4, -.22)])


INNER = 18


def folded(line):
    q = np.array(line + [(-x, h) for x, h in (line[-2::-1] if line[-1][0] == 0 else line[::-1])])
    out = []
    for a, b in zip(q[:-1], q[1:]):
        out += [a, b]
    return np.array(out)


def section(ring, t):
    if ring == "fire":
        return bow(1.68, .83, power=2.5)
    if ring == "mouth":
        return bow(1.40, 1.36, 19)
    if ring == "house":
        return folded(FOLD)
    if ring == "market":
        return leaning()
    if ring == "field":
        return pointed(1.66, 2.98)
    if ring == "voice":
        return folded(HALL)
    if ring == "body":
        return bow(1.60, .90, 15, power=2.2)
    return slot(3.05 + 1.95 * float(smooth(.035, .22, t) * smooth(.965, .78, t)))


HARD = {"house", "voice"}


def turned_in(q, hard=False):
    if hard:
        n = np.empty_like(q)
        for i in range(0, len(q), 2):
            d = q[i + 1] - q[i]
            n[i] = n[i + 1] = np.array([-d[1], d[0]]) / np.hypot(*d)
        return n
    d = np.gradient(q, axis=0)
    n = np.stack([-d[:, 1], d[:, 0]], 1)
    return n / np.linalg.norm(n, axis=1, keepdims=True)


class Flight:
    def __init__(self, ring, side, far=False):
        self.g, self.ring, self.side, self.far = Leg(ring, side), ring, side, far
        self.rng = np.random.default_rng(RINGS.index(ring) * 2 + (side == "east") + 1)
        self.parts, self.lights, self.lamps = Parts(), [], []
        self.hand = 1 if side == "west" else -1
        self.S0, self.S1 = float(self.g.s(self.g.land0)), float(self.g.s(1 - self.g.land1))
        self.east = side == "east"
        self.run = 0.0
        self.rows, self.ends = set(), []
        self.count = {}

    def sec(self, t):
        return 0 if t < .24 else 1 if t < .5 else 2 if t < .76 else 3

    def add(self, t, what, skin, P, T, N=None, out=None, L=None, chart=None):
        P = np.asarray(P, float)
        n = self.count[what] = self.count.get(what, -1) + 1
        F = faces(*P.shape[:2])
        if self.east and skin.endswith("-wall"):
            skin += "-east"
        if N is None:
            N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))
            pole = np.linalg.norm(np.diff(P, axis=1), axis=2).max(1) < 1e-6
            for i in np.nonzero(pole)[0]:
                N[i] = N[i - 1 if i else 1].mean(0)
        N = unit(np.broadcast_to(N, P.shape).astype(float))
        V3 = P.reshape(-1, 3)[F]
        F = F[np.linalg.norm(np.cross(V3[:, 1] - V3[:, 0], V3[:, 2] - V3[:, 0]), axis=1) > 1e-9]
        if out is not None:
            s = np.einsum("ijk,ijk->ij", N, np.broadcast_to(out, P.shape))
            if s.sum() < 0:
                N = -N
        self.parts.add(f"{self.sec(t)}|{what}", f"stair-{skin}", P, N, np.asarray(T, float), F, L=L, chart=chart or f"{what}-{n}")

    def frame(self, t):
        a = math.radians(self.g.a0) + math.pi * t
        return np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])

    def wall(self, t, h, side):
        q = section(self.ring, t)
        m = int(np.argmax(q[:, 1]))
        k = q[:m + 1] if side > 0 else q[m:][::-1]
        return float(np.interp(h, k[:, 1], np.abs(k[:, 0]))) + self.depth(float(self.g.s(t)))

    def depth(self, s):
        if self.ring != "body" or self.far:
            return 0.0
        b = self.ribs_at
        i = int(np.clip(np.searchsorted(b, s) - 1, 0, len(b) - 2))
        a0, a1 = b[i] + (.05 if i else 0), b[i + 1] - (.05 if i < len(b) - 2 else 0)
        return BEAD * math.sin(math.pi * float(np.clip((s - a0) / (a1 - a0), 0, 1)))

    def apart(self, s, half, most=1e9):
        rib = {"fire": .13, "mouth": .075, "market": .09, "field": .08, "sky": .045, "body": .05, "voice": .017}.get(self.ring)
        if not rib or not half:
            return s
        b, need = self.ribs_at[1:-1], rib + half + .012
        near = b[np.argmin(np.abs(b - s))]
        if abs(near - s) >= need:
            return s
        a = [v for v in (near - need, near + need) if v <= most]
        return float(min(a, key=lambda v: abs(v - s)))

    def hill(self, s, most=1e9):
        if self.ring != "house":
            return s
        h = self.hills[self.hills <= most]
        return float(h[np.argmin(np.abs(h - s))])

    def rib(self, s, p, skin, cols=None):
        run = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        self.ribs = getattr(self, "ribs", 0) + 1
        for i in range(len(p) - 1):
            self.loft(s + p[i:i + 2, 0], p[i:i + 2, 1], skin, "rib", cols=cols, along=(run[i], run[-1], f"rib-{self.ribs}"))

    def loft(self, s, d, skin, what, hole=None, cols=None, along=None, skip=None):
        g = self.g
        s, d = np.asarray(s, float), np.asarray(d, float)
        if what == "vault":
            self.rows |= set(np.round(s, 5).tolist())
        t = g.t(s)
        q = np.stack([section(self.ring, u) for u in t])
        hard = self.ring in HARD
        nn = np.stack([turned_in(v, hard) for v in q])
        X, H = q[..., 0] + nn[..., 0] * d[:, None], q[..., 1] + nn[..., 1] * d[:, None]
        if hard:
            m = H.shape[1]
            for i in range(1, m - 1, 2):
                a, b = nn[0, i], nn[0, i + 1]
                k = (a + b) / (1 + a @ b)
                X[:, i] = X[:, i + 1] = q[:, i, 0] + k[0] * d
                H[:, i] = H[:, i + 1] = q[:, i, 1] + k[1] * d
        P = g.place(t[:, None], X, g.y(t)[:, None] + H)
        arc = np.concatenate([np.zeros((len(t), 1)), np.cumsum(np.linalg.norm(np.diff(q, axis=1), axis=2), 1)], 1)
        local = np.r_[0, np.cumsum(np.hypot(np.diff(s), np.diff(d)))]
        if along:
            tex, lit, own = along[0] + local - along[1] / 2 + .3, along[0] + local, along[2]
        else:
            tex, lit, own = self.run + local, s, None
            self.run += local[-1]
        S, Z = (np.repeat(v[:, None], X.shape[1], 1) for v in (tex, lit))
        if along:
            fr = [self.frame(float(v)) for v in t]
            u3, w3 = np.array([f[0] for f in fr])[:, None], np.array([f[1] for f in fr])[:, None]
            ds, dd = s[-1] - s[0], d[-1] - d[0]
            N = -dd * w3 + ds * (u3 * nn[..., :1] + np.array([0, 1., 0]) * nn[..., 1:])
        mid = g.place(t[:, None], 0 * X, g.y(t)[:, None] + 1.3) - P
        k = self.sec(float(t.mean()))
        shift = 0
        groups = [(i, i + 2) for i in range(0, X.shape[1], 2) if i != skip] if hard else [cols or (0, X.shape[1])]
        rows = [(a, b) for a, b in groups]
        for a, b in rows:
            cut = [(a, b)] if not hole or hard and not a <= hole[0] < b else [(a, hole[0] + 1), (hole[1], b)] if not hard else []
            for c, e in cut:
                if e - c < 2:
                    continue
                back = arc[:, -1:] - arc
                up = np.minimum(arc, back) if self.ring != "market" else arc if (c + e) / 2 < INNER else back
                U = np.stack([S[:, c:e] + shift, up[:, c:e]], -1)
                self.add(float(t.mean()), what, skin, P[:, c:e], U, out=mid[:, c:e] if not along else None, N=N[:, c:e] if along else None, L=np.stack([Z[:, c:e], arc[:, c:e]], -1), chart=own or f"vault-{k}")
        return P, t

    def rail(self, x, h, r, a, b, step=.75, n=8):
        g = self.g
        s = np.linspace(a, b, max(2, int(round((b - a) / step)) + 1))
        m = np.linspace(0, TAU, n + 1)
        if self.far:
            s, m = s[::3] if len(s) > 4 else s, m[::2]
        cut = np.array_split(np.arange(len(s)), max(1, len(s) // 14))
        for i, c in enumerate(cut):
            c = np.r_[c, c[-1] + 1] if i < len(cut) - 1 else c
            if len(c) < 2:
                continue
            t = g.t(s[c])
            P = g.place(t[:, None], x + r * np.cos(m)[None], g.y(t)[:, None] + h + r * np.sin(m)[None])
            C = g.place(t[:, None], x, g.y(t)[:, None] + h)
            around = m[None] / TAU * .04 * max(2, round(TAU * r / .04)) if self.east else m[None] * r
            self.add(float(t.mean()), "wire", "rope" if self.east else "wire", P, np.stack(np.broadcast_arrays(s[c][:, None], around), -1), N=P - C)

    def line(self, z, x, h, r):
        g = self.g
        s = np.linspace(self.S0, self.S1, max(2, int(round((self.S1 - self.S0) / (.75 if not self.far else 2.25))) + 1))
        q = np.array([(-.013, -r * .80), (-.011, -r - .022), (.004, -r - .024), (.010, -r * .70)])
        run = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        cut = np.array_split(np.arange(len(s)), max(1, len(s) // 14))
        for i, c in enumerate(cut):
            c = np.r_[c, c[-1] + 1] if i < len(cut) - 1 else c
            t = g.t(s[c])
            u = np.stack([self.frame(float(v))[0] for v in t])
            for k in range(3):
                e = np.diff(q[k:k + 2], axis=0)[0]
                P = g.place(t[:, None], z * (x + q[None, k:k + 2, 0]), g.y(t)[:, None] + h + q[None, k:k + 2, 1])
                N = np.repeat((u * z * e[1] * -1 + np.array([0, 1., 0]) * e[0])[:, None], 2, 1)
                N = N * (1 if k == 0 else 1)
                out = np.repeat((-u * z if k == 0 else np.array([0, -1., 0]) + u * z * (.0 if k == 1 else 1.0))[:, None] if k != 1 else np.broadcast_to([0, -1., 0], (len(c), 1, 3)), 2, 1)
                self.add(float(t.mean()), "line", "glow" if k == 2 else "brass", P, np.stack(np.broadcast_arrays(s[c][:, None], run[None, k:k + 2]), -1), N=N, out=out, chart=f"line-{z}-{i}-{k == 2}")
        if self.far:
            return
        n = int(round((self.S1 - self.S0) / 1.5))
        e = np.linspace(self.S0, self.S1, n + 1)
        for a, b in zip(e[:-1], e[1:]):
            t = float(g.t((a + b) / 2))
            u, w = self.frame(t)
            slope = float((g.y(g.t(b)) - g.y(g.t(a))) / (b - a))
            at = g.place(t, z * (x + .016), float(g.y(t)) + h - r - .012)
            self.lights.append(dict(name="line", kind="AREA", at=at.tolist(), to=(at + u * z * .8 - np.array([0, .6, 0])).tolist(), power=LINE[self.ring] * (b - a), colour=[1, .70, .40], size=[(b - a) * .98, .016], spread=180))

    def treads(self):
        g, far = self.g, self.far
        side = HALF + PLEAT + .04 if self.ring == "house" else SIDE
        x = np.array([-side, 0, side])
        edges = np.r_[g.land0, g.t_riser, 1 - g.land1]
        order = []
        for k in range(g.n + 1):
            pick = [q for q in range(4) if q not in order[-2:]]
            order.append(int(self.rng.choice(pick)))
        lip = {"fire": .045, "mouth": .032, "house": .026, "market": .030, "field": .024, "voice": .022, "body": .022, "sky": .020}[self.ring]
        for k in range(g.n + 1):
            t0, t1, y = edges[k], edges[k + 1], g.floor[k]
            s0, s1 = g.s(t0), g.s(t1)
            back = s1 - .0 if k == g.n else s1 + .03
            front = s0 + (.055 if k else 0)
            s = np.array([front, back])
            P = g.place(g.t(s)[:, None], x[None], y)
            v = .03 + 1.6 * int(self.rng.integers(0, 2))
            T = np.stack(np.broadcast_arrays(x[None] + 1.45, (s - s0)[:, None] + v), -1)
            self.add((t0 + t1) / 2, "tread", f"{self.ring}-tread", P, T, N=[0, 1., 0], out=[0, 1., 0])
            if not k:
                continue
            y0 = g.floor[k - 1]
            H = y - y0
            q = np.array([(-.030, H - lip - .010), (-.036, H - lip), (-.036, H - .008), (-.029, H + .0005), (.055, H + .0005)])
            if far:
                q = np.array([(-.036, H - lip), (-.034, H), (.055, H)])
            P = g.place(g.t(s0 + q[:, :1]), x[None], y0 + q[:, 1:])
            along = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
            u, w = self.frame(t0)
            d = np.gradient(q, axis=0)
            N = (-w[None] * d[:, 1:] + np.array([0, 1., 0])[None] * d[:, :1])
            if not far:
                N[-1], N[-2] = [0, 1, 0], unit(np.array([0, 1., 0]) - w * .5)
            self.add(t0, "nose", "nose", P, np.stack(np.broadcast_arrays(x[None] + 1.45 + .37 * k, along[:, None] + .02), -1), N=np.repeat(N[:, None], 3, 1), out=[0, 1., 0] - w)
            top = H - lip - .010 if not far else H - lip
            q = np.array([(0., -.05), (0., top + .012)])
            P = g.place(g.t(s0 + q[:, :1]), x[None], y0 + q[:, 1:])
            v = order[k] * .18 + .09 - (H - lip) / 2 + q[:, 1:]
            self.add(t0, "riser", f"{self.ring}-riser", P, np.stack(np.broadcast_arrays(x[None] + 1.45, v), -1), N=-w, out=-w)
            if not far:
                q = np.array([(.0, top), (-.030, top)])
                P = g.place(g.t(s0 + q[:, :1]), x[None], y0 + q[:, 1:])
                self.add(t0, "under", "nose", P, np.stack(np.broadcast_arrays(x[None] + 1.45, q[:, :1]), -1), N=[0, -1., 0], out=[0, -1., 0])

    def skirt(self):
        g = self.g
        if self.ring == "house":
            return self.shoes()
        out = {"fire": .085, "market": .060}.get(self.ring, .045)
        q = np.array([(0, -.24), (-out, -.24), (-out, .245), (.015 - out, .262), (.22 if self.ring == "body" else .02, .270)])
        s = np.linspace(self.S0, self.S1, 109) if not self.far else np.array(sorted(self.rows))
        s = s[np.r_[True, np.diff(s) > 1e-3]]
        metal = {"fire": "iron", "mouth": "bronze", "house": "tin", "market": "iron", "field": "iron", "voice": "bronze", "body": "bronze", "sky": "iron"}[self.ring]
        for c in np.array_split(np.arange(len(s) - 1), 8 if not self.far else 4):
            c = np.r_[c, c[-1] + 1]
            t = g.t(s[c])
            for z in (1, -1):
                run = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
                for a, b in ((1, 3), (2, 5)):
                    P = g.place(t[:, None], z * (HALF + q[None, a:b, 0]), g.y(t)[:, None] + q[None, a:b, 1])
                    self.add(float(t.mean()), "skirt", metal, P, np.stack(np.broadcast_arrays(s[c][:, None], run[None, a:b]), -1), out=g.place(t[:, None], 0, g.y(t)[:, None] + 2) - P)

    def shoes(self):
        g = self.g
        p = np.array(self.folds)
        q = np.array([(-.030, -.24), (-.030, .225), (-.018, .240), (.012, .243)])
        run = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        for i in range(len(p) - 1):
            a, b = p[i:i + 2]
            if b[0] - a[0] < 1e-6:
                continue
            t = g.t(np.array([a[0], b[0]]))
            for z in (1, -1):
                X = HALF + np.array([a[1], b[1]])[:, None] + q[None, :, 0]
                P = g.place(t[:, None], z * X, g.y(t)[:, None] + q[None, :, 1])
                mid = g.place(t[:, None], 0, g.y(t)[:, None] + 2) - P
                along = np.array([0, float(np.linalg.norm(P[1, 0] - P[0, 0]))])
                S = np.array([a[0], b[0]])
                chart = f"shoe-{z}-{self.sec(float(t.mean()))}"
                for c, e in ((0, 2), (1, 4)):
                    T = np.stack(np.broadcast_arrays(run[None, c:e] + .64, (S[0] + along)[:, None]), -1)
                    L = np.stack(np.broadcast_arrays(S[:, None], run[None, c:e]), -1)
                    self.add(float(t.mean()), "shoe", "cast", P[:, c:e], T, out=mid[:, c:e], L=L, chart=chart)

    def dodge(self, b):
        e = {"fire": (.13, .01), "market": (.09, .012), "sky": (.045,), "field": (0, .07), "body": (.05, .022)}.get(self.ring)
        if self.far or not e:
            return b
        e = np.r_[e, -np.array(e)][:, None, None]
        face = (self.g.s(self.g.t_riser)[:, None] + np.array([[0, -.030, -.036]]))[None]
        for i in range(1, len(b) - 1):
            b[i] += next((k for k in (0, .015, -.015, .03, -.03, .045, -.045, .06, -.06) if np.abs(b[i] + k + e - face).min() > .007), 0)
        return b

    def windows(self):
        g = self.g
        if self.ring == "mouth":
            pane, all_ = 5.45, np.arange(0, 180, 7.5)
        elif self.ring == "house":
            pane, all_ = 10.35, np.arange(0, 180, 7.5)
        else:
            return []
        fit = [a / 180 for a in all_ if .08 < a / 180 < .92 and .92 <= pane - float(g.y(a / 180)) <= 1.95]
        return fit[::2] if self.east else fit

    def bays(self):
        g, S0, S1 = self.g, self.S0, self.S1
        self.win = self.windows()
        self.beat = {"mouth": 4, "field": 9, "body": 5}.get(self.ring, 3) + (2 if self.east else 0)
        far = self.far
        if self.ring in ("mouth", "house"):
            half = 1.875 / 180
            b = np.arange(7.5 / 180 + half, 1 - g.land1 - .006, 2 * half)
            return np.r_[S0, g.s(b), S1]
        long_ = {"fire": 2.9, "market": 2.05, "field": .82, "voice": 2.32, "body": 1.62, "sky": 3.1}[self.ring] * (2.5 if far and self.ring in ("fire", "market", "field", "sky") else 1)
        n = max(3, int(round((S1 - S0) / long_)))
        w = self.rng.uniform(.9, 1.1, n) if self.ring in ("fire", "market", "sky") else np.ones(n)
        return self.dodge(S0 + (S1 - S0) * np.r_[0, np.cumsum(w) / w.sum()])

    def vault(self):
        b = self.bays()
        R, far = self.ring, self.far
        g = self.g
        self.ribs_at = b
        if R == "house":
            return self.pleats(b)
        if R == "voice":
            return self.bells(b)
        if far:
            for i in range(len(b) - 1):
                if R == "body":
                    self.loft([b[i], (b[i] + b[i + 1]) / 2, b[i + 1]], [0, -BEAD, 0], "body-wall", "vault")
                elif R == "market":
                    self.loft(np.linspace(b[i], b[i + 1], 4), [0] * 4, "market-wall", "vault", cols=(0, INNER))
                    self.loft(np.linspace(b[i], b[i + 1], 4), [0] * 4, "smooth", "vault", cols=(INNER - 1, 23))
                else:
                    n = max(2, int(round((b[i + 1] - b[i]) / 2.0)) + 1)
                    self.loft(np.linspace(b[i], b[i + 1], n), np.zeros(n), f"{R}-wall", "vault")
            return
        if R == "field":
            for i in range(len(b) - 1):
                self.loft([b[i], b[i + 1]], [.034, 0], "field-wall", "vault")
                if i < len(b) - 2:
                    great = (i + 1) % self.beat == self.beat // 2 or self.east and (i + 1) % self.beat == self.beat // 2 + 1
                    self.rib(b[i + 1], np.array([(0, 0), (0, .034)]), "brass")
                    if great:
                        self.rib(b[i + 1] + .035, np.array([(-.035, .034), (-.035, .075), (.035, .075), (.035, .034 - .034 * .07 / .82)]), "brass")
                        self.boss(b[i + 1] + .035, .075, True)
            return
        prof = {
            "fire": ("cast", [(-.13, 0), (-.13, .055), (-.010, .055), (-.010, .035), (.010, .035), (.010, .055), (.13, .055), (.13, 0)]),
            "mouth": ("strap-brass", [(-.075, 0), (-.075, .014), (.075, .014), (.075, 0)]),
            "market": ("iron", [(-.09, 0), (-.09, .016), (-.012, .016), (-.012, .085), (.012, .085), (.012, .016), (.09, .016), (.09, 0)]),
            "body": ("silver", [(-.050, 0), (-.022, .030), (.022, .030), (.050, 0)]),
            "sky": ("brass", [(-.045, 0), (-.045, .024), (0, .046), (.045, .024), (.045, 0)]),
        }[R]
        skin, p = prof
        p = np.array(p)
        w = -p[0, 0]
        for i in range(len(b) - 1):
            a0, a1 = b[i] + (w if i else 0), b[i + 1] - (w if i < len(b) - 2 else 0)
            t = float(g.t((b[i] + b[i + 1]) / 2))
            here = min((abs(t - u) for u in self.win), default=1) < .004
            if R == "body":
                z = np.linspace(0, 1, 6)
                self.loft(a0 + (a1 - a0) * z, -BEAD * np.sin(np.pi * z), "body-wall", "vault")
            elif here:
                self.window(a0, a1)
            elif R == "market":
                self.loft([a0, a1], [0, 0], "market-wall", "vault", cols=(0, INNER))
            else:
                m = max(1, int(round((a1 - a0) / 1.45)))
                self.loft(np.linspace(a0, a1, m + 1), np.zeros(m + 1), f"{R}-wall", "vault")
            if i < len(b) - 2:
                great = (i + 1) % self.beat == self.beat // 2 or self.east and (i + 1) % self.beat == self.beat // 2 + 1
                q = p if not great else np.stack([p[:, 0], p[:, 1] * 1.2], 1)
                self.rib(b[i + 1], q, skin, (0, INNER) if R == "market" else None)
                if R == "market":
                    self.shoe(b[i + 1], great)
                elif great or R in ("mouth", "sky"):
                    self.boss(b[i + 1], q[:, 1].max(), great)
        if R == "market":
            for i in range(0, len(b) - 1):
                a0, a1 = b[i] + (w if i else 0), b[i + 1] - (w if i < len(b) - 2 else 0)
                e = [a0, a1] if not i else [b[i] - w, a0, a1]
                self.loft(e, [0] * len(e), "smooth", "vault", cols=(INNER - 1, 23))
        self.keel()

    def shoe(self, s, great):
        t = float(self.g.t(s))
        u, w = self.frame(t)
        c = self.g.place(t, -1.4, float(self.g.y(t)) + 2.84)
        k = 1.25 if great else 1.0
        self.turned(t, c, u, [(.105 * k, -.03), (.105 * k, .030), (.085 * k, .050), (.045 * k, .062), (.040 * k, .100), (0, .112)], "brass", 14, "boss")

    def pleats(self, b):
        g = self.g
        self.hills = [b[0]]
        self.folds = [(b[0], 0.0)]
        for i in range(len(b) - 1):
            a0, a1 = b[i], b[i + 1]
            if min((abs(float(g.t((a0 + a1) / 2)) - u) for u in self.win), default=1) < .004 and not self.far:
                self.window(a0, a1)
                self.hills += [(a0 + a1) / 2, a1]
                self.folds.append((a1, 0.0))
                continue
            n = max(1, int(round((a1 - a0) / .60)))
            e = np.linspace(a0, a1, 2 * n + 1)
            lean = .5 if not self.east else .28
            for k in range(n):
                at = int(self.rng.choice([q for q in range(10) if q != getattr(self, "last", -1)]))
                self.last, self.run = at, at * .67
                m = e[2 * k] + (e[2 * k + 2] - e[2 * k]) * lean
                self.loft([e[2 * k], m], [0, -PLEAT], "house-wall", "vault")
                self.run = (at + (.5 if not self.east else .33)) * .67
                self.loft([m, e[2 * k + 2]], [-PLEAT, 0], "house-wall", "vault")
                self.hills.append(e[2 * k + 2])
                self.folds += [(m, PLEAT), (e[2 * k + 2], 0.0)]
        self.hills = np.array(self.hills)

    def bells(self, b):
        g, far = self.g, self.far
        n = 20 if not far else 12
        for i in range(len(b) - 1):
            a0, a1 = b[i], b[i + 1]
            mid, B, A = (a0 + a1) / 2, (a1 - a0) / 2, 1.28
            end = i in (0, len(b) - 2)
            c = math.atan2(B, A)
            m = np.unique(np.round(np.r_[np.arange(n) * TAU / n, c, math.pi - c, math.pi + c, TAU - c, TAU], 6))
            f = np.minimum(A / np.maximum(np.abs(np.cos(m)), 1e-6), B / np.maximum(np.abs(np.sin(m)), 1e-6))
            sx, sz = f * np.cos(m), f * np.sin(m)
            sx = np.where(np.abs(np.abs(sx) - A) < 1e-4, A * np.sign(sx), sx)
            sz = np.where(np.abs(np.abs(sz) - B) < 1e-4, B * np.sign(sz), sz)
            rows = np.sort(sz[np.abs(sx) == A])
            rows = rows[np.r_[True, np.diff(rows) > 1e-4]]
            self.loft(mid + rows, 0 * rows, "voice-wall", "vault", skip=8)
            t = float(g.t(mid))
            size = .56 + .44 * float(smooth(.04, .96, t)) if not self.east else .56 + .44 * float(smooth(.04, .96, t)) * (.86 if i % 2 else 1.0)
            R, H = (.74 + .26 * size) * (0 if end else 1), 1.25 * size
            at = lambda x, z, h: g.place(g.t(mid + z), x, g.y(g.t(mid + z)) + HALL[-1][1] + h)
            C = at(np.array(0.), np.array(0.), .5 * H)
            out = np.stack([at(sx, sz, 0 * m), at(R * np.cos(m), R * np.sin(m), 0 * m)])
            T = np.stack([np.stack([sx, R * np.cos(m)]) + 1.45, np.stack([sz, R * np.sin(m)]) + 1.45], -1)
            self.add(t, "soffit", "voice-soffit", out, T, N=[0, -1., 0], out=[0, -1., 0])
            prof = [(1.0, 0), (.985, -.018), (.93, -.012)]
            if end:
                continue
            q = np.array(prof) * [R, 1]
            for j in range(2 if not far else 0):
                P = np.stack([at(r * np.cos(m), r * np.sin(m), 0 * m + h) for r, h in q[j:j + 2]])
                d = q[j + 1] - q[j]
                u, w = self.frame(t)
                rad = np.cos(m)[:, None] * u + np.sin(m)[:, None] * w
                N = np.stack([-rad * d[1] + np.array([0, d[0], 0])] * 2)
                self.add(t, "bell-lip", "brass", P, np.stack(np.broadcast_arrays((m * R)[None], np.array([[0], [np.hypot(*d)]]) + .05 * j), -1), N=N)
            dome = np.array([(.93, -.012 / H), (.87, .12), (.78, .42), (.62, .74), (.33, .95), (0, 1.0)] if not far else [(1.0, 0), (.80, .36), (.52, .84), (0, 1.0)]) * [R, H]
            P = np.stack([at(r * np.cos(m), r * np.sin(m), 0 * m + h) for r, h in dome])
            run = np.r_[0, np.cumsum(np.hypot(*np.diff(dome, axis=0).T))]
            ray = (run[-1] - run)[:, None]
            self.add(t, "dome", "bell", P, np.stack([1.8 + ray * np.cos(m), 1.8 + ray * np.sin(m)], -1), out=C - P, L=np.stack([ray * np.cos(m), ray * np.sin(m)], -1))
            if far:
                continue
            up = np.array([0, 1., 0])
            top, o = at(np.array(0.), np.array(0.), H + .01), at(np.array(0.), np.array(0.), .16)
            self.bar(t, top, o, .012, "iron", 6)
            if i % 2:
                self.turned(t, o, up, [(0, -.070), (.030, -.062), (.050, -.030), (.052, 0), (.044, .030), (.012, .055)], "bronze", 12, "cup")
                continue
            self.turned(t, o, up, [(0, -.075), (.030, -.068), (.050, -.040), (.088, .006), (.096, .034), (.089, .034), (.080, .012)], "spun", 14, "cup")
            self.turned(t, o, up, [(.083, .018), (.014, .018)], "glow", 14, "light")
            self.lights.append(dict(name="work", kind="AREA", at=(o + up * .045).tolist(), to=(o + up * 1.5).tolist(), power=19, colour=[1, .74, .45], size=.12, spread=170))
            self.lamps.append(dict(at=np.round(o + up * .04, 3).tolist(), size=.08, power=1.0))

    def strings(self):
        g, up = self.g, np.array([0, 1., 0])
        bridge = np.array([(-.017, 0), (-.006, .030), (.006, .030), (.017, 0)])
        run = np.r_[0, np.cumsum(np.hypot(*np.diff(bridge, axis=0).T))]
        tall = np.array([.23, 2.33])
        for z in (1, -1):
            for s in self.ribs_at[1:-1]:
                chart = f"bridge-{z}-{s:.3f}"
                for i in range(3):
                    p = bridge[i:i + 2]
                    t = g.t(s + p[:, 0])
                    u, w = self.frame(float(t.mean()))
                    e = np.diff(p, axis=0)[0]
                    P = g.place(t[:, None], z * (HALF - p[:, 1:]), g.y(t)[:, None] + tall[None])
                    T = np.stack(np.broadcast_arrays(run[i:i + 2, None] + .2, tall[None]), -1)
                    self.add(float(t.mean()), "bridge", "bronze", P, T, N=-u * z * e[0] - w * e[1], chart=chart)
            for a, b, inner in ((self.S0, self.S0 + .34, 1), (self.S1 - .34, self.S1, 0)):
                s = np.array([a, b])
                t = g.t(s)
                u, w = self.frame(float(t.mean()))
                P = g.place(t[:, None], z * (HALF - .026), g.y(t)[:, None] + tall[None])
                self.add(float(t.mean()), "plank", "pins", P, np.stack(np.broadcast_arrays((s - a)[:, None], tall[None]), -1), N=-u * z)
                d = np.array([-.01, .026])
                P = g.place(t[inner], z * (HALF - d[:, None]), float(g.y(t[inner])) + tall[None])
                self.add(float(t[inner]), "plank", "bronze", P, np.stack(np.broadcast_arrays(d[:, None] + .1, tall[None]), -1), N=w * (1 if inner else -1))
        r = .0055
        ends = []
        for z in (1, -1):
            for i, h in enumerate((1.36, 1.40, 1.44)):
                a, b = self.S0 + .14 + .05 * i, self.S1 - .14 - .05 * i
                ends += [(a, h, z), (b, h, z)]
                s = np.sort(np.r_[a, self.ribs_at[1:-1], (self.ribs_at[1:-2] + self.ribs_at[2:-1]) / 2, b])
                s = s[(s >= a) & (s <= b)]
                for c in np.array_split(np.arange(len(s) - 1), 8):
                    c = np.r_[c, c[-1] + 1]
                    t = g.t(s[c])
                    m = np.array([-math.pi / 2, 0, math.pi / 2])
                    P = g.place(t[:, None], z * (HALF - .0365 - r * np.cos(m)[None]), g.y(t)[:, None] + h + r * np.sin(m)[None])
                    C = g.place(t[:, None], z * (HALF - .0365), g.y(t)[:, None] + h)
                    self.add(float(t.mean()), "string", "iron" if i == 1 else "wire", P, np.stack(np.broadcast_arrays(s[c][:, None], m[None] * r), -1), N=P - C)
            for a, way in ((self.S0, 1), (self.S1, -1)):
                ends += [(a + way * (.14 + .05 * (i % 3)), h, z) for i, h in enumerate((1.02, 1.06, 1.10, 1.70, 1.74, 1.78))]
        for s, h, z in ends:
            t = float(g.t(s))
            self.turned(t, g.place(t, z * (HALF - .026), float(g.y(t)) + h), -self.frame(t)[0] * z, [(.0075, -.004), (.0065, .030), (.0040, .034), (0, .034)], "spun-iron", 6, "pin")

    def boss(self, s, d, great):
        t = float(self.g.t(s))
        q = section(self.ring, t)
        d = max(d, .032) if self.ring == "mouth" else d + .016 if self.ring == "sky" else d
        c = self.g.place(t, 0, float(self.g.y(t)) + q[:, 1].max() - d + .002)
        w = self.frame(t)[1]
        roof = [float(self.g.y(v) + section(self.ring, v)[:, 1].max()) for v in (float(self.g.t(s - .1)), float(self.g.t(s + .1)))]
        lean = (roof[1] - roof[0]) / .2
        down = unit(np.array([0, -1., 0]) + w * lean)
        skin = {"fire": "iron", "house": "tin", "body": "silver"}.get(self.ring, "brass")
        if great:
            self.turned(t, c, down, [(.105, -.05), (.105, .006), (.088, .016), (.060, .012), (.046, .030), (0, .044)], skin, 16, "boss", *((8, .16) if self.ring in ("sky", "body", "market") else ()))
        elif self.ring not in ("house", "voice"):
            self.turned(t, c, down, [(.048, -.03), (.044, .012), (0, .026)], skin, 10, "boss")

    def keel(self):
        if self.ring != "mouth":
            return
        g = self.g
        s = np.linspace(self.S0, self.S1, 57)
        q = np.array([(.060, .03), (.056, -.022), (.030, -.030), (-.030, -.030), (-.056, -.022), (-.060, .03)])
        skin = {"mouth": "strap-brass", "house": "tin", "market": "strap-iron", "field": "brass", "voice": "bronze", "body": "silver"}[self.ring]
        run = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        for c in np.array_split(np.arange(56), 8):
            c = np.r_[c, c[-1] + 1]
            t = g.t(s[c])
            top = np.array([section(self.ring, u)[:, 1].max() for u in t])
            P = g.place(t[:, None], q[None, :, 0], (g.y(t) + top)[:, None] + q[None, :, 1])
            self.add(float(t.mean()), "keel", skin, P, np.stack(np.broadcast_arrays(run[None] - run[-1] / 2 + .3, s[c][:, None]), -1), out=[0, -1., 0])

    def window(self, a0, a1):
        g = self.g
        q = section(self.ring, 0)
        m = len(q) // 2
        hs = q[:m, 1]
        house = self.ring == "house"
        j = (2, 3) if house else (int(np.argmin(np.abs(hs - 1.0))), int(np.argmin(np.abs(hs - 2.08))))
        first = self.run
        self.loft([a0, a1], [0, 0], f"{self.ring}-wall", "vault", hole=j)
        cols = np.arange(j[0], j[1] + 1)
        X, Hh = q[cols, 0], q[cols, 1]
        arc = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))][cols]
        t = g.t(np.array([a0, a1]))
        y = g.y(t)
        mid = float((t[0] + t[1]) / 2)
        ends = np.stack([g.place(t[k], X, y[k] + Hh) for k in (0, 1)])
        u, w = self.frame(mid)
        up = np.array([0, 1., 0])
        hc = (Hh[0] + Hh[-1]) / 2
        R = .40 if house else .44
        mean = (ends[0] + ends[1]) / 2
        c = np.array([np.interp(hc, Hh, mean[:, k]) for k in range(3)])
        long_ = float((ends[1, 0] - ends[0, 0]) @ w)

        def wall(d, v):
            f = .5 + d / long_
            h = c[1] + v - (y[0] + (y[1] - y[0]) * f)
            P = np.stack([np.interp(h, Hh, ends[0, :, k]) * (1 - f) + np.interp(h, Hh, ends[1, :, k]) * f for k in range(3)], -1)
            a = np.interp(h, Hh, arc)
            lean = np.gradient(X, Hh) if len(X) > 2 else np.zeros(len(X))
            n = -u + up * np.interp(h, Hh, lean)[..., None]
            return P, unit(n), np.stack([first + f * (a1 - a0), a], -1), np.stack([a0 + f * (a1 - a0), a], -1)

        n = 48
        a = np.arange(n + 1) * TAU / n - math.pi / 2
        ca, sa = np.cos(a), np.sin(a)
        loop = [(k, i) for k, i in [(1, i) for i in range(len(cols))] + [(0, i) for i in range(len(cols))[::-1]]]
        O2 = np.array([ends[k, i] for k, i in loop])
        d2, v2 = (O2 - c) @ w, O2[:, 1] - c[1]
        P2, N2, T2, L2 = wall(d2, v2)
        P1, N1, T1, L1 = wall(R * ca[:-1], R * sa[:-1])
        angle = np.mod(np.arctan2(v2, d2) + math.pi / 2, TAU)
        order = np.argsort(angle)
        out_, near_ = order, angle[order]
        F, i, k, nO = [], 0, 0, len(order)
        inner_ = np.arange(n) * TAU / n
        k = 0
        while i < n or k < nO:
            a_in = inner_[(i + 1) % n] + TAU * ((i + 1) // n)
            a_out = near_[(k + 1) % nO] + TAU * ((k + 1) // nO)
            A, B = i % n, n + out_[k % nO]
            if k >= nO or i < n and a_in <= a_out - (a_out - near_[k % nO]) * .5:
                F.append((A, (i + 1) % n, B)); i += 1
            else:
                F.append((A, n + out_[(k + 1) % nO], B)); k += 1
        what = f"{self.sec(mid)}|vault"
        skin = f"{self.ring}-wall" + ("-east" if self.east else "")
        self.parts.add(what, f"stair-{skin}", np.r_[P1, O2], np.r_[N1, N2], np.r_[T1, T2], np.array(F), L=np.r_[L1, L2], chart=f"vault-{self.sec(mid)}")

        C, _, _, _ = wall(R * ca, R * sa)
        O = g.place(mid, HALF + .34, c[1])
        B = C + u * ((O - C) @ u)[:, None]
        round_ = np.arange(n + 1) / n * 2 * (6.7 if house else 1.6)
        round_ = round_ * (.4 if house else 1.0)
        deep = np.stack([(C - O) @ u * 0, (B - C) @ u])
        self.add(mid, "reveal", f"{self.ring}-wall", np.stack([C, B]), np.stack([np.broadcast_to(round_, deep.shape), (1.335 if house else 1.205) - deep], -1), N=np.stack([-(ca[:, None] * w + sa[:, None] * up)] * 2), L=np.stack([np.broadcast_to(a * R, deep.shape), deep], -1))

        prof = [(-.004, -.012), (-.004, .010), (.006, .014), (.052, .012), (.058, -.006)]
        rows = [wall((R + e) * ca, (R + e) * sa) for e, _ in prof]
        P = np.stack([r[0] - u * z for r, (_, z) in zip(rows, prof)])
        run = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(prof), axis=0).T))]
        rad = ca[:, None] * w + sa[:, None] * up
        for k in range(len(prof) - 1):
            e = np.diff(np.array(prof[k:k + 2]), axis=0)[0]
            self.add(mid, "bezel", "brass", P[k:k + 2], np.stack(np.broadcast_arrays((a * (R + .03))[None], run[k:k + 2, None]), -1), N=np.stack([-u * e[0] + rad * e[1]] * 2) * (1 if e[0] >= 0 else -1), L=np.stack(np.broadcast_arrays((a * (R + .03))[None], run[k:k + 2, None]), -1), chart=f"bezel-{mid:.5f}")
        for k in range(16):
            b = (k + .5) * TAU / 16
            p, m_, _, _ = wall(np.array([(R + .029) * math.cos(b)]), np.array([(R + .029) * math.sin(b)]))
            self.turned(mid, p[0] - u * .012, -u, [(.0105, -.002), (.0085, .005), (0, .008)], "iron", 6, "bezel")

        self.turned(mid, O, -u, [(R + .004, .026), (R - .026, .026), (R - .040, .014), (R - .040, -.014)], "brass", n, "rim")
        rows = [(0, .020), (.40, .017), (.75, .008), (1.0, -.004)]
        f = np.stack([O + (ca[:, None] * w + sa[:, None] * up) * r * (R - .032) - u * z for r, z in rows])
        T = np.stack([.45 + (f - O) @ w, .45 + (f - O)[..., 1]], -1)
        self.add(mid, "pane", "pane", f, T, out=-u)
        o = O - u * .034
        ring = R * .32
        m, b = np.linspace(0, TAU, 33), np.linspace(0, TAU, 6)
        rad = np.cos(m)[:, None] * w + np.sin(m)[:, None] * up
        Q = o + rad[:, None] * ring + .010 * (np.cos(b)[None, :, None] * rad[:, None] + np.sin(b)[None, :, None] * u)
        self.add(mid, "bar", "brass", Q, np.stack(np.broadcast_arrays((m * ring)[:, None], b[None] * .010), -1), out=Q - (o + rad[:, None] * ring))
        spokes = 12 if not house else 8
        for k in range(spokes):
            d = math.cos((k + .5) * TAU / spokes) * w + math.sin((k + .5) * TAU / spokes) * up
            self.bar(mid, o + d * ring, O - u * .012 + d * (R - .034), .007, "iron", 5)
        self.turned(mid, o + u * .002, -u, [(.044, -.012), (.044, .006), (.030, .012), (.018, .022), (0, .024)], "brass", 16)
        for k in range(4):
            d = math.cos(k * TAU / 4) * w + math.sin(k * TAU / 4) * up
            self.bar(mid, o + d * .036, o + d * ring, .007, "iron", 5)
        self.lights.append(dict(name="pane", kind="AREA", at=(O - u * .06).tolist(), to=(O - u * 2 - [0, .5, 0]).tolist(), power=PANE, colour=[1.0, .66, .32], size=[1.5 * R, 1.5 * R], spread=170))
        self.lights.append(dict(name="ray", kind="SPOT", at=(O + u * .85 + [0, .22, 0]).tolist(), to=(O - u * 2.9 - [0, .75, 0]).tolist(), power=RAY, colour=[1.0, .64, .28], wide=64, blend=.25, size=.03))

    def bar(self, t, a, b, r, skin, n=6, rows=None, ref=None):
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = unit(b - a)
        x = np.cross(d, [0, 1., 0])
        x = unit(x) if np.linalg.norm(x) > .1 else unit(np.cross(d, [1., 0, 0]))
        if ref is not None:
            x = unit(ref - d * (ref @ d))
        y = np.cross(d, x)
        m = np.linspace(0, TAU, n + 1)
        ring = np.cos(m)[:, None] * x + np.sin(m)[:, None] * y
        rows = rows or [(0, r), (1, r)]
        L = np.linalg.norm(b - a)
        P = np.stack([a + (b - a) * z + ring * q for z, q in rows])
        run = np.r_[0, np.cumsum([math.hypot((z1 - z0) * L, q1 - q0) for (z0, q0), (z1, q1) in zip(rows, rows[1:])])]
        N = np.stack([ring] * len(rows))
        if len(rows) > 2:
            N = None
        self.add(t, "bar", skin, P, np.stack(np.broadcast_arrays(run[:, None], m[None] * max(q for _, q in rows)), -1), N=N, out=P - (a + (b - a) * np.array([z for z, _ in rows])[:, None, None]))

    def turned(self, t, c, axis, prof, skin, n=12, what="turned", lobes=0, deep=0.0):
        axis = unit(np.asarray(axis, float))
        x = np.cross(axis, [0, 1., 0])
        x = unit(x) if np.linalg.norm(x) > .1 else np.array([1., 0, 0])
        y = np.cross(axis, x)
        m = np.linspace(0, TAU, n + 1)
        ring = np.cos(m)[:, None] * x + np.sin(m)[:, None] * y
        q = np.asarray(prof, float)
        k = 1 - deep * (.5 - .5 * np.cos(lobes * m)) if lobes else np.ones(n + 1)
        d = np.diff(q, axis=0)
        run = np.r_[0, np.cumsum(np.hypot(*d.T))]
        d = np.stack([d[:, 1], -d[:, 0]], 1) / np.maximum(np.hypot(*d.T), 1e-9)[:, None]
        row = np.array([(i, i + e) for i in range(len(d)) for e in (0, 1)])
        flat = d[row[:, 0]].copy()
        for j, (i, v) in enumerate(row):
            o = i - 1 if v == i else i + 1
            if 0 <= o < len(d) and d[i] @ d[o] > .8:
                flat[j] = d[i] + d[o]
        r0, r1 = np.minimum(q[:-1, 0], q[1:, 0]), np.maximum(q[:-1, 0], q[1:, 0])
        wide = np.maximum((r0 + r1) / 2, .0005)[row[:, 0]]
        cone = (r0 < .6 * r1)[row[:, 0]]
        q, run = q[row[:, 1]], run[row[:, 1]]
        P = np.asarray(c) + q[:, None, 1:] * axis + (q[:, :1] * k[None])[..., None] * ring
        N = flat[:, None, :1] * ring[None] + flat[:, None, 1:] * axis
        T, L = (np.stack(np.broadcast_arrays(run[:, None], m[None] * np.asarray(v)), -1) for v in (wide[:, None], max(.6 * q[:, 0].max(), .005)))
        self.turns = getattr(self, "turns", 0) + 1
        chart = f"{what}-t{self.turns}"
        for j in np.split(np.arange(len(row)), np.flatnonzero(np.diff(cone.astype(int))) + 1):
            if not cone[j[0]]:
                self.add(t, what, skin, P[j], T[j], N=N[j], L=L[j], chart=chart)
        pair = np.repeat(np.arange(n + 1), 2)[1:-1]
        mid = np.repeat((m[:-1] + m[1:]) / 2, 2)
        for i in np.flatnonzero(cone)[::2]:
            j = slice(i, i + 2)
            V = mid * wide[i] + (m[pair] - mid) * q[j, :1]
            self.add(t, what, skin, P[j][:, pair], np.stack(np.broadcast_arrays(run[j, None], V), -1), N=N[j][:, pair], L=L[j][:, pair], chart=chart)

    HOOD = {
        "fire": (.080, .105, .085, 0, 0, lambda v: .62 + .38 * v ** .5),
        "mouth": (.085, .090, .085, 0, 0, lambda v: np.sin(np.pi / 2 * (.18 + .82 * v))),
        "house": (.085, .080, .080, 3, .0, lambda v: .45 + .55 * v),
        "market": (.075, .085, .075, 4, .0, lambda v: .80 + .20 * v),
        "field": (.075, .125, .085, 0, .0, lambda v: .12 + .88 * v ** .75),
        "voice": (.090, .115, .100, 0, 0, lambda v: .20 + .80 * v ** 2.2),
        "body": (.070, .085, .075, 0, 0, lambda v: np.sin(np.pi * (.12 + .62 * v))),
        "sky": (.080, .110, .085, 6, .18, lambda v: .10 + .90 * np.sin(np.pi / 2 * v) ** .8),
    }

    def hood(self, k, side):
        g = self.g
        s = g.s(g.t_riser[k]) - .24
        s = self.apart(s, {"fire": .16, "mouth": .16, "market": .09, "body": .09, "sky": .10, "voice": .115}.get(self.ring, 0), s + .20)
        s = self.hill(s, s + .10)
        t = float(g.t(s))
        W, H, D, lobes, deep, f = self.HOOD[self.ring]
        z = self.rng.uniform(.94, 1.07)
        back = .055 if self.ring == "house" else 0.0
        W, H, D = W * z, H * z, D * z + back
        y = g.floor[k] + .50
        x = self.wall(t, y - float(g.y(t)) - .05, side)
        u, w = self.frame(t)
        out = -u * side
        if self.ring == "house":
            return self.lantern(k, side, s, y)
        if self.ring in ("fire", "mouth"):
            return self.canopy(k, side, t, g.place(t, side * (x + .012), y), w, out)
        c = g.place(t, side * (x + .012 + back), y)
        m = np.linspace(0, math.pi, 4 if lobes == 3 else 7 if self.ring == "voice" else 9)
        if lobes == 4:
            m = np.array([0, .7, 1.05, math.pi - 1.05, math.pi - .7, math.pi])
        v = np.array([0, .30, .62, .90, .925, 1.0])
        lip = np.array([1, 1, 1, 1, 1.09, 1.09])
        a, b = np.cos(m), np.sin(m)
        f = (lambda g_: lambda q: g_(np.minimum(q, .9)) * (lip if np.shape(q) == np.shape(v) else 1))(f)
        flute = 1 - deep * (.5 - .5 * np.cos(lobes * 2 * m)) if deep else 1
        P = c + (a * W * flute)[None, :, None] * f(v)[:, None, None] * w + (b * (D + .012) * flute)[None, :, None] * f(v)[:, None, None] * out - v[:, None, None] * H * np.array([0, 1., 0])
        C = c - v[:, None, None] * H * np.array([0, 1., 0])
        run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[-1], axis=0), axis=1))]
        run -= run[-1] / 2
        long_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, len(m) // 2], axis=0), axis=1))]
        skin = SPUN[self.ring]
        ways = P - C + out * .01 + [0, .01, 0]
        L = np.stack(np.broadcast_arrays(long_[:, None], run[None] * f(v)[:, None] / f(v)[-1]), -1)
        pair = np.repeat(np.arange(len(m)), 2)[1:-1]
        mid = np.repeat((run[:-1] + run[1:]) / 2, 2)
        T = np.stack(np.broadcast_arrays(long_[:, None], mid + (run[pair] - mid) * f(v)[:, None] / f(v)[-1]), -1)
        if lobes == 3:
            for i in range(len(m) - 1):
                j = slice(i, i + 2)
                self.add(t, "hood", skin, P[:, j], T[:, 2 * i:2 * i + 2], out=ways[:, j], L=L[:, j], chart=f"hood-{k}-{side}")
        else:
            N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
            self.add(t, "hood", skin, P[:, pair], T, N=N[:, pair], out=ways[:, pair], L=L[:, pair])
        cap = np.stack([np.broadcast_to(c, P[0].shape), P[0]])
        self.add(t, "hood", skin, cap, np.stack([(cap - c) @ w, (cap - c) @ out], -1), N=[0, 1., 0], out=[0, 1., 0])
        low = np.stack([np.broadcast_to(C[-1, 0] + [0, .010, 0], P[-1].shape), P[-1] + [0, .010, 0]])
        self.add(t, "light", "glow", low, np.stack([(low - c) @ w, (low - c) @ out], -1), N=[0, -1., 0], out=[0, -1., 0])
        at = C[-1, 0] + out * (.45 * D) - [0, .006, 0]
        to = g.place(g.t_riser[k], side * .35, g.floor[k] + .02)
        self.lights.append(dict(name="work", kind="SPOT", at=at.tolist(), to=to.tolist(), power=9.0, colour=[1, .74, .45], wide=140, blend=.9, size=.03))
        self.lamps.append(dict(at=np.round(at, 3).tolist(), size=.05, power=.6))

    def canopy(self, k, side, t, c, w, out):
        g, up = self.g, np.array([0, 1., 0])
        W = .115 * self.rng.uniform(.96, 1.05)
        if self.ring == "fire":
            q = np.array([(0, .004), (.050, 0), (.094, -.044), (.094, -.078)])
        else:
            a = np.linspace(math.pi / 2, 0, 7)
            q = np.concatenate([[(0, .002)], np.stack([.020 + .070 * np.cos(a), -.070 + .070 * np.sin(a)], 1), [(.090, -.082), (.098, -.090)]])
        skin = SPUN[self.ring]
        at = lambda p, z: c + out * p[:, None, :1] + up * p[:, None, 1:] + w * np.asarray(z)[None, :, None]
        z = np.array([-W, 0, W])
        run = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        T = np.stack(np.broadcast_arrays(run[:, None], z[None] + W), -1)
        if self.ring == "fire":
            for i in range(len(q) - 1):
                d = q[i + 1] - q[i]
                self.add(t, "hood", skin, at(q[i:i + 2], z), T[i:i + 2], N=up * d[0] - out * d[1])
        else:
            d = np.gradient(q, axis=0)
            self.add(t, "hood", skin, at(q, z), T, N=(up * d[:, :1] - out * d[:, 1:])[:, None])
        low, deep = q[-1, 1], q[-1, 0]
        for e in (-1, 1):
            rim = at(q, [e * W])[:, 0]
            foot = np.repeat((c + up * low + w * e * W)[None], len(q), 0)
            P = np.stack([foot, rim])
            self.add(t, "hood", skin, P, np.stack([(P - c) @ out, (P - c)[..., 1]], -1), N=w * e)
            lug = c + w * e * (W + .016) + up * (low * .5) - out * .004
            self.turned(t, lug, out, [(.015, -.01), (.015, .008), (.010, .015), (0, .017)], skin, 8, "hood")
        P = at(np.array([(0, low + .010), (deep - .003, low + .010)]), [-W + .003, W - .003])
        self.add(t, "light", "glow", P, np.stack([(P - c) @ w, (P - c) @ out], -1), N=-up)
        spot = c + out * .045 + up * (low + .004)
        self.lights.append(dict(name="work", kind="SPOT", at=spot.tolist(), to=g.place(g.t_riser[k], side * .35, g.floor[k] + .02).tolist(), power=9.0, colour=[1, .74, .45], wide=140, blend=.9, size=.03))
        self.lamps.append(dict(at=np.round(spot, 3).tolist(), size=.05, power=.6))

    def cup(self, s, side, power=1.0):
        g = self.g
        s = self.hill(s)
        t = float(g.t(s))
        h = {"fire": 1.64, "mouth": 1.68, "market": 1.64, "field": 1.72}.get(self.ring, 1.86)
        dish = self.ring in ("fire", "mouth")
        x = self.wall(t, h + .03, side)
        u, w = self.frame(t)
        small = .92 if self.ring == "market" else 1.0
        o = g.place(t, side * (x - .080 * small), float(g.y(t)) + h)
        n = {"house": 6, "market": 4, "body": 12, "sky": 12, "field": 8}.get(self.ring, 12)
        skin = SPUN[self.ring]
        if dish:
            n = 16
        bowl = [(0, -.036), (.030, -.034), (.058, -.016), (.071, .008), (.075, .026), (.068, .026), (.058, .004)] if dish else [(0, -.085), (.022, -.078), (.030, -.045), (.062, .005), (.066, .026), (.075, .028), (.075, .040), (.067, .040), (.060, .010)]
        if self.ring == "house":
            return self.torch(s, side, float(g.y(t)) + h, power)
        self.turned(t, o, [0, 1, 0], [(r * small, v) for r, v in bowl], skin, n, "cup")
        z = .010 if dish else .020
        self.turned(t, o, [0, 1, 0], [((.062 if dish else .064) * small, z), (0, z)], "glow", n, "light")
        if dish:
            self.bar(t, o - [0, .026, 0], g.place(t, side * (x + .02), float(g.y(t)) + h - .026), .010, skin, 6)
            self.turned(t, g.place(t, side * (x + .004), float(g.y(t)) + h - .026), -u * side, [(.034, -.01), (.034, .008), (.022, .012), (.012, .013)], skin, 12, "cup")
        else:
            self.bar(t, o - [0, .055, 0], g.place(t, side * (x + .02), float(g.y(t)) + h - .10), .012, skin)
        self.lights.append(dict(name="work", kind="AREA", at=(o + [0, .05, 0]).tolist(), to=(o + [0, 1.5, 0] - u * side * .5).tolist(), power=16 * power, colour=[1, .74, .45], size=.11, spread=170))
        self.lamps.append(dict(at=np.round(o + [0, .04, 0], 3).tolist(), size=.06, power=round(.9 * power, 2)))

    def crease(self, s, side, y):
        g = self.g
        t = float(g.t(s))
        u, w = self.frame(t)
        c, out, up = g.place(t, side * HALF, y), -u * side, np.array([0, 1., 0])
        f = np.array(self.folds)
        back = lambda z: -np.interp(s + z, f[:, 0], f[:, 1])
        return t, (lambda z, o, h: c + w * z + out * o + up * h), w, out, up, back

    def saddle(self, t, at, w, out, up, back, lo, hi, half=.045):
        z = np.array([-half, -half, 0, half, half])
        face = np.array([back(-half) - .006, back(-half) + .007, .009, back(half) + .007, back(half) - .006])
        rear = np.array([back(-half) - .006, back(-half) - .006, -.006, back(half) - .006, back(half) - .006])
        run = np.r_[0, np.cumsum(np.hypot(np.diff(z), np.diff(face)))]
        name = f"saddle-{t:.5f}-{lo}"
        for i in range(4):
            P = np.stack([np.stack([at(z[j], face[j], h) for j in (i, i + 1)]) for h in (lo, hi)])
            T = np.stack(np.broadcast_arrays(run[None, i:i + 2] + .02, np.array([[0], [hi - lo]])), -1)
            self.add(t, "saddle", "spun-iron", P, T, out=out + w * .9 * np.sign(z[i] + z[i + 1]) * (i in (0, 3)), chart=name)
        for h, n in ((lo, -up), (hi, up)):
            P = np.stack([np.stack([at(z[j], q[j], h) for j in (1, 2, 3)]) for q in (rear, face)])
            self.add(t, "saddle", "spun-iron", P, np.stack([(P - at(0, 0, 0)) @ w, (P - at(0, 0, 0)) @ out], -1), N=n, out=n)
        for h, e in ((lo + .026, 1), (hi - .026, -1)):
            b = back(e * half)
            n = unit(out * half + w * e * -b)
            self.turned(t, at(e * .024, .009 + (b - .002) * .024 / half, h), n, [(.0105, -.004), (.0105, .004), (0, .008)], "brass", 6, "saddle")

    def facets(self, t, o, w, out, up, rows, skin, n, what, turn=0.0, inward=False):
        a = turn + np.arange(n + 1) * TAU / n
        d = np.cos(a)[:, None] * w + np.sin(a)[:, None] * out
        run = np.r_[0, np.cumsum(np.hypot(*np.diff(np.asarray(rows, float), axis=0).T))]
        most = max(r for r, _ in rows) * 2 * math.sin(math.pi / n)
        self.turns = getattr(self, "turns", 0) + 1
        for j in range(n):
            for i in range(len(rows) - 1):
                P = np.stack([o + d[j:j + 2] * r + up * h for r, h in rows[i:i + 2]])
                wide = np.array([[r * math.sin(math.pi / n)] for r, _ in rows[i:i + 2]]) * np.array([[-1, 1]])
                T = np.stack(np.broadcast_arrays(wide + most / 2 + .01, run[i:i + 2, None]), -1)
                m = unit(d[j] + d[j + 1])
                (r0, h0), (r1, h1) = rows[i], rows[i + 1]
                N = m * (h1 - h0) - up * (r1 - r0) * math.cos(math.pi / n)
                N = N * (1 if h1 >= h0 else -1) if abs(h1 - h0) > 1e-6 else N
                self.add(t, what, skin, P, T, N=-N if inward else N, L=T + [j * (most + .01), 0], chart=f"{what}-f{self.turns}")

    def flame(self, t, o, up, high, wide):
        q = [(.35, 0), (.95, .16), (1.0, .30), (.72, .52), (.34, .78), (0, 1.0)]
        self.turned(t, o, up, [(wide * r, high * h) for r, h in q], "glow", 8, "light")

    def lantern(self, k, side, s, y):
        g = self.g
        t, at, w, out, up, back = self.crease(s, side, y)
        self.saddle(t, at, w, out, up, back, -.185, .035)
        o, q = at(0, .072, 0), math.pi / 4
        R = lambda half: half * math.sqrt(2)
        self.bar(t, at(0, .004, .014), at(0, .074, .014), .0055, "iron", 6)
        self.facets(t, o, w, out, up, [(R(.049), -.056), (R(.049), -.047), (R(.043), -.036), (R(.012), -.004), (R(.012), .012)], "spun-iron", 4, "hood", q)
        self.facets(t, o, w, out, up, [(R(.0485), -.056), (R(.040), -.041), (0, -.041)], "spun-iron", 4, "hood", q, True)
        self.turned(t, o + up * .010, up, [(.011, 0), (.013, .008), (.006, .016), (.008, .022), (0, .029)], "brass", 8, "hood")
        for a in (-1, 1):
            for b in (-1, 1):
                p = o + w * a * .036 + out * b * .036
                self.bar(t, p - up * .150, p - up * .040, .0034, "brass", 4)
        self.facets(t, o, w, out, up, [(R(.036), -.166), (R(.045), -.158), (R(.045), -.148), (R(.041), -.143), (0, -.143)], "brass", 4, "hood", q)
        P = np.stack([np.stack([o + w * a * .0355 + out * b * .0355 - up * .1655 for b in (-1, 1)]) for a in (-1, 1)])
        self.add(t, "light", "glow", P, np.stack([(P - o) @ w, (P - o) @ out], -1), N=-up, out=-up)
        self.turned(t, o - up * .144, up, [(.012, 0), (.012, .010), (.006, .014)], "brass", 8, "hood")
        self.flame(t, o - up * .132, up, .074, .0145)
        spot = o - up * .174
        self.lights.append(dict(name="work", kind="SPOT", at=spot.tolist(), to=g.place(g.t_riser[k], side * .35, g.floor[k] + .02).tolist(), power=9.0, colour=[1, .74, .45], wide=140, blend=.9, size=.03))
        self.lamps.append(dict(at=np.round(spot, 3).tolist(), size=.05, power=.6))

    def torch(self, s, side, y, power):
        t, at, w, out, up, back = self.crease(s, side, y)
        self.saddle(t, at, w, out, up, back, -.200, -.020)
        o = at(0, .082, 0)
        self.bar(t, at(0, .004, -.150), at(0, .074, -.066), .0065, "iron", 6)
        self.bar(t, at(0, .004, -.050), at(0, .046, -.050), .0050, "iron", 6)
        self.turned(t, o - up * .062, -up, [(.024, -.008), (.024, .004), (.010, .012), (.013, .022), (0, .032)], "brass", 10, "cup")
        self.facets(t, o, w, out, up, [(.022, -.062), (.046, -.046), (.058, -.018)], "spun-iron", 6, "cup")
        self.facets(t, o, w, out, up, [(.058, -.018), (.062, -.016), (.062, -.008), (.056, -.006), (0, -.006)], "brass", 6, "cup")
        for i in range(6):
            a = i * TAU / 6
            d = math.cos(a) * w + math.sin(a) * out
            self.bar(t, o + d * .053 - up * .010, o + d * .063 + up * .074, .0036, "brass", 4)
        self.facets(t, o, w, out, up, [(.0670, .066), (.0690, .084), (.0625, .084), (.0605, .066), (.0670, .066)], "brass", 6, "cup")
        self.turned(t, o - up * .007, up, [(.020, 0), (.020, .010), (.010, .014)], "brass", 8, "cup")
        self.flame(t, o + up * .005, up, .118, .024)
        self.lights.append(dict(name="work", kind="AREA", at=(o + up * .135).tolist(), to=(o + up * 1.6 + out * .5).tolist(), power=16 * power, colour=[1, .74, .45], size=.11, spread=170))
        self.lamps.append(dict(at=np.round(o + up * .13, 3).tolist(), size=.06, power=round(.9 * power, 2)))

    def fittings(self):
        g = self.g
        r, x, h = WIRE[self.ring], HALF - .10, .92
        for z in (1, -1):
            self.rail(z * x, h, r, self.S0, self.S1)
            self.line(z, x, h, r)
        if self.far:
            return
        n = int(round((self.S1 - self.S0) / 1.5))
        for i in range(1, n):
            s = self.S0 + (self.S1 - self.S0) * i / n
            for z in (1, -1):
                ss = s + (.25 if z > 0 else -.25)
                ss = self.hill(self.apart(ss, .010))
                t = float(g.t(ss))
                y = float(g.y(t))
                if z > 0 and min((abs(t - u) for u in self.win), default=1) < .0065:
                    pass
                wx = self.wall(t, h - .09, z)
                a, b = g.place(t, z * (wx + .03), y + h - .10), g.place(t, z * x, y + h - r * .8)
                m = g.place(t, z * (x + .004), y + h - .085)
                self.bar(t, a, m, .0085, "brass", 5)
                self.bar(t, m - [0, .010, 0], b, .0085, "brass", 5, ref=self.frame(t)[0])
        for k in range(g.n):
            self.hood(k, self.hand * (1 if k % 2 else -1))
        if self.ring == "voice":
            return
        bay = float(np.median(np.diff(self.ribs_at)))
        step = bay * max(1, round(3.2 / bay)) if self.ring not in ("house", "field") else 3.3
        S = np.arange(self.S0 + (2.6 if self.east else 1.7), self.S1 - 1.0, step)
        for i, s in enumerate(S):
            side = -self.hand * (1 if i % 2 else -1)
            t = float(g.t(s))
            j = int(np.argmin(np.abs(self.ribs_at - s)))
            if j < len(self.ribs_at) - 1 and self.ring not in ("field", "house"):
                s = (self.ribs_at[j] + self.ribs_at[j + 1]) / 2 + (.32 if self.ring == "house" else 0)
            if side > 0 and min((abs(float(g.t(s)) - u) for u in self.win), default=1) < .012:
                side = -1
            self.cup(float(s), side, .7 if self.ring in ("fire", "body") else 1.0)
        if self.ring == "body":
            j = int(np.argmin(np.abs(self.ribs_at - (self.S0 + self.S1) / 2)))
            s = (self.ribs_at[j] + self.ribs_at[j + 1]) / 2
            t = float(g.t(s))
            u, w = self.frame(t)
            c = g.place(t, HALF + self.depth(s) - .03, float(g.y(t)) + 1.50)
            a = np.linspace(1, 0, 6)
            self.turned(t, c, -u, [(.36 * v, .058 - .030 * v * v) for v in a], "mirror", 28, "mirror")
            self.turned(t, c, -u, [(.420, -.12), (.415, .050), (.392, .066), (.365, .060), (.352, .026)], "spun-silver", 28, "mirror-frame")

    def plate(self, leg, tc, sec):
        q = opening()
        d = np.gradient(q, axis=0)
        n = np.stack([d[:, 1], -d[:, 0]], 1)
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        n[:3], n[-3:] = [1, 0], [-1, 0]
        o = np.stack([np.clip(q[:, 0] + n[:, 0] * .3, -1.6, 1.6), np.maximum(q[:, 1], np.where(np.arange(len(q)) % (len(q) - 1) > 3, 0, 0))], 1)
        o[:, 0] = np.where(np.abs(q[:, 0]) > 1.29, np.sign(q[:, 0]) * 1.6, q[:, 0] * 1.6 / 1.3)
        a = np.linspace(0, math.pi, 13)
        o[4:-4, 1] = 1.75 + 1.62 * np.minimum(1, np.sin(a[1:-1]) * 1.9)
        u, w = leg_frame(leg, tc)
        c = leg_place(leg, tc, 0, 0)
        at = lambda p, z: c + u * p[:, :1] + np.array([0, 1., 0]) * (p[:, 1:] + 0) + w * z
        run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
        i = q + n * .045
        rows = [(o, -DEEP), (i, -DEEP), (q, -DEEP + .030), (q, DEEP - .030), (i, DEEP), (o, DEEP)]
        for k, (skin, name) in enumerate((("plate", "plate"), ("brass", "lip"), ("plate", "plate"), ("brass", "lip"), ("plate", "plate"))):
            P = np.stack([at(*rows[k]), at(*rows[k + 1])])
            if k in (0, 4):
                T = np.stack([(P - c) @ u, P[..., 1] - c[1]], -1)
                self.parts_add(sec, name, skin, P, T, N=w * (-1 if k == 0 else 1))
            else:
                b = [0, .055, .16][k - 1] if k < 3 else 0
                T = np.stack(np.broadcast_arrays(run[None], np.array([[0], [np.linalg.norm(P[1, 5] - P[0, 5])]])), -1)
                self.parts_add(sec, name, skin, P, T, out=(c + [0, 1.2, 0]) - P)
        sill = np.array([(-DEEP - .05, -.02), (-DEEP - .04, .007), (DEEP + .04, .007), (DEEP + .05, -.02)])
        P = c + np.array([-1.3, 0, 1.3])[None, :, None] * u + sill[:, None, :1] * w + sill[:, None, 1:] * np.array([0, 1., 0])
        self.parts_add(sec, "sill", "nose", P, np.stack(np.broadcast_arrays(np.array([-1.3, 0, 1.3])[None] + 1.45, sill[:, :1] + .1), -1), out=[0, 1., 0])
        if self.far:
            return
        hole = np.linspace(.050, .012, 11)
        away = np.linspace(.12, math.pi - .12, 11)
        for z in (-1, 1):
            for r, b in zip(hole, away if z < 0 else away):
                p = np.array([1.445 * math.copysign(abs(math.cos(b)) ** .72, math.cos(b)), 1.60 + .905 * math.sin(b) ** .72])
                self.turned(self.at_, c + u * p[0] + [0, p[1], 0] + w * z * DEEP, w * z, [(r * 1.55 + .006, -.004), (r * 1.45 + .005, .010), (r, .008)], "brass", 9, "die")
                self.turned(self.at_, c + u * p[0] + [0, p[1], 0] + w * z * DEEP, w * z, [(r * 1.02, .0056), (0, .0056)], "void", 9, "die")
        for z in (-1, 1):
            r = max(.036, WIRE.get(self.ring) + .008)
            for e in (-1, 1):
                m = c + u * z * 1.30 + [0, .92, 0] + w * e * DEEP
                self.turned(self.at_, m, w * e, [(.082, -.077), (.082, .016), (.074, .024), (r + .012, .024), (r + .001, .016)], "brass", 16, "die")

    def parts_add(self, sec, what, skin, P, T, N=None, out=None):
        self.add(self.at_, what, skin, P, T, N=N, out=out if out is not None else N)

    def landing(self, level, az, sec_t, top=False):
        self.at_ = sec_t
        far = self.far
        leg = dict(r=PLAN["lay"][level]["ramp"], a=math.radians(az), y=PLAN["floors"][level])
        r, y = leg["r"], leg["y"]
        back = self.g.land1 if top else Leg(RINGS[RINGS.index(level) - 1], self.side).land1 if level != "fire" else LAND
        on = LAND if top else self.g.land0
        t = np.linspace(-back, on, 7)
        x = np.array([-SIDE, 0, SIDE])
        P = leg_place(leg, t[:, None], x[None], 0)
        T = np.stack([P[..., 0], P[..., 2]], -1)
        U = np.stack(np.broadcast_arrays(math.pi * r * t[:, None], x[None]), -1)
        self.add(sec_t, "floor", "floor", P, U, N=[0, 1., 0], out=[0, 1., 0], L=U)
        self.plate(leg, -back, 0)
        self.plate(leg, on, 0)
        here, other = "south" if round(az) % 360 == 180 else "north", "east" if self.side == "west" else "west"
        if level == "fire":
            self.blind(leg, -back, 0)
        else:
            t1 = on if top else -back
            self.end(f"{'lamp' if top else RINGS[RINGS.index(level) - 1]}-up-{other}", leg_place(leg, t1, 0, 0), leg_frame(leg, t1)[0], opening() * [1.01, 1.005])
        n = PLAN["order"].index(level)
        u0, w0 = leg_frame(leg, 0)
        c = leg_place(leg, 0, 0, 0)
        if not far:
            for k in range(n + 1):
                R = .16 + .125 * k
                self.turned(sec_t, c, [0, 1, 0], [(R + .034, -.006), (R + .030, .006), (R + .008, .006), (R + .004, -.006)], "nose" if k % 2 else "brass", 20 + 3 * k, "ringed")
            self.turned(sec_t, c, [0, 1, 0], [(.070, -.004), (.05, .009), (0, .009)], "brass", 16, "ringed")
        H, sp = 2.62, 2.50
        door_in = (1.5, 2.42)
        door_out = {"mouth": (1.3, 2.52), "market": (1.2, 2.42)}.get(level, (1.10, 2.30) if level in NICHE else None)
        up = np.array([0, 1., 0])
        for z, door in ((-1, door_in), (1, door_out)):
            R = r + z * HALF
            q0, q1 = -R * math.sin(math.pi * back), R * math.sin(math.pi * on)
            pos = lambda q, h, dR=0: u0 * np.sqrt((R + dR) ** 2 - np.asarray(q, float) ** 2)[..., None] + w0 * np.asarray(q, float)[..., None] + up * (y + np.asarray(h, float))[..., None]
            toward = lambda P: (c + up * 1.2) - P
            def face(a, b, h0, h1, m, l=2):
                q, h = np.meshgrid(np.linspace(a, b, m), np.linspace(h0, h1, l))
                P = pos(q, h)
                self.add(sec_t, "side", "calm", P, np.stack([q * z, h], -1), out=toward(P))
            if not door:
                face(q0, q1, -.05, H, 7)
                if not far:
                    self.coil(sec_t, pos(np.array(0.), np.array(1.52)), -u0, w0)
                continue
            dw, dh = door
            face(q0, -dw, -.05, dh, 3); face(dw, q1, -.05, dh, 3)
            face(q0, -dw, dh, H, 3); face(dw, q1, dh, H, 3)
            face(-dw, dw, dh, H, 5)
            q = np.linspace(-dw, dw, 5)
            if z < 0:
                R1 = EDGE[level]
            elif level == "mouth" or level == "market":
                R1 = CORE
            else:
                R1 = NICHE[level]
            end = u0 * np.sqrt(R1 ** 2 - q ** 2)[:, None] + w0 * q[:, None]
            beg = pos(q, 0 * q) - up * y
            step = pos(q, 0 * q, z * .05) - up * y
            to = ("round" if level == "mouth" else f"{level}-hall-{here}") if z < 0 else {"mouth": "cross-4" if here == "south" else "cross-0", "market": f"span-{here}"}.get(level, "open")
            e = np.array([(-dw, 0), (dw, 0), (dw, dh), (-dw, dh)]) * 1.01
            self.end(to, u0 * math.sqrt(R1 ** 2 - dw ** 2) + up * y, w0, e)
            skin = "bronze"
            sole = .015 if level in NICHE and z > 0 else 0.0
            for h, nn in ((sole, up), (dh, -up)):
                P = np.stack([step if h == sole else beg, end]) + up * (y + h)
                self.add(sec_t, "pass", "floor" if h == sole else skin, P, np.stack([P @ w0, P @ u0], -1), N=nn, out=nn)
            for e in (0, -1):
                P = np.stack([np.stack([beg[e], end[e]]) + up * (y + h) for h in (0, dh)])
                self.add(sec_t, "pass", skin, P, np.stack([P @ u0, P[..., 1]], -1), out=(c * [1, 0, 1] + (end[2] + beg[2]) / 2 - c * [1, 0, 1] + up * (y + 1.2)) - P)
            ln = [(-dw - .035, 0.), (-dw - .035, 1.2), (-dw - .035, dh + .035), (0, dh + .035), (dw + .035, dh + .035), (dw + .035, 1.2), (dw + .035, 0.)]
            ln = np.array(ln)
            nn = np.array([(-1, 0), (-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, 0)], float)
            pf = np.array([(-.027, -.01), (-.027, .030), (.020, .042), (.075, .030), (.085, -.01)])
            pp = ln[None] + pf[:, None, :1] * nn[None]
            P = pos(pp[..., 0], pp[..., 1]) - z * u0 * pf[:, None, 1:]
            run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(ln, axis=0), axis=1))]
            Q = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pf, axis=0), axis=1))]
            for i, j, d in ((0, 3, up), (2, 5, w0), (4, 7, -up)):
                M = P[:, i:j]
                self.add(sec_t, "frame", "brass", M, np.stack(np.broadcast_arrays((M - c) @ d, Q[:, None]), -1), out=-z * u0, L=np.stack(np.broadcast_arrays(run[None, i:j] + .1 * i, Q[:, None]), -1), chart=f"frame-{z}")
            if level in NICHE and z > 0:
                self.niche(sec_t, u0, w0, up, y, R1, dw, dh)
        X = np.linspace(-1.48, 1.48, 13 if not far else 7)
        rad = (1.48 ** 2 + .55 ** 2) / (2 * .55)
        Hh = sp + np.sqrt(rad ** 2 - X ** 2) - (rad - .55)
        P = leg_place(leg, t[:, None], X[None], Hh[None])
        U = np.stack(np.broadcast_arrays(math.pi * r * t[:, None], X[None]), -1)
        self.add(sec_t, "lid", "calm", P, U, out=[0, -1., 0])
        if far:
            return
        o = c + up * 2.42
        self.turned(sec_t, o, up, [(0, -.075), (.045, -.068), (.125, -.020), (.175, .030), (.180, .045), (.168, .045), (.150, .020)], "brass", 20, "lantern", 10, .06)
        self.turned(sec_t, o, up, [(.160, .028), (0, .028)], "glow", 16, "light")
        self.turned(sec_t, o - up * .078, -up, [(.026, -.012), (.026, .004), (.016, .020), (0, .026)], "glow", 10, "light")
        for k in range(3):
            a = k * TAU / 3
            e = o + np.array([math.cos(a), 0, math.sin(a)]) * .160 + up * .040
            self.bar(sec_t, e, o + up * .56, .0055, "brass", 5)
        self.turned(sec_t, o + up * .56, up, [(0, -.02), (.05, -.01), (.07, .03), (.075, .09)], "brass", 12, "lantern")
        self.lights.append(dict(name="work", kind="AREA", at=(o + up * .055).tolist(), to=(o + up * 2).tolist(), power=46, colour=[1, .74, .45], size=.30, spread=170))
        self.lights.append(dict(name="work", kind="AREA", at=(o - up * .115).tolist(), to=(o - up * 2).tolist(), power=26, colour=[1, .74, .45], size=.05, spread=170))
        self.lamps.append(dict(at=np.round(o + up * .05, 3).tolist(), size=.16, power=2.0))

    def end(self, to, at, across, shape):
        p = np.array(shape, float)
        p[:, 1] = np.maximum(p[:, 1], -.03)
        self.ends.append({"to": to, "outline": np.round(np.asarray(at) + across * p[:, :1] + np.array([0, 1., 0]) * p[:, 1:], 4).tolist()})

    def blind(self, leg, tc, sec):
        u, w = leg_frame(leg, tc)
        c = leg_place(leg, tc, 0, 0)
        q, up = opening() * [1.035, 1.019], np.array([0, 1., 0])
        at = lambda p, z: c + u * p[:, :1] + up * p[:, 1:] + w * z
        run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
        P = np.stack([at(q, -DEEP + .003), at(q, -.42)])
        self.add(sec, "blind", "cast", P, np.stack(np.broadcast_arrays(np.array([[.66], [1.0]]), run[None]), -1), out=c + up * 1.2 - P)
        q = np.concatenate([q, q[:1]])
        P = np.stack([np.repeat((c + up * 1.2 - w * .42)[None], len(q), 0), at(q, -.42)])
        self.add(sec, "blind", "fire-wall", P, np.stack([(P - c) @ u + 1.4, P[..., 1] - c[1]], -1), N=w)
        P = np.stack([c + u * x - w * z - up * .006 for z in (-.03, .44) for x in (-1.36, 1.36)]).reshape(2, 2, 3)
        self.add(sec, "blind", "floor", P, np.stack([P[..., 0], P[..., 2]], -1), N=up)
        o = c + up * 1.25 - w * .42
        self.turned(sec, o, w, [(.62, -.03), (.62, .040), (.55, .062), (.47, .040), (.24, .034), (.20, .085), (.13, .105), (0, .110)], "bronze", 36 if not self.far else 16, "blind")
        if self.far:
            return
        for k in range(8):
            a = (k + .5) * TAU / 8
            self.turned(sec, o + (u * math.cos(a) + up * math.sin(a)) * .355 + w * .036, w, [(.030, -.01), (.030, .012), (.018, .022), (0, .023)], "iron", 6, "blind")

    def coil(self, t, c, out, w):
        r = WIRE[self.ring]
        up = np.array([0, 1., 0])
        hang = [(self.rng.uniform(.05, .10), self.rng.uniform(-.02, .02), -.02 + .03 * j) for j in range(2)]
        for k in range(5):
            fall, off, tilt = hang[k % 2]
            R = .25 + (r + .005) * k
            o = c + out * (r + .022 + (k % 2) * (2 * r + .024)) - up * fall + w * off
            m = np.linspace(0, TAU, 25)
            a = np.linspace(0, TAU, 7)
            rad = np.cos(m)[:, None] * w + np.sin(m)[:, None] * unit(up + out * tilt)
            P = o + rad[:, None] * R + r * (np.cos(a)[None, :, None] * rad[:, None] + np.sin(a)[None, :, None] * out)
            self.add(t, "coil", "wire", P, np.stack(np.broadcast_arrays((m * R)[:, None], a[None] * r), -1), out=P - (o + rad[:, None] * R))
        self.bar(t, c - out * .02 + up * .25, c + out * .17 + up * .27, .016, "iron", 8, [(0, .016), (.9, .016), (.92, .030), (1.0, .030), (1.001, 0)])
        self.turned(t, c + up * .25, out, [(.075, -.01), (.070, .012), (.03, .018), (.016, .020)], "iron", 14, "coil")

    def niche(self, t, u, w, up, y, R1, dw, dh):
        at = lambda a, r, h: u * r + w * a + up * (y + h)
        e = .045
        lo, hi = -.02, dh + e
        r0 = WALL - .10
        for z in (-1, 1):
            P = np.stack([np.stack([at(z * (dw + e), r, h) for r in (r0, R1)]) for h in (lo, hi)])
            self.add(t, "hood-out", "plate", P, np.stack([P @ u, P[..., 1]], -1), out=w * z)
        P = np.stack([np.stack([at(a, r, hi) for r in (r0, R1)]) for a in (-dw - e, dw + e)])
        self.add(t, "hood-out", "plate", P, np.stack([P @ w, P @ u], -1), out=up)
        q = [(-dw, 0, -dw - e, lo), (-dw, dh, -dw - e, hi), (dw, dh, dw + e, hi), (dw, 0, dw + e, lo)]
        run = np.r_[0, np.cumsum([dh, 2 * dw, dh])]
        inner = np.stack([at(a, math.sqrt(R1 ** 2 - a * a), h) for a, h, _, _ in q])
        outer = np.stack([at(a, R1, h) for _, _, a, h in q])
        self.add(t, "hood-lip", "brass", np.stack([inner, outer]), np.stack(np.broadcast_arrays(run[None], np.array([[0], [.06]])), -1), out=u)
        if self.far:
            return
        r = R1 - .10
        rail = WIRE[self.ring]
        self.bar(t, at(-dw - .02, r, 1.02), at(dw + .02, r, 1.02), rail, "wire", 10)
        self.bar(t, at(-dw - .02, r, .14), at(dw + .02, r, .14), .012, "brass", 6)
        for a in np.linspace(-dw, dw, 14)[1:-1]:
            self.bar(t, at(a, r, .01), at(a, r, 1.02), .008, "iron", 6)
        for z in (-1, 1):
            self.turned(t, at(z * dw, r, 1.02), w * -z, [(rail + .030, -.02), (rail + .030, .012), (rail + .002, .020)], "brass", 12)
        o = at(0, (R1 + WALL) / 2 - .35, dh)
        self.turned(t, o, -up, [(.060, -.02), (.060, .014), (.030, .030), (.028, .070), (.085, .120), (.080, .120), (.026, .076)], "brass", 14, "lantern")
        self.turned(t, o, -up, [(.074, .112), (0, .112)], "glow", 14, "light")
        self.lights.append(dict(name="work", kind="AREA", at=(o - up * .13).tolist(), to=(o - up * 2).tolist(), power=9, colour=[1, .74, .45], size=.14, spread=120))
        self.lamps.append(dict(at=np.round(o - up * .12, 3).tolist(), size=.07, power=.6))

    def build(self):
        g = self.g
        self.landing(self.ring, g.a0, 0.0)
        if self.ring == "sky":
            self.landing("lamp", g.a0 + 180, 1.0, True)
        self.vault()
        if self.ring == "voice" and not self.far:
            self.strings()
        self.treads()
        self.skirt()
        self.fittings()
        if self.ring != "sky":
            q = section(self.ring, 1.0)
            t = 1 - g.land1
            q = q - .02 * turned_in(q, self.ring in HARD)
            self.end(f"{g.next}-{'north' if self.side == 'west' else 'south'}", g.place(t, 0, float(g.y(t))), self.frame(t)[0], q)
        return self


def leg_place(leg, t, x, h):
    if isinstance(leg, dict):
        t, x, h = np.broadcast_arrays(np.asarray(t, float), np.asarray(x, float), np.asarray(h, float))
        a, r = leg["a"] + math.pi * t, leg["r"] + x
        return np.stack([r * np.sin(a), leg["y"] + h, -r * np.cos(a)], -1)


def leg_frame(leg, t):
    a = leg["a"] + math.pi * t
    return np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])


DENSE = [("0|floor", 1.3), ("tread", 1.3), ("nose", 1.3), ("riser", 1.2), ("vault", 1.0), ("light", .3), ("die", .5), ("bar", .5), ("pane", .2), ("wire", 1.0), ("boss", .5), ("keel", .8), ("dome", .5), ("bell-lip", .5), ("shoe", .5), ("bridge", .6), ("string", .4), ("pin", .4)]


def export(ring, side, size=2048):
    t0 = time.time()
    near, far = Flight(ring, side).build(), Flight(ring, side, True).build()
    me = near.g.id
    out = TRIAL / "rooms" / me
    out.mkdir(parents=True, exist_ok=True)
    rows = {}
    for what, f in (("room", near), ("far", far)):
        rows[what] = [(n, s, m["chart"], x, m) for (n, s), q in f.parts.p.items() for x, m in zip(q, f.parts.m[(n, s)])]
    charts = {}
    for what in rows:
        for n, s, c, x, m in rows[what]:
            if what == "far":
                c = "far-" + c if not c.startswith("vault") else c
            L = m["L"] if m["L"] is not None else x[2]
            d = next((v for k, v in DENSE if n.split("|")[1] == k or n == k), .8) * (.25 if what == "far" and not c.startswith("vault") else 1)
            lo, hi = L.min(0).astype(float), L.max(0).astype(float)
            if c in charts:
                lo, hi, d = np.minimum(lo, charts[c][0]), np.maximum(hi, charts[c][1]), max(d, charts[c][2])
            charts[c] = (lo, hi, d)
    at, k = web.pack({c: (lo, hi, d * 60) for c, (lo, hi, d) in charts.items()}, size)
    say = {"id": me, "charts": len(charts), "cm a point in the vault": round(100 / (60 * k), 2)}
    meshes = {}
    for what in rows:
        by = {}
        tally = {}
        for n, s, c, x, m in rows[what]:
            if what == "far" and not c.startswith("vault"):
                c = "far-" + c
            L = (m["L"] if m["L"] is not None else x[2]).astype(float)
            L = web.light(L, charts[c], at[c], size)
            key = f"{s}|{n.split('|')[0]}" if what == "room" else s
            by.setdefault(key, []).append((x[0], x[1], x[2], L, x[3]))
            w = n.split("|")[1]
            tally[w] = tally.get(w, 0) + len(x[3])
        mesh, split = web.seam({q: (q, *web.weld(v)) for q, v in sorted(by.items())})
        done = {}
        for q, v in mesh.items():
            s, _, z = q.partition("|")
            done[s + (f".{z}" if z else "")] = (s, *v[1:])
        web.glb(out / f"{what}.glb", done)
        meshes[what] = done
        say[what] = {"triangles": int(sum(len(v[5]) for v in done.values())), "meshes": len(done), "cut at joints": split, "MB": round((out / f"{what}.glb").stat().st_size / 1e6, 2), "tally": dict(sorted(tally.items(), key=lambda q: -q[1]))}
    skins = sorted({v[0] for v in meshes["room"].values()} | {v[0] for v in meshes["far"].values()})
    g = near.g
    mid = .5
    e = g.place(mid, 0, float(g.y(mid)) + (1.35 if ring in ("fire", "body", "voice", "mouth") else 1.62))
    room = {
        "id": me, "covers": [me, f"{ring}-{'south' if side == 'west' else 'north'}"] + ([f"lamp-{'north' if side == 'west' else 'south'}"] if ring == "sky" else []),
        "skins": {s: {} for s in skins},
        "captures": [{"file": "cap-1.npy", "at": np.round(e, 3).tolist(), "turns": [0, 0]}],
        "hull": {"axis": [0, 0], "profile": [[round(max(g.r0, g.r1) + HALF, 2), g.y0], [round(max(g.r0, g.r1) + HALF, 2), g.y1 + 3]]},
        "openings": {"why": "Each file ends at its doorways: the ring, the flights before and after, the crossing or the span, and at Field and Voice the railed niche over the hollow.", "doors": near.ends},
        "lamps": near.lamps, "beams": beams(near.lights), "moves": {}, "known": KNOWN,
    }
    if ring in NICHE:
        room |= {"sees": ["causeway"] + (["gold", "copper"] if side == "west" else ["thread", "iron"])}
    (out / "room.json").write_text(json.dumps(room, indent=1), encoding="utf-8")
    (out / "steps.json").write_text(json.dumps({"leg": [ring, side], "bearing": [round(g.a0 + 180 * float(t), 4) for t in g.t_riser], "floor": [round(float(v), 4) for v in g.floor]}), encoding="utf-8")
    d = HERE / "shapes" / me
    d.mkdir(parents=True, exist_ok=True)
    info = {"centre": [0, 0], "lamps": [], "lights": near.lights, "works": [], "tops": {}, "big": [], "ghosts": ["stair-glow", "stair-pane"], "floor": g.y0}
    (d / "info.json").write_text(json.dumps(info), encoding="utf-8")
    say |= {"lamps": len(near.lamps), "beams": len(room["beams"]), "windows": len(near.win), "skins": len(skins), "seconds": round(time.time() - t0, 1)}
    say["over"] = [f"{what} {say[what]['triangles']:,}" for what, most in (("room", 45000), ("far", 24000)) if say[what]["triangles"] > most]
    (d / "say.json").write_text(json.dumps(say, indent=1), encoding="utf-8")
    print(json.dumps(say), flush=True)


KNOWN = [
    "light.npy and cap-1.npy are missing until the bake.",
    "The capture turns with the place, so the hull is only a name.",
    "The doorways into other files are named under openings.",
]


def beams(lights):
    out = []
    r = lambda v: [round(float(x), 3) for x in v]
    for q in lights:
        b = {"at": r(q["at"]), "to": r(q["to"]), "power": [round(q["power"] * c, 3) for c in q["colour"]]}
        if q["kind"] == "SPOT":
            b |= {"cone": q["wide"], "blend": q["blend"]}
        else:
            s = q["size"]
            b |= {"size": r(s if hasattr(s, "__len__") else [s, s]), "spread": q["spread"]}
        out.append(b)
    return out


if __name__ == "__main__":
    for a in sys.argv[1:]:
        ring, _, side = a.partition("-")
        for s in ([side] if side else ["west", "east"]):
            export(ring, s)
