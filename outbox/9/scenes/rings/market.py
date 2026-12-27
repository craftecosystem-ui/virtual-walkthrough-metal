"""Market: a covered bazaar at dusk where everything is weighed. Great scales hang from the vault across the lane; one walks under their beams, between the pans."""
import swing
import lib
from lib import *
from rooms import grid, moved, ring

ID = "market"
from quiet import quiet
import counters

lib.AWAY = lambda p: math.atan2(p[0], -p[2]) + (0 if math.hypot(p[0], p[2]) > 15.5 else math.pi)  # one walks in the middle of the lane
N, STEP = 13, (A1 - A0) / 13
RI, FRONT, BACK, EDGE = 11.9, 18.9, 21.8, PLAN["lay"][ID]["edge"]
PLINTH = [(.10, -.02), (.10, .26), (.075, .30), (-.02, .32)]
LOOK = dict(floor="floor", wall="cream", reveal="blue", trim="steel", plinth="blue")


SMALL_WORKS = json.loads((HERE / "works.json").read_text(encoding="utf-8"))[ID]
NAMED = json.loads((HERE / "market-works.json").read_text(encoding="utf-8"))


def vault(r):
    return np.full(np.shape(r), 4.5) if np.ndim(r) else 4.5


CASES = json.loads((HERE / "market-cases.json").read_text(encoding="utf-8"))  # coins and a key on felt under a brass frame; one coin of each set stands behind them ten times enlarged


LEAN = {"market-east-9": (.10, 45, .10), "market-west-12": (.095, 60, .105)}  # half its width, how steep, how long up the slope
JOB = json.loads((HERE / "../rooms/market/job.json").read_text(encoding="utf-8"))
LEDGE = .012  # so high above the uppermost weight the foot of a leaning piece stands


