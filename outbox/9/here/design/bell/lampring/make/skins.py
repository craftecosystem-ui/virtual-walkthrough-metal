"""All surfaces of the ring of lamps. The soot over a lamp and the oil under it are painted where place.py puts the lamp."""
import math
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
from scipy.ndimage import gaussian_filter

import place
from form import *
from paint import Area, Field, V, mix, noise, save, slope, smooth, table

BLACK, BROWN, RUB, BRASS = V(.018, .0155, .013), V(.105, .066, .036), V(.42, .285, .135), V(.80, .585, .27)
SOOT = V(.0095, .0085, .0080)


class Skin:
    """colour, roughness, metal and height, worked on in place"""
    def __init__(self, wide, high, w, seed, wrap=False, u0=0.0, v0=0.0):
        self.w = w
        self.px = wide / w
        self.h = int(round(high / self.px / 4)) * 4
        self.size = (wide, self.h * self.px)
        self.A = Area(w, self.h, self.px, u0, v0)
        self.u, self.v = self.A.uv()
        self.seed, self.wrap = seed, wrap
        self.H = np.zeros((self.h, w), np.float32)

    def cloud(self, long, short, k, beta=1.4):
        return Field(self.h, self.w, self.px, long, short, beta, self.seed + k, self.wrap)(0, self.h)

    def done(self, name, t, extra=0.0, rub=.8, beat=.10, beat_size=1.6, **more):
        sl = slope(self.H, self.px, self.wrap) + self.A.slope("beat", beat_size, beat, .2, (.13, .4)) + self.A.slope("rub", .8, rub, .4, (.3, .1)) + extra
        save(ME, name, np.clip(self.c, 0, 1), np.clip(self.r, .06, .95), np.clip(self.m, 0, 1), sl, self.size, t, **more)


def sheets(s, wide, tall, rng, W, H):
    """metal sheets of uneven size, one lapped over the other: number of the sheet, way to its nearest edge"""
    num, edge = np.zeros(s.u.shape, np.int16), np.full(s.u.shape, 9.0, np.float32)
    cols = [0.0]
    while cols[-1] < W - wide[0]:
        cols.append(cols[-1] + rng.uniform(*wide))
    cols[-1] = W
    n, lines = 0, []
    for a, b in zip(cols[:-1], cols[1:]):
        y, cuts = -.2 + rng.uniform(0, .3), []
        while y < H:
            y += rng.uniform(*tall)
            cuts.append(y)
        i, j = int(max(0, a / s.px)), int(min(s.w, round(b / s.px)))
        u, v = s.u[:, i:j] - s.A.u0, s.v[:, i:j] - s.A.v0
        k = np.searchsorted(np.array(cuts), v[:, 0]).astype(np.int16)[:, None]
        num[:, i:j] = n + k
        lo, hi = np.array([-9.0] + cuts)[k], np.array(cuts + [99.0])[k]
        edge[:, i:j] = np.minimum(np.minimum(u - a, b - u), np.minimum(v - lo, hi - v))
        lines.append((a, b, cuts))
        n += len(cuts) + 1
    return num, edge, lines, n


def lapped(s, wide, tall, seed, W, H, step=.0016, nails=.115):
    rng = np.random.default_rng(seed)
    num, edge, lines, n = sheets(s, wide, tall, rng, W, H)
    tone = rng.standard_normal((n + 1, 4)).astype(np.float32)[num]
    s.H += tone[..., 0] * .0007 - step * np.exp(-(edge / .0035) ** 2)
    ring = np.zeros_like(edge)
    for a, b, cuts in lines:
        ys = [c for c in cuts if 0 < c < H]
        spots = [(a + .021, y) for y in np.arange(.06, H, nails)] + [(x, c + .021) for c in ys for x in np.arange(a + .08, b - .04, nails)]
        for x, y in spots:
            if rng.random() < .06:
                continue
            x, y, r = x + rng.normal(0, .003), y + rng.normal(0, .003), .0068
            i, j, d = int(y / s.px), int(x / s.px), int(.016 / s.px) + 1
            b_ = np.s_[max(0, i - d):i + d + 1, max(0, j - d):j + d + 1]
            q = np.hypot(s.u[b_] - s.A.u0 - x, s.v[b_] - s.A.v0 - y)
            dome = np.sqrt(np.maximum(0, 1 - (q / r) ** 2))
            s.H[b_] += .0034 * dome
            ring[b_] = np.maximum(ring[b_], dome)
    return tone, edge, ring


