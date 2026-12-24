"""Relief as a height field in metres: cushions pushed out from behind, lines drawn from the front."""
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy.interpolate import CubicSpline
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter

TAU = 2 * math.pi


def turn(P, a, c=(0, 0), k=1.0, flip=False):
    P = np.asarray(P, float) * k
    if flip:
        P = P * [1, -1]
    ca, sa = math.cos(a), math.sin(a)
    return np.stack([P[..., 0] * ca - P[..., 1] * sa + c[0], P[..., 0] * sa + P[..., 1] * ca + c[1]], -1)


def way(P, n=40, closed=False):
    P = np.asarray(P, float)
    if closed:
        P = np.concatenate([P, P[:1]])
    s = np.r_[0, np.cumsum(np.maximum(np.linalg.norm(np.diff(P, axis=0), axis=1), 1e-9) ** .6)]
    return CubicSpline(s, P, bc_type="periodic" if closed else "natural")(np.linspace(0, s[-1], n))


def ribbon(P, w):
    P = np.asarray(P, float)
    t = np.gradient(P, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    n = np.stack([-t[:, 1], t[:, 0]], 1) * np.broadcast_to(np.asarray(w, float), (len(P),))[:, None] / 2
    return np.concatenate([P + n, (P - n)[::-1]])


class Relief:
    def __init__(self, wide, high, nx):
        self.px = wide / nx
        self.nx, self.ny = nx, int(round(high / self.px))
        self.wide, self.high = wide, high
        self.H = np.zeros((self.ny, nx), np.float32)
        self.on = np.zeros((self.ny, nx), bool)
        self.need = 1.5 * self.px

    def window(self, lo, hi, more=0.0):
        a = np.clip(np.floor((np.asarray(lo) - more) / self.px).astype(int), 0, [self.nx, self.ny])
        b = np.clip(np.ceil((np.asarray(hi) + more) / self.px).astype(int) + 1, 0, [self.nx, self.ny])
        return None if (b - a < 2).any() else (slice(a[1], b[1]), slice(a[0], b[0]))

    def grid(self, s):
        x = (np.arange(s[1].start, s[1].stop) + .5) * self.px
        y = (np.arange(s[0].start, s[0].stop) + .5) * self.px
        return np.meshgrid(x, y)

    def mask(self, s, P):
        im = Image.new("L", (s[1].stop - s[1].start, s[0].stop - s[0].start))
        o = np.array([s[1].start, s[0].start])
        ImageDraw.Draw(im).polygon([tuple(v) for v in P / self.px - o - .5], fill=1)
        return np.asarray(im) > 0

    def lay(self, s, m, h, base=0.0, keep=.4):
        H = self.H[s]
        H[m] = (base + h + keep * np.maximum(H, 0))[m]
        self.on[s] |= m

    def pad(self, P, high, r, base=0.0, keep=.4, fall=0.5):
        P = np.asarray(P, float)
        s = self.window(P.min(0), P.max(0), 3 * self.px)
        if s is None:
            return
        m = self.mask(s, P)
        if not m.any():
            return
        d = np.clip(edt(np.pad(m, 1))[1:-1, 1:-1] * self.px / r, 0, 1)
        self.lay(s, m, high * (1 - (1 - d) ** 2) ** fall, base, keep)

    def cut(self, P, w, deep, only=True):
        """a line drawn with the liner"""
        P = np.asarray(P, float)
        s = self.window(P.min(0), P.max(0), 4 * w)
        if s is None:
            return
        im = Image.new("L", (s[1].stop - s[1].start, s[0].stop - s[0].start))
        o = np.array([s[1].start, s[0].start])
        ImageDraw.Draw(im).line([tuple(v) for v in P / self.px - o - .5], fill=1)
        m = np.asarray(im) > 0
        if not m.any():
            return
        w = max(w, self.px * .8)
        k = deep * np.exp(-(edt(~m) * self.px / w) ** 2).astype(np.float32)
        self.H[s] -= np.where(self.on[s], k, 0) if only else k

    def ball(self, x, y, r, high, base=0.0, keep=.4):
        s = self.window((x - r, y - r), (x + r, y + r))
        if s is None:
            return
        X, Y = self.grid(s)
        d = 1 - ((X - x) ** 2 + (Y - y) ** 2) / r ** 2
        self.lay(s, d > 0, high * np.sqrt(np.maximum(d, 0)).astype(np.float32), base, keep)

    def ring(self, x, y, r, w, high, base=0.0, keep=0.0):
        s = self.window((x - r - w, y - r - w), (x + r + w, y + r + w))
        if s is None:
            return
        X, Y = self.grid(s)
        d = 1 - ((np.hypot(X - x, Y - y) - r) / (w / 2)) ** 2
        self.lay(s, d > 0, high * np.sqrt(np.maximum(d, 0)).astype(np.float32), base, keep)

    def body(self, bones, high, soft=.05, full=.16, base=0.0, keep=.25, melt=False):
        """a swollen form out of bones (x0, y0, r0, x1, y1, r1), melted into each other over `soft`"""
        b = np.asarray(bones, float)
        lo = np.minimum(b[:, :2] - b[:, 2:3], b[:, 3:5] - b[:, 5:]).min(0)
        hi = np.maximum(b[:, :2] + b[:, 2:3], b[:, 3:5] + b[:, 5:]).max(0)
        s = self.window(lo, hi, soft)
        if s is None:
            return
        X, Y = self.grid(s)
        e = np.full(X.shape, 0.0)
        for x0, y0, r0, x1, y1, r1 in b:
            dx, dy = x1 - x0, y1 - y0
            t = np.clip(((X - x0) * dx + (Y - y0) * dy) / max(dx * dx + dy * dy, 1e-9), 0, 1)
            e += np.exp(np.clip((r0 + (r1 - r0) * t - np.hypot(X - x0 - t * dx, Y - y0 - t * dy)) / soft, -40, 40))
        d = soft * np.log(np.maximum(e, 1e-12))
        q = np.clip(d / full, 0, 1)
        h = (high * np.sqrt(1 - (1 - q) ** 2)).astype(np.float32)
        if not melt:
            return self.lay(s, d > 0, h, base, keep)
        T, m, H = .10 * high, d > 0, self.H[s]
        h = h + base * np.clip(d / (.35 * full), 0, 1) ** .5
        H[m] = np.where(self.on[s], T * np.logaddexp(H / T, h / T) - T * .69 * np.exp(-np.abs(H - h) / T), h)[m].astype(np.float32)
        self.on[s] |= m

    # leaves and flowers -------------------------------------------------
    def leaf(self, x, y, a, L, high=.05, wide=.34, bend=.25, lobes=0, veins=5, base=0.0, keep=.3, fine=.006, quill=False):
        n = 46
        t = np.linspace(0, 1, n)
        c = np.stack([t * L, bend * L * t * t * .8], 1)
        w = wide * L * np.sin(np.pi * t ** .72) ** .85 * (1 - .15 * t)
        if quill:
            w = wide * L * (.45 + .55 * np.minimum(1, t * 2.2)) * np.sqrt(np.maximum(0, 1 - np.clip((t - .80) / .20, 0, 1) ** 2))
        if lobes:
            w = w * (.62 + .38 * np.abs(np.cos(np.pi * lobes * t ** .85)) ** .6)
        P = turn(ribbon(c, 2 * w * .5 + 1e-4), a, (x, y))
        self.pad(P, high, max(wide * L * .30, 1e-3), base, keep, .6)
        self.cut(turn(c[2:-3], a, (x, y)), fine * 1.5, high * .55)
        for i in range(1, veins + 1):
            k = int((.10 + .72 * i / (veins + 1)) * n)
            for e in (-1, 1):
                q = c[k] + np.array([[0, 0], [.05 * L, e * w[k] * .26], [.13 * L, e * w[min(n - 1, k + 4)] * .42]])
                self.cut(turn(way(q, 7), a, (x, y)), fine, high * .26)

    def flower(self, x, y, R, n=8, high=.07, rot=0.0, rows=2, fat=1.0, fine=.006):
        for j in range(rows):
            r = R * (1 - .34 * j)
            for i in range(n):
                a = rot + (i + .5 * (j % 2)) * TAU / n
                t = np.linspace(0, 1, 24)
                w = r * 1.25 * fat * math.pi / n * np.sin(np.pi * np.clip(t, 0, 1) ** 1.35) ** .7
                c = np.stack([r * (.12 + .88 * t), 0 * t], 1)
                self.pad(turn(ribbon(c, w + 1e-4), a, (x, y)), high * .75, r * fat * .9 / n, high * .35 * j, .15, .6)
                for e in (-.16, 0, .16):
                    self.cut(turn([(r * .3, e * r * fat * 2 / n), (r * .78, e * r * fat * 4 / n)], a, (x, y)), fine, high * .13)
        self.ball(x, y, R * .24, high * .5, high * .8, .2)
        for i in range(9):
            a = i * 2.4
            q = R * .055 * math.sqrt(i + .3) * 1.05
            self.ball(x + q * math.cos(a), y + q * math.sin(a), R * .045, high * .12, high * .10, 1)

    def fruit(self, x, y, a, L, high=.09, fine=.006):
        """a pomegranate: ball, crown, seeds seen through the split"""
        self.leaf(x, y, a + 2.2, L * .8, high * .5, .4, .2, veins=3)
        self.leaf(x, y, a - 2.2, L * .8, high * .5, .4, -.2, veins=3)
        c = turn([(L * .50, 0)], a, (x, y))[0]
        for e in (-.5, 0, .5):
            self.leaf(*turn([(L * .9, e * L * .25)], a, (x, y))[0], a + e, L * .34, high * .5, .4, 0, veins=0)
        self.ball(*c, L * .44, high, 0, .1)
        P = turn(ribbon(np.stack([np.linspace(.22, .80, 14) * L, 0 * np.arange(14)], 1), .30 * L * np.sin(np.linspace(0, np.pi, 14)) + 1e-4), a, (x, y))
        s = self.window(P.min(0), P.max(0))
        if s:
            m = self.mask(s, P)
            self.H[s] -= np.where(m, high * .22, 0)
        for i in range(4):
            for e in (-.5, .5) if i in (1, 2) else (0,):
                self.ball(*turn([(L * (.32 + .125 * i), e * L * .13)], a, (x, y))[0], L * .058, high * .20, 0, 1)

    def grapes(self, x, y, a, L, high=.05):
        rng = np.random.default_rng(int(abs(x * 97 + y * 31) * 10))
        r = L * .092
        for i, k in enumerate((1, 2, 3, 4, 4, 3, 3, 2, 1)[::-1]):
            for j in range(k):
                p = turn([(L * (.95 - i * .105), (j - (k - 1) / 2) * r * 1.85)], a, (x, y))[0]
                self.ball(*p, r * (1 + .1 * rng.standard_normal()), high, high * .25 * (i % 2), .25)
        self.leaf(x, y, a + 2.0, L * .5, high * .9, .6, .1, 3, 3)
        self.leaf(x, y, a - 2.0, L * .5, high * .9, .6, -.1, 3, 3)

    def stem(self, P, w0, w1, high=.035, fine=.005):
        P = np.asarray(P, float)
        w = np.linspace(w0, w1, len(P))
        self.pad(ribbon(P, w), high, max(w0, w1) * .5, 0, .2)
        self.cut(P, fine, high * .3)

    # the ground ----------------------------------------------------------
    def out(self):
        return edt(~self.on).astype(np.float32) * self.px

    def finish(self, seed=1, groove=.007, mat=.0015, pitch=.0165, plain=.95):
        d = self.out()
        H = gaussian_filter(self.H, .55)
        H -= groove * np.exp(-(d / .016) ** 2)
        if self.px < pitch / 3.2:
            rng = np.random.default_rng(seed)
            y, x = np.mgrid[0:self.ny, 0:self.nx].astype(np.float32) * self.px
            j = np.floor(y / (pitch * .87)).astype(int)
            u = x / pitch + .5 * (j % 2)
            i = np.floor(u).astype(int)
            J = rng.uniform(-.17, .17, (2, 64, 97)).astype(np.float32)
            r = np.hypot((u - i - .5 + J[0][j % 64, i % 97]) * pitch, (y / (pitch * .87) - j - .5 + J[1][j % 64, i % 97]) * pitch * .87)
            H -= np.where((d > .012) & (y > plain), mat * np.exp(-((r - pitch * .30) / (pitch * .12)) ** 2), 0)
        return H, d


def look(H, px, light=(-.5, .62, .6), ground=None, width=1600):
    """a quick picture of the metal, for the eye only"""
    gy, gx = np.gradient(H, px)
    n = np.dstack([-gx, -gy, np.ones_like(gx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    L = np.array(light) / np.linalg.norm(light)
    r = 2 * n[..., 2:] * n - [0, 0, 1]
    env = .16 + .55 * np.clip(r[..., 1], 0, 1) + 1.5 * np.clip(r @ L, 0, 1) ** 9 + .18 * np.clip(-r[..., 0], 0, 1)
    c = env if ground is None else env * ground
    im = Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.0) * 255).astype(np.uint8)[::-1])
    return im.resize((width, int(im.height * width / im.width)), Image.LANCZOS) if im.width > width else im
