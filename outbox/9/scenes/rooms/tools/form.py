import json
import math
import os
from pathlib import Path

import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator

TOOLS = Path(__file__).resolve().parent
DESIGN = TOOLS.parents[2] / "design"
OUT = BELLS = Path(os.environ.get("METAL_OUT") or TOOLS.parent / "_work").resolve()
ROOMS = OUT / "rooms"
PLAN = json.loads((DESIGN / "plan.json").read_text(encoding="utf-8"))
EYE = 1.62
STAND = {q["id"]: q for q in PLAN["stands"]}
WORKS, LISTED = {}, {}                                   # by room and spot; and by room all of them, since several may lie in one case
_BAKED = json.loads((DESIGN / "as-baked.json").read_text(encoding="utf-8"))["sizes"]
for _q in json.loads((DESIGN / "works.json").read_text(encoding="utf-8"))["works"]:
    if _q.get("held"):                                  # neither fetched nor built, drawn or listed for a room
        continue
    _q.update(zip(("width", "height", "depth"), _BAKED.get(_q["id"], ())))
    WORKS.setdefault(_q["room"], {})[_q["spot"]] = _q
    LISTED.setdefault(_q["room"], []).append(_q)


class Form:
    def __init__(self, me, thin=.20, bow=.36, bow_at=.95, bow_wide=.95):
        self.b = b = next(q for q in PLAN["bells"] if q["id"] == me)
        self.id, self.az, self.c, self.lip, self.high = me, b["az"], np.array(b["centre"], float), b["lip"], b["high"]
        r = np.array(b["radius"], float)
        self.r_out = PchipInterpolator(r[:, 0], r[:, 1])
        self.R = float(r[0, 1])
        o = np.array(b["out"], float)
        self.fac, self.ang = o[:, 0], np.radians(o[:, 1])
        self.floor = np.array(b["floor"], float)
        self.floor_r = float(np.hypot(*(self.floor[0] - self.c)) / self.fac[0])
        self.thick = lambda y: thin + bow * np.exp(-(((np.asarray(y, float) - self.lip) - bow_at) / bow_wide) ** 2)
        y = np.concatenate([np.linspace(self.lip, self.lip + 3.2, 60, endpoint=False), np.linspace(self.lip + 3.2, self.lip + self.high * .8, 60, endpoint=False), self.lip + self.high * (1 - .2 * np.linspace(1, 0, 70) ** 1.7)])
        self.y = y
        self.rin = np.maximum(self.r_out(y) - self.thick(y), .02)
        self.doors = [q for q in PLAN["doors"] if q["b"] == me and q["level"] == "mouth"]
        self.stands = [q for q in PLAN["stands"] if q["room"] == me]
        self.cusps = []
        self.curve_ = None

    def cusp(self, *deg):
        self.cusps = sorted(math.radians(d) % (2 * math.pi) for d in deg)
        a, f = np.r_[self.ang - 2 * np.pi, self.ang, self.ang + 2 * np.pi], np.tile(self.fac, 3)
        cuts = [c + 2 * np.pi * k for k in (-1, 0, 1) for c in self.cusps]
        self.curve_ = []
        for lo, hi in zip(cuts[:-1], cuts[1:]):
            i = (a > lo - 1e-6) & (a < hi + 1e-6)
            self.curve_.append((lo, hi, CubicSpline(a[i], f[i])))
        return self

    def factor(self, a):
        a = np.asarray(a, float)
        if self.curve_:
            q = a % (2 * np.pi)
            out = np.empty(q.shape)
            for lo, hi, s in self.curve_:
                i = (q >= lo - 1e-9) & (q <= hi + 1e-9)
                if i.any():
                    out[i] = s(q[i])
            return out
        q = np.degrees(a) % 360
        return np.interp(q, np.r_[np.degrees(self.ang), 360], np.r_[self.fac, self.fac[0]])

    def bearing(self, p):
        d = np.asarray(p, float) - self.c
        return math.degrees(math.atan2(d[0], -d[1])) % 360

    def entrances(self):
        return [self.bearing(q["q"]) for q in self.doors]

    def point(self, a, r, y):
        t = np.asarray(a, float) + math.radians(self.az)
        R = self.factor(a) * r
        return np.stack(np.broadcast_arrays(self.c[0] + R * np.sin(t), np.asarray(y, float), self.c[1] - R * np.cos(t)), -1)


