"""House: a home at evening. Seven bays a side, each under half a beaten bowl."""
from lib import *
import north
import swing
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


# how much of its lamp each work needs to be seen at 1.2 to 1.6 times the light of its own file, as measured in the drawing of 2026-12-26; bare metal mirrors a dark room and gets more
BRIGHT = {"house-east-1": 1.7, "house-east-10": 0.85, "house-east-12": 3.6, "house-east-15": 0.77, "house-east-16": 0.75, "house-east-18": 2.0, "house-east-19": 0.47, "house-east-2": 2.0, "house-east-21": 2.0, "house-east-3": 1.65, "house-east-4": 1.25, "house-east-5": 2.0, "house-east-7": 1.73, "house-east-9": 1.13, "house-herald-south": 7.0, "house-west-1": 1.22, "house-west-10": 12.0, "house-west-11": 1.18, "house-west-12": 0.92, "house-west-13": 1.46, "house-west-14": 0.91, "house-west-15": 0.56, "house-west-16": 2.4, "house-west-17": 1.31, "house-west-18": 7.0, "house-west-19": 0.75, "house-west-2": 0.7, "house-west-20": 0.72, "house-west-21": 0.57, "house-west-3": 6.0, "house-west-5": 0.72, "house-west-6": 3.6, "house-west-8": 0.82, "house-east-17": 0.45}


