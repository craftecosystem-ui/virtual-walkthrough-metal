"""Paints the Round's skins. One picture at a time: skins.py lifts | forge | lotus | scrape | plates | gongs | small"""
import math
import sys
import time

import numpy as np

import form as R
from scipy.interpolate import PchipInterpolator
from paint import Area, Field, V, flat, mix, noise, save, slope, smooth, table

ME, TAU = "round", 2 * math.pi
BELL, PALE, TARN = V(.80, .665, .455), V(.90, .79, .60), V(.33, .245, .150)
COAL, PLUM, BRINE = V(.040, .042, .049), V(.098, .062, .053), V(.165, .180, .168)
N12 = 12
REF = {"lotus": 15.2, "scrape": 11.5, "plates": 15.5}
WIDE = {k: TAU / N12 * v for k, v in REF.items()}


class Cells:
    """A field of blows or cracks: jittered points on a grid that closes in u, and in v where `both`."""

    def __init__(self, wide, high, nx, ny, seed, jitter=.36, both=True, brick=.5):
        q = np.random.default_rng(seed)
        self.nx, self.ny, self.cw, self.ch, self.both = nx, ny, wide / nx, high / ny, both
        self.j = (q.random((ny, nx, 2)).astype(np.float32) - .5) * 2 * jitter
        self.j[1::2, :, 0] += brick
        self.k = q.random((ny, nx, 4)).astype(np.float32)

    def near(self, u, v, cost):
        """Smallest and second smallest cost over the neighbours, and the index of the nearest."""
        gx, gy = u / self.cw, v / self.ch
        ix, iy = np.floor(gx).astype(np.int32), np.floor(gy).astype(np.int32)
        a = np.full(u.shape, 1e9, np.float32)
        b = a.copy()
        who = np.zeros((*u.shape, 2), np.int16)
        pa, pb = np.zeros((*u.shape, 2), np.float32), np.zeros((*u.shape, 2), np.float32)
        for dy in (-1, 0, 1):
            for dx in (-2, -1, 0, 1):
                cy = (iy + dy) % self.ny
                cx = (ix + dx) % self.nx
                j = self.j[cy, cx]
                X, Y = (gx - ix - dx - .5 - j[..., 0]) * self.cw, (gy - iy - dy - .5 - j[..., 1]) * self.ch
                c = cost(X, Y, self.k[cy, cx]).astype(np.float32)
                first = c < a
                second = ~first & (c < b)
                b = np.where(first, a, np.where(second, c, b))
                pb = np.where(first[..., None], pa, np.where(second[..., None], np.stack([X, Y], -1), pb))
                pa = np.where(first[..., None], np.stack([X, Y], -1), pa)
                who = np.where(first[..., None], np.stack([cy, cx], -1).astype(np.int16), who)
                a = np.where(first, c, a)
        return a, b, pa, pb, self.k[who[..., 0], who[..., 1]]


def blows(C, u, v, deep=.0011):
    """Planishing: every blow leaves a shallow dish, the later ones cut the earlier. Height, distance to the ridge, the blow's own numbers."""
    a2, b2 = (C.cw * .5) ** 2, (C.ch * .5) ** 2
    f = lambda X, Y, k: (X * X / a2 + Y * Y / b2) * .5 + k[..., 0] * .55
    a, b, _, _, k = C.near(u, v, f)
    return (np.minimum(a, 1.6) - .9) * deep, np.clip(b - a, 0, 1), k


def cracks(C, u, v):
    f = lambda X, Y, k: X * X + Y * Y
    a, b, pa, pb, k = C.near(u, v, f)
    return (b - a) / (2 * np.maximum(np.linalg.norm(pa - pb, axis=-1), 1e-4)), k


def bands(name, w, h, wide, high, paint, t, wrapv=False, step=384, pad=3):
    px, py = wide / w, high / h
    c, r, m, s = np.empty((h, w, 3), np.float32), np.empty((h, w), np.float32), np.empty((h, w), np.float32), np.empty((h, w, 2), np.float32)
    for i in range(0, h, step):
        j = min(h, i + step)
        a, b = i - pad, j + pad
        u, v = np.meshgrid((np.arange(w, dtype=np.float32) + .5) * px, ((np.arange(a, b, dtype=np.float32) + .5) * py) % high if wrapv else (np.arange(a, b, dtype=np.float32) + .5) * py)
        C, Q, M, H = paint(u, v, np.arange(a, b) % h if wrapv else np.clip(np.arange(a, b), 0, h - 1))
        S = slope(H, px)
        S[..., 1] *= px / py
        S[:, 0, 0], S[:, -1, 0] = (H[:, 1] - H[:, -1]) / (2 * px), (H[:, 0] - H[:, -2]) / (2 * px)
        for o, q in zip((c, r, m, s), (C, Q, M, S)):
            o[i:j] = np.broadcast_to(q, (b - a, *o.shape[1:]))[pad:pad + j - i]
    save(ME, name, np.clip(c, 0, 1), np.clip(r, .10, .95), np.clip(m, 0, 1) if m.max() > 0 else 0, s, (wide, high), t)


