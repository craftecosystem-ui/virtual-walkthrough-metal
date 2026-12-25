import json
import math
import sys
import time

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

from tiles import HERE, SKINS, home, peak, write

Image.MAX_IMAGE_PIXELS = None
SK = home("hall/skins")
ALLOY = {"bronze": ((.72, .47, .25), (.130, .080, .046)), "gilt": ((.93, .67, .33), (.22, .125, .052)), "gold": ((1.0, .74, .32), (.34, .19, .07)), "copper": ((.95, .47, .31), (.24, .070, .038)), "brass": ((.95, .77, .33), (.33, .215, .070)), "hand": ((.80, .56, .20), (.16, .095, .036)), "dark": ((.50, .345, .170), (.048, .037, .022)), "leafed": ((.80, .47, .150), (.17, .080, .030)), "argent": ((.95, .905, .83), (.115, .098, .084)), "frame": ((.70, .46, .18), (.088, .050, .021)), "iron": ((.20, .20, .21), (.030, .029, .030)), "steel": ((.62, .66, .70), (.12, .135, .155)), "silver": ((.96, .95, .93), (.36, .35, .345)), "bidri": ((.045, .044, .046), (.020, .020, .022)), "blue": ((.30, .40, .62), (.040, .058, .105)), "bell": ((.83, .70, .62), (.27, .195, .165))}
GREEN = np.array([(.050, .150, .115), (.145, .300, .235)], np.float32)
OLIVE = np.array([(.040, .062, .038), (.105, .140, .086)], np.float32)
RINGS = {"house": "copper", "market": "brass", "field": "steel", "voice": "bell", "body": "silver", "sky": "blue", "lamp": "gold"}
ramp = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
mix = lambda t, a, b: a + (b - a) * t
lin = lambda x: np.where(x <= .04045, x / 12.92, ((np.maximum(x, 0) + .055) / 1.055) ** 2.4).astype(np.float32)
KEPT = {}


def source(name):
    if name not in KEPT:
        q = Image.open(SK / name).convert("RGB")
        if q.width > 2048:
            q = q.resize((2048, 2048), Image.BOX)
        KEPT[name] = np.asarray(q, np.float32)[::-1] / 255
    return KEPT[name]


