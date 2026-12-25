"""Seven machines of The Ironworks as true models of ours: frames of cast iron with raised rims, worn edges, bolts, chocks, screws, gears. They follow how such machines are built, not one certain machine; when a museum's scan comes, the engine leaves out the meshes ending in @ and its name in all three files, and its entry in steps.json."""
import math

import numpy as np

from solid import faces

from layout import *
from shape import *
from level import lick, mouth

IRON, EDGE, BRIGHT = "castiron", "worn", "rolled"


class Kit:
    """All pieces of one machine, each surface in up to three steps: near, middle (about a fifth of the faces) and far (about a twentieth). The simpler surfaces borrow the near one's place in the light picture, so one bake serves all three."""

    def __init__(self, part):
        self.s, self.part, self.n = Parts(), part, 0

    def sk(self, k):
        return k + "@" + self.part

    def mark(self):
        self.n += 1
        return f"{self.part}:{self.n}"

    def low(self, step, skin, P, N, L, chart, T=None, I=None):
        """One surface of the middle or far step."""
        k = LOW[step].get(skin, skin)
        P, L = np.asarray(P, float), np.asarray(L, float)
        q = dict(L=L, chart=chart, only=step)
        T = L if T is None else np.asarray(T)
        if I is None:  # as loose faces, so that nothing thins them again and sharp corners stay sharp
            I, (P, N, T, q["L"]) = faces(*P.shape[:2]), (np.asarray(v).reshape(-1, np.shape(v)[-1]) for v in (P, N, T, L))
        self.s.add("lod", self.sk(k), P, N, T, I, **q)

    def done(self):
        """What was not built by this kit (bricks, pipes, coals, flames) gets its simpler steps by leaving out points."""
        for (name, k), ps in list(self.s.p.items()):
            for x, m in list(zip(ps, self.s.m[(name, k)])):
                if m["chart"] or m["only"]:
                    continue
                m["chart"] = self.mark()
                skin, big = k.split("@")[0], np.ptp(x[0], axis=0).max()
                if skin == "charcoal":
                    continue
                for step, least in (("middle", .15), ("far", .55)):
                    if big > least or skin in ("flames", "licks") and step == "middle":
                        j = LOW[step].get(skin, skin)
                        self.s.p.setdefault(("lodraw", self.sk(j)), []).append(x)
                        self.s.m.setdefault(("lodraw", self.sk(j)), []).append({**m, "only": step})
        return self.s

    def box(self, x, y, z, b=.012, skin=IRON, edge=EDGE, taper=0.0):
        """A block whose bevels are worn bright."""
        x0, x1 = x
        z0, z1 = z
        c, d = (x0 + x1) / 2, (z0 + z1) / 2
        loop = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
        self.plate(loop, lambda u, v, w: np.stack([c + (u - c) * (1 - taper * (w - y[0]) / (y[1] - y[0])), w, d + (v - d) * (1 - taper * (w - y[0]) / (y[1] - y[0]))], -1), y, b, skin, edge)

    def bar(self, a, b, w, h, skin=IRON):
        from machines import beam_
        q = Parts()
        beam_(q, a, b, w, h, skin)
        l = float(np.linalg.norm(np.asarray(b, float) - np.asarray(a, float)))
        for (_, k), v in q.p.items():
            for i, x in enumerate(v):
                c = self.mark()
                self.s.p.setdefault(("machine", self.sk(k)), []).append(x)
                self.s.m.setdefault(("machine", self.sk(k)), []).append({**q.m[("onlywork", k)][i], "chart": c})
                for step, least in (("middle", .025), ("far", .08)):
                    if min(w, h) > least and (i < 4 or w > .1):
                        self.low(step, k, x[0].reshape(2, 2, 3), x[1].reshape(2, 2, 3), x[2].reshape(2, 2, 2), c)

    def turn(self, prof, at, axis, n=20, skin=IRON, name="machine"):
        prof, at, w = np.asarray(prof, float), np.asarray(at, float), unit(np.asarray(axis, float))
        wide = prof[:, 0].max()
        q = Parts()
        spun(q, "x", skin, prof, at, w, n)
        near = []
        for x, m in zip(q.p[("x", skin)], q.m[("x", skin)]):
            c = self.mark()
            t = "machinefit" if wide < .08 else name
            self.s.p.setdefault((t, self.sk(skin)), []).append(x)
            self.s.m.setdefault((t, self.sk(skin)), []).append({**m, "chart": c})
            P, N, L = (np.asarray(v, float).reshape(*m["grid"], -1) for v in (x[0], x[1], x[2]))
            near.append((P, N, L, c, np.linalg.norm(P[0] - P[-1], axis=1).mean() * np.linalg.norm(np.diff(P[len(P) // 2], axis=0), axis=1).sum()))
        # directions of the columns, read from the widest ring
        best = max(((np.linalg.norm(p - at - np.outer((p - at) @ w, w), axis=1).mean(), k, i) for k, (P, *_) in enumerate(near) for i, p in enumerate(P)))
        ring = near[best[1]][0][best[2]] - at
        ring = unit(ring - np.outer(ring @ w, w))
        long = np.ptp(prof[:, 1])
        for step, tol, small, size, share, lo, hi in (("middle", .022, .018, .13, .42, 4, 14), ("far", .09, .075, .60, .24, 4, 10)):
            if wide < small or max(2 * wide, long) < size:
                continue
            cols = np.unique(np.linspace(0, n, int(np.clip(round(n * share), lo, hi)) + 1).round().astype(int))
            d = ring[cols]
            p = prof[fewer(prof, min(tol, wide * .5, .3 * (long if np.allclose(prof[0], prof[-1]) else 9)))]
            sign = -1 if prof[-1, 1] - prof[0, 1] < -1e-6 else 1
            for a, b in zip(p[:-1], p[1:]):
                e = b - a
                if np.linalg.norm(e) < .012 or max(a[0], b[0]) < .01:
                    continue
                e = e / np.linalg.norm(e) * sign
                N = d * e[1] - w * e[0]
                P = np.array([at + d * a[0] + w * a[1], at + d * b[0] + w * b[1]])
                x = max(near, key=lambda q: max(.05, (q[1][len(q[1]) // 2][cols] * N).sum(1).mean()) * math.sqrt(q[4]))
                self.low(step, skin, P, np.stack([N, N]), np.stack([x[2][0][cols], x[2][-1][cols]]), x[3])

    def rod(self, a, b, r, n=8, skin="handiron"):
        a, b = np.asarray(a, float), np.asarray(b, float)
        l = np.linalg.norm(b - a)
        self.turn([(0, 0), (r, 0), (r, l), (0, l)], a, b - a, n, skin)

    def bolt(self, p, axis, r=.024, skin=EDGE):
        self.turn([(r, 0), (r, r * 1.2), (0, r * 1.2)], p, axis, 6, skin)

    def strip(self, A, B, skin, out, step=None, ref=None, sel=None, whole=False):
        """Faces between two closed lines of the same number of points; edges sharper than 30 degrees stay sharp. Gives its place in the light picture; a simpler step takes the points `sel` of the same line."""
        if sel is not None:
            A, B = A[sel], B[sel]
        n = len(A)
        i, j = np.arange(n), (np.arange(n) + 1) % n
        f = np.cross(A[j] - A[i], B[i] - A[i]) + np.cross(A[j] - B[j], B[i] - B[j]) * -1
        f = unit(np.where(np.linalg.norm(f, axis=1, keepdims=True) > 1e-12, f, 1e-9))
        mid = (A[i] + A[j] + B[i] + B[j]) / 4
        o = np.broadcast_to(out(mid, sel) if out.__code__.co_argcount > 1 and out.__name__ == "side" else out(mid), mid.shape)
        f = f * (np.sign((f * o).sum(1, keepdims=True)) + 1e-9)
        k0, k1 = f.copy(), f.copy()
        prev, nxt = np.roll(f, 1, 0), np.roll(f, -1, 0)
        a = (f * prev).sum(1) > .866
        b = (f * nxt).sum(1) > .866
        k0[a] = unit(f[a] + prev[a])
        k1[b] = unit(f[b] + nxt[b])
        order = np.stack([i, j], 1).ravel()
        N = np.stack([k0, k1], 1).reshape(-1, 3)
        l = np.linalg.norm(A[j] - A[i], axis=1)
        u0 = np.r_[0, np.cumsum(l)]
        u = np.stack([u0[:-1], u0[1:]], 1).ravel()
        h = np.linalg.norm(B - A, axis=1).mean()
        P, T = np.stack([A[order], B[order]]), np.stack([np.stack([u, 0 * u], 1), np.stack([u, 0 * u + h], 1)])
        if step is None:
            c = self.mark()
            grid(self.s, "machine", self.sk(skin), P, np.stack([N, N]), T, chart=c)
            if whole:  # neighbours share these points; thinning one strip alone would leave T-joints
                self.s.m[("machine", self.sk(skin))][-1]["grid"] = None
            return c, u0, h
        c, w0, wh = ref
        at = np.r_[w0[:-1][np.arange(len(w0) - 1) if sel is None else sel], w0[-1]]
        v = np.stack([at[:-1], at[1:]], 1).ravel()
        self.low(step, skin, P, np.stack([N, N]), np.stack([np.stack([v, 0 * v], 1), np.stack([v, 0 * v + wh], 1)]), c, T)

    def plate(self, loop, to, w, b=.012, skin=IRON, edge=EDGE, hole=None, rim=None, under=True):
        """A flat casting: outline (and one opening) pulled through from w[0] to w[1], edges broken by b and worn; rim=(breadth, depth) lets the field lie deeper than its border."""
        loop, open_ = ccw(loop), hole is not None
        if hole is not None:
            loop, hole = matched(loop, ccw(hole))
        if rim and hole is None:  # a rim no broader than the shortest sides allow
            for k in (1, .8, .65, .5, .4, .3, .2):
                try:
                    clip(offset(loop, (rim[0] + rim[1]) * k))
                    rim = (rim[0] * k, rim[1] * k)
                    break
                except ValueError:
                    continue
            else:
                rim = None
        if rim and rim[0] <= b * 1.2:
            rim = None
        T = lambda L, h: to(L[:, 0], L[:, 1], np.full(len(L), h))
        c = to(*np.array([[*loop.mean(0), (w[0] + w[1]) / 2]]).T)[0]
        along = to(*np.array([[*loop.mean(0), w[1]]]).T)[0] - to(*np.array([[*loop.mean(0), w[0]]]).T)[0]
        along = along / np.linalg.norm(along)
        # which points the simpler steps keep, and which step is worth drawing at all
        size = max(np.ptp(T(loop, w[0]), axis=0).max(), abs(w[1] - w[0]))
        steps = []
        for step, tol, least in (("middle", .02, .12), ("far", .12, .60)):
            if size > least:
                tol = min(tol, .3 * np.ptp(loop, axis=0).min())
                k = fewer(loop, tol, True)
                k = np.union1d(k, fewer(hole, tol, True)) if hole is not None else k
                if hole is None:
                    try:
                        clip(loop[k])
                    except ValueError:
                        k = np.arange(len(loop))
                steps.append((step, k))
        for L, sg in ((loop, 1), (hole, -1)):
            if L is None:
                continue
            here, wide = T(L, w[0]), T(offset(L, -.001), w[0])

            def side(m, sel, here=here, wide=wide, sg=sg):
                a, b = (here, wide) if sel is None else (here[sel], wide[sel])
                return ((b + np.roll(b, -1, 0)) - (a + np.roll(a, -1, 0))) / 2 * sg
            ref = self.strip(T(L, w[0] + b), T(L, w[1] - b), skin, side, whole=open_)
            for step, k in steps:
                self.strip(T(L, w[0]), T(L, w[1]), skin, side, step, ref, k)
        for h, k in ((w[1], 1), (w[0], -1)):
            if k < 0 and not under:
                continue
            up = lambda m, k=k: np.broadcast_to(along * k, m.shape)
            last = []
            for L, sg in ((loop, 1), (hole, -1)):
                if L is None:
                    continue
                self.strip(T(L, h - k * b), T(offset(L, sg * b), h), edge, up, whole=open_)
                q = offset(L, sg * b)
                if rim:
                    q2 = offset(L, sg * rim[0])
                    q3 = offset(L, sg * (rim[0] + rim[1]))
                    self.strip(T(q, h), T(q2, h), skin, up, whole=open_)
                    self.strip(T(q2, h), T(q3, h - k * rim[1]), skin, up, whole=open_)
                    q = q3
                last.append(q)
            h2 = h - k * (rim[1] if rim else 0)
            if hole is not None:
                ref = self.strip(T(last[0], h2), T(last[1], h2), skin, up, whole=open_)
                for step, z in steps:
                    self.strip(T(loop, h), T(hole, h), skin, up, step, ref, z)
            else:
                L, c = last[0], self.mark()
                P = T(L, h2)
                self.s.add("machine", self.sk(skin), P, np.broadcast_to(along * k, P.shape), L, clip(L), L=L, chart=c)
                for step, z in steps:
                    P = T(loop[z], h)
                    self.low(step, skin, P, np.broadcast_to(along * k, P.shape), L[z], c, loop[z], clip(loop[z]))

    def flywheel(self, c, R, axis, rim=.11, wide=.12, arms=6, n=36):
        w = unit(np.asarray(axis, float))
        e = .012
        self.turn([(R - rim, -wide / 2 + e), (R - rim + e, -wide / 2), (R - e, -wide / 2), (R, -wide / 2 + e), (R, wide / 2 - e), (R - e, wide / 2), (R - rim + e, wide / 2), (R - rim, wide / 2 - e), (R - rim, -wide / 2 + e)], c, w, n)
        self.turn([(0, -wide * .8), (R * .15, -wide * .8), (R * .17, -wide * .6), (R * .17, wide * .6), (R * .15, wide * .8), (0, wide * .8)], c, w, 18)
        u = unit(np.cross(w, [0, 0, 1] if abs(w[2]) < .9 else [1, 0, 0]))
        v = np.cross(w, u)
        for i in range(arms):
            g = i * 2 * math.pi / arms + .26
            d, x = u * math.cos(g) + v * math.sin(g), -u * math.sin(g) + v * math.cos(g)
            t = np.linspace(R * .15, R - rim + .005, 3)
            half = np.interp(t, [t[0], t[-1]], [R * .062, R * .042])
            ring = [(1, 0), (.55, .8), (-.55, .8), (-1, 0), (-.55, -.8), (.55, -.8), (1, 0)]
            P = np.array([[np.asarray(c) + d * r + x * a * h + w * b * h * .55 for a, b in ring] for r, h in zip(t, half)])
            from solid import normals
            N = normals(P)
            m = P - P[:, :-1].mean(1, keepdims=True)
            if (N * m).sum(2).mean() < 0:
                N = -N
            q = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[0], axis=0), axis=1))]
            T, chart = np.stack([np.repeat(q[None], 3, 0), np.repeat(t[:, None], 7, 1)], -1), self.mark()
            grid(self.s, "machine", self.sk(IRON), P, N, T, chart=chart)
            for step in ("middle", "far"):  # two flat faces, one to each side
                for z in ([0, 3], [3, 6]):
                    g = np.ix_([0, 2], z)
                    m = unit(N[:, z[0] + 1:z[1]].mean((0, 1)))
                    self.low(step, IRON, P[g], np.broadcast_to(m, (2, 2, 3)), T[g], chart)

    def gear(self, c, R, teeth, axis_to, w, deep=.035, arms=5):
        """Spur wheel: toothed rim, arms, hub. axis_to(u, v, w) places it."""
        g = []
        for i in range(teeth):
            a = 2 * math.pi / teeth
            for f, r in ((-.30, R - deep), (-.17, R), (.17, R), (.30, R - deep)):
                g.append(((i + f) * a, r))
        g = np.array(g)
        loop = np.column_stack([g[:, 1] * np.cos(g[:, 0]), g[:, 1] * np.sin(g[:, 0])])
        r = R - deep - .055
        hole = np.column_stack([r * np.cos(g[:, 0]), r * np.sin(g[:, 0])])
        A = lambda u, v, h: axis_to(u + c[0], v + c[1], h)
        few = [("middle", np.arange(1, len(g), 8 if teeth > 20 else 4))] + ([("far", np.arange(1, len(g), 16))] if R > .3 else [])
        for lo, hi in ((w[0], w[1]),):
            for L, sg in ((loop, 1), (hole, -1)):
                T = lambda L, h: A(L[:, 0], L[:, 1], np.full(len(L), h))
                m = T(L, lo)
                o = A(np.zeros(1), np.zeros(1), np.full(1, lo))[0]
                f = lambda q, o=o, sg=sg: outward(q, o, A) * sg
                ref = self.strip(T(L, lo), T(L, hi), EDGE if sg > 0 else IRON, f)
                for step, z in few:
                    self.strip(T(L, lo), T(L, hi), IRON, f, step, ref, z)
            for h, k in ((lo, -1), (hi, 1)):
                ax = A(np.zeros(1), np.zeros(1), np.full(1, hi))[0] - A(np.zeros(1), np.zeros(1), np.full(1, lo))[0]
                f = lambda q, k=k: np.broadcast_to(ax * k, q.shape)
                ref = self.strip(T(loop, h), T(hole, h), IRON, f)
                for step, z in few:
                    self.strip(T(loop, h), T(hole, h), IRON, f, step, ref, z)
        o, e = (A(np.zeros(1), np.zeros(1), np.full(1, h))[0] for h in w)
        ax = unit(e - o)
        for i in range(arms):
            a = i * 2 * math.pi / arms
            p, q = (A(np.array([math.cos(a) * d]), np.array([math.sin(a) * d]), np.full(1, sum(w) / 2))[0] for d in (R * .1, r + .01))
            self.bar(p, q, .05, .035)
        l = abs(w[1] - w[0])
        self.turn([(0, -.02), (R * .17, -.02), (R * .19, 0), (R * .19, l), (R * .17, l + .02), (0, l + .02)], o, ax, 16)


def outward(q, o, A):
    """Away from the wheel's axis."""
    a = A(np.zeros(1), np.zeros(1), np.ones(1))[0] - A(np.zeros(1), np.zeros(1), np.zeros(1))[0]
    a = a / np.linalg.norm(a)
    d = q - o
    return d - (d @ a)[:, None] * a


LOW = {"middle": {"worn": IRON, "handiron": IRON, "blackiron": IRON, "ironpipe": IRON, "brass": IRON, "wood": "darkwood"}}
LOW["far"] = {**LOW["middle"], "rolled": IRON, "slagged": "brickb"}


def fewer(L, tol, closed=False):
    """The points of a line that are needed to keep it within tol of itself."""
    L = np.asarray(L, float)
    if closed:
        a = int(np.argmax(np.linalg.norm(L - L.mean(0), axis=1)))
        q = np.r_[np.arange(a, len(L)), np.arange(a + 1)]
        far = int(np.argmax(np.linalg.norm(L[q] - L[a], axis=1)))
        k = [q[:far + 1][i] for i in fewer(L[q[:far + 1]], tol)] + [q[far:][i] for i in fewer(L[q[far:]], tol)]
        return np.unique(k)
    if np.allclose(L[0], L[-1]) and len(L) > 3:
        m = int(np.argmax(np.linalg.norm(L - L[0], axis=1)))
        return np.unique(np.r_[fewer(L[:m + 1], tol), m + fewer(L[m:], tol)])
    keep = {0, len(L) - 1}

    def go(i, j):
        if j - i < 2:
            return
        d = L[j] - L[i]
        t = np.clip(((L[i + 1:j] - L[i]) @ d) / max(d @ d, 1e-12), 0, 1)
        e = np.linalg.norm(L[i + 1:j] - L[i] - t[:, None] * d, axis=1)
        k = int(np.argmax(e))
        if e[k] > tol:
            keep.add(i + 1 + k)
            go(i, i + 1 + k)
            go(i + 1 + k, j)
    go(0, len(L) - 1)
    return np.array(sorted(keep))


def ccw(L):
    L = np.asarray(L, float)
    x, y = L.T
    return L if (x * np.roll(y, -1) - np.roll(x, -1) * y).sum() > 0 else L[::-1]


def offset(L, d):
    """The closed line moved inwards by d."""
    e = np.roll(L, -1, 0) - L
    e /= np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9)
    n = np.stack([-e[:, 1], e[:, 0]], 1)
    p = np.roll(n, 1, 0)
    return L + d * (n + p) / np.maximum(1 + (n * p).sum(1, keepdims=True), .3)


def matched(A, B):
    """Outline and opening cut by the same rays from the middle of the opening, every corner of both kept."""
    c = (B.min(0) + B.max(0)) / 2
    ang = lambda L: np.arctan2(L[:, 1] - c[1], L[:, 0] - c[0])
    g = np.sort(np.concatenate([ang(A), ang(B)]))
    g = g[np.r_[True, np.diff(g) > 1e-4]]

    def cast(L):
        out = []
        for a in g:
            d = np.array([math.cos(a), math.sin(a)])
            best = None
            for p, q in zip(L, np.roll(L, -1, 0)):
                M = np.array([d, p - q]).T
                if abs(np.linalg.det(M)) < 1e-12:
                    continue
                t, k = np.linalg.solve(M, p - c)
                if t > 0 and -1e-7 <= k <= 1 + 1e-7 and (best is None or t > best):
                    best = t
            out.append(c + d * best)
        return np.array(out)
    return cast(A), cast(B)


def clip(L):
    """Ears cut from a simple closed line, counter-clockwise."""
    idx, out = list(range(len(L))), []
    cross = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    while len(idx) > 3:
        best = None
        for k in range(len(idx)):
            i, j, m = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            a, b, c = L[i], L[j], L[m]
            s = cross(a, b, c)
            if s <= 1e-10:
                continue
            if any(cross(a, b, L[q]) >= -1e-12 and cross(b, c, L[q]) >= -1e-12 and cross(c, a, L[q]) >= -1e-12 for q in idx if q not in (i, j, m)):
                continue
            fat = s / max(math.dist(a, b), math.dist(b, c), math.dist(c, a)) ** 2
            if best is None or fat > best[0]:
                best = (fat, k, (i, j, m))
        if best is None:
            break
        out.append(best[2])
        idx.pop(best[1])
    out.append(tuple(idx[:3]))
    area = lambda P: (P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]).sum() / 2
    if abs(area(L) - sum(area(L[list(q)]) for q in out)) > 1e-4:
        raise ValueError("the outline crosses itself: its rim is broader than one of its short sides allows")
    return np.array(out)


arc = lambda c, r, a, b, n: [(c[0] + r * math.cos(math.radians(g)), c[1] + r * math.sin(math.radians(g))) for g in np.linspace(a, b, n)]
ZY = lambda x0: (lambda u, v, w: np.stack([x0 + w, v, u], -1))   # outline in z and y, pulled along x
XY = lambda z0: (lambda u, v, w: np.stack([u, v, z0 + w], -1))   # outline in x and y, pulled along z


# ------------------------------------------------------------------ rolling mills

def mill(part, k=1.0, heavy=False):
    """Two-high stand: two closed housings on shoes, rolls in chocks, screws above, pinion stand and couplings beside."""
    m = Kit(part)
    a = .74 * k
    foot = [(-.62, 0), (.62, 0), (.62, .11), (.42, .20), (.35, .36), (.35, 1.86), (.29, 2.02), (.16, 2.12), (-.16, 2.12), (-.29, 2.02), (-.35, 1.86), (-.35, .36), (-.42, .20), (-.62, .11)]
    win = [(-.175, .42), (.175, .42), (.175, 1.70), (.10, 1.78), (-.10, 1.78), (-.175, 1.70)]
    y1, y2, R = .72, 1.22, .245
    for x in (-a, a):
        m.plate(np.array(foot) * [k, k] + [0, .10], ZY(x), (-.13 * k, .13 * k), .016, hole=np.array(win) * [k, k] + [0, .10], rim=(.055, .022))
        for y in (y1, y2):  # chocks with their brasses
            q = y * k + .10
            m.box((x - .115 * k, x + .115 * k), (q - .205 * k, q + .205 * k), (-.163 * k, .163 * k), .012)
            for sg in (-1, 1):
                m.turn([(.125 * k, 0), (.165 * k, 0), (.165 * k, .012), (.125 * k, .012)], (x + sg * .115 * k, q, 0), (sg, 0, 0), 20, "brass")
        # screw, its box, the cross handle
        top = 2.12 * k + .10
        m.turn([(.062, 1.52 * k + .10), (.062, top + .42), (.05, top + .43), (0, top + .43)], (x, 0, 0), (0, 1, 0), 14, BRIGHT)
        for i in range(6):
            y = top + .14 + i * .045
            m.turn([(.061, -.011), (.071, -.003), (.071, .003), (.061, .011)], (x, y, 0), (0, 1, 0), 10, EDGE)
        m.turn([(.15 * k, 0), (.15 * k, .03), (.11 * k, .055), (.105 * k, .11), (.064, .115)], (x, top, 0), (0, 1, 0), 18)
        for i in range(4):
            g = math.pi / 4 + i * math.pi / 2
            m.bolt((x + .125 * k * math.cos(g), top + .03, .125 * k * math.sin(g)), (0, 1, 0), .015)
        for g in (.5, .5 + math.pi / 2):
            d = np.array([math.cos(g), 0, math.sin(g)]) * .30
            m.rod(np.array([x, top + .365, 0]) - d, np.array([x, top + .365, 0]) + d, .017, 8)
        for z in (-.52, .52):
            for e in (-.07, .07):
                m.bolt((x + e * k, .21 * k + .10, z * k), (0, 1, 0), .026)
    # shoes under the feet, one long casting on each side
    for z in (-.50 * k, .50 * k):
        m.plate([(-.13, 0), (.13, 0), (.13, .045), (.055, .06), (.055, .085), (.10, .10), (-.10, .10), (-.055, .085), (-.055, .06), (-.13, .045)], lambda u, v, w, z=z: np.stack([w, v, z + u], -1), (-2.02 if not heavy else -1.95, a + .30), .008)
    # stays between the housings
    for y, z in ((1.93, -.22), (1.93, .22), (.30, -.36), (.30, .36)):
        y, z = y * k + .10, z * k
        m.rod((-a - .19 * k, y, z), (a + .19 * k, y, z), .026, 10)
        for sg in (-1, 1):
            m.bolt((sg * (a + .13 * k + .002), y, z), (sg, 0, 0), .046)
    # rolls: grooves that grow smaller for bars, plain for plates
    half = a - .13 * k - .02
    cuts = [(-.42, .085), (-.20, .070), (-.01, .056), (.16, .044), (.30, .034), (.42, .026)]
    for y, sg in ((y1, 1), (y2, -1)):
        r = R * k * .995
        body = [(0, -half - .30 * k), (.085 * k, -half - .30 * k), (.095 * k, -half - .29 * k), (.095 * k, -half - .20 * k), (.12 * k, -half - .19 * k), (.12 * k, -half - .01), (r - .012, -half), (r, -half + .012)]
        if not heavy:
            for c, d in cuts:
                c, d = c * k * 1.08, d * k
                body += [(r, c - d), (r - d * .72, c - d * .25), (r - d * .72, c + d * .25), (r, c + d)]
        body += [(r, half - .012), (r - .012, half), (.12 * k, half + .01), (.12 * k, half + .19 * k), (.095 * k, half + .20 * k), (.095 * k, half + .27 * k), (0, half + .27 * k)]
        m.turn(body, (0, y * k + .10, 0), (1, 0, 0), 24, BRIGHT)
        # coupling to the pinions: two sleeves on a spindle, wedged with wood
        x0 = -a - .13 * k - .05
        m.turn([(.10 * k, 0), (.155 * k, 0), (.165 * k, .012), (.165 * k, .15), (.155 * k, .162), (.10 * k, .162)], (x0 - .17, y * k + .10, 0), (1, 0, 0), 12)
        m.turn([(.10 * k, 0), (.155 * k, 0), (.165 * k, .012), (.165 * k, .15), (.155 * k, .162), (.10 * k, .162)], (x0 - .43, y * k + .10, 0), (1, 0, 0), 12)
        m.turn([(.085 * k, 0), (.085 * k, .5)], (x0 - .46, y * k + .10, 0), (1, 0, 0), 10, "handiron")
    # stand of the pinions: a closed case, joint and bolts in the middle, bearing caps on both sides
    x = -a - .13 * k - .74
    case = np.array([(-.40, 0), (.40, 0), (.40, .09), (.31, .15), (.31, 1.46), (.24, 1.58), (-.24, 1.58), (-.31, 1.46), (-.31, .15), (-.40, .09)]) * k + [0, .10]
    m.plate(case, ZY(x), (-.21, .21), .014, rim=(.05, .018))
    for y in (y1, y2):
        for sg in (-1, 1):
            m.turn([(.19 * k, 0), (.19 * k, .035), (.17 * k, .055), (.10 * k, .06), (.085 * k, .065), (0, .065)], (x + sg * .192, y * k + .10, 0), (sg, 0, 0), 20)
            for i in range(6):
                g = i * math.pi / 3
                m.bolt((x + sg * .230, y * k + .10 + .155 * k * math.sin(g), .155 * k * math.cos(g)), (sg, 0, 0), .014)
    for z in (-.335, .335):
        m.box((x - .19, x + .19), (.95 * k + .06, .95 * k + .14), (z * k - .035, z * k + .035), .008)
        for e in (-.12, 0, .12):
            m.bolt((x + e, .95 * k + .14, z * k), (0, 1, 0), .017)
    # tables before and behind: ribbed plates with guides
    for sg in (-1, 1):
        yy = .5 * (y1 + y2) * k + .10 - .075
        m.box((-half + .02, half - .02), (yy - .035, yy), tuple(sorted((sg * .275 * k, sg * .92 * k))), .008)
        for e in (-.36, 0, .36):
            m.plate([(sg * .29 * k, yy - .035), (sg * .88 * k, yy - .035), (sg * .88 * k, yy - .07), (sg * .40 * k, yy - .24)], ZY(e * k), (-.014, .014), .004)
        if not heavy and sg > 0:
            for c, d in cuts:
                m.box(((c * 1.08 + d + .010) * k - .012, (c * 1.08 + d + .010) * k + .012), (yy, yy + .055), (.27 * k, .62 * k), .005)
        for e in (-.52, .52):
            m.rod((e * k, .06, sg * .84 * k), (e * k, yy - .03, sg * .84 * k), .030, 10, IRON)
            m.turn([(.075, 0), (.075, .015), (.032, .035)], (e * k, .06, sg * .84 * k), (0, 1, 0), 12)
    # a bar left half way through
    if not heavy:
        m.rod((-.01 * k, .97 * k + .10, -.85), (-.01 * k, .97 * k + .10, 1.15), .026, 8, "blackiron")
    if heavy:
        m.flywheel((a + .62, 1.22, 0), 1.10, (1, 0, 0), .13, .15, 8, 44)
        m.rod((a + .15, 1.22, 0), (a + .98, 1.22, 0), .055, 14, BRIGHT)
        m.plate([(-.26, .0), (.26, 0), (.26, .06), (.12, .13), (.10, 1.10), (.14, 1.17), (.14, 1.30), (.09, 1.37), (-.09, 1.37), (-.14, 1.30), (-.14, 1.17), (-.10, 1.10), (-.12, .13), (-.26, .06)], ZY(a + .86), (-.07, .07), .010, rim=(.035, .014))
        for z in (-.115, .115):
            m.bolt((a + .86, 1.30, z), (0, 1, 0), .018)
    return m.done()


# ------------------------------------------------------------------ shear and punch

def shear():
    """Shearing machine: one deep frame with an open mouth, a slide moved by an eccentric behind the round cap, spur wheel, pinion and flywheel at the back."""
    m = Kit("shear")
    out = [(-.80, 0), (.78, 0), (.78, .10), (.64, .20), (.60, .62), (.60, .98), (.16, .98), *arc((.16, 1.14), .16, 270, 90, 7)[1:], (.60, 1.30), (.60, 1.98), (.52, 2.12), (.34, 2.20), (-.20, 2.20), (-.46, 2.08), (-.60, 1.84), (-.66, 1.30), (-.68, .20), (-.80, .10)]
    m.plate(out, ZY(0), (-.21, .21), .018, rim=(.075, .035))
    m.box((-.36, .36), (0, .07), (-.82, .80), .012)
    for x in (-.30, .30):
        for z in (-.66, -.1, .62):
            m.bolt((x, .07, z), (0, 1, 0), .028)
    for x in (-1, 1):  # ribs to the foot
        for z in (-.45, .30):
            m.plate([(x * .17, .06), (x * .33, .06), (x * .33, .10), (x * .19, .60), (x * .17, .60)], XY(z), (-.022, .022), .006)
    # head: guides, slide, cap of the eccentric
    m.box((-.25, .25), (1.32, 2.02), (.58, .67), .014)
    for x in (-.17, .17):
        m.box((x - .055, x + .055), (1.18, 1.72), (.665, .735), .008)
        for y in (1.26, 1.44, 1.62):
            m.bolt((x, y, .735), (0, 0, 1), .017)
    m.box((-.11, .11), (1.09, 1.66), (.60, .725), .006, BRIGHT, BRIGHT)
    m.turn([(.185, 0), (.185, .04), (.165, .062), (.07, .070), (.06, .10), (0, .10)], (0, 1.83, .665), (0, 0, 1), 26)
    for i in range(8):
        g = i * math.pi / 4 + .39
        m.bolt((.150 * math.cos(g), 1.83 + .150 * math.sin(g), .722), (0, 0, 1), .014)
    # blades: the upper one lies aslant
    m.plate([(.20, 1.055), (.72, 1.095), (.72, 1.20), (.20, 1.20)], ZY(.075), (-.018, .018), .003, BRIGHT, BRIGHT)
    m.box((-.10, .10), (1.17, 1.30), (.20, .62), .008)
    m.box((.030, .066), (.93, 1.035), (.20, .72), .003, BRIGHT, BRIGHT)
    m.box((-.15, .030), (.97, 1.032), (.18, .66), .008)
    for z in (.30, .46, .62):
        m.bolt((.094, 1.14, z), (1, 0, 0), .013)
        m.bolt((.067, .985, z), (1, 0, 0), .010)
    # drive behind: slow shaft with spur wheel, quick shaft with pinion and flywheel
    y, X, Y = 1.83, .62, 1.62
    m.rod((0, y, -.52), (0, y, -1.00), .070, 14, BRIGHT)
    m.turn([(.13, 0), (.13, .05), (.10, .075), (.071, .075)], (0, y, -.40 - .16), (0, 0, -1), 18)
    g = lambda u, v, w: np.stack([u, v, w], -1)
    m.gear((0, y), .56, 40, g, (-.93, -.83))
    m.gear((X, Y), .135, 10, g, (-.95, -.81), .035, 0)
    m.rod((X, Y, -.30), (X, Y, -1.36), .042, 12, BRIGHT)
    for z in (-.48, -.72):
        m.plate([(.16, .70), (X - .02, Y - .20), (X + .10, Y - .11), (X + .10, Y + .07), (X + .05, Y + .11), (X - .06, Y + .11), (X - .10, Y + .05), (.16, 1.30)], XY(z), (-.035, .035), .008, rim=(.03, .012))
    m.flywheel((X, Y, -1.20), .72, (0, 0, 1), .10, .10, 6, 36)
    # lever that throws it in, and a cut strip on the floor
    m.rod((-.24, 1.70, .30), (-.24, .95, .52), .014, 7)
    m.turn([(0, 0), (.026, .01), (.030, .032), (.02, .055), (0, .06)], (-.24, .92, .53), (0, -1, .29), 10, "wood")
    m.turn([(.05, 0), (.05, .05), (.03, .06), (0, .06)], (-.21, 1.70, .30), (-1, 0, 0), 12)
    return m.done()


# ------------------------------------------------------------------ hammers

def steam():
    """Steam hammer with two legs: arch, cylinder with valve chest, ram in slides, anvil block of its own."""
    m = Kit("steam")
    side = [(1.10, 0), (1.10, .22), (.97, .34), (.84, 1.10), (.66, 1.92), (.60, 2.30)]
    inn = [(-.54, 0), (-.50, .95), (-.36, 1.50), (-.31, 1.74), (.31, 1.74), (.36, 1.50), (.50, .95), (.54, 0)]
    m.plate(side + [(-x, y) for x, y in side[::-1]] + inn, XY(0), (-.19, .19), .018, rim=(.06, .030))
    for x in (-1, 1):
        m.box(tuple(sorted((x * .50, x * 1.16))), (0, .065), (-.30, .30), .012)
        for u in (.60, 1.06):
            for z in (-.24, .24):
                m.bolt((x * u, .065, z), (0, 1, 0), .028)
        m.box(tuple(sorted((x * .175, x * .315))), (1.02, 1.80), (-.13, .13), .010)  # slides
        for y in (1.12, 1.38, 1.64):
            m.bolt((x * .25, y, .13), (0, 0, 1), .018)
    m.box((-.66, .66), (2.28, 2.37), (-.36, .36), .014)
    c = [(.27, 2.37), (.38, 2.37), (.39, 2.385), (.39, 2.43), (.31, 2.445), (.285, 2.47), (.285, 3.30), (.31, 3.325), (.39, 3.34), (.39, 3.39), (.375, 3.405), (.16, 3.42), (.13, 3.47), (.05, 3.48), (0, 3.48)]
    m.turn(c, (0, 0, 0), (0, 1, 0), 30)
    for i in range(10):
        g = i * math.pi / 5
        m.bolt((.35 * math.cos(g), 3.403, .35 * math.sin(g)), (0, 1, 0), .019)
        if i % 2:
            m.bolt((.35 * math.cos(g), 2.437, .35 * math.sin(g)), (0, 1, 0), .019)
    m.box((-.15, .15), (2.55, 3.22), (.24, .47), .014)
    for y in (2.62, 2.885, 3.15):
        for x in (-.115, .115):
            m.bolt((x, y, .47), (0, 0, 1), .014)
    m.rod((0, 2.40, .37), (0, 2.56, .37), .022, 8, BRIGHT)
    # steam pipe with flanges
    p = np.array([(.0, 3.22, .36), (.0, 3.42, .36), (.10, 3.52, .33), (.42, 3.54, .20), (.60, 3.44, .08), (.62, 3.25, .02), (.62, 2.40, .0)])
    tube(m.s, "machine", m.sk("ironpipe"), p, .048, 10, up=(0, 0, 1))
    for q, d in ((p[1], (0, 1, 0)), (p[5], (0, 1, 0)), (p[6], (0, 1, 0))):
        m.turn([(.05, -.014), (.085, -.014), (.085, .014), (.05, .014)], q, d, 14)
    # ram, rod, dies, anvil block
    m.rod((0, 1.85, 0), (0, 2.42, 0), .055, 16, BRIGHT)
    m.box((-.17, .17), (1.12, 1.90), (-.15, .15), .014, IRON, BRIGHT)
    m.box((-.11, .11), (.98, 1.13), (-.17, .17), .010, "handiron", BRIGHT)
    m.box((-.44, .44), (0, .26), (-.42, .42), .020, taper=.06)
    m.box((-.32, .32), (.26, .62), (-.30, .30), .020, taper=.22)
    m.box((-.12, .12), (.62, .78), (-.19, .19), .010, "handiron", BRIGHT)
    # hand gear: lever, link, treadle bar round the foot
    m.rod((.36, 2.20, .26), (.36, 1.25, .33), .012, 7)
    m.rod((.36, 1.28, .33), (.72, 1.12, .42), .015, 7)
    m.turn([(0, 0), (.020, .006), (.026, .05), (.022, .11), (0, .12)], (.72, 1.12, .42), (.36, -.16, .09), 9, "wood")
    m.rod((0, 2.41, .37), (.36, 2.20, .26), .012, 7)
    return m.done()


def mumbling():
    """Heavy tail helve: cast cheeks, a banded timber helve, a cam wheel that pushes its tail down. Which kind the mumbling hammer of the plan is, no opened page says."""
    m = Kit("mumbling")
    cheek = [(-.72, 0), (.52, 0), (.52, .10), (.36, .18), (.22, .80), (.16, 1.42), (.06, 1.60), (-.20, 1.60), (-.30, 1.42), (-.36, .80), (-.56, .18), (-.72, .10)]
    for x in (-.46, .46):
        m.plate(cheek, ZY(x), (-.09, .09), .016, rim=(.06, .025))
        m.turn([(.15, 0), (.15, .04), (.12, .06), (0, .065)], (x + math.copysign(.066, x), 1.28, -.07), (x, 0, 0), 20)
        for z in (-.62, .42):
            m.bolt((x, .115, z), (0, 1, 0), .030)
    m.rod((-.56, 1.28, -.07), (.56, 1.28, -.07), .062, 14, BRIGHT)
    m.bar((-.46, .36, -.10), (.46, .36, -.10), .12, .12)
    # helve in three timbers under iron bands
    for y in (-.105, 0, .105):
        m.bar((0, 1.28 + y, -1.10), (0, 1.22 + y, 1.12), .27, .102, "darkwood")
    for z in (-1.02, -.55, -.30, .16, .50, .84):
        y = 1.252 - .027 * z
        m.box((-.150, .150), (y - .175, y + .175), (z - .030, z + .030), .005)
        m.bolt((.150, y, z), (1, 0, 0), .018)
    m.box((-.17, .17), (.88, 1.52), (.94, 1.22), .022, "handiron", BRIGHT)
    m.box((-.12, .12), (.78, .89), (.96, 1.20), .012, "handiron", BRIGHT)
    # anvil: block in a cast stool
    m.box((-.42, .42), (0, .30), (.72, 1.44), .020, taper=.08)
    m.box((-.26, .26), (.30, .60), (.86, 1.30), .020, taper=.20)
    m.box((-.13, .13), (.60, .74), (.94, 1.22), .010, "handiron", BRIGHT)
    # cam wheel
    c = (0, .86, -1.42)
    m.rod((-.98, c[1], c[2]), (.98, c[1], c[2]), .075, 14, "handiron")
    m.turn([(.074, -.15), (.30, -.15), (.315, -.135), (.315, .135), (.30, .15), (.074, .15)], c, (1, 0, 0), 22)
    for i in range(4):
        g = math.radians(20 + 90 * i)
        m.plate([(.29, -.10), (.46, -.045), (.475, .01), (.45, .05), (.29, .10)], lambda u, v, w, g=g: np.stack([w, c[1] + u * math.sin(g) + v * math.cos(g), c[2] + u * math.cos(g) - v * math.sin(g)], -1), (-.09, .09), .010)
    m.flywheel((-.74, c[1], c[2]), .74, (1, 0, 0), .11, .13, 6, 36)
    for x in (.44, .84):
        m.plate([(c[2] + u, v) for u, v in ((-.24, 0), (.24, 0), (.24, .06), (.12, .13), (.13, .80), (.13, .92), (.08, .99), (-.08, .99), (-.13, .92), (-.13, .80), (-.12, .13), (-.24, .06))], ZY(x), (-.055, .055), .010, rim=(.032, .012))
        for z in (-.10, .10):
            m.bolt((x, .925, c[2] + z), (0, 1, 0), .017)
    return m.done()


# ------------------------------------------------------------------ hearth and blast

def hearth():
    """Lancashire hearth: brick cased in ribbed iron plates, working door, tuyere pipe, stack."""
    m = Kit("hearth")
    B = lambda x, y, z, skin="brickb", b=.02: block(m.s, "machine", m.sk(skin), x, y, z, b)
    B((-1.42, 1.42), (0, 1.30), (-1.0, .36))
    for x in ((-1.42, -.46), (.46, 1.42)):
        B(x, (0, 1.30), (.36, .82))
    B((-.46, .46), (0, .50), (.36, .82))
    block(m.s, "machine", m.sk("slagged"), (-.46, .46), (1.05, 1.30), (.36, .82), .01, under=True)
    B((-1.15, 1.15), (1.40, 2.15), (-1.0, .10))
    B((-.42, .42), (2.15, 5.4), (-1.0, -.2))
    m.plate([(-1.50, 1.30), (1.50, 1.30), (1.50, 1.40), (-1.50, 1.40)], XY(0), (-1.05, .95), .012)
    door = [(-.38, .55), (.38, .55), (.38, .98), *arc((0, .98), .38, 0, 180, 9)[1:-1], (-.38, .98)]
    m.plate([(-.66, .30), (.66, .30), (.66, 1.30), (-.66, 1.30)], XY(.85), (-.03, .03), .008, hole=np.array(door) * [1, .86] + [0, .10], rim=(.05, .015))
    for x in (-1.40, -.98, .98, 1.40):
        m.plate([(.80, 0), (.96, 0), (.96, .06), (.90, .14), (.90, 1.30), (.80, 1.30)], ZY(x), (-.055, .055), .008)
        for y in (.30, .75, 1.18):
            m.bolt((x, y, .90), (0, 0, 1), .020)
    for x in (-1.19, 1.19):
        for y in (.05, .70):
            m.plate([(x - .15, y), (x + .15, y), (x + .15, y + .58), (x - .15, y + .58)], XY(.84), (-.02, .02), .006, rim=(.03, .010))
    m.box((-.70, .70), (.44, .52), (.80, 1.12), .012)
    for x in (-.5, .5):
        m.plate([(.86, .44), (1.08, .44), (.86, .16)], ZY(x), (-.02, .02), .005)
    mouth(m.s, "machinefire", (-.46, .47, .37), (.92, 0, 0), (0, .60, 0))
    H = Heap(77)
    for i in range(34):
        H.lump((H.rng.uniform(-.40, .40), .515 + H.rng.uniform(0, .05), H.rng.uniform(.42, .74)), H.rng.uniform(.7, 1.2) * np.array([.055, .035, .050]), .3)
    H.give(m.s, "machinefire", "charcoal")
    for i, (x, z, h) in enumerate(((-.30, .50, .34), (-.10, .60, .24), (.10, .48, .38), (.29, .62, .26), (.0, .70, .16))):
        lick(m.s, "machinefire", x, .53, z, .17, h, i)
    tube(m.s, "machine", m.sk("ironpipe"), np.array([(1.40, .85, -.3), (1.72, .85, -.3), (1.86, .95, -.3), (1.88, 1.2, -.34), (1.88, 2.3, -.7)]), .085, 12, up=(0, 0, 1))
    m.turn([(.086, -.02), (.135, -.02), (.135, .02), (.086, .02)], (1.60, .85, -.3), (1, 0, 0), 16)
    m.rod((-.60, .60, 1.06), (.58, .60, 1.00), .013, 6)
    m.plate([(-1.18, 2.12), (1.18, 2.12), (1.18, 2.20), (-1.18, 2.20)], XY(0), (-1.02, .13), .008)
    return m.done()


def engine():
    """Blowing engine: steam cylinder and blowing tub under one beam, columns, crank and flywheel."""
    m = Kit("engine")
    m.plate([(-2.0, 0), (2.0, 0), (2.0, .34), (-2.0, .34)], XY(0), (-.62, .62), .016, rim=(.07, .03))
    for x in (-1.85, -.6, .6, 1.85):
        for z in (-.52, .52):
            m.bolt((x, .34, z), (0, 1, 0), .028)

    def tub(x, r, h, n):
        m.turn([(r, .34), (r + .10, .34), (r + .11, .352), (r + .11, .40), (r + .02, .415), (r, .44), (r, .34 + h - .10), (r + .02, .34 + h - .075), (r + .11, .34 + h - .06), (r + .11, .34 + h), (r + .09, .34 + h + .014), (.17, .34 + h + .03), (.13, .34 + h + .12), (.05, .34 + h + .13)], (x, 0, 0), (0, 1, 0), 32)
        for i in range(n):
            g = (i + .5) * 2 * math.pi / n
            m.bolt((x + (r + .065) * math.cos(g), .34 + h + .010, (r + .065) * math.sin(g)), (0, 1, 0), .019)
        m.rod((x, .34 + h + .10, 0), (x, 2.72, 0), .038, 12, BRIGHT)
    tub(-1.32, .36, 1.35, 10)
    tub(1.25, .52, 1.15, 12)
    m.box((-1.46, -1.18), (.72, 1.50), (.30, .52), .012)
    for y in (.80, 1.11, 1.42):
        for x in (-1.43, -1.21):
            m.bolt((x, y, .52), (0, 0, 1), .013)
    # fluted columns with an entablature
    for z in (-.36, .36):
        for x in (-.20, .20):
            m.turn([(.13, .34), (.13, .40), (.10, .44), (.085, .50), (.072, 2.36), (.10, 2.42), (.12, 2.44), (.12, 2.50), (0, 2.50)], (x, 0, z), (0, 1, 0), 14)
    for z in (-.36, .36):
        m.box((-.36, .36), (2.50, 2.62), (z - .10, z + .10), .012)
        m.plate([(-.16, 2.62), (.16, 2.62), (.13, 2.72), (.12, 2.90), (.07, 2.98), (-.07, 2.98), (-.12, 2.90), (-.13, 2.72)], XY(z), (-.07, .07), .008)
    m.rod((0, 2.82, -.46), (0, 2.82, .46), .055, 14, BRIGHT)
    beam = [(-1.62, 2.74), (-1.30, 2.70), (-.10, 2.56), (.10, 2.56), (1.26, 2.70), (1.42, 2.74), (1.42, 2.90), (1.26, 2.94), (.10, 3.08), (-.10, 3.08), (-1.30, 2.94), (-1.62, 2.90)]
    m.plate(beam, XY(0), (-.075, .075), .012, rim=(.05, .025))
    for x in (-1.55, -1.32, 0, 1.25):
        for sg in (-1, 1):
            m.turn([(.085 if x else .15, 0), (.085 if x else .15, .03), (.05, .045), (0, .05)], (x, 2.82, sg * .073), (0, 0, sg), 16)
    # crank at the back, wheel beside
    m.rod((-1.55, 2.80, -.12), (-1.55, 1.30, -.80), .030, 10)
    c = np.array([-.95, 1.25, -.98])
    m.flywheel(c, 1.12, (0, 0, 1), .12, .13, 8, 44)
    m.rod(c - [0, 0, .20], c + [0, 0, .36], .055, 14, BRIGHT)
    m.plate([(-1.02, 1.17), (-.88, 1.17), (-.90, 1.30), (-1.50, 1.37), (-1.62, 1.33), (-1.62, 1.22), (-1.50, 1.20)], XY(-.76), (-.035, .035), .008)
    m.plate([(-1.20, .30), (-.70, .30), (-.78, .42), (-.82, 1.14), (-.80, 1.34), (-.88, 1.40), (-1.02, 1.40), (-1.10, 1.34), (-1.08, 1.14), (-1.12, .42)], XY(-.66), (-.05, .05), .008)
    return m.done()


FORM = {"mumbling hammer": mumbling, "Lancashire hearth": hearth, "steam hammer": steam, "blowing engine": engine, "rolling mill": lambda: mill("mill"), "heavy rolling mill": lambda: mill("heavymill", 1.10, True), "shear": shear}