def metal(s, base, clean, age, tone, edge, ring, calm=1.0, still=1.0):
    """clean 0 to 1: how much bare metal is left; age darkens in clouds"""
    a, b, c = s.cloud(3.2, .5, 1) * still, s.cloud(.9, .12, 2) * calm, s.cloud(.24, .03, 3) * calm
    x = np.clip(clean + (.10 + .05 * age) * a + (.04 + .07 * age) * b + (.015 + .03 * age) * c + .11 * tone[..., 1], 0, 1)
    s.c = mix(mix(BLACK * 1.6, BROWN, smooth(0, .45, x)), base, smooth(.35, 1.0, x))
    s.c = mix(s.c, V(.070, .092, .072), smooth(1.0, 2.6, b - .5 * a) * (1 - x) * age * .7)
    s.c = s.c * (1 + .10 * tone[..., 2:3]) * (1 - .55 * calm * np.exp(-(edge / .007) ** 2))[..., None]
    s.c = mix(s.c, base * 1.15, ring * .45)
    s.r = .50 - .22 * smooth(.2, .95, x) + .025 * b + .02 * c
    s.m = .55 + .45 * smooth(.1, .7, x)
    s.a, s.b = a, b
    return x


def soot(s, spots, reach=1.0, lean=.05, k=1.0, wrap=0.0):
    """a dark feather over every lamp; where many burnt, the feathers grow together"""
    S = np.zeros(s.u.shape, np.float32)
    rng = np.random.default_rng(s.seed + 9)
    for q in spots:
        for du in ((0, -wrap, wrap) if wrap else (0,)):
            u0, v0, age, size = q["u"] + du, q["v"] + .055 * q["size"], q["age"], q["size"]
            top = (.28 + 1.15 * age) * reach
            w1 = .035 + .20 * top
            i0, i1 = int((v0 - .02 - s.A.v0) / s.px), int((v0 + top * 1.6 - s.A.v0) / s.px)
            j0, j1 = int((u0 - 3 * w1 - s.A.u0) / s.px), int((u0 + 3 * w1 - s.A.u0) / s.px)
            b = np.s_[max(0, i0):max(0, i1), max(0, j0):max(0, j1)]
            if not S[b].size:
                continue
            h = np.maximum(s.v[b] - v0, 0)
            way = rng.normal(0, lean) * h + .018 * np.sin(h * rng.uniform(6, 11) + rng.uniform(0, 6)) * np.minimum(h * 3, 1)
            w = .020 * size + .19 * h ** .85
            S[b] += (age ** .8) * k * np.exp(-((s.u[b] - u0 - way) / w) ** 2) * np.exp(-(h / (top * .62)) ** 1.5) * smooth(-.012, .03, s.v[b] - v0)
    S *= np.clip(1 + .30 * s.b + .12 * s.a, .3, 1.8)
    return 1 - np.exp(-1.9 * S)


