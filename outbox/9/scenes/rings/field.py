"""Field: arms laid down in a field of iron grain, before walls of tempered steel that turn from straw to night blue like the sky at dawn."""
import swing
from lib import *
from rooms import grid, moved, ring

ID = "field"
N, STEP = 8, (A1 - A0) / 8
EDGE = PLAN["lay"][ID]["edge"]
R0, R1 = 19.6, 25.4
PLINTH = [(.07, -.02), (.07, .20), (.045, .24), (-.02, .25)]
LOOK = dict(floor="floor", wall="dusk", foot="worn", reveal="tin", trim="edge", plinth="iron")


def vault(r):
    return 3 + 5.1 * (1 - np.abs((np.asarray(r, float) - 18.45) / 7.15) ** 1.5)


HERE_ = {k: v["work"] for k, v in json.loads((HERE / "field-works.json").read_text(encoding="utf-8")).items() if v.get("here")}
BRIGHT = {"field-herald-north": 1.6, "field-west-4": 1.6, "field-west-6": 1.4, "field-east-6": 1.2, "field-east-7": 2.0, "field-east-2": 1.2}  # dark steel wants more light than wood or bronze
POST = {"c4bd0761": (.25, .055, 0), "58b2ee67": (.115, .045, 0), "3056e857": (.33, .020, .11)}  # holders from inside: height, round head, half a bar for the shoulders
RUN = 1.9  # so much of the picture of the heat lies in a metre of a plate
WALK = lambda t: 15.2 + 3.7 * t  # the middle of the way through the grain, by the tooth of the folds: as in the plan


def lifted(r):
    """In the halls the ceiling keeps clear of the shaft's gate, which is open to 3.50 m."""
    return np.maximum(vault(r), 3.80)


