import json
import math
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parents[1]
BELL = HERE.parent
PLAN = json.loads((BELL / "plan.json").read_text(encoding="utf-8"))
RINGS = ["fire", "mouth", "house", "market", "field", "voice", "body", "sky"]
ORDER = PLAN["order"]
HALF, FLAT, LAND, MOST, PLATE = 1.4, 1 / 30, .03, .125, .17
FLOOR = PLAN["floors"]
LEG = {(q["from"], q["side"]): np.array(q["line"], float) for q in PLAN["legs"]}


class Leg:
    def __init__(self, ring, side):
        self.ring, self.side = ring, side
        self.next = ORDER[ORDER.index(ring) + 1]
        L = LEG[(ring, side)]
        self.a0, self.y0, self.y1 = L[0, 0], FLOOR[ring], FLOOR[self.next]
        self.r0, self.r1 = L[0, 2], L[-1, 2]
        self.T, self.L = (L[:, 0] - L[0, 0]) / 180, L
        t = np.linspace(-.05, 1.05, 11001)
        r = self.r(t)
        s = np.r_[0, np.cumsum(np.hypot(np.diff(t) * math.pi * (r[1:] + r[:-1]) / 2, np.diff(r)))]
        self._t, self._s = t, s - np.interp(0, t, s)
        rise = self.y1 - self.y0
        self.flat = f = min(FLAT, math.floor((1 - rise / (MOST * math.pi * float(L[:, 2].min()))) / 2 * 1e4) / 1e4)
        a, b = f, 1 - f
        self.length = float(self.s(b) - self.s(a))
        self.slope = rise / self.length
        dy = np.diff(L[:, 1]) / (np.radians(1) * (L[1:, 2] + L[:-1, 2]) / 2)
        self.steep = float(dy.max())
        self.now = rise / (math.pi * (1 - 2 * f) * float(L[:, 2].min()))
        self.n = math.ceil(rise / min(.18, 1.83 * self.slope / (1 + 2 * self.slope)) - 1e-6)
        self.rise = rise / self.n
        self.going = self.length / self.n
        self.t_riser = a + (b - a) * (np.arange(1, self.n + 1) - .5) / self.n
        self.floor = self.y0 + self.rise * np.arange(self.n + 1)
        self.land0 = min(LAND, float(self.t_riser[0]) - PLATE / (math.pi * self.r0))
        self.land1 = min(LAND, 1 - float(self.t_riser[-1]) - PLATE / (math.pi * self.r1))

    def r(self, t):
        return np.interp(t, self.T, self.L[:, 2]) if hasattr(self, "T") else None

    def y(self, t):
        return self.y0 + (self.y1 - self.y0) * np.clip((np.asarray(t, float) - self.flat) / (1 - 2 * self.flat), 0, 1)

    def planned(self, t):
        return self.y0 + (self.y1 - self.y0) * np.clip((np.asarray(t, float) - FLAT) / (1 - 2 * FLAT), 0, 1)

    def s(self, t):
        return np.interp(t, self._t, self._s)

    def t(self, s):
        return np.interp(s, self._s, self._t)

    def tread(self, t):
        return self.floor[np.searchsorted(self.t_riser, t, side="right")]

    def place(self, t, x, y):
        t, x, y = np.broadcast_arrays(np.asarray(t, float), np.asarray(x, float), np.asarray(y, float))
        r, a = self.r(t) + x, math.radians(self.a0) + math.pi * t
        return np.stack([r * np.sin(a), y, -r * np.cos(a)], -1)

    @property
    def id(self):
        return f"{self.ring}-up-{self.side}"


