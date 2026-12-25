"""Field: arms laid down. Eight folds a side, red, with one cold line of light along each ridge."""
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
        mid = k in (3, 4)
        top = np.minimum(vault(rr) + .06, 8.2)
        loop = np.concatenate([[[0, -.02], [L, -.02]], np.stack([u, top], 1)[::-1]])
        for z in runs(PLINTH):
            self.add("iron", swept(line, z, np.linspace(0, L, 5)), "plinth", .7)
        # the shaft's stars in tin: a band that climbs from the hollow to the ridge
        near = u if half == 0 else L - u
        lo, hi = np.interp(near, [0, L], [3.30, 2.10]), np.interp(near, [0, L], [5.60, 2.62])
        w = (near > .32) & (near < L - .5)
        if mid:
            self.add("plain", flat(line, [loop], step=.5), "folds")
        else:
            i, j = np.flatnonzero(w)[[0, -1]]
            quad = np.array([(u[i], lo[i]), (u[j], lo[j]), (u[j], hi[j]), (u[i], hi[i])])
            inside, outside = rubbed(self, "worn", line, quad, "worn borders", .5)
            self.add("red", flat(line, [inside], step=.5), "folds behind the stars")
            footed(self, LOOK, line, loop, "folds", .5, [outside])
            U = np.repeat(u[w][None], 2, 0)
            V_ = np.stack([lo[w], hi[w]])
            P = line.put(U, V_, np.full(U.shape, .030))
            f = line.face(U)
            self.add("stars", grid(P, np.stack([f[..., 0], np.zeros(U.shape), f[..., 1]], -1), np.stack([U, V_], -1)), "stars", 1)
            for y, d in ((lo[w], -1), (hi[w], 1)):
                e = np.array([(-.03, 0.0), (-.03, .042), (.03, .050), (.03, 0.0)])
                U = np.repeat(u[w][None], 4, 0)
                P = line.put(U, y[None] + e[:, :1] * 1.0, np.repeat(e[:, 1:], w.sum(), 1))
                T = np.stack([U, np.repeat(np.r_[0, np.cumsum(np.hypot(*np.diff(e, axis=0).T))][:, None], w.sum(), 1)], -1)
                for i in range(3):
                    c = line.put(U[:1].mean(), float(y.mean()) + (-3, 0, 3)[i], np.array((0.03, 6, .03)[i]))
                    self.add("edge", smooth_grid(P[i:i + 2], T[i:i + 2], c), "rims", .5)
        if mid:
            for y in (1.35, 2.70, 4.05, 5.40):
                v = np.array([x for x in u if vault(np.interp(x, u, rr)) > y + .25])
                for z in runs([(-.01, y), (.008, y + .004), (.008, y + .022), (-.01, y + .026)]):
                    self.add("edge", swept(line, z, v), "seams", .5)
        if half == 0:
            # daylight in the hollow
            h = float(vault(R1))
            c = polar(R1 - .10, s * rad(A0 + (k + .5) * STEP))
            l = Line(polar(np.full(3, R1 - .16), s * np.radians([A0 + (k + .5) * STEP - .32, A0 + (k + .5) * STEP, A0 + (k + .5) * STEP + .32])), polar(18, s * rad(A0 + (k + .5) * STEP)))
            self.add("line", swept(l, np.array([(0, .42), (0, h - .35)]), l.s), "light in the hollow", .5)
            o = np.array([(0, .42), (0, h - .35), (l.L, h - .35), (l.L, .42)])
            self.add("iron", frame(l, o, [(-.01, -.03), (-.01, .05), (.10, .05), (.16, -.12)], closed=True), "slit frame", .5)
            t = polar(20.4, s * rad(A0 + (k + .5) * STEP))
            p = polar(R1 - .30, s * rad(A0 + (k + .5) * STEP))
            self.light("hollow", "AREA", [p[0], 1.75, p[1]], 20 if not mid else 24, (.78, .89, 1.0), [.22, 2.0], [t[0], 1.3, t[1]], 150)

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
            b = c + out * .24 + side * x * .16
            q = b + out * .10 + side * x * .06
            l = Line(np.stack([b, q]), c + side * x * 6 + out * -1)
            self.add("line", swept(l, np.array([(0, .30), (0, h - .5)]), l.s), "lines of light", .4)
            t = b + side * x * 2.2 + out * 1.6
            self.light("ridges", "AREA", [b[0] + side[0] * x * .08, 3.2, b[1] + side[1] * x * .08], 44, (.78, .89, 1.0), [.06, 5.4], [t[0], 3.0, t[1]], 160)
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
        return self.finish(hull, caps, self.plain())


def build():
    return Field().build()


if __name__ == "__main__":
    build()
