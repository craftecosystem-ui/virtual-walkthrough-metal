import math

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree

from paint import V, mix, noise, slope, smooth

GOLD = V(1.0, .755, .315)
OLD = V(.56, .255, .045)
SHEET = V(.90, .590, .175)
WORN = V(.66, .315, .050)
SEAM = V(.120, .042, .008)


class Lay:
    def __init__(self, W, H, px, wrap=(True, False), seed=1):
        self.w, self.hh = int(round(W / px)), int(round(H / px))
        self.W, self.H, self.px, self.py, self.wrap = W, H, W / self.w, H / self.hh, wrap
        self.h = np.zeros((self.hh, self.w), np.float32)
        self.on, self.tag = np.zeros_like(self.h), np.zeros_like(self.h)
        self.rng = np.random.default_rng(seed)
        self.grains_n = 0

    def at(self, x0, x1, y0, y1):
        i = np.arange(int(math.floor(y0 / self.py - .5)), int(math.ceil(y1 / self.py + .5)))
        j = np.arange(int(math.floor(x0 / self.px - .5)), int(math.ceil(x1 / self.px + .5)))
        X, Y = np.meshgrid((j + .5) * self.px, (i + .5) * self.py)
        ii, jj = i, j
        if self.wrap[1]:
            ii = i % self.hh
        else:
            k = (i >= 0) & (i < self.hh)
            ii, X, Y = i[k], X[k], Y[k]
        if self.wrap[0]:
            jj = j % self.w
        else:
            k = (j >= 0) & (j < self.w)
            jj, X, Y = j[k], X[:, k], Y[:, k]
        return X, Y, np.ix_(ii, jj)

    def put(self, at, h, on, tag):
        a, b = self.h[at], self.on[at]
        up = (h > a) & (on > 0)
        self.h[at] = np.where(up, a + (h - a) * np.minimum(on, 1), a)
        self.on[at] = np.maximum(b, on)
        self.tag[at] = np.where(up, tag, self.tag[at])

    def grain(self, x, y, r, base=0.0):
        X, Y, at = self.at(x - r - self.px, x + r + self.px, y - r - self.py, y + r + self.py)
        if not X.size:
            return
        d = np.hypot(X - x, Y - y)
        self.put(at, base + r * .35 + np.sqrt(np.maximum(r * r - d * d, 0)), np.clip((r - d) / self.px + .5, 0, 1), self.rng.random())
        self.grains_n += 1

    def row(self, P, r, gap=2.12, loose=.05, close=False, base=0.0):
        P = np.asarray(P, float)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        R = r if hasattr(r, "__len__") else (r, r)
        t, out = 0.0, []
        while t <= s[-1] + 1e-9:
            k = R[0] + (R[1] - R[0]) * t / max(s[-1], 1e-9)
            out.append((t, k))
            t += k * gap
        k = s[-1] / out[-1][0] if close is False and len(out) > 1 else s[-1] / (out[-1][0] + out[-1][1] * gap) if len(out) > 1 else 1
        for t, g in out:
            p = [np.interp(t * k, s, P[:, i]) for i in (0, 1)]
            e = self.rng.normal(0, loose * g, 2)
            self.grain(p[0] + e[0], p[1] + e[1], g * (1 + self.rng.normal(0, .035)), base)

    def triangle(self, x, y, wide, r, up=1, gap=2.1):
        n = int(wide / (r * gap)) + 1
        for j in range(n):
            for i in range(n - j):
                self.grain(x + (i - (n - 1 - j) / 2) * r * gap + self.rng.normal(0, r * .05), y + up * j * r * gap * .8660, r * (1 + self.rng.normal(0, .04)))

    def wire(self, P, r, twist=0.0, base=0.0):
        P = np.asarray(P, float)
        cut = .4 * min([self.W] * self.wrap[0] + [self.H] * self.wrap[1] + [1e9])
        k = [np.linspace(0, 1, int(np.linalg.norm(b - a) / cut) + 2)[1:, None] * (b - a) + a for a, b in zip(P[:-1], P[1:])]
        P = np.concatenate([P[:1], *k])
        s, tag = 0.0, self.rng.random()
        for a, b in zip(P[:-1], P[1:]):
            L = float(np.linalg.norm(b - a))
            if L < 1e-9:
                continue
            u = (b - a) / L
            X, Y, at = self.at(min(a[0], b[0]) - r - self.px, max(a[0], b[0]) + r + self.px, min(a[1], b[1]) - r - self.py, max(a[1], b[1]) + r + self.py)
            if X.size:
                t = np.clip((X - a[0]) * u[0] + (Y - a[1]) * u[1], 0, L)
                d = np.hypot(X - a[0] - t * u[0], Y - a[1] - t * u[1])
                h = np.sqrt(np.maximum(r * r - d * d, 0))
                if twist:
                    side = (X - a[0]) * -u[1] + (Y - a[1]) * u[0]
                    h = h * (.45 + .55 * np.abs(np.cos(math.pi * (s + t) / twist + 1.25 * side / r)) ** .6)
                self.put(at, base + r * .3 + h, np.clip((r - d) / self.px + .5, 0, 1), tag)
            s += L

    def leaf(self, P, high, bevel, vein=None):
        P = np.asarray(P, float)
        lo, hi = P.min(0) - 3 * self.px, P.max(0) + 3 * self.px
        X, Y, at = self.at(lo[0], hi[0], lo[1], hi[1])
        if not X.size:
            return
        k = 3
        im = Image.new("L", (X.shape[1] * k, X.shape[0] * k))
        ImageDraw.Draw(im).polygon([((x - X[0, 0]) / self.px * k + k / 2, (y - Y[0, 0]) / self.py * k + k / 2) for x, y in P], fill=255)
        on = np.asarray(im.resize((X.shape[1], X.shape[0]), Image.BOX), np.float32) / 255
        d = distance_transform_edt(on > .5) * self.px
        h = high * np.sin(np.clip(d / bevel, 0, 1) * math.pi / 2)
        self.put(at, h, on, self.rng.random())

    def share(self):
        return float(self.on.mean())

    def skin(self, dark=((.020, .0125, .0110), (.052, .030, .025)), rough=(.29, .14), ground=.44, warm=1.0, cloud=1.4, seed=5, beat=.0011):
        a = noise(self.hh, self.w, self.px, cloud, cloud / 12, 1.0, seed)
        b = noise(self.hh, self.w, self.px, cloud / 5, max(4 * self.px, cloud / 160), .9, seed + 1)
        wide = gaussian_filter(self.h, .007 / self.px, mode="wrap")
        thick = gaussian_filter(self.on, .006 / self.px, mode="wrap")
        deep = np.clip((wide - self.h) / .006, 0, 1) * self.on
        dirt = np.clip(.80 * smooth(.02, .7, deep) + .30 * smooth(.6, 2.0, a) + .16 * smooth(.3, 2.0, b), 0, .9)
        gold = GOLD * (.88 + .12 * self.tag)[..., None] * warm
        gold = mix(gold, OLD, dirt)
        base = mix(V(*dark[0]), V(*dark[1]), np.clip(.45 + .28 * a + .12 * b, 0, 1)) * (1 - .55 * np.clip(thick * (1 - self.on) * 1.6, 0, 1))[..., None]
        colour = base + (gold - base) * self.on[..., None]
        r = (ground + .06 * b + .03 * a) * (1 - self.on) + (rough[0] + rough[1] * dirt + .025 * b + .05 * (self.tag - .5)) * self.on
        h = self.h + noise(self.hh, self.w, self.px, .16, .05, .3, seed + 2) * beat * (1 - self.on)
        return colour, np.clip(r, .1, .9), self.on, slope(h, self.px, False), 1 - .75 * dirt

    def inside(self, P, soft=0.0):
        im = Image.new("L", (self.w, self.hh))
        for k in (-1, 0, 1):
            ImageDraw.Draw(im).polygon([((x + k * self.W) / self.px, y / self.py) for x, y in P], fill=255)
        a = np.asarray(im, np.float32) / 255
        return gaussian_filter(a, soft / self.px) if soft else a

    def sheet(self, tone=0.0, shine=0.0, pitch=.013, depth=.0007, cloud=1.4, seed=5):
        a = noise(self.hh, self.w, self.px, cloud, cloud / 12, 1.0, seed)
        b = noise(self.hh, self.w, self.px, cloud / 5, max(4 * self.px, cloud / 160), .9, seed + 1)
        dent = punched(self.hh, self.w, self.px, pitch, seed)
        wide = gaussian_filter(self.h, .007 / self.px, mode="wrap")
        deep = np.clip((wide - self.h) / .006, 0, 1) * self.on
        dirt = np.clip(.72 * smooth(.02, .7, deep) + .16 * smooth(.6, 2.0, a), 0, .85)
        near = gaussian_filter(self.on, .0075 / self.px, mode="wrap")
        far = gaussian_filter(self.on, .022 / self.px, mode="wrap")
        seam = np.clip(smooth(.03, .30, near) * .80 + .22 * smooth(.02, .30, far), 0, .92) * (1 - self.on)
        old = np.clip(.30 + .035 * a + .012 * b + .20 * dent * (1 - .5 * np.clip(shine, 0, 1)) - tone, 0, .9)
        ground = mix(SHEET, WORN, old)
        ground = mix(ground, SEAM, seam)
        grain = mix(GOLD * (.92 + .08 * self.tag)[..., None], OLD, dirt)
        colour = ground + (grain - ground) * self.on[..., None]
        blow, rub = hammered(self.hh, self.w, self.px, seed)
        r = (.335 + .012 * b + .030 * a + .07 * dent - .075 * shine + .045 * rub + .20 * seam) * (1 - self.on) + (.33 + .14 * dirt + .02 * b) * self.on
        h = self.h - (dent * depth * (1 - .6 * np.clip(shine, 0, 1)) + .0011 * smooth(.05, .5, near)) * (1 - self.on)
        h = h + (blow * (1 - .75 * np.clip(shine, 0, 1)) + rub * .000022) * (1 - self.on)
        return colour, np.clip(r, .18, .85), 1 - .8 * seam, slope(h, self.px, False), 1 - .7 * np.maximum(dirt * self.on, seam)


