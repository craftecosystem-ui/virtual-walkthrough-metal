"""One thick bar, slit hot with the chisel and opened: the arms are the same body as the bar.

The bar and its arms are one skin of places that hang together: the outer faces run from the bar into each arm without a joint, the inner faces come down both sides of the cut and meet in a round bottom.
Where the chisel drove the iron aside the bar swells a little. The heat is counted from the bottom of the cut, so that the picture of the skin follows the shape.
"""
import math

import numpy as np
from scipy.spatial import cKDTree

import layout as Y
from parts import faces, unit

UP = np.array([0, 1.0, 0])
KEEP = .012  # metres left empty round every piece of the picture


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def outline(box, r, m, BEND=4):
    """A square with rounded corners as places (b, a), and for each place the corner it is the middle of, or -1."""
    b0, b1, a0, a1 = box
    c = [(b1, a1, 90, -1), (b1, a0, 0, -1), (b0, a0, -90, -1), (b0, a1, 180, -1)]
    out, mid = [], []
    for i, (x, y, g, w) in enumerate(c):
        k = r[i]
        x, y = x - math.copysign(k, x - (b0 + b1) / 2), y - math.copysign(k, y - (a0 + a1) / 2)
        for j in range(BEND + 1):
            t = math.radians(g + w * 90 * j / BEND)
            out.append((x + k * math.cos(t), y + k * math.sin(t)))
            mid.append(i if j == BEND // 2 else -1)
        nx, ny, ng, _ = c[(i + 1) % 4]
        k = r[(i + 1) % 4]
        nx, ny = nx - math.copysign(k, nx - (b0 + b1) / 2) + k * math.cos(math.radians(ng)), ny - math.copysign(k, ny - (a0 + a1) / 2) + k * math.sin(math.radians(ng))
        for j in range(1, m):
            out.append((out[-1 if j == 1 else -j][0] + (nx - out[-1 if j == 1 else -j][0]) * j / m, out[-1 if j == 1 else -j][1] + (ny - out[-1 if j == 1 else -j][1]) * j / m))
            mid.append(-1)
    return np.array(out), np.array(mid)


def close(v, cap):
    """The same rows, with more between them where they lie further apart than cap."""
    v = np.asarray(v, float)
    return np.concatenate([np.linspace(a, b, max(1, math.ceil((b - a) / cap - 1e-6)) + 1)[:-1] for a, b in zip(v[:-1], v[1:])] + [v[-1:]])


class Arm:
    """L, s: the way of the arm from the bottom of the cut; A: the way its face looks; b, a: its breadth and depth along s; cell: its part of the bar, (b0, b1, a0, a1); f: how far it is twisted."""
    def __init__(self, L, s, A, b, a, cell, f=None):
        self.L, self.s, self.cell = np.asarray(L, float), np.asarray(s, float), cell
        self.f = np.zeros(len(self.s)) if f is None else np.asarray(f, float)
        self.A, self.b, self.a = np.asarray(A, float), np.asarray(b, float), np.asarray(a, float)


def unroll(P, u, v, turns=12):
    """Lays a grid of places flat with as little pull as can be, beginning from u, v: every triangle keeps its shape and may only turn."""
    h, w = u.shape
    F, X = faces(h, w), P.reshape(-1, 3)
    x = np.stack([u, v], -1).reshape(-1, 2).astype(float)
    e1, e2 = X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]
    l = np.maximum(np.linalg.norm(e1, axis=1), 1e-9)
    c = np.einsum("ij,ij->i", e1, e2) / l
    y = np.linalg.norm(np.cross(e1, e2), axis=1) / l
    a, b = x[F[:, 1]] - x[F[:, 0]], x[F[:, 2]] - x[F[:, 0]]
    y = y * (1 if np.median(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) > 0 else -1)
    q = np.stack([np.zeros((len(F), 2)), np.stack([l, 0 * l], 1), np.stack([c, y], 1)], 1)
    M = np.zeros((len(x), len(x)))
    M[0, 0] = 1
    pairs = [(0, 1, 2), (1, 2, 0), (2, 0, 1)]
    weight = []
    for i, j, k in pairs:
        d, e = q[:, i] - q[:, k], q[:, j] - q[:, k]
        t = np.clip((d * e).sum(1) / np.maximum(abs(d[:, 0] * e[:, 1] - d[:, 1] * e[:, 0]), 1e-12), .05, 20)
        weight.append(t)
        for m, n, z in ((i, i, 1), (j, j, 1), (i, j, -1), (j, i, -1)):
            np.add.at(M, (F[:, m], F[:, n]), z * t)
    M = np.linalg.inv(M)
    for _ in range(turns):
        S = sum(t[:, None, None] * (q[:, i] - q[:, j])[:, :, None] * (x[F[:, i]] - x[F[:, j]])[:, None] for t, (i, j, _k) in zip(weight, pairs))
        f = np.arctan2(S[:, 0, 1] - S[:, 1, 0], S[:, 0, 0] + S[:, 1, 1])
        R = np.stack([np.cos(f), np.sin(f), -np.sin(f), np.cos(f)], 1).reshape(-1, 2, 2)
        g = np.zeros_like(x)
        for t, (i, j, _k) in zip(weight, pairs):
            d = t[:, None] * np.einsum("ij,ijk->ik", q[:, i] - q[:, j], R)
            np.add.at(g, F[:, i], d)
            np.add.at(g, F[:, j], -d)
        x = M @ g
    x = x.reshape(h, w, 2)
    return x[..., 0], x[..., 1]