def risen(s, shelves, age):
    """what a whole shelf of lamps blackens in its years: one dark body from the shelf upwards, ragged only at its upper edge"""
    S = np.zeros(s.u.shape, np.float32)
    rng = np.random.default_rng(s.seed + 29)
    u = s.u[0] - s.A.u0
    for u0, u1, y, sag in shelves:
        x = np.clip((u - u0) / (u1 - u0), 0, 1)
        wave = sum(rng.uniform(.4, 1) * np.sin(u * f + rng.uniform(0, 6.3)) for f in (1.1, 2.3, 4.7, 8.9)) / 4
        tall = ((.22 + 1.05 * age) * (1 + .38 * wave) * smooth(0, .10, x) * smooth(1, .90, x) + .03)[None]
        h = s.v - (y + .10 - sag * np.sin(np.pi * x))[None]
        ends = np.exp(-(np.maximum(np.maximum(u0 - u, u - u1), 0) / .10) ** 2)[None]
        S += 1.5 * age ** .7 * ends * smooth(.0, .07, h) * np.exp(-(np.maximum(h, 0) / tall) ** 1.6)
    return 1 - np.exp(-1.6 * S)


def oil(s, spots, k=1.0, wrap=0.0):
    """runs under the lamps, down the wall"""
    O = np.zeros(s.u.shape, np.float32)
    rng = np.random.default_rng(s.seed + 19)
    for q in spots:
        for _ in range(1 + int(q["age"] * 3.2 * k)):
            if rng.random() > .35 + .6 * q["age"]:
                continue
            u0, v0 = q["u"] + rng.normal(0, .028), q["v"] - .02
            long_ = rng.uniform(.08, .28) + (rng.random() < .3 * k) * rng.uniform(.3, 1.4)
            half = rng.uniform(.003, .008) * (.7 + .5 * q["age"])
            i0, i1 = int((v0 - long_ - .02 - s.A.v0) / s.px), int((v0 - s.A.v0) / s.px)
            j0, j1 = int((u0 - .05 - s.A.u0) / s.px), int((u0 + .05 - s.A.u0) / s.px)
            b = np.s_[max(0, i0):max(0, i1), max(0, j0):max(0, j1)]
            if not O[b].size:
                continue
            d = v0 - s.v[b]
            x = s.u[b] - u0 - .006 * np.sin(d * 9 + u0 * 7) - .003 * np.sin(d * 31 + u0)
            w = half * (1 + .5 * np.exp(-((d - long_) / .012) ** 2)) * smooth(long_ + .006, long_ - .004, d)
            O[b] = np.maximum(O[b], smooth(1.25, .55, np.abs(x) / np.maximum(w, 1e-5)) * (w > 1e-4))
    return O


def under(s, S, O, dark=.93):
    s.c = mix(s.c, SOOT, S * dark)
    s.r = s.r + (.86 - s.r) * S
    s.m = s.m * (1 - .88 * S)
    s.c = mix(s.c, s.c * .30 + V(.012, .007, .003), O * .85)
    s.r = s.r + (.13 - s.r) * O * .92
    s.H += .0007 * O