class Market(Ring):
    COARSE = .045
    SMALL = (*Ring.SMALL, "wares, rim to rim", "oil lamps", "cases", "hand scales", "scale chains", "weights", "goods", "dress", "blanks")
    end = BACK
    COARSE = .09
    stop = 1.0  # drawn at exposure 0

    BROAD = {"counter": 2.0, "goods": 2.2, "cloth": 6, "lane": 6, "slits": 1, "ends": 5, "hall": 4, "lantern": 5, "row": 5}  # broad warm light against dark walls; the works' own lamps stay as they are

    BRIGHT = {"market-west-1": .75, "market-east-8": .78, "market-east-1": 3.4, "market-west-2": .75, "market-east-2": 1.5}  # dark iron wants more light than bronze

    def __init__(self):
        super().__init__(ID)
        self.trial = []
        self.turns = {}

    def light(self, name, kind, at, power, *a, **k):
        super().light(name, kind, at, power * self.BROAD.get(name, 1), *a, **k)

    def roof(self, a, r0, r1):
        """Steps of 1.33 m, high and low by turns; in the riser between them a slit of day."""
        cut = [r0] + [11.3 + 1.33 * k for k in range(1, 9) if r0 < 11.3 + 1.33 * k < r1] + [r1]
        n = len(a) - 1
        s = 1 if a[-1] > a[0] else -1
        for r, q in zip(cut[:-1], cut[1:]):
            low = int(((r + q) / 2 - 11.3) // 1.33) % 2 > 0
            y = 4.1 if low else 4.5
            e0, e1 = (r, q)
            P, M, T = ring([(e1 + (.05 if not low else 0), y), (e0 - (.05 if not low else 0), y)], n, a[0], a[-1], 16)
            self.add("cream" if low else "blue", grid(P, np.abs(M) * [0, -1, 0], T), "ceiling")
            if not low and q < r1 - .01:
                for lo, hi, skin in ((4.10, 4.20, "steel"), (4.20, 4.40, "day"), (4.40, 4.52, "steel")):
                    P, M, T = ring([(q, lo), (q, hi)], n, a[0], a[-1], q)
                    self.add(skin, grid(P, np.stack([-np.sin(np.linspace(a[0], a[-1], n + 1)), np.zeros(n + 1), np.cos(np.linspace(a[0], a[-1], n + 1))], -1)[None].repeat(2, 0), T), "slits", .5)
            if not low and r > r0 + .01:
                P, M, T = ring([(r, 4.10), (r, 4.52)], n, a[0], a[-1], r)
                self.add("cream", grid(P, np.stack([np.sin(np.linspace(a[0], a[-1], n + 1)), np.zeros(n + 1), -np.cos(np.linspace(a[0], a[-1], n + 1))], -1)[None].repeat(2, 0), T), "ceiling")

    def arc(self, s, r, a0, a1, n, toward=15.0):
        a = s * np.radians(np.linspace(a0, a1, n))
        return Line(polar(np.full(n, r), a), polar(np.full(n - 1, toward), (a[:-1] + a[1:]) / 2))

    def booth(self, s, k):
        a0, a1 = A0 + k * STEP, A0 + (k + 1) * STEP
        mid = (a0 + a1) / 2
        great, seven = k == 6, k // 2
        back = self.arc(s, BACK, a0 - .2, a1 + .2, 9)
        L = back.L
        wall = "wash" if s > 0 and k == 2 else "cream"  # one booth keeps its indigo
        self.add(wall, swept(back, np.array([(0, -.02), (0, 4.55)]), np.linspace(0, L, 9)), "booth back")
        for a, q in ((a0, 1), (a1, -1)):
            if (k == 0 and q > 0) or (k == 12 and q < 0):
                continue
            r = np.linspace(FRONT - .02, BACK + .06, 9)
            side = Line(polar(r, np.full(9, s * rad(a))), polar(20.4, s * rad(mid)))
            self.add(wall, swept(side, np.array([(0, -.02), (0, 4.55)]), side.s), "booth side")
            for p in runs(PLINTH):
                self.add("blue", swept(side, p, np.linspace(.0, side.L, 3)), "plinth", .6)  # from within the post: its end is open
            for y in (1.36,):
                self.add("blue", slab(side, .75, side.L - .1, y, y + .028, 0, .24, 2), "side shelves", .7)
                self.stacks(side, .86, side.L - .18, y + .028, int(100 * y) + 10 * k + int(q > 0) + 500 * (s < 0))
        # counter with drawers
        x0, x1 = .07, L - .07  # into the walls at both ends, no slit is left
        self.add("drawers", swept(back, np.array([(.62, .10), (.62, .90)]), np.linspace(x0, x1, 7), v0=0), "drawers", 1)
        self.add("blue", swept(back, np.array([(.55, -.02), (.55, .12)]), np.linspace(x0, x1, 7)), "plinth", .5)
        for q in runs([(.60, .885), (.665, .885), (.685, .90), (.685, .925), (.665, .94), (-.02, .94)]):
            self.add("steel", swept(back, q, np.linspace(x0 - .04, x1 + .04, 7)), "counter", 1)
        # the wall behind: pigeon holes on the counter's side of the ring, plates and hooks on the other
        if s > 0 or seven % 3 == 1:
            self.holes(back, .40, L - .40, seven * 2 + (s < 0))
            for y0, y1, d in ((1.28, 1.345, .24), (2.535, 2.61, .24)):
                self.add("blue", slab(back, .34, L - .34, y0, y1, -.01, d, 7), "pigeon hole rims", .6)
            for x in (.34, L - .40):
                self.add("blue", slab(back, x + .008, x + .050, 1.335, 2.545, -.01, .228, 2, ("front", "left", "right")), "pigeon hole rims", .6)
        else:
            self.add("steel", self.rod(back, .5, L - .5, 2.52, .32, .016), "hook rail", .5)
            self.rail(back, .55, L - .55, 2.50, .32, 40 + 2 * k + (s < 0))
            if not counters.dressed(s, k):
                self.stacks(back, .40, L - .40, .94, 300 + k + 50 * (s < 0), .30)
        counters.dress(self, back, s, k, JOB.get("blanks", False), JOB.get("stand_in", ()))
        # daylight above, lamp under the shelf
        self.add("day", slab(back, .7, L - .7, 3.05, 3.30, -.01, .012, 5, ("front",)), "back window", .6)
        for x in np.linspace(.7, L - .7, 9)[1:-1]:
            self.add("steel", slab(back, x - .012, x + .012, 3.04, 3.31, 0, .035, 2, ("front", "left", "right")), "window frame", .4)
        self.add("steel", frame(back, [(.7, 3.05), (.7, 3.30), (L - .7, 3.30), (L - .7, 3.05)], [(-.005, -.02), (-.005, .05), (.05, .05), (.05, -.02)], closed=True), "window frame", .5)
        f = back.face(L / 2)
        p, q = back.at(L / 2, 1.45), back.at(L / 2, .15)  # as far from the top shelf as from the counter, so that nothing glares
        self.light("counter", "AREA", [p[0], 3.45, p[1]], 120 if not great else 165, (1, .82, .60), [L * .7, .06], [q[0], 1.3, q[1]], 140)
        # roller, slats and awning
        front = self.arc(s, FRONT, a0 + .25, a1 - .25, 7)
        u = np.linspace(0, front.L, 7)
        t = np.linspace(-np.pi * .5, np.pi * .75, 9)
        self.add("blue", swept(front, np.stack([.02 + .20 * np.cos(t), 3.62 + .20 * np.sin(t)], 1), u), "roller", .7)
        self.add("cream", swept(front, np.array([(0, 3.75), (0, 4.55)]), u), "over the booth")
        down = (2.92, 2.70, 3.02, 2.80)[(k + (1 if s < 0 else 0)) % 4] if not great else 3.40
        self.add("slats", swept(front, np.array([(-.06, down), (-.06, 3.55)]), u, v0=down), "slats", .8)
        self.add("slats", swept(self.arc(s, FRONT + .08, a0 + .25, a1 - .25, 7, 25), np.array([(0, down), (0, 3.55)]), u), "slats", .5)
        self.add("steel", slab(front, 0, front.L, down - .05, down + .02, -.10, 0.0, 7), "slats' foot", .5)
        if not great:
            tip = (1.42, 1.15, 1.55)[(k + (2 if s < 0 else 0)) % 3]
            self.awning(front, tip, 2.78 + .06 * (k % 3))
        self.goods(front, seven * 2 + (s < 0), great)
        self.oil(front, front.L / 2 + (.80 if s > 0 else -.80), 1.98, -.42)
        g, h = front.at(front.L / 2, 1.9), front.at(front.L / 2, .30)
        self.light("goods", "AREA", [g[0], 3.95, g[1]], 60, (1, .88, .72), [front.L * .7, .06], [h[0], 2.4, h[1]], 110)

    def add(self, skin, v, *a, **k):
        """What was turned and lies nearly flat (pans, lids, the tops of weights) wears its picture from above, so that it is not drawn out towards the middle."""
        if skin in ("brass", "tin", "steel") and isinstance(v, tuple) and len(v[1]) and "L" not in k and np.abs(v[1][:, 1]).mean() > .72:
            v = (v[0], v[1], np.stack([v[0][:, 0], -v[0][:, 2]], -1), *v[3:])
        super().add(skin, v, *a, **k)

    def oil(self, line, u, y, d, power=120):
        """A hanging oil lamp of brass, low in the booth: what hangs and stands there gleams by it, and its light falls out onto the lane."""
        c = line.put(np.array(u), y, np.array(d))
        o = tuple(float(v) for v in c)
        for q in ([(0, -.07), (.012, -.06), (.02, -.045), (.075, -.030), (.115, .0), (.120, .018)], [(.120, .018), (.108, .012), (.05, -.012), (0, -.014)]):
            self.add("brass", turned(q, 10, o, size=.09), "oil lamps", .6)
        for j in range(3):
            g = TAU * j / 3 + .4
            self.stick(c + [.112 * math.sin(g), .015, -.112 * math.cos(g)], c + [0, .42, 0], .0035, "brass", 3, "oil lamps")
        self.stick(c + [0, .42, 0], c + [0, 3.0 - y, 0], .006, "steel", 4, "oil lamps")
        for g in (0, 2.1, 4.2):
            self.flame((o[0] + .09 * math.sin(g), o[1] + .022, o[2] - .09 * math.cos(g)), .8)
        self.light("oil", "POINT", [o[0], o[1] + .16, o[2]], power, (1, .64, .32), .05, dark=True)

    def gate_lamp(self, south):
        """Over each gate of the shaft hangs an oil lamp: it shows the wall round the gate and the ceiling, also while the gate is shut."""
        p = polar(12.2, np.pi * south)
        o = (float(p[0]), 3.42, float(p[1]))
        for q in ([(0, -.09), (.016, -.075), (.026, -.056), (.10, -.036), (.150, .0), (.156, .022)], [(.156, .022), (.142, .014), (.06, -.016), (0, -.018)]):
            self.add("brass", turned(q, 14, o, size=.12), "gate lamp", .6)
        for j in range(3):
            g = TAU * j / 3 + .4
            self.stick(np.array(o) + [.148 * math.sin(g), .018, -.148 * math.cos(g)], np.array(o) + [0, .50, 0], .0035, "brass", 3, "gate lamp")
            self.flame((o[0] + .115 * math.sin(g + 1), o[1] + .026, o[2] - .115 * math.cos(g + 1)), .9)
        self.stick(np.array(o) + [0, .50, 0], np.array(o) + [0, 1.10, 0], .006, "steel", 4, "gate lamp")
        self.light("gate lamp", "POINT", [o[0], o[1] + .20, o[2]], 130, (1, .70, .40), .05, dark=True)

    def goods(self, front, n, great):
        """Two rails of wares before the booth and one within it, above the heads."""
        L, y, d = front.L, 2.72, .30
        self.add("steel", self.rod(front, .10, L - .10, y, d, .011, 7), "goods rail", .5)
        for u in (.12, L - .12):
            self.stick(front.put(np.array(u), y, np.array(d)), front.put(np.array(u), y + .30, np.array(-.02)), .009)
        self.rail(front, .16, L - .16, y, d, n)

    def rail(self, line, a, b, y, d, n):
        """Pots, ladles, bells, locks, trays and hand scales, hung as close as they go, in clusters of one kind."""
        rng = np.random.default_rng(700 + n)
        u, k, left = a, n, 0
        while True:
            if left == 0:
                k, left = k + 1, int(rng.integers(2, 5))
                kind, skin = (("pot", "brass"), ("ladle", "tin"), ("bell", "brass"), ("lock", "steel"), ("tray", "brass"), ("ladle", "brass"), ("pot", "tin"), ("scale", "brass"))[k % 8]
                if kind == "scale":
                    left = 1
            left -= 1
            w = {"pot": .25, "ladle": .13, "tray": .32, "bell": .17, "lock": .15, "scale": .46}[kind]
            if u + w > b:
                return
            p = line.put(np.array(u + w / 2), y, np.array(d + rng.uniform(-.02, .02)))
            f = line.face(u + w / 2)
            m = math.atan2(f[0], -f[1]) + rng.uniform(-.35, .35)
            if kind == "scale":
                self.hand(p, f, rng.uniform(.15, .19), rng.uniform(.30, .44), rng.uniform(-.10, .10), rng.uniform(-.4, .4))
            else:
                self.hung(kind, skin, p, m, rng.uniform(.84, 1.10))
            u += w + (rng.uniform(.0, .03) if d > 0 else rng.uniform(.06, .16))

    def stacks(self, line, a, b, y, n, d=.13):
        """Bowls, cups and small pots set one in the other, row beside row on a shelf."""
        rng = np.random.default_rng(900 + n)
        u = a
        while u < b - .06:
            R = rng.uniform(.072, .115)
            t = 2
            h = R * .26
            p = line.put(np.array(u + R), y, np.array(d + rng.uniform(-.012, .012)))
            q = [(R * .45, 0)]
            for i in range(t):
                q += [(R, R * .56 + h * i), (R * .90, R * .56 + h * i + .004)]
            q += [(0, q[-1][1] - R * .4)]
            self.add(("brass", "tin", "brass", "steel")[int(rng.integers(0, 4))], turned(q, 6, tuple(p), size=R), "goods, stacked bowls", .5)
            u += (2 * R + rng.uniform(.020, .085)) if rng.random() < .48 else rng.uniform(.35, .60)

    def hand(self, p, f, half, drop, lean=0.0, turn=0.0):
        """A small scale held by its string: beam, two pans, three threads to each."""
        m = math.atan2(f[0], -f[1]) + turn
        e, up = np.array([math.cos(m), 0, math.sin(m)]), np.array([0, 1.0, 0])
        p = np.asarray(p, float)
        top_ = p - up * .16
        self.add("steel", swing.tube(np.array([p, top_]), .003, 3), "hooks", .3)
        t = np.linspace(-1, 1, 5)
        self.add("brass", swing.tube(top_ + half * t[:, None] * (e + lean * up) + (.014 * (1 - t ** 2))[:, None] * up, np.interp(np.abs(t), [0, 1], [.007, .0035]), 5), "hand scales", .4)
        R = half * .62
        for x in (-1, 1):
            a = top_ + half * x * (e + lean * up)
            b = a - up * drop
            for v in turned([(0, 0), (R * .55, .004), (R * .92, R * .20), (R, R * .30)], 10, tuple(b), size=R):
                self.add("brass", v, "hand scales", .4)
            for v in turned([(R, R * .30), (R * .90, R * .21), (R * .5, .012), (0, .008)], 10, tuple(b), size=R):
                self.add("brass", v, "hand scales", .4)
            for j in range(3):
                g = TAU * j / 3 + m
                self.add("steel", swing.tube(np.array([a, b + [R * .97 * math.sin(g), R * .28, -R * .97 * math.cos(g)]]), .0016, 3), "hooks", .2)

    def stick(self, a, b, r, skin="steel", n=5, name="goods hooks"):
        M = relief.tube(np.linspace(a, b, 2), r, n)
        self.add(skin, (M[0], M[4], M[1], np.concatenate([M[3][:, [0, 1, 2]], M[3][:, [0, 2, 3]]])), name, .4)

    def hung(self, kind, skin, p, m, k):
        x, y, z = (float(v) for v in p)
        down = lambda v: p - np.array([0, v, 0])
        if kind == "pot":
            R = .115 * k
            foot = y - .13 - 2.0 * R
            q = cutdown(curve(np.array([(0, 0), (R * .45, .02 * R), (R * .92, .42 * R), (R, .85 * R), (R * .80, 1.35 * R), (R * .56, 1.58 * R), (R * .60, 1.74 * R), (R * .78, 1.86 * R)]), 3), .007)
            self.add(skin, turned(q, 9, (x, foot, z), size=R * .7), "goods, pots", .5)
            for s in (-1, 1):
                self.stick(np.array([x + s * R * .70 * math.cos(m), foot + 1.82 * R, z + s * R * .70 * math.sin(m)]), p, .0035, n=4)
        elif kind == "ladle":
            h, R = .30 * k, .052 * k
            self.stick(p, down(h), .0065, skin, 6, "goods, ladles")
            q = [(0, 0), (R * .55, .16 * R), (R * .92, .55 * R), (R, 1.0 * R)]
            o = (x, y - h - .9 * R, z)
            self.add(skin, turned(q, 9, o, size=R), "goods, ladles", .5)
        elif kind in ("tray", "sieve"):
            R = (.150 if kind == "tray" else .115) * k
            self.add(skin, self.pan(down(.09 + 2 * R), R, m), "goods, trays", .8)
            self.add(skin, self.pan(down(.09 + 2 * R) - .004 * np.array([math.sin(m), 0, -math.cos(m)]), R, m, True), "goods, trays", .5)
            self.stick(down(.10), p, .0035, n=4)
        elif kind == "lock":
            w, h = .052 * k, .085 * k
            o = down(.10 + h)
            for v in box(tuple(o), (2 * w, h, .036), m)[:6]:
                self.add("brass" if k > .97 else skin, v, "goods, locks", .5)
            t = np.linspace(0, np.pi, 6)
            e = np.array([math.cos(m), 0, math.sin(m)])
            self.add("steel", swing.tube(o + [0, h, 0] + (w * .62 * np.cos(t))[:, None] * e + (.075 * np.sin(t))[:, None] * np.array([0, 1.0, 0]), .008, 5), "goods, locks", .4)
            self.stick(down(.03), p, .003, n=3)
        else:
            R = .070 * k
            q = [(R, 0), (R * 1.04, .06 * R), (R * .82, .45 * R), (R * .66, 1.1 * R), (R * .58, 1.55 * R), (R * .34, 1.82 * R), (0, 1.90 * R)]
            o = (x, y - .12 - 1.9 * R, z)
            self.add(skin, turned(q, 8, o, size=R), "goods, bells", .5)
            self.add(skin, turned([(0, 1.70 * R), (R * .52, 1.45 * R), (R * .60, 1.0 * R), (R * .96, .0)], 8, o, size=R), "goods, bells", .4)
            self.stick(down(.125), p, .004, n=4)
            self.stick(down(.12 + .3 * R), down(.12 + 1.85 * R), .006, n=4)

    def holes(self, back, x0, x1, n):
        """Pigeon holes, 20 cm high, with brass bars, tin cups, nested bowls and small parcels in grey cloth in half of them."""
        cols = int(round((x1 - x0) / .24))
        w = (x1 - x0) / cols
        self.add("blue", swept(back, np.array([(.012, 1.34), (.012, 2.54)]), np.linspace(x0, x1, 7)), "pigeon holes", .5)
        for k in range(1, 6):
            y = 1.34 + .20 * k
            self.add("steel", slab(back, x0, x1, y - .005, y + .005, .0, .196, 4), "pigeon holes", .6)
        for k in range(1, cols):
            x = x0 + w * k
            self.add("steel", slab(back, x - .004, x + .004, 1.34, 2.54, .0, .200, 1, ("front", "left", "right")), "pigeon holes", .4)
        rng = np.random.default_rng(90 + n)
        for k in range(cols):
            for j in range(6):
                q = rng.random()
                if q > .56:
                    continue
                x, y = x0 + w * (k + .5), 1.346 + .20 * j
                p = back.put(np.array(x), y, np.array(.105))
                f = back.face(x)
                m = math.atan2(f[0], -f[1])
                if q < .17:
                    for t in range(int(rng.integers(1, 4))):
                        self.add("brass", box((p[0], p[1] + .027 * t, p[2]), (.155 - .012 * t, .025, .13), m + rng.uniform(-.05, .05))[:5], "goods, bars", .6)
                elif q < .33:
                    for dx in (-.052, .052):
                        c = back.put(np.array(x + dx), y, np.array(.11 + rng.uniform(-.02, .02)))
                        self.weight(c, .036, 2, 6)
                elif q < .46:
                    self.weight(p, .066, 1, 9)
                else:
                    self.add("felt", box(tuple(p), (.14, rng.uniform(.07, .11), .12), m + rng.uniform(-.12, .12))[:5], "goods, parcels", .6)

    def rod(self, line, u0, u1, y, d, r, n=9):
        u = np.linspace(u0, u1, n)
        t = np.linspace(0, TAU, 7)
        U = np.repeat(u[None], 7, 0)
        P = line.put(U, y + r * np.sin(t)[:, None], np.repeat(d + r * np.cos(t)[:, None], n, 1))
        M = line.turn(U, np.zeros(U.shape), np.repeat(np.sin(t)[:, None], n, 1), np.repeat(np.cos(t)[:, None], n, 1))
        return grid(P, M, np.stack([U, np.repeat((t * r)[:, None], n, 1)], -1))

    def pan(self, p, r, m, back=False):
        t = np.linspace(0, TAU, 12)
        k = np.array([1.0, .93, .35, 0])
        z = np.array([.035, .004, .004, .006])
        x, y = r * k[:, None] * np.sin(t), r + r * k[:, None] * np.cos(t)
        P = np.stack([x * math.cos(m) + z[:, None] * math.sin(m), y, x * math.sin(m) - z[:, None] * math.cos(m)], -1)
        face = np.array([math.sin(m), 0, -math.cos(m)])
        w = np.r_[np.cumsum(np.hypot(np.diff(r * k), np.diff(z))[::-1])[::-1], 0][:, None]
        return smooth_grid(P + p, np.stack([w * np.sin(t), w * np.cos(t)], -1), np.asarray(p) + face * (-3 if back else 3))

    def awning(self, line, tip, low):
        """Seven plates lapped like tiles, each bent up a little at its edges, with a scalloped lip."""
        n = 7
        w = line.L / n
        for i in range(n):
            u = np.linspace(i * w - .025, (i + 1) * w + .025, 5)
            v = np.linspace(0, 1, 5)[:, None]
            x = np.linspace(-1, 1, 5)
            lift = .030 * x ** 2 + (.012 if i % 2 else 0)
            D = np.repeat(.16 + tip * v, 5, 1)
            Yy = 3.42 + (low - 3.42) * v - .08 * np.sin(np.pi * v) + lift
            lip = .15 * (1 - x ** 2) + .02
            U = np.repeat(u[None], 5, 0)
            P = line.put(U, Yy, D)
            c = line.put(np.array((i + .5) * w), 9.0, np.array(tip * .5))
            T = np.stack([U, D], -1)
            self.add("plate", smooth_grid(P, T, c), "awning", .7)
            c = line.put(np.array((i + .5) * w), -3.0, np.array(tip * .5))
            self.add("plate", smooth_grid(P - [0, .014, 0], T, c), "awning", .7)
            E = np.stack([P[-1], P[-1] - np.stack([0 * lip, lip, 0 * lip], -1)])
            for q in (6.0, -6.0):
                c = line.put(np.array((i + .5) * w), 2.6, np.array(.16 + tip + q))
                f = line.face((i + .5) * w) * ((.004 if q > 0 else -.004) + (.012 if i % 2 else 0))
                self.add("plate", smooth_grid(E + [f[0], 0, f[1]], np.stack([np.stack([u, np.zeros(5)], -1), np.stack([u, lip], -1)]), c), "awning lip", .7)
        for x in (.12, line.L - .12):
            a, b = line.put(np.array(-.01 if x < 1 else line.L + .01), 2.35, np.array(.05)), line.put(np.array(x), low - .02, np.array(.05 + tip * .85))
            M = relief.tube(np.linspace(a, b, 3), .013, 6)
            I = np.concatenate([M[3][:, [0, 1, 2]], M[3][:, [0, 2, 3]]])
            self.add("steel", (M[0], M[4], M[1], I), "awning stays", .4)

    def balance(self, c, m, k, top, great):
        """A beam scale at rest, level."""
        e = np.array([math.cos(m), 0, math.sin(m)])
        c = np.array(c)
        half = 1.45 * k if great else 1.3 * k
        y = top - .48 * k - (.0 if great else .02)
        x = np.linspace(-half, half, 17)
        h = k * (.030 + .055 * (1 - np.abs(x / half)) ** .8)
        d = .016 * k + .004
        n = np.array([-math.sin(m), 0, math.cos(m)])
        for s in (1, -1):
            P = np.stack([c + x[:, None] * e + n * d * s + [0, y, 0] - h[:, None] * [0, 1, 0], c + x[:, None] * e + n * d * s + [0, y, 0] + h[:, None] * [0, 1, 0]])
            self.add("steel", smooth_grid(P, np.stack([np.stack([x, -h], -1), np.stack([x, h], -1)]), c + n * 9 * s + [0, y, 0]), "balance", .6)
            P = np.stack([c + x[:, None] * e - n * d + [0, y, 0] + s * h[:, None] * [0, 1, 0], c + x[:, None] * e + n * d + [0, y, 0] + s * h[:, None] * [0, 1, 0]])
            self.add("steel", smooth_grid(P, np.stack([np.stack([x, 0 * x], -1), np.stack([x, 0 * x + .04], -1)]), c + [0, y + 9 * s, 0]), "balance", .4)
        up = np.array([(.010 * k, y - .02), (.014 * k, y + .30 * k), (.034 * k, y + .33 * k), (.012 * k, y + .37 * k), (.010 * k, 4.52 if great else top)])
        self.add("steel", turned(up, 8, tuple(c)), "balance", .4)
        self.add("brass", moved(self.pan(np.zeros(3), .10 * k, m), tuple(c + n * (d + .006) + [0, y - .10 * k, 0])), "balance", .4)
        deep = (1.45 if great else 1.05 * k)
        R = .36 * k if great else .27 * k
        for s in (1, -1):
            p = c + e * half * s * .97
            yy = y - deep if not great else 2.12
            q = np.array([(R, .10 * R + .02), (R * 1.02, .14 * R + .02), (R * .97, .10 * R), (R * .80, -.06 * R), (R * .4, -.17 * R), (R * .08, -.198 * R), (0, -.20 * R)])[::-1]
            self.add("brass", turned(q, 18, (p[0], yy, p[2]), size=R * .7), "scale pans", .6)
            q = np.array([(0, -.18 * R), (R * .08, -.178 * R), (R * .4, -.15 * R), (R * .79, -.04 * R), (R * .99, .12 * R)])[::-1]
            self.add("brass", turned(q, 18, (p[0], yy, p[2]), size=R * .7), "scale pans", .6)
            for j in range(3):
                a = TAU * j / 3 + m
                b = np.array([p[0] + R * .98 * math.sin(a), yy + .13 * R, p[2] - R * .98 * math.cos(a)])
                M = relief.tube(np.array([b, (b + [p[0], y, p[2]]) / 2, [p[0], y, p[2]]]), .0035 + .003 * k, 4)
                self.add("steel", (M[0], M[4], M[1], np.concatenate([M[3][:, [0, 1, 2]], M[3][:, [0, 2, 3]]])), "chains", .2)

    def wares(self, s, k):
        """A wall of wares from the floor to the cloth: vessels of brass, copper and steel, rim to rim, their bottoms and mouths to the lane; behind them more, as a relief. In the middle a calm niche for one work."""
        rng = np.random.default_rng(1200 + k + 100 * (s < 0))
        a0, a1 = A0 + k * STEP, A0 + (k + 1) * STEP
        line = self.arc(s, FRONT, a0 - .1, a1 + .1, 11)
        L, c = line.L, line.L / 2
        w, lo, hi = .41, 1.0, 1.74
        t = np.linspace(np.pi, 0, 10)
        hole = np.concatenate([[(c - w, lo)], np.stack([c + w * np.cos(t), hi + .32 * np.sin(t)], 1), [(c + w, lo)]])
        self.add("wares", flat(line, [np.array([(0, -.02), (L, -.02), (L, 3.62), (0, 3.62)]), hole], step=.8), "wares, behind")
        self.add("cream", swept(line, np.array([(0, 3.62), (0, 4.55)]), np.linspace(0, L, 7)), "shop wall")
        for q in runs([(-.02, 3.58), (.16, 3.60), (.18, 3.63), (.16, 3.68), (-.02, 3.70)]):
            self.add("blue", swept(line, q, np.linspace(0, L, 7)), "shelf of the wares", .5)
        for q in runs([(.12, -.02), (.12, .09), (.10, .11), (-.02, .11)]):
            self.add("blue", swept(line, q, np.linspace(0, L, 7)), "plinth", .6)
        # the niche: smoke-brown, bare
        self.add("cream", reveal(line, np.concatenate([hole, hole[:1]]), .01, -.44), "niche", 1)
        self.add("cream", swept(line, np.array([(-.43, lo - .02), (-.43, hi + .38)]), np.linspace(c - w - .02, c + w + .02, 4)), "niche", 1)
        self.add("blue", frame(line, hole, [(-.006, -.02), (-.006, .05), (.012, .062), (.034, .05), (.034, -.02)]), "niche frame", .8)
        self.add("blue", slab(line, c - w - .05, c + w + .05, lo - .055, lo, -.43, .46, 3, ("top", "front", "bottom", "left", "right")), "niche sill", 1)
        for x in (-.30, .30):
            self.add("blue", slab(line, c + x - .025, c + x + .025, lo - .30, lo - .055, 0, .34, 2, ("front", "left", "right")), "niche sill", .5)
        # behind the work a cloth of one colour, hung from the crown of the niche
        dye = ("madder", "indigo")[k // 2 % 2]  # polished silver mirrors it, so the silver coins have the blue
        u = np.linspace(-w - .01, w + .01, 13)  # it lies on the sill and rises at the back
        y_ = np.array([lo + .004, lo + .006, lo + .06, hi + .35])[:, None]
        D = np.array([.035, -.33, -.385, -.385])[:, None] + .016 * np.sin(u * 22 + k)[None] * np.array([0, .4, 1.3, .5])[:, None]
        P = line.put(np.repeat(c + u[None], 4, 0), np.repeat(y_, 13, 1), D)
        v_ = np.array([.0, .33, .41, .41 + hi - lo + .29])[:, None]
        self.add(dye, smooth_grid(P, np.stack([np.repeat(u[None] * 1.1 + .96, 4, 0), np.repeat(v_, 13, 1)], -1), polar(12.0, s * rad((a0 + a1) / 2))[[0, 0, 1]] * [1, 0, 1] + [0, 1.4, 0]), "niche cloth", 1)
        p = line.put(np.array(c), hi + .16, np.array(-.12))
        self.light("niche", "POINT", p.tolist(), 11, (1, .74, .46), .03, dark=True)
        full = k in (1, 5, 11)
        # the vessels, in rows like tiles
        shapes = {
            "bowl": [(1, -.14), (.90, .42), (.50, .78), (0, .84)],
            "tray": [(1, -.12), (1, .32), (.88, .20), (0, .20)],
            "pot": [(.97, -.12), (.92, .50), (.56, .84), (.57, .92), (.76, 1.06)],  # the lip from without stays behind the mouth, else one sees its back, and no light
            "mouth": [(.76, 1.06), (.50, .92), (.76, .42), (.46, .11), (0, .09)],  # behind the throat one sees into the belly
            "tin": [(.92, -.12), (.92, .66), (.80, .76), (0, .70)],
            "nest": [(.60, -.12), (1, .58)],
            "nest in": [(1, .58), (.80, .34), (0, .02)],
            "nest 2": [(.52, .30), (.74, .70), (.61, .36), (0, .11)],
            "side": [(0, -.92), (.62, -.86), (.98, -.30), (.90, .22), (.52, .54), (.52, .66), (.72, .82)],
            "side in": [(.72, .82), (.46, .66), (.48, .50), (.62, .12), (.46, -.20), (0, -.26)],
        }
        step, row, j = .372, .322, 0
        y = .12 + step / 2
        while y < 2.78:
            n = int((L - .06) / step)
            x0 = (L - (n - 1) * step) / 2 + (step / 2 if j % 2 else 0)
            metal_, left = ("lota", "tamba", "lota", "thali")[int(rng.integers(0, 4))], int(rng.integers(3, 6))
            for i in range(n - (j % 2)):
                u = x0 + i * step
                left -= 1
                if left < 0:  # the smith hangs like with like, a few side by side
                    metal_, left = ("lota", "tamba", "lota", "thali", "tamba")[int(rng.integers(0, 5))], int(rng.integers(2, 5))
                if abs(u - c) < w + .19 and lo - .21 < y < hi + .54:
                    continue
                if rng.random() < .06:  # sold: one sees into the depth
                    continue
                R = step / 2 * rng.uniform(.90, 1.03)
                kind = str(rng.choice(["bowl", "tray", "pot", "side", "nest", "tin"], p=[.30, .16, .20, .12, .12, .10])) if full else str(rng.choice(["bowl", "tray"], p=[.72, .28]))
                f_ = line.face(u)
                p = line.put(np.array(u), y + rng.uniform(-.010, .010), np.array(rng.uniform(.005, .022)))
                e = unit(np.array([f_[0], rng.uniform(-.10, .06), f_[1]]) + rng.normal(0, .04, 3))
                if kind == "side":  # hung by its neck, its belly to the lane
                    R *= .90
                    p = p + np.array([f_[0], 0, f_[1]]) * R * .62
                    g = np.array([f_[1], 0, -f_[0]]) * rng.uniform(-.55, .55)
                    e = unit(np.array([0, 1.0, 0]) + g + np.array([f_[0], 0, f_[1]]) * rng.uniform(.15, .55))
                for q in {"pot": ("pot", "mouth"), "side": ("side", "side in"), "nest": ("nest", "nest in", "nest 2")}.get(kind, (kind,)):
                    prof = np.array(shapes[q] if full else [(1, -.14), (.74, .60), (0, .84)] if kind == "bowl" else [(1, .30), (.86, .19), (0, .19)]) * R
                    for v in swing.spun(prof, p, e, (24 if .5 < y < 2.2 else 16) if full else 16):
                        self.add(metal_, (v[0], v[1], self.beaten(v[0], p, e, prof, rng.uniform(0, TAU)), *v[3:]), "wares, rim to rim", .45)
            y += row
            j += 1
        # close under the cloth a rod with small lamps, one beside the other: they graze the wall, and every belly holds them all
        self.add("steel", self.rod(line, .12, L - .12, 3.10, .46, .008, 7), "lamp rod", .4)
        for u in (.14, c, L - .14):
            self.stick(line.put(np.array(u), 3.50, np.array(.0)), line.put(np.array(u), 3.10, np.array(.46)), .007)
        for u in np.linspace(.32, L - .32, 8):
            o = line.put(np.array(u), 3.0, np.array(.46))
            self.add("brass", turned([(0, -.030), (.036, -.016), (.050, .014)], 8, tuple(o), size=.04), "oil lamps", .4)
            self.stick(o + [0, .0, 0], o + [0, .10, 0], .003, "brass", 3, "oil lamps")
            self.flame((o[0], o[1] + .012, o[2]), .9)
            self.light("graze", "POINT", [o[0], o[1] + .02, o[2]], 34, (1, .74, .46), .035)
        for x in (-1.12, 1.12):  # and two low before it
            self.stick(line.put(np.array(c + x), 3.10, np.array(.46)), line.put(np.array(c + x), 3.0, np.array(.52)), .005)
            self.oil(line, c + x, 1.72, .52, 105)

    @staticmethod
    def beaten(P, p, e, q, turn=0.0):
        """The picture on a vessel starts at its middle and runs outwards along the metal, so that nothing is drawn out."""
        s = .6 * q[-1, 0] + np.r_[0, np.cumsum(np.hypot(*np.diff(q[::-1], axis=0).T))][::-1]
        if q[0, 0] == 0:  # a whole belly, hung on its side: from its bottom to the widest place and back towards the neck
            s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
            m = int(np.argmax(q[:, 0]))
            s[m + 1:] = s[m] - .6 * (s[m + 1:] - s[m])
        x, y, _ = swing.axes(e)
        d = P - p
        a, b, z = d @ x, d @ y, d @ unit(e)
        r = np.hypot(a, b)
        i = np.argmin((r[:, None] - q[None, :, 0]) ** 2 + (z[:, None] - q[None, :, 1]) ** 2, 1)
        k = s[i] / np.maximum(r, 1e-6)
        a, b = a * k, b * k
        return np.stack([a * math.cos(turn) - b * math.sin(turn), a * math.sin(turn) + b * math.cos(turn)], -1) + .5  # the picture's middle lies half a metre in

    def shop(self, s, k):
        """A closed shop: two riveted leaves, a bar and a lock, light through the pierced plate above."""
        a0, a1 = A0 + k * STEP, A0 + (k + 1) * STEP
        line = self.arc(s, FRONT, a0 - .1, a1 + .1, 11)
        L, c = line.L, line.L / 2
        w, h = 2.36, 2.62
        door = np.array([(c - w / 2, .0), (c - w / 2, h), (c + w / 2, h), (c + w / 2, .0)])
        light = np.array([(c - w / 2, 2.86), (c - w / 2, 3.52), (c + w / 2, 3.52), (c + w / 2, 2.86)])
        loop = np.array([(0, -.02), (c - w / 2, -.02), (c - w / 2, h), (c + w / 2, h), (c + w / 2, -.02), (L, -.02), (L, 4.55), (0, 4.55)])
        self.add("cream", flat(line, [loop, light], step=.4), "shop wall")
        kind = ("leaf", "slats", "leaf", "grille")[(k // 2 + (2 if s < 0 else 0)) % 4]
        self.add({"grille": "lattice"}.get(kind, kind), swept(line, np.array([(-.12, -.02), (-.12, h + .02)]), np.linspace(c - w / 2 - .01, c + w / 2 + .01, 7)), "shop door", 1)
        if kind != "leaf":
            for x in (-w / 2 + .03, 0, w / 2 - .03):
                self.add("blue", slab(line, c + x - .045, c + x + .045, -.02, h + .01, -.13, -.075, 2, ("front", "left", "right")), "door posts", .6)
            self.add("steel", slab(line, c - w / 2, c + w / 2, .02, .14, -.127, -.060, 7, ("front", "top")), "door posts", .6)
        self.add("lattice", swept(line, np.array([(-.08, 2.84), (-.08, 3.54)]), np.linspace(c - w / 2 - .01, c + w / 2 + .01, 7)), "fan light", .8)
        for o in (door, light):
            self.add("blue", reveal(line, np.concatenate([o, o[:1]]) if o is light else o, .01, -.13), "reveal", .5)
            self.add("steel", frame(line, o, [(-.012, -.03), (-.012, .035), (.0, .05), (.075, .05), (.085, .04), (.085, -.03)], closed=o is light), "door frame", .6)
        self.add("steel", slab(line, c - w / 2 - .16, c + w / 2 + .16, 1.10, 1.19, -.10, .055, 7), "bar", .8)
        for x in (-w / 2 - .06, w / 2 + .06):
            self.add("blue", slab(line, c + x - .050, c + x + .050, 1.02, 1.27, -.01, .100, 2), "bar holds", .5)
        p = line.put(np.array(c), .80, np.array(.09))
        m = math.atan2(line.face(c)[0], -line.face(c)[1])
        body = [(.095, 0), (.11, .02), (.11, .18), (.095, .20)]
        q = np.array([(0, 0)] + body + [(0, .20)])
        for v in turned(q, 14, (0, 0, 0), size=.072):
            v = (v[0] * [1, 1, .42], unit(v[1] * [1, 1, 2.4]), v[2], v[3])
            self.add("brass", moved(v, tuple(p), m), "lock", 1)
        t = np.linspace(0, np.pi, 9)
        q = np.stack([.062 * np.cos(t), .20 + .06 + .10 * np.sin(t) ** .8, 0 * t], 1)
        q = np.concatenate([[[.062, .18, 0]], q, [[-.062, .18, 0]]])
        ct, st = math.cos(m), math.sin(m)
        q = q @ np.array([[ct, 0, st], [0, 1, 0], [-st, 0, ct]]) + p
        M = relief.tube(q, .013, 8)
        self.add("steel", (M[0], M[4], M[1], np.concatenate([M[3][:, [0, 1, 2]], M[3][:, [0, 2, 3]]])), "lock", .6)
        for a, b in ((0, c - w / 2 - .10), (c + w / 2 + .10, L)):
            for q in runs(PLINTH):
                self.add("blue", swept(line, q, np.linspace(a, b, 3)), "plinth", .6)
        # a lantern on an arm
        for x in ((-1,) if k % 4 == 1 else (1,)):
            u = c + x * (w / 2 + .42)
            a, b = line.put(np.array(u), 2.60, np.array(-.01)), line.put(np.array(u), 2.66, np.array(.46))
            M = relief.tube(np.linspace(a, b, 5) + np.stack([np.zeros(5), .07 * np.sin(np.linspace(0, np.pi, 5)), np.zeros(5)], 1), .013, 6)
            self.add("steel", (M[0], M[4], M[1], np.concatenate([M[3][:, [0, 1, 2]], M[3][:, [0, 2, 3]]])), "lantern arm", .4)
            o = tuple(b - [0, .42, 0])
            for q in ([(.0, 0), (.085, 0), (.09, .02), (.075, .03)], [(.095, .27), (.10, .285), (.05, .34), (.012, .37), (.008, .42)]):
                self.add("steel", turned(q, 8, o, size=.09), "lantern", .5)
            for j in range(4):
                g = TAU * j / 4 + m
                self.add("steel", turned([(.006, .02), (.006, .28)], 4, (o[0] + .08 * math.sin(g), o[1], o[2] - .08 * math.cos(g))), "lantern", .3)
            self.flame((o[0], o[1] + .06, o[2]), 1.4)
            self.light("lantern", "POINT", [o[0], o[1] + .13, o[2]], 30, (1, .66, .34), .04, dark=True)

    def posts(self, s):
        for k in range(N + 1):
            a = s * rad(A0 + k * STEP + (.35 if k == 0 else -.35 if k == N else 0))
            p = polar(FRONT - .07, a)
            q = [(.16, 0), (.16, .22), (.13, .27), (.105, .30), (.10, 1.2), (.115, 1.22), (.115, 1.27), (.10, 1.29), (.098, 3.30), (.115, 3.33), (.13, 3.42), (.19, 3.60), (.19, 3.72), (.10, 3.74), (.10, 4.53)]
            for r in runs(q, 25):
                for v in turned(r, 8, (p[0], 0, p[1]), size=.11, turn=a):
                    self.add("blue", v, "posts", .6)
        for k in range(1, N):
            a = s * rad(A0 + k * STEP)
            r = np.linspace(RI - .05, FRONT, 4)
            for side in (-1, 1):
                line = Line(polar(r, np.full(4, a + side * .07 / 15)), polar(15, a + side * .4))
                self.add("blue", swept(line, np.array([(0, 3.98), (0, 4.53)]), line.s), "beams", .5)
            U, D = np.meshgrid(r - r[0], [-.075, .075])
            e = [polar(r, np.full(4, a + side * .07 / 15)) for side in (-1, 1)]
            P = np.stack([np.stack([q[:, 0], np.full(4, 3.98), q[:, 1]], -1) for q in e])
            self.add("steel", grid(P, np.broadcast_to([0, -1.0, 0], P.shape), np.stack([U, D], -1)), "beams", .5)

    def inner(self, s):
        n = 61
        line = self.arc(s, RI, A0 - .3, A1 + .3, n, 15)
        U = lambda a: rad(a - A0 + .3) * RI
        u = np.linspace(0, line.L, n)
        self.add("cream", swept(line, np.array([(0, -.02), (0, 1.0)]), u), "inner wall")
        self.add("cream", swept(line, np.array([(0, 3.24), (0, 4.55)]), u), "inner wall")
        for q in runs([(.36, -.02), (.36, .36), (.40, .38), (.40, .425), (.38, .44), (-.02, .44)]):
            self.add("blue" if q[0, 1] < .3 else "steel", swept(line, q, u), "bench", .8)
        for lo in (.94, 3.20):
            for q in runs([(-.03, lo), (.05, lo), (.065, lo + .015), (.065, lo + .085), (.05, lo + .10), (-.03, lo + .10)]):
                self.add("steel", swept(line, q, u), "inner rails", .7)
        ribs = screens()
        for i, (a, b) in enumerate(zip(ribs[:-1], ribs[1:])):
            a, b = U(max(a, A0)), U(min(b, A1))
            if b - a < .5:
                continue
            w = np.linspace(a + .06, b - .06, 5)
            m = swept(line, np.array([(-.05, 1.0), (-.05, 3.24)]), w, v0=0)
            self.add("lattice", m, "screens", .8)
        for a in ribs:
            x = U(np.clip(a, A0 + .4, A1 - .4))
            self.add("blue", slab(line, x - .09, x + .09, 1.0, 3.24, -.06, .045, 2, ("front", "left", "right")), "inner posts", .6)

    def floor(self, s):
        a = np.radians(np.linspace(A0, A1, 85))
        for skin, r0, r1 in (("floor", RI - .1, 14.0), ("gutter", 14.0, 14.22), ("floor", 14.22, 18.45), ("gutter", 18.45, 18.67), ("floor", 18.67, OUT_AT[ID])):
            P, M, T = ring([(r1, 0), (r0, 0)], 84, s * a[0], s * a[-1], (r0 + r1) / 2)
            m = grid(P, np.abs(M) * [0, 1, 0], T if skin == "gutter" else np.stack([P[..., 0], -P[..., 2]], -1))
            self.add(skin, m, "floor", chart="plan", L=np.stack([m[0][:, 0], -m[0][:, 2]], 1))

    def case(self, i, c, m, h, w, high):
        """A shallow case for coins and other small things: a bed of felt in a brass frame. The panes are only told (stands.case), the page draws the glass."""
        w = min(w, .60)
        put = lambda x, y, z, size: [self.add("brass", moved(q, (c[0] + x * math.cos(m) - z * math.sin(m), y, c[2] + x * math.sin(m) + z * math.cos(m)), m), "cases", 1.2) for q in box((0, 0, 0), size) if q[1][0, 1] > -.5 or y > h + .02]
        b = .011
        for y, t in ((h, .016), (h + high, .009)):
            for z in (-1, 1):
                put(0, y, z * (w - b) / 2, (w, t, b))
                put(z * (w - b) / 2, y, 0, (b, t, w - 2 * b))
        for x in (-1, 1):
            for z in (-1, 1):
                put(x * (w - b * .8) / 2, h + .016, z * (w - b * .8) / 2, (b * .8, high - .016, b * .8))
        self.add("felt", moved(box((0, 0, 0), (w - 2 * b + .008, .008, w - 2 * b + .008))[4], (c[0], h, c[2]), m), "cases", 1.2)
        self.tops[i] = {"top": h + .008, "case": [round(w, 3), round(high + .009, 3), round(w, 3)]}

    def weight(self, p, R, kind=0, n=14, dens=.8):
        """A plain brass weight with a knob, or a plain disc of steel."""
        q = [(R * .86, 0), (R, R * .10), (R, R * .95), (R * .90, R * 1.08), (R * .42, R * 1.18), (R * .30, R * 1.34), (R * .30, R * 1.46), (R * .46, R * 1.62), (R * .44, R * 1.80), (R * .24, R * 1.92), (0, R * 1.94)] if kind == 0 else [(R, 0), (R, R), (R * .34, R * 1.16), (R * .44, R * 1.72), (0, R * 1.90)] if kind == 2 else [(R, 0), (R, .074), (R * .95, .085), (0, .085)] if kind == 3 else [(R, 0), (R, R * .55), (R * .93, R * .62), (0, R * .60)]
        for v in turned(q, n, tuple(p), size=R):
            self.add("steel" if kind == 1 else "brass", v, "weights", dens)

    def lean(self, c, front, w, steep, long):
        """A small dark block with a felt slope, `long` up the slope, and a ledge of 10 mm at its foot; it looks to the lane."""
        up = np.array([0, 1.0, 0])
        x = np.cross(up, front)
        z1, y1 = long * math.cos(rad(steep)), LEDGE + long * math.sin(rad(steep))
        zf = z1 / 2
        P = lambda u, z, y: c + x * u + front * z + up * y
        line = [(zf + .008, -.004), (zf + .008, LEDGE + .010), (zf, LEDGE + .010), (zf, LEDGE), (zf - z1, y1), (zf - z1 - .010, y1), (zf - z1 - .010, -.004)]
        inner = c + up * .03
        for i, ((za, ya), (zb, yb)) in enumerate(zip(line, line[1:])):
            G = np.stack([np.stack([P(u, z, y) for u in np.linspace(-w, w, 3)]) for z, y in ((za, ya), (zb, yb))])
            L = math.hypot(zb - za, yb - ya)
            n = -front * (yb - ya) * -1 + up * (za - zb)  # out of the block
            self.add("felt" if i == 3 else "blue", smooth_grid(G, np.stack([np.stack([[u + w, v] for u in np.linspace(-w, w, 3)]) for v in (0, L)]), G.mean((0, 1)) + n * 100), "stands", 2.5)
        z = [zf - z1 - .010, zf - z1, zf, zf + .008]
        for k in (-1, 1):
            G = np.stack([np.stack([P(k * w, a, y) for a, y in zip(z, t)]) for t in ([-.004] * 4, [y1, y1, LEDGE, LEDGE])])[:, ::-k]
            self.add("blue", smooth_grid(G, np.stack([np.stack([[a, y] for a, y in zip(z, t)]) for t in ([-.004] * 4, [y1, y1, LEDGE, LEDGE])]), inner + x * k * 50), "stands", 2.5)
            G = np.stack([np.stack([P(k * w, a, y) for a in (zf, zf + .008)]) for y in (LEDGE, LEDGE + .010)])[:, ::-k]
            self.add("blue", smooth_grid(G, np.stack([np.stack([[a, y] for a in (zf, zf + .008)]) for y in (LEDGE, LEDGE + .010)]), inner + x * k * 50), "stands", 2)

    def hanging(self, q, k):
        """A great scale hung from the vault: its beam spans the lane, one walks between the pans. The work stands in one on a few old weights, higher than the rim; in the other a cone of weights."""
        m = math.atan2(q["x"], -q["z"])
        A = np.array([q["x"], 0, q["z"]])
        up = np.array([0, 1.0, 0])
        o = np.array([math.sin(m), 0, -math.cos(m)])       # outward
        way = 1 if math.hypot(q["x"], q["z"]) < 15.5 else -1  # from the work's pan to the other
        e = o * way
        if way > 0:  # between the lane and the shaft: the work looks outwards, to those who walk
            self.turns[q["id"]] = m + math.pi
        g = np.array([math.cos(m), 0, math.sin(m)])
        half, y = 2.15, 3.36
        lean = (.010, -.016, .014, -.010, .018, -.014)[k % 6]
        C = A + e * half
        c = tuple(C)
        # shackle and chain up to the vault
        for i in range(6):
            self.add("steel", swing.link(C + up * (4.42 - .125 * i), up, i * np.pi / 2 + m, long=.165, wide=.090, thick=.0125, n=10, sides=4), "scale chains", .6)
        for v in turned([(.13, 4.53), (.13, 4.50), (.05, 4.47), (.03, 4.44), (0, 4.44)], 24, c, size=.08):
            self.add("steel", v, "scale beams", .6)
        t = np.linspace(-1, 1, 17)
        L = C + up * y + half * t[:, None] * (e + lean * up) + (.13 * (1 - np.abs(t) ** 1.6))[:, None] * up
        self.add("brass", swing.tube(L, np.interp(np.abs(t), [0, .05, .12, .55, .97, 1], [.060, .072, .048, .036, .024, .024]), 8, up=up), "scale beams", 1)
        for x in (-.55, -.12, .12, .55):  # collars where the beam was forged together
            p = C + up * (y + .13 * (1 - abs(x) ** 1.6)) + half * x * (e + lean * up)
            w = .062 if abs(x) < .3 else .050
            for v in swing.spun(np.array([(w * .7, -.030), (w, -.022), (w * 1.08, 0), (w, .022), (w * .7, .030)]), p, e, 14):
                self.add("brass", v, "scale beams", .8)
        for x in (-1, 1):
            a = np.linspace(-.5 * np.pi, 1.25 * np.pi, 14)
            r = np.linspace(.085, .030, 14)
            K = C + up * y + half * x * (e + lean * up) + (r * np.cos(a))[:, None] * e * x + (.085 + r * np.sin(a))[:, None] * up
            self.add("brass", swing.tube(K, np.linspace(.024, .010, 14), 8, up=g), "scale beams", .8)
        for v in swing.spun(np.array([(0, -.090), (.070, -.084), (.088, -.060), (.088, .060), (.070, .084), (0, .090)]), C + up * (y + .13), g, 36):
            self.add("brass", v, "scale beams", 1)
        T = unit(up - lean * 6 * e)
        self.add("steel", swing.tube(np.array([C + up * (y + .20), C + up * (y + .20) + T * .34]), np.array([.014, .003]), 8), "scale beams", .5)
        a = np.linspace(-.10 * np.pi, 1.10 * np.pi, 15)
        for x in (-1, 1):
            self.add("steel", swing.tube(C + up * (y + .30) + g * .060 * x + (.12 * np.cos(a))[:, None] * e + (.26 * np.sin(a))[:, None] * up, .011, 5, up=g), "scale beams", .5)
        R, Y0 = .76, 1.0
        poly = lambda p: [[round(float(p[0] + .80 * math.cos(v)), 3), round(float(p[2] + .80 * math.sin(v)), 3)] for v in np.linspace(0, TAU, 9)[:-1]]
        for x in (-1, 1):
            H = C + up * (y - .03) + half * x * (e + lean * up)
            b = H - up * (y - .03 - Y0)
            for i in range(3):
                self.add("steel", swing.link(H - up * (.045 + .100 * i), up, i * np.pi / 2 + m, long=.135, wide=.075, thick=.010, n=9, sides=4), "scale chains", .5)
            N_ = H - up * .36
            for v in turned([(0, -.03), (.045, -.018), (.052, 0), (.028, .040), (0, .050)], 24, tuple(N_), size=.04):
                self.add("brass", v, "scale chains", .5)
            dish = [(0, -.012), (R * .30, -.012), (R * .55, .004), (R * .78, .045), (R * .93, .105), (R * .985, .150), (R * 1.012, .152), (R * 1.012, .166), (R * .985, .168)]
            for v in turned(dish, 38, tuple(b), size=R * .7):
                self.add("brass", v, "goods, pans", 2)
            for v in turned([(0, 0), (R, .15)], 14, tuple(b), size=R * .7):
                self.instead("brass", v, "pans from afar")
            for v in turned([(R * .985, .168), (R * .955, .150), (R * .90, .105), (R * .75, .055), (R * .52, .014), (R * .28, 0), (0, 0)], 38, tuple(b), size=R * .7):
                self.add("brass", v, "goods, pan insides", 2)
            for j in range(3):
                h = TAU * j / 3 + m + (.5 if x < 0 else 1.2)
                E = b + [R * .995 * math.sin(h), .165, -R * .995 * math.cos(h)]
                d = unit(N_ - E)
                self.add("steel", swing.tube(np.array([E + d * .12, N_]), .0070, 5), "scale chains", .5)
                for i in range(1):
                    self.add("brass", swing.link(E + up * .008 + d * .045, d, h, long=.110, wide=.055, thick=.0070, n=8, sides=4), "scale chains", .5)
            if x < 0:
                rng = np.random.default_rng(40 + k)
                h = 0.0
                for r in (.235, .195, .165):  # old weights, one on the other, not quite in line
                    d = rng.uniform(-.008, .008, 2)
                    self.weight(b + [d[0], h, d[1]], r, 3, 30, 1.8)
                    h += .085
                self.tops[q["id"]] = {"top": round(float(b[1] + h) - (.02 if q["id"] == "market-east-8" else 0), 4)}  # the counterweight's modern filling goes into the uppermost weight
                mid = b + up * (h + .14)
                if q["id"] in LEAN:  # small flat pieces lean on a desk of their own and stand on its ledge
                    self.lean(b + up * h, e, *LEAN[q["id"]])
                    mid = b + up * (h + .05)
            else:
                rng = np.random.default_rng(300 + k)
                h = 0.012
                for n, r, w in ((7, .40, .135), (3, .17, .125), (1, 0, .120)):
                    for i in range(n):
                        a = TAU * (i + .5 * (n % 3)) / n + m
                        z = w * rng.uniform(.95, 1.0)
                        self.weight(b + [r * math.sin(a), h, -r * math.cos(a)], z, 0 if n == 1 else 3, 14 if n == 1 else 9)
                    h += .085
            self.more.setdefault("blocked", []).append({"what": "pan of a scale", "floor": self.Y, "high": 1.2, "poly": poly(b)})
            # one shaft of the last day falls on each pan
            self.light("shaft", "SPOT", (b + up * (4.02 - b[1]) - e * x * .45 + g * .12).tolist(), 260, (1, .78, .50), .10, (b + up * .1).tolist(), wide=30, blend=.5)
        s_ = 1 if m > 0 else -1
        p = mid + up * (3.02 - mid[1]) + e * 1.10 - g * s_ * 1.20  # below the cloths, or they catch it
        self.light("works", "SPOT", p.tolist(), 400 * self.BRIGHT.get(q["id"], 1), (1, .93, .82), .05, mid.tolist(), wide=20, blend=.7)
        p = mid + up * (2.98 - mid[1]) + e * .7 + g * s_ * 1.45
        self.light("works", "SPOT", p.tolist(), 150 * self.BRIGHT.get(q["id"], 1), (1, .84, .66), .05, mid.tolist(), wide=20, blend=.7)

    def cloths(self, s):
        """Thin dyed cloth slung low between the scales, in folds; where there is none, the last day falls through."""
        rng = np.random.default_rng(11 + s)
        for k in range(1, N, 2):
            a = s * np.radians(A0 + (k + np.linspace(.04, .96, 11)) * STEP)
            t = np.linspace(-1, 1, 11)
            for j, (r0, r1) in enumerate(((12.5, 14.6), (15.0, 17.4))):
                if (k + 3 * j) % 8 == 7:
                    continue
                dye = ("indigo", "madder", "turmeric", "indigo", "turmeric", "madder", "indigo")[(k // 2 + 2 * j + (s < 0)) % 7]
                sag = rng.uniform(.55, .80)
                u = np.linspace(0, 1, 25)
                shift = rng.uniform(0, TAU)
                r = r0 + (r1 - r0) * u + .05 * np.sin(u * TAU * 3 + shift)
                fold = .055 * np.sin(u * TAU * 6 + shift) + .030 * np.sin(u * TAU * 11 + 2 * shift)
                y = 3.93 - sag * (1 - np.abs(t) ** 2)[:, None] + fold[None] * (.35 + .65 * np.abs(t))[:, None] + .10 * (np.abs(u - .5) * 2)[None] ** 3 * (1 - t[:, None] ** 2)
                xz = polar(np.repeat(r[None], 11, 0), np.repeat(a[:, None], 25, 1))
                P = np.stack([xz[..., 0], y, xz[..., 1]], -1)
                along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, 12], axis=0), axis=1))]
                T = np.stack([np.repeat((u * 1.92 * 1.25)[None], 11, 0), np.repeat(along[:, None], 25, 1) + k * .37], -1)
                self.add(dye, smooth_grid(P, T, P.mean((0, 1)) - [0, 30, 0]), "cloths", .74)
            for q in (0, 1):
                g = s * rad(A0 + (k + (.03, .97)[q]) * STEP)
                L = np.array([[*polar(np.array(r_), g)] for r_ in np.linspace(12.0, 18.9, 5)])
                self.add("steel", swing.tube(np.stack([L[:, 0], np.full(5, 3.945), L[:, 1]], 1), .008, 4), "awning stays", .3)
            m = s * rad(A0 + (k + .5) * STEP)
            for r_, w in ((13.6, 26), (16.4, 34)):
                p = polar(r_, m)
                self.light("cloth", "AREA", [p[0], 2.95, p[1]], w, (1, .62, .34), [2.2, 2.2], [p[0], 0, p[1]], 175)
                self.light("beneath", "AREA", [p[0], 2.30, p[1]], 16, (1, .70, .42), [2.0, 1.8], [p[0], 9, p[1]], 170)  # the lamps of the booths under the cloth
        for k in range(0, N, 2):  # patches of the last day on the floor between them
            for r_, w in ((15.6, 240),):
                g = s * rad(A0 + (k + .15) * STEP)
                p, q = polar(r_ + .9, g), polar(r_ - .3, g + s * .06)
                self.light("patch", "SPOT", [p[0], 4.02, p[1]], w * 2.2, (1, .74, .44), .03, [q[0], 0, q[1]], wide=24, blend=.25)
            g = s * rad(A0 + (k + .5) * STEP)
            for r_, w in ((13.7, 22), (16.8, 30)):  # the last light in the open bays, broad
                p = polar(r_, g)
                self.light("lane", "AREA", [p[0], 3.95, p[1]], w, (1, .70, .42), [2.4, 1.8], [p[0], 0, p[1]], 175)

    def row(self, s):
        """On the bench along the shaft lies the whole set: every weight a little heavier than the last, from a thimble to more than a man lifts."""
        n = 18
        at, R = [], .016 * (.170 / .016) ** np.linspace(0, 1, n)
        room = np.cumsum(2 * R + .10)
        a = np.radians(A0 + 3 + (A1 - A0 - 6) * (room - R) / room[-1])
        for i, (g, r_) in enumerate(zip(a, R)):
            p = polar(12.12, s * g)
            self.weight((p[0], .44, p[1]), float(r_), 2, 8 if r_ < .045 else 18)

    def stands_(self):
        for i, q in enumerate(stands(ID)):
            if math.hypot(q["x"], q["z"]) < 18.3:
                self.hanging(q, i)
                continue
            w, h = .72, .92
            m = math.atan2(q["x"], -q["z"])
            c = (q["x"], 0, q["z"])
            niche = math.hypot(q["x"], q["z"]) < 19
            if niche:
                h = 1.0
            if not niche:
              self.add("drawers", [v for v in box((c[0], .08, c[2]), (w, h - .13, w), m)[:4]], "stands", 1.2)
            if not niche:
              self.add("blue", box(c, (w - .06, .09, w - .06), m)[:4], "stands", .6)
            if not niche:
              self.add("steel", box((c[0], h - .05, c[2]), (w + .05, .05, w + .05), m), "stands", 1.2)
            if niche:  # a low block on the sill, so that the work stands forward and free
                work = NAMED.get(q["id"], {}).get("work")
                key = work == "11e31180"
                small = work == "eb4366bd"  # a head as high as a hand stands on a slim dark post of its own; the modern mount below it goes into the post
                b, t = (.24, .045) if key else (.12, .19) if small else (.32, .085)
                if q["id"] in CASES:
                    big = any(v.get("scale", 1) > 1 for v in CASES[q["id"]])
                    self.case(q["id"], c, m, h, .46, .40 if big else .13)
                    f, g = np.array([math.sin(m), -math.cos(m)]), np.array([math.cos(m), math.sin(m)]) * (1 if m > 0 else -1)
                    p = np.array([q["x"], q["z"]]) - f * 1.35 - g * 1.0
                    self.light("works", "SPOT", [p[0], 2.75, p[1]], 330, (1, .92, .80), .05, [q["x"], h + (.16 if big else .02), q["z"]], wide=20, blend=.7)
                    if q["id"] in ("market-east-4", "market-east-6"):  # polished silver shows only what it mirrors: a broad lamp where the eye meets it in the coin
                        p = np.array([q["x"], q["z"]]) - f * 1.9
                        self.light("works", "SPOT", [p[0], h + 1.07, p[1]], 60, (1, .96, .90), .30, [q["x"], h + .10, q["z"]], wide=16, blend=.8)
                    continue
                self.add("blue", box((c[0], h, c[2]), (b, t, .17 if key else .12 if small else .24), m), "holders", 1)
                h += t
                if key:  # the key lies level on two forks
                    e_, o_ = np.array([math.cos(m), 0, math.sin(m)]), np.array([math.sin(m), 0, -math.cos(m)])
                    for x in (-.045, .045):
                        a = np.array([c[0], h, c[2]]) + e_ * x
                        self.add("steel", swing.tube(np.array([a, a + [0, .150, 0]]), .004, 8), "holders", 1)
                        for y in (-1, 1):
                            self.add("steel", swing.tube(np.array([a + [0, .146, 0], a + [0, .150, 0] + o_ * y * .013, a + [0, .166, 0] + o_ * y * .015]), .0025, 6), "holders", 1)
                    h += .152
            if q["id"] in CASES:  # the last booth on each side has room for one more case on its chest of drawers
                self.case(q["id"], c, m, h, .46, .13)
                if q["id"] == "market-east-7":  # a small block under the front rim of the seal, so that its face looks up
                    self.add("brass", box((c[0] - math.sin(m) * .036, h + .008, c[2] + math.cos(m) * .036), (.034, .015, .010), m), "cases", 1.2)
            else:
                self.tops[q["id"]] = {"top": h}
            f, g = np.array([math.sin(m), -math.cos(m)]), np.array([math.cos(m), math.sin(m)]) * (1 if m > 0 else -1)
            p = np.array([q["x"], q["z"]]) - f * 1.35 - g * 1.0
            self.light("works", "SPOT", [p[0], 2.95, p[1]], 380 * self.BRIGHT.get(q["id"], 1), (1, .92, .80), .05, [q["x"], h + (.26 if q["id"] == "market-west-13" else .05 if q["id"] == "market-west-2" else .12), q["z"]], wide=30 if q["id"] == "market-west-13" else 20, blend=.7)

    def plain(self):
        out = super().plain()
        for q in stands(ID):
            m = math.atan2(q["x"], -q["z"])
            told = lambda v: {"file": v["id"], "pose": v["pose"], "shift": v["shift"], **({"scale": v["scale"]} if "scale" in v else {})}
            if q["id"] in CASES:
                self.tops[q["id"]]["works"] = [told(v) for v in CASES[q["id"]] if "scale" not in v]
                self.tops[q["id"]].update({"large": told(v) for v in CASES[q["id"]] if "scale" in v})
            for v in CASES.get(q["id"], []):
                out.append(dict(v, x=q["x"], y=self.tops[q["id"]]["top"], z=q["z"], turn=-math.degrees(m)))
        return out

    def build(self):
        for s in (1, -1):
            for k in range(N):
                (self.wares if k % 2 else self.booth)(s, k)
            self.posts(s)
            self.inner(s)
            self.floor(s)
            self.cloths(s)
            self.row(s)
            self.roof(s * np.radians(np.linspace(A0 - .3, A1 + .3, 53)), RI - .06, BACK + .06)
            for k in range(1, 12, 2):
                a = s * rad(A0 + (k + .5) * STEP)
                for r, q in ((17.0, 55), (14.6, 40)):
                    p, t = polar(r + .85, a), polar(r - 1.2, a)
                    self.light("slits", "AREA", [p[0], 4.30, p[1]], q, (.62, .80, 1.0), [3.2, .16], [t[0], 1.2, t[1]], 150)
            for a, b in ((A0 + 4, A0), (A1 - 4, A1)):
                for r in (15.2, 19.6):
                    p, q = polar(r, s * rad(a)), polar(r, s * rad(b))
                    self.light("ends", "AREA", [p[0], 3.7, p[1]], 50, (1, .84, .62), [.3, 1.6], [q[0], 1.2, q[1]], 165)
        for south in (0, 1):
            hall(self, south, vault, EDGE, OUT_AT[ID], LOOK, PLINTH)
            self.gate_lamp(south)
            a = np.pi * south
            for r in (13.2, 19.6):
                p = polar(r, a)
                self.light("slits", "AREA", [p[0], 4.42, p[1]], 90, (.62, .80, 1.0), [3.4, .3], [p[0], 0, p[1]], 160)
                self.light("hall", "AREA", [p[0], 3.95, p[1]], 75, (1, .84, .62), [2.6, .8], [p[0], 0, p[1]], 175)
        self.stands_()
        hull = {"axis": [0, 0], "profile": [[r, round(self.Y + y, 3)] for r, y in [[21.8, 0], [21.8, 4.4], [11.9, 4.5]]]}  # heights of the museum, not of the floor
        Y = self.Y
        caps = [{"file": f"cap-{i + 1}.npy", "at": at} for i, at in enumerate(([15.41, Y + 1.8, 1.62], [-15.41, Y + 1.8, 1.62], [0, Y + 1.8, -16.4]))]
        self.more["expose"] = 0
        self.more["polished"] = {"skins": [f"{ID}-floor", f"{ID}-gutter"], "y": Y}  # what the mirror of the floor lies on
        if json.loads((HERE / "../rooms/market/job.json").read_text(encoding="utf-8")).get("quiet"):  # a drawing with the lamps the page gets
            quiet(self.lights)
        return self.finish(hull, caps, self.plain() + self.trial)


def build():
    return Market().build()


if __name__ == "__main__":
    build()
