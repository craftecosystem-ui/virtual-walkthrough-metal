import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom

sys.path.insert(0, str(Path(__file__).parent))
import shapes as G
from tiles import C, HERE, SKIN, Sheet, broad, mix, noise, save, smooth, swell

pointed = lambda t: np.interp(t, [0, .12, .30, .50, .66, .79, .89, .96, 1], [.30, .52, .84, 1.0, .93, .71, .42, .16, 0])
narrow = lambda t: np.interp(t, [0, .15, .45, .70, .88, .96, 1], [.45, .70, 1.0, .98, .74, .40, 0])
heart = lambda t: np.interp(t, [0, .12, .30, .52, .72, .86, .95, .99, 1], [.16, .34, .66, .94, 1.0, .88, .60, .30, 0])
blade = lambda t: np.interp(t, [0, .10, .30, .50, .72, .90, 1], [.50, .74, 1.0, .92, .62, .25, 0])
lobed = lambda t: pointed(t) * (1 - .26 * np.abs(np.sin(np.pi * 4.5 * t)) ** 3)


class Plate(Sheet):
    def __init__(self, wide, high, px, seed):
        super().__init__((wide, high), px)
        self.rng = np.random.default_rng(seed)

    def bar(self, P, wide, high, end=.35, ease=0.0):
        P = np.asarray(P, float)
        c, r = (P.max(0) + P.min(0)) / 2, np.abs(P - (P.max(0) + P.min(0)) / 2).max() + wide + .01
        s, dx, dy = self.window(*c, r)
        gx, gy = np.broadcast_arrays(dx + c[0], dy + c[1])
        best, at = np.full(gx.shape, 9.0, np.float32), np.zeros(gx.shape, np.float32)
        for i in range(len(P) - 1):
            a, d = P[i], P[i + 1] - P[i]
            lo, hi = np.minimum(P[i], P[i + 1]) - wide * 1.5 - .004, np.maximum(P[i], P[i + 1]) + wide * 1.5 + .004
            j0, j1 = np.searchsorted(gx[0], [lo[0], hi[0]])
            i0, i1 = np.searchsorted(gy[:, 0], [lo[1], hi[1]])
            if i1 <= i0 or j1 <= j0:
                continue
            w = (slice(i0, i1), slice(j0, j1))
            t = np.clip(((gx[w] - a[0]) * d[0] + (gy[w] - a[1]) * d[1]) / max(d @ d, 1e-12), 0, 1)
            q = np.hypot(gx[w] - a[0] - t * d[0], gy[w] - a[1] - t * d[1])
            m = q < best[w]
            best[w] = np.where(m, q, best[w])
            at[w] = np.where(m, (i + t) / (len(P) - 1), at[w])
        w = wide * (1 - (1 - end) * at ** 1.2)
        rho = np.clip(best / w, 0, 1)
        q = high * w / wide * ((1 - rho ** 2) ** .75 - .16 * np.exp(-(rho / .13) ** 2))
        self.put(s, q, w - best, line=.0030)

    def leaf(self, x, y, a, long, wide, high, shape=lobed, base=0.0, vein=.45):
        self.petal(x, y, a, long, wide, high, 0, vein, base, high * .25, over=.0004, shape=shape)

    def ball(self, x, y, r, high, base=0.0):
        self.dome(x, y, r, high, base, 2.0, over=.02)

    def beads(self, P, r, high):
        for x, y in P:
            self.dome(x, y, r, high, 0, 2.0, over=.02)


def ringed(x, y, r, n, turn=0.0):
    a = turn + np.arange(n) / n * 2 * np.pi
    return np.stack([x + r * np.cos(a), y + r * np.sin(a)], 1)


def rosette(S, x, y, r, n, high, shapes, sizes, wides, turn=0.0, curl=0.0, base=0.0, inner=.14, vein=.30):
    for j, (f, l, w) in enumerate(zip(shapes, sizes, wides)):
        for i in range(n):
            a = turn + (i + .5 * (j % 2)) / n * 2 * np.pi
            S.petal(x + np.cos(a) * r * inner, y + np.sin(a) * r * inner, a + curl, r * (l - inner), r * l * w * np.tan(np.pi / n), high * (.62 + .16 * j), 0, vein, base + j * high * .30, high * .26, over=.02, shape=f)
    return base + len(sizes) * high * .30


def seeds(S, x, y, r, high, base):
    S.dome(x, y, r, high, base, 3.0, over=.02)
    S.beads_at = None
    for k, q in ((0, 1), (.52, 6)):
        for p in ringed(x, y, r * k, q, .3):
            S.dome(*p, r * .17, high * .45, base + high * .85, 2.0, over=.02)


