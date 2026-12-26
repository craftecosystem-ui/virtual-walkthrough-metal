"""The great split bar in the middle: it rises behind the Muse, is split and split again, and spreads over her as a tree of wrought iron.

Three of its branches come down like the hanging roots of a banyan and stand on the floor at the three groups: these are its lower branches.
Room frame: X metres towards local 90, Z towards local 0, y up. Every branch, tendril and leaf looks for a place where it hides none of the open rivet holes from the marked spot.
"""
import json
import math
from pathlib import Path

import numpy as np

import layout as Y
from bars import UP, band, bar, coil, even, head, petal, twisted, wire
from parts import box, unit, way
from split import Arm, Body, collar

# the bar stands a little to one side: so its arms cross the lowest row of holes in the two widest gaps
FOOT, SPLIT, THICK = (.40, 1.90), 2.14, .74
HEADROOM = 2.10
CROTCH, WARM = 2.12, 1.66  # the bottom of the cut, and the collar under which the heat ends
NEAR = math.radians(.12)  # a quarter of a degree is kept free round every hole; half of that may go


def holes(H):
    F, W = H.F, Y.walls(H.F)
    out = []
    for r in Y.rows(F):
        if r["hole"]:
            a0, x0, wq = W[r["k"]]
            y = float(F.y_of_s(r["s"]))
            out.append(F.point(float(F.angle(x0 + r["f"] * wq)), F.r(y), y))
    return H.at(math.radians(Y.SPOT[0]), Y.SPOT[1], 1.62), np.array(out)


_h = THICK / 2
# the four parts of the bar, as seen by the smith who stands before it: breadth and depth of each
CELL = {(i, j): (*((0, _h) if i > 0 else (-_h, 0)), *((0, _h) if j < 0 else (-_h, 0))) for i in (-1, 1) for j in (-1, 1)}