def field(h, w, px, long, short, beta, seed, wrap=True):
    f = Field(h, w, px, long, short, beta, seed, wrap=wrap)
    a = np.concatenate([f(i, min(h, i + 512)) for i in range(0, h, 512)])
    return lambda rows: a[rows]


def coal(big, cloud, mist, k, ridge, rub):
    """Black fire scale: blue-black, plum where it was hottest, a bloom of brine from the quench, pale only where a ridge was rubbed."""
    c = mix(COAL, PLUM, np.clip(.25 + .28 * big + .10 * mist + .12 * (k[..., 1] - .5), 0, 1))
    c = mix(c, BRINE, np.clip(smooth(.1, 2.6, .75 * cloud + .5 * big + .42 * mist) * .46, 0, 1))
    c = c * (.95 + .12 * k[..., 2] + .06 * mist)[..., None]
    w = np.clip(smooth(.30, .0, ridge + .10 * mist) * rub * smooth(-.6, 1.9, mist + .8 * cloud + 1.6 * (k[..., 3] - .5)) * .55, 0, 1)
    return mix(c, BELL * .50, w), w


_AGE = np.array([0, .22, .46, .72, 1], np.float32)
_TONE = np.array([BELL * .92, (.56, .42, .25), (.30, .20, .115), (.135, .086, .059), (.052, .044, .044)], np.float32)


def patina(p):
    """Colour, roughness and share of bare metal at the age p."""
    p = np.clip(p, 0, 1)
    c = np.stack([np.interp(p, _AGE, _TONE[:, i]) for i in range(3)], -1).astype(np.float32)
    return c, .27 + .20 * p, 1 - .32 * smooth(.45, 1, p)


def forge(t, n=2048, W=TAU * 21.4 / 29):
    """The vault: black metal, planished. The blows are felt in the sheen; the tone only breathes."""
    C = Cells(W, W, 34, 40, 3, .46)
    f = [field(n, n, W / n, *q) for q in ((W, 1.1, 1.4, 1), (1.3, .25, 1.5, 2), (.30, .05, 1.2, 3))]

    def paint(u, v, rows):
        big, cloud, mist = (q(rows) for q in f)
        h, _, k = blows(C, u + .010 * cloud, v + .004 * mist, .0008)
        c = mix(COAL * 1.15, PLUM, np.clip(.42 + .16 * big + .10 * cloud, 0, 1)) * (1 + .05 * (k[..., 0] - .5) + .03 * mist)[..., None]
        return c, .40 + .04 * cloud + .03 * (k[..., 3] - .5), .74, h + .00008 * mist

    bands("forge", n, n, W, W, paint, t, wrapv=True)


