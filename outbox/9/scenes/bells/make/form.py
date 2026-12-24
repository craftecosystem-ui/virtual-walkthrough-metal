import json
import math
from pathlib import Path

import numpy as np
from scipy.interpolate import PchipInterpolator

BELLS = Path(__file__).resolve().parents[1]
PLAN = json.loads((BELLS.parent / "plan.json").read_text(encoding="utf-8"))
EYE = 1.62
STAND = {q["id"]: q for q in PLAN["stands"]}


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

    def factor(self, a):
        q = np.degrees(np.asarray(a, float)) % 360
        return np.interp(q, np.r_[np.degrees(self.ang), 360], np.r_[self.fac, self.fac[0]])

    def bearing(self, p):
        d = np.asarray(p, float) - self.c
        return math.degrees(math.atan2(d[0], -d[1])) % 360

    def entrances(self):
        return [self.bearing(q["q"]) for q in self.doors]


class Facets(Form):
    def __init__(self, me, n=8, **k):
        super().__init__(me, **k)
        self.n, self.half = n, math.pi / n
        self.a = self.rin * math.cos(self.half)
        self.w = self.rin * math.sin(self.half)
        self.v = np.r_[0, np.cumsum(np.hypot(np.diff(self.a), np.diff(self.y)))]
        self.long = float(self.v[-1])

    def at(self, v):
        return np.interp(v, self.v, self.a), np.interp(v, self.v, self.y), np.interp(v, self.v, self.w)

    def middle(self, k):
        return self.az + (k + .5) * 360 / self.n

    def project(self, az, alt, eye=EYE):
        rel = (np.asarray(az, float) - self.az) % 360
        k = np.floor(rel / (360 / self.n)).astype(int) % self.n
        beta = np.radians(rel - (k + .5) * 360 / self.n)
        t = np.tan(np.radians(np.asarray(alt, float)))
        lo, hi = np.zeros(len(rel)), np.full(len(rel), self.long)
        f = lambda v: (lambda a, y: (y - eye) - a / np.cos(beta) * t)(np.interp(v, self.v, self.a), np.interp(v, self.v, self.y))
        for _ in range(40):
            m = (lo + hi) / 2
            up = f(m) > 0
            lo, hi = np.where(up, lo, m), np.where(up, m, hi)
        v = (lo + hi) / 2
        return k, np.interp(v, self.v, self.a) * np.tan(beta), v


if __name__ == "__main__":
    f = Facets("bidri")
    print("along the wall", round(f.long, 2), "m; half width at the lip", round(f.w[0], 2), "; floor", f.floor_r, "; entrances", np.round(f.entrances(), 1))
    for v in (0, 1, 2, 4, 6, 8, 10, 12, 14, 15, 16, f.long):
        print(v if v < 17 else round(v, 2), np.round(f.at(v), 2))
    print(f.project([111, 182.8, 160.5, 0], [30, 79.5, 53.4, 18.4]))