def motif(S, kind, x, y, r, turn, high):
    k = kind % 8
    if k == 0:
        top = rosette(S, x, y, r, 10, high, (pointed, pointed, pointed), (1, .80, .56), (.98, 1.0, 1.05), turn)
        seeds(S, x, y, r * .23, high * .5, top)
    elif k == 1:
        top = rosette(S, x, y, r * .96, 6, high, (heart, heart), (1, .66), (.92, .95), turn, vein=.18)
        S.dome(x, y, r * .19, high * .55, top, 2.0, over=.02)
        for p in ringed(x, y, r * .29, 14, turn):
            S.dome(*p, r * .040, high * .3, top * .8, 2.0, over=.02)
    elif k == 2:
        top = rosette(S, x, y, r, 18, high * .85, (narrow, narrow), (1, .74), (.92, .95), turn, vein=.25)
        S.dome(x, y, r * .33, high * .60, top * .8, 2.4, over=.02)
        for q, m in ((.10, 5), (.21, 11)):
            for p in ringed(x, y, r * q, m, turn):
                S.dome(*p, r * .046, high * .28, top * .8 + high * .52, 2.0, over=.02)
    elif k == 3:
        for a, l in ((-1.45, .72), (1.45, .72), (-1.08, .88), (1.08, .88), (-.70, .98), (.70, .98), (-.34, 1.05), (.34, 1.05), (0, 1.12)):
            b = high * (.55 - .30 * abs(a) / 1.45)
            S.petal(x - np.cos(turn) * r * .45, y - np.sin(turn) * r * .45, turn + a, r * l * 1.18, r * .235, high * .8, 0, .30, b, high * .3, over=.02, shape=pointed)
        for a in (-2.0, 2.0, -2.55, 2.55):
            S.petal(x - np.cos(turn) * r * .45, y - np.sin(turn) * r * .45, turn + a, r * .52, r * .13, high * .6, 0, .3, 0, high * .1, over=.0004, shape=blade)
        S.dome(x - np.cos(turn) * r * .45, y - np.sin(turn) * r * .45, r * .19, high * .7, high * .5, 2.2, over=.02)
    elif k == 4:
        for a in (-.62, .62, -.30, .30, 0):
            S.petal(x + np.cos(turn) * r * .42, y + np.sin(turn) * r * .42, turn + a, r * .62, r * .105, high * .7, 0, .3, high * .1, high * .2, over=.02, shape=pointed)
        s, dx, dy = S.window(x, y, r * .75)
        u, v = dx * np.cos(turn) + dy * np.sin(turn), -dx * np.sin(turn) + dy * np.cos(turn)
        rho = np.hypot(u / (r * .60), v / (r * .54))
        cross = np.minimum(np.abs(((u + v) / (r * .19)) % 1 - .5), np.abs(((u - v) / (r * .19)) % 1 - .5))
        S.put(s, high * (1.25 * np.sqrt(np.maximum(1 - rho ** 2, 0)) + .2 - .20 * smooth(.12, .02, cross) * (rho < .9)), (1 - rho) * r * .55, over=.02)
        for a in (-1.1, 1.1, -.55, .55, 0):
            S.petal(x - np.cos(turn) * r * .74, y - np.sin(turn) * r * .74, turn + a, r * .72, r * .125, high * .7, 0, .3, high * .5, high * .3, over=.02, shape=pointed)
    elif k == 5:
        for j in range(12):
            a = turn + j / 12 * 2 * np.pi
            S.petal(x + np.cos(a) * r * .16, y + np.sin(a) * r * .16, a + .62, r * .98, r * .215, high * .85, 0, .28, high * .25 * (j % 2), high * .1, over=.004, shape=pointed)
        S.dome(x, y, r * .25, high * .7, high * .65, 2.2, over=.02)
        S.ring(x, y, r * .25, r * .040, high * .35, 18, high * .75)
    elif k == 6:
        for a, l in ((-1.35, .62), (1.35, .62), (-.98, .82), (.98, .82), (-.64, .96), (.64, .96), (-.32, 1.04), (.32, 1.04), (0, 1.10)):
            S.petal(x - np.cos(turn) * r * .5, y - np.sin(turn) * r * .5, turn + a, r * l * 1.25, r * .135, high * .85, 0, .40, high * (.35 - .12 * abs(a)), high * .3, over=.02, shape=narrow)
        for q in (-1, 1):
            t = np.linspace(0, 1, 26)
            ph = turn + np.pi + q * (.55 + 4.2 * t)
            c = np.array([x, y]) + r * .5 * np.array([-np.cos(turn), -np.sin(turn)]) + r * .24 * np.array([-np.sin(turn), np.cos(turn)]) * -q
            S.bar(c + np.stack([np.cos(ph), np.sin(ph)], 1) * (r * .23 * (1 - .7 * t))[:, None], r * .060, high * .8, .5)
        S.dome(x - np.cos(turn) * r * .5, y - np.sin(turn) * r * .5, r * .15, high * .8, high * .4, 2.2, over=.02)
    else:
        top = rosette(S, x, y, r * .84, 8, high, (narrow, pointed), (1, .92), (.62, .74), turn)
        S.dome(x, y, r * .22, high * .6, top, 2.2, over=.02)
        for p in ringed(x, y, r * .93, 16, turn + np.pi / 16):
            S.dome(*p, r * .062, high * .45, 0, 2.0, over=.02)