def lifts(t, w=4096, h=2048):
    """The wall: the outer mould, rammed up in lifts, stroked smooth by hand, ringed by the turning board, fired."""
    X, Y = TAU * 21.4 / 14, 4.70
    S_, H_ = Cells(X, Y, 15, 15, 91, .20), Cells(X, Y, 104, 52, 92, .22)
    f = [field(h, w, X / w, *q) for q in ((X, 1.4, 1.4, 93), (1.5, .30, 1.5, 94), (.32, .05, 1.2, 95), (.045, .010, .6, 96))]
    q_ = np.random.default_rng(97)
    joints = np.cumsum(q_.uniform(.36, .50, 14)) - .12
    tone = q_.uniform(-1, 1, 16)
    ghosts = np.cumsum(q_.uniform(.16, .60, 16))

    def paint(u, v, rows):
        big, cloud, mist, grit = (q(rows) for q in f)
        y = v + .022 * cloud + .008 * mist
        lift, roll = np.full_like(v, tone[0]), np.zeros_like(v)
        for i, j in enumerate(joints):
            lift = lift + (tone[i + 1] - tone[i]) * smooth(-.09, .09, y - j)
            roll = roll + np.exp(-((y - j) / .038) ** 2) * smooth(-1.2, 1.0, cloud * (-1) ** i + .5 * mist)
        a, _, p, _, k = S_.near(u, v, lambda X_, Y_, k: (X_ / S_.cw) ** 2 + (Y_ / S_.ch) ** 2)
        lean = (k[..., 0] - .5) * .9
        px_, py_ = p[..., 0] + lean * p[..., 1], p[..., 1] - lean * p[..., 0] + 1.1 * (k[..., 1] - .5) * p[..., 0] ** 2
        hand = np.exp(-(px_ / .115) ** 2 - (py_ / .036) ** 2) * smooth(.25, .75, k[..., 2])
        comb = hand * np.cos(TAU * py_ / .021)
        _, _, p, _, k = H_.near(u, v, lambda X_, Y_, k: X_ ** 2 + Y_ ** 2)
        w_ = k[..., 0] * math.pi
        l_, b_ = p[..., 0] * np.cos(w_) + p[..., 1] * np.sin(w_), p[..., 1] * np.cos(w_) - p[..., 0] * np.sin(w_)
        long_ = .012 + .016 * k[..., 1]
        straw = smooth(.0034, .0012, np.abs(b_)) * smooth(long_, long_ * .7, np.abs(l_)) * smooth(.45, .60, k[..., 2])
        ghost = np.zeros_like(v)
        for g in ghosts:
            ghost = np.maximum(ghost, np.exp(-((v - g - .0015 * mist) / .007) ** 2))
        ghost = ghost * smooth(-1.0, 1.4, cloud + .5 * big)
        sweep = turned(v, 98, .030) * .6 + turned(v, 99, .011) * .3
        light = np.interp(v, [0, .35, .8, 1.3, 1.75, 2.3, 3.2, 4.0, Y], [.62, .72, .88, 1.0, 1.0, .92, .76, .62, .54])
        c = mix(V(.098, .073, .060), V(.232, .152, .103), np.clip(light + .10 * big + .06 * cloud - .12, 0, 1))
        c = c * (1 + .150 * lift + .045 * cloud + .050 * mist + .065 * np.clip(grit, -2, 2) + .008 * sweep - .075 * roll - .050 * ghost - .13 * straw + .05 * comb)[..., None]
        H = .0006 * lift - .0011 * roll + .00060 * comb - .00050 * straw - .00022 * ghost + .00005 * sweep + .00030 * mist + .00006 * grit + .0014 * cloud
        return c, .84 - .06 * hand + .02 * mist, 0, H

    bands("lifts", w, h, X, Y, paint, t)


def petals(u, v, X):
    """Three tiers of lotus petals, tips down. For each point: which petal, q across it (-1 to 1), t along it, half width, shade from the tier before."""
    out = dict(tier=np.full(u.shape, -1, np.int8), q=np.zeros_like(u), t=np.zeros_like(u), w=np.ones_like(u), n=np.zeros(u.shape, np.int16), shade=np.zeros_like(u))
    pitch = X / 4
    for i, (move, v0, v1, W) in enumerate(((.5, -1.7, 2.25, .99), (0, -1.0, 3.62, .985), (.5, .1, 4.86, .97))):
        g = u / pitch - move
        m = np.round(g)
        x = (g - m) * pitch
        n = (m.astype(int) % 4 + 4 * i).astype(np.int16)
        tip = v1 + np.array([.05, -.04, .02, -.06, .03, -.03, .06, -.02, -.05, .04, .0, .05])[n]
        tt = (v - v0) / (tip - v0)
        z = np.clip((tt - .46) / .54, 0, 1)
        w = np.maximum(W * pitch / 2 * (.90 + .10 * np.sin(np.pi * np.clip(tt / .92, 0, 1))) * ((1 - z ** 2.5) ** .62 + .10 * np.sin(np.pi * z) ** 2 * z), 1e-3)
        q = x / w
        inside = (np.abs(q) < 1) & (tt < 1) & (out["tier"] < 0)
        for key, val in (("tier", i), ("q", q), ("t", tt), ("w", w), ("n", n)):
            out[key] = np.where(inside, val, out[key]).astype(out[key].dtype)
        d = np.where(tt < 1, (np.abs(q) - 1) * w, np.hypot(x, (tt - 1) * (tip - v0)))
        free = out["tier"] < 0
        out["shade"] = np.where(free, np.maximum(out["shade"], np.exp(-np.maximum(d, 0) / .16)), out["shade"])
        out["shade"] = np.where(inside | ~free, out["shade"], out["shade"])
    return out