class Tile:
    def __init__(self, wide, high, px, seed=1):
        self.w, self.h, self.px = wide, high, px
        self.nx, self.ny = (max(4, round(v * px / 4) * 4) for v in (wide, high))
        self.x = ((np.arange(self.nx, dtype=np.float32) + .5) * wide / self.nx)[None]
        self.y = ((np.arange(self.ny, dtype=np.float32) + .5) * high / self.ny)[:, None]
        self.rng = np.random.default_rng(seed)
        self.zero = np.zeros((self.ny, self.nx), np.float32)

    def tex(self, name, c, size, move=(0, 0), skew=0):
        a = source(name)[..., c]
        n = len(a)
        i, j = max(1, round(self.w / size)), max(1, round(self.h / size))
        u, v = self.x / self.w, self.y / self.h
        X, Y = (u * i + skew * v * j + move[0]) * n, (v * j - skew * u * i + move[1]) * n
        X, Y = (np.broadcast_to(q, self.zero.shape) for q in (X, Y))
        return map_coordinates(a, [Y, X], order=1, mode="grid-wrap").astype(np.float32)

    def soft(self, a, metres):
        return gaussian_filter(a, metres * self.px, mode="wrap")

    def near(self, x, y):
        dx = np.abs((self.x - x + self.w / 2) % self.w - self.w / 2)
        dy = np.abs((self.y - y + self.h / 2) % self.h - self.h / 2)
        return dx, dy

    def dome(self, z, x, y, r, h):
        k = int(math.ceil(r * self.px)) + 1
        cx, cy = x * self.nx / self.w, y * self.ny / self.h
        X, Y = np.arange(int(cx) - k, int(cx) + k + 1), np.arange(int(cy) - k, int(cy) + k + 1)
        d = np.hypot(X[None] + .5 - cx, Y[:, None] + .5 - cy) / self.px / r
        q = h * np.sqrt(np.clip(1 - d * d, 0, 1))
        I = np.ix_(Y % self.ny, X % self.nx)
        z[I] = np.maximum(z[I], q)

    def plates(self, wide, high, seam=.012, rivet=.022, step=.25, shift=.5):
        rows, cols = round(self.h / high), round(self.w / wide)
        z, line, tone = self.zero.copy(), self.zero.copy(), self.zero.copy()
        r = np.clip((self.y // high).astype(int), 0, rows - 1)
        move = (np.arange(rows) * shift % 1) * wide
        X = (self.x - move[r]) % self.w
        c = np.clip((X // wide).astype(int), 0, cols - 1)
        tone[:] = self.rng.uniform(-1, 1, (rows, cols))[r, c]
        dx, dy = np.minimum(X % wide, wide - X % wide), np.minimum(self.y % high, high - self.y % high)
        d = np.minimum(dx, dy)
        line[:] = 1 - ramp(d, seam * .4, seam)
        z += -.006 * line + .004 * ramp(d, seam, seam * 5)
        if rivet:
            for i in range(rows):
                for s in (seam + rivet * 2, high - seam - rivet * 2):
                    for k in range(round(self.w / step)):
                        self.dome(z, (k + .5) * step, i * high + s, rivet, rivet * .55)
                for j in range(cols):
                    for s in (seam + rivet * 2, -seam - rivet * 2):
                        for k in range(1, round(high / step)):
                            self.dome(z, move[i] + j * wide + s, i * high + (k + .0) * step, rivet, rivet * .55)
        return z, line, tone

    def sheets(self, wide, strap=.07, rivet=.016, step=.1875, lip=.10, bolt=.030, deep=.008):
        n, p = round(self.w / wide), self.x / wide
        j = np.floor(p).astype(int)
        d, on = np.abs(p - j - .5) * wide, j % 2 == 0
        dh = np.minimum(self.y, self.h - self.y)
        ring, gap = 1 - ramp(dh, lip, lip + .010), 1 - ramp(dh, .003, .008)
        welt = np.where(on, 1 - ramp(d, strap, strap + .008), .6 * (1 - ramp(d, .005, .013)))
        z = deep * (.5 * np.sin(np.pi * d / wide) * (1 - ring) + np.maximum(welt, 1.6 * ring) - 2 * gap)
        rise = self.zero.copy()
        for i in range(0, n, 2):
            for s in (-.6 * strap, .6 * strap):
                for k in range(round(self.h / step)):
                    y = (k + .5) * step
                    if min(y, self.h - y) > lip + 2 * rivet:
                        self.dome(rise, (i + .5) * wide + s, y, rivet, rivet * .55)
        m = round(self.w / step / 1.5)
        for y in (lip * .55, self.h - lip * .55):
            for k in range(m):
                self.dome(rise, (k + .5) * self.w / m, y, bolt, bolt * .6)
        edge = .6 * on * np.exp(-((d - strap - .006) / .006) ** 2) * (1 - ring)
        line = np.maximum(np.maximum(gap, edge), .5 * np.exp(-((dh - lip - .008) / .007) ** 2))
        tone = self.rng.uniform(-1, 1, n)[np.floor(p + .5).astype(int) % n] * np.ones_like(self.zero)
        return (z + rise).astype(np.float32), line.astype(np.float32), tone.astype(np.float32)

    def worn(self, z, size=.05):
        s = z - self.soft(z, size)
        k = max(float(np.percentile(np.abs(s), 99.5)), 1e-5)
        s = np.clip(s / k, -1, 1)
        return np.maximum(s, 0), np.maximum(-s, 0)

    def metal(self, name, alloy, z=None, green=.0, shine=(.17, .44), wear=1.0, scale=1.0, streak=.0, bump=1.0, tone=None, forge=False, lay=None, dark=None, size=.05, glow=None, calm=.35, rest=.60, small=False, wet=0, patina=GREEN, fine=None, **more):
        z = self.zero.copy() if z is None else z.astype(np.float32)
        e, h = self.worn(z, size) if np.ptp(z) > 1e-6 else (self.zero, self.zero)
        big = [self.tex("stain.png", c, 7.1 * scale, (.13, .41), 1) for c in (1, 2)]
        mid = [self.tex("stain.png", c, 1.27 * scale, (.53, .07)) for c in range(3)]
        base, dull = (np.array(v, np.float32) for v in ALLOY[alloy])
        mid[1], big[0] = (self.soft(q, .012 * scale) for q in (mid[1], big[0]))
        w = np.clip((.55 * e + .75 * calm * (mid[1] - .5) - .70 * h + .75 * calm * (.55 - big[0])) * wear + rest, 0, 1)
        c = mix(ramp(w, .02, .85)[..., None], dull, base)
        if tone is not None:
            c *= (1 + .16 * tone)[..., None]
        r = mix(ramp(w, .05, .9), shine[1], shine[0]) + (mid[2] - .5) * .16
        m = np.ones_like(r)
        if np.any(green):
            q = .45 * big[0] + .30 * mid[0] + .42 * h - .62 * e + wet
            if streak:
                q += (self.tex("stain.png", 1, 2.3, (.31, .77)) - .45) * streak
            g = green * ramp(q, .50, .80)
            c = mix(g[..., None], c, mix(mid[0][..., None], patina[0], patina[1]))
            r = mix(g, r, .78)
            m = 1 - .96 * g
        if dark is not None:
            c *= (1 - .62 * dark)[..., None]
            r = mix(dark, r, .7)
        if lay is not None:
            c, r, m = lay(c, r, m)
        beat = self.tex("forge.png" if forge else "beat.png", 2, 5.2 * scale, (.3, .1))
        z = z + (beat - .5) * .010 * bump + big[1] * .020 * bump
        if fine is not None:
            z = z + fine
        gx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) * (self.nx / self.w / 2)
        gy = (np.roll(z, -1, 0) - np.roll(z, 1, 0)) * (self.ny / self.h / 2)
        f = half if small else np.asarray
        write("outside-" + name, c, f(np.clip(r, .06, 1)), f(np.clip(m, 0, 1)), f(np.dstack([gx, gy]).astype(np.float32)), (self.w, self.h), hollow=np.clip(1 - .75 * h - (.5 * dark if dark is not None else 0), 0, 1), glow=glow, **more)


def bronze():
    t = Tile(6, 6, 340, 3)
    z, line, tone = t.sheets(1.5, .06, .016, .1875, .09, .028, .007)
    t.metal("bronze", "bronze", z, .14, (.18, .46), 1.0, 1.0, tone=tone * .06, dark=line * .7, rest=.38, patina=OLIVE)


def leaves(t, size=.10, lap=.019):
    n, m = round(t.w / size), round(t.h / size)
    a, b = t.w / n, t.h / m
    jit, turn = t.rng.uniform(-.018, .018, (2, m, n)).astype(np.float32), t.rng.uniform(-.10, .10, (m, n)).astype(np.float32)
    order, tone = t.rng.random((m, n)).astype(np.float32), t.rng.uniform(-1, 1, (m, n)).astype(np.float32)
    I, J = np.floor(t.x / a).astype(int), np.floor(t.y / b).astype(int)
    rag = (t.tex("stain.png", 2, .5, (.2, .3)) - .5) * .014
    top, deep, shade = t.zero - 1, t.zero.copy(), t.zero.copy()
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            i, j = (I + di) % n, (J + dj) % m
            u = t.x - (I + di + .5) * a - jit[0][j, i]
            v = t.y - (J + dj + .5) * b - jit[1][j, i]
            k = turn[j, i]
            d = np.minimum(a / 2 + lap - np.abs(u + k * v), b / 2 + lap - np.abs(v - k * u)) + rag
            on = (d > 0) & (order[j, i] > top)
            top, deep, shade = np.where(on, order[j, i], top), np.where(on, d, deep), np.where(on, tone[j, i], shade)
    return deep.astype(np.float32), shade.astype(np.float32)


def strokes(t, along=.10, across=.0014):
    a = gaussian_filter(t.rng.standard_normal(t.zero.shape).astype(np.float32), (along * t.px, across * t.px), mode="wrap")
    return a / a.std()


def gilded(t, name, z, worn, corner, crest, **more):
    deep, shade = leaves(t)
    fine = strokes(t)
    seen = ramp(t.tex("stain.png", 0, 1.5, (.6, .1), 1), .30, .75)
    edge = np.exp(-(deep / .0026) ** 2) * (.40 + .60 * seen)
    old, grain = t.tex("stain.png", 1, t.w / 2, (.7, .2), 1), t.tex("stain.png", 2, .5, (.1, .6))
    worn = np.clip(worn, 0, 1)
    torn = ramp(old + .10 * shade, .80, 1.0) * ramp(.022 - deep, 0, .02) * ramp(grain, .45, .7)
    bare = ramp(worn + .55 * (old - .5) + .50 * (grain - .5) + .07 * np.clip(fine, -2, 2) + .12 * edge * worn, .42, .92) * ramp(worn, .05, .30)
    bare = np.clip(.88 * bare + .7 * torn, 0, 1) * (1 - .5 * corner)
    rim = 4 * bare * (1 - bare)
    copper, brown = np.array([.66, .215, .105], np.float32), np.array([.21, .070, .030], np.float32)
    red = mix(np.clip(worn, 0, 1)[..., None], np.array([.36, .115, .055], np.float32), copper)

    def lay(c, r, m):
        c = c * (1 + shade[..., None] * np.array([.045, .070, .13], np.float32)) * (1 + .055 * np.clip(fine, -2, 2))[..., None]
        c = mix((.46 * edge * (1 - bare))[..., None], c, brown)
        c = mix(bare[..., None], c, red * (1 + .05 * np.clip(fine, -2, 2))[..., None])
        c = mix((.18 * rim)[..., None], c, brown)
        r = r + .035 * np.clip(fine, -2, 2) + .05 * shade
        return c, mix(bare, r, .24 + .10 * (1 - worn)), m
    thin = .0006 * ramp(deep, 0, .004) * (.3 + .7 * seen) * (1 - bare) + .00007 * fine
    t.metal(name, "leafed", np.asarray(z, np.float32), 0, (.13, .44), 1.0, .8, bump=.10, calm=.14, lay=lay, dark=np.clip(corner, 0, 1).astype(np.float32), rest=np.clip(.62 - .45 * corner + .28 * crest, 0, 1).astype(np.float32), size=.012, small=True, fine=thin.astype(np.float32), **more)


def gilt():
    t = Tile(3, 3, 512, 4)
    gilded(t, "gilt", t.zero, t.zero, t.zero, t.zero)


def beam():
    from outer import HOOD, HOODW, PIER, RIBBED, length
    t = Tile(2.5, HOOD[1], 448, 14)
    s = length(PIER)[0].tolist()
    x, y, one = t.x, t.y, np.ones_like(t.zero)
    low, e = (y < HOOD[0]) * one, y - HOOD[0]
    bell = lambda v, at, w: np.exp(-((v - at) / w) ** 2)
    z, line = t.zero.copy(), t.zero.copy()
    for a, sgn in ((s[4], 1), (s[5], -1)):
        v = sgn * (x - a)
        for at in (.055, .205):
            z += .0045 * bell(v, at, .008)
            line += bell(v, at - .013, .004) + bell(v, at + .013, .004)
        k = np.clip((v - .072) / .115, 0, 1)
        for pitch, move, tip in ((.115, 0, 1.0), (.115, .5, .72)):
            p = np.abs((y / pitch + move) % 1 - .5) * 2
            f = np.sqrt(np.clip(1 - (k / tip) ** 2.2, 0, 1)) * .92
            on = (v > .072) & (v < .187) & (p < f)
            q = np.clip(1 - (p / np.maximum(f, .05)) ** 2, 0, 1)
            z = np.where(on, np.maximum(z, (.0065 if move == 0 else .0035) * np.sqrt(q) - .002 * bell(p, 0, .10)), z)
            line += on * bell(p / np.maximum(f, .05), 1, .13) * .7
    for a, b in ((s[2], s[3]), (s[6], s[7])):
        d = x - (a + b) / 2
        body = np.sqrt(np.clip(1 - (d / .030) ** 2, 0, 1))
        twist = np.abs(np.sin(np.pi * (y + .8 * d) / .052))
        z += .010 * body * (.62 + .38 * np.sqrt(twist))
        line += (body > 0) * bell(twist, 0, .16) * .8 + bell(np.abs(d), .034, .004)
    z, line = z * low, line * low
    knee = sum(bell(x, s[i], .014) for i in (0, 4, 5, 9)) + .8 * bell(y, .06, .10)
    crest = sum(bell(x, s[i], .010) for i in (1, 2, 3, 6, 7, 8))
    damp = gaussian_filter(t.rng.standard_normal(t.zero.shape).astype(np.float32), (.30 * t.px, .007 * t.px), mode="wrap")
    damp = ramp(damp / damp.std(), .4, 2.4)
    hand = bell(y, 1.75, .48) * (bell(x, (s[1] + s[2]) / 2, .13) + .8 * bell(x, s[7], .12)) + .35 * bell(y, 1.6, .35) * bell(x, (s[4] + s[5]) / 2, .22)
    rain = .62 * damp * ramp(y, .8, 4.0) + .95 * bell(y, 0, .20)
    u = x - 1.25
    rise = sum(bell(u, q * HOODW, .030) for q in RIBBED)
    foot = sum(bell(np.abs(u - q * HOODW), .075, .020) for q in RIBBED)
    for at in (.10, .16):
        z += (1 - low) * .004 * bell(e, at, .008)
        line += (1 - low) * (bell(e, at - .013, .004) + bell(e, at + .013, .004))
    drip = np.clip(.95 * bell(e, 0, .12) + .8 * damp * ramp(1.5 - e, 0, 1.3), 0, 1)
    z, line = z * one, np.clip(line, 0, 1)
    worn = low * np.maximum(hand, rain) + (1 - low) * np.maximum(drip, .30 * rise)
    corner = np.clip(low * knee + (1 - low) * (.45 * foot + .7 * bell(e, HOOD[1] - HOOD[0], .20)) + .75 * line, 0, 1)
    gilded(t, "beam", z, worn, corner, low * crest + (1 - low) * rise)


def argent():
    from outer import WINDOW, length
    s = length(WINDOW)[0].tolist()
    t = Tile(2.6, 1.08, 512, 15)
    n, m = 58, 24
    a, b = t.w / n, t.h / m
    jit, hard = t.rng.uniform(-.38, .38, (2, m, n)).astype(np.float32), t.rng.uniform(.5, 1, (m, n)).astype(np.float32)
    I, J = np.floor(t.x / a).astype(int), np.floor(t.y / b).astype(int)
    first, second, deep = t.zero + 9, t.zero + 9, t.zero.copy()
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            i, j = (I + di) % n, (J + dj) % m
            d = np.hypot(t.x - (I + di + .5 + jit[0][j, i]) * a, t.y - (J + dj + .5 + jit[1][j, i]) * b)
            near = d < first
            second = np.where(near, first, np.minimum(second, d))
            first, deep = np.where(near, d, first), np.where(near, hard[j, i], deep)
    dent = -.0011 * deep * np.clip(1 - (first / .030) ** 2, 0, 1)
    ridge = t.soft((1 - ramp(second - first, .001, .012)).astype(np.float32), .002)
    gauss = lambda at, w: np.exp(-((t.y - at) / w) ** 2)
    high = sum(gauss(s[i], w) for i, w in ((4, .040), (8, .020), (11, .016))) * np.ones_like(t.zero)
    low = sum(gauss(s[i], w) for i, w in ((0, .10), (6, .020), (10, .016), (len(s) - 1, .07))) * np.ones_like(t.zero)
    run = ramp(t.tex("stain.png", 1, .87, (.3, .6)) + .35 * low - .5 * high, .52, .86)
    fine = strokes(t, .0011, .05)
    tarnish = np.clip(.95 * low + .14 * run + .30 * deep * np.clip(1 - (first / .034) ** 2, 0, 1) * (1 - high), 0, 1)
    brown = np.array([.120, .085, .058], np.float32)

    def lay(c, r, m):
        c = c * (1 + .03 * np.clip(fine, -2, 2) * high)[..., None]
        c = mix((.62 * tarnish * (1 - .30 * ridge * (1 - low)))[..., None], c, brown)
        return c, mix(np.clip(high, 0, 1), r + .16 * tarnish, .13 + .02 * np.clip(fine, -2, 2)), m
    t.metal("argent", "argent", None, 0, (.15, .48), 1.0, .5, bump=.05, calm=.06, lay=lay, rest=np.clip(.60 + .30 * high + .04 * ridge - .42 * low, 0, 1).astype(np.float32), fine=t.soft(dent.astype(np.float32), .002))


def frame():
    t = Tile(3, 2.5, 512, 12)
    deep = (t.y >= 1.25) * np.ones_like(t.zero)
    t.metal("frame", "frame", None, 0, (.15, .46), 1.0, .8, bump=.4, rest=(.62 - .46 * deep).astype(np.float32), dark=.45 * deep, small=True)


def gold():
    Tile(4, 4, 400, 5).metal("gold", "gold", None, 0, (.12, .34), 1.0, 1.0, bump=.8, rest=.74, small=True)


def brass():
    Tile(2, 2, 512, 6).metal("brass", "brass", None, 0, (.12, .34), 1.0, .5, bump=.08, rest=.72)


def rail():
    t = Tile(.70, 1.9, 600, 94)
    top, bar = t.x < .306, (t.x >= .306) & (t.x < .416)
    post = np.exp(-(np.minimum(t.y, 1.9 - t.y) / .14) ** 2)
    palm = ramp(np.sin(t.x / .048), -.35, .75)
    foot = np.clip(np.exp(-t.y / .16) + .8 * np.exp(-((t.y - 1.18) / .09) ** 2), 0, 1)
    pick = lambda a, b, c: np.where(top, a, np.where(bar, b, c)).astype(np.float32)
    t.metal("rail", "hand", None, .18 * pick(post, post, foot), (.12, .42), 1.0, .35, bump=.05, rest=pick(.30 + .50 * palm - .34 * post, .34 - .22 * post, .46 - .36 * foot), dark=np.clip(pick(.15 * (1 - palm) + .60 * post, .25 + .50 * post, .20 + .60 * foot), 0, 1))


def rim():
    Tile(2, 2, 512, 7).metal("rim", "copper", None, 0, (.13, .36), 1.0, .5, bump=.10, rest=.66)


def bell():
    t = Tile(6, 6, 340, 8)
    z, line, tone = t.sheets(3, .06, .016, .1875, .09, .028, .007)
    t.metal("bell", "bell", z, .16, (.17, .42), 1.0, 1.0, streak=.2, tone=tone * .2, dark=line * .6, bump=.9, rest=.60)


def inner():
    t = Tile(8, 8, 256, 9)
    z, line, tone = t.sheets(2, .08, .022, .25, .12, .036, .010)
    t.metal("inner", "gilt", z, .08, (.24, .48), .9, 1.0, tone=tone * .25, dark=line * .7, bump=1.4, rest=.40)


def chain():
    from outer import BAR_, FORGED, length
    t = Tile(4, 4.8, 400, 10)
    high = t.y >= 2.4
    v = np.where(high, t.y - 2.4, t.y) - .02
    edge = sum(np.exp(-((v - q) / .012) ** 2) for q in length(FORGED)[0] * BAR_)
    rub = np.exp(-((t.x - 2) / .38) ** 2) * high
    t.metal("chain", "dark", None, (.08 * (1 - rub)).astype(np.float32), (.14, .46), 1.0, 1.0, bump=.45, forge=True, calm=.15, rest=np.clip(.15 + .22 * edge + .50 * rub, 0, .95).astype(np.float32), small=True, patina=OLIVE)


def deck():
    t = Tile(4, 4, 512, 11)
    p = .08
    i, j = np.floor(t.x / p).astype(int), np.floor(t.y / p).astype(int)
    u, v = t.x - (i + .5) * p, t.y - (j + .5) * p
    a, b, on = (u + v) * math.sqrt(.5), (u - v) * math.sqrt(.5), (i + j) % 2 == 0
    d = np.minimum(np.abs(t.x % 2 - 1), np.abs(t.y % 2 - 1))
    field = ramp(d, .085, .095)
    bar = (ramp(1 - (np.where(on, a, b) / .033) ** 2 - np.abs(np.where(on, b, a)) / .0105, 0, .5) * field).astype(np.float32)
    line = (1 - ramp(d, .003, .007)).astype(np.float32)
    tone = t.rng.uniform(-1, 1, (2, 2))[np.floor((t.y + 1) / 2).astype(int) % 2, np.floor((t.x + 1) / 2).astype(int) % 2].astype(np.float32)
    head = t.zero.copy()
    for k in range(16):
        for joint in (1, 3):
            for s in (-.05, .05):
                t.dome(head, joint + s, (k + .5) * .25, .012, .003)
                t.dome(head, (k + .5) * .25, joint + s, .012, .003)
    z = (.0045 * bar - .006 * line + head).astype(np.float32)
    t.metal("deck", "bronze", z, .10, (.20, .50), 1.0, 1.0, tone=tone * .3, dark=np.clip(line + .35 * (1 - bar) * field, 0, 1).astype(np.float32), bump=.12, size=.02, rest=.32 + .24 * bar)


def petal(name, alloy, wide, high, px, green, lobes=9, deep=.05):
    t = Tile(wide, high, px, 20 + lobes)
    u = ((t.x / wide + .5) % 1 - .5) * 2
    v = t.y / high
    f = (.80 + .24 * np.sin(np.pi * np.minimum(v / .8, 1))) * np.maximum(1 - v ** 3.4, 0) ** .66
    k = wide / 3
    rel = np.abs(u) / np.maximum(f, .02)
    border = np.exp(-((rel - .90) / .035) ** 2) + .8 * np.exp(-((rel - .78) / .015) ** 2)
    rib = np.exp(-(u * wide / 2 / (.050 * k)) ** 2) * (v < .96)
    fan = (v - np.abs(u) ** 1.25 * .34) * lobes * 2
    vein = np.exp(-(((fan % 1) - .5) / .085) ** 2) * ramp(.76 - rel, 0, .10) * ramp(np.abs(u), .02, .09)
    bowl = np.sin(np.pi * np.clip(fan % 1, 0, 1)) * ramp(.76 - rel, 0, .2)
    z = (deep * (.55 * border + .75 * rib + .25 * bowl) - deep * .22 * vein) * np.ones_like(t.zero)
    z = t.soft(z.astype(np.float32), .004 * k)
    t.metal(name, alloy, z, green, (.14, .42), 1.0, max(.5, .8 * k), rest=.50, bump=.35 * k, dark=np.clip(vein * .55, 0, 1).astype(np.float32), size=.05 * k)


def leaf():
    t = Tile(12.6, 21.6, 48, 41)
    u, v = (t.x - 6.3) / 6.3, t.y / 21.6
    f = np.where(v < .42, 1, np.maximum(1 - (np.clip((v - .42) / .58, 0, 1)) ** 2.1, 0) ** .72)
    rel = np.abs(u) / np.maximum(f, .02)
    rib = np.exp(-(u * 6.3 / .22) ** 2)
    fan = (v * 21.6 - np.abs(u) ** 1.3 * 5.2) / 1.35
    vein = np.exp(-(((fan % 1) - .5) / .07) ** 2) * ramp(.80 - rel, 0, .08) * ramp(np.abs(u), .02, .07)
    bowl = np.sin(np.pi * (fan % 1)) * ramp(.80 - rel, 0, .15)
    border = np.exp(-((rel - .93) / .022) ** 2) + np.exp(-((rel - .84) / .010) ** 2)
    z = (.16 * rib + .10 * border + .07 * bowl - .04 * vein) * np.ones_like(t.zero)
    for i in range(1, 15):
        y = i * 1.35 + .1
        for s in (-1, 1):
            for j in range(1, 9):
                x = s * j / 9 * .80
                yy = (y + abs(x) ** 1.3 * 5.2) / 21.6
                if yy < .97 and abs(x) < .76 * np.interp(yy, v[:, 0], f[:, 0]):
                    t.dome(z, 6.3 + x * 6.3, yy * 21.6, .11, .05)
    t.metal("leaf", "gold", z, 0, (.13, .36), 1.15, 1.0, bump=1.2, dark=np.clip(vein * .5, 0, 1).astype(np.float32), size=.18)


def ring(id_):
    q = np.asarray(Image.open(HERE / f"skins/ring-{id_}.png"), np.float32)[::-1] / 255
    t = Tile(20.4, 2.94, 160, 50)
    n = q.shape[0]
    q = np.pad(q, ((0, t.ny - n), (0, 0), (0, 0)))[:, :t.nx]
    hole, sign = ramp(q[..., 0], .4, .6), np.clip((q[..., 2] - q[..., 0]) * 2, 0, 1)
    z = .05 * sign - .03 * hole
    v = t.y * np.ones_like(t.zero)
    z += .03 * (np.exp(-((v - 1.98) / .05) ** 2) + np.exp(-((v - 2.82) / .05) ** 2)) * (v > 1.86)
    for i in range(68):
        t.dome(z, (i + .5) * .3, 2.40, .10, .07)
    a = np.array(ALLOY[RINGS[id_]][0], np.float32)
    shade = t.soft(hole.astype(np.float32), .035)
    lay = lambda c, r, m: (mix(hole[..., None], mix(sign[..., None], c, a), np.array([.10, .05, .02], np.float32)), mix(hole, mix(sign, r, .2), .7), m * (1 - hole))
    warm = np.array([1.0, .52, .19], np.float32)
    flick = .75 + .5 * t.tex("stain.png", 1, 3.4, (.2, .6))
    t.metal("ring-" + id_, RINGS[id_], z.astype(np.float32), 0, (.18, .44), .9, .35, bump=.25, lay=lay, size=.06, glow=((hole * np.clip(shade * 1.3, 0, 1) * flick)[..., None] * warm * 1.6).astype(np.float32))


half = lambda a: a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, -1).mean((1, 3)).reshape((a.shape[0] // 2, a.shape[1] // 2) + a.shape[2:]).astype(np.float32)


def west():
    q = np.asarray(Image.open(HERE / "gate/west.png"))[::-1]
    up = np.asarray(Image.open(HERE / "gate/west-up.png"))[::-1]
    n, k = q.shape[0], q.shape[0] / 7.8
    fire = gaussian_filter(np.random.default_rng(7).standard_normal((n // 8, n // 8)).astype(np.float32), 9, mode="wrap")
    fire = np.asarray(Image.fromarray(fire / fire.std()).resize((n, n), Image.BICUBIC))
    beat = np.asarray(Image.open(SK / "beat.png").convert("RGB").resize((n // 2, n // 2), Image.BOX), np.float32)[..., 2] / 255
    gold = np.array(ALLOY["gold"][0], np.float32)
    c, r, m, z = np.empty((n, n, 3), np.float32), *(np.empty((n, n), np.float32) for _ in range(3))
    for a in range(0, n, 256):
        i = slice(a, a + 256)
        p = q[i].astype(np.float32) / 255
        line, ink, on = p[..., 1], ramp(p[..., 2], .3, .7), ramp(p[..., 0], .35, .65)
        b = np.tile(beat[np.arange(a, min(a + 256, n)) % (n // 2)], (1, 2))
        w = ramp(b, .25, .75)
        e = mix((line ** 1.6)[..., None], np.array([.006, .022, .095], np.float32), np.array([.040, .150, .44], np.float32)) * (1 + .10 * np.clip(fire[i], -2, 2))[..., None]
        e = mix(on[..., None], e, gold * mix(w, .86, 1.0)[..., None])
        e = mix((ink * (1 - on))[..., None], e, np.array([1.0, .86, .58], np.float32))
        c[i] = mix((ink * on)[..., None], e, np.array([.006, .008, .022], np.float32))
        r[i] = mix(ink * on, mix(on, .14 + .05 * line, mix(w, .30, .20)), .16)
        m[i] = on * (1 - ink)
        z[i] = .010 * line + .006 * up[i].astype(np.float32) / 255 + .0045 * b * on
    s = np.dstack([half((np.roll(z, -1, x) - np.roll(z, 1, x)) * k / 2) for x in (1, 0)])
    del z, fire, q, up
    write("outside-west", c, half(r), half(m), s, (7.8, 7.8))


def east():
    c = lin(np.asarray(Image.open(HERE / "gate/east.png").convert("RGB"), np.float32)[::-1] / 255)
    up = np.asarray(Image.open(HERE / "gate/east-up.png"), np.float32)[::-1] / 255
    k = len(c) / 7.8
    z = .006 * up[..., 2] + .0045 * up[..., 1] * (1 - up[..., 2])
    s = np.dstack([(np.roll(z, -1, 1) - np.roll(z, 1, 1)) * k / 2, (np.roll(z, -1, 0) - np.roll(z, 1, 0)) * k / 2])
    write("outside-east", c, np.full((n := len(c) // 2, n), .20, np.float32), np.zeros((n, n), np.float32), half(s), (7.8, 7.8))


def cloth():
    t = Tile(13.5, 3.2, 300, 60)
    k = np.clip((t.x // 4.5).astype(int), 0, 2)
    pal = np.array([[(.42, .030, .035), (.72, .42, .08)], [(.040, .085, .27), (.72, .62, .42)], [(.70, .30, .035), (.32, .025, .05)]], np.float32)
    w = 4.5 / 12
    x, one = t.x % 4.5, np.ones_like(t.zero)
    stripe = ramp(np.abs((t.x % w) / w - .5), .30, .34) * one
    hem = (((t.y > .02) & (t.y < .10)) | ((t.y > .30) & (t.y < .345))) * one
    s = np.maximum(stripe, hem)[..., None]
    c = pal[k[0], 0][None] * (1 - s) + pal[k[0], 1][None] * s
    del s, stripe
    stain = t.tex("stain.png", 1, 2.7)
    c = c * (.92 + .30 * (stain - .5) + .10 * (t.tex("stain.png", 2, .5, (.2, .3)) - .5))[..., None]
    bleach = ramp(t.y, .5, 2.2) * ramp(stain, .35, .75) * .38
    c = mix(bleach[..., None], c, np.array([.62, .52, .38], np.float32)).astype(np.float32)
    lift = t.zero.copy()
    for j in range(3):
        for i in range(5):
            px, py = j * 4.5 + t.rng.uniform(.5, 4.0), t.rng.uniform(.7, 2.7)
            a, b = t.rng.uniform(.10, .26, 2)
            u, v = t.x - px, t.y - py
            g = t.rng.uniform(-.25, .25)
            p, q = u * math.cos(g) + v * math.sin(g), v * math.cos(g) - u * math.sin(g)
            d = np.minimum(a - np.abs(p), b - np.abs(q))
            on = ramp(d, 0, .004)
            tone = pal[(j + 1 + i) % 3, i % 2] * t.rng.uniform(.55, .95)
            c = mix(on[..., None], c, tone.astype(np.float32))
            run = np.where(a - np.abs(p) < b - np.abs(q), q, p)
            stitch = np.exp(-((d - .014) / .0025) ** 2) * (((run / .022) % 1) < .55)
            c = mix(stitch[..., None], c, np.array([.78, .70, .52], np.float32)).astype(np.float32)
            lift = np.maximum(lift, .0016 * on + .0012 * stitch).astype(np.float32)
    seam = np.exp(-((np.minimum(x % 1.5, 1.5 - x % 1.5)) / .006) ** 2) * one
    c *= (1 - .35 * seam)[..., None]
    weave = (np.sin(t.x * 2 * np.pi * 75) * np.sin(t.y * 2 * np.pi * 75)).astype(np.float32)
    c *= (1 + .05 * weave)[..., None]
    lift = lift + .0014 * seam.astype(np.float32)
    slope = np.dstack([(np.roll(lift, -1, 1) - np.roll(lift, 1, 1)) * t.px / 2 + .13 * np.cos(t.x / w * 2 * np.pi), (np.roll(lift, -1, 0) - np.roll(lift, 1, 0)) * t.px / 2]).astype(np.float32)
    write("outside-cloth", c, half(np.full(t.zero.shape, .86, np.float32)), half(t.zero), half(slope), (13.5, 3.2))


def market():
    global write
    kept, was = [], write
    write = lambda name, c, r, m, s, metres, hollow=None, glow=None, **more: kept.append((c.astype(np.float32), r, m, s, hollow))

    def wood(t):
        g = .5 + .5 * np.sin(2 * np.pi * (t.y * 40 / .64 + 2.4 * t.tex("stain.png", 1, 2.6) + .8 * t.tex("stain.png", 0, .9)))
        return lambda c, r, m: (mix(g[..., None].astype(np.float32), np.array([.105, .042, .016], np.float32), np.array([.30, .145, .058], np.float32)), .46 + .14 * g, 0 * m)
    try:
        for i, (alloy, more) in enumerate((("copper", dict(green=.05, forge=True, bump=.7)), ("brass", dict(green=.04, bump=.25)), ("iron", dict(green=0, forge=True, bump=.9, shine=(.30, .58))), ("silver", dict(green=0, bump=.3, shine=(.20, .42))), ("copper", dict(green=.30, bump=.3, rest=.48)), ("gold", dict(green=0, bump=.5, shine=(.12, .30), rest=.80)), ("bronze", dict(green=.22, bump=.4)), ("iron", dict(green=0, bump=.1)))):
            t = Tile(5.12, .64, 400, 80 + i)
            z, dark = t.zero.copy(), None
            if i == 1:
                z += .00025 * np.sin(t.y * 2 * np.pi * 50 / .64)
            if i == 4:
                z, line, tone = t.plates(1.28, .64, .006, .011, .08, 0)
                dark, more = line * .7, more | dict(tone=tone * .6)
            if i == 5:
                z += .0018 * t.soft(t.tex("beat.png", 2, .35, (.2, .6), 1), .004)
            t.metal("market", alloy, z, scale=.22, size=.012, dark=dark, lay=wood(t) if i == 7 else None, **more)
    finally:
        write = was
    c, r, m, s, h = (np.concatenate([np.broadcast_to(np.asarray(q[j], np.float32), q[0].shape[:2] + np.shape(q[j])[2:]) for q in kept]) for j in range(5))
    write("outside-market", c, r, m, s, (5.12, 5.12), hollow=h)


def core():
    global write
    kept, was = [], write
    write = lambda name, c, r, m, s, metres, hollow=None, glow=None, **more: kept.append((c, r, m, s, hollow))
    try:
        for hand in (0, 1):
            t = Tile(11, 8, 176, 91)
            z, line, tone = t.sheets(1.375, .085, .024, .2, .15, .042, .014)
            noise = np.random.default_rng(92).normal(size=(2, t.nx)).astype(np.float32)
            a, b = (gaussian_filter(q, size * t.px, mode="wrap") for q, size in zip(noise, (.10, .5)))
            a, b = (a / a.std())[None], (b / b.std())[None]
            for y, f in ((1.9, 1), (3.7, -1), (5.6, 1)):
                z -= (.0016 * ramp(a * f, -.6, .8) * np.exp(-((t.y - y - .10 * f * b) / .006) ** 2)).astype(np.float32)
            top = 8 - t.y
            run = ramp(.75 * a + .55 * b, .1, 1.9) * np.exp(-top / (.9 + 3.2 * ramp(b, -.6, 1.6))) * ramp(top, .14, .40)
            crest = np.exp(-((np.minimum(t.y, top) - .143) / .009) ** 2)
            under = np.clip(np.exp(-top / .30) + .6 * np.exp(-t.y / .07), 0, 1)
            dx = np.abs(t.x - 5.5)
            touch = np.exp(-((t.y - 1.2) / .36) ** 2) * np.exp(-((dx - 1.95) / .95) ** 2) + .8 * np.exp(-((dx - 1.78) / .30) ** 2) * (1 - ramp(t.y, 2.2, 2.9))
            touch = hand * np.clip(touch, 0, 1) * (.65 + .35 * ramp(t.tex("stain.png", 1, 1.4, (.4, .1)), .3, .7))
            f = lambda q: q.astype(np.float32)
            t.metal("core", "dark", z, f(.70 * run * (1 - touch)), (.20, .50), 1.0, 1.0, tone=f(tone * .06), dark=f(np.clip(.7 * line + .45 * under * (1 - touch) + .12 * run, 0, 1)), rest=f(.24 + .55 * touch - .12 * under + .40 * crest), small=True, wet=.25, calm=.20, patina=OLIVE)
    finally:
        write = was
    c, r, m, s, h = (np.concatenate([q[j] for q in kept], 1) for j in range(5))
    write("outside-core", c, r, m, s, (22, 8), hollow=h)


def lights():
    one = np.ones((16, 16), np.float32)
    for k, c, g, r in (("globe", (.95, .85, .68), (6.4, 3.7, 1.75), .3), ("lamplight", (.80, .55, .25), (1.55, .80, .30), .4), ("stone", (.55, .012, .010), (.55, .02, .008), .08)):
        write("outside-" + k, one[..., None] * np.array(c, np.float32), one * r, one * 0, np.zeros((16, 16, 2), np.float32), (1, 1), glow=None)
        f = SKINS / f"outside-{k}/skin.json"
        q = json.loads(f.read_text(encoding="utf-8"))
        q["glow"] = g
        q["normalScale"] = 1
        f.write_text(json.dumps(q, indent=1), encoding="utf-8")
    t = Tile(3, 3, 128, 70)
    f = .5 * t.tex("stain.png", 0, 3) + .5 * t.tex("stain.png", 1, 1.5, (.3, .2), 1)
    bars = np.minimum(ramp(np.abs((t.x % .25) - .125), .010, .018), ramp(np.abs((t.y % .375) - .1875), .010, .018)) * np.ones_like(t.zero)
    warm = np.array([1.0, .50, .17], np.float32)
    c = mix(bars[..., None], np.array([.20, .12, .05], np.float32), np.array([.5, .3, .12], np.float32))
    slope = np.dstack([np.gradient(bars, axis=1), np.gradient(bars, axis=0)]).astype(np.float32) * .6
    write("outside-pane", c, .35 * np.ones_like(f), (1 - bars), slope, (3, 3), glow=(bars * (.55 + .75 * f))[..., None] * warm * 1.5)
    t = Tile(6, 6, 170, 71)
    a, b, d = t.tex("stain.png", 1, 3, (.1, .1), 1), t.tex("stain.png", 0, 1.2, (.4, .2)), t.tex("stain.png", 2, .75, (.2, .7), 1)
    v = ramp(.5 * a + .35 * b + .25 * d, .44, .80) ** 1.6
    z = .10 * (1 - v)
    s = np.dstack([(np.roll(z, -1, 1) - np.roll(z, 1, 1)) * t.px / 2, (np.roll(z, -1, 0) - np.roll(z, 1, 0)) * t.px / 2])
    g = v[..., None] * mix(v[..., None], np.array([1, .11, .012], np.float32), np.array([1, .38, .085], np.float32)) * 3
    write("outside-ember", np.broadcast_to(np.array([.030, .022, .020], np.float32), t.zero.shape + (3,)), .9 * np.ones_like(v), t.zero, s.astype(np.float32), (6, 6), glow=g.astype(np.float32))


ALL = {k: globals()[k] for k in ("bronze", "gilt", "beam", "argent", "frame", "gold", "brass", "rail", "rim", "bell", "inner", "chain", "deck", "leaf", "west", "east", "cloth", "market", "core", "lights")}
ALL |= {"petal-gold": lambda: petal("petal-gold", "gold", 3.0, 4.2, 64, 0), "petal-bell": lambda: petal("petal-bell", "bell", 3.15, 5.4, 256, .35, 11), "petal-gilt": lambda: petal("petal-gilt", "gilt", 3.64, 4.6, 256, .18), "petal-dish": lambda: petal("petal-dish", "gilt", 5.0, 10.5, 128, .3, 13), "petal-lotus": lambda: petal("petal-lotus", "gilt", 1.85, 2.6, 384, .12, 7), "petal-copper": lambda: petal("petal-copper", "copper", .31, .235, 1400, .05, 5, .006)}
ALL |= {f"ring-{k}": (lambda k=k: ring(k)) for k in RINGS}

if __name__ == "__main__":
    for k in sys.argv[1:] or ALL:
        t0 = time.time()
        ALL[k]()
        print(k, round(time.time() - t0, 1), "s, most memory so far", peak(), "GB", flush=True)