class Body:
    def __init__(self, c, front, half, y0, bar_rows, warm, arms, corner=.022, swell=.026, open_=.032, m=4, turn=None, foot=(.30, .10), seed=1, long=.80, bend=4, cap=9.0, blow=.072, deep=1.0, uneven=.0030):
        """c: the foot of the bar; y0: height of the bottom of the cut; bar_rows: heights below it; warm: height where the picture of the heat ends."""
        self.runs = []
        bar_rows = close(bar_rows, cap)
        A0 = unit(np.asarray(front, float))
        B0 = np.cross(UP, A0)
        k0 = Y.rng(79, seed)
        turn = turn or (lambda y: 0 * y)
        R = open_
        bow = np.radians([0, 13, 27, 41, 55, 72, 90])
        for arm in arms:
            b0, b1, a0, a1 = arm.cell
            z = arm.s[-1]
            outer = [abs(b1 - half) < 1e-6, abs(a0 + half) < 1e-6, abs(b0 + half) < 1e-6, abs(a1 - half) < 1e-6]  # sides after the corners 0, 1, 2, 3
            kinds = [(outer[3], outer[0]), (outer[0], outer[1]), (outer[1], outer[2]), (outer[2], outer[3])]
            near = np.r_[R * (1 - np.cos(bow)), .055, .085, .125, .17, .225, .29, .36, .44, .53, .63, .73, 9]
            near = close(np.r_[near[near < long - .04], long], cap)
            start = c + UP * y0 + (b0 + b1) / 2 * B0 + (a0 + a1) / 2 * A0
            arm.L = arm.L + (start - arm.L[0]) * smooth(.25, 0, arm.s)[:, None]
            arm.A = unit(arm.A + (A0 - arm.A) * smooth(.15, 0, arm.s)[:, None])
            rows = np.r_[near, arm.s[arm.s > long + .06]]
            rows[-1] = z
            self.hot = len(near)
            at = lambda v, q: np.stack([np.interp(v, arm.s, q[:, i]) for i in range(3)], -1)
            T = unit(np.gradient(arm.L, arm.s, axis=0))
            T = unit(T + (UP - T) * smooth(.30, 0, arm.s)[:, None])
            P = []
            for i, v in enumerate(rows):
                p, t, f = at(v, arm.L), unit(at(v, T)), at(v, arm.A)
                f = unit(f - t * (f @ t))
                x = np.cross(t, f)
                w = float(np.interp(v, arm.s, arm.f))
                f, x = math.cos(w) * f + math.sin(w) * x, math.cos(w) * x - math.sin(w) * f
                g = R * math.sin(bow[i]) if i < len(bow) else R
                hb, ha = np.interp(v, arm.s, arm.b) / 2, np.interp(v, arm.s, arm.a) / 2
                e = smooth(0, .14, v)
                hb, ha = hb * e + (1 - e) * (b1 - b0) / 2, ha * e + (1 - e) * (a1 - a0) / 2
                more = swell * math.exp(-((v + .05) / .14) ** 2)
                d = [more if o else -g for o in outer]
                box = (-hb - d[2], hb + d[0], -ha - d[1], ha + d[3])
                full = min(hb, ha)
                r = [corner * (1 - e) + e * min(corner, (.46 - .14 * smooth(.35, .8, v)) * full) if all(q) else min(.18 * full, .9 * v) if not any(q) else min(.12 * full, .45 * v) for q in kinds]
                o, mid = outline(box, r, m, bend)
                P.append(p + o[:, :1] * x + o[:, 1:] * f)
            P = np.array(P)
            # the bar below: the outer faces go on downwards
            low = []
            for y in bar_rows:
                w = half * (1 + foot[0] * math.exp(-y / foot[1])) + swell * math.exp(-((y0 - y - .05) / .14) ** 2)
                box = tuple(v if abs(abs(v) - half) > 1e-6 else math.copysign(w, v) for v in arm.cell)
                cb, ca = (box[0] + box[1]) / 2, (box[2] + box[3]) / 2
                o, _ = outline(tuple(v - q for v, q in zip(box, (cb, cb, ca, ca))), [corner if all(q) else 0 for q in kinds], m, bend)
                o = o + [cb, ca]
                f = float(turn(np.array([y]))[0])
                b, a = math.cos(f) * B0 - math.sin(f) * A0, math.cos(f) * A0 + math.sin(f) * B0
                low.append(c + UP * y + o[:, :1] * b + o[:, 1:] * a)
            low = np.array(low)
            # the ring is parted at the middle of every corner between an outer face and the cut
            n = P.shape[1]
            cut = [int(np.nonzero(mid == i)[0][0]) for i in range(4) if kinds[i][0] != kinds[i][1]]
            for i, k in enumerate(cut):
                e = cut[(i + 1) % len(cut)]
                col = np.arange(k, e + 1 + (n if e <= k else 0)) % n
                out = kinds[int(mid[k])][1]
                Q = np.concatenate([low[:, col], P[:, col]]) if out else P[:, col]
                self.runs.append(dict(P=Q, mid=np.nonzero(mid[col] >= 0)[0], out=out, first=len(low) if out else 0, arm=arm))
        self.weld()
        X = self.X
        floor = np.concatenate([self.id[i][r["first"]] for i, r in enumerate(self.runs) if not r["out"]])
        mouth = np.array([X[self.id[i][0][j]] for i, r in enumerate(self.runs) if not r["out"] for j in (0, -1)])
        # the mouth of the cut is worn round
        soft = np.exp(-(cKDTree(mouth).query(X)[0] / .030) ** 2)[:, None] * .5
        end = np.zeros(len(X), bool)
        for i, r in enumerate(self.runs):
            end[self.id[i][-1]] = True
            if r["out"]:
                end[self.id[i][0]] = True
        soft[end] = 0
        for _ in range(3):
            S, k = np.zeros_like(X), np.zeros(len(X))
            for u, v in (self.E, self.E[::-1]):
                np.add.at(S, u, X[v])
                np.add.at(k, u, 1)
            X = X + soft * (S / k[:, None] - X)
        self.X = X
        N = self.normals()
        # the blows of the hammer in true shape; inside the cut the chisel left it rougher
        inner = np.zeros(len(X))
        for i, r in enumerate(self.runs):
            if not r["out"]:
                t = np.linspace(0, 1, r["P"].shape[1])
                np.maximum.at(inner, self.id[i], np.broadcast_to(smooth(0, .08, t * (1 - t)) * half / .28, self.id[i].shape))
        wave = lambda lo, hi, k: sum(np.sin(X @ (unit(k0.normal(0, 1, 3)) * 2 * math.pi / k0.uniform(lo, hi)) + k0.uniform(0, 6.3)) for _ in range(k)) / math.sqrt(k)
        d = uneven * wave(.13, .30, 9) + inner * .0042 * wave(.07, .13, 9)
        d[end] = 0
        # the edges of the cut are torn, not cut with a knife
        torn = np.exp(-(cKDTree(mouth).query(X)[0] / .016) ** 2) * half / .37
        d = d + torn * .0030 * wave(.020, .045, 9)
        d[end] = 0
        self.X = X + N * d[:, None]
        N = self.normals()
        # where the rows lie close together the light goes over softly from one to the next
        w = np.exp(-(np.linalg.norm(self.X[self.E[0]] - self.X[self.E[1]], axis=1) / .022) ** 2)[:, None]
        for _ in range(6):
            S = N.copy()
            for u, v in (self.E, self.E[::-1]):
                np.add.at(S, u, N[v] * w * (np.einsum("ij,ij->i", N[u], N[v]) > .955)[:, None])
            N = unit(S)
        self.N = N
        # metres from the bottom of the cut; the outer faces cool sooner
        far = cKDTree(np.concatenate([self.X[floor], (self.X[floor][1:] + self.X[floor][:-1]) / 2])).query(self.X)[0]
        self.D = []
        cool = np.zeros(len(self.X))
        for i, r in enumerate(self.runs):
            Q = self.X[self.id[i]]
            a = np.concatenate([np.zeros((len(Q), 1)), np.cumsum(np.linalg.norm(np.diff(Q, axis=1), axis=2), 1)], 1)
            h = far[self.id[i]]
            if r["out"]:
                down = np.maximum(self.X[floor][:, 1].min() - Q[..., 1], 0)
                h = h + .055 * smooth(0, .10, np.hypot(np.minimum(a, a[:, -1:] - a), down))
            self.D.append(h)
            cool[self.id[i]] = h
            r["edge"] = np.abs(a[:, :, None] - a[:, None, r["mid"]]).min(2)
            m_ = Q.shape[1] // 2
            v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q[:, m_], axis=0), axis=1))]
            r["u"], r["v"] = a - a[:, m_:m_ + 1], np.broadcast_to(v[:, None], a.shape)
        # which rows wear the picture of the heat
        for i, r in enumerate(self.runs):
            y = self.X[self.id[i]][:, 0, 1]
            r["lo"] = int(np.argmin(np.abs(np.asarray(bar_rows) - warm))) if r["out"] else 0
            r["hi"] = r["first"] + self.hot
            z = slice(r["lo"], r["hi"])
            r["flat"] = r["u"][z], r["v"][z]
            if not r["out"]:  # the two faces of a cut open unlike each other
                r["flat"] = unroll(self.X[self.id[i]][z], *r["flat"])
        self.lay()
        # flat blows with crisp borders, 3 to 6 mm deep in true shape; the picture of the skin has the same blows, so the light of the body stays that of the smooth one
        self.smooth_ = self.X.copy()
        tri = np.concatenate(self.F)
        tri = tri[cool[tri].min(1) < 1.0]
        v = self.X[tri]
        area = np.linalg.norm(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]), axis=1) / 2
        n = int(area.sum() / blow ** 2 / .8)
        at, w = k0.choice(len(tri), 6 * n, p=area / area.sum()), np.sort(k0.random((6 * n, 2)), 1)
        p = np.einsum("ij,ijk->ik", np.stack([w[:, 0], w[:, 1] - w[:, 0], 1 - w[:, 1]], 1), v[at])
        keep, free = [], np.full(len(p), 9.0)
        for _ in range(n):
            i = int(np.argmax(free)) if keep else 0
            keep.append(i)
            free = np.minimum(free, np.linalg.norm(p - p[i], axis=1) * k0.uniform(.7, 1.3, len(p)))
        self.blow = cKDTree(p[keep]), k0.uniform(0, .0030, n) * deep, k0.uniform(.24, .42, n) * blow / .072 / deep
        off = (self.dish(self.smooth_)[0] - .0022 * deep) * smooth(1.0, .85, cool) * (1 - .85 * np.clip(inner, 0, 1))
        off[end] = 0
        self.X = self.X + self.N * off[:, None]

    def dish(self, P):
        """How high the iron stands over the bottom of the blows at the places P, and how far the next blow is above it: 0 on the crisp border of two."""
        tree, lift, way = self.blow
        d, i = tree.query(P, k=4)
        h = np.sort(d ** 2 / (2 * way[i]) + lift[i], 1)
        return h[:, 0], h[:, 1] - h[:, 0]

    def weld(self):
        """Places that lie on each other are one place."""
        A = np.concatenate([r["P"].reshape(-1, 3) for r in self.runs])
        key = np.round(A / 2e-4).astype(np.int64)
        _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
        back = back.reshape(-1)
        self.X, self.id, k, F = A[first], [], 0, []
        for r in self.runs:
            h, w = r["P"].shape[:2]
            self.id.append(back[k:k + h * w].reshape(h, w))
            k += h * w
            f = self.id[-1].ravel()[faces(h, w)]
            F.append(f)
        self.F = F
        e = np.concatenate([np.concatenate([i[:, :-1].ravel()[None], i[:, 1:].ravel()[None]]) for i in self.id] + [np.concatenate([i[:-1].ravel()[None], i[1:].ravel()[None]]) for i in self.id], 1)
        e = np.unique(np.sort(e[:, e[0] != e[1]], 0), axis=1)
        self.E = e

    def normals(self):
        N = np.zeros_like(self.X)
        for f, i, r in zip(self.F, self.id, self.runs):
            q = self.X[f]
            g = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
            # all rows run up and all columns run the same way round, so one sign serves the whole body
            for k in range(3):
                np.add.at(N, f[:, k], g)
        return unit(N) * self.sign()

    def sign(self):
        r = next(k for k, r in enumerate(self.runs) if r["out"])
        i = self.id[r]
        j = i.shape[1] // 2
        a, b, c = self.X[i[0, j]], self.X[i[0, j + 1]], self.X[i[1, j]]
        mid = np.mean([self.X[q[0]].mean(0) for q, w in zip(self.id, self.runs) if w["out"]], 0)
        return 1.0 if np.cross(b - a, c - a) @ (a - mid) * 1 > 0 else -1.0

    def lay(self):
        """Every piece of the skin gets its place in the picture: the outer pieces in the lower row, those of the cut above."""
        x = {True: 0.0, False: 0.0}
        tall = max(np.ptp(r["flat"][1]) for r in self.runs if r["out"]) + 2 * KEEP
        for r in self.runs:
            u, v = r["flat"]
            r["at"] = np.array([x[r["out"]] + KEEP - u.min(), (0 if r["out"] else tall) + KEEP - v.min()])
            x[r["out"]] += np.ptp(u) + 2 * KEEP
        up = max(np.ptp(r["flat"][1]) for r in self.runs if not r["out"]) + 2 * KEEP
        self.size = (max(x.values()), tall + up)

    def heat(self):
        """Places in the picture (metres) and how far each is from the bottom of the cut and from the next arris, piece by piece."""
        for r, h in zip(self.runs, self.D):
            z = slice(r["lo"], r["hi"])
            yield r["flat"][0] + r["at"][0], r["flat"][1] + r["at"][1], h[z], r["edge"][z]

    def rings(self, back):
        """Places in the light picture (metres): the faces of an arm lie side by side as they go round it, parted at the edge of the cut that lies farthest to the back."""
        out = [None] * len(self.runs)
        for arm in {id(r["arm"]): r["arm"] for r in self.runs}.values():
            mine = [k for k, r in enumerate(self.runs) if r["arm"] is arm]
            edge = [self.X[self.id[k][self.runs[k]["first"]:, 0]] @ back for k in mine]
            j = int(np.argmax([e[:self.hot].mean() for e in edge]))
            mine = mine[j:] + mine[:j]
            Q = [self.X[self.id[k]] for k in mine]
            a = [np.concatenate([np.zeros((len(p), 1)), np.cumsum(np.linalg.norm(np.diff(p, axis=1), axis=2), 1)], 1) for p in Q]
            first = [self.runs[k]["first"] for k in mine]
            wide = np.stack([w[n:, -1] for w, n in zip(a, first)])
            left = np.cumsum(wide, 0) - wide - wide.sum(0) / 2
            up = lambda p: np.linalg.norm(np.diff(p, axis=0), axis=2).mean(1)
            v = np.r_[0, np.cumsum(np.max([up(p[n:]) for p, n in zip(Q, first)], 0))]
            for k, p, w, n, x in zip(mine, Q, a, first, left):
                low = up(p[:n + 1])[::-1].cumsum()[::-1] if n else np.zeros(0)
                at = np.r_[x[0] + w[n, -1] / 2 - w[:n, -1] / 2, x]
                out[k] = np.stack([at[:, None] + w, np.broadcast_to(np.r_[-low, v][:, None], w.shape)], -1)
        return out

    def add(self, q, name, skin, plain="forged", core=None, fine=None, back=None):
        """core: the skin of the faces inside the cut, if it is another. fine: so many times the points of light, every arm one piece of the light picture, parted towards back."""
        ring = self.rings(np.asarray(back, float)) if fine else None
        arms = [id(r["arm"]) for r in self.runs]
        for n, (r, i) in enumerate(zip(self.runs, self.id)):
            P, N = self.X[i], self.N[i]
            for lo, hi, sk in ((0, r["lo"] + 1, plain), (r["lo"], r["hi"], skin), (r["hi"] - 1, len(P), plain)):
                if hi - lo < 2:
                    continue
                at = r["at"] if sk == skin else np.array([.6 + r["at"][0], .3])
                u, v = r["flat"] if sk == skin else (r["u"][lo:hi], r["v"][lo:hi])
                q.add(name if sk == skin else "limb", core if core and sk == skin and not r["out"] else sk, P[lo:hi], N[lo:hi], np.stack([u + at[0], v + at[1]], -1), faces(hi - lo, P.shape[1]), **(dict(L=ring[n][lo:hi] * fine, chart=f"{skin}~{arms.index(arms[n])}") if fine else {}))
        for arm in {id(r["arm"]): r["arm"] for r in self.runs}.values():
            C = np.concatenate([self.X[i[-1]][:-1] for r, i in zip(self.runs, self.id) if r["arm"] is arm])
            t = unit(arm.L[-1] - arm.L[-2])
            x = unit(C[0] - C.mean(0))
            q.add("limb", plain, C, np.broadcast_to(t, C.shape), np.stack([(C - C[0]) @ x, (C - C[0]) @ np.cross(t, x)], 1) + .5, np.array([[0, j, j + 1] for j in range(1, len(C) - 1)]))