def lotus(t, w=4096):
    X, Y = WIDE["lotus"], R.S_BOW - R.S_TOP
    h = int(round(w * Y / X / 4)) * 4
    C = Cells(X, Y, 44, 40, 5)
    f = [field(h, w, X / w, *q) for q in ((X, 1.2, 1.4, 11), (1.4, .28, 1.5, 12), (.30, .05, 1.2, 13))]
    own = np.random.default_rng(8).random((13, 3)).astype(np.float32)

    def paint(u, v, rows):
        big, cloud, mist = (q(rows) for q in f)
        hb, ridge, k = blows(C, u + .005 * cloud, v, .0009)
        c, wr = coal(big, cloud, mist, k, ridge, .22)
        p = petals(u + .003 * mist, v, X)
        on, q, tt, W, o = p["tier"] >= 0, p["q"], p["t"], p["w"], own[p["n"]]
        lit = smooth(-.55, 1.0, q * np.where(o[..., 0] > .5, 1, .92))
        tone = .15 + .44 * lit ** 1.6 + .34 * smooth(.70, 1.0, tt) + .15 * np.exp(-(q / .05) ** 2) * smooth(1, .5, tt)
        tone = tone * (1 - .88 * p["shade"]) * (.88 + .12 * cloud) * (.80 + .20 * p["tier"])
        tone = tone * smooth(1.0, .982, np.abs(q))
        s0, count = .021, 64
        gap = W / count
        lev = np.log2(np.maximum(s0 / gap, 1e-6))
        L = np.maximum(np.ceil(lev), -1)
        fade = np.clip(L - lev, 0, 1)
        step = gap * 2.0 ** L
        ph = q * count / 2.0 ** L + .10 * cloud
        near = np.round(ph)
        d = np.abs(ph - near) * step
        odd = near.astype(int) % 2 == 1
        f2 = smooth(0, .8, fade)
        half = np.clip(tone, 0, .80) * step * .5 * np.where(odd, f2, 2 - f2)
        cut = np.clip((half - d) / .0016 + .5, 0, 1) * smooth(.0011, .0022, half) * on
        cut = cut * smooth(-2.6, -1.1, mist + .6 * cloud)
        back = ~on
        gu, gv = (u / .1658) % 1 - .5, (v / .14) % 1 - .5
        gu = (u / (X / 48) + .5 * (np.floor(v / .1437) % 2)) % 1 - .5
        gv = (v / .1437) % 1 - .5
        rr = np.hypot(gu * X / 48, gv * .1437)
        punch = np.clip((.0052 - np.abs(rr - .026)) / .0016, 0, 1) * back * (1 - p["shade"]) * smooth(-1.6, -.4, cloud)
        cut = np.maximum(cut, punch * .8)
        c = mix(c, mix(BELL, PALE, np.clip(.5 + .3 * big, 0, 1)) * (.90 + .10 * k[..., 2])[..., None], cut)
        body = np.where(on, .034 * (1 - q * q) * np.sqrt(np.clip(1.02 - tt, 0, 1)) + .006 * smooth(0, .030, (1 - np.abs(q)) * W), 0)
        return c, .45 + .04 * cloud * (1 - cut) - .16 * cut, .55 + .45 * np.maximum(cut, wr), body + hb * .8 + .00015 * mist - .0005 * cut

    bands("lotus", w, h, X, Y, paint, t)


def turned(v, seed, fine=.0021):
    """The lathe's own lines: a one-dimensional field across the sweep."""
    q = np.random.default_rng(seed).standard_normal(8192).astype(np.float32)
    x = v / fine
    i = np.floor(x).astype(int)
    a = x - i
    return q[i % 8192] * (1 - a) + q[(i + 1) % 8192] * a


def scrape(t, w=3072):
    """The sound bow and the flare: one sweep from the dark lip to the bright mouth, turned in rings a hand apart, breathed on by the fire from below."""
    X, Y = WIDE["scrape"], R.LONG - R.S_BOW
    h = int(round(w * Y / X / 4)) * 4
    D = Cells(X, Y, 46, 70, 17, .44)
    f = [field(h, w, X / w, *q) for q in ((X, 1.3, 1.4, 21), (1.3, .35, 1.5, 22), (.26, .05, 1.2, 23))]
    q_ = np.random.default_rng(4)
    waves = [(n, q_.uniform(0, TAU), q_.uniform(.5, 1) / n ** .7) for n in (1, 2, 3, 5, 7, 11)]
    way = PchipInterpolator([0, .7, 1.4, 2.2, 3.1, 4.0, Y], [.02, .06, .15, .38, .70, .92, 1.0])
    STEP = .18
    each = q_.uniform(-1, 1, 64)

    def paint(u, v, rows):
        big, cloud, mist = (q(rows) for q in f)
        hb, _, _ = blows(D, u + .006 * cloud, v + .004 * mist, .00040)
        breath = sum(a * np.sin(n * u * TAU / X + ph) for n, ph, a in waves)
        soot = smooth(1.0, 0, (v - 1.0) / (1.75 + .42 * breath)) * smooth(-.4, .6, v)
        s = way(np.clip(v, 0, Y)).astype(np.float32) - .15 * soot * smooth(.9, 1.6, v) + .020 * big + .018 * cloud + .006 * mist
        c, rough, metal = patina(1 - s)
        n = v / STEP
        d = (n - np.round(n)) * STEP
        g = np.exp(-(d / .0065) ** 2)
        band = each[np.floor(n).astype(int) % 64]
        c = c * (1 - .13 * g + .018 * band + .012 * (turned(v, 5) * .6 + turned(v, 6, .0085) * .5))[..., None]
        return c, rough + .05 * g + .012 * cloud, metal, hb - .0011 * g + .00002 * turned(v, 5)

    bands("scrape", w, h, X, Y, paint, t)