def wall(t, which=(0, 1, 2, 3)):
    for k in which:
        s = Skin(SEG_LONG, WALL_HIGH + .10, 5120, 100 + 20 * k)
        clean, age, base = ((.86, .1, V(.60, .41, .185)), (.52, .5, V(.50, .335, .155)), (.27, 1.0, V(.36, .25, .135)), (.36, .7, V(.40, .265, .125)))[k]
        tone, edge, ring = lapped(s, (1.1, 2.6), (.9, 2.0), 60 + k, SEG_LONG, WALL_HIGH + .1, step=.0009, nails=.19)
        d = s.u[:1] - s.A.u0
        end = smooth(2.4, .10, np.minimum(d, SEG_LONG - d)).astype(np.float32)
        mean = lambda own, all_: (own + (all_ - own) * end).astype(np.float32)
        clean, age = mean(clean, .50), mean(age, .55)
        base = (base + (V(.47, .315, .145) - base) * end[..., None]).astype(np.float32)
        tone *= .35 * (1 - end)[..., None]
        x = metal(s, base, clean, age, tone, edge, ring, calm=.32 * (1 - .85 * end), still=1 - end)
        rng = np.random.default_rng(5 + k)
        for _ in range((0, 1, 3, 1)[k]):
            u0, v0, a, b = rng.uniform(.8, SEG_LONG - 1), rng.uniform(.4, 2.3), rng.uniform(.10, .24), rng.uniform(.08, .20)
            d = np.minimum(a - np.abs(s.u - u0 + .05 * (s.v - v0)), b - np.abs(s.v - v0 - .04 * (s.u - u0)))
            on = smooth(-.001, .001, d)
            s.H += .0022 * on
            f = (np.abs(np.abs(s.u - u0) - a + .02) < .006) & (np.abs(np.abs(s.v - v0) - b + .02) < .006)
            s.c = mix(s.c, mix(V(.55, .36, .17), V(.48, .20, .10), np.full_like(d, float(rng.random() < .5))) * (1 + .08 * s.b)[..., None], on * .10)
            s.H += .003 * f
        hand = np.exp(-((s.v - .10 - 1.12) / .24) ** 2) * np.clip(.45 + .4 * s.a, 0, 1) * mean(.35 if k == 2 else .6, .5)
        s.c = mix(s.c, base * 1.2, hand * .5)
        s.r = s.r - .10 * hand
        spots = [dict(q, v=q["v"] + .10) for q in place.SPOTS[k]]
        S = 1 - (1 - .8 * soot(s, spots)) * (1 - risen(s, place.SHELVES[k][0], (.34, .75, 1.0, .9)[k]) * (1 - end))
        haze = smooth(1.5, 3.1, s.v) * mean((.18, .62, .85, .55)[k], .55) * np.clip(.85 + .22 * s.a, 0, 1.2)
        S = 1 - (1 - S) * (1 - np.clip(haze, 0, .95))
        O = oil(s, spots)
        foot = smooth(.10 + .34 * (.3 + .7 * age), .06, s.v + .05 * s.a + .03 * s.b)
        under(s, np.clip(S, 0, 1), np.maximum(O, foot * .9))
        s.done(f"wall{k}", t, beat=(.30, .34, .36, .34)[k], beat_size=1.3, rub=.45)


wall0, wall1, wall2, wall3 = (lambda t, k=k: wall(t, (k,)) for k in range(4))


def upper(t):
    W, H = place.UPPER
    s = Skin(W, H, 3072, 210, wrap=True)
    tone, edge, ring = lapped(s, (.55, .85), (1.3, 2.4), 71, W, H, step=.0009, nails=.22)
    tone *= .35
    metal(s, V(.36, .24, .12), .38, .6, tone, edge, ring, calm=.35)
    S = soot(s, place.LEDGE_SPOTS, 2.1, .07, 1.0, W)
    S = 1 - (1 - S) * (1 - np.clip(smooth(1.6, 4.1, s.v) * .9 + .10 * s.a * smooth(1, 2, s.v), 0, .96))
    under(s, S, 0 * S)
    s.done("upper", t, beat=.20, beat_size=2.1)


def niche(t):
    """2.2 m of back wall, then 1.2 m for the sides and the vault of the niche"""
    s = Skin(3.4, 3.72, 2048, 240)
    back = smooth(2.225, 2.215, s.u)
    tone, edge, ring = lapped(s, (.66, 1.2), (.7, 1.3), 33, 3.4, 3.72, step=.0007, nails=9)
    tone *= .3
    metal(s, V(.62, .42, .18), .64, .45, tone, edge, ring, calm=.3)
    pet = np.abs(((np.arctan2(s.u - 1.1, s.v - 1.55) / (TAU / 28)) + .5) % 1 - .5)
    d = np.hypot(s.u - 1.1, s.v - 1.55)
    ray = back * smooth(.30, .62, d) * smooth(1.35, .85, d)
    s.H += .0030 * ray * np.sqrt(np.maximum(0, 1 - (pet / .43) ** 2))
    s.c = mix(s.c, V(.66, .44, .19), ray * smooth(.32, .05, pet) * .6)
    up_ = smooth(1.35, 3.1, s.v + .10 * s.a + .05 * s.b)
    S = np.clip(.92 * up_, 0, .95)
    q = [dict(u=1.1 + e, v=1.25 + .12 * i, age=.9, size=1.6) for i, e in enumerate((-.50, .47))]
    S = 1 - (1 - S) * (1 - .85 * soot(s, q, 1.3) * back)
    under(s, S, 0 * S)
    s.done("niche", t, beat=.18, beat_size=1.4)


