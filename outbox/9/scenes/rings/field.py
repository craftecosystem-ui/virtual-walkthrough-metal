"""Field: arms laid down in a field of iron grain, before walls of tempered steel that turn from straw to night blue like the sky at dawn."""
import swing
from lib import *
from rooms import grid, moved, ring

ID = "field"
N, STEP = 8, (A1 - A0) / 8
EDGE = PLAN["lay"][ID]["edge"]
R0, R1 = 19.6, 25.4
PLINTH = [(.07, -.02), (.07, .20), (.045, .24), (-.02, .25)]
LOOK = dict(floor="floor", wall="red", foot="worn", reveal="tin", trim="edge", plinth="iron")


def vault(r):
    return 3 + 5.1 * (1 - np.abs((np.asarray(r, float) - 18.45) / 7.15) ** 1.5)


def lifted(r):
    """In the halls the ceiling keeps clear of the shaft's gate, which is open to 3.50 m."""
    return np.maximum(vault(r), 3.80)


class Field(Ring):
    end = R0
    COARSE = .25
    SMALL = (*Ring.SMALL, "stalks", "scale rims", "tufts", "worn borders", "inner frames")
    stop = 1.41  # drawn at exposure 0

    def __init__(self):
        super().__init__(ID)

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
        # the light of the horizon, low behind the grain, up along the plates
        p, q = line.at(L / 2, .42), line.at(L / 2, .10)
        self.light("horizon", "AREA", [p[0], .34, p[1]], 62, (1, .60, .27), [L * .86, .10], [q[0], 3.2, q[1]], 165)
    def scales(self, line, top_, seed):
        """Plates of steel lapped like the scales of a coat of mail, each tempered a little hotter than the one below."""
        rng = np.random.default_rng(seed)
        L, W, H = line.L, .90, .62
        row = 0
        while True:
            y0 = .30 + row * H
            if y0 > top_.max() - .15:
                break
            n = int(round(L / W))
            w = L / n
            for i in range(-(row % 2), n):
                x0, x1 = max(0, (i + .5 * (row % 2)) * w), min(L, (i + 1 + .5 * (row % 2)) * w)
                if x1 - x0 < .12:
                    continue
                roof = np.interp([x0, (x0 + x1) / 2, x1], np.linspace(0, L, len(top_)), top_)
                if roof.max() < y0 + .10:
                    continue
                e = np.linspace(0, 1, 7)
                x = x0 + (x1 - x0) * e
                full = (x - (i + .5 * (row % 2)) * w) / w * 2 - 1
                low = y0 - .16 * (1 - np.abs(np.clip(full, -1, 1)) ** 2.2)
                high = np.minimum(y0 + H + .02, np.interp(x, np.linspace(0, L, len(top_)), top_))
                high = np.maximum(high, low + .01)
                v = np.array([0, .30, .72, 1])[:, None]
                Y = low + (high - low) * v
                tilt = rng.uniform(.040, .060)
                D = .012 + tilt * (1 - v) + .024 * (1 - full ** 2) * np.sin(np.pi * np.minimum(1, .15 + v * .8))
                X_ = np.repeat((x0 + .004 + (x1 - x0 - .008) * e)[None], 4, 0)
                P = line.put(X_, Y, D)
                f = line.face((x0 + x1) / 2)
                c = P.mean((0, 1)) + np.array([f[0], 0, f[1]]) * 30
                heat = int(np.clip(row * .78 + rng.normal(0, .42), 0, 7))
                skin = f"heat{heat}"
                T = np.stack([X_ + rng.uniform(0, 1.2), Y + rng.uniform(0, 1.2)], -1)
                self.add(skin, smooth_grid(P, T, c), "scales", .5)
                E = np.stack([line.put(X_[0], Y[0], D[0] - .022), P[0]])
                self.add("edge", smooth_grid(E, np.stack([np.stack([X_[0], 0 * e], -1), np.stack([X_[0], 0 * e + .022], -1)]), P[0].mean(0) - [0, 30, 0]), "scale rims", .3)
            row += 1

    def grain(self, s):
        """Iron stalks with brass ears, higher than a hip, in every hollow; a way is mown to each work that lies in it."""
        rng = np.random.default_rng(21 + s)
        tooth_ = lambda a: 1 - abs((((a - A0) / STEP) % 1) * 2 - 1)
        near, far = [], []
        for k in range(N):
            for g in np.arange(A0 + k * STEP + .3, A0 + (k + 1) * STEP - .3, .30 / 21 * 180 / np.pi):
                t = tooth_(g)
                for r0, r1 in ((19.75, 19.6 + 5.8 * t - .52), (11.4 + 2.6 * t + .45, 13.9)):
                    for r in np.arange(r0, r1, .33):
                        a, q = rad(g + rng.uniform(-.35, .35)), r + rng.uniform(-.10, .10)
                        off = (g - (A0 + (k + .5) * STEP)) * rad(1) * q
                        out = r0 > 15
                        d = min(abs(off) - .80, 9) if q < 22.4 else math.hypot(off, q - 22.4) - 1.0
                        if out and d < .12:
                            continue
                        edge = min(d if out else 9, q - r0 if out else 13.95 - q)
                        far.append((*polar(q, s * a), np.clip(.70 + .22 * edge, .70, 1.16) * rng.uniform(.90, 1.08) * (1 if out else .84)))
            # single stalks along the mown way and along the walk
            c = A0 + (k + .5) * STEP
            for q in np.arange(19.7, 23.3, .150):
                for x in (-1, 1):
                    w = .82 if q < 22.0 else 1.02 * math.sqrt(max(0, 1 - ((q - 22.4) / 1.0) ** 2)) + .04
                    near.append((*polar(q + rng.uniform(-.04, .04), s * rad(c + x * (w + rng.uniform(-.03, .16)) / q / rad(1))), rng.uniform(.55, .95)))
            for g in np.arange(A0 + k * STEP + .8, A0 + (k + 1) * STEP - .8, .42):
                if abs(g - c) * rad(1) * 19.7 > .85:
                    near.append((*polar(19.68 + rng.uniform(-.08, .12), s * rad(g)), rng.uniform(.55, .95)))
        up = np.array([0, 1.0, 0])
        for i, (x, z, h) in enumerate(far):
            g = rng.uniform(0, np.pi)
            for j in range(2):
                m = g + j * np.pi / 2 + rng.uniform(-.3, .3)
                e, n = np.array([math.cos(m), 0, math.sin(m)]), np.array([-math.sin(m), 0, math.cos(m)])
                lean = rng.normal(0, .05, 2)
                for side in (1, -1):
                    b = np.array([x, 0, z]) + n * .004 * side
                    P = np.stack([b + e * w * .31 + up * y + (e * lean[0] + n * lean[1]) * y for y in (0, h) for w in (-1, 1)]).reshape(2, 2, 3)
                    T = np.array([[[0, 1.2 - h], [.62, 1.2 - h]], [[0, 1.2], [.62, 1.2]]])
                    M = smooth_grid(P, T, b + n * 30 * side)
                    self.add("grain", (M[0], np.broadcast_to(unit(n * side + up * .6), M[1].shape).copy(), *M[2:]), "grain" if j == 0 and i % 2 == 0 else "tufts of grain", .08)
        for x, z, h in near:
            m, bow = rng.uniform(0, TAU), rng.uniform(.05, .20)
            e = np.array([math.cos(m), 0, math.sin(m)])
            t = np.array([0, .45, .80, 1.0])
            L = np.array([x, 0, z]) + (t * h)[:, None] * up + (bow * h * t ** 2.4)[:, None] * e
            self.add("iron", swing.tube(L, np.array([.0060, .0054, .0046, .0038]), 3), "stalks", .25)
            d = unit(L[-1] - L[-2])
            K = L[-1] + d * np.array([0, .030, .085, .135])[:, None] + e * np.array([0, .003, .016, .036])[:, None]
            self.add("ear", swing.tube(K, np.array([.005, .0125, .0110, .0020]), 4), "stalks", .25)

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
            for (p, q, skin, n) in ((p0, p1, "edge", 3), (p1, p2, "iron", 2)):
                l = Line(np.stack([p + (q - p) * t for t in np.linspace(0, 1, n)]), c + side * x * 6 + out * (-2 if skin == "edge" else 3))
                y = np.array([-.02, 1.1, 2.6, 4.4, 6.2, h])
                self.add(skin, swept(l, np.stack([np.zeros(6), y], 1), l.s), "ridges", 1)
        # tilt lamps, warm, high on the ridge, each on the work before it
        p = c - out * .62
        g = polar(17.6, a)
        self.light("works", "SPOT", [p[0], 6.6, p[1]], 1100, (1, .80, .58), .05, [g[0], .9, g[1]], wide=30, blend=.6)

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
                x0, x1 = .30, L - .30
                y1 = 2.62
                hole = np.array([(x0, .92), (x1, .92), (x1, y1), (x0, y1)])
                footed(self, LOOK, line, np.concatenate([[[0, -.02], [L, -.02]], np.stack([u, top], 1)[::-1]]), "inner folds", .4, [rubbed(self, "worn", line, hole, "worn borders", .4)[1]])
                self.add("stars", swept(line, np.array([(-.05, .90), (-.05, y1 + .02)]), np.linspace(x0 - .02, x1 + .02, 3)), "inner screens", .9)
                self.add("edge", frame(line, near_corners(hole), [(-.012, -.07), (-.012, .025), (.0, .035), (.05, .035), (.06, .02), (.06, -.02)], closed=True), "inner frames", .6)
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
                    self.add("edge", smooth_grid(P, T, c), "seams of the roof", .5)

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
        """Low folded stands, wide enough to lay a blade on; a sheet of felt under each work."""
        for q in stands(ID):
            r = math.hypot(q["x"], q["z"])
            R, h = {.55: (.50, .74), .5: (.46, .86), .4: (.36, .96)}[q["r"]]
            m = math.atan2(q["x"], -q["z"])
            n = 8
            c = (q["x"], 0, q["z"])
            a = np.linspace(0, TAU, n + 1) + TAU / 16
            rows = [(R * .78, -.02), (R * .70, .10), (R * .52, h * .48), (R * .92, h - .09)]
            for (r0, y0), (r1, y1) in zip(rows[:-1], rows[1:]):
                for i in range(n):
                    g = lambda rr, y, b: np.array([rr * math.sin(b), y, -rr * math.cos(b)])
                    # each side is broken once more, so that it folds
                    b = (a[i] + a[i + 1]) / 2
                    k0, k1 = r0 * (.90 if i % 2 else .98), r1 * (.90 if i % 2 else .98)
                    P = np.array([[g(r0, y0, a[i]), g(k0, y0, b), g(r0, y0, a[i + 1])], [g(r1, y1, a[i]), g(k1, y1, b), g(r1, y1, a[i + 1])]])
                    for j in range(2):
                        Q = P[:, j:j + 2]
                        w = np.linalg.norm(Q[0, 1] - Q[0, 0])
                        nn = np.cross(Q[0, 1] - Q[0, 0], Q[1, 0] - Q[0, 0])
                        nn = nn / np.linalg.norm(nn)
                        mid_ = Q.mean((0, 1))
                        nn = nn if nn @ [mid_[0], 0, mid_[2]] > 0 else -nn
                        T = np.array([[[0, y0], [w, y0]], [[0, y1], [w, y1]]]) + [i * .13, 0]
                        self.add("iron", moved(grid(Q, np.broadcast_to(nn, Q.shape), T), c, m), "stands", 1.2)
            rim = [(R * .90, h - .095), (R, h - .085), (R, h - .012), (R - .012, h), (R - .045, h), (R - .050, h - .012)]
            for v in turned(rim, 8, c, size=R, turn=m + TAU / 16):
                self.add("edge", v, "stands", 1.2)
            for v in turned([(R - .049, h - .010), (0, h - .010)], 8, c, size=R, turn=m + TAU / 16):
                p = v[0]
                self.add("felt", (p, v[1], np.stack([p[:, 0], -p[:, 2]], 1), v[3]), "stands", 1.2)
            self.tops[q["id"]] = {"top": h - .010}
            # a small lamp of its own for every work, from above the walk, so that it is seen from the door
            f = np.array([math.sin(m), -math.cos(m)]) * (1 if r > 17 else -1)
            p = np.array([q["x"], q["z"]]) - f * 1.7
            self.light("each", "SPOT", [p[0], min(5.6, float(lifted(math.hypot(*p))) - .25), p[1]], 520, (1, .90, .76), .04, [q["x"], h + .08, q["z"]], wide=15, blend=.6)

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
                p, g = polar(20.0, s * rad(A0 + (k + .5) * STEP)), polar(22.4, s * rad(A0 + (k + .5) * STEP))
                q = polar(18.45, s * rad(A0 + (k + .5) * STEP))
                self.light("crest", "AREA", [q[0], 7.9, q[1]], 190, (.82, .91, 1.0), [.9, .9], [q[0], 0, q[1]], 175)
                self.light("works", "SPOT", [p[0], 6.9, p[1]], 1000, (1, .80, .58), .05, [g[0], .8, g[1]], wide=26, blend=.6)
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