R0, R1 = 11.09, 21.18


COURSES = (11.09, 12.45, 13.95, 15.55, 17.20, 18.75, 20.10, 21.60)
PER = (4, 4, 5, 5, 6, 6, 7)


def plates(t, w=3072):
    """The floor: plates cast flat in sand and laid in seven courses. Red-brown skin of casting, sooty toward the pit, dark along the joints, rubbed bright where people walk.
    From the brass ring to the shaft lie the feathers of the vault once more, as brass wire beaten into cut lines and filed flush: forty-eight, tips to the shaft, no outline."""
    X, Y = WIDE["plates"], R1 - R0
    h = int(round(w * Y / X / 4)) * 4
    f = [field(h, w, X / w, *q) for q in ((X, 1.3, 1.4, 41), (1.5, .30, 1.5, 42), (.30, .05, 1.2, 43))]
    q_ = np.random.default_rng(6)
    sand = np.random.default_rng(45).standard_normal((h, w)).astype(np.float32)
    own = q_.uniform(-1, 1, (7, 8, 3)).astype(np.float32)
    dice = np.random.default_rng(9).random(4096).astype(np.float32)

    def paint(u, v, rows):
        big, cloud, mist = (q(rows) for q in f)
        grain = sand[rows]
        r = R0 + v
        i = np.clip(np.searchsorted(COURSES, r) - 1, 0, 6)
        n = np.array(PER)[i]
        a = u / X * n + .5 * (i % 2)
        j = np.floor(a).astype(int)
        side = (.5 - np.abs(a - j - .5)) * X / n * r / REF["plates"]
        ends = np.minimum(r - np.array(COURSES)[i], np.array(COURSES)[i + 1] - r)
        near = np.minimum(side, ends)
        k = own[i, j % n]
        lean = .30 * k[..., 1]
        across = v * np.cos(lean) + u * np.sin(lean) + 3 * k[..., 2] + 9
        drag = turned(across, 46, .0034) * .6 + turned(across, 47, .012) * .6
        drag = drag * smooth(-1.0, 1.0, mist + .8 * cloud)
        pit = smooth(2.5, 3.1, grain)
        joint = smooth(.0052, .0022, near)
        dirt = np.exp(-np.maximum(near, 0) / .035)
        bolt = np.hypot(side - .085, ends - .085)
        pin, ring = smooth(.0165, .0140, bolt), np.exp(-((bolt - .0175) / .0022) ** 2)
        heat = np.interp(r + .28 * big + .10 * cloud, [11.1, 11.7, 12.6, 14.0, 16.0, 18.5, 21.2], [0, .12, .30, .52, .72, .88, 1.0])
        stops = [0, .12, .30, .52, .72, .88, 1]
        cols = np.array([(.120, .098, .086), (.145, .112, .095), (.185, .134, .106), (.235, .155, .114), (.285, .178, .124), (.310, .192, .132), (.325, .202, .140)], np.float32)
        c = np.stack([np.interp(heat, stops, cols[:, m]) for m in range(3)], -1).astype(np.float32)
        c = c * (1 + .11 * k[..., 0] + .020 * mist + .030 * np.clip(grain, -2, 2) + .035 * drag - .35 * pit)[..., None]
        walk = np.maximum(np.exp(-((r - 19.1) / .80) ** 2), np.exp(-((r - 13.6) / 1.0) ** 2)) * np.clip(.62 + .16 * big + .10 * cloud + .10 * k[..., 1], 0, 1)
        bright = np.clip(walk * (1 - .85 * dirt) * (1 + .22 * drag + .10 * grain) * (1 - pit), 0, 1)
        pitch = X / 4
        m = np.round(u / pitch)
        x, one = (u - m * pitch) * r / REF["plates"], m.astype(int) % 4
        tip = np.array([11.80, 13.00, 12.30, 13.00])[one]
        tt = (17.125 - r) / (17.125 - tip)
        z = np.clip((tt - .22) / .78, 0, 1)
        half = np.maximum(.47 * pitch * r / REF["plates"] * (.92 + .08 * np.sin(np.pi * np.clip(tt, 0, 1))) * (1 - z ** 2.2) ** .68, 1e-3)
        q = x / half
        inside = (np.abs(q) < 1) & (tt > 0) & (tt < 1)
        nn = np.round(q * 9).astype(int)
        gap = half / 9
        d = np.abs(q * 9 - nn) * gap / np.sqrt(1 + (q * np.gradient(half, Y / h, axis=0)) ** 2)
        keep = np.where(nn % 2 != 0, smooth(.040, .060, gap), np.where(nn % 4 != 0, smooth(.020, .032, gap), 1))
        broad = (.0030 + .0040 * smooth(.9, .1, tt)) * keep
        wire = np.clip((broad - d) / .0026 + .5, 0, 1) * smooth(0, .001, broad) * inside * (np.abs(nn) <= 8) * smooth(.008, .012, near)
        lost = dice[(one * 613 + (nn + 9) * 37 + np.floor((r - 11) / .46 + .37 * nn).astype(int) * 211) % 4096] > .968
        empty, wire = wire * lost, wire * ~lost
        filed = inside * smooth(0, .10, 1 - np.abs(q)) * smooth(0, .06, tt) * smooth(1, .93, tt)
        c = mix(c, c * 1.28 + .012, filed)
        c = mix(c, V(.56, .43, .28), .55 * bright)
        c = mix(c, BELL * .62, pin * (.35 + .4 * walk))
        inlay = np.exp(-((np.abs(r - 17.20) - .0635) / .0030) ** 2)
        dark = np.maximum(np.maximum(joint, .75 * ring), .8 * inlay)
        c = c * (1 - .38 * dirt)[..., None] * (1 - .78 * dark)[..., None]
        c = mix(c, V(.86, .64, .33) * (.70 + .30 * walk)[..., None], wire) * (1 - .75 * empty)[..., None]
        H = .00012 * wire - .0011 * empty + .000050 * grain * (1 - .6 * bright) + .000055 * drag * (1 - .4 * bright) - .00025 * pit + .00003 * mist + .0009 * k[..., 2] * smooth(0, .01, near) - .0022 * joint - .0010 * ring - .0010 * inlay - .0011 * np.exp(-np.maximum(near, 0) / .006)
        return c, (.56 - .17 * bright + .10 * dirt - .10 * pin + .015 * mist) * (1 - wire) + .34 * wire, np.clip(.12 + .22 * bright + .6 * pin - .1 * dark + .75 * wire, 0, 1), H

    bands("plates", w, h, X, Y, paint, t)


