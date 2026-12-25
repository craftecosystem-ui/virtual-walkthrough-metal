import math

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, label
from scipy.spatial import cKDTree

smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def dense(P, step):
    P = np.asarray(P, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, :2], axis=0), axis=1))]
    n = max(3, int(math.ceil(s[-1] / step)) + 1)
    t = np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, P[:, i]) for i in range(P.shape[1])], 1), t


class Yarn:
    def __init__(self, wide, high, w, h, x0=0.0, y0=0.0, wrap=(False, False), base=-1.0):
        self.W, self.H, self.w, self.h, self.x0, self.y0, self.wrap = wide, high, w, h, x0, y0, wrap
        self.px, self.py = wide / w, high / h
        self.Z = np.full((h, w), base, np.float32)
        self.S, self.D = np.zeros((h, w), np.float32), np.zeros((h, w), np.float32)
        self.R, self.I = np.zeros((h, w), np.float32), np.full((h, w), -1, np.int32)
        self.n = 0

    def lay(self, P, r, z=0.0, flat=1.0, key=None):
        P = np.asarray(P, float)
        n = len(P)
        r = np.broadcast_to(np.asarray(r, float), (n,))
        z = np.broadcast_to(np.asarray(z, float), (n,))
        q, s = dense(np.stack([P[:, 0], P[:, 1], r, z], 1), max(min(self.px, self.py) * .8, float(r.min()) * .22))
        key = self.n if key is None else key
        self.n += 1
        top = float(q[:, 2].max())
        d = np.gradient(q[:, :2], axis=0)
        d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-12)
        lift, grow = (np.gradient(q[:, i], np.maximum(s, np.arange(len(s)) * 1e-9)) for i in (3, 2))
        shifts = [(i, j) for i in ((-1, 0, 1) if self.wrap[0] else (0,)) for j in ((-1, 0, 1) if self.wrap[1] else (0,))]
        tree = None
        for i, j in shifts:
            o = np.array([self.x0 - i * self.W, self.y0 - j * self.H])
            lo, hi = q[:, :2].min(0) - top - o, q[:, :2].max(0) + top - o
            a0, a1 = max(0, int(lo[0] / self.px)), min(self.w, int(hi[0] / self.px) + 1)
            b0, b1 = max(0, int(lo[1] / self.py)), min(self.h, int(hi[1] / self.py) + 1)
            if a0 >= a1 or b0 >= b1:
                continue
            if tree is None:
                tree = cKDTree(q[:, :2])
            x, y = np.meshgrid((np.arange(a0, a1) + .5) * self.px + o[0], (np.arange(b0, b1) + .5) * self.py + o[1])
            p = np.stack([x.ravel(), y.ravel()], 1)
            _, k = tree.query(p, distance_upper_bound=top * 1.02, workers=1)
            on = np.flatnonzero(k < len(q))
            if not len(on):
                continue
            k = k[on]
            e = p[on] - q[k, :2]
            along = np.einsum("ij,ij->i", e, d[k])
            side = e[:, 1] * d[k, 0] - e[:, 0] * d[k, 1]
            end = ((k == 0) & (along < 0)) | ((k == len(q) - 1) & (along > 0))
            step = np.where(end, 0, along)
            rr = np.maximum(q[k, 2] + step * grow[k], 1e-6)
            dist = np.where(end, np.hypot(along, side), np.abs(side)) / rr
            ok = dist < 1
            on, k, side, along, dist, step, rr = on[ok], k[ok], side[ok], along[ok], dist[ok], step[ok], rr[ok]
            H = q[k, 3] + step * lift[k] + np.sqrt(1 - dist ** 2) * rr * flat
            r_, c_ = np.divmod(on, a1 - a0)
            r_, c_ = r_ + b0, c_ + a0
            up = H > self.Z[r_, c_]
            r_, c_ = r_[up], c_[up]
            self.Z[r_, c_] = H[up]
            self.S[r_, c_] = (s[k] + along)[up]
            self.D[r_, c_] = (side / q[k, 2])[up]
            self.R[r_, c_] = q[k, 2][up]
            self.I[r_, c_] = key
        return key

    def ball(self, c, r, z=0.0, flat=1.0):
        t = np.linspace(-1, 1, 3)[:, None] * r * .02
        return self.lay(np.asarray(c, float) + t * [1, .3], r, z, flat)

    def press(self, c, a, L, W, deep):
        xs, ys = (np.arange(self.w) + .5) * self.px + self.x0 - c[0], (np.arange(self.h) + .5) * self.py + self.y0 - c[1]
        if self.wrap[0]:
            xs = (xs + self.W / 2) % self.W - self.W / 2
        if self.wrap[1]:
            ys = (ys + self.H / 2) % self.H - self.H / 2
        i, j = np.flatnonzero(np.abs(ys) < max(L, W) * 1.5), np.flatnonzero(np.abs(xs) < max(L, W) * 1.5)
        if not len(i) or not len(j):
            return
        x, y = np.meshgrid(xs[j], ys[i])
        u, v = (x * math.cos(a) + y * math.sin(a)) / L, (y * math.cos(a) - x * math.sin(a)) / W
        q = np.hypot(u, v)
        at = np.ix_(i, j)
        z = self.Z[at]
        on = z > -.9
        if not on.any():
            return
        near = on & (q < 1.15)
        top = np.percentile(z[near], 92) if near.any() else float(z[on].max())
        ridge = np.cos(2 * np.pi * np.hypot(u * L + L * .25, v * W * 1.1) / .00115) * smooth(.98, .55, q) * .00011 if min(self.px, self.py) < .0005 else 0
        face = top + deep * (.35 - 1.35 * smooth(1.12, .10, q)) + ridge
        rim = deep * .30 * np.exp(-((q - 1.10) / .13) ** 2)
        k = smooth(1.12, .92, q)
        w = np.minimum(np.maximum(z, face - deep * .55), face)
        self.Z[at] = np.where(on, z * (1 - k) + w * k + rim * (z > top - deep), z)

    def tie(self, r, rounds=60):
        for n in range(rounds):
            mark, count = label(self.Z > -.9, np.ones((3, 3)))
            if count < 2:
                return n
            size = np.bincount(mark.ravel())
            size[0] = 0
            main = mark == size.argmax()
            d, (i, j) = distance_transform_edt(~main, sampling=(self.py, self.px), return_indices=True)
            d = np.where((mark > 0) & ~main, d, 1e9)
            b, a = np.unravel_index(d.argmin(), d.shape)
            k = mark[b, a]
            ys, xs = np.nonzero(mark == k)
            c = np.array([xs.mean(), ys.mean()])
            ends = [(a, b)]
            if max(np.ptp(xs) * self.px, np.ptp(ys) * self.py) > .11:
                e = np.array([a, b]) - c
                away = (xs - c[0]) * e[0] + (ys - c[1]) * e[1] < -.3 * np.hypot(*e) * np.hypot(xs - c[0], ys - c[1])
                if away.any():
                    q = d[ys[away], xs[away]].argmin()
                    if d[ys[away][q], xs[away][q]] < .16:
                        ends.append((xs[away][q], ys[away][q]))
            for a, b in ends:
                p = np.array([(a + .5) * self.px + self.x0, (b + .5) * self.py + self.y0])
                g = np.array([(j[b, a] + .5) * self.px + self.x0, (i[b, a] + .5) * self.py + self.y0])
                u = (g - p) / max(np.linalg.norm(g - p), 1e-9)
                self.lay(np.stack([p - u * r * .8, (p + g) / 2 + r * .3 * np.array([-u[1], u[0]]), g + u * r * .8]), r, -r * .3)
        return rounds

    def slope(self, sigma=.6, limit=3.0):
        Z = np.where(self.Z < -.9, self.floor(), self.Z)
        mode = ["wrap" if self.wrap[1] else "nearest", "wrap" if self.wrap[0] else "nearest"]
        Z = gaussian_filter(Z, sigma, mode=mode)
        pad = np.pad(Z, 1, mode="wrap") if all(self.wrap) else np.pad(np.pad(Z, ((1, 1), (0, 0)), mode="wrap" if self.wrap[1] else "edge"), ((0, 0), (1, 1)), mode="wrap" if self.wrap[0] else "edge")
        gx, gy = (pad[1:-1, 2:] - pad[1:-1, :-2]) / (2 * self.px), (pad[2:, 1:-1] - pad[:-2, 1:-1]) / (2 * self.py)
        return np.stack([gx, gy], -1).clip(-limit, limit).astype(np.float32)

    def floor(self):
        on = self.Z > -.9
        return float(self.Z[on].min()) if on.any() else 0.0

    def hollow(self, size):
        Z = np.where(self.Z < -.9, self.floor(), self.Z)
        mode = ["wrap" if self.wrap[1] else "nearest", "wrap" if self.wrap[0] else "nearest"]
        s = (size / self.py, size / self.px)
        return np.clip((gaussian_filter(Z, s, mode=mode) - Z) / size, -1, 1)