class Wall(Form):
    def __init__(self, me, cap=6.5, ref=None, cusps=(), **k):
        super().__init__(me, **k)
        if cusps:
            self.cusp(*cusps)
        y = np.concatenate([np.linspace(self.lip, self.lip + self.high * .9, 1400, endpoint=False), self.lip + self.high * (1 - .1 * np.linspace(1, 0, 900) ** 2)])
        r = np.maximum(self.r_out(y) - self.thick(y), .02)
        self.Y, self.Rr = y, r
        d = np.hypot(np.diff(y), np.diff(r))
        self.S = np.r_[0, np.cumsum(d)]
        self.Q = np.r_[0, np.cumsum(d / np.maximum(.5 * (r[1:] + r[:-1]), .02))]
        i = int(np.argmax((r < cap) & (y > self.lip + self.high * .4)))
        self.y1, self.r1, self.q1, self.s1 = float(y[i]), float(r[i]), float(self.Q[i]), float(self.S[i])
        self.ref = ref or math.sqrt(float(r[0]) * self.r1)
        self.top = float(self.S[-1] + r[-1])
        n = 7201
        a = np.linspace(0, 2 * np.pi, n)
        x = np.stack([self.factor(a) * np.sin(a), self.factor(a) * np.cos(a)], 1)
        self.a_, self.l_ = a, np.r_[0, np.cumsum(np.linalg.norm(np.diff(x, axis=0), axis=1))]
        self.round = float(self.l_[-1])

    def along(self, a):
        a = np.asarray(a, float)
        k = np.floor(a / (2 * np.pi))
        return np.interp(a - k * 2 * np.pi, self.a_, self.l_) + k * self.round

    def angle(self, l):
        l = np.asarray(l, float)
        k = np.floor(l / self.round)
        return np.interp(l - k * self.round, self.l_, self.a_) + k * 2 * np.pi

    def r(self, y):
        return np.interp(y, self.Y, self.Rr)

    def q(self, y):
        return np.interp(y, self.Y, self.Q)

    def s(self, y):
        return np.interp(y, self.Y, self.S)

    def y_of_q(self, q):
        return np.interp(q, self.Q, self.Y)

    def y_of_s(self, s):
        return np.interp(s, self.S, self.Y)

    def grid(self, a, y, lift=None):
        A, Y = np.meshgrid(np.asarray(a, float), np.asarray(y, float))
        R = self.r(Y)
        P = self.point(A, R, Y)
        if lift is not None:
            e = 1e-4
            du = self.point(A + e, R, Y) - self.point(A - e, R, Y)
            dv = self.point(A, self.r(Y + e), Y + e) - self.point(A, self.r(Y - e), Y - e)
            N = np.cross(du, dv)
            N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-12)
            c = np.array([self.c[0], 0, self.c[1]]) - P
            c[..., 1] = 0
            N *= np.sign(np.einsum("...i,...i->...", N, c))[..., None]
            P = P + N * lift[..., None]
        return A, Y, P


if __name__ == "__main__":
    for me, k in (("bronze", (90, 270)), ("copper", ()), ("iron", ()), ("gold", (0, 60, 120, 180, 240, 300))):
        w = Wall(me, cusps=k)
        print(me, "az", w.az, "centre", w.c, "high", w.high, "floor", round(w.floor_r, 3), "entrances", np.round(w.entrances(), 1), "local", np.round([(e - w.az) % 360 for e in w.entrances()], 1))
        print("  cap from y", round(w.y1, 2), "r", round(w.r1, 2), "way", round(w.s1, 2), "of", round(float(w.S[-1]), 2), "q1", round(w.q1, 3), "whole", round(float(w.Q[-1]), 3), "ref", round(w.ref, 3), "outline", round(w.round, 3))
        print("  ", [(round(y, 1), round(float(w.r(y)), 2)) for y in np.linspace(w.lip, w.lip + w.high, 9)])