_G = [(.83, .83, .80), (2.22, .56, .53), (2.10, 1.55, .42), (.33, 1.99, .30), (.96, 2.02, .27), (2.46, 2.36, .24), (1.60, 2.36, .26)]
SHEET, REACH = 2.8, 1.35
GONGS = _G + [(x + SHEET, y, r) for x, y, r in _G]
STATES = ("worn", "worn", "black", "red", "black", "green", "red", "black", "violet", "green", "pale", "violet", "black", "pale")
RUNS = {0: (-1,), 1: (-1, 1), 5: (1,), 9: (-1, 1), 13: (-1,)}
MARKED = (9, 12)
AGES = (.74, .96, .58, 1.0, .82, .42, .90, .90, .64, 1.0, .78, .50, .95, .68)


def gongs(t, w=4096):
    """Fourteen gongs, upright on their sheet, each of its own age. Every mark has its maker: hammer blows in rings, heat colours from the rim inward, a ring round the boss worn by the mallet, runs of damp from the two hanging holes, fingers on those within reach."""
    W, H_, h = 2 * SHEET, SHEET, w // 2
    f = [field(h, w, W / w, *q) for q in ((.7, .14, 1.5, 52), (.16, .03, 1.2, 53))]
    q_ = np.random.default_rng(56)
    dice = q_.uniform(-1, 1, 4096).astype(np.float32)
    damp = [[(sg, q_.uniform(-.030, .030), q_.uniform(.35, 1.6), q_.uniform(0, TAU), q_.uniform(.5, 1)) for sg in (-1, 1) for _ in range(3)] for _ in GONGS]
    held = [[(q_.uniform(-1.1, -.3) if k else q_.uniform(3.5, 4.2), q_.uniform(.74, .84)) for k in range(2)] for _ in GONGS]

    def paint(u, v, rows):
        cloud, mist = (q(rows) for q in f)
        zero = lambda: np.zeros_like(u)
        P, line, foot, grease, blow, tone, straw, plum, wet = np.full_like(u, .9), zero(), zero(), zero(), zero(), zero(), zero(), zero(), zero()
        red, violet, blue, green = zero(), zero(), zero(), zero()
        for i, (x, y, r) in enumerate(GONGS):
            if np.abs(v[:, 0] - y).min() > r * 1.05:
                continue
            X, Z, A = u - x, v - y, AGES[i]
            d, ang = np.hypot(X, Z), np.arctan2(Z, X)
            q = d / r
            inside = d < r * 1.05
            put = lambda old, new: np.where(inside, new, old).astype(np.float32)
            z = q + .016 * np.sin(2 * ang + i) + .010 * np.sin(5 * ang + 2 * i) + .008 * cloud
            p = .10 + .10 * A + A * (.24 * smooth(.48, .76, z) + .54 * smooth(.76, 1.0, z)) + .015 * mist
            worn = np.maximum(.70 * np.exp(-(q / .20) ** 4), .72 * np.exp(-((q - .315) / .050) ** 2) * (.80 - .20 * np.sin(ang)))
            state = STATES[i]
            if state == "worn":
                straw, plum = put(straw, A * np.exp(-((z - .60) / .075) ** 2)), put(plum, A * np.exp(-((z - .81) / .060) ** 2))
            elif state == "black":
                p = .85 + .13 * smooth(.45, 1.0, z) + .015 * mist
                worn = np.maximum(.84 * np.exp(-(q / .20) ** 4), .26 * worn)
            elif state == "red":
                p = .40 + .26 * smooth(.62, 1.0, z) + .02 * mist
                worn = worn * .75
                red = put(red, 1 - worn)
            elif state == "pale":
                p = .05 + .13 * smooth(.80, 1.0, z) + .008 * mist
            elif state == "violet":
                p = .16 + .22 * smooth(.70, 1.0, z) + .01 * mist
                straw = put(straw, 1.6 * np.exp(-((z - .56) / .070) ** 2))
                violet, blue = put(violet, np.exp(-((z - .73) / .065) ** 2)), put(blue, smooth(.76, .87, z))
            elif state == "green":
                p = .52 + .22 * smooth(.50, 1.0, z) + .04 * cloud
                worn = worn * .45
                green = put(green, 1 - worn)
            p = p * (1 - worn)
            for sg, off, long_, ph, much in damp[i]:
                if sg not in RUNS.get(i, ()):
                    continue
                fall = (.929 * r - Z) / r
                path = sg * .227 * r + off * r + .010 * r * np.sin(Z / r * 7 + ph) + .0012 * mist
                run = much * np.exp(-((X - path) / (.0035 + .0050 * np.clip(fall, 0, 1))) ** 2) * smooth(0, .03, fall) * smooth(long_, long_ * .3, fall) * (1 - np.exp(-(q / .26) ** 4))
                wet = np.where(inside, np.maximum(wet, run), wet)
            for sg in (-1, 1):
                p = p + .8 * smooth(.0085, .0055, np.hypot(X - sg * .227 * r, Z - .929 * r))
            if i in MARKED:
                for a, e in held[i]:
                    cx, cy = e * r * math.cos(a), e * r * math.sin(a)
                    for m in range(4):
                        ex, ey = X - cx - (m - 1.5) * .021, Z - cy - (.006, .013, .011, 0)[m]
                        grease = np.where(inside, np.maximum(grease, np.exp(-(ex / .0068) ** 2 - (ey / .0105) ** 2)), grease)
            P = put(P, p)
            s = .034
            kr = np.floor(d / s).astype(int)
            na = np.maximum(np.round(TAU * (kr + .5) * s / .046), 3).astype(int)
            al = (ang / TAU + .5) * na + .5 * (kr % 2)
            ia = np.floor(al).astype(int)
            dish = ((al - ia - .5) * 2) ** 2 + ((d / s - kr - .5) * 2) ** 2
            face = smooth(.25, .30, q) * smooth(1.0, .97, q)
            blow = put(blow, np.minimum(dish, 1.6) * face)
            tone = put(tone, dice[(kr * 131 + (ia % na) * 17 + i * 577) % 4096] * face)
            line = put(line, turned(d, 70 + i, .0024) * .6 + turned(d, 30 + i, .009) * .5)
            foot = put(foot, np.exp(-((q - .235) / .018) ** 2) + .5 * np.exp(-((q - .93) / .010) ** 2))
        c, rough, metal = patina(P + .15 * foot + .30 * wet + .13 * grease)
        c = mix(c, V(.60, .40, .165), .38 * straw)
        c = mix(c, V(.215, .080, .078), .42 * plum)
        c = mix(c, BRINE * .9, .30 * wet)
        c = mix(c, V(.330, .110, .060), .62 * red)
        c = mix(c, V(.250, .085, .190), .74 * violet)
        c = mix(c, V(.070, .100, .230), .80 * blue)
        groove = smooth(.70, 1.45, blow)
        c = mix(c, V(.170, .290, .205), green * np.clip(.16 + .52 * groove + .10 * cloud, 0, .8))
        c = c * (1 + .020 * line + .045 * tone)[..., None]
        return c, rough + .08 * grease + .06 * wet + .015 * tone + .10 * green * (.5 + groove), metal * (1 - .45 * green * groove), .00016 * blow + .00003 * line - .0004 * foot + .00003 * mist

    bands("gongs", w, h, W, H_, paint, t, wrapv=True)


