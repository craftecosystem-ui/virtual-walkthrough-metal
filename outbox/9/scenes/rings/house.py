"""House: a home at evening. Seven bays a side, each under half a beaten bowl."""
from lib import *
from rooms import grid, moved, ring

ID = "house"
EDGE = PLAN["lay"][ID]["edge"]
BAYS, STEP = 7, (A1 - A0) / 7
RI, RC, SPRING = 11.3, 18.62, 3.55
HEARTH = {1: "hearth", 3: "great", 5: "hearth"}
outer = lambda a: 18.7 + 3.1 * np.sqrt(np.maximum(0, 1 - ((((np.clip(a, A0, A1) - A0) / STEP) % 1.0000001 - .5) / .5) ** 2))


def vault(r):
    return 5.9 * np.minimum(1, .72 + .28 * np.maximum(0, np.sin((np.asarray(r, float) - 11.3) / 10.6 * np.pi)) ** .7)


def spaced(n):
    return .5 - .5 * np.cos(np.linspace(0, np.pi, n))


class House(Ring):
    COARSE = .07
    SMALL = (*Ring.SMALL, "landing frame", "gate frame", "ribs under", "shelf")
    def __init__(self):
        super().__init__(ID)

    def on(self, line, u, y, d, k=1.0):
        self.flame(line.put(np.array(u), y, np.array(d)), k)

    # one bay

    def bay(self, s, k):
        a0 = A0 + k * STEP
        t = spaced(33)
        a = a0 + t * STEP
        r = 18.7 + 3.1 * np.sqrt(np.maximum(0, 1 - (2 * t - 1) ** 2))
        mid = rad(a0 + STEP / 2) * s
        line = Line(polar(r, s * np.radians(a)), polar(15, mid))
        c = line.L / 2
        kind = HEARTH.get(k, "shell")
        great = kind == "great"
        w, sill, spr, apex = {"hearth": (2.10, .50, 1.55, 2.78), "great": (2.70, .50, 1.75, 3.10), "shell": (1.86, .62, 1.75, 2.86)}[kind]
        big = opening(w, spr, apex, (5, 7, 5)[k % 3], sill=sill, cx=c)
        holes, small = [big], []
        for j, x in enumerate((1.95, 3.05) if not great else (2.30, 3.25)):
            for q in (-1, 1):
                o = opening(.58, 1.62 - .08 * j, 2.02 - .10 * j, (4, 3)[(k + j) % 2], sill=1.05 + .02 * j, cx=c + q * x, tol=.008)
                holes.append(o)
                small.append(o)
        u = np.linspace(0, line.L, 30)
        box = np.array([[0, .36], [line.L, .36], [line.L, SPRING - .1], [0, SPRING - .1]])
        self.add("lime", flat(line, [box] + [shut(o) for o in holes], step=.32), "bay wall")
        for q in runs([(.17, -.02), (.17, .05), (.150, .10), (.135, .30), (.165, .34), (.165, .40), (.02, .455), (-.02, .455)]):
            self.add("bronze", swept(line, q, u), "plinth", .7)
        for q in runs([(-.02, 3.30), (.05, 3.31), (.085, 3.36), (.085, 3.42), (.16, 3.49), (.21, 3.55), (.21, 3.61), (-.05, 3.64)]):
            self.add("mould", swept(line, q, u), "cornice", .7)
        ring_ = [(-.010, -.03), (-.010, .055), (.025, .085), (.060, .085), (.085, .050), (.105, .050), (.135, .025), (.135, -.03)]
        self.add("mould", frame(line, big, ring_), "great frame", .7)
        self.add("hearth", reveal(line, big, .01, -.34 if kind != "shell" else -.10), "reveal", .7)
        if kind == "shell":
            self.add("shell", bowl(line, big, .42, 8, -.10), "shell")
            self.add("hearth", swept(line, np.array([(0, sill), (-.10, sill)]), np.linspace(big[0, 0], big[-1, 0], 6)), "shell sill", .7)
            for x in (-.62, .62):
                self.on(line, c + x, sill + .02, -.09, 1.15)
        else:
            back = big.copy()
            self.add("hearth", flat(line, [back], d=-.34, step=.4), "hearth back")
            n = 15
            g = np.linspace(-w / 2 + .03, w / 2 - .03, n)
            z = np.linspace(-.33, .04, 5)
            U, D = np.meshgrid(c + g, z)
            rng = np.random.default_rng(100 + k)
            H = sill + .10 + .10 * np.sqrt(np.maximum(0, 1 - ((U - c) / (w / 2)) ** 2)) + rng.normal(0, .010, U.shape)
            H[-1] = sill + .02
            self.add("ember", smooth_grid(line.put(U, H, D), np.stack([U, np.concatenate([np.zeros((1, n)), np.cumsum(np.hypot(np.diff(D, axis=0), np.diff(H, axis=0)), 0)])], -1), line.put(c, 9.0, np.array(0.0))), "embers")
            self.cauldron(line, c, sill, apex, great)
            lip = [(.0, -.10), (.085, -.09), (.115, -.05), (.115, .03), (.085, .07), (.02, .08), (.0, .02)]
            uu = np.linspace(c - w / 2 - .12, c + w / 2 + .12, 13)
            for q in runs(np.array(lip) + [0, sill]):
                self.add("bronze", swept(line, q, uu), "hearth lip", .8)
            p, f = line.at(c, .28), line.face(c)
            b = line.at(c, 2.2)
            self.light("hearth", "AREA", [p[0], sill + .40, p[1]], 250 if great else 165, (1, .56, .25), [w * .8, .25], [b[0], 3.4, b[1]], 130)
        for o in small:
            self.add("mould", frame(line, o, [(-.004, -.02), (-.004, .030), (.022, .044), (.050, .030), (.050, -.02)]), "small frame", .5)
            self.add("shell", bowl(line, o, .25, 4), "small shell", .7)
            self.on(line, o[:, 0].mean(), o[:, 1].min() + .02, -.05, .95)
        else_ = kind == "shell"
        if else_:
            p, q = line.at(c, -.02), line.at(c, 2.4)
            self.light("shells", "AREA", [p[0], sill + .16, p[1]], 34, (1, .70, .40), [1.3, .10], [q[0], 2.2, q[1]], 160)
        # lamps laid in the hollow of the cornice, out of sight, upon the half bowl
        for x in (-.30, 0, .30):
            p, q = line.at(c + x * line.L, .15), line.at(c + x * line.L * .8, .75)
            self.light("cove", "AREA", [p[0], 3.70, p[1]], 34, (1, .76, .50), [line.L * .28, .08], [q[0], 5.6, q[1]], 165)
        # light upon the wall and the floor of the bay, whiter than the fires, from behind the arch
        p, q = polar(RC - .5, mid), line.at(c, 0)
        self.light("wash", "AREA", [p[0], 4.55, p[1]], 120, (1, .87, .70), [2.6, .5], [q[0], 1.1, q[1]], 150)
        # half a bowl over the bay
        v = np.linspace(0, np.pi / 2, 13)[:, None]
        rr, h = RC + (r[None] - RC) * np.cos(v), 2.02 * np.sqrt(np.maximum(0, 1 - (2 * t - 1) ** 2))[None] * np.sin(v)
        xz = polar(rr, s * np.radians(a)[None])
        P = np.stack([xz[..., 0], SPRING + .02 + h, xz[..., 1]], -1)
        o = polar(RC, mid)
        O = np.array([o[0], SPRING, o[1]])
        e = unit(P - O)
        out = np.array([math.sin(mid), 0, -math.cos(mid)])
        side = np.array([math.cos(mid), 0, math.sin(mid)])
        x, y, z = e @ side, e[..., 1], e @ out
        far = np.arccos(np.clip(z, -1, 1))
        way = np.maximum(np.hypot(x, y), 1e-9)
        T = np.stack([x / way, y / way], -1) * far[..., None] * 2.75
        self.add("scale", smooth_grid(P[:, 1:-1], T[:, 1:-1], O + [0, .8, 0]), "half bowl", 1)
        # the arch before it and the wall above
        arc = Line(polar(np.full(41, RC), s * np.radians(a0 + np.linspace(0, 1, 41) * STEP)), polar(15, mid))
        q = np.stack([t * arc.L, SPRING + .02 + 2.02 * np.sqrt(np.maximum(0, 1 - (2 * t - 1) ** 2))], 1)
        top = float(vault(RC)) + .06
        n = 13
        up = np.stack([np.linspace(arc.L, 0, n), np.full(n, top)], 1)
        self.add("lime", flat(arc, [np.concatenate([q + [0, .02], up])], step=.4), "wall above the arch")
        self.add("mould", frame(arc, q[1:-1], [(-.05, -.10), (-.05, .05), (-.02, .085), (.03, .085), (.055, .05), (.10, .05), (.125, .02), (.125, -.02)]), "arch", .8)
        self.bowls(s, k, a0)

    def bowls(self, s, k, a0):
        rng = np.random.default_rng(40 + k + (0 if s > 0 else 20))
        for j, (f, r) in enumerate(((.16, 14.4), (.40, 16.9), (.63, 13.6), (.86, 16.2), (.52, 15.2))):
            a = s * rad(a0 + (f + rng.uniform(-.05, .05)) * STEP)
            r = r + rng.uniform(-.3, .3)
            R = (.52, .36, .44, .30, .62)[(j + k) % 5]
            y = float(vault(r)) - (1.15, 1.75, 1.45, 2.05, 1.30)[(j * 2 + k) % 5]
            self.hang(polar(r, a), r, R, y, j % 2 == 0)

    def hang(self, p, r, R, y, lamp, power=48):
        q = np.array([(R, 0), (R + .012, .012), (R * .985, .05), (R * .93, .32 * R), (R * .74, .60 * R), (R * .42, .80 * R), (.03, .87 * R)])
        self.add("pot", turned(q, 15, (p[0], y, p[1]), size=R * .8), "hung bowls", .5)
        q = np.array([(.028, .85 * R), (R * .41, .785 * R), (R * .725, .585 * R), (R * .91, .31 * R), (R * .965, .05), (R, 0)])
        self.add("pot", turned(q, 15, (p[0], y, p[1]), size=R * .8), "hung bowls, inside", .5)
        q = np.array([(.012, .84 * R), (.012, float(vault(r)) - y + .02)])
        self.add("bronze", turned(q, 5, (p[0], y, p[1])), "hangers", .3)
        if lamp:
            q = np.array([(.0, .02 * R), (.045, .02 * R + .006), (.062, .02 * R + .035), (.056, .02 * R + .036), (0, .02 * R + .022)])
            self.add("bronze", turned(q, 8, (p[0], y + .06, p[1])), "lamp cups", .3)
            self.flame((p[0], y + .06 + .02 * R + .03, p[1]), 1.5)
            self.light("bowls", "POINT", [p[0], y + .16, p[1]], power, (1, .78, .52), .05, dark=True)

    def cauldron(self, line, c, sill, apex, great):
        """The pot over the fire, on its chain."""
        R = .30 if great else .24
        p = line.put(np.array(c), sill + .34, np.array(-.06))
        q = cutdown(curve(np.array([(0, 0), (R * .12, .002), (R * .45, .02 * R), (R * .82, .22 * R), (R, .62 * R), (R * .97, 1.0 * R), (R * .86, 1.24 * R), (R * .84, 1.30 * R), (R * .96, 1.40 * R), (R * .97, 1.44 * R), (R * .86, 1.43 * R), (R * .78, 1.28 * R)]), 3), .004)
        self.add("bronze", turned(q, 18, tuple(p), size=R * .8), "cauldrons", .8)
        self.add("bronze", turned([(R * .80, 1.27 * R), (0, 1.25 * R)], 18, tuple(p), size=R * .8), "cauldrons", .5)
        f = line.face(c)
        e = np.array([f[1], 0, -f[0]])
        t = np.linspace(0, np.pi, 9)
        arc = p + e * (R * .93 * np.cos(t))[:, None] + np.array([0, 1.0, 0]) * (1.38 * R + .95 * R * np.sin(t))[:, None]
        top = p + [0, 2.33 * R, 0]
        for w, z in ((arc, .011), (np.array([top, (top + p + [0, apex - sill - .34, 0]) / 2, p + [0, apex - sill - .34, 0]]), .012)):
            M = relief.tube(w, z, 5)
            self.add("bronze", (M[0], M[4], M[1], np.concatenate([M[3][:, [0, 1, 2]], M[3][:, [0, 2, 3]]])), "cauldrons", .3)

    # pillars of stacked pots between the bays

    def pillars(self, s):
        pot = lambda y, r, h: [(r * .50, y), (r * .62, y + h * .04), (r * .56, y + h * .10), (r * .80, y + h * .24), (r, y + h * .48), (r * .93, y + h * .66), (r * .66, y + h * .82), (r * .52, y + h * .88), (r * .66, y + h * .95), (r * .66, y + h)]
        q = [(.46, 0), (.46, .10), (.40, .16), (.38, .40), (.44, .46), (.44, .52)]
        y = .52
        for r, h in ((.40, .74), (.37, .68), (.34, .62), (.31, .56)):
            q += pot(y, r, h)
            y += h
        q += [(.30, 3.14), (.34, 3.22), (.46, 3.34), (.50, 3.46), (.50, 3.62), (.30, 3.70)]
        q = np.array(q)
        lower = cutdown(np.concatenate([curve(p, 3) if len(p) > 2 else p for p in runs(q, 60)]), .008)
        for k in range(BAYS + 1):
            a = rad(A0 + k * STEP)
            if k in (0, BAYS):
                a += (.4 if k == 0 else -.4) / 18.9
            p = polar(18.86, s * a)
            m = math.atan2(-p[0], p[1])
            self.add("pot", turned(lower, 12, (p[0], 0, p[1]), size=.31, a0=m - rad(118), a1=m + rad(118)), "pillars", .6)

    # the wall towards the shaft: the shaft's own screens with the dusk behind them

    def inner(self, s):
        lamp = sorted(math.degrees(math.atan2(q["x"], -q["z"])) for q in PLAN["stands"] if q["room"] == "lamp-east" and q.get("sacred"))
        pitch = lamp[1] - lamp[0]
        ribs = [z - pitch / 2 for z in lamp] + [lamp[-1] + pitch / 2]
        high = float(vault(RI)) + .05
        n = 61
        line = Line(polar(np.full(n, RI), s * np.radians(np.linspace(A0 - .3, A1 + .3, n))), polar(np.full(n - 1, 15), s * np.radians(np.linspace(A0, A1, n - 1))))
        U = lambda a: rad(a - A0 + .3) * RI
        u = np.linspace(0, line.L, n)
        for q in runs([(.20, -.02), (.20, .06), (.175, .11), (.165, .40), (.20, .45), (.20, .52), (.0, .56)]):
            self.add("bronze", swept(line, q, u), "inner plinth", .7)
        for q in runs([(-.02, .92), (.05, .93), (.10, .99), (.27, 1.02), (.29, 1.035), (.29, 1.07), (.27, 1.085), (-.02, 1.09)]):
            self.add("bronze", swept(line, q, u), "shelf", .8)
        self.add("lime", swept(line, np.array([(0, .5), (0, .95)]), u), "wall under the shelf")
        self.add("lime", swept(line, np.array([(0, 3.52), (0, high)]), u), "wall over the screens")
        for q in runs([(-.05, 3.42), (.05, 3.43), (.09, 3.50), (.09, 3.56), (.15, 3.62), (.15, 3.68), (-.02, 3.70)]):
            self.add("mould", swept(line, q, u), "inner cornice", .7)
        for i, (a, b) in enumerate(zip(ribs[:-1], ribs[1:])):
            a, b = U(max(a, A0)), U(min(b, A1))
            if b - a < .5:
                continue
            x0, x1 = a + .15, b - .15
            w = np.linspace(x0, x1, 5)
            m = swept(line, np.array([(-.06, 1.05), (-.06, 3.46)]), w, v0=1.05)
            m[2][:, 0] -= (x0 + x1) / 2
            self.add("lattice", m, "screens", .8)
            p, q = line.at((x0 + x1) / 2, .02), line.at((x0 + x1) / 2, 3)
            self.light("dusk", "AREA", [p[0], 2.25, p[1]], 26, (.62, .74, 1.0), [x1 - x0 - .2, 2.0], [q[0], 1.6, q[1]], 160)
            o = np.array([(x0, 1.05), (x0, 3.46), (x1, 3.46), (x1, 1.05)])
            self.add("lime", flat(line, [np.array([(a, 1.05), (x0 + .02, 1.05), (x0 + .02, 3.5), (a, 3.5)])]), "beside the screens")
            self.add("lime", flat(line, [np.array([(x1 - .02, 1.05), (b, 1.05), (b, 3.5), (x1 - .02, 3.5)])]), "beside the screens")
            for g in range(3):
                x = a + (b - a) * (g + .5) / 3
                self.add("pot", turned([(.036, 0), (.030, .012), (.045, .020), (.062, .034), (.066, .040), (.058, .040), (.02, .028)], 7, tuple(line.put(np.array(x), 1.085, np.array(.17)))), "shelf lamps", .4)
                self.on(line, x, 1.085 + .034, .17, 1.2)
        for a in ribs:
            if not A0 + 1 < a < A1 - 1:
                continue
            p = line.at(U(a), .02)
            m = math.atan2(p[0], -p[1])
            q = cutdown(np.array([(.105, .5), (.105, .92), (.07, 1.09), (.10, 1.14), (.075, 1.20), (.066, 1.6), (.066, 2.2), (.10, 2.25), (.066, 2.30), (.066, 3.1), (.09, 3.2), (.12, 3.34), (.12, 3.45)]), .003)
            self.add("pot", turned(q, 8, (p[0], 0, p[1]), size=.075, a0=m - rad(95), a1=m + rad(95)), "inner posts", .5)

    def ends(self, s):
        """The walls between the halls and the bays, with a door through each."""
        for south in (0, 1):
            f = lambda a: s * rad(180 - a if south else a)
            p = next(d for d in PLAN["doors"] if d["a"] == f"house-hall-{'south' if south else 'north'}" and d["b"] == ("house-east" if s > 0 else "house-west"))
            mid = float(np.hypot(*p["p"]))
            r = np.linspace(11.2, 18.9, 25)
            one = Line(polar(r, np.full(25, f(A0))), polar(15, f(40)))
            r2 = np.linspace(11.2, 22.0, 33)
            two = Line(polar(r2, np.full(33, f(11))), polar(15, f(0)))
            for line, rr, name in ((one, r, "end wall"), (two, r2, "hall side")):
                o = opening(3.0, 2.55, 3.42, 7, cx=mid - 11.2)
                o = np.concatenate([[[o[0, 0], .0]], o, [[o[-1, 0], .0]]])
                o = o[np.r_[True, np.hypot(*np.diff(o, axis=0).T) > 1e-6]]
                top = np.stack([(rr - 11.2)[::-1], vault(np.maximum(rr, 11.3))[::-1] + .06], 1)
                self.add("lime", flat(line, [np.concatenate([[[0, -.02]], [[mid - 11.2 - 1.5, -.02]], o[::-1] if o[0, 0] > o[-1, 0] else o, [[mid - 11.2 + 1.5, -.02]], [[line.L, -.02]], top])], step=.35), name)
                self.add("mould", frame(line, o, [(-.01, -.03), (-.01, .06), (.03, .095), (.075, .095), (.10, .055), (.14, .055), (.175, .02), (.175, -.03)]), "door frame", .8)
                for a, b in ((0, mid - 11.2 - 1.66), (mid - 11.2 + 1.66, line.L)):
                    for q in runs([(.17, -.02), (.17, .05), (.150, .10), (.135, .30), (.165, .34), (.165, .40), (.0, .455)]):
                        self.add("bronze", swept(line, q, np.linspace(a, b, 6)), "plinth", .7)
            q = opening(3.0, 2.55, 3.42, 7, cx=0)
            xz = lambda x, a: polar(mid + x, np.full(np.shape(x), f(a)))
            A, B = xz(q[:, 0], A0 + .15), xz(q[:, 0], 10.85)
            P = np.stack([np.stack([A[:, 0], q[:, 1], A[:, 1]], -1), np.stack([B[:, 0], q[:, 1], B[:, 1]], -1)])
            P[:, [0, -1], 1] = -.02
            c = xz(np.array([0.0]), 12.2)[0]
            sl = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
            self.add("bronze", smooth_grid(P, np.stack([np.repeat(sl[None], 2, 0), np.repeat([[0], [.7]], len(q), 1)], -1), np.array([c[0], 1.5, c[1]])), "door reveal")

    def floor(self, s):
        t = np.concatenate([(k + spaced(13)[:-1]) for k in range(BAYS)] + [[BAYS]])
        a = np.radians(A0 + t / BAYS * (A1 - A0))
        o = 18.7 + 3.1 * np.sqrt(np.maximum(0, 1 - (2 * (t % 1) - 1) ** 2))
        for skin, rs in (("floor", [np.full(len(t), 11.2), np.full(len(t), 14.05)]), ("strip", [np.full(len(t), 14.05), np.full(len(t), 14.17)]), ("floor", [np.full(len(t), 14.17), np.full(len(t), 18.42)]), ("strip", [np.full(len(t), 18.42), np.full(len(t), 18.54)]), ("floor", [np.full(len(t), 18.54), np.maximum(o + .06, 18.6)])):
            r = np.stack(rs)
            xz = polar(r, s * a[None])
            P = np.stack([xz[..., 0], np.zeros(r.shape), xz[..., 1]], -1)
            N = np.zeros_like(P)
            N[..., 1] = 1
            T = np.stack([np.repeat(a[None] * 16 * s, 2, 0), r], -1) if skin == "strip" else np.stack([P[..., 0], -P[..., 2]], -1)
            m = grid(P, N, T)
            self.add(skin, m, "floor", chart="plan", L=np.stack([m[0][:, 0], -m[0][:, 2]], 1))

    def ceiling(self, s):
        r = np.linspace(RI - .06, RC + .06, 15)
        q = np.stack([r, vault(r)], 1)[::-1]
        a = np.linspace(rad(A0 - .4), rad(A1 + .4), 85) * s
        P, N, T = ring(q, 84, a[0], a[-1], 15.0)
        if N[..., 1].mean() > 0:
            N = -N
        T[..., 0] *= 1
        for i in range(0, 84, 28):
            k = np.s_[:, i:i + 29]
            self.add("roof", grid(P[k], N[k], T[k]), "ceiling")
        for i in range(0, 84, 12):
            b = a[i] + s * rad(STEP) * 0
        for k in range(1, BAYS):
            b = s * rad(A0 + k * STEP)
            w = np.linspace(11.18, 18.8, 17)
            line = Line(polar(w, np.full(17, b)), polar(15, b + .1))
            for rr, m0, yy in ((RI + .02, b + np.pi, float(vault(RI)) - .52),):
                c0 = polar(rr, b)
                q = cutdown(curve(np.array([(.015, 0), (.05, .02), (.12, .12), (.17, .24), (.185, .33), (.15, .38), (.17, .43), (.20, .47), (.20, .56)]), 3), .003)
                self.add("pot", turned(q, 12, (c0[0], yy, c0[1]), size=.15), "rib feet", .6)
            d = np.array([(-.13, 0), (-.13, -.07), (-.07, -.12), (.07, -.12), (.13, -.07), (.13, 0)])
            Pq = np.stack([line.put(w - w[0], vault(np.maximum(w, 11.3)) + y + .03, np.full(17, x)) for x, y in d])
            Tq = np.stack([np.repeat((w - w[0])[None], 6, 0), np.repeat(np.r_[0, np.cumsum(np.hypot(*np.diff(d, axis=0).T))][:, None], 17, 1)], -1)
            for i in range(5):
                c = Pq[i:i + 2].mean((0, 1)) + (np.array([line.face(3)[0], 0, line.face(3)[1]]) * (d[i, 0] + d[i + 1, 0]) + np.array([0, -1.0, 0]) * (0 if i in (0, 4) else 1)) * 3
                self.add("mould", smooth_grid(Pq[i:i + 2], Tq[i:i + 2], c), "ribs under the ceiling", .6)

    def hall(self, south):
        z = np.pi if south else 0.0
        name = "south" if south else "north"
        a = np.linspace(-rad(A0), rad(A0), 17) + z
        for r0, r1 in ((JOIN, 22.55),):
            r = np.array([r0, 11.2, 14.05, 14.17, 18.42, 18.54, 18.76, r1])
            P, N, T = ring(np.stack([r, np.zeros(8)], 1)[::-1], 16, a[0], a[-1], 16)
            m = grid(P, np.abs(N) * [0, 1, 0], np.stack([P[..., 0], -P[..., 2]], -1))
            self.add("floor", m, "floor", chart="plan", L=np.stack([m[0][:, 0], -m[0][:, 2]], 1))
        a = np.linspace(-rad(11.3), rad(11.3), 17) + z
        r = np.linspace(RI - .06, EDGE + .06, 19)
        P, N, T = ring(np.stack([r, vault(r)], 1)[::-1], 16, a[0], a[-1], 15.0)
        self.add("roof", grid(P, -np.abs(N[..., 1:2]) * [0, 1, 0] + N * [1, 0, 1] * np.where(N[..., 1:2] > 0, -1, 1), T), "ceiling")
        for rr, x, R in ((13.0, -1.05, .44), (15.4, 1.15, .52), (17.6, -1.2, .40), (20.0, 1.0, .46)):
            c0 = polar(rr, z + x / rr)
            self.hang(c0, rr, R, float(vault(rr)) - 1.35, True, 80)
        for rr in (14.0, 17.6, 21.0):
            c0 = polar(rr, z)
            self.light("hall", "AREA", [c0[0], 3.75, c0[1]], 85, (1, .82, .60), [2.4, 1.6], [c0[0], 6, c0[1]], 170)
        # towards the shaft
        k = 45
        line = Line(polar(np.full(k, RI), np.linspace(-rad(11.2), rad(11.2), k) + z), polar(15, z))
        g = cutdown(gate_arch(RI / FACE), .004) + [line.L / 2, 0]
        half = g[:, 0].max() - line.L / 2
        top = float(vault(RI)) + .05
        loop = np.concatenate([[[0, -.02], [line.L / 2 - half, -.02]], g[np.argsort(-np.arange(len(g)))] if g[0, 0] > g[-1, 0] else g, [[line.L / 2 + half, -.02], [line.L, -.02], [line.L, top], [0, top]]])
        self.add("lime", flat(line, [loop], step=.3), "wall towards the gong")
        self.add("bronze", reveal(line, g, .02, JOIN - RI - .05), "gate reveal")
        self.add("mould", frame(line, g, [(-.010, -.03), (-.010, .06), (.03, .095), (.08, .095), (.11, .055), (.15, .055), (.18, .02), (.18, -.03)]), "gate frame", .8)
        # towards the landing
        line = Line(polar(np.full(k, EDGE), np.linspace(-rad(11.2), rad(11.2), k) + z), polar(15, z))
        g = opening(3.0, 2.30, 3.08, 5, cx=line.L / 2)
        top = float(vault(EDGE)) + .06
        loop = np.concatenate([[[0, -.02], [line.L / 2 - 1.5, -.02]], g[::-1] if g[0, 0] > g[-1, 0] else g, [[line.L / 2 + 1.5, -.02], [line.L, -.02], [line.L, top], [0, top]]])
        self.add("lime", flat(line, [loop], step=.3), "wall towards the landing")
        self.add("bronze", reveal(line, g, .02, EDGE - 22.55), "landing reveal")
        self.add("mould", frame(line, g, [(-.010, -.03), (-.010, .06), (.03, .095), (.08, .095), (.11, .055), (.15, .055), (.18, .02), (.18, -.03)]), "landing frame", .8)
        for x in (-1, 1):
            for lo, hi in ((1.72, line.L / 2),):
                u = np.linspace(line.L / 2 + x * lo, line.L / 2 + x * hi, 6)
                for q in runs([(.17, -.02), (.17, .05), (.150, .10), (.135, .30), (.165, .34), (.165, .40), (.0, .455)]):
                    self.add("bronze", swept(line, q, np.sort(u)), "plinth", .7)

    def stands(self):
        for s in stands(ID):
            big = s["r"] > .45
            R, h = (.44, 1.0) if big else (.32, 1.05)
            q = [(R * .92, 0), (R * .96, .03), (R * .90, .07), (R * .70, .12), (R * .62, .20), (R * .66, h * .42), (R * .84, h * .66), (R * .98, h * .82), (R, h * .90), (R * .90, h * .955), (R * .93, h - .012), (R * .92, h), (0, h)]
            self.add("stand", turned(q, 18 if big else 14, (s["x"], 0, s["z"]), size=R), "stands", 1.2)
            self.tops[s["id"]] = {"top": h}
            r, a = math.hypot(s["x"], s["z"]), math.atan2(s["x"], -s["z"])
            p = polar(r - 1.7 if r > 16 else r + 1.7, a)
            self.light("works", "SPOT", [p[0], 4.35, p[1]], 200 if big else 150, (1, .85, .66), .05, [s["x"], h + .15, s["z"]], wide=26, blend=.7)

    def build(self):
        for s in (1, -1):
            for k in range(BAYS):
                self.bay(s, k)
            self.pillars(s)
            self.inner(s)
            self.ends(s)
            self.floor(s)
            self.ceiling(s)
        for south in (0, 1):
            self.hall(south)
        self.stands()
        hull = {"axis": [0, 0], "profile": [[21.8, 0], [21.6, 3.6], [18.6, 5.7], [15, 5.9], [11.3, 4.25]]}
        Y = self.Y
        caps = [{"file": f"cap-{i + 1}.npy", "at": at} for i, at in enumerate(([15.8, Y + 1.9, 0], [-15.8, Y + 1.9, 0], [0, Y + 1.9, -16.4]))]
        rng = np.random.default_rng(12)
        works = []
        for s in stands(ID):
            k = rng.uniform(.26, .52) if s["r"] > .45 else rng.uniform(.14, .30)
            works.append(dict(id=f"plain-{s['id']}", x=s["x"], y=self.tops[s["id"]]["top"], z=s["z"], size=[k, k * rng.uniform(.6, 1.5), k], turn=0))
        return self.finish(hull, caps, works)


def build():
    return House().build()


if __name__ == "__main__":
    build()