def main():
    say = []
    p = lambda *a: say.append(" ".join(str(x) for x in a))
    p("# What the plan asks of the stairs, in numbers")
    p()
    p("Written by `make/measure.py` from `plan.json`. West and east have the same numbers.")
    p()
    p("| Flight | from, to (m) | rise | length on the slope part | slope, mean and steepest | risers | rise each | going | three paces of | feet off the plan's slope, at most |")
    p("|---|---|---:|---:|---:|---:|---:|---:|---:|---:|")
    for k in RINGS:
        g = Leg(k, "west")
        p(f"| {k} to {g.next} | {g.y0} to {g.y1} | {g.y1 - g.y0:.2f} | {g.length:.1f} | {g.slope * 100:.1f} %, {g.steep * 100:.1f} % | {g.n} | {g.rise * 1000:.0f} mm | {g.going:.2f} m | {(2 * g.rise + g.going) / 3:.2f} m | {g.rise * 500:.0f} mm |")
    p()
    p("Flights over 12.5 % start sooner and end later than the plan's line (its flat ends are 6 degrees each):")
    p()
    p("| Flight | steepest in the plan | flat ends now | steepest now | feet off the plan's line, at most | drawplate at the foot, at the top (degrees) | level floor kept from the landing's axis to the first riser, foot and top |")
    p("|---|---:|---:|---:|---:|---:|---:|")
    for k in RINGS:
        g = Leg(k, "west")
        if g.flat < FLAT:
            t = np.linspace(0, 1, 7201)
            off = np.abs(g.tread(t) - g.planned(t)).max()
            p(f"| {k} | {g.steep * 100:.1f} % | {g.flat * 180:.2f} degrees | {g.now * 100:.2f} % | {off * 1000:.0f} mm | {g.land0 * 180:.2f}, {180 - g.land1 * 180:.2f} | {g.t_riser[0] * math.pi * g.r0:.2f} m, {(1 - g.t_riser[-1]) * math.pi * g.r1:.2f} m |")
    p()
    p("| Between two flights one above the other, floor to floor | least |")
    p("|---|---:|")
    for a, b in zip(RINGS[:-1], RINGS[1:]):
        g, h = Leg(a, "west"), Leg(b, "west")
        t = np.linspace(0, 1, 721)
        near = np.abs(g.r(t) - h.r(t)) < 2 * HALF
        p(f"| {a}, {b} | {(h.y(t) - g.y(t))[near].min():.2f} m |")
    p()
    bad = []
    for k in RINGS + ["lamp"]:
        for side in ("west", "east"):
            if k == "lamp":
                continue
            g = Leg(k, side)
            foot = f"{k}-{'south' if side == 'west' else 'north'}"
            d = [q for q in PLAN["doors"] if g.id in (q["a"], q["b"])]
            if len(d) != 1 or d[0]["a"] != foot:
                bad.append(f"{g.id}: door at the foot is not {foot}")
            for q in d:
                az = [math.degrees(math.atan2(e[0], -e[1])) % 360 for e in (q["p"], q["q"])]
                t = [((a - g.a0) % 360) / 180 for a in az]
                m = [abs(math.hypot(*e) - float(g.r(u))) for e, u in zip((q["p"], q["q"]), t)]
                if not (min(t) < LAND + .003 < max(t) + .003) or max(m) > .03 or q["w"] > 2 * HALF - .19:
                    bad.append(f"{g.id}: door {q['p']} {q['q']} at t {np.round(t, 4)}, {np.round(m, 3)} m off the line")
            up = f"{g.next}-{'north' if side == 'west' else 'south'}"
            if [g.id, up] not in PLAN["links"]:
                bad.append(f"{g.id}: no link to {up}")
            e = g.place(1, 0, g.y1)
            v = next(v for v in PLAN["voids"] if v["id"] == up)
            if v["floor"] != g.y1 or abs(sum(f([math.hypot(*e) for e in v["poly"]]) for f in (min, max)) / 2 - g.r1) > .05:
                bad.append(f"{g.id}: the landing {up} is not where the flight ends")
    p("Doors at the foot, links and landings at the top: " + ("; ".join(bad) if bad else "16 of 16 agree with the lines."))
    text = "\n".join(say) + "\n"
    (HERE / "NUMBERS.md").write_text(text, encoding="utf-8")
    print(text)


if __name__ == "__main__":
    main()