def punched(hh, w, px, pitch, seed):
    n = 384
    k = max(8, int(round(n * px / pitch)))
    k += k % 2
    rng = np.random.default_rng(seed)
    g = np.stack(np.meshgrid(np.arange(k), np.arange(k), indexing="ij"), -1).reshape(-1, 2).astype(float)
    g[:, 1] += .5 * (g[:, 0] % 2)
    g = ((g + .5 + rng.normal(0, .11, g.shape)) / k % 1) * n
    y, x = np.meshgrid(np.arange(n) + .5, np.arange(n) + .5, indexing="ij")
    d = cKDTree(g, boxsize=n).query(np.stack([y.ravel(), x.ravel()], 1))[0].reshape(n, n) * k / n
    t = np.clip(1 - (d / .43) ** 2, 0, 1).astype(np.float32)
    return np.tile(t, (hh // n + 1, w // n + 1))[:hh, :w]


def hammered(hh, w, px, seed, step=.055, bow=.80):
    n = int(round(1.2 / px))
    k = int(round(n * px / step))
    k += k % 2
    rng = np.random.default_rng(seed + 40)
    g = np.stack(np.meshgrid(np.arange(k), np.arange(k), indexing="ij"), -1).reshape(-1, 2).astype(float)
    g[:, 1] += .5 * (g[:, 0] % 2)
    g = ((g + .5 + rng.uniform(-.30, .30, g.shape)) / k % 1) * n
    y, x = np.meshgrid(np.arange(n) + .5, np.arange(n) + .5, indexing="ij")
    d, i = cKDTree(g, boxsize=n).query(np.stack([y.ravel(), x.ravel()], 1), workers=2)
    deep = rng.uniform(.7, 1.3, len(g)) / bow
    blow = (.5 * (d * px) ** 2 * deep[i]).reshape(n, n).astype(np.float32)
    blow = gaussian_filter(blow, max(.6, .0035 / px), mode="wrap")
    rub = gaussian_filter(rng.standard_normal((n, n)), (max(.5, .0012 / px), .045 / px), mode="wrap")
    rub += gaussian_filter(rng.standard_normal((n, n)), (.045 / px, max(.5, .0012 / px)), mode="wrap") * .5
    rub = (rub / rub.std()).astype(np.float32)
    t = lambda q: np.tile(q, (hh // n + 1, w // n + 1))[:hh, :w]
    return t(blow), t(np.clip(rub, -2.5, 2.5))
