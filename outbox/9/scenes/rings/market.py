"""Market: a lane of metal sellers. Seven open booths a side, six closed shops between them."""
from lib import *
from rooms import grid, moved, ring

ID = "market"
N, STEP = 13, (A1 - A0) / 13
RI, FRONT, BACK, EDGE = 11.9, 18.9, 21.8, PLAN["lay"][ID]["edge"]
PLINTH = [(.10, -.02), (.10, .26), (.075, .30), (-.02, .32)]
LOOK = dict(floor="floor", wall="cream", reveal="blue", trim="steel", plinth="blue")


SMALL_WORKS = json.loads((HERE / "works.json").read_text(encoding="utf-8"))[ID]


def vault(r):
    return np.full(np.shape(r), 4.5) if np.ndim(r) else 4.5


TALL = .43  # metres: the brass frame over a coin shown ten times enlarged, upright behind the real ones
STAND = {q["id"]: q for q in stands(ID)}
ENLARGED = {f"market-{q}": v for q, v in {"east-11": .266, "east-12": .321, "east-13": .171, "west-8": .244, "west-9": .129, "west-10": .249, "west-11": .221, "west-12": .177, "west-13": .152}.items()}  # metres across


class Market(Ring):
    COARSE = .045
    SMALL = (*Ring.SMALL, "cases")
    end = BACK

    def __init__(self):
        super().__init__(ID)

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
        self.add("cream", swept(back, np.array([(0, -.02), (0, 4.55)]), np.linspace(0, L, 9)), "booth back")
        for a, q in ((a0, 1), (a1, -1)):
            if (k == 0 and q > 0) or (k == 12 and q < 0):
                continue
            r = np.linspace(FRONT - .02, BACK + .06, 9)
            side = Line(polar(r, np.full(9, s * rad(a))), polar(20.4, s * rad(mid)))
            self.add("cream", swept(side, np.array([(0, -.02), (0, 4.55)]), side.s), "booth side")
            for p in runs(PLINTH):
                self.add("blue", swept(side, p, np.linspace(.1, side.L, 3)), "plinth", .6)
            for y in (1.62, 2.12):
                self.add("blue", slab(side, .75, side.L - .1, y, y + .028, 0, .24, 2), "side shelves", .7)
                if y > 2:
                    # above them, pans on a rail, small to large
                    self.add("steel", self.rod(side, .55, side.L - .15, 3.42, .10, .012, 3), "hook rail", .5)
                    f = side.face(1.0)
                    for i in range(5):
                        h = .10 + .022 * i
                        p = side.put(np.array(.75 + .44 * i), 3.40 - .12 - 2 * h, np.array(.10))
                        self.add(("steel", "brass")[(seven + i) % 2 if q > 0 else 0], self.pan(p, h, math.atan2(f[0], -f[1])), "hung pans", .5)
                        self.add("steel", turned([(.005, 2 * h - .01), (.005, 2 * h + .14)], 4, tuple(p)), "hooks", .3)
                if y < 2 and (seven + (q > 0)) % 2 and not great:
                    # bars of iron laid up against the wall
                    f = side.face(1.0)
                    m = math.atan2(f[0], -f[1])
                    for i, (d, h) in enumerate(((.17, 0), (.27, 0), (.37, 0), (.22, .085), (.32, .085), (.27, .17))):
                        c0 = side.put(np.array(1.30 + .05 * ((i * 3) % 4)), h + .001 * i, np.array(d + .006 * i))
                        self.add("steel", box(tuple(c0), (1.35, .082, .088), m), "bars", .6)
                if y > 2:
                    # bowls set one in the other
                    for i, x in enumerate((1.05, 1.42, 1.80)):
                        R = (.13, .105, .12)[(i + seven) % 3]
                        p = side.put(np.array(x), y + .028, np.array(.12))
                        for j in range(top_ := 3 + (i + seven) % 2):
                            q_ = [(0, 0), (R * .40, 0), (R * .80, .32 * R), (R, .75 * R), (R * .965, .75 * R), (R * .74, .36 * R), (0, .10 * R)][0 if j == 0 else 2:6 if j == top_ - 1 else 5]
                            self.add(("brass", "tin")[(i + seven + (q > 0)) % 2], turned(q_, 11, (p[0], p[1] + j * .034, p[2]), size=R), "bowls", .6)
                # weights in a row, each half as heavy as the last
                kind = (seven + (q > 0) + (y > 2)) % 3
                x, z = .92, .060
                for i in range(6 if kind < 2 and y < 2 else 0):
                    p = side.put(np.array(x), y + .028, np.array(.12))
                    w = [(z * .86, 0), (z, z * .25), (z * .92, z * 1.35), (z * .34, z * 1.62), (z * .34, z * 1.85), (z * .50, z * 2.05), (z * .30, z * 2.35), (0, z * 2.40)] if kind == 0 else [(z, 0), (z, z * .85), (0, z * .85)]
                    self.add("brass" if kind == 0 else "steel", turned(w, 9, tuple(p), size=z * .62), "weights", .5)
                    x += z * 1.75 + .055
                    z *= .82
        # counter with drawers
        x0, x1 = .14, L - .14
        self.add("drawers", swept(back, np.array([(.62, .10), (.62, .90)]), np.linspace(x0, x1, 7), v0=0), "drawers", 1)
        self.add("blue", swept(back, np.array([(.55, -.02), (.55, .12)]), np.linspace(x0, x1, 7)), "plinth", .5)
        for q in runs([(.60, .885), (.665, .885), (.685, .90), (.685, .925), (.665, .94), (-.02, .94)]):
            self.add("steel", swept(back, q, np.linspace(x0 - .1, x1 + .1, 7)), "counter", 1)
        # the wall behind: pigeon holes on the counter's side of the ring, plates and hooks on the other
        if s > 0 or seven % 3 == 1:
            self.holes(back, .40, L - .40, seven * 2 + (s < 0))
            for y0, y1, d in ((1.28, 1.345, .24), (2.535, 2.61, .24)):
                self.add("blue", slab(back, .34, L - .34, y0, y1, -.01, d, 7), "pigeon hole rims", .6)
            for x in (.34, L - .40):
                self.add("blue", slab(back, x + .008, x + .050, 1.335, 2.545, -.01, .228, 2, ("front", "left", "right")), "pigeon hole rims", .6)
        else:
            self.add("steel", self.rod(back, .5, L - .5, 2.52, .32, .016), "hook rail", .5)
            for x in np.linspace(.8, L - .8, 5):
                h = .13 + .05 * ((seven + int(x * 10)) % 3)
                p = back.put(np.array(x), 2.50 - .22 - 2 * h, np.array(.32))
                m = math.atan2(back.face(x)[0], -back.face(x)[1])
                self.add("steel", self.pan(p, h, m), "hung pans", .6)
                self.add("steel", turned([(.005, 2 * h - .01), (.005, 2 * h + .22)], 4, tuple(p)), "hooks", .3)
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
        g, h = front.at(front.L / 2, 1.9), front.at(front.L / 2, .30)
        self.light("goods", "AREA", [g[0], 3.95, g[1]], 60, (1, .88, .72), [front.L * .7, .06], [h[0], 2.4, h[1]], 110)
        if s < 0 or great:
            c = polar(20.2 if great else 21.12, s * rad(mid))
            m = s * rad(mid)
            self.balance((c[0], 0, c[1]), m, 1.0 if great else .42, 3.56 if great else 2.62, great)

    def goods(self, front, n, great):
        """Pots, ladles, sieves, trays and bells on hooks along a rail before the booth, above the heads."""
        L, y, d = front.L, 2.72, .30
        parts = [(.10, 1.15), (L - 1.15, L - .10)] if great else [(.10, L - .10)]
        rng = np.random.default_rng(70 + n)
        for a, b in parts:
            self.add("steel", self.rod(front, a, b, y, d, .011, 7), "goods rail", .5)
            for u in (a + .02, b - .02):
                self.stick(front.put(np.array(u), y, np.array(d)), front.put(np.array(u), y + .30, np.array(-.02)), .009)
            u, k = a + .22, n
            while u < b - .16:
                kind = ("pot", "ladle", "tray", "bell", "ladle", "sieve", "pot", "tray")[k % 8]
                skin = ("brass", "tin", "brass", "brass", "tin", "tin", "tin", "brass")[(k + n) % 8]
                w = {"pot": .30, "ladle": .17, "tray": .34, "bell": .22, "sieve": .26}[kind]
                p = front.put(np.array(u), y, np.array(d))
                f = front.face(u)
                self.hung(kind, skin, p, math.atan2(f[0], -f[1]) + rng.uniform(-.35, .35), rng.uniform(.88, 1.1))
                u += w + rng.uniform(.02, .10)
                k += 1

    def stick(self, a, b, r, skin="steel", n=5, name="goods hooks"):
        M = relief.tube(np.linspace(a, b, 2), r, n)
        self.add(skin, (M[0], M[4], M[1], np.concatenate([M[3][:, [0, 1, 2]], M[3][:, [0, 2, 3]]])), name, .4)

    def hung(self, kind, skin, p, m, k):
        x, y, z = (float(v) for v in p)
        down = lambda v: p - np.array([0, v, 0])
        if kind == "pot":
            R = .115 * k
            foot = y - .13 - 2.0 * R
            q = cutdown(curve(np.array([(0, 0), (R * .45, .02 * R), (R * .92, .42 * R), (R, .85 * R), (R * .80, 1.35 * R), (R * .56, 1.58 * R), (R * .60, 1.74 * R), (R * .78, 1.86 * R)]), 3), .002)
            self.add(skin, turned(q, 14, (x, foot, z), size=R * .7), "goods, pots", .8)
            self.add(skin, turned([(R * .76, 1.85 * R), (R * .55, 1.72 * R), (R * .50, 1.56 * R), (0, 1.30 * R)], 14, (x, foot, z), size=R * .6), "goods, pots", .5)
            for s in (-1, 1):
                self.stick(np.array([x + s * R * .70 * math.cos(m), foot + 1.82 * R, z + s * R * .70 * math.sin(m)]), p, .0035, n=4)
        elif kind == "ladle":
            h, R = .30 * k, .052 * k
            self.stick(p, down(h), .0065, skin, 6, "goods, ladles")
            q = [(0, 0), (R * .55, .16 * R), (R * .92, .55 * R), (R, 1.0 * R)]
            o = (x, y - h - .9 * R, z)
            self.add(skin, turned(q, 12, o, size=R), "goods, ladles", .7)
            self.add(skin, turned([(R * .97, 1.0 * R), (R * .88, .58 * R), (R * .52, .20 * R), (0, .05 * R)], 12, o, size=R), "goods, ladles", .5)
        elif kind in ("tray", "sieve"):
            R = (.150 if kind == "tray" else .115) * k
            self.add(skin, self.pan(down(.09 + 2 * R), R, m), "goods, trays", .8)
            self.add(skin, self.pan(down(.09 + 2 * R) - .004 * np.array([math.sin(m), 0, -math.cos(m)]), R, m, True), "goods, trays", .5)
            self.stick(down(.10), p, .0035, n=4)
        else:
            R = .070 * k
            q = [(R, 0), (R * 1.04, .06 * R), (R * .82, .45 * R), (R * .66, 1.1 * R), (R * .58, 1.55 * R), (R * .34, 1.82 * R), (0, 1.90 * R)]
            o = (x, y - .12 - 1.9 * R, z)
            self.add(skin, turned(q, 14, o, size=R), "goods, bells", .9)
            self.add(skin, turned([(0, 1.70 * R), (R * .52, 1.45 * R), (R * .60, 1.0 * R), (R * .96, .0)], 14, o, size=R), "goods, bells", .4)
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
                        self.add("tin", turned([(.030, 0), (.044, .085), (.040, .085), (.028, .012), (0, .010)], 7, tuple(c), size=.04), "goods, cups", .7)
                elif q < .46:
                    skin = "brass" if rng.random() < .5 else "tin"
                    for t in range(3):
                        self.add(skin, turned([(.040, 0), (.078, .040), (.074, .040), (.036, .006)][:4 if t == 2 else 3], 8, (p[0], p[1] + .022 * t, p[2]), size=.07), "goods, small bowls", .6)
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
        t = np.linspace(0, TAU, 15)
        k = np.array([1.0, .96, .80, .35, 0])
        z = np.array([.035, .012, 0, .004, .006])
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

    def stands_(self):
        for i, q in enumerate(stands(ID)):
            big = q["r"] > .45 and math.hypot(q["x"], q["z"]) > 18
            w, h = (.72, .92) if big else (.62, .98)
            m = math.atan2(q["x"], -q["z"])
            c = (q["x"], 0, q["z"])
            self.add("drawers", [v for v in box((c[0], .08, c[2]), (w, h - .13, w), m)[:4]], "stands", 1.2)
            self.add("blue", box(c, (w - .06, .09, w - .06), m)[:4], "stands", .6)
            self.add("steel", box((c[0], h - .05, c[2]), (w + .05, .05, w + .05), m), "stands", 1.2)
            self.tops[q["id"]] = {"top": h}
            works = SMALL_WORKS.get(q["id"], [])
            if works and max(v[1] for v in works) < .063:
                wide = max(.52, sum(v[0] for v in works) + .03 * len(works) + .10)
                self.case(q["id"], c, m, h, wide, TALL - .009 if q["id"] in ENLARGED else max(.055, max(v[1] for v in works) + .03))

    def plain(self):
        """With a stand-in for each enlarged coin, and the real ones in front of it, towards the walk."""
        out = super().plain()
        for w in out:
            i = next((k for k in ENLARGED if w["id"].startswith(f"plain-{k}-")), None)
            if i:
                q = STAND[i]
                r = math.hypot(q["x"], q["z"])
                w["x"], w["z"] = w["x"] + q["x"] / r * .16, w["z"] + q["z"] / r * .16
        for i in ENLARGED:  # for a look only, job.json skips them in the bake; 2 cm behind the middle
            q = STAND[i]
            r, m = math.hypot(q["x"], q["z"]), math.atan2(q["x"], -q["z"])
            out.append(dict(id=f"plain-{i}-large", x=q["x"] - q["x"] / r * .02, y=self.tops[i]["top"], z=q["z"] - q["z"] / r * .02, size=[ENLARGED[i], ENLARGED[i], .05], turn=-math.degrees(m)))
        return out

    def trial(self, i):
        """An upright disc of tin with a relief of our own, only to judge the light in a tall case: when job.json says "trial"."""
        q, R = STAND[i], ENLARGED[i] / 2
        o = np.array([q["x"], q["z"]]) / math.hypot(q["x"], q["z"])
        p, g = np.meshgrid(np.r_[np.linspace(1e-4, R * .97, 90), R, R], np.linspace(0, TAU, 361), indexing="ij")
        k = p / R
        petals = np.clip(1.1 - np.abs(k - .36) / .34, 0, 1) ** .6 * np.abs(np.cos(4 * g)) ** .7
        h = .012 * petals + .004 * petals * np.cos(56 * g) * np.clip(k * 3 - .4, 0, 1) + .010 * np.exp(-(k / .13) ** 4)
        h += .006 * np.exp(-((k - .86) / .045) ** 2) * np.clip(np.cos(44 * g) * 1.6 + .4, 0, 1) + .005 * np.exp(-((k - .955) / .02) ** 2)
        h[-1] = -.02
        u, v = p * np.cos(g), p * np.sin(g)
        a = math.radians(15)
        y, z = R + v * math.cos(a) + h * math.sin(a), -.02 - v * math.sin(a) + h * math.cos(a)
        P = np.stack([q["x"] + o[0] * z - o[1] * u, self.tops[i]["top"] + .012 + y - R * (1 - math.cos(a)), q["z"] + o[1] * z + o[0] * u], -1)
        self.add("tin", smooth_grid(P, np.stack([u, v], -1), P.mean((0, 1)) + np.array([o[0], .2, o[1]])), "trial coin", .3)

    def build(self):
        for s in (1, -1):
            for k in range(N):
                (self.shop if k % 2 else self.booth)(s, k)
            self.posts(s)
            self.inner(s)
            self.floor(s)
            self.roof(s * np.radians(np.linspace(A0 - .3, A1 + .3, 53)), RI - .06, BACK + .06)
            for k in range(1, 12, 2):
                a = s * rad(A0 + (k + .5) * STEP)
                for r, q in ((17.0, 95), (14.6, 60)):
                    p, t = polar(r + .85, a), polar(r - 1.2, a)
                    self.light("slits", "AREA", [p[0], 4.30, p[1]], q, (.62, .80, 1.0), [3.2, .16], [t[0], 1.2, t[1]], 150)
            for a, b in ((A0 + 4, A0), (A1 - 4, A1)):
                for r in (15.2, 19.6):
                    p, q = polar(r, s * rad(a)), polar(r, s * rad(b))
                    self.light("ends", "AREA", [p[0], 3.7, p[1]], 50, (1, .84, .62), [.3, 1.6], [q[0], 1.2, q[1]], 165)
        for south in (0, 1):
            hall(self, south, vault, EDGE, OUT_AT[ID], LOOK, PLINTH)
            a = np.pi * south
            for r in (13.2, 19.6):
                p = polar(r, a)
                self.light("slits", "AREA", [p[0], 4.42, p[1]], 90, (.62, .80, 1.0), [3.4, .3], [p[0], 0, p[1]], 160)
                self.light("hall", "AREA", [p[0], 3.95, p[1]], 75, (1, .84, .62), [2.6, .8], [p[0], 0, p[1]], 175)
        self.stands_()
        for i in ENLARGED:  # a thin lamp under the front bar, down upon the relief at a slant
            q, y = STAND[i], self.tops[i]["top"]
            o = np.array([q["x"], q["z"]]) / math.hypot(q["x"], q["z"])
            p, t = np.array([q["x"], q["z"]]) + o * .235, np.array([q["x"], q["z"]]) - o * .02
            self.light("case", "AREA", [p[0], y + .395, p[1]], .9, (1, .86, .66), [.44, .012], [t[0], y + .15, t[1]], 100)
        if json.loads((SCENES / "rooms" / ID / "job.json").read_text(encoding="utf-8")).get("trial"):
            self.trial("market-east-12")
        hull = {"axis": [0, 0], "profile": [[21.8, 0], [21.8, 4.4], [11.9, 4.5]]}
        Y = self.Y
        caps = [{"file": f"cap-{i + 1}.npy", "at": at} for i, at in enumerate(([17.0, Y + 1.8, 0], [-17.0, Y + 1.8, 0], [0, Y + 1.8, -16.4]))]
        return self.finish(hull, caps, self.plain())


def build():
    return Market().build()


if __name__ == "__main__":
    build()