def pier(t):
    """black bronze; lotus petals in low relief from the knee to the shoulder, bare where hands pass"""
    s = Skin(2.4, 3.60, 2048, 260, wrap=False)
    a, b, c = Field(s.h, s.w, s.px, 2.4, .5, 1.4, 1, True)(0, s.h), Field(s.h, s.w, s.px, .8, .1, 1.4, 2, True)(0, s.h), Field(s.h, s.w, s.px, .2, .03, 1.2, 3, True)(0, s.h)
    w, h, foot_ = .30, .47, .49
    y = (s.v - foot_) / h
    y = y - np.floor(y)

    def petal(shift, tall):
        x = np.abs((s.u / w + shift) % 1 - .5) * 2
        q = np.clip(y / tall, 0, 1)
        half = np.where(q < .45, .90 + .10 * np.sin(np.pi * q / .9), np.sqrt(np.maximum(0, 1 - (np.maximum(q - .45, 0) / .55) ** 1.7)))
        return half - x, x
    front, x0 = petal(0, .96)
    behind_, _ = petal(.5, 1.0)
    lay = lambda d: smooth(0, .16, d)
    line = lambda d: np.exp(-((d - .07) / .045) ** 2)
    on_front = smooth(-.01, .01, front)
    H = .0016 * lay(behind_) * (1 - on_front) + on_front * (.0016 + .0016 * lay(front) + .0005 * line(front) + .0004 * np.exp(-(x0 / .035) ** 2) * smooth(.9, .5, y))
    zone = smooth(.47, .49, s.v) * smooth(2.39, 2.37, s.v)
    for y in (.44, .47, 2.38, 2.41, 3.05):
        H = H * 1 + .005 * np.exp(-((s.v - y) / .007) ** 2)
    s.H = H * zone + .005 * sum(np.exp(-((s.v - y) / .008) ** 2) for y in (.44, .475, 2.38, 2.415, 3.05)) + .0005 * b
    hand = np.exp(-((s.v - 1.15) / .42) ** 2) * np.clip(.62 + .35 * a, 0, 1)
    crest = .30 + .70 * np.maximum(line(front) * on_front, .6 * line(behind_) * (1 - on_front)) * zone
    on = np.clip(crest * (.16 + .80 * hand) + .05 * b, 0, 1)
    s.c = mix(mix(BLACK * 1.5, BROWN * .8, np.clip(.38 + .25 * a + .12 * b, 0, 1)), V(.62, .42, .20), on)
    s.c = mix(s.c, SOOT, .72 * smooth(1.9, 3.4, s.v + .12 * a))
    s.r = .46 - .20 * on + .03 * b + .28 * smooth(1.9, 3.4, s.v)
    s.m = .62 + .38 * on - .35 * smooth(2.0, 3.4, s.v)
    s.done("pier", t, beat=.10, beat_size=1.2)


def shell(t):
    s = Skin(1.4, 1.4, 1536, 280)
    a, b, c = s.cloud(1.4, .3, 1), s.cloud(.4, .06, 2), s.cloud(.1, .016, 3)
    d, g = np.hypot(s.u - .7, s.v - .7), np.arctan2(s.v - .7, s.u - .7)
    old = smooth(.1, 1.9, a + .6 * b) * .7
    s.c = mix(V(.95, .70, .30), V(.50, .29, .11), np.clip(old + .10 * c, 0, 1))
    spots = smooth(1.7, 2.4, b + .4 * c)
    s.c = mix(s.c, V(.12, .065, .03), spots * .8)
    s.c = mix(s.c, V(.10, .06, .03), smooth(.60, .70, d) * .75)
    S = smooth(.22, .62, s.v - .7 + .10 * a) * smooth(.45, .10, np.abs(s.u - .7)) * .55
    s.c = mix(s.c, SOOT * 1.6, S)
    s.r = .40 + .08 * old + .02 * c + .12 * spots + .30 * S
    s.m = 1 - .6 * S - .2 * spots
    s.H = .00022 * np.sin(d * TAU * 95 + .8 * b) + .0004 * b
    s.done("shell", t, beat=.34, beat_size=.9, rub=.5)