class Tree:
    def __init__(self, H, lands, search=0, seed=97):
        self.H, self.q, self.lands = H, H.q, lands
        self.X, self.Z = np.array([math.cos(H.az), 0, math.sin(H.az)]), np.array([math.sin(H.az), 0, -math.cos(H.az)])
        self.c = np.array([H.C[0], 0, H.C[2]])
        self.eye, L = holes(H)
        self.D = unit(L - self.eye)
        self.r = Y.rng(seed)
        self.search = search
        f = Path(__file__).with_name("ways.json")
        self.found = json.loads(f.read_text()) if f.exists() and not search else {}
        self.seed, self.leaves, self.missed = 400, 0, []

    def at(self, x, y, z):
        return self.c + x * self.X + z * self.Z + y * UP

    def hidden(self, P, r):
        """How many holes a string of balls with the radius r hides from the marked spot."""
        d = P - self.eye
        l = np.linalg.norm(d, axis=1)
        need = np.arcsin(np.clip((r + .015) / np.maximum(l, .1), 0, 1)) + math.radians(.25)
        return int(((d @ self.D.T) / l[:, None] > np.cos(need)[:, None]).any(0).sum())

    def bad(self, P, r):
        """Holes hidden, the lamp or its clapper touched, or too low to walk under."""
        d = P - self.c
        flat = np.hypot(d[:, 0], d[:, 2])
        near = (d[:, 1] > 4.95) & (d[:, 1] < 9.6) & (flat < 1.22)
        return self.hidden(P, r) + 5 * int(near.any()) + 5 * int((d[:, 1] < HEADROOM).any())

    def press(self, P, r, low):
        """The same as one smooth number, 0 where all is free: how deep holes lie behind the branch, in radians."""
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        r = .53 * np.interp(s, [0, .10, .42, s[-1]], [r[0], r[0], r[0] * .68, r[1]])
        d = P - self.eye
        l = np.linalg.norm(d, axis=1)
        need = np.arcsin(np.clip((r + .02) / np.maximum(l, .1), 0, 1)) + math.radians(.25)
        out = float(np.maximum(need[:, None] - np.arccos(np.clip((d @ self.D.T) / l[:, None], -1, 1)), 0).max(0).sum())
        d = P - self.c
        near = (d[:, 1] > 4.95) & (d[:, 1] < 9.6)
        out += float(np.where(near, np.maximum(1.22 - np.hypot(d[:, 0], d[:, 2]), 0), 0).max())
        return out if low else out + float(np.maximum(HEADROOM - d[:, 1], 0).max())

    def free(self, name, W, loose, make, turns, r, low):
        """From the drawn way in small steps to one that hides nothing; what is found is kept in ways.json, so that every machine builds the same tree."""
        n, all_ = len(W), None

        def bend(P):
            g = unit(np.gradient(P[:(n - 1) * 10], axis=0))
            return float((g[:-6] * g[6:]).sum(1).min())

        soft = min(.55, bend(make(W, turns)) - .05)
        for again in range(self.search or 1):
            Q, P = W, make(W, turns)
            best = self.press(P, r, low)
            long = np.linalg.norm(np.diff(P, axis=0), axis=1).sum()
            for i in range(2500):
                if best <= NEAR:
                    break
                Q_ = Q + loose * self.r.normal(0, self.r.choice([.02, .06, .14, .30]), W.shape) * (self.r.random((n, 1)) < .6)
                t_ = turns + self.r.normal(0, .5, 3) * (self.r.random() < .4)
                P_ = make(Q_, t_)
                b = self.press(P_, r, low) + .05 * max(0, float(np.abs(Q_ - W).max()) - .60) + .2 * max(0, np.linalg.norm(np.diff(P_, axis=0), axis=1).sum() / long - 1.10)
                b += .5 * max(0, soft - bend(P_))
                if b < best:
                    Q, P, turns, best = Q_, P_, t_, b
            if all_ is None or best < all_[0]:
                all_ = (best, Q, P, turns)
            if best <= NEAR:
                break
        if self.search:
            print(name, round(math.degrees(all_[0]), 2), 'after', again, i, flush=True)
        best, Q, P, turns = all_
        if best > NEAR:
            self.missed.append((name, round(math.degrees(best), 2)))
        self.found[name] = [np.round(Q, 4).tolist(), np.round(turns, 4).tolist()]
        return Q, make(np.round(Q, 4), np.round(turns, 4)), turns

    def find(self, make, r, tries, name=""):
        best = None
        for i in range(tries):
            P = make(0 if i == 0 else .04 + .42 * (i / tries))
            b = self.bad(P, r)
            if best is None or b < best[0]:
                best = (b, P)
            if b == 0:
                break
        if best[0]:
            self.missed.append((name, best[0]))
        return best[1]

    def limb(self, way_, a, b, name, hot=(True, True), curl=0, twist=None, low=False, step=.17, fixed=1, dry=False, cell=None):
        """A square branch through the places way_, a thick where it begins and b where it ends."""
        W = np.array([self.at(*p) for p in way_])
        n = len(W)
        loose = np.array([0 if i < fixed or (low and i >= n - 3) else 1 for i in range(n)])[:, None]

        turns = self.r.normal(0, 1, 3)

        def make(Q, turns):
            P = way(Q, 10)
            if curl:
                t = unit(P[-1] - P[-4])
                side = unit(np.cross(t, turns) + 1e-6)
                c = coil((0, 0), 0, 1, curl, curl * .16, 520)
                P = np.concatenate([P, P[-1] + c[1:, :1] * t + c[1:, 1:] * side])
            return P

        if name in self.found and not dry and (low or not self.search):
            Q, turns = (np.array(v) for v in self.found[name])
            P = make(Q, turns)
        else:
            Q, P, turns = self.free(name, W, loose, make, turns, (a, b), low)
        if dry:
            return self.press(P, (a, b), low)
        L, s = even(P, step, 29)
        z = s[-1]
        self.seed += 1
        # a later branch is welded on: it begins thin within the arm that bears it
        w = np.interp(s, [0, .10, .42, z], [a, a, a * .68, b]) * (1 if cell else np.interp(s, [0, .16], [.45, 1]))
        T = unit(np.gradient(L, axis=0))
        ref = unit(np.cross(T[len(T) // 2], UP) + 1e-3)
        front = np.zeros_like(L)
        f = -self.Z if cell else unit(ref - T[0] * (ref @ T[0]))
        for i in range(len(L)):
            f = unit(f - T[i] * (f @ T[i]))
            front[i] = f
        if cell:
            self.arms.append(Arm(L, s, front, w, w, cell))
            return L, s, front, w
        h = None
        if hot[0] or hot[1]:
            up, down = .012 + s, .012 + (z - s)
            h = up if not hot[1] else down if not hot[0] else np.minimum(up, down)
            if hot[0] and hot[1]:
                h = np.minimum(h, .985)
        bar(self.q, "tree", L, front, w, w, self.seed, twisted(s, *twist) if twist else None, hot=h, edge=float(np.clip(a * .07, .006, .013)), rough=.035)
        return L, s, front, w

    def tie(self, L, s, front, w, at, high=.06):
        i = int(np.clip(np.argmin(np.abs(s - at)), 1, len(s) - 2))
        band(self.q, L[i], unit(L[i + 1] - L[i - 1]), front[i], w[i] * 1.28, w[i] * 1.28, high, self.seed, rivet=.10 * w[i] + .006)

    def spot(self, limb, v):
        return np.array([np.interp(v, limb[1], limb[0][:, i]) for i in range(3)])

    def dress(self, limb, a, b, gap, size, tendrils=()):
        """Leaves along a branch, to one side and the other, and tendrils that end in a scroll."""
        L, s, front, w = limb
        pick = lambda v: np.array([np.interp(v, s, L[:, i]) for i in range(3)])
        k = 0
        for v in np.arange(a, b, gap):
            p, t = pick(v), unit(pick(v + .05) - pick(v - .05))
            wide = float(np.interp(v, s, w))
            side = unit(np.cross(t, UP) + 1e-3)
            for i in range(60):
                r = self.r
                e = (1 if k % 2 else -1) * (1 if i < 40 else -1)
                x = unit(t * r.uniform(.2, .9) + side * e * r.uniform(.6, 1.1) + UP * r.uniform(-.35, .55))
                long = size * r.uniform(.80, 1.20) * (1 if i < 40 else .75)
                P = p + x * (wide * .45 + np.linspace(0, long, 7))[:, None]
                if not self.bad(P, long * .33):
                    look = unit(self.eye + UP * .2 - p) * .8 - UP * .4
                    n = unit(look - x * (look @ x) + r.normal(0, .28, 3))
                    petal(self.q, "leaves", p + x * wide * .45, x, n, long, int(r.integers(0, 3)), self.leaves)
                    self.leaves += 1
                    break
            k += 1
        for v in tendrils:
            p, t = pick(v), unit(pick(v + .05) - pick(v - .05))

            def make(j):
                x = unit(t + self.r.normal(0, .55, 3) + UP * .2)
                y = unit(np.cross(np.cross(x, self.r.normal(0, 1, 3)), x))
                l = self.r.uniform(.40, .75)
                u = np.linspace(0, 1, 9)
                G = np.stack([l * u, .16 * l * np.sin(math.pi * u)], 1)
                c = coil(G[-1], -28, 1, self.r.uniform(.10, .15), .022, 500)[1::3]
                G = np.concatenate([G, c])
                return p + G[:, :1] * x + G[:, 1:] * y

            P = self.find(make, .035, 120, name="tendril")
            if not self.bad(P, .035):
                n = len(P)
                g = unit(np.gradient(P, axis=0))
                wire(self.q, "tendrils", P, unit(np.cross(g[0], g[4]) + 1e-4), .042, .018)

    def trunk(self):
        """The bar and its four arms are one body: slit crosswise and opened."""
        q = self.q
        x, z = FOOT
        c, h = self.at(x, 0, z), THICK / 2
        turn = lambda y: twisted(y, (.62, 1.56, 1)) - math.pi / 2
        y = np.r_[0, .05, .12, .22, .36, .50, np.linspace(.62, 1.56, 12), WARM, CROTCH - np.array([.34, .27, .20, .14, .09, .05, .02])]
        self.H.bodies["slit"] = self.body = Body(c, -self.Z, h, CROTCH, y, WARM, self.arms, turn=turn, seed=390, m=8, cap=.040)
        self.body.add(q, "split", "slit")
        for v, k in ((.36, 1.02), (WARM, 1.0)):
            collar(q, "split", c + UP * v, -self.Z, h * k + .004, .070, .030, .11, int(v * 10))
        box(q, "tree", "forged", (c - self.X * .66)[[0, 2]], (c + self.X * .66)[[0, 2]], 1.32, .034, 0, .010)
        for i in (-1, 1):
            for j in (-1, 1):
                head(q, c + self.X * i * .57 + self.Z * j * .57 + UP * .034, UP, .046, 5 * i + j)

    def firsts(self):
        x, z = FOOT
        h = THICK / 2
        o, first, self.arms = h / 2, {}, []
        for name, i, j, way_ in (
                ("west", -1, -1, [(0, 2.66, 1.58), (-.62, 3.26, 1.20), (-1.95, 4.15, .30)]),
                ("east", 1, -1, [(.82, 2.66, 1.60), (1.45, 3.26, .95), (2.25, 4.20, .10)]),
                ("back west", -1, 1, [(-.01, 2.80, 2.14), (-.62, 3.55, 2.75), (-1.45, 4.40, 3.45)]),
                ("back east", 1, 1, [(.92, 2.80, 2.16), (1.35, 3.55, 2.85), (1.85, 4.50, 3.30)])):
            first[name] = self.limb([(x + i * o, SPLIT - .02, z + j * o), (x + i * (o + .02), SPLIT + .10, z + j * (o + .02)), *way_], h, .205, name, fixed=2, cell=CELL[(i, j)])
        return first

    def build(self):
        x, z = FOOT
        first = self.firsts()
        self.trunk()
        end = lambda n, back=0: self.local(first[n][0][-1 - back])
        for name, start, i, curl, way_ in (
                ("over west", "west", -1, .26, [(-1.95, 4.75, -.65), (-1.65, 5.15, -1.75)]),
                ("west out", "west", 1, .30, [(-2.95, 4.60, .10), (-3.95, 4.95, -.70)]),
                ("over east", "east", -1, .28, [(2.15, 4.95, -.85), (1.75, 5.30, -1.95)]),
                ("east out", "east", 1, .30, [(3.05, 4.70, .05), (4.05, 5.05, -.80)]),
                ("back west up", "back west", -1, .30, [(-1.55, 5.25, 3.60), (-1.10, 6.00, 3.40)]),
                ("back west out", "back west", 1, .28, [(-2.45, 4.85, 3.85), (-3.30, 5.30, 3.60)]),
                ("back east up", "back east", -1, .30, [(1.70, 5.35, 3.35), (1.35, 6.10, 3.10)]),
                ("back east out", "back east", 1, .28, [(2.60, 4.95, 3.70), (3.45, 5.40, 3.35)])):
            p, b = np.array(end(start)), np.array(end(start, 2))
            d = (p - b) / np.linalg.norm(p - b)
            s = np.cross(d, (0, 1, 0)) * .047 * i
            l = self.limb([tuple(p + s - d * .02), tuple(p + s * 1.2 + d * .12), *way_], .128, .050, name, curl=curl, hot=(True, False), fixed=2, twist=[(.55, 1.15, 3)] if i > 0 else None)
            self.dress(l, .55, l[1][-1] - 2.2 * curl, .22, .47, (.8, 1.5))
        for n, l in first.items():
            at = [v * l[1][-1] for v in (.52, .46, .58, .40, .64, .34)]
            hides = lambda v: self.hidden(self.spot(l, v)[None], float(np.interp(v, l[1], l[3])) * .95)
            v = min(at, key=hides)
            if not hides(v):
                self.tie(*l, v)
            self.dress(l, l[1][-1] * .62, l[1][-1] - .3, .22, .48, (l[1][-1] * .55,))
        for name, start, land, mid in (("root west", "west", self.lands[270], (-.25, 3.95)), ("root east", "east", self.lands[90], (.25, 3.95)), ("root back", "back west", self.lands[0], (0, 4.10))):
            L = first[start][0]

            def root(v, **k):
                i = int(len(L) * v)
                p = np.array(self.local(L[i]))
                d = np.array(self.local(L[i + 1])) - p
                d /= np.linalg.norm(d)
                u, v = np.array(land), p[[0, 2]]
                g = u - v
                h = max(3.80, p[1] - .10)
                way_ = [tuple(p), tuple(p + d * .22 + np.array([g[0], .5, g[1]]) * .03), (v[0] + g[0] * .34, h + .12, v[1] + g[1] * .34), (v[0] + g[0] * .68, h, v[1] + g[1] * .68), (u[0] - g[0] * .07, 2.95, u[1] - g[1] * .07), (u[0], 1.60, u[1]), (u[0], .75, u[1]), (u[0], 0, u[1])]
                return self.limb(way_, .175, .150, name, hot=(True, False), low=True, fixed=2, twist=[(1.1, 1.8, 3), (3.4, 4.1, 3)], step=.19, **k)

            if self.search:
                best = None
                for v in (.50, .60, .70, .42, .80):
                    b = root(v, dry=True)
                    if best is None or b < best[0]:
                        best = (b, v, self.found[name])
                    if b <= NEAR:
                        break
                self.found[name], self.found[name + ", start"] = best[2], best[1]
                self.missed = [m for m in self.missed if m[0] != name] + ([(name, round(math.degrees(best[0]), 2))] if best[0] > NEAR else [])
            l = root(self.found.get(name + ", start", .50))
            z_ = l[1][-1]
            self.tie(*l, 1.95)
            self.tie(*l, z_ - .20, .09)
            self.dress(l, .8, z_ - 2.55, .25, .46, (1.3, 2.4, 3.3))
        self.H.light("tree", "POINT", self.at(x, SPLIT + .34, z), 6, (1, .30, .04), size=.10)
        # two lamps high at the back draw a line of light round the trunk and the great arms
        for u, v, k in ((5.2, 1.0, 1.0), (-.6, 6.2, 1.0)):
            self.H.light("rim", "SPOT", self.at(u, 5.4, v), 900 * k, (1, .74, .46), size=.10, to=self.at(x, 2.9, z), wide=46, blend=.8)
        # soft lights on the wall behind the crown: the tree stands before it as a dark drawing
        self.H.light("tree", "SPOT", self.at(4.5, 2.3, 4.8), 210, (1, .78, .56), size=.60, to=self.at(6.6, 5.9, 7.0), wide=128, blend=1.0)
        self.H.light("tree", "SPOT", self.at(.9, 3.0, 5.5), 210, (1, .78, .56), size=.60, to=self.at(1.9, 6.3, 9.0), wide=120, blend=1.0)
        # and one, soft, from the side of the doors, that shows the blows on the trunk
        self.H.light("trunk", "SPOT", self.at(-3.6, 4.7, -1.2), 620, (1, .80, .58), size=.25, to=self.at(x, 1.9, z), wide=26, blend=1.0)
        print("tree:", self.leaves, "leaves; places that hide a hole:", self.missed or "none")
        c = lambda x, z, r: [[round(float(v), 3) for v in self.at(x + i * r, 0, z + j * r)[[0, 2]]] for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        return [{"what": "great split bar", "floor": 0, "high": 2.2, "poly": c(*FOOT, .60)}] + [{"what": "split bar", "floor": 0, "high": 2.2, "poly": c(*v, .11)} for v in self.lands.values()]

    def local(self, p):
        d = p - self.c
        return float(d @ self.X), float(p[1]), float(d @ self.Z)