class House(Ring):
    stop = 1.41  # drawn at exposure 0
    COARSE = .095
    SMALL = (*Ring.SMALL, "charcoal", "vessels in niches", "landing frame", "gate frame", "ribs under", "shelf", "swing chains", "swing fittings", "betel", "swing cloth", "swing hooks")
    def __init__(self):
        super().__init__(ID)

    def on(self, line, u, y, d, k=1.0):
        self.flame(line.put(np.array(u), y, np.array(d)), k)

    def niche(self, line, o, vessel=None):
        """A shallow niche with a beaded edge, a beaten shell behind it and a lamp; in the halls a vessel beside the lamp."""
        self.add("mould", frame(line, o, [(-.004, -.02), (-.004, .030), (.022, .044), (.050, -.02)]), "small frame", .5)
        self.add("shell", bowl(line, o, .25, 3, tame=-.25), "small shell", .7)
        x, y = o[:, 0].mean(), o[:, 1].min()
        self.on(line, x - (.13 if vessel is not None else 0), y + .02, -.05, .95)
        if vessel is not None:
            R, q = ((.075, [(0, .004), (.034, 0), (.058, .022), (.075, .062), (.066, .100), (.036, .126), (.032, .142), (.050, .160), (.046, .162), (.028, .144)]),
                    (.062, [(0, .004), (.040, 0), (.030, .020), (.046, .052), (.062, .110), (.050, .165), (.024, .205), (.026, .235), (.038, .250), (.034, .250), (.020, .232)]),
                    (.088, [(0, .004), (.040, 0), (.044, .012), (.080, .046), (.088, .080), (.078, .086), (.066, .050), (0, .024)]))[vessel]
            p = line.put(np.array(x + .06), y + .012, np.array(-.055))
            self.add("pot", turned(cutdown(np.array(q), .005), 10, tuple(p), size=R), "vessels in niches", 1.2)

    FRIEZE = [(-.02, 0), (.030, .002), (.052, .022), (.052, .040), (.040, .052), (.040, .098), (.052, .110), (.052, .128), (.030, .148), (-.02, .150)]

    def frieze(self, line):
        """The beaded border of the doors as a band round the hall, where the vault springs."""
        for q in runs(np.array(self.FRIEZE) + [0, 3.95]):
            self.add("mould", swept(line, q, np.linspace(0, line.L, 8)), "frieze", .7)

    def lime(self, line, c, skin, loops):
        P, N, T, I = flat(line, [np.array([tuple(q) for q in o], float) for o in loops], step=.32)
        self.add(skin, (P, N, T - [c - LIME / 2, 0], I), "bay wall")  # a picture begins at its left edge: its middle hangs over the hearth

    def charcoal(self, line, c, w, sill, seed):
        """Lumps of split and burnt wood in four shapes, turned, in two layers on the bed; ash above, red below."""
        rng = np.random.default_rng(seed)
        spots = []
        for layer, count in ((0, 7), (1, 6), (2, 3)):
            for _ in range(count):
                best = None
                for _ in range(24):
                    q = np.array([(w / 2 - .11 - .16 * layer) * rng.uniform(-1, 1), rng.uniform(-.26 + .02 * layer, -.05 - .04 * layer)])
                    far = min([np.hypot(*((q - o[:2]) * [1, 1.5])) for o in spots if o[2] == layer] or [9])
                    if best is None or far > best[0]:
                        best = (far, q)
                spots.append((*best[1], layer))
        n = 8
        g = np.linspace(0, TAU, n + 1)
        a = np.array([0, .045, .18, .46, .76, .945, 1.0]) - .5
        fat = np.array([0, .56, .92, 1.03, .94, .55, 0])  # burnt round at both ends
        for i, (x, d, layer) in enumerate(spots):
            r = rng.uniform(.040, .066)
            long = r * rng.uniform(3.0, 5.6)
            turn, lean = rng.uniform(0, math.pi), rng.normal(0, .20)
            crown = .055 * math.sqrt(max(0, 1 - (x / (w / 2)) ** 2))
            y = sill + .050 + crown + layer * .056 + rng.uniform(-.006, .008) - .02 * max(0, d + .10) / .07
            ax = np.array([math.cos(turn) * math.cos(lean), math.sin(lean), math.sin(turn) * math.cos(lean)])
            side = np.array([-math.sin(turn), 0, math.cos(turn)])
            up = np.cross(side, ax)
            up = up if up[1] > 0 else -up
            f = rng.uniform(0, TAU, 5)
            R = r * fat[:, None] * (1 + .13 * np.cos(2 * g + f[0] + 1.2 * a[:, None]) + .08 * np.cos(3 * g + f[1]) + .06 * np.sin(5 * g + f[2] + 9 * a[:, None]) + .07 * np.sin(8 * a[:, None] + f[3]))
            bend = .22 * r * np.cos(5 * a + f[4])
            Q = np.array([x, y, d]) + (a * long)[:, None, None] * ax + bend[:, None, None] * side + R[..., None] * (np.cos(g)[None, :, None] * side + np.sin(g)[None, :, None] * up)
            Q[..., 2] = np.maximum(Q[..., 2], -.335)
            P = line.put(c + Q[..., 0], Q[..., 1], Q[..., 2])
            mid_ = P[:, :-1].mean(1)
            wrap = np.concatenate([P[:, -2:-1], P, P[:, 1:2]], 1)
            N = np.cross((wrap[:, 2:] - wrap[:, :-2]), np.gradient(P, axis=0))
            N[0], N[-1] = P[0] - P[1].mean(0), P[-1] - P[-2].mean(0)
            N = unit(N)
            if (N[1:-1] * (P - mid_[:, None])[1:-1]).sum() < 0:
                N[1:-1] *= -1
            q = P[1:-1]  # the picture goes once round; along the lump it keeps its measure
            s_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1))]
            k = COAL / (TAU * r)
            T = np.stack([np.repeat((s_ * k)[:, None], n + 1, 1) + i * .173, np.repeat(g[None] / TAU * COAL, len(a), 0)], -1)
            L_ = np.stack([np.repeat(s_[:, None], n + 1, 1), np.repeat(g[None] * r, len(a), 0)], -1)
            self.add("coal", grid(P[1:-1], N[1:-1], T[1:-1]), "charcoal", 1.4, L=grid(P[1:-1], N[1:-1], L_[1:-1])[2])
            for e in (slice(0, 2), slice(-2, None)):  # the burnt ends lie flat in the picture, not drawn together to a point
                E = np.stack([np.cos(g)[None] * R[e], np.sin(g)[None] * R[e]], -1)
                self.add("coal", grid(P[e], N[e], E * k + [i * .37, 0]), "charcoal", 1.4, L=grid(P[e], N[e], E)[2])

    # one bay

    def bay(self, s, k):
        a0 = A0 + k * STEP
        t = spaced(21)
        a = a0 + t * STEP
        r = 18.7 + 3.1 * np.sqrt(np.maximum(0, 1 - (2 * t - 1) ** 2))
        mid = rad(a0 + STEP / 2) * s
        line = Line(polar(r, s * np.radians(a)), polar(15, mid))
        c = line.L / 2
        kind = HEARTH.get(k, "shell")
        great = kind == "great"
        w, sill, spr, apex = {"hearth": (2.10, .50, 1.55, 2.78), "great": (2.70, .50, 1.75, 3.10), "shell": (1.86, .62, 1.75, 2.86)}[kind]
        big = opening(w, spr, apex, (5, 7, 5)[k % 3], sill=sill, cx=c, tol=.012)
        for i in range(len(big) - 1, 0, -1):
            (x0, y0), (x1, y1) = big[i - 1], big[i]
            if min(y0, y1) < LOW - 1e-6 and max(y0, y1) > LOW + 1e-6:
                big = np.insert(big, i, [x0 + (x1 - x0) * (LOW - y0) / (y1 - y0), LOW], 0)
        holes, small = [big], []
        for j, x in enumerate((2.45,) if not great else (2.75,)):
            for q in ((-1, 1) if kind == "great" else ()):
                o = opening(.58, 1.62 - .08 * j, 2.02 - .10 * j, (4, 3)[(k + j) % 2], sill=1.05 + .02 * j, cx=c + q * x, tol=.008)
                holes.append(o)
                small.append(o)
        u = np.linspace(0, line.L, 14)
        # the lowest metre is worn, the middle over a hearth is smoked; all three pictures are one and the same lime, hung from the middle of the bay
        fire = kind != "shell"
        e, top, low = 1.60, SPRING - .1, .36
        cut = [np.array(q) for q in sorted((tuple(q) for q in big if abs(q[1] - LOW) < 1e-6))]
        under = [tuple(q) for q in big if q[1] < LOW - 1e-6]
        under = sorted((q for q in under if q[0] > c), key=lambda q: -q[1]) + sorted((q for q in under if q[0] < c), key=lambda q: q[1])
        body = [q for q in big if q[1] > LOW + 1e-6]
        body = body if body[0][0] < body[-1][0] else body[::-1]
        self.lime(line, c, "limefoot", [[(0, low), (line.L, low), (line.L, LOW), *([(c + e, LOW)] if fire else []), cut[1], *under, cut[0], *([(c - e, LOW)] if fire else []), (0, LOW)]])
        over = [cut[0], *body, cut[1]]
        if fire:
            self.lime(line, c, "limesoot", [[(c - e, LOW), *over, (c + e, LOW), (c + e, top), (c - e, top)]])
            for x0, x1 in ((0, c - e), (c + e, line.L)):
                self.lime(line, c, "lime", [[(x0, LOW), (x1, LOW), (x1, top), (x0, top)], *[shut(o) for o in small if x0 < o[:, 0].mean() < x1]])
        else:
            self.lime(line, c, "lime", [[(0, LOW), *over, (line.L, LOW), (line.L, top), (0, top)], *[shut(o) for o in small]])
        for q in runs([(.17, -.02), (.17, .05), (.140, .12), (.140, .30), (.165, .38), (.02, .455), (-.02, .455)]):
            self.add("bronze", swept(line, q, np.linspace(.15 if k else 0, line.L - (.15 if k < BAYS - 1 else 0), 15)), "plinth", .7)  # ends inside the pillars
        for q in runs([(-.02, 3.30), (.05, 3.31), (.085, 3.36), (.085, 3.42), (.16, 3.49), (.21, 3.55), (.21, 3.61), (-.05, 3.64)]):
            self.add("mould", swept(line, q, u), "cornice", .7)
        ring_ = [(-.010, -.03), (-.010, .055), (.030, .088), (.135, .025), (.135, -.03)]
        self.add("mould", frame(line, big, ring_), "great frame", .7)
        self.add("hearth", reveal(line, big, 0, -.34 if kind != "shell" else -.10), "reveal", .7)
        if kind == "shell":
            self.add("shell", bowl(line, big, .42, 5, -.10), "shell")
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
            H = sill + .045 + .055 * np.sqrt(np.maximum(0, 1 - ((U - c) / (w / 2)) ** 2)) + rng.normal(0, .006, U.shape)
            H[-1] = sill + .02
            self.add("ember", smooth_grid(line.put(U, H, D), np.stack([U, np.concatenate([np.zeros((1, n)), np.cumsum(np.hypot(np.diff(D, axis=0), np.diff(H, axis=0)), 0)])], -1), line.put(c, 9.0, np.array(0.0))), "embers")
            self.charcoal(line, c, w, sill, 200 + 10 * k + (s > 0))
            self.cauldron(line, c, sill, apex, great)
            lip = [(-.015, -.10), (.085, -.09), (.115, -.05), (.115, .03), (.085, .07), (.02, .08), (-.015, .02)]
            uu = np.linspace(c - w / 2 - .12, c + w / 2 + .12, 13)
            for q in runs(np.array(lip) + [0, sill]):
                self.add("bronze", swept(line, q, uu), "hearth lip", .8)
            # the fire's own light upon its back and the arch
            p, q = line.at(c, -.17), line.at(c, -.30)
            self.light("glow", "AREA", [p[0], sill + .12, p[1]], 34 if great else 24, (1, .27, .06), [w * .75, .16], [q[0], sill + 2.2, q[1]], 175, dark=True)
            p, f = line.at(c, .28), line.face(c)
            b = line.at(c, 2.2)
            self.light("hearth", "AREA", [p[0], sill + .22, p[1]], 110 if great else 75, (1, .50, .22), [w * .8, .25], [b[0], 1.5, b[1]], 165, dark=True)
        for o in small:
            self.niche(line, o)
        else_ = kind == "shell"
        if else_:
            p, q = line.at(c, -.02), line.at(c, 2.4)
            self.light("shells", "AREA", [p[0], sill + .16, p[1]], 12, (1, .70, .40), [1.3, .10], [q[0], 2.2, q[1]], 160, dark=True)
        # lamps laid in the hollow of the cornice, out of sight, upon the half bowl
        for x in (-.30, 0, .30):
            p, q = line.at(c + x * line.L, .15), line.at(c + x * line.L * .8, .75)
            self.light("cove", "AREA", [p[0], 3.70, p[1]], 9, (1, .82, .60), [line.L * .28, .08], [q[0], 5.6, q[1]], 165)
        # light upon the wall and the floor of the bay, whiter than the fires, from behind the arch
        p, q = polar(RC - .5, mid), line.at(c, 0)
        self.light("wash", "AREA", [p[0], 4.55, p[1]], 36 if kind != "shell" else 42, (1, .82, .58), [2.6, .5], [q[0], 1.1, q[1]], 150, dark=True)
        # the house has all its lamps lit: broad soft light, down on the floor and up into the vault
        p = polar(15.3, mid)
        self.light("soft", "AREA", [p[0], 4.7, p[1]], 80, (1, .86, .66), [3.4, 2.2], [p[0], 0, p[1]], 170)
        self.light("vault", "AREA", [p[0], 3.9, p[1]], 32, (1, .80, .56), [3.0, 2.0], [p[0], 6, p[1]], 175)
        # half a bowl over the bay
        v = np.linspace(0, np.pi / 2, 7)[:, None]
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
        for P, N, T, I in frame(arc, q[1:-1], [(-.05, -.10), (-.05, .05), (0, .088), (.055, .055), (.125, .02), (.125, -.02)]):
            # two arches meet in one plane over the pillar; what lies in that plane is inside and is left away
            b = np.abs(np.degrees(np.arctan2(P[:, 0], -P[:, 2])) * s - a0)
            end = (np.minimum(b, np.abs(b - STEP)) < 5e-3)[I].all(1)
            self.add("mould", (P, N, T, I[~end]), "arch", .8)
        self.bowls(s, k, a0)

    def bowls(self, s, k, a0):
        rng = np.random.default_rng(40 + k + (0 if s > 0 else 20))
        for j, (f, r) in enumerate(((.16, 14.4), (.40, 16.9), (.63, 13.6), (.86, 16.2), (.52, 15.2))):
            if j != 2:  # the air before the swings stays free
                continue
            a = s * rad(a0 + (f + rng.uniform(-.05, .05)) * STEP)
            r = r + rng.uniform(-.3, .3)
            R = (.52, .36, .44, .30, .62)[(j + k) % 5]
            y = float(vault(r)) - (1.15, 1.75, 1.45, 2.05, 1.30)[(j * 2 + k) % 5]
            self.hang(polar(r, a), r, R, y, j % 2 == 0)

    def hang(self, p, r, R, y, lamp, power=20, colour=(1, .78, .52)):
        q = np.array([(R, 0), (R + .012, .012), (R * .985, .05), (R * .93, .32 * R), (R * .74, .60 * R), (R * .42, .80 * R), (.03, .87 * R)])
        self.add("pot", turned(q, 22, (p[0], y, p[1]), size=R * .8), "hung bowls", .5)
        q = np.array([(.028, .85 * R), (R * .41, .785 * R), (R * .725, .585 * R), (R * .91, .31 * R), (R * .965, .05), (R, 0)])
        self.add("pot", turned(q, 22, (p[0], y, p[1]), size=R * .62), "hung bowls, inside", .5)
        q = np.array([(.012, .84 * R), (.012, float(vault(r)) - y + .02)])
        self.add("bronze", turned(q, 5, (p[0], y, p[1])), "hangers", .3)
        if lamp:
            q = np.array([(.0, .02 * R), (.045, .02 * R + .006), (.062, .02 * R + .035), (.056, .02 * R + .036), (0, .02 * R + .022)])
            self.add("bronze", turned(q, 8, (p[0], y + .06, p[1])), "lamp cups", .3)
            self.flame((p[0], y + .06 + .02 * R + .03, p[1]), 1.5)
            self.light("bowls", "POINT", [p[0], y + .16, p[1]], power, colour, .05, dark=True)
            self.more.setdefault("shaded", []).append({"at": [round(float(v), 3) for v in (p[0], y + self.Y + .10, p[1])], "radius": round(R, 3)})  # its flame is seen only from below

    def cauldron(self, line, c, sill, apex, great):
        """The pot over the fire, on its chain."""
        R = .30 if great else .24
        p = line.put(np.array(c), sill + .34, np.array(-.06))
        q = cutdown(curve(np.array([(0, 0), (R * .12, .002), (R * .45, .02 * R), (R * .82, .22 * R), (R, .62 * R), (R * .97, 1.0 * R), (R * .86, 1.24 * R), (R * .84, 1.30 * R), (R * .96, 1.40 * R), (R * .97, 1.44 * R), (R * .86, 1.43 * R), (R * .78, 1.28 * R)]), 3), .004)
        self.add("bronze", turned(q, 36 if great else 16, tuple(p), size=R * .8), "cauldrons", .8)
        self.add("bronze", turned([(R * .80, 1.27 * R), (0, 1.25 * R)], 36 if great else 16, tuple(p), size=R * .8), "cauldrons", .5)
        f = line.face(c)
        e = np.array([f[1], 0, -f[0]])
        t = np.linspace(0, np.pi, 9)
        arc = p + e * (R * .93 * np.cos(t))[:, None] + np.array([0, 1.0, 0]) * (1.38 * R + .95 * R * np.sin(t))[:, None]
        top = p + [0, 2.33 * R, 0]
        for w, z in ((arc, .011), (np.array([top, (top + p + [0, apex - sill - .34, 0]) / 2, p + [0, apex - sill - .34, 0]]), .012)):
            M = relief.tube(w, z, 5)
            self.add("bronze", (M[0], M[4], M[1], np.concatenate([M[3][:, [0, 1, 2]], M[3][:, [0, 2, 3]]])), "cauldrons", .3)

    # pillars of stacked pots between the bays

    def pillar(self, k):
        """Bearing of a pillar; the first and the last stand clear of the end walls."""
        return rad(A0 + k * STEP) + {0: .4, BAYS: -.4}.get(k, 0) / 18.9

    def pillars(self, s):
        pot = lambda y, r, h: [(r * .57, y + h * .04), (r * .86, y + h * .24), (r, y + h * .48), (r * .90, y + h * .70), (r * .55, y + h * .89), (r * .66, y + h * .97)]
        q = [(.46, 0), (.46, .10), (.39, .17), (.38, .40), (.44, .47)]
        y = .52
        for r, h in ((.40, .74), (.37, .68), (.34, .62), (.31, .56)):
            q += pot(y, r, h)
            y += h
        q += [(.30, 3.14), (.44, 3.30), (.50, 3.46), (.50, 3.62), (.30, 3.70)]
        q = np.array(q)
        lower = q
        for k in range(BAYS + 1):
            a = self.pillar(k)
            p = polar(18.86, s * a)
            m = math.atan2(-p[0], p[1])
            by = k in (1, 6)  # the walk passes these at arm's length: round, and their pots curved
            self.add("pot", turned(cutdown(curve(q[5:-5], 5), .0032) if by else lower, 48 if by else 13, (p[0], 0, p[1]), size=.31, a0=m - rad(118), a1=m + rad(118)), "pillars", .6)
            f = polar(17.2, s * a + .055)  # one tall narrow light down the front of each pillar
            for y in (1.0, 1.8, 2.6, 3.4):  # small round lamps in a row: a flat sheet would show its straight edges in every smooth surface
                self.light("pillars", "SPOT", [f[0], y, f[1]], 9, (1, .74, .46), .03, [p[0], y, p[1]], wide=100, blend=1.0)
            if by:
                for e in (q[:6], q[-6:]):
                    self.add("pot", turned(e, 36, (p[0], 0, p[1]), size=.31, a0=m - rad(118), a1=m + rad(118)), "pillars", .6)

    # the wall towards the shaft: the shaft's own screens with the dusk behind them

    def inner(self, s):
        lamp = sorted(math.degrees(math.atan2(q["x"], -q["z"])) for q in PLAN["stands"] if q["room"] == "lamp-east" and q.get("sacred"))
        pitch = lamp[1] - lamp[0]
        ribs = [z - pitch / 2 for z in lamp] + [lamp[-1] + pitch / 2]
        high = float(vault(RI)) + .05
        n = 43
        line = Line(polar(np.full(n, RI), s * np.radians(np.linspace(A0 - .3, A1 + .3, n))), polar(np.full(n - 1, 15), s * np.radians(np.linspace(A0, A1, n - 1))))
        U = lambda a: rad(a - A0 + .3) * RI
        u = np.linspace(0, line.L, n)
        for q in runs([(.20, -.02), (.20, .06), (.175, .11), (.165, .40), (.20, .45), (.20, .52), (-.02, .56)]):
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
            self.light("dusk", "AREA", [p[0], 2.25, p[1]], 16, (.58, .73, 1.0), [x1 - x0 - .2, 2.0], [q[0], 1.6, q[1]], 160)
            p, q = line.at((x0 + x1) / 2, .32), line.at((x0 + x1) / 2, 2.9)  # the dusk that comes through falls on what hangs before it
            self.light("dusk", "SPOT", [p[0], 3.35, p[1]], 480, (.50, .68, 1.0), .25, [q[0], .9, q[1]], wide=64, blend=1.0, dark=True)
            o = np.array([(x0, 1.05), (x0, 3.46), (x1, 3.46), (x1, 1.05)])
            self.add("lime", flat(line, [np.array([(a, 1.05), (x0 + .02, 1.05), (x0 + .02, 3.5), (a, 3.5)])]), "beside the screens")
            self.add("lime", flat(line, [np.array([(x1 - .02, 1.05), (b, 1.05), (b, 3.5), (x1 - .02, 3.5)])]), "beside the screens")
            for g in range(1):
                x = (a + b) / 2
                self.add("pot", turned([(.036, 0), (.030, .012), (.064, .038), (.058, .040), (.02, .028)], 7, tuple(line.put(np.array(x), 1.085, np.array(.17)))), "shelf lamps", .4)
                self.on(line, x, 1.085 + .034, .17, 1.2)
        for a in ribs:
            if not A0 + 1 < a < A1 - 1:
                continue
            p = line.at(U(a), .02)
            m = math.atan2(p[0], -p[1])
            q = cutdown(np.array([(.105, .5), (.105, .92), (.07, 1.09), (.10, 1.14), (.075, 1.20), (.066, 1.6), (.066, 2.2), (.10, 2.25), (.066, 2.30), (.066, 3.1), (.09, 3.2), (.12, 3.34), (.12, 3.45)]), .003)
            self.add("pot", turned(cutdown(q, .012), 6, (p[0], 0, p[1]), size=.075, a0=m - rad(95), a1=m + rad(95)), "inner posts", .5)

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
                niches = [] if name == "end wall" else [opening(.58, 1.62 - .06 * (i != 1), 2.02 - .08 * (i != 1), 4, sill=1.05, cx=17.95 + 1.15 * i - 11.2, tol=.008) for i in range(3)]
                top = np.stack([(rr - 11.2)[::-1], vault(np.maximum(rr, 11.3))[::-1] + .06], 1)
                self.add("lime" if name == "end wall" else "limehall", flat(line, [np.concatenate([[[0, -.02]], [[mid - 11.2 - 1.5, -.02]], o[::-1] if o[0, 0] > o[-1, 0] else o, [[mid - 11.2 + 1.5, -.02]], [[line.L, -.02]], top]), *[shut(q) for q in niches]], step=.35), name)
                for i, q in enumerate(niches):
                    self.niche(line, q, i)
                if name == "hall side":
                    self.frieze(line)
                self.add("mould", frame(line, o, [(-.01, -.03), (-.01, .06), (.045, .098), (.175, .02), (.175, -.03)]), "door frame", .8)
                for a, b in ((0, mid - 11.2 - 1.66), (mid - 11.2 + 1.66, line.L - (.25 if name == "end wall" else 0))):
                    for q in runs([(.17, -.02), (.17, .05), (.140, .12), (.140, .30), (.165, .38), (-.02, .455)]):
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
        t = np.concatenate([(k + spaced(11)[:-1]) for k in range(BAYS)] + [[BAYS]])
        a = np.radians(A0 + t / BAYS * (A1 - A0))
        o = 18.7 + 3.1 * np.sqrt(np.maximum(0, 1 - (2 * (t % 1) - 1) ** 2))
        for skin, rs in (("floor", [np.full(len(t), JOIN), np.full(len(t), 14.103)]), ("strip", [np.full(len(t), 14.103), np.full(len(t), 14.117)]), ("floorband", [np.full(len(t), 14.117), np.full(len(t), 14.417)]), ("floor", [np.full(len(t), 14.417), np.full(len(t), 18.173)]), ("floorband", [np.full(len(t), 18.173), np.full(len(t), 18.473)]), ("strip", [np.full(len(t), 18.473), np.full(len(t), 18.487)]), ("floor", [np.full(len(t), 18.487), np.maximum(o + .06, 18.6)])):
            r = np.stack(rs)
            xz = polar(r, s * a[None])
            P = np.stack([xz[..., 0], np.zeros(r.shape), xz[..., 1]], -1)
            N = np.zeros_like(P)
            N[..., 1] = 1
            T = np.stack([np.repeat(a[None] * (rs[0][0] + .15) * s, 2, 0), r - rs[0][0]], -1) if skin == "floorband" else np.stack([np.repeat(a[None] * 16 * s, 2, 0), r], -1) if skin == "strip" else np.stack([P[..., 0], -P[..., 2]], -1)
            m = grid(P, N, T)
            self.add(skin, m, "floor", chart="plan", L=np.stack([m[0][:, 0], -m[0][:, 2]], 1))

    def ceiling(self, s):
        r = np.linspace(RI - .06, RC + .06, 9)
        q = np.stack([r, vault(r)], 1)[::-1]
        a = np.linspace(rad(A0 - .4), rad(A1 + .4), 57) * s
        P, N, T = ring(q, 56, a[0], a[-1], 15.0)
        if N[..., 1].mean() > 0:
            N = -N
        T[..., 0] *= 1
        for i in range(0, 56, 28):
            k = np.s_[:, i:i + 29]
            self.add("roof", grid(P[k], N[k], T[k]), "ceiling")
        for k in range(1, BAYS):
            b = s * rad(A0 + k * STEP)
            w = np.linspace(11.18, 18.8, 17)
            line = Line(polar(w, np.full(17, b)), polar(15, b + .1))
            for rr, m0, yy in ((RI + .02, b + np.pi, float(vault(RI)) - .52),):
                c0 = polar(rr, b)
                q = cutdown(curve(np.array([(.015, 0), (.05, .02), (.12, .12), (.17, .24), (.185, .33), (.15, .38), (.17, .43), (.20, .47), (.20, .56)]), 3), .010)
                self.add("pot", turned(q, 9, (c0[0], yy, c0[1]), size=.15), "rib feet", .6)
            d = np.array([(-.13, 0), (-.10, -.12), (.10, -.12), (.13, 0)])
            Pq = np.stack([line.put(w - w[0], vault(np.maximum(w, 11.3)) + y + .03, np.full(17, x)) for x, y in d])
            Tq = np.stack([np.repeat((w - w[0])[None], 4, 0), np.repeat(np.r_[0, np.cumsum(np.hypot(*np.diff(d, axis=0).T))][:, None], 17, 1)], -1)
            for i in range(3):
                c = Pq[i:i + 2].mean((0, 1)) + (np.array([line.face(3)[0], 0, line.face(3)[1]]) * (d[i, 0] + d[i + 1, 0]) + np.array([0, -1.0, 0]) * (0 if i in (0, 2) else 1)) * 3
                self.add("mould", smooth_grid(Pq[i:i + 2], Tq[i:i + 2], c), "ribs under the ceiling", .6)

    def hall(self, south):
        z = np.pi if south else 0.0
        name = "south" if south else "north"
        a = np.linspace(-rad(A0), rad(A0), 17) + z
        for r0, r1 in ((JOIN, OUT_AT[ID]),):
            r = np.array([r0, 14.103, 14.117, 18.473, 18.487, 18.76, r1])
            P, N, T = ring(np.stack([r, np.zeros(len(r))], 1)[::-1], 16, a[0], a[-1], 16)
            m = grid(P, np.abs(N) * [0, 1, 0], np.stack([P[..., 0], -P[..., 2]], -1))
            self.add("floor", m, "floor", chart="plan", L=np.stack([m[0][:, 0], -m[0][:, 2]], 1))
        a = np.linspace(-rad(11.3), rad(11.3), 17) + z
        r = np.linspace(RI - .06, EDGE + .06, 19)
        P, N, T = ring(np.stack([r, vault(r)], 1)[::-1], 16, a[0], a[-1], 15.0)
        self.add("roofhall", grid(P, -np.abs(N[..., 1:2]) * [0, 1, 0] + N * [1, 0, 1] * np.where(N[..., 1:2] > 0, -1, 1), T), "ceiling")
        for rr, x, R in ((13.0, -1.05, .44), (15.4, 1.15, .52), (17.6, -1.2, .40), (20.0, 1.0, .46)):
            c0 = polar(rr, z + x / rr)
            self.hang(c0, rr, R, float(vault(rr)) - 1.35, True, 30, (1, .92, .80))
        for rr in (13.7, 16.6, 19.5):  # away from the walls and without light along the lamp's own plane: no edge is cut on a wall
            c0 = polar(rr, z)
            self.light("hall", "AREA", [c0[0], 3.60, c0[1]], 95, (1, .90, .74), [2.0, 1.4], [c0[0], 6, c0[1]], 135)
            self.light("hall floor", "AREA", [c0[0], 4.2, c0[1]], 150, (1, .86, .66), [2.2, 1.6], [c0[0], 0, c0[1]], 160)
        # towards the shaft
        k = 45
        line = Line(polar(np.full(k, RI), np.linspace(-rad(11.2), rad(11.2), k) + z), polar(15, z))
        g = cutdown(gate_arch(RI / FACE), .004) + [line.L / 2, 0]
        half = g[:, 0].max() - line.L / 2
        top = float(vault(RI)) + .05
        loop = np.concatenate([[[0, -.02], [line.L / 2 - half, -.02]], g[np.argsort(-np.arange(len(g)))] if g[0, 0] > g[-1, 0] else g, [[line.L / 2 + half, -.02], [line.L, -.02], [line.L, top], [0, top]]])
        self.add("limehall", flat(line, [loop], step=.3), "wall towards the gong")
        self.frieze(line)
        # towards the landing
        line = Line(polar(np.full(k, EDGE), np.linspace(-rad(11.2), rad(11.2), k) + z), polar(15, z))
        g = opening(3.0, 2.30, 3.08, 5, cx=line.L / 2)
        top = float(vault(EDGE)) + .06
        loop = np.concatenate([[[0, -.02], [line.L / 2 - 1.5, -.02]], g[::-1] if g[0, 0] > g[-1, 0] else g, [[line.L / 2 + 1.5, -.02], [line.L, -.02], [line.L, top], [0, top]]])
        self.add("limehall", flat(line, [loop], step=.3), "wall towards the landing")
        self.frieze(line)
        lunette(self, "bronze", OUT_AT[ID], z)
        self.add("mould", frame(line, g, [(-.010, -.03), (-.010, .06), (.03, .095), (.08, .095), (.11, .055), (.15, .055), (.18, .02), (.18, -.03)]), "landing frame", .8)
        for x in (-1, 1):
            for lo, hi in ((1.72, line.L / 2),):
                u = np.linspace(line.L / 2 + x * lo, line.L / 2 + x * hi, 6)
                for q in runs([(.17, -.02), (.17, .05), (.140, .12), (.140, .30), (.165, .38), (-.02, .455)]):
                    self.add("bronze", swept(line, q, np.sort(u)), "plinth", .7)

    def swings(self):
        """Every work of the ring lies on a swing; only the heralds in the halls keep a stand."""
        size = sizes(ID)
        self.open_ = {k for k, v in json.loads((HERE / "house-works.json").read_text(encoding="utf-8")).items() if not v.get("here")}
        at = {q["id"]: q for q in stands(ID)}
        self.turns, self.swing_of = {}, {}

        def hang(at_, m, L, look, ids, tag, seed, **more):
            got = swing.swing(self, at_, m, L, look, [(n, size[n][0]) for n in ids], empty=not ids, open_=self.open_, seed=seed, name=tag, **more)
            F = np.array([-math.sin(m), math.cos(m)])
            for n, (x, y, z) in got.items():
                at[n]["x"], at[n]["z"] = x, z  # the plan follows when the drawing is agreed
                self.tops[n], self.turns[n], self.swing_of[n] = {"top": y}, m, f"swing-{tag}"
                g, v = np.array([math.cos(m), math.sin(m)]), size[n][0]
                if n in self.open_:
                    continue
                mid = [x, y + v[1] / 2, z]
                # no stronger than shows a file in its own tone: twice as much turns dark copper into white china
                # a narrow light of its own from the left, a weaker one from the right, more than 35 degrees apart; a wide faint one for the cloth round it
                for way, off, high, power, warm in ((2.35, -1.25, 3.75, 600 * BRIGHT.get(n, 1), (1, .95, .87)), (1.55, 1.75, 3.6, 215 * BRIGHT.get(n, 1), (1, .88, .72)), *(((-1.9, .7, 3.6, 130, (1, .86, .68)),) if more else ())):
                    p = [x + F[0] * way + g[0] * off, high, z + F[1] * way + g[1] * off]
                    far = float(np.linalg.norm(np.array(p) - mid))
                    self.light("works", "SPOT", p, power, warm, .05, mid, wide=round(2 * math.degrees(math.atan(.62 * float(np.linalg.norm(v)) / far)) + 1.5, 1), blend=.7)
                self.light("cloth", "SPOT", [x + F[0] * 1.75, 4.30, z + F[1] * 1.75], 75, (1, .88, .70), .12, mid, wide=32, blend=1.0, dark=True)
        for s, looks, name in ((1, swing.EAST, "east"), (-1, swing.WEST, "west")):
            for k, look in looks.items():
                a, b = (polar(18.86, s * self.pillar(q)) for q in (k, k + 1))
                ids = [f"house-{name}-{n}" for n in swing.ON[s][k]][::s]
                hang((a + b) / 2, rad(A0 + (k + .5) * STEP) * s, float(np.hypot(*(b - a))), look, ids, name[0] + str(k), k + (0 if s > 0 else 7))
            for k in (1, 6):
                b = s * self.pillar(k)
                m = b + s * (np.pi / 2 if k == 1 else -np.pi / 2)
                r0, r1, r = 11.80, 18.86, 16.05
                out = np.array([math.sin(b), -math.cos(b)]) @ np.array([math.cos(m), math.sin(m)])
                ids = [f"house-{name}-{n}" for n in swing.ON_ACROSS[s, k]][::1 if out < 0 else -1]
                hang(polar(r, b), m, r1 - r0, swing.ACROSS[s, k], ids, name[0] + ("1" if k == 1 else "9"), 20 + k + s, fine=True, shift=((r0 + r1) / 2 - r) * out)
                p = polar(r0, b)
                q = np.array([(.20, 0), (.20, .05), (.15, .10), (.12, .22), (.17, .30), (.10, .42), (.095, 1.5), (.14, 1.60), (.095, 1.70), (.09, 2.75), (.13, 2.85), (.10, 2.95), (.19, 3.18), (.21, 3.28), (.21, 3.52), (.12, 3.58), (0, 3.58)])
                self.add("pot", turned(q, 10, (p[0], 0, p[1]), size=.11), "posts of the beams", .6)

    def stands(self):
        for s in stands(ID):
            if s["id"] in self.tops or s["id"] in self.open_ or s["id"] == "house-herald-north":
                continue
            R, h = .44, 1.0
            q = [(R * .92, 0), (R * .96, .03), (R * .90, .07), (R * .70, .12), (R * .62, .20), (R * .66, h * .42), (R * .84, h * .66), (R * .98, h * .82), (R, h * .90), (R * .90, h * .955), (R * .93, h - .012), (R * .92, h)]
            self.add("stand", turned(q, 48, (s["x"], 0, s["z"]), size=R), "stands", 1.2)
            self.add("stand", top(R * .92, h, (s["x"], 0, s["z"]), 48), "stands", 1.2)
            self.tops[s["id"]] = {"top": h}
            r, a = math.hypot(s["x"], s["z"]), math.atan2(s["x"], -s["z"])
            p = polar(r - 1.7, a)
            self.light("works", "SPOT", [p[0], 4.35, p[1]], 120 * BRIGHT.get(s["id"], 1), (1, .85, .66), .05, [s["x"], h + .15, s["z"]], wide=26, blend=.7)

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
        self.swings()
        self.stands()
        (work, *others), self.more["blocked"] = north.north(self)  # last, so that its lamps stand at the end of the list
        self.more["blocked"] = [{**q, "floor": self.Y} for q in self.more["blocked"]]
        lion = next(q for q in stands(ID) if q["id"] == "house-herald-north")
        lion["x"], lion["z"] = work["x"], work["z"]
        self.tops[lion["id"]], self.turns[lion["id"]] = {"top": work["y"]}, -rad(work["turn"])
        hull = {"axis": [0, 0], "profile": [[r, round(self.Y + y, 3)] for r, y in [[21.8, 0], [21.6, 3.6], [18.6, 5.7], [15, 5.9], [11.3, 4.25]]]}  # heights of the museum, not of the floor
        Y = self.Y
        # where a panorama serves what stands round it: both halls, before the four swings across the way, before the two great fires
        self.more["panoramas"] = [{"name": n, "at": [round(float(v), 3) for v in (p[0], Y + 1.62, p[1])], "reach": reach} for n, p, reach in (("north hall", polar(16.0, 0.0), 4.5), ("south hall", polar(16.0, np.pi), 4.5), *((f"{side} {what}", polar(r, s * rad(a)), reach) for side, s in (("east", 1), ("west", -1)) for what, a, r, reach in (("swing by the north door", 24.5, 15.0, 5.5), ("great fire", 90.0, 15.6, 7.0), ("swing by the south door", 155.5, 15.0, 5.5))))]
        caps = [{"file": f"cap-{i + 1}.npy", **q} for i, q in enumerate(self.more["panoramas"])]
        self.more["expose"] = 0  # the exposure of the drawings, for the engine to show the same
        self.more["polished"] = {"skins": [f"{ID}-floor", f"{ID}-floorband", f"{ID}-strip"], "y": Y}  # what the mirror of the floor lies on
        return self.finish(hull, caps, self.plain() + (others if json.loads((HERE / "../rooms/house/job.json").read_text(encoding="utf-8")).get("quiet") else []))  # in a drawing the small temple lion too


def build():
    return House().build()


if __name__ == "__main__":
    build()