def vault(t):
    from ring import vault as shape
    long_ = shape()
    W, H = TAU * 16.0 / 13, math.ceil(long_ * 10 + 1) / 10
    s = Skin(W, H, 2560, 300)
    a, b, c = Field(s.h, s.w, s.px, 7, 1.2, 1.4, 1, True)(0, s.h), Field(s.h, s.w, s.px, 2, .3, 1.4, 2, True)(0, s.h), Field(s.h, s.w, s.px, .5, .06, 1.2, 3, True)(0, s.h)
    rng = np.random.default_rng(2)
    tone = np.zeros_like(a)
    seam_ = np.full_like(a, 9)
    from ring import HEIGHT, RINGS
    y = 0
    edges_ = np.linspace(0, H, 25)
    for lo, hi in zip(edges_[:-1], edges_[1:]):
        n = int(rng.integers(6, 10))
        cut = np.sort((np.arange(n) + rng.uniform(-.28, .28, n)) * W / n % W)
        i = np.s_[int(lo / s.px):int(math.ceil(hi / s.px))]
        x = s.u[i]
        j = np.searchsorted(cut, x[0])
        tone[i] = rng.standard_normal(n + 1)[j % n][None]
        d = np.abs(x[0][:, None] - cut[None])
        seam_[i] = np.minimum(d, W - d).min(1)[None]
    v = s.v / H
    smoke = np.clip(.95 - .62 * np.exp(-((v - .56) / .17) ** 2) + .12 * a + .05 * b, .1, 1)
    clean = np.clip(.60 - .20 * a + .12 * b + .10 * tone, 0, 1)
    s.c = mix(BROWN * .9, V(.44, .27, .125), clean)
    s.c = mix(s.c, SOOT * 1.25, smooth(.15, .95, smoke) * .92)
    s.c = s.c * (1 - .5 * np.exp(-(seam_ / .008) ** 2))[..., None]
    s.r = .40 + .42 * smoke + .02 * c
    s.m = np.clip(1.05 - .85 * smoke, .1, 1)
    s.H = tone * .0008 - .0022 * np.exp(-(seam_ / .006) ** 2) + .0010 * b
    s.done("vault", t, beat=.30, beat_size=W / 3, rub=.3)