def volute(S, x, y, r, start, side, wide, high, kind, turns=1.05):
    rng = S.rng
    n = 64
    s = np.linspace(0, 1, n)
    ph = start + side * turns * 2 * np.pi * s
    q = r * (1 - .47 * s ** 1.3)
    P = np.stack([x + q * np.cos(ph), y + q * np.sin(ph)], 1)
    at = lambda t: int(np.clip(t, 0, 1) * (n - 1))
    for i, t in enumerate(np.linspace(.07, .74, 7) + rng.normal(0, .012, 7)):
        j = at(t)
        d = np.arctan2(*(P[min(j + 1, n - 1)] - P[max(j - 1, 0)])[::-1])
        k = (1 - .30 * t) * rng.uniform(.88, 1.12)
        S.leaf(*P[j], d - side * rng.uniform(.62, .88), r * .52 * k, r * .135 * k, high * .85)
        if i % 2 == 0:
            S.leaf(*P[j], d + side * rng.uniform(.55, .8), r * .30 * k, r * .085 * k, high * .7)
    S.bar(P, wide, high)
    motif(S, kind, x, y, r * .50, start + rng.uniform(-.5, .5) if kind % 8 not in (3, 4, 6) else start + np.pi + rng.uniform(-.25, .25), high * 1.25)
    return P