def collar(q, name, p, front, half, corner, thick, high, seed, skin="forged", step=.030, blow=.045, fine=1):
    """A flat bar laid hot round the bar and hammered down, blow beside blow; its own edges are drawn a little round."""
    f, x = unit(np.asarray(front, float)), np.cross(UP, unit(np.asarray(front, float)))
    r = Y.rng(80, seed)
    o, _ = outline((-1, 1, -1, 1), [corner / half] * 4, max(2, round(2 * half / step)), 2)
    o = np.concatenate([o, o[:1]]) * half
    d = unit(np.roll(o[:-1], -1, 0) - np.roll(o[:-1], 1, 0))
    n = np.stack([-d[:, 1], d[:, 0]], 1)
    n = np.concatenate([n, n[:1]]) * np.sign((n * o[:-1]).sum())
    b = .009
    face = np.linspace(-high / 2 + b, high / 2 - b, max(3, round(high / step) + 1))
    prof = np.array([(0, -high / 2), (thick - b, -high / 2), *((thick, v) for v in face), (thick - b, high / 2), (0, high / 2)])
    u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]
    P = p + ((o + n * prof[:, None, :1])[..., None] * np.array([x, f])).sum(2) + prof[:, None, 1:] * UP
    N0 = (n[..., None] * np.array([x, f])).sum(1)
    # the blows: flat hollows that meet in crisp borders
    k = int(1.5 * u[-1] * high / blow ** 2)
    c = np.stack([r.uniform(0, u[-1], k), r.uniform(-high / 2, high / 2, k)], 1)
    lift = r.uniform(0, .0030, k)
    c, lift = np.concatenate([c, c + [u[-1], 0], c - [u[-1], 0]]), np.tile(lift, 3)
    at = np.stack(np.broadcast_arrays(u[None], prof[:, None, 1]), -1)
    dish = (((at[:, :, None] - c) ** 2).sum(-1) / .22 + lift).min(-1) - .002
    dish[:, -1] = dish[:, 0]
    P = P + (dish * (prof[:, :1] > 0))[..., None] * N0
    G = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1))
    G = unit(G)
    G[:, 0] = G[:, -1] = unit(G[:, 0] + G[:, -1])
    G = G * np.sign((G * N0).sum(-1).mean())
    G[0], G[-1] = -UP, UP
    v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]
    uv = np.stack(np.broadcast_arrays(u[None], v[:, None] + .1 * seed), -1)
    q.add(name, skin, P, G, uv, faces(len(prof), len(o)), L=uv * fine)