def floor(t):
    W, H = TAU * 16.0 / 7, 13.6
    s = Skin(W, H, 4096, 340, v0=.5)
    s.size = (W, s.h * s.px)
    F = lambda l, m, k, beta=1.4: Field(s.h, s.w, s.px, l, m, beta, k, True)(0, s.h)
    a, b, c = F(8, 1.4, 1), F(2.2, .35, 2), F(.5, .06, 3)
    r = s.v + 10
    rings = np.array([12.0, 13.35, 14.6, 15.9, 17.2, 18.45, 19.6, 20.75, 22.7])
    j = np.searchsorted(rings, r[:, 0])
    rng = np.random.default_rng(14)
    tone, e = np.zeros_like(a), np.min(np.abs(r[:, :1] - rings[None]), 1)[:, None] * np.ones_like(a)
    for q in range(len(rings) + 1):
        i = np.flatnonzero(j == q)
        if not len(i):
            continue
        n = (9, 10, 11, 12, 12, 13, 14, 15, 16, 16)[q]
        cut = np.sort((np.arange(n) + rng.uniform(-.17, .17, n) + .5) * W / n % W)
        x = s.u[0]
        tone[i] = rng.standard_normal(n)[np.searchsorted(cut, x) % n][None]
        d = np.abs(x[:, None] - cut[None])
        e[i] = np.minimum(e[i], np.minimum(d, W - d).min(1)[None] * (r[i, :1] / 16))
    joint = smooth(.0048, .0022, e)
    path = np.exp(-((r - 16.3) / 1.45) ** 2) * np.clip(.80 + .20 * a + .12 * b, 0, 1.1)
    rim = smooth(19.6, 21.0, r + .34 * a + .16 * b)
    s.c = mix(V(.020, .0155, .0115), V(.120, .078, .043), np.clip(.24 + .52 * path + .10 * b + .08 * tone, 0, 1))
    s.c = mix(s.c, V(.0085, .0060, .0035), rim * .80)
    s.c = s.c * (1 - .75 * joint)[..., None]
    drops = smooth(2.15, 2.5, c + .35 * rim + .10 * b)
    s.r = .235 - .055 * path + .030 * b + .018 * c + .014 * tone
    s.r = s.r + (.085 - s.r) * np.clip(rim * .82 + drops * .8, 0, .92)
    s.r = s.r + .4 * joint
    s.m = np.clip(.72 + .28 * path - .60 * rim, 0, 1)
    s.H = -.0026 * joint + .0004 * b * (1 - rim) + tone * .0003
    sl = s.A.slope("beat", W / 5, .045, 0, (.1, .3)) * (1 - .8 * rim)[..., None]
    s.wrap = True
    s.done("floor", t, extra=sl, beat=0, rub=.45)


def side(t):
    s = Skin(12.8, 7.84, 3072, 380)
    tone, edge, ring = lapped(s, (.95, 1.9), (1.0, 2.1), 44, 12.8, 7.84, step=.0009, nails=.22)
    tone *= .35
    metal(s, V(.38, .25, .12), .44, .6, tone, edge, ring, calm=.35)
    door = np.exp(-(((np.abs(s.u - 7.05) - 1.62) / .22) ** 2)) * np.exp(-((s.v - 1.25) / .45) ** 2)
    s.c = mix(s.c, V(.60, .41, .19), door * .5)
    s.r -= .12 * door
    q = [dict(u=x, v=.12, age=.8, size=1.5) for x in (2.4, 4.2, 9.5, 10.7, 11.4)]
    S = 1 - (1 - soot(s, q, 1.2)) * (1 - np.clip(smooth(2.0, 6.4, s.v + .3 * s.a) * .93, 0, .95))
    foot = smooth(.34, .10, s.v + .06 * s.a + .03 * s.b)
    under(s, S, foot * .8)
    s.done("side", t, beat=.20, beat_size=2.4)


def lime(t):
    """limewash behind the pierced walls, warm and smoked over the lamps"""
    s = Skin(TAU * 11.4592 / 16, 7.8, 1536, 420)
    a, b, c = (Field(s.h, s.w, s.px, l, m, 1.4, k, True)(0, s.h) for l, m, k in ((4.5, .8, 1), (1.2, .2, 2), (.3, .04, 3)))
    s.c = mix(V(.62, .42, .245), V(.40, .24, .13), np.clip(.4 + .22 * a + .12 * b, 0, 1))
    S = sum(smooth(y + .10, y + .35, s.v) * np.exp(-np.maximum(s.v - y - .3, 0) / .9) for y in (0, 3.32, 6.05)) * np.clip(.45 + .22 * a + .14 * b, .05, 1)
    s.c = mix(s.c, V(.035, .024, .017), np.clip(S * .85, 0, .9))
    s.r, s.m = .86 + .02 * c, np.zeros_like(a)
    s.H = .0010 * b + .0005 * c
    s.done("lime", t, beat=.05, rub=.3)