class Field(Ring):
    end = R0
    COARSE = .25
    SMALL = (*Ring.SMALL, "stalks", "ears of the sheaves", "scale rims", "tufts", "worn borders", "inner frames")
    stop = 1.0  # drawn at exposure 0

    # broad light of the evening against dark iron and polished plates; the works' own lamps stay as they are
    BROAD = {"horizon": 6, "sky": 6, "band": 6, "inner": 6, "crest": 5, "vault": 4, "ceiling": 4, "hall": 3, "halls": 2}

    def __init__(self):
        super().__init__(ID)

    def light(self, name, kind, at, power, *a, **k):
        super().light(name, kind, at, power * self.BROAD.get(name, 1), *a, **k)

    def roof(self, a, r0, r1, high=lifted):
        r = np.linspace(r0, r1, 19)
        P, M, T = ring(np.stack([r, high(r)], 1)[::-1], len(a) - 1, a[0], a[-1], 18.0)
        M = np.where(M[..., 1:2] > 0, -M, M)
        self.add("roof", grid(P, M, T), "ceiling")
        # a line of day along the crest, let into the roof between two edges of tin
        for skin, q in (("line", [(18.56, 8.06), (18.34, 8.06)]), ("edge", [(18.72, 8.12), (18.70, 7.98), (18.60, 7.96), (18.56, 8.07)]), ("edge", [(18.34, 8.07), (18.30, 7.96), (18.20, 7.98), (18.18, 8.12)])):
            P, M, T = ring(np.array(q), len(a) - 1, a[0], a[-1], 18.4)
            for i in range(len(q) - 1):
                rr = np.hypot(P[i:i + 2, :, 0], P[i:i + 2, :, 2])
                u = np.stack([P[i:i + 2, :, 0], 0 * rr, P[i:i + 2, :, 2]], -1) / rr[..., None]
                dr, dy = np.array(q[i + 1]) - np.array(q[i])
                flat_ = abs(dr) > abs(dy)
                n = (0, -1) if flat_ else (np.sign(q[i][0] + q[i + 1][0] - q[0][0] - q[-1][0]), 0)
                self.add(skin, grid(P[i:i + 2], u * n[0] + np.array([0, n[1], 0]), T[i:i + 2]), "line of the crest", .5)

    def wall(self, s, k, half):
        """One side of a fold, a flat sheet from the ridge at r 19.6 to the hollow at r 25.4."""
        a = [A0 + k * STEP, A0 + (k + .5) * STEP] if half == 0 else [A0 + (k + .5) * STEP, A0 + (k + 1) * STEP]
        r = [R0, R1] if half == 0 else [R1, R0]
        p, q = polar(r[0], s * rad(a[0])), polar(r[1], s * rad(a[1]))
        t = np.linspace(-.006, 1.006, 25)[:, None]
        line = Line(p + (q - p) * t, polar(20.5, s * rad(A0 + (k + .5) * STEP)))
        rr = np.hypot(*line.P.T)
        L, u = line.L, line.s
        top = np.minimum(vault(rr) + .06, 8.2)
        loop = np.concatenate([[[0, -.02], [L, -.02]], np.stack([u, top], 1)[::-1]])
        for z in runs(PLINTH):
            self.add("iron", swept(line, z, np.linspace(0, L, 5)), "plinth", .7)
        self.add("iron", flat(line, [loop], step=.8), "folds", .6)
        self.scales(line, np.interp(np.linspace(0, L, 80), u, top), 100 * k + 10 * half + (s > 0))
        # the last sun, low behind the grain: a long soft band at the foot, up along the plates
        p, q = line.at(L / 2, .62), line.at(L / 2, .0)
        self.light("horizon", "AREA", [p[0], .42, p[1]], 230, (1, .60, .25), [L * .92, .22], [q[0], 3.0, q[1]], 170)
        # and the pale sky opposite, broad, for the plates above
        p, q = line.at(L / 2, 5.2), line.at(L / 2, .0)
        self.light("sky", "AREA", [p[0], 3.4, p[1]], 210, (.92, .90, .96), [L * .8, 1.2], [q[0], 4.6, q[1]], 150)

    def scales(self, line, top_, seed, H=.62, step=.78):
        """Plates of steel lapped like the scales of a coat of mail, each tempered a little hotter than the one below."""
        rng = np.random.default_rng(seed)
        L, W = line.L, .90
        row = 0
        while True:
            y0 = .30 + row * H
            if y0 > top_.max() - .15:
                break
            n = int(round(L / W))
            w = L / n
            for i in range(-(row % 2), n):
                x0, x1 = max(0, (i + .5 * (row % 2)) * w), min(L, (i + 1 + .5 * (row % 2)) * w)
                gap = .013
                if x1 - x0 < .12:
                    continue
                roof = np.interp([x0, (x0 + x1) / 2, x1], np.linspace(0, L, len(top_)), top_)
                if roof.max() < y0 + .10:
                    continue
                e = np.linspace(0, 1, 6)
                x = x0 + (x1 - x0) * e
                full = (x - (i + .5 * (row % 2)) * w) / w * 2 - 1
                low = y0 - .16 * (1 - np.abs(np.clip(full, -1, 1)) ** 2.2)
                high = np.minimum(y0 + H + .02, np.interp(x, np.linspace(0, L, len(top_)), top_))
                high = np.maximum(high, low + .01)
                v = np.array([0, .5, 1])[:, None]
                Y = low + (high - low) * v
                tilt = rng.uniform(.040, .060)
                swell = (1 - full ** 2) * np.sin(np.pi * np.minimum(1, .12 + v * .82))
                D = .016 + tilt * (1 - v) + .034 * swell
                X_ = np.repeat((x0 + gap + (x1 - x0 - 2 * gap) * e)[None], 3, 0)
                P = line.put(X_, Y, D)
                f = line.face((x0 + x1) / 2)
                c = P.mean((0, 1)) + np.array([f[0], 0, f[1]]) * 30
                # the heat rose in every plate from its foot: the lines of colour lie in it like bowls; along the ring they rise and sink like a horizon
                q = line.at((x0 + x1) / 2)
                g = math.atan2(q[0], -q[1])
                y_ = (y0 + H / 2) * (step / .78) + .52 * math.sin(3.7 * g + .6) + .30 * math.sin(9.1 * g + 2.0) + rng.normal(0, .13)
                y_ = min(max(y_, .1), 8.2) + .70
                T = np.stack([(X_ - x0) * RUN + rng.uniform(0, 1.2), np.clip(y_ + (Y - y0 - H / 2) * RUN - .20 * full ** 2, .02, 9.58)], -1)
                T = T / RUN
                M = smooth_grid(P, T, c)
                # it catches the light as a plate beaten rounder than these few corners can say
                n = smooth_grid(line.put(X_, Y, D + .040 * swell), T, c)[1]
                self.add("temper", (M[0], n, *M[2:]), "scales", .5)
                if y0 > 3.3:
                    continue
                E = np.stack([line.put(X_[0], Y[0], D[0] - .030), P[0]])
                self.add("edge", smooth_grid(E, np.stack([np.stack([X_[0], 0 * e], -1), np.stack([X_[0], 0 * e + .030], -1)]), P[0].mean(0) - [0, 30, 0]), "scale rims", .3)
            row += 1

    def grain(self, s):
        """Iron stalks with bronze ears, shoulder-high, on both sides of the walk; a narrow way is mown to each work that lies in it."""
        rng = np.random.default_rng(21 + s)
        tooth_ = lambda g: 1 - np.abs((((np.asarray(g, float) - A0) / STEP) % 1) * 2 - 1)
        outer, inner_ = lambda t: 19.6 + 5.8 * t, lambda t: 11.4 + 2.6 * t
        places = [(math.hypot(q["x"], q["z"]), s * math.degrees(math.atan2(q["x"], -q["z"]))) for q in stands(ID) if "herald" not in q["id"] and s * q["x"] > 0]

        def free(r, g):
            """How far a point lies within the grain: from the walk, from every way, from the walls."""
            t = tooth_(g)
            w = WALK(t)
            d = abs(r - w) - 1.14
            for R, G in places:
                off = (g - G) * rad(1) * r
                W = WALK(tooth_(G))
                lo, hi = min(R, W), max(R, W)
                d = min(d, abs(off) - .62 if lo < r < hi else math.hypot(off, r - R) - .92)
            return min(d, outer(t) - .34 - r, r - inner_(t) - .20)

        def low(r, g):
            """Round a work, and most before it towards the walk, the grain is no higher than the knee, and rises from there."""
            k = 1.0
            for R, G in places:
                off, ahead = (g - G) * rad(1) * r, (r - R) * np.sign(WALK(tooth_(G)) - R)
                d = math.hypot(off, ahead / (1.9 if ahead > 0 else 1))
                k = min(k, float(np.interp(d, [.9, 2.1], [.40, 1.0])))
            return k
        far, near = [], []
        r = 11.7
        while r < 25.2:
            for g in np.arange(A0 + .2, A1 - .2, math.degrees(.29 / r)):
                q, a = r + rng.uniform(-.09, .09), g + rng.uniform(-.35, .35)
                d = free(q, a)
                if d < .10 or rng.random() < (.42 if d < .7 else .50):
                    continue
                far.append((*polar(q, s * rad(a)), low(q, a) * (1.18 + .10 * min(d, 1)) * float(rng.choice([.76, .94, 1.12])) * rng.uniform(.95, 1.05)))
            r += .29
        # single stalks along the walk and the ways
        for g in np.arange(A0 + .3, A1 - .3, .90):
            for x in (-1, 1):
                q = WALK(tooth_(g)) + x * (1.14 + rng.uniform(-.02, .20))
                if free(q + x * .06, g) > -.03:
                    near.append((q, g + rng.uniform(-.2, .2)))
        for R, G in places:
            W = WALK(tooth_(G))
            for q in np.arange(min(R, W), max(R, W), .25):
                for x in (-1, 1):
                    g = G + x * (.62 + rng.uniform(-.02, .14)) / q / rad(1)
                    if free(q, g) > -.05:
                        near.append((q, g))
            for v in np.arange(0, TAU, .36):
                q, g = R + .95 * math.cos(v), G + .95 * math.sin(v) / R / rad(1)
                if free(q, g) > -.02:
                    near.append((q, g))
        near = [(*polar(q, s * rad(g)), low(q, g) * float(rng.choice([.92, 1.10, 1.28])) * rng.uniform(.96, 1.04)) for q, g in near]
        up = np.array([0, 1.0, 0])
        blow = lambda x, z: np.array([-z, x]) / math.hypot(x, z)  # one wind goes round the museum
        for i, (x, z, h) in enumerate(far):
            g = rng.uniform(0, np.pi)
            for j in range(2):
                m = g + j * np.pi / 2 + rng.uniform(-.3, .3)
                e, n = np.array([math.cos(m), 0, math.sin(m)]), np.array([-math.sin(m), 0, math.cos(m)])
                gust = blow(x, z) * (.15 + .05 * math.sin(1.7 * x + .9 * z)) + rng.normal(0, .025, 2)
                lean = [gust @ e[[0, 2]], gust @ n[[0, 2]]]
                for side in (1, -1):
                    b = np.array([x, 0, z]) + n * .004 * side
                    P = np.stack([b + e * w * .31 + up * y + (e * lean[0] + n * lean[1]) * y for y in (0, h) for w in (-1, 1)]).reshape(2, 2, 3)
                    T = np.array([[[0, max(0, 1.2 - h)], [.62, max(0, 1.2 - h)]], [[0, 1.2], [.62, 1.2]]])
                    M = smooth_grid(P, T, b + n * 30 * side)
                    self.add("grain" if j == 0 and i % 4 == 0 else "grain", (M[0], np.broadcast_to(unit(n * side + up * .6), M[1].shape).copy(), *M[2:]), "grain" if j == 0 and i % 4 == 0 else "tufts of grain", .08)
        for x, z, h in near:
            w = blow(x, z)
            self.stalk(np.array([x, 0, z]), h, math.atan2(w[1], w[0]) + rng.normal(0, .35), rng.uniform(.10, .22), rng.uniform(.4, 1.1))

    def stalk(self, foot, h, m, bow, nod, name="stalks"):
        """One stalk with its ear, the ear nodding."""
        up, e = np.array([0, 1.0, 0]), np.array([math.cos(m), 0, math.sin(m)])
        t = np.array([0, .50, .84, 1.0])
        L = foot + (t * h)[:, None] * up + (bow * h * t ** 2.6)[:, None] * e
        self.add("iron", swing.tube(L, np.array([.0060, .0054, .0046, .0038]), 3), name, .25)
        K, d = [L[-1]], unit(L[-1] - L[-2])
        a = math.atan2(d @ e, d[1])
        for step, turn in ((.040, .25), (.060, .45), (.065, .55)):
            a += nod * turn
            K.append(K[-1] + step * (math.cos(a) * up + math.sin(a) * e))
        self.add("ear", swing.tube(np.array(K), np.array([.0075, .0125, .0110, .0055]), 4), name, .25)

    def ridge(self, s, k):
        """The edge between two folds: a blade of tin standing on the floor, light behind it on both sides."""
        a = s * rad(A0 + k * STEP)
        h = float(vault(R0 - .3)) + .06
        out = np.array([math.sin(a), -math.cos(a)])
        side = np.array([math.cos(a), math.sin(a)])
        c = polar(R0, a)
        sec = [(-.34, .10), (-.07, .115), (.0, .0)]
        for x in (-1, 1):
            if (k == 0 and x * s < 0) or (k == N and x * s > 0):
                continue
            p0, p1, p2 = c + out * -.40, c + out * -.03 + side * x * .125, c + out * .30 + side * x * .06
            for (p, q, skin, n) in ((p0, p1, "iron", 3), (p1, p2, "iron", 2)):
                l = Line(np.stack([p + (q - p) * t for t in np.linspace(0, 1, n)]), c + side * x * 6 + out * (-2 if n == 3 else 3))
                y = np.array([-.02, 1.1, 2.6, 4.4, 6.2, h])
                self.add(skin, swept(l, np.stack([np.zeros(6), y], 1), l.s), "ridges", 1)

    def inner(self, s):
        """The wall towards the shaft follows the plan's inner folds, low ones, with the shaft's screens on them."""
        for k in range(N):
            for half in (0, 1):
                a = np.array([A0 + (k + half / 2) * STEP, A0 + (k + half / 2 + .5) * STEP])
                r = [11.4, 14.0] if half == 0 else [14.0, 11.4]
                p, q = polar(r[0], s * rad(a[0])), polar(r[1], s * rad(a[1]))
                t = np.linspace(-.008, 1.008, 13)[:, None]
                line = Line(p + (q - p) * t, polar(17, s * rad(a.mean())))
                rr = np.hypot(*line.P.T)
                top = vault(np.maximum(rr, 11.3)) + .06
                L, u = line.L, line.s
                self.add("iron", flat(line, [np.concatenate([[[0, -.02], [L, -.02]], np.stack([u, top], 1)[::-1]])], step=.8), "inner folds", .4)
                w = np.linspace(0, L, 60)
                self.scales(line, np.minimum(np.interp(w, u, top), 2.62), 900 + 10 * k + half + (s > 0) * 300, .58, 1.0)
                for skin, z in (("edge", [(.02, 2.60), (.10, 2.60), (.10, 2.64)]), ("line", [(.075, 2.64), (.075, 2.76)]), ("edge", [(.10, 2.76), (.10, 2.80), (.02, 2.80)])):
                    for z_ in runs(z):
                        self.add(skin, swept(line, z_, np.linspace(0, L, 3)), "band of the last light", .5)
                p, q = line.at(L / 2, .30), line.at(L / 2, 3.0)
                self.light("band", "AREA", [p[0], 2.75, p[1]], 60, (1, .84, .60), [L * .9, .2], [q[0], 2.2, q[1]], 170)
                p, q = line.at(L / 2, .50), line.at(L / 2, .0)
                self.light("horizon", "AREA", [p[0], .40, p[1]], 60, (1, .60, .25), [L * .9, .18], [q[0], 2.0, q[1]], 170)
                for z in runs(PLINTH):
                    self.add("iron", swept(line, z, np.linspace(0, L, 3)), "plinth", .6)
            c = polar(14.0, s * rad(A0 + (k + .5) * STEP))
            for v in turned([(.075, -.02), (.075, float(vault(14.0)) + .04)], 4, (c[0], 0, c[1]), size=.075, turn=s * rad(A0 + (k + .5) * STEP)):
                self.add("edge", v, "inner ridges", .8)

    def ribs(self, s):
        """Tin seams under the ceiling, from the inner fold to the ridge, and from each ridge down into the hollows."""
        for k in range(N + 1):
            for a1, r0, r1 in ((A0 + k * STEP, 11.4, R0), (A0 + (k + .5) * STEP, 14.0, R1)):
                if a1 > A1:
                    continue
                a = s * rad(a1)
                r = np.linspace(r0, r1, 15)
                d = np.array([(-.07, .02), (0, -.11), (.07, .02)])
                side = np.array([math.cos(a), math.sin(a)])
                for i in range(2):
                    xz = polar(r, np.full(15, a))
                    P = np.stack([np.stack([xz[:, 0] + side[0] * d[j, 0], vault(r) + d[j, 1], xz[:, 1] + side[1] * d[j, 0]], -1) for j in (i, i + 1)])
                    # the picture lies on the seam as it slopes with the roof
                    up = np.gradient(vault(r), r)
                    lean, ease = up / np.hypot(1, up), 1 / np.hypot(1, up)
                    s_ = np.r_[0, np.cumsum(np.hypot(np.diff(r), np.diff(vault(r))))]
                    T = np.stack([np.stack([s_ + d[j, 1] * lean for j in (i, i + 1)]), np.stack([0 * r, np.hypot(.07, .13 * ease)])], -1)
                    c = P.mean((0, 1)) + np.array([side[0], 0, side[1]]) * (-4 if i == 0 else 4) + [0, -3, 0]
                    self.add("iron", smooth_grid(P, T, c), "seams of the roof", .5)

    def floor(self, s):
        n = 6
        t = np.linspace(0, N, N * 2 * n + 1)
        a = np.radians(A0 + t * STEP)
        fold = 1 - np.abs((t % 1) * 2 - 1)
        ri, ro = 11.4 + 2.6 * fold - .08, 19.6 + 5.8 * fold + .08
        r2 = 16.0 + 1.0 * fold
        for skin, b, e in (("floor", ri, r2), ("strip", r2, r2 + .09), ("floor", r2 + .09, ro)):
            m = 5 if skin == "floor" else 2
            r = b + (e - b) * np.linspace(0, 1, m)[:, None]
            xz = polar(r, s * a[None])
            P = np.stack([xz[..., 0], np.zeros(r.shape), xz[..., 1]], -1)
            g = grid(P, np.broadcast_to([0, 1.0, 0], P.shape), np.stack([np.repeat(a[None] * 16.5 * s, m, 0), r], -1) if skin == "strip" else np.stack([P[..., 0], -P[..., 2]], -1))
            self.add("edge" if skin == "strip" else skin, g, "floor", chart="plan", L=np.stack([g[0][:, 0], -g[0][:, 2]], 1))

    def lay(self):
        """Bound sheaves of the same grain, wide enough at the head to lay a blade on; a dark cloth under each work, a small lamp above it."""
        self.turns = {}
        for n, q in enumerate(stands(ID)):
            r = math.hypot(q["x"], q["z"])
            R, h = {.55: (.50, 1.14), .5: (.46, 1.18), .4: (.37, 1.22)}[q["r"]]
            m = math.atan2(q["x"], -q["z"])
            c = np.array([q["x"], 0, q["z"]])
            rng = np.random.default_rng(600 + n)
            a = np.linspace(0, TAU, 41)
            y = np.array([-.01, .10, .26, .42, .50, .58, .74, .88, .965]) * h
            b = np.array([.80, .70, .54, .42, .395, .43, .60, .80, .93]) * R
            wave = .035 * np.sin(5 * a + rng.uniform(0, 6)) + .028 * np.sin(9 * a + rng.uniform(0, 6))
            wave[-1] = wave[0]
            twist = rng.uniform(-.25, .25)
            g = a[None] + twist * (y / h)[:, None]
            rad_ = b[:, None] * (1 + wave[None] * np.array([1, 1, .9, .6, .45, .6, .9, 1, 1])[:, None])
            P = np.stack([rad_ * np.sin(g), np.repeat(y[:, None], 41, 1), -rad_ * np.cos(g)], -1) + c
            T = np.stack([np.repeat((a * R * .62)[None], 9, 0), np.repeat(y[:, None], 41, 1)], -1)
            M = smooth_grid(P, T, c + [0, .5, 0])
            if ((M[0] - c) * M[1])[:, [0, 2]].sum() < 0:
                M = (M[0], -M[1], *M[2:])
            self.add("sheaf", M, "sheaves", .8)
            # the band: a strap of tin with its ends turned under
            z = R * .43
            for v in turned([(z, .455 * h), (z + .014, .465 * h), (z + .014, .535 * h), (z, .545 * h)], 28, tuple(c), size=z, turn=m):
                self.add("edge", v, "sheaves", .8)
            for i in range(8):
                v = TAU * (i + rng.uniform(-.3, .3)) / 8
                e = np.array([math.sin(v), 0, -math.cos(v)])
                p = c + e * R * .90 + [0, h * .93, 0]
                k = np.array([p, p + e * .050 + [0, .010, 0], p + e * .100 - [0, .010, 0], p + e * .135 - [0, .055, 0]])
                self.add("ear", swing.tube(k, np.array([.0075, .0125, .0110, .0055]), 4), "ears of the sheaves", .25)
            for v in turned([(R * .80, h - .035), (R, h - .026), (R * .99, h - .004), (R * .93, h)], 40, tuple(c), size=R, turn=m):
                self.add("iron", v, "sheaves", 1.2)
            self.add("iron", top(R * .932, h, tuple(c), 40), "sheaves", 1.2)
            self.tops[q["id"]] = {"top": h}
            f = np.array([math.sin(m), -math.cos(m)]) * (1 if r > 17 else -1)
            sd = np.array([math.cos(m), math.sin(m)]) * (1 if m > 0 else -1)
            if r < 17 and "herald" not in q["id"]:  # it looks to the walk, which passes outside of it
                self.turns[q["id"]] = m + math.pi
            if q["id"] not in HERE_:  # no work yet, no lamp
                continue
            self.held(HERE_[q["id"]], q["id"], c + [0, h, 0], np.array([-f[0], 0, -f[1]]))
            for way, off, P_, w in ((1.5, -1.0, 640, 15), (1.1, 1.3, 230, 15)):
                P_ *= BRIGHT.get(q["id"], 1)
                p = np.array([q["x"], q["z"]]) - f * way + sd * off
                self.light("each", "SPOT", [p[0], min(4.4, float(lifted(math.hypot(*p))) - .25), p[1]], P_, (1, .92, .80), .04, [q["x"], h + .10, q["z"]], wide=w, blend=.7)

    def held(self, work, name, c, front):
        """What does not stand by itself is held from inside: a dark post with a round head, for the breastplate a bar at the shoulders."""
        if work not in POST:
            return
        y, R, bar = POST[work]
        p = c - front * (.03 if bar else 0)
        for v in turned([(.055, 0), (.055, .006), (.012, .012), (.010, y - R * .9)], 20, tuple(p), size=.05):
            self.add("iron", v, "holders", 1)
        t = np.linspace(-.5, .5, 9) * np.pi
        for v in turned(np.stack([R * np.cos(t), y + R * np.sin(t)], 1), 20, tuple(p), size=R):
            self.add("iron", v, "holders", 1)
        if bar:
            e = np.array([front[2], 0, -front[0]])
            self.add("iron", swing.tube(p + [0, y, 0] + np.linspace(-bar, bar, 7)[:, None] * e, .010, 10), "holders", 1)

    def build(self):
        for s in (1, -1):
            for k in range(N):
                self.wall(s, k, 0)
                self.wall(s, k, 1)
            for k in range(N + 1):
                self.ridge(s, k)
            self.inner(s)
            self.ribs(s)
            self.floor(s)
            self.grain(s)
            self.roof(s * np.radians(np.linspace(A0 - .3, A1 + .3, 97)), 11.24, R1 + .05, vault)
            for k in range(N):
                q = polar(18.45, s * rad(A0 + (k + .5) * STEP))
                self.light("crest", "AREA", [q[0], 7.9, q[1]], 45, (.82, .88, 1.0), [.9, .9], [q[0], 0, q[1]], 175)
                self.light("vault", "AREA", [q[0], 3.2, q[1]], 55, (.62, .74, 1.0), [3.2, 3.2], [q[0], 9, q[1]], 165)
            # soft light on the inner folds and just inside the doors
            for k in range(N):
                a = s * rad(A0 + (k + .5) * STEP)
                p, q = polar(17.2, a), polar(14.0, a)
                self.light("inner", "AREA", [p[0], 4.6, p[1]], 60, (1, .90, .78), [2.4, .3], [q[0], 1.4, q[1]], 165)
            for a, b in ((A0 + 5, A0), (A1 - 5, A1)):
                p, q = polar(15.8, s * rad(a)), polar(14.6, s * rad(b))
                self.light("inner", "AREA", [p[0], 4.2, p[1]], 60, (1, .90, .78), [.3, 1.6], [q[0], 1.4, q[1]], 165)
        for south in (0, 1):
            hall(self, south, lifted, EDGE, OUT_AT[ID], LOOK, PLINTH, spring=(2.60, 3.60), cuts=(*np.linspace(11.32, 16.0, 5), *np.linspace(16.09, 19.68, 5)))
            for r, e in ((14.5, 700), (20.5, 900)):
                p = polar(r, np.pi * south)
                self.light("halls", "SPOT", [p[0], float(lifted(r)) - .15, p[1]], e, (1, .80, .58), .08, [p[0], 0, p[1]], wide=74, blend=.8)
            for r in (15.0, 18.6, 22.4):  # soft light upwards, so that the ceiling is seen
                p = polar(r, np.pi * south)
                self.light("ceiling", "AREA", [p[0], 3.55, p[1]], 55, (1, .97, .92), [3.4, 2.2], [p[0], 9, p[1]], 165)
            for r in (14.6, 19.0, 23.0):
                p = polar(r, np.pi * south)
                self.light("hall", "AREA", [p[0], min(5.0, float(lifted(r)) - .3), p[1]], 150, (1, .97, .92), [2.6, 1.4], [p[0], 0, p[1]], 175)
        self.lay()
        hull = {"axis": [0, 0], "profile": [[25.4, 0], [25.4, 3.2], [22.4, 6.6], [18.4, 8.1], [11.4, 3.1]]}
        Y = self.Y
        caps = [{"file": f"cap-{i + 1}.npy", "at": at} for i, at in enumerate(([17.6, Y + 1.9, 1.9], [-17.6, Y + 1.9, 1.9], [0, Y + 1.9, -17.5]))]
        self.more["expose"] = 0
        return self.finish(hull, caps, self.plain())


def build():
    return Field().build()


if __name__ == "__main__":
    build()