def small(t):
    n = 1024
    W = 1.2
    f = [field(n, n, W / n, *q) for q in ((W, .25, 1.4, 61), (.25, .04, 1.3, 62))]
    C = Cells(W, W, 24, 24, 63)

    def paint(u, v, rows):
        a, b = (q(rows) for q in f)
        h, ridge, k = blows(C, u, v, .00035)
        old = np.clip(smooth(-.2, 1.7, a + .35 * b), 0, 1)
        return mix(mix(BELL, PALE, .3), TARN * .75, old * .85), .25 + .15 * old + .012 * b, 1.0, h + .00006 * b

    bands("kansa", n, n, W, W, paint, t, wrapv=True)
    W = 1.6
    f = [field(n, n, W / n, *q) for q in ((W, .30, 1.4, 71), (.30, .05, 1.2, 72), (.05, .007, .5, 73))]

    def paint(u, v, rows):
        a, b, g = (q(rows) for q in f)
        lap = np.abs(((v + .016 * a + .006 * b) / .1143) % 1 - .5) * .1143
        fold = smooth(.0050, .0006, lap) * smooth(-.6, .6, a + .5 * b)
        rub = np.clip(smooth(.5, 2.0, a * .6 + b * .7), 0, 1)
        c = mix(mix(COAL, PLUM, np.clip(.45 + .3 * a, 0, 1)) * 1.25, BELL * .60, rub * .55) * (1 - .14 * fold + .08 * np.clip(g, -2, 2))[..., None]
        c = mix(c, BRINE, smooth(.8, 2.2, -a) * .35)
        return c, .54 - .17 * rub + .02 * b, .5 + .5 * rub, -.0004 * fold + .0006 * b + .00010 * g

    bands("cast", n, n, W, W, paint, t, wrapv=True)
    W = 1.6
    even = BELL * .5 + TARN * .5

    def paint(u, v, rows):
        a, b, g = (q(rows) for q in f)
        way_ = turned(u * .94 + v * .34 + 1, 78, .0032) * .6 + turned(u * .94 + v * .34 + 1, 79, .011) * .4
        return np.broadcast_to(even, (*u.shape, 3)) * (1 + .012 * a + .014 * way_)[..., None], .37 + .006 * way_, 1.0, .000022 * way_

    bands("cut", n, n, W, W, paint, t)
    X, Y = 1.12, .20
    h = 184
    f2 = [field(h, n, X / n, *q) for q in ((.6, .08, 1.2, 81), (.08, .012, .9, 82))]
    a, b = f2[0](np.arange(h)), f2[1](np.arange(h))
    u, v = np.meshgrid((np.arange(n) + .5) * X / n, (np.arange(h) + .5) * Y / h)
    vein = np.exp(-np.abs(a + .5 * b) * 3.2)
    mouth = np.exp(-((u - X / 2 + .02 * b) / .19) ** 4 - ((v - .075 + .008 * a) / .050) ** 4)
    g = np.clip(.05 + .26 * vein + mouth * (.50 + .45 * vein), .02, 1)
    save(ME, "ember", mix(V(.02, .015, .014), V(.30, .10, .04), vein), .8, 0, np.zeros((h, n, 2), np.float32), (X, Y), t, glow=(g, V(9.0, 4.0, 1.3)))
    flat(ME, "lampglow", (1, .86, .66), t, glow=(30, 24, 16.5))


if __name__ == "__main__":
    t = table(ME)
    for what in sys.argv[1:]:
        z = time.time()
        globals()[what](t)
        print(what, round(time.time() - z, 1), "s", flush=True)
