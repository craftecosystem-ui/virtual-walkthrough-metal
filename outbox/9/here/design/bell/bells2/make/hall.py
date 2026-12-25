import json
import math

import numpy as np

import web
from form import BELLS, PLAN, WORKS, Wall
from parts import (TAU, arm, around, ball, bead, below, box, bracket, cup, curve, faces, high, loft, rail, rings, soft, stand, top, torus, tube, turned, unit, way, works)
from solid import Outline, Parts


class Hall:
    def __init__(self, me, cap=6.5, cusps=(), cuts=(), n=180, **k):
        self.me = me
        self.F = Wall(me, cap=cap, cusps=cusps, **k)
        self.O = Outline(self.F, cuts, n)
        self.q = Parts()
        self.C = (float(self.F.c[0]), 0.0, float(self.F.c[1]))
        self.lights, self.flames, self.lamps, self.ghosts, self.sight = [], [], [], [], []
        self.az = math.radians(self.F.az)
        self.crown = None

    def at(self, a, r, y=0.0):
        t = a + self.az
        return np.array([self.C[0] + r * math.sin(t), y, self.C[2] - r * math.cos(t)])

    def light(self, name, kind, at, power, colour=(1, .86, .70), **k):
        f = lambda v: [float(x) for x in v]
        self.lights.append(dict(name=name, kind=kind, at=f(at), power=float(power), colour=f(colour), **{x: (f(v) if hasattr(v, "__len__") and not isinstance(v, str) else v) for x, v in k.items()}))

    def wall(self, name, skin, a0, a1, y0, y1, na=24, ny=40, u0=0.0, chart=None, only=None):
        F = self.F
        s = np.linspace(F.s(y0), F.s(y1), ny + 1)
        y = F.y_of_s(s)
        y[0], y[-1] = y0, y1
        a = np.linspace(a0, a1, na + 1)
        A, Y, P = F.grid(a, y)
        N = self.skew(A, Y, a0, a1)
        T = np.stack([(F.along(A) - F.along(np.array(a0))) * F.ref + u0, F.q(Y) * F.ref], -1)
        self.q.add(name, skin, P, N, T, faces(*P.shape[:2]), chart=chart, only=only)

    def skew(self, A, Y, a0, a1, e=1e-3):
        F = self.F
        lo, hi = np.maximum(A - e, a0), np.minimum(A + e, a1)
        y0, y1 = np.maximum(Y - .01, F.lip), np.minimum(Y + .01, F.lip + F.high)
        du, dv = F.point(hi, F.r(Y), Y) - F.point(lo, F.r(Y), Y), F.point(A, F.r(y1), y1) - F.point(A, F.r(y0), y0)
        N = unit(np.cross(du, dv))
        c = np.array(self.C) - F.point(A, F.r(Y), Y)
        c[..., 1] = 0
        return N * np.where(np.einsum("...i,...i->...", N, c) < 0, -1.0, 1.0)[..., None]

    def cap(self, name, skin, a0, a1, y0, na=48, ny=36, only=None, chart=None, at=(0, 0)):
        F = self.F
        s = np.linspace(F.s(y0), float(F.S[-1]), ny + 1)
        y = F.y_of_s(s)
        y[0] = y0
        a = np.linspace(a0, a1, na + 1)
        A, Y, P = F.grid(a, y)
        N = self.skew(A, Y, a0, a1)
        N[-1] = [0, -1, 0]
        q = F.top - F.s(Y)
        f = F.factor(A)
        self.q.add(name, skin, P, N, np.stack([at[0] - q * f * np.sin(A), at[1] + q * f * np.cos(A)], -1), faces(*P.shape[:2]), only=only, chart=chart)

    def floor(self, skin, rings=10, cut=0.0, chart="floor", y=0.0):
        F = self.F
        for a in self.O.sides:
            r = np.linspace(cut, F.floor_r, rings)
            P = np.stack([self.O.rim(k, a, y) for k in r])
            N = np.zeros_like(P)
            N[..., 1] = 1
            self.q.add("floor", skin, P, N, np.stack([P[..., 0] - self.C[0], self.C[2] - P[..., 2]], -1), faces(*P.shape[:2]), chart=chart)

    def shut(self):
        F, q = self.F, self.q
        end = float(F.Rr[-1])
        y = float(np.interp(-(end + .06), -F.Rr, F.Y))
        skin = next((k for n, k in q.p if n == "cap"), None) or next((k for n, k in q.p if n.startswith("wall")), None) or next(k for _, k in q.p)
        top(q, "lid", skin, end + .16, y, self.C, n=48, up=-1)
        for k in range(4):
            a = TAU / 192 * (np.arange(49) + 48 * k + 9)
            A, Y, P = F.grid(a, np.linspace(F.y1 - .12, F.y1 + .12, 5), np.full((5, 49), -.03))
            T = np.stack([(F.along(A) - F.along(np.array(a[0]))) * F.ref, F.q(Y) * F.ref], -1)
            q.add("lid", skin, P, self.skew(A, Y, a[0], a[-1]), T, faces(5, 49))
        if self.crown:
            self.crown()
            return
        h = F.lip + F.high
        w = max(.30, end + .22)
        low = float(np.interp(-w, -F.Rr, F.Y))
        turned(q, "boss", "ring" if any(k == "ring" for _, k in q.p) else skin, curve([(0, low - .30), (w * .45, low - .27), (w * .85, low - .16), (w * 1.02, low - .04), (w * .96, h + .02)], 5), self.C, 64)

    def lip(self, skin, trim, bead_=None):
        F = self.F
        r0, y0, R = float(F.rin[0]), F.lip, F.R
        self.O.sweep(self.q, "lip", skin, soft([(r0 + .030, y0 + .060), (r0 + .012, y0 + .006), (r0 - .006, y0 - .014), (r0 + .008, y0 - .036), (r0 + .075, y0 - .055), (R - .06, y0 - .055), (R + .012, y0 - .02), (R + .02, y0 + .06), (R - .01, y0 + .12)], .018))
        y = np.linspace(y0 + .12, y0 + F.high, 60)
        n = Parts()
        self.O.sweep(n, "outer", skin, np.stack([F.r_out(y), y], 1))
        for k in n.p:
            n.m[k] = [{**m, "only": "far"} for m in n.m[k]]
        self.q.merge(n)

    def channel(self, r, skin, name="channel", w=.11, y=.006, n=None):
        P = self.O.line(r)
        k = 0
        for a in self.O.sides:
            p = np.stack([self.O.rim(r + d, a, y) for d in (w / 2, -w / 2)])
            c = self.O.rim(r, a, y)
            l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))] + k
            k = l[-1]
            N = np.zeros_like(p)
            N[..., 1] = 1
            self.q.add(name, skin, p, N, np.stack([np.repeat(l[None], 2, 0), np.repeat(np.array([[0.0], [w]]), len(a), 1)], -1), faces(2, len(a)))
            for s, o in ((1, 0), (-1, 0)):
                self.q.add(name + "rim", "ring", *self.kerb(a, r + s * (w / 2 + .008), -.004, h=.016))

    def kerb(self, a, r, y, w=.010, h=.006):
        g = np.radians([180, 135, 90, 45, 0])
        c = self.O.rim(r, a, y)
        t = unit(np.gradient(c, axis=0))
        o = np.stack([-t[:, 2], 0 * a, t[:, 0]], -1)
        P = np.stack([c + o * w * math.cos(k) + np.array([0, h * math.sin(k), 0]) for k in g])
        N = np.stack([unit(o * math.cos(k) * h + np.array([0, w * math.sin(k), 0])) for k in g])
        l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
        return P, N, np.stack([np.repeat(l[None], 5, 0), np.repeat(np.linspace(0, w * 2.4, 5)[:, None], len(a), 1)], -1), faces(5, len(a))

    def strip(self, name, skin, C, w, y=0.0, lift=.0055, sink=.008, chart=None, tone=None):
        C = np.asarray(C, float)
        t = np.gradient(C, axis=0)
        t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
        n = np.stack([-t[:, 1], t[:, 0]], 1)
        w = np.broadcast_to(np.asarray(w, float), (len(C),))[:, None]
        e = [(-.5, -sink), (-.42, lift), (.42, lift), (.5, -sink)]
        P = np.stack([np.stack([C[:, 0] + n[:, 0] * w[:, 0] * k, np.full(len(C), y + h), C[:, 1] + n[:, 1] * w[:, 0] * k], -1) for k, h in e])
        N = np.stack([unit(np.stack([n[:, 0] * k * .6, np.ones(len(C)), n[:, 1] * k * .6], -1)) for k, _ in e])
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        v = np.concatenate([np.zeros((1, len(C))), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)])
        self.q.add(name, skin, P, N, np.stack([np.repeat(s[None], 4, 0), v if tone is None else v + np.asarray(tone, float)[None]], -1), faces(4, len(C)))

    def toward(self, name, bearings, y, aim, power, wide, skin="ring", colour=(1, .90, .78), reach=.34, k=1.0, blend=.6):
        F = self.F
        for b in bearings:
            a = math.radians(b) - self.az
            r = float(F.factor(a)) * float(F.r(y))
            p = bracket(self.q, self.at(a, r + .01, y), self.at(a, r - reach, y - .02), aim, skin, "lampglow", k)
            d = float(np.linalg.norm(np.array(aim) - p))
            self.light(name, "SPOT", p, power * d * d, colour, size=.045 * k, to=aim, wide=wide, blend=blend)

    def hold(self, spot, lines, skin="cast", r=.0045, plate=None):
        a = math.radians(spot["turn"])
        R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
        o = np.array([spot["x"], spot["y"], spot["z"]])
        for line in lines:
            c = way(np.array(line, float) if len(line) > 2 else np.linspace(line[0], line[1], 3), 5) @ R.T + o
            d = unit(c[-1] - c[0])
            side = np.array([1.0, 0, 0]) @ R.T
            tube(self.q, "holders", skin, c, r, 8, up=side if abs(d @ side) < .9 else np.array([0, 1.0, 0]))
            ball(self.q, "holders", skin, c[-1], r * 1.05, 8, 6)
        if plate:
            w, l, t, lift = plate
            shape = lambda g: 1 / np.sqrt((np.sin(g) / 1.0) ** 2 + (np.cos(g) / (l / w)) ** 2)
            at = tuple(o - [0, lift, 0])
            loft(self.q, "holders", skin, soft([(w, 0), (w, t - .004), (w - .006, t)], .002), at, shape, math.pi - a, 48)
            top(self.q, "holders", skin, w - .006, t, at, shape, math.pi - a, 48)

    def finish(self, spots, extra=None, near=(), far=(), dense=(), skip=(), export=False, turn=26, only=()):
        out = BELLS / "shapes" / self.me
        self.shut()
        self.q.save(out)
        F = self.F
        info = dict(centre=F.c.tolist(), lamps=[[float(v) for v in p] for p in self.flames], works=spots, lights=self.lights, floor=F.floor_r, lip=F.lip, high=F.high, entrances=F.entrances(), ghosts=self.ghosts, big=self.lamps, **(extra or {}))
        (out / "info.json").write_text(json.dumps(info), encoding="utf-8")
        print(len(self.flames), "flames,", len(self.lights), "lights, works", [(w["spot"], w["id"], w["y"]) for w in spots])
        if export:
            web.export(self.me, self.q, list(near), list(far), list(dense), skip_far=tuple(skip), turn=turn)