def small(t):
    def tile(name, W, n, seed, f, **k):
        s = Skin(W, W, n, seed, True)
        f(s, s.cloud(W, W / 5, 1), s.cloud(W / 3, W / 18, 2), s.cloud(W / 12, W / 80, 3))
        s.done(name, t, beat_size=W, **k)

    def bright(s, a, b, c):
        w = smooth(-.3, 1.7, a + .5 * b)
        s.c, s.r, s.m = mix(BRASS, V(.36, .215, .085), w * .85), .17 + .16 * w + .015 * c, np.ones_like(a)
        s.H = .0002 * b

    def old(s, a, b, c):
        w = smooth(.2, 1.9, a + .5 * b)
        s.c = mix(mix(BLACK * 1.3, BROWN * .9, np.clip(.45 + .3 * a, 0, 1)), V(.44, .285, .125), w * .8)
        s.c = mix(s.c, V(.080, .105, .080), smooth(1.2, 2.4, b - .4 * a) * .45)
        s.r, s.m = .52 - .20 * w + .03 * b, np.clip(.45 + .55 * w, 0, 1)
        s.H = .0006 * b + .0003 * c

    def dark(s, a, b, c):
        w = smooth(.3, 2.0, a + .5 * b)
        s.c = mix(V(.026, .021, .017), V(.17, .112, .062), w * .7)
        s.r, s.m, s.H = .36 - .08 * w + .03 * b, .75 + .25 * w, .0004 * b

    def iron(s, a, b, c):
        w = smooth(.2, 1.8, b)
        s.c = mix(V(.030, .027, .025), V(.120, .070, .042), w * .6)
        s.r, s.m, s.H = .52 + .08 * w + .02 * c, .8 - .4 * w, .0007 * b + .0004 * c

    def oil_(s, a, b, c):
        s.c = mix(V(.0075, .0042, .0018), V(.020, .0105, .0035), np.clip(.4 + .3 * a, 0, 1))
        s.r, s.m, s.H = .060 + .010 * smooth(.5, 2, b), np.zeros_like(a), .00012 * a

    def stand(s, a, b, c):
        p = np.abs((s.v / .10 + .5) % 1 - .5) * .10
        line = np.sqrt(np.maximum(0, 1 - (p / .0044) ** 2))
        w = np.clip(line * .60 + .16 + .14 * a, 0, 1)
        s.c, s.r, s.m = mix(mix(BLACK * 1.6, BROWN, .62), V(.52, .36, .18), w), .42 - .14 * w + .02 * b, .7 + .3 * w
        s.H = .0028 * line + .0004 * b

    def standb(s, a, b, c):
        x, y = (s.u / .10) % 1 - .5, (s.v / .15) % 1
        half = .43 * np.sin(np.pi * y ** .65) * (1 - .25 * y)
        d = np.sqrt(np.maximum(0, 1 - (x / np.maximum(half, 1e-3)) ** 2))
        w = np.clip(smooth(.6, 1, d) * .5 + .12 + .14 * a, 0, 1)
        s.c, s.r, s.m = mix(mix(BLACK * 1.6, BROWN, .55), V(.50, .34, .165), w), .43 - .14 * w + .02 * b, .7 + .3 * w
        s.H = .0045 * d ** .7 + .0004 * b
    tile("bright", 1.0, 1024, 500, bright, beat=.05)
    tile("old", 1.2, 1024, 510, old, beat=.18)
    tile("dark", 1.6, 1024, 520, dark, beat=.12)
    tile("iron", 1.0, 1024, 530, iron, beat=.30)
    tile("oil", 2.4, 512, 540, oil_, beat=0, rub=0)
    tile("stand", 1.2, 1024, 550, stand, beat=.06)
    tile("standb", 1.2, 1024, 560, standb, beat=.06)


ALL = ["wall0", "wall1", "wall2", "wall3", "upper", "niche", "pier", "shell", "vault", "floor", "side", "lime", "small"]
if __name__ == "__main__":
    for what in sys.argv[1:] or ALL:
        z = time.time()
        t = table(ME)
        globals()[what](t)
        print("   ", what, round(time.time() - z, 1), "s", flush=True)