def curve(*p, n=30):
    from scipy.interpolate import CubicSpline
    p = np.array(p, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    return CubicSpline(s, p)(np.linspace(0, s[-1], n))


def vase(S, x, y, w, h, high):
    s, dx, dy = S.window(x, y + h / 2, h * .75 + w)
    v = np.clip((dy + h / 2) / h, 0, 1)
    prof = w * np.interp(v, [0, .06, .12, .20, .42, .60, .74, .84, .92, 1], [.42, .44, .24, .34, 1.0, .92, .52, .36, .50, .56])
    gad = 1 - .16 * smooth(.55, .95, np.abs(np.sin(dx / np.maximum(prof, 1e-4) * 6.0))) * smooth(.22, .32, v) * (1 - smooth(.62, .74, v))
    S.put(s, high * np.sqrt(np.maximum(1 - (dx / np.maximum(prof, 1e-4)) ** 2, 0)) * gad * (.72 + .28 * prof / w), np.minimum(prof - np.abs(dx), np.minimum(dy + h / 2, h / 2 - dy)), over=.02)
    for at, f, k in ((.10, .27, .008), (.72, .56, .010), (.965, .58, .010)):
        S.bar([(x - w * f, y + h * at), (x + w * f, y + h * at)], w * .045, high * 1.05, 1.0)


def plant(S, x, y, w, h, kind, high):
    rng = S.rng
    q = -1 if kind % 2 else 1
    k = [(0, 1, 7), (1, 5, 3), (6, 7, 2), (2, 4, 0), (3, 0, 5), (5, 6, 1), (7, 2, 4), (4, 3, 6)][kind % 8]
    lean = q * .05 * w
    for i, (a, l) in enumerate(((.42, .46), (.95, .36), (1.35, .25))):
        for s in (-1, 1):
            S.leaf(x + s * .012, y + .01, np.pi / 2 - s * (a + rng.normal(0, .05)), min(h * l, w * .50 / np.sin(a)) * rng.uniform(.9, 1.1), w * .070, high * .8, blade)
    main = curve((x, y), (x + lean, y + h * .32), (x - lean * .6, y + h * .60), (x, y + h * .80))
    S.bar(main, .0085, high, .55)
    for s in (-1, 1):
        j = 9 if s * q > 0 else 12
        p = main[j]
        side = curve(p, (x + s * w * .20, y + h * (.50 + .03 * s * q)), (x + s * w * .32, y + h * (.60 + .05 * s * q)))
        S.bar(side, .0065, high * .85, .55)
        S.leaf(*side[14], np.pi / 2 - s * 1.4, w * .17, w * .042, high * .7)
        S.leaf(*side[18], np.pi / 2 + s * .2, w * .15, w * .038, high * .7)
        motif(S, k[1 + (s > 0)], *side[-1], w * .125, np.pi / 2 - s * .5, high * .95)
    for j in (15, 19, 23):
        for s in (-1, 1):
            S.leaf(*main[j], np.pi / 2 - s * .85, w * .15, w * .038, high * .7)
    motif(S, k[0], x, y + h * .84, w * .185, np.pi / 2, high * 1.15)


def fill(S, field, least, most, high, tries=900, rich=.050):
    k = 8
    H, W = S.h.shape[0] // k, S.h.shape[1] // k
    small = lambda a: a[:H * k, :W * k].reshape(H, k, W, k).max((1, 3))
    busy = (small(S.on) > .3) | ~(small(field.astype(np.float32)) > .5)
    d = distance_transform_edt(~busy) * k * S.px
    yy, xx = np.mgrid[0:H, 0:W]
    count = 0
    for _ in range(tries):
        i = int(np.argmax(d))
        r = d.flat[i]
        if r < least:
            break
        cy, cx = divmod(i, W)
        x, y = (cx + .5) * k * S.px, (cy + .5) * k * S.px
        r = min(r * .94, most)
        a = S.rng.uniform(0, 2 * np.pi)
        kind = S.rng.integers(0, 6) if r > rich else S.rng.choice([6, 6, 8, 9, 10])
        if kind < 4:
            motif(S, [0, 1, 2, 7][kind], x, y, r, a, high * min(1, r / (1.6 * rich)))
        elif kind == 4:
            for q in (-.75, .75, 0):
                S.leaf(x - np.cos(a) * r * .8, y - np.sin(a) * r * .8, a + q, r * (1.7 if q == 0 else 1.25), r * .30, high * .8)
            S.dome(x - np.cos(a) * r * .72, y - np.sin(a) * r * .72, r * .16, high * .8, .002, 2.0, over=.02)
        elif kind == 5:
            motif(S, 5, x, y, r, a, high * min(1, r / (1.6 * rich)))
        elif kind == 8:
            for q in (-.95, .95, -.48, .48, 0):
                S.petal(x - np.cos(a) * r * .62, y - np.sin(a) * r * .62, a + q, r * (1.55 - .45 * abs(q)), r * .21, high * .6, 0, .35, high * .2 * (1 - abs(q)), high * .1, over=.02, shape=pointed)
            S.dome(x - np.cos(a) * r * .60, y - np.sin(a) * r * .60, r * .17, high * .5, high * .3, 2.0, over=.02)
        elif kind == 9:
            for q in range(8):
                S.petal(x, y, a + q * np.pi / 4, r * .95, r * .205, high * .55, 0, .3, over=.02, shape=narrow)
            S.dome(x, y, r * .27, high * .5, high * .35, 2.0, over=.02)
        elif kind == 10:
            for q in range(4):
                S.petal(x, y, a + q * np.pi / 2, r * .97, r * .37, high * .6, 0, .3, over=.02, shape=heart)
                S.petal(x, y, a + (q + .5) * np.pi / 2, r * .70, r * .10, high * .4, 0, .3, shape=blade)
            S.dome(x, y, r * .20, high * .45, high * .4, 2.0, over=.02)
        else:
            for q in range(5):
                S.petal(x, y, a + q * 2 * np.pi / 5, r * .96, r * .30, high * .55, 0, .3, over=.02, shape=broad)
            S.dome(x, y, r * .24, high * .4, high * .4, 2.0, over=.02)
        d = np.minimum(d, np.maximum(np.hypot(xx * k * S.px + .5 * k * S.px - x, yy * k * S.px + .5 * k * S.px - y) - r * 1.06, 0))
        count += 1
    return count


class Outline:
    def __init__(self, leaf, wide, high, px, y0=0.0):
        self.leaf, self.wide = leaf, wide
        y = np.linspace(y0, leaf.top, 4000)
        self.X, self.V = np.maximum(leaf.w(y), 0), leaf.V(y)
        s = np.r_[0, np.cumsum(np.hypot(np.diff(self.X), np.diff(self.V)))]
        self.s = s
        self.t = np.stack([np.gradient(self.X, s), np.gradient(self.V, s)], 1)
        self.n = np.stack([-self.t[:, 1], self.t[:, 0]], 1)
        k = 4
        H, W = int(round(high / px)) // k, int(round(wide / px)) // k
        v = (np.arange(H) + .5) * high / H
        x = np.abs((np.arange(W) + .5) * wide / W - wide / 2)
        lim = np.interp(v, self.V, self.X, right=0)
        inside = x[None] < lim[:, None]
        d = distance_transform_edt(np.pad(inside, ((k * 40, 1), (1, 1)), mode="edge")[:, :])[k * 40:-1, 1:-1] * high / H
        self.E = zoom(d.astype(np.float32), (int(round(high / px)) / H, int(round(wide / px)) / W), order=1)

    def at(self, s, e, side):
        p = np.stack([np.interp(s, self.s, self.X), np.interp(s, self.s, self.V)], 1) + np.stack([np.interp(s, self.s, self.n[:, 0]), np.interp(s, self.s, self.n[:, 1])], 1) * np.asarray(e)[..., None]
        return np.stack([self.wide / 2 + side * p[:, 0], p[:, 1]], 1)

    def keep(self, x, y, r, e, to):
        k = self.E.shape[1] / self.wide
        for _ in range(200):
            i, j = (int(np.clip(v * k, 0, n - 1)) for v, n in ((y, self.E.shape[0]), (self.wide / 2 + x, self.E.shape[1])))
            if self.E[i, j] >= e + r * 1.16:
                break
            d = np.array(to) - [x, y]
            x, y = np.array([x, y]) + d / np.linalg.norm(d) * .008
            r *= .988
        return x, y, r

    def upto(self, e):
        p = np.stack([self.X, self.V], 1) + self.n * e
        ok = p[:, 0] > .02
        return self.s[len(ok) - 1 - np.argmax(ok[::-1])] if ok.any() else 0


def ridge(S, E, at, wide, high):
    d = np.abs(E - at)
    S.put(np.ix_(np.arange(S.H), np.arange(S.W)), high * np.maximum(1 - (d / wide) ** 2, 0) ** .75, wide - d)


def border(S, O, e0, e1, amp, wave, r, first):
    for e in (e0 + .012, e1 - .012):
        ridge(S, O.E, e, .013, .010)
    for e in (e0 + .050, e1 - .050):
        top = O.upto(e)
        n = int(top / .046)
        for side in (-1, 1):
            S.beads(O.at((np.arange(n) + .5) / n * top, np.full(n, e), side), .0165, .0125)
    mid = (e0 + e1) / 2
    top = O.upto(mid) - .25
    n = max(2, round(top / wave))
    wave = top / n
    for side in (-1, 1):
        s = np.linspace(0, top, n * 24 + 1)
        e = mid + amp * np.sin(s / wave * 2 * np.pi)
        P = O.at(s, e, side)
        for i in range(2 * n):
            c = (i + .5) * wave / 2
            up = 1 if i % 2 == 0 else -1
            p = O.at(np.array([c]), np.array([mid - up * amp * .62]), side)[0]
            q = O.at(np.array([c - wave * .27]), np.array([mid + up * amp * np.sin(np.pi * 2 * .25 * .02) - up * amp * .05]), side)[0]
            j = int((c - wave * .25) / top * (len(s) - 1))
            if 0 <= j < len(s):
                S.bar(curve(P[j], (P[j] + p) / 2 + (P[min(j + 2, len(s) - 1)] - P[j]) * .9, p, n=12), .0065, .009, .7)
            for f, a, l in ((-.10, .75, .115), (.13, .80, .125), (.02, -.85, .080)):
                j = int(np.clip((c + f * wave) / top * (len(s) - 1), 1, len(s) - 2))
                d = np.arctan2(*(P[j + 1] - P[j - 1])[::-1])
                S.leaf(*P[j], d + a * up * -side, l * S.rng.uniform(.9, 1.1), .027, .0095)
        S.bar(P, .0115, .0115, .8)
        for i in range(2 * n):
            c = (i + .5) * wave / 2
            up = 1 if i % 2 == 0 else -1
            p = O.at(np.array([c]), np.array([mid - up * amp * .62]), side)[0]
            motif(S, first + i * 3 + (side > 0) * 5, *p, r * S.rng.uniform(.93, 1.05), S.rng.uniform(0, 6.28) if (first + i * 3 + (side > 0) * 5) % 8 not in (3, 4, 6) else np.arctan2(*(p - P[int(c / top * (len(s) - 1))])[::-1]), .0135)


def arch(S, x, y, w, h, high, cusps=5):
    s, dx, dy = S.window(x, y + h / 2, max(w, h) * .62)
    v = dy + h / 2
    u = np.clip(np.abs(dx) / (w / 2), 0, 1)
    top = h * (.62 + .38 * (1 - u ** 1.55) ** .78) - .020 * np.abs(np.sin(u * np.pi * cusps / 2 + np.pi / 2)) ** .7 * (u < .93)
    inside = (np.abs(dx) < w / 2) & (v > 0) & (v < top)
    d = (distance_transform_edt(inside) - distance_transform_edt(~inside)) * S.px
    e = np.abs(d - .0085)
    S.put(s, high * np.maximum(1 - (e / .0095) ** 2, 0) ** .75, .0095 - e)
    e = np.abs(d + .0150)
    S.put(s, high * .6 * np.maximum(1 - (e / .0055) ** 2, 0) ** .75, .0055 - e)


def medallion(S, x, y, R, high, petals=16):
    S.beads(ringed(x, y, R, int(2 * np.pi * R / .062)), .0225, .017)
    S.ring(x, y, R - .058, .017, .014, 0)
    for i in range(petals * 2):
        a = (i + .5) / (petals * 2) * 2 * np.pi
        S.petal(x + np.cos(a) * R * .715, y + np.sin(a) * R * .715, a, R * .225, R * .0655, high * .7, 0, .32, 0, high * .15, over=.02, shape=pointed)
    S.ring(x, y, R * .70, .019, .017, int(R * 88))
    S.ring(x, y, R * .665, .008, .009, 0)
    base = 0
    for j, (l, w, f) in enumerate(((.63, .98, pointed), (.60, .80, pointed), (.45, .98, pointed), (.31, 1.0, pointed))):
        for i in range(petals if j < 3 else petals // 2):
            n = petals if j < 3 else petals // 2
            a = (i + .5 * (j % 2)) / n * 2 * np.pi
            S.petal(x + np.cos(a) * R * .10, y + np.sin(a) * R * .10, a, R * (l - .10), R * l * w * np.tan(np.pi / n) * .98, high * (.8 + .1 * j), 0, .26, base, high * .35, over=.02, shape=f)
        base += high * .30
    S.ring(x, y, R * .128, .013, .013, 30, base)
    seeds(S, x, y, R * .118, high * .55, base)


def finish(S, name, size, tops, seed, deep=.0042, blow=.25):
    ground = 1 - smooth(0, .4, S.on)
    n = int(S.tile[0] * S.tile[1] / .0075 ** 2)
    dots = np.zeros_like(S.h)
    dots[S.rng.integers(0, S.H, n), S.rng.integers(0, S.W, n)] = 1
    soft = max(1.0, .0021 / S.px)
    pits = gaussian_filter(dots, soft)
    pits /= np.percentile(pits, 99)
    h = gaussian_filter(S.h, max(.9, .0011 / S.px)) - S.cut * .0016 - ground * pits.clip(0, 1) * .0011
    del dots
    pic = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize(size, Image.LANCZOS))
    h, ground, cut, pits = pic(h), pic(ground), pic(S.cut), pic(pits)
    H, W = h.shape
    px = S.tile[0] / W
    near_, far_ = gaussian_filter(h, .010 / px), gaussian_filter(h, .045 / px)
    n1, n2 = noise(H, W, 1.4, seed, 2), noise(H, W, .8, seed + 1, 24)
    low = np.clip((near_ - h) / deep, 0, 1) * .75 + np.clip((far_ - h) / (deep * 2.6), 0, 1) * .35
    old = np.clip(low * (1 - .45 * ground) + cut * .50 + ground * (.60 + .28 * pits.clip(0, 1)) + .16 * (n1 - .5) + .10 * (n2 - .5), 0, 1)
    high = smooth(.001, .010, h - far_)
    h = h + gaussian_filter(noise(H, W, 1.7, seed + 2, 6, 40), 3) * .0042 * blow
    for out, (top, mid, dark) in tops.items():
        colour = mix(mix(top, mid, smooth(.12, .60, old)), dark, smooth(.52, 1.0, old))
        colour = colour * (.93 + .10 * (n1 - .5) + .07 * high)[..., None]
        rough = .215 + .235 * smooth(.08, .62, old) - .075 * high + .04 * (n2 - .5)
        save(out, S.tile, colour, rough, 1 - .25 * smooth(.6, 1.0, old), h)


SILVER = (C(.955, .938, .895), C(.470, .445, .410), C(.050, .045, .044))
GILT = (C(1.0, .742, .318), C(.590, .355, .112), C(.085, .038, .014))


def silver():
    L = G.main_leaf(4)
    W, H = 8.2, 9.0
    S = Plate(W, H, .002, 21)
    O = Outline(L, W, H, .002)
    c = W / 2
    border(S, O, .200, .800, .130, 1.02, .108, 0)
    inner = .80
    lim = lambda v: float(np.interp(v, O.V, O.X)) - inner
    n, w = 9, .600
    for i in range(n):
        x = c + (i - (n - 1) / 2) * w
        if abs(x - c) + w * .5 < lim(.45) + .08:
            arch(S, x, .40, w - .055, 1.02, .013)
            plant(S, x, .455, w * .92, .90, [0, 2, 4, 6, 3, 1, 5, 7, 2][i], .0135)
    for v in (1.50, 1.80):
        S.bar([(c - lim(v), v), (c + lim(v), v)], .013, .012, 1.0)
    k = int(2 * lim(1.65) / .118)
    for i in range(k):
        x = c + (i - (k - 1) / 2) * .118
        S.petal(x, 1.532, np.pi / 2, .175, .056, .0125, 0, .32, 0, .002, over=.02, shape=pointed)
        S.petal(x + .059, 1.532, np.pi / 2, .150, .040, .0080, 0, .32, 0, 0, shape=pointed)
    k = int(2 * lim(1.75) / .040)
    S.beads([(c + (i - (k - 1) / 2) * .040, 1.750) for i in range(k)], .0145, .0115)
    my, R = 4.17, 1.17
    a = np.linspace(-np.pi / 2 + .10, np.pi / 2 - .10, 60)
    for s in (-1, 1):
        S.bar(np.stack([c + s * 1.455 * np.cos(a), my + 1.455 * np.sin(a)], 1), .0235, .019, .75)
    S.bar(curve((c, 2.42), (c + .03, 2.58), (c, 2.74)), .034, .022, .8)
    spots = [(.93, 2.44, .455, 0), (1.74, 3.13, .505, 1), (1.985, 4.17, .505, 2), (1.735, 5.22, .505, 3), (.925, 5.905, .455, 4), (2.46, 2.27, .395, 5), (1.60, 6.42, .335, 6), (.455, 6.80, .335, 7), (2.79, 3.62, .235, 3), (2.74, 4.72, .235, 1), (2.42, 5.66, .275, 6), (1.05, 7.15, .215, 2)]
    for i, (x, y, r, kind) in enumerate(spots):
        x, y, r = O.keep(x, y, r, inner + .035, (0, my))
        for s in (-1, 1):
            dx, dy, rr = S.rng.normal(0, .012), S.rng.normal(0, .012), r * S.rng.uniform(.96, 1.02)
            px, py = x + dx, y + dy
            to = np.arctan2(my - py, -px) if i < 5 else np.arctan2(*{5: (.55, -.55), 6: (-.5, -.6), 7: (-.95, .45), 8: (.35, -.8), 9: (-.2, -.8), 10: (-.3, -.75), 11: (-.4, -.5)}[i][::-1])
            turn = 1 if i % 2 == 0 else -1
            start = to if s > 0 else np.pi - to
            volute(S, c + s * px, py, rr, start, turn * s, .0205 * (rr / .5) ** .6, .0170 * (rr / .5) ** .35, kind + (4 if s < 0 else 0) + i // 8)
            if i >= 5:
                p = np.array([c + s * px, py]) + rr * np.array([np.cos(start), np.sin(start)])
                q = p + np.array([np.cos(start), np.sin(start)]) * .16 + np.array([-np.sin(start), np.cos(start)]) * -turn * s * .20
                S.bar(curve(q, (p + q) / 2 + np.array([np.cos(start), np.sin(start)]) * .02, p, n=10), .013, .011, .9)
    medallion(S, c, my, R, .034)
    vase(S, c, 1.86, .27, .60, .040)
    for q, l in ((-1.15, .34), (1.15, .34), (-.72, .42), (.72, .42), (-.34, .48), (.34, .48)):
        S.petal(c, 2.42, np.pi / 2 + q, l, .068, .020, 0, .3, .006, .006, over=.02, shape=pointed)
    motif(S, 3, c, 7.33, .30, np.pi / 2, .028)
    motif(S, 4, c, 7.86, .17, np.pi / 2, .020)
    yy = np.arange(S.H)[:, None] * S.px
    print("filled", fill(S, (O.E > .83) & (yy > 1.86), .030, .115, .0125), fill(S, (O.E > .835) & (yy > .36) & (yy < 1.46), .020, .070, .0110, 500, .040), flush=True)
    finish(S, "silver", (4096, 4096), {"silver": SILVER}, 401)


def gilt():
    L = G.back_leaf(4)
    W, H = 7.0, 10.6
    S = Plate(W, H, .0025, 22)
    O = Outline(L, W, H, .0025)
    c = W / 2
    border(S, O, .200, .720, .110, .95, .098, 2)
    lim = lambda v: float(np.interp(v, O.V, O.X)) - .72
    for i, x in enumerate((-1.80, -1.08, -.36, .36, 1.08, 1.80)):
        arch(S, c + x, .40, .675, 2.02, .014)
        arch(S, c + x, .455, .560, 1.86, .007)
        vase(S, c + x, .490, .125, .34, .024)
        plant(S, c + x, .820, .520, 1.36, [3, 5, 2, 7, 4, 1][i], .0145)
        for q in (-1, 1):
            volute(S, c + x + q * .172, .640, .078, np.pi * (.5 + .30 * q), q, .0062, .0095, [4, 1, 6, 3, 0, 5][i] + (q > 0) * 2)
    for v in (2.60, 2.96):
        S.bar([(c - lim(v), v), (c + lim(v), v)], .014, .013, 1.0)
    k = int((lim(2.70) - .06) / .140)
    for i in range(2 * k + 1):
        x = c + (i - k) * .140
        S.petal(x, 2.640, np.pi / 2, .235, .067, .0150, 0, .32, 0, .002, over=.02, shape=pointed)
        if i < 2 * k:
            S.petal(x + .070, 2.640, np.pi / 2, .200, .048, .0090, 0, .32, 0, 0, shape=pointed)
    k = int(lim(2.92) / .046)
    S.beads([(c + (i - k) * .046, 2.918) for i in range(2 * k + 1)], .0165, .0125)
    vase(S, c, 3.02, .200, .46, .034)
    S.bar(curve((c, 3.46), (c + .025, 4.0), (c - .025, 4.8), (c, 5.55), (c, 6.05), n=60), .024, .019, .75)
    for i, (y, r) in enumerate(((3.80, .275), (4.43, .275), (5.05, .265), (5.62, .245))):
        for s in (-1, 1):
            rr, yy = r * S.rng.uniform(.96, 1.03), y + S.rng.normal(0, .012)
            volute(S, c + s * (rr + .045), yy, rr, (np.pi if s > 0 else 0) - s * .5, -s, .0150, .0145, i * 3 + (s > 0) * 5 + 1)
    my, R = 7.18, .86
    a = np.linspace(-np.pi / 2 + .12, np.pi / 2 - .12, 60)
    for s in (-1, 1):
        S.bar(np.stack([c + s * 1.09 * np.cos(a), my + 1.09 * np.sin(a)], 1), .0200, .017, .75)
    for i, (t, r) in enumerate(((-54, .375), (-16, .40), (22, .39), (58, .345))):
        d = 1.09 + r
        x, y, r = O.keep(d * np.cos(np.radians(t)), my + d * np.sin(np.radians(t)), r, .755, (0, my))
        for s in (-1, 1):
            rr = r * S.rng.uniform(.96, 1.02)
            to = np.arctan2(my - y, -x)
            volute(S, c + s * x, y, rr, to if s > 0 else np.pi - to, (1 if i % 2 else -1) * s, .0180, .0160, i * 3 + (s > 0) * 4 + 2)
    medallion(S, c, my, R, .030)
    motif(S, 3, c, 9.02, .24, np.pi / 2, .024)
    motif(S, 4, c, 9.44, .13, np.pi / 2, .017)
    yy = np.arange(S.H)[:, None] * S.px
    print("filled", fill(S, (O.E > .75) & (yy > 3.0), .032, .125, .0125), fill(S, (O.E > .75) & (yy > .36) & (yy < 2.56), .021, .070, .0110, 600, .040), flush=True)
    finish(S, "gilt", (3072, 4608), {"gilt": GILT, "argent": SILVER}, 411)


def door():
    W, H = 1.4, 2.4
    S = Plate(W, H, .0006, 23)
    X, Y = np.meshgrid((np.arange(S.W) + .5) * S.px, (np.arange(S.H) + .5) * S.px)
    whole = np.ix_(np.arange(S.H), np.arange(S.W))
    for w in (0, 1):
        x0 = w * .70
        for y0, y1 in ((.030, .690), (.690, 1.690), (1.690, 2.370)):
            a, b = x0 + .030, x0 + .670
            d = np.minimum(np.minimum(X - a, b - X), np.minimum(Y - y0, y1 - Y))
            e = np.abs(d - .010)
            S.put(whole, .0085 * np.maximum(1 - (e / .0095) ** 2, 0) ** .75, .0095 - e)
            e = np.abs(d - .046)
            S.put(whole, .0050 * np.maximum(1 - (e / .0045) ** 2, 0) ** .75, .0045 - e)
            u, v = b - a - .056, y1 - y0 - .056
            for k, (px, py, l, ax) in enumerate(((a + .028, y0 + .028, u, 0), (a + .028, y1 - .028, u, 0), (a + .028, y0 + .028, v, 1), (b - .028, y0 + .028, v, 1))):
                m = round(l / .0165)
                S.beads([(px + (l * i / m if ax == 0 else 0), py + (l * i / m if ax else 0)) for i in range(m + 1)], .0066, .0060)
            for px in (a + .010, b - .010):
                for py in (y0 + .010, y1 - .010):
                    S.dome(px, py, .0135, .0085, .004, 2.2, over=.02)
        x = x0 + .35
        arch(S, x, .082, .488, .546, .0085)
        plant(S, x, .118, .43, .470, [0, 5][w], .0105)
        plant(S, x, 1.778, .43, .480, [6, 3][w], .0105)
        arch(S, x, 1.742, .488, .566, .0085)
        medallion_small(S, x, 1.19, .198, [16, 14][w])
        for s in (-1, 1):
            for t in (-1, 1):
                volute(S, x + s * .163, 1.19 + t * .338, .076, np.arctan2(-t * .8, -s * .45), s * t, .0052, .0070, [2, 5, 7, 1, 0, 4, 6, 3][w * 4 + (s > 0) * 2 + (t > 0)])
        for t in (-1, 1):
            motif(S, [3, 6][(t > 0) ^ w], x, 1.19 + t * .330, .072, t * np.pi / 2, .0095)
            S.bar(curve((x, 1.19 + t * .205), (x, 1.19 + t * .265), n=6), .0060, .0075, .9)
    d = np.full_like(S.h, 9.0)
    ok = np.zeros(S.h.shape, bool)
    for w in (0, 1):
        for y0, y1 in ((.030, .690), (.690, 1.690), (1.690, 2.370)):
            ok |= (X > w * .70 + .082) & (X < w * .70 + .618) & (Y > y0 + .052) & (Y < y1 - .052)
    print("filled", fill(S, ok, .0105, .032, .0066, 700, .023), flush=True)
    edge = np.minimum(np.abs(X - .70 * np.round(X / .70)), np.minimum(Y, H - Y))
    S.put(whole, .0016 * smooth(.0302, .0275, edge), .0285 - edge)
    finish(S, "door", (2048, 3584), {"door": GILT}, 421, deep=.0026, blow=.12)


def medallion_small(S, x, y, R, n):
    S.beads(ringed(x, y, R, int(2 * np.pi * R / .0165)), .0063, .0055)
    S.ring(x, y, R - .0155, .0050, .0052, 0)
    for i in range(n * 2):
        a = (i + .5) / (n * 2) * 2 * np.pi
        S.petal(x + np.cos(a) * R * .70, y + np.sin(a) * R * .70, a, R * .205, R * .064, .0062, 0, .32, 0, .001, over=.02, shape=pointed)
    S.ring(x, y, R * .685, .0056, .0062, 72)
    base = 0
    for j, (l, w) in enumerate(((.62, .98), (.58, .80), (.43, .98), (.29, 1.0))):
        m = n if j < 3 else n // 2
        for i in range(m):
            a = (i + .5 * (j % 2)) / m * 2 * np.pi
            S.petal(x + np.cos(a) * R * .10, y + np.sin(a) * R * .10, a, R * (l - .10), R * l * w * np.tan(np.pi / m) * .98, .0085 + .001 * j, 0, .26, base, .003, over=.02, shape=pointed)
        base += .0030
    S.ring(x, y, R * .128, .0036, .0040, 26, base)
    seeds(S, x, y, R * .116, .0052, base)


if __name__ == "__main__":
    t = time.time()
    for k in sys.argv[1:] or ["silver", "gilt", "door"]:
        globals()[k]()
        print(k, round(time.time() - t, 1), "s", flush=True)
