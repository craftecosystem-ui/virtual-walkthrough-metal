import math
import sys
import time

import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates
from scipy.interpolate import LinearNDInterpolator
from scipy.spatial import cKDTree

import layout as Y
from form import Wall
import paint as painter
from paint import V, Area, Field, mix, noise, slope, smooth

ME, TAU = "iron", 2 * math.pi
CAPW = 13.6
WALLS = .92  # the bell is the dark ground of everything in it
F = Wall(ME, **Y.WALL)
B = Y.course(F)
SCALE, GREY, IRON, EDGE, RUST, SOOT = V(.106, .115, .132), V(.172, .181, .197), V(.300, .305, .312), V(.520, .520, .515), V(.150, .066, .032), V(.022, .022, .024)


BRIGHT = 2 ** .5  # the glows are written for an exposure of .5; the museum draws every room at 0


def save(*a, glow=None, **k):
    painter.save(*a, glow=None if glow is None else (glow[0], V(*glow[1]) * BRIGHT), **k)


def flat(*a, glow=None, **k):
    painter.flat(*a, glow=None if glow is None else tuple(float(v) * BRIGHT for v in glow), **k)


def wrap(n, tile, long, short, beta, seed, h=None):
    return noise(h or n, n, tile / n, long, short, beta, seed)


class Clouds:
    def __init__(self, h, w, px, off, wrapped=False):
        self.f = [Field(h, w, px, *q, off + i, wrapped) for i, q in enumerate(((3.2, .7, 1.5), (.95, .16, 1.5), (.24, .035, 1.25), (.055, max(.010, px * 2.2), .9)))]

    def __call__(self, i, j):
        return [f(i, j) for f in self.f]


def forged(A, clouds, tone, low, up, right, left, hot, dome, worn, ring, streak, m, off):
    """One forged and scaled sheet after another. Distances in metres; hot: metres from the heat over its reach."""
    big, mid, fine, dust = clouds
    knock = 1.5 * np.exp(-np.maximum(low, 0) / .16) + 1.1 * np.exp(-np.maximum(right, 0) / .12) + 1.2 * ring
    flake = .62 * mid + .62 * fine + .35 * big + .16 * dust + (tone[..., 0] - .5) * .7 + knock
    bare = smooth(1.55, 2.35, flake)
    lip = smooth(.55, 1.7, flake) * (1 - bare)
    rim = np.maximum(np.exp(-np.maximum(low, 0) / .011), np.exp(-np.maximum(right, 0) / .009))
    rim = np.clip(rim * (.85 + .25 * mid), 0, 1)
    near = np.maximum(np.exp(-np.maximum(up, 0) / .045), .8 * np.exp(-np.maximum(left, 0) / .035))
    c = mix(SCALE, GREY, np.clip(.46 + .22 * big + .15 * mid + .13 * fine + .08 * dust, 0, 1))
    c = c * (.80 + .42 * tone[..., 1])[..., None]
    c = mix(c, c * V(.80, .92, 1.22), np.clip(.5 + .5 * big, 0, 1) * tone[..., 2])
    c = mix(c, GREY * 1.15, lip * .45)
    c = mix(c, IRON * (1 + .10 * dust)[..., None], bare * .66)
    metal = np.clip(.62 + .10 * mid + .30 * bare, 0, 1)
    rough = .50 - .035 * mid - .13 * bare + .020 * dust - .05 * tone[..., 2]
    clean = np.clip(1 - smooth(2.6, 3.5, hot), 0, 1)
    if clean.any():
        d = hot + .10 * mid + .035 * fine + .10 * big
        t = Y.temper(np.maximum(d, 0)).astype(np.float32) * 1.10
        t = t * (1 + .05 * dust + .05 * fine)[..., None]
        left_ = smooth(1.15, 1.75, mid + .5 * fine) * .75
        t = mix(t.mean(-1, keepdims=True) * V(1.10, .98, .90), t, .30) * .8  # the bell cooled long ago: hardly more than a warmer grey
        k = clean * (1 - left_) * .55
        c = mix(c, t, k)
        metal = metal + (1 - metal) * k
        rough = rough * (1 - k) + (.305 + .02 * mid + .012 * dust) * k
    rusty = np.clip(smooth(1.5, 3.0, -mid + .6 * fine + .4 * big) * .16 + near * .30 * smooth(-.4, 1.2, fine) + streak * (.75 + .15 * fine), 0, .85) * (1 - .8 * clean)
    c = mix(c, RUST * (1 + .22 * dust)[..., None], rusty)
    metal, rough = metal * (1 - .85 * rusty), rough + (.74 - rough) * rusty
    dirt = np.clip(near * .62 + ring * .60, 0, .85)
    c = mix(c, SOOT, dirt)
    metal, rough = metal * (1 - .5 * dirt), rough + .10 * dirt
    show = np.clip(np.maximum(rim * .45, worn * .12), 0, 1)
    c = mix(c, EDGE * (1 - .10 * np.abs(mid))[..., None], show * .70) * WALLS
    metal, rough = metal + (1 - metal) * show, rough + .05 + (.38 - rough) * show * .6
    h = dome - .0009 * bare + .0004 * lip + .00030 * fine + .00008 * dust - .0022 * rim
    s = slope(h, A.px) / m[..., None]
    calm = (1 - .92 * np.clip(dome / .004, 0, 1))[..., None]
    pick = (tone[..., 0] > .5)[..., None]
    beat = np.where(pick, A.slope("beat", 2.4, .30, .4 + off, (.3, .2)), A.slope("beat", 3.1, .26, 1.3 + off, (.7, .5)))
    s = s + (beat + A.slope("forge", 4.8, .24, .8 + off, (.1, .6))) * calm + A.slope("rub", 1.1, .55, off, (.4, .1)) * (.4 + .6 * show)[..., None]
    return np.clip(c, 0, 1), np.clip(rough, .16, .86), np.clip(metal, 0, 1), s


def tones(seed):
    return Y.rng(51, seed).random(3)


def stamp(items, h, w, at, per):
    """Rivet heads, soot rings and streaks below the holes, drawn into whole pictures. at(item) -> pixel x, y; per -> pixels in a metre there."""
    dome, worn, ring, streak = (np.zeros((h, w), np.float32) for _ in range(4))
    for r in items:
        x, y, p = at(r)
        hole = r["hole"]
        R = .066 if hole else r["r"]
        k, down = int(R * 2.4 * p) + 2, int((.55 if hole else .10) * p) + 2
        x0, x1, y0, y1 = max(0, int(x) - k), min(w, int(x) + k + 1), max(0, int(y) - down), min(h, int(y) + k + 1)
        if x1 <= x0 or y1 <= y0:
            continue
        X, Z = np.meshgrid((np.arange(x0, x1) + .5 - x) / p, (np.arange(y0, y1) + .5 - y) / p)
        g = np.arctan2(Z, X)
        q = np.hypot(X, Z) / (R * (1 + .05 * np.sin(2 * g + r["turn"]) + .03 * np.sin(5 * g + r["turn"] * 3)))
        b = np.s_[y0:y1, x0:x1]
        if not hole:
            d = R * .36 * np.sqrt(np.maximum(0, 1 - np.clip(q, 0, 1) ** 2.3)) + R * (r["lean"][0] * X + r["lean"][1] * Z) / R * (q < 1) * .5
            dome[b] = np.maximum(dome[b], d)
            worn[b] = np.maximum(worn[b], smooth(.62, .10, np.hypot(X / R - .22 * math.cos(r["turn"]), Z / R - .22 * math.sin(r["turn"]))) * (.18 + .42 * ((r["turn"] * 5) % 1)))
        ring[b] = np.maximum(ring[b], smooth(1.75, 1.05, q) * (q > (.2 if hole else .96)))
        n = 1 if hole else .35
        run = np.exp(-(X / (R * .42)) ** 2) * smooth(-(.52 if hole else .09), -.02, Z) * (Z < 0) * (((r["turn"] * 11) % 1) * .8 + .2) * n
        streak[b] = np.maximum(streak[b], run)
    return dome, worn, ring, streak


def paint(name, w, h, px, u0, v0, off, where, marks, metres, t, step=384, pad=3):
    C = Clouds(h, w, px, off)
    c, r, me, s = np.empty((h, w, 3), np.float32), np.empty((h, w), np.float32), np.empty((h, w), np.float32), np.empty((h, w, 2), np.float32)
    for i in range(0, h, step):
        j = min(h, i + step)
        a, b = max(0, i - pad), min(h, j + pad)
        A = Area(w, b - a, px, u0, v0 + a * px)
        got = where(*A.uv())
        for out, q in zip((c, r, me, s), forged(A, C(a, b), *got[:-1], *(q[a:b] for q in marks), got[-1], off * .37)):
            out[i:j] = q[i - a:i - a + j - i]
    save(ME, name, c, r, me, s, metres, t)


def place(k, c_, f, s, low, wide, top):
    """Which sheet lies on top, and how far its edges are."""
    n = int(c_.max()) + 1
    tone = np.zeros((*s.shape, 3), np.float32)
    right, left = np.full(s.shape, 9., np.float32), np.full(s.shape, 9., np.float32)
    for c in range(int(c_.min()), n):
        on = c_ == c
        if not on.any():
            continue
        e = edges(k, c)
        ff, ww = f[on], wide[on]
        i = np.zeros(ff.shape, int)
        for m in range(1, len(e) - 1):
            i += ff * ww > e[m] * ww + Y.SIDE
        T = np.array([tones(1000 * k + 40 * c + m) for m in range(len(e) - 1)])
        tone[on] = T[i]
        right[on] = np.where(i < len(e) - 2, e[i + 1] * ww + Y.SIDE - ff * ww, 9)
        left[on] = np.where(i > 0, ff * ww - e[i] * ww - Y.SIDE, 9)
    return tone, right, left


def edges(k, c):
    if c < len(Y.COURSE):
        return Y.cuts(k, c)
    n = (3, 2)[min(1, c - len(Y.COURSE))]
    e = np.arange(n + 1) / n
    e[1:-1] += Y.rng(12, min(k, 2), c).uniform(-.08, .08, n - 1)
    return e


def wall(t, z, only=(0, 1, 2)):
    q = F.round / 4
    wide_, high = q * F.ref, F.q1 * F.ref
    w = 4096 // z
    h = int(round(w * high / wide_ / 4)) * 4
    px = wide_ / w
    X0 = [x for _, x, _ in Y.walls(F)]
    for k in only:
        def where(u, v):
            y = F.y_of_q(v / F.ref)
            s, m = F.s(y), F.r(y) / F.ref
            f = u / wide_
            x = X0[k] + f * q
            c = np.zeros(s.shape, int)
            low, up = s.copy(), np.full(s.shape, 9.)
            for n in range(1, len(Y.COURSE)):
                e = Y.low_edge(F, k, n, x)
                on = s >= e
                c += on
                low = np.where(on, s - e, low)
                up = np.where(~on & (up > 8), e - s, up)
            up = np.where(up > 8, F.s1 - Y.LAP - s, up)
            wd = q * F.ref * m
            tone, right, left = place(k, c, f, s, low, wd, None)
            hot = Y.heat(k, f) * wd / Y.reach(s, F.s1)
            return [a.astype(np.float32) for a in (tone, low, up, right, left, hot, m)]

        def at(r):
            y = float(F.y_of_s(r["s"]))
            return r["f"] * w, float(F.q(y)) * F.ref / px, F.ref / float(F.r(y)) / px

        items = [r for r in Y.rows(F) if r["k"] == k and (r["c"] >= 1 or r.get("up"))]
        paint(f"wall{k}", w, h, px, 0, 0, 100 + 20 * k, where, stamp(items, h, w, at, None), (wide_, h * px), t)


def hem(t, z):
    w, W = 4096 // z, 8.8
    px = W / w
    h = int(round(2.2 / px / 4)) * 4

    def where(u, v):
        i, j = np.clip((u / 2.2).astype(int), 0, 3), np.clip((v / 1.10).astype(int), 0, 1)
        s = v - 1.10 * j
        T = np.array([tones(9000 + m) for m in range(8)])
        x = u - 2.2 * i
        one = np.ones_like(s)
        return [a.astype(np.float32) for a in (T[i + 4 * j], np.maximum(s, 0), 1.05 - Y.LAP - s, 9 * one, np.where(x > .10, x - Y.SIDE, 0) + .0, 9 * one, one)]

    zero = [np.zeros((h, w), np.float32)] * 4
    paint("hem", w, h, px, 0, 0, 200, where, zero, (W, h * px), t)


def cap(t, z):
    w = 3072 // z
    px = CAPW / w
    rows_ = []
    marks = (F.s1, 14.75, 17.35)

    def where(u, v):
        x, y = CAPW / 2 - u, v - CAPW / 2
        a = np.arctan2(x, y) % TAU
        g = F.factor(a)
        d = np.hypot(x, y) / g
        s = np.clip(F.top - d, F.s1 - .4, F.S[-1])
        k4 = ((a + math.pi / 4) / (math.pi / 2)) % 4
        k = np.floor(k4).astype(int) % 4
        f = np.empty(a.shape)
        for n, (_, x0, q) in enumerate(Y.walls(F)):
            on = k == n
            f[on] = ((F.along(a[on]) - x0) % F.round) / q
        wd = F.round / 4 * np.maximum(d, .3)
        lo1 = np.empty(s.shape)
        for n, (_, x0, q) in enumerate(Y.walls(F)):
            on = k == n
            lo1[on] = marks[1] - Y.LAP + Y.wave(300 + 10 * min(n, 2) + 8, (x0 + f[on] * q) * 6)
        c = (s >= lo1).astype(int)
        low = np.where(c, s - lo1, s - F.s1 + Y.LAP)
        up = np.where(c, 9, lo1 - s)
        tone, right, left = np.zeros((*s.shape, 3)), np.full(s.shape, 9.), np.full(s.shape, 9.)
        for n in range(4):
            on = k == n
            if on.any():
                tone[on], right[on], left[on] = place(n, c[on] + len(Y.COURSE), f[on], s[on], low[on], wd[on], None)
        hot = np.where(k == 0, 1 - f, np.where(k == 1, f, 9)) * wd / Y.reach(s, F.s1)
        return [q.astype(np.float32) for q in (tone, low, up, right, left, hot, np.ones(s.shape))]

    for k, (_, x0, q) in enumerate(Y.walls(F)):
        for s in (F.s1 - Y.LAP * .45, marks[1] - Y.LAP * .45):
            wd = q * (F.top - s)
            n = int((wd - .9) / .34)
            for i in range(n):
                f = (.45 + (i + .5) * (wd - .9) / n) / wd
                rows_.append(dict(a=float(F.angle(x0 + f * q)), s=s, hole=False, r=.027, turn=i * 1.3 + k, lean=(.05 * math.sin(i), .05 * math.cos(3 * i))))

    def at(r):
        d = (F.top - r["s"]) * float(F.factor(r["a"]))
        return (CAPW / 2 - d * math.sin(r["a"])) / px, (CAPW / 2 + d * math.cos(r["a"])) / px, 1 / px

    paint("cap", w, w, px, 0, 0, 240, where, stamp(rows_, w, w, at, None), (CAPW, CAPW), t)


def seam(t, z):
    w, h = 512 // z, 8192 // z
    px = 1.126 / w
    A = Area(w, h, px)
    u, s = A.uv()
    C = Clouds(h, w, px, 260)(0, h)
    big, mid, fine, dust = C
    c = mix(V(.105, .118, .140), V(.215, .235, .270), np.clip(.5 + .22 * mid + .12 * fine, 0, 1))
    warm = np.zeros((h, w), np.float32)
    soot = np.zeros((h, w), np.float32)
    for r in Y.seam(F):
        if r["g"] != Y.HOT:
            continue
        half = float(np.interp(r["s"], [0, F.s1, 17.6], [1, 1, .52]))
        bent = Y.across(half)
        x, y = float(np.interp(r["side"] * .215 * half, bent[0], bent[2])), r["s"]
        i0, i1 = max(0, int((y - .3) / px)), min(h, int((y + .3) / px))
        if i1 <= i0:
            continue
        d = np.hypot(u[i0:i1] - x, s[i0:i1] - y)
        soot[i0:i1] = np.maximum(soot[i0:i1], smooth(.085, .042, d) * .8)
        k = {"white": 1, "yellow": .85, "orange": .6, "red": .35, "dull": .15}.get(r["what"], 0)
        warm[i0:i1] = np.maximum(warm[i0:i1], k * smooth(.15, .045, d))
    bent = [np.interp(s, [0, F.s1, 17.6], [Y.across(1)[2][i], Y.across(1)[2][i], Y.across(.52)[2][i]]) for i in (2, 8, 11)]
    d = np.min([np.abs(u - b) for b in bent], 0)
    line = np.exp(-d / .010) * np.clip(.75 + .3 * mid, 0, 1)
    c = mix(c, V(.300, .135, .070), warm * .8)
    c = mix(c, SOOT * 1.6, soot * (1 - warm * .6))
    c = mix(c, EDGE, line * .35) * V(.50, .47, .45)
    rough = .46 - .03 * mid + .02 * dust - .12 * line + .12 * soot
    sl = slope(.0004 * fine + .0001 * dust, px) + A.slope("beat", 1.5, .55, .3) + A.slope("rub", 1.1, .6)
    save(ME, "seam", c, rough, np.clip(.86 + .14 * line - .35 * soot, 0, 1), sl, (w * px, h * px), t)


def sheets(t, z):
    """The tiled skins: strap, scale, worn, plate, bar, film."""
    def tile(name, n, size, fn):
        n //= z
        A = Area(n, n, size / n)
        f = [wrap(n, size, *q, i + 11 * len(name)) for i, q in enumerate(((size, size / 4, 1.5), (size / 2.5, size / 14, 1.5), (size / 9, size / 60, 1.25), (size / 40, max(size / 220, 2.2 * size / n), .9)))]
        c, r, m, h, extra = fn(A, *f)
        save(ME, name, np.clip(c, 0, 1), np.clip(r, .14, .9), m if np.ndim(m) == 0 else np.clip(m, 0, 1), slope(h, A.px, True) + extra, (size, size), t)

    def scale(A, big, mid, fine, dust, tint=1.0, amp=.55):
        bare = smooth(1.2, 2.3, .8 * mid + .7 * fine + .2 * big + .15 * dust)
        c = mix(SCALE, GREY, np.clip(.48 + .2 * mid + .14 * fine + .1 * dust, 0, 1)) * tint
        c = mix(c, IRON, bare * .62)
        rust = smooth(1.7, 3.2, -mid + .6 * fine) * .3
        c = mix(c, RUST, rust)
        return c, .48 - .13 * bare + .02 * dust + .2 * rust, np.clip(.62 + .36 * bare - .5 * rust, 0, 1), -.0007 * bare + .0002 * fine + .00007 * dust, A.slope("beat", 2.4 if A.w * A.px > 2 else 1.2, amp) + A.slope("rub", 1.2, .5)

    tile("scale", 2048, 2.4, scale)
    tile("strap", 1024, 1.2, lambda A, *f: scale(A, *f, tint=1.25, amp=.45))

    def worn(A, big, mid, fine, dust):
        old = np.clip(.40 + .24 * mid + .16 * fine, 0, 1)
        return mix(V(.56, .555, .545), V(.205, .210, .222), old), .26 + .16 * old + .015 * dust, 1, .00012 * fine, A.slope("rub", .5, 1.3) + A.slope("beat", 1.0, .25)

    tile("worn", 1024, 1.0, worn)

    def plate(A, big, mid, fine, dust):
        """Dark forge scale, rubbed to bare iron only in patches: a pale sheet would look like stone."""
        bare = smooth(.5, 1.9, .7 * mid + .6 * fine + .3 * big)
        c = mix(V(.105, .115, .135), V(.175, .185, .205), np.clip(.5 + .24 * mid + .12 * fine, 0, 1))
        c = mix(c, V(.36, .37, .385), bare * .55)
        return c, .50 - .12 * bare + .02 * dust, np.clip(.75 + .2 * bare, 0, 1), -.0005 * bare + .00018 * fine, A.slope("rub", .5, .9) + A.slope("beat", 1.0, .55)

    tile("plate", 1024, 1.0, plate)

    def feet(A, big, mid, fine, dust):
        """The plate of the candelabra: dark where a foot stands, for the stored light is too coarse to draw it."""
        c, r, m, h, extra = plate(A, big, mid, fine, dust)
        u, v = A.uv()
        d = np.min([np.hypot((u - x + .5) % 1 - .5, (v + s + .5) % 1 - .5) for x, s, _ in Y.feet(F)], 0)
        near = np.exp(-(np.maximum(d - .012, 0) / .014) ** 1.2)
        return c * (1 - .93 * near)[..., None], r + .35 * near, m * (1 - .8 * near), h, extra

    tile("feet", 1024, 1.0, feet)

    def bar(A, big, mid, fine, dust):
        u, v = A.uv()
        n = A.w
        g = noise(n, n, A.px, .6, .010, .8, 77)
        long = np.repeat(g[: n // 8], 8, 0)[:n]
        dark = np.clip(.5 + .20 * long + .09 * mid, 0, 1)
        return mix(V(.395, .415, .445), V(.215, .232, .262), dark), .30 + .16 * dark, .95, .00006 * long, A.slope("rub", .6, .9) + A.slope("beat", .6, .22)

    tile("bar", 1024, .6, bar)

    def film(A, big, mid, fine, dust):
        c = mix(V(.215, .188, .170), V(.145, .138, .140), np.clip(.5 + .28 * mid + .10 * fine, 0, 1))
        c = mix(c, V(.340, .270, .205), smooth(.7, 2.0, big + .4 * fine) * .65)
        return c, .56 + .05 * mid + .02 * dust, np.clip(.38 - .10 * mid, 0, 1), .0004 * fine + .0001 * dust + .0012 * mid, A.slope("beat", 1.2, .60) + A.slope("rub", 1.2, .4)

    tile("film", 1024, 1.2, film)


def layers(t, z):
    w, h, px = 1920 // z, 256 // z, .000625 * z
    A = Area(w, h, px)
    u, v = A.uv()
    a, b = noise(h, w, px, .6, .06, 1.6, 301), noise(h, w, px, .10, .012, 1.3, 302)
    y = v + .0030 * a + .0007 * b
    k = np.round(y / .0052)
    r = Y.rng(9).random(400)
    deep = r[(k.astype(int) * 7) % 400]
    q = np.abs(y / .0052 - k)
    line = smooth(.30, .5, q) * (.25 + .75 * deep)
    c = mix(V(.340, .356, .385), V(.150, .162, .186), np.clip(.35 + .5 * deep + .15 * a, 0, 1))
    c = mix(c, SOOT, line * .8)
    end = np.minimum(np.abs(v % .08 - .0), .08 - v % .08)
    save(ME, "layers", c, .34 + .16 * line + .04 * b, 1 - .5 * line, slope(-.0009 * line + .0002 * b, px, True), (w * px, h * px), t)


def floor(t, z):
    """Beaten iron plates, no two of one tone, riveted flush along their short sides; bright where feet and hammer have been."""
    n, tile = 3072 // z, 3.6
    A = Area(n, n, tile / n)
    u, v = A.uv()
    course = (v // 1.2).astype(int) % 3
    x = (u - course * .6) % 1.8
    plate = ((u - course * .6) // 1.8).astype(int) % 2 + 2 * course
    end, side = np.minimum(x, 1.8 - x), v % 1.2
    near = np.minimum(end, np.minimum(side, 1.2 - side))
    gap, mid, i = cells(n, n, A.px, 2300, 81)
    deep = Y.rng(82).uniform(.45, 1, 2300)[i]
    blow = np.exp(-(mid / Y.rng(83).uniform(.020, .034, 2300)[i]) ** 2) * smooth(.0, .012, gap)  # single round dents, plain iron between
    big, m = noise(n, n, A.px, 1.8, .3, 1.5, 401), noise(n, n, A.px, .5, .05, 1.4, 402)
    fine = noise(n, n, A.px, .05, .005, .9, 404)
    worn = np.clip(.46 + .16 * big + .10 * m + .07 * fine, 0, 1)
    tone = .70 + .60 * Y.rng(6).permutation(6)[plate] / 5
    c = mix(V(.088, .096, .112), V(.215, .226, .248), worn) * tone[..., None]
    joint = smooth(.0085, .0045, near)
    edge = smooth(.030, .010, near) * (1 - joint)
    pin = np.hypot(np.abs(end - .055), np.abs((side - .06) % .216 - .0 - .216 * ((side - .06) % .216 > .108)))
    head = smooth(.0270, .0245, pin)
    ring = np.exp(-((pin - .0285) / .0022) ** 2)
    c = mix(c, V(.48, .492, .51) * (1 + .05 * fine)[..., None], head * .8)
    c = mix(mix(c, V(.58, .59, .60), edge * .55), SOOT, np.clip(joint * .92 + ring * .75, 0, 1))
    rough = .47 - .10 * worn + .015 * fine - .03 * head + .3 * joint
    flat_ = 1 - np.clip(smooth(.040, .028, pin) + joint, 0, 1)
    h = .0007 * deep * blow * flat_ * -1 + .00005 * fine - .0024 * joint - .0009 * edge - .0014 * ring + .0040 * np.sqrt(np.clip(1 - (pin / .0275) ** 2, 0, 1))
    s = slope(gaussian_filter(h, 1.2, mode="wrap"), A.px, True) + A.slope("forge", 3.6, .22) + A.slope("rub", 1.2, .8)
    s[..., 0] += (Y.rng(7).random(6)[plate] - .5) * .022
    s[..., 1] += (Y.rng(8).random(6)[plate] - .5) * .014
    save(ME, "floor", c * .85, rough, .55 * (1 - joint), s, (tile, tile), t)
    n = 512
    A = Area(n, n, .92 / n)
    m, f = noise(n, n, A.px, .5, .06, 1.5, 411), noise(n, n, A.px, .06, .008, 1.1, 412)
    c = mix(V(.60, .595, .58), V(.30, .305, .315), np.clip(.4 + .2 * m + .1 * f, 0, 1))
    save(ME, "spot", c, .24 + .05 * m, 1, A.slope("rub", .46, 1.2) + slope(.0001 * f, A.px), (.92, .92), t)


def inlay(t, z):
    """The forged band in the floor: hammered, rubbed by feet, bars of 90 cm end to end, held by rivets that never stand quite in line."""
    w, h, px = 1536 // z, 480 // z, Y.PITCH * z / 1536
    A = Area(w, h, px)
    u, v = A.uv()
    a, b = noise(h, w, px, .45, .04, 1.4, 601), noise(h, w, px, .05, .004, 1.0, 602)
    gap, _, i = cells(w, h, px, 210, 603)
    blow = smooth(.0, .016, gap) * Y.rng(604).uniform(.35, 1, 210)[i]
    y = np.abs(v - Y.RINGW / 2)
    line = smooth(.0034, .0012, np.abs(y - .112 - .0012 * a))
    end = smooth(.0030, .0014, np.abs((u + .45) % .9 - .45 - .0005 * b))
    r = Y.rng(605)
    pin = np.min([np.hypot((u - .045 - .09 * k - r.uniform(-.008, .008) + .45) % .9 - .45, v - Y.RINGW / 2 - (.066 if k % 2 else -.066) - r.uniform(-.006, .006)) / r.uniform(.92, 1.08) for k in range(10)], 0)
    head, ring = smooth(.0150, .0132, pin), np.exp(-((pin - .0158) / .0014) ** 2)
    deep = np.clip(line * .7 + end, 0, 1) * (1 - head)
    bare = np.clip(.42 + .20 * a + .09 * b + .16 * blow, 0, 1)
    c = mix(V(.330, .345, .370), V(.640, .650, .665), bare)
    c = mix(c, V(.70, .705, .71), head * .6)
    c = mix(c, SOOT, np.clip(deep * .85 + ring * .8 + smooth(.134, .139, y) * .8, 0, 1))
    s = slope(gaussian_filter(-.0009 * blow * (1 - head) - .0014 * deep - .0010 * ring + .0013 * head + .00005 * b, 1.0, mode="wrap"), px, True) + A.slope("rub", .45, .6)
    save(ME, "inlay", c, .54 - .08 * bare + .3 * deep, .46 * (1 - deep), s, (Y.PITCH, h * px), t)


def heatway(t, z):
    """The strap of the fire: v runs across it, 60 cm. In its middle the colours the heat left, along its edges rivets."""
    w, h, px = 1536 // z, 512 // z, 1.8 * z / 1536
    w2 = .6 / h
    u, v = np.meshgrid((np.arange(w) + .5) * px, (np.arange(h) + .5) * w2)
    a, b, d = noise(h, w, px, .9, .10, 1.5, 651), noise(h, w, px, .14, .02, 1.2, 652), noise(h, w, px, .02, .003, .9, 653)
    y = np.abs(v - .30)
    c = mix(V(.150, .164, .195), V(.330, .350, .385), np.clip(.42 + .16 * a + .12 * b + .05 * d, 0, 1))
    far = np.maximum(y - .006, 0) * (1 + .16 * a) + .008 * b
    heat = np.interp(far, [0, .035, .070, .100, .130, .165, .205], [.75, 1.10, 1.45, 1.75, 2.05, 2.45, 3.0])
    k = smooth(.235, .175, far) * (1 - .35 * smooth(1.0, 2.2, b))
    c = mix(c, Y.temper(heat).astype(np.float32) * 1.1, k * .80)
    c = mix(c, SOOT, smooth(.010, .004, y + .002 * b) * .9)
    pin = np.hypot((u + .06) % .12 - .06, y - .262)
    head, ring = smooth(.0170, .0150, pin), np.exp(-((pin - .0182) / .0016) ** 2)
    c = mix(mix(c, V(.56, .57, .59), head * .7), SOOT, ring * .7)
    hgt = .0030 * np.sqrt(np.clip(1 - (pin / .0172) ** 2, 0, 1)) - .0010 * ring - .0016 * smooth(.010, .003, y) + .00006 * b
    ember = np.clip(smooth(.034, .004, y + .004 * b) * (.62 + .30 * a + .22 * b), 0, 1)
    save(ME, "heatway", c, .42 + .05 * b - .06 * k, .55, slope(gaussian_filter(hgt, 1.0, mode="wrap"), px, True), (1.8, .6), t, glow=(ember, V(3.8, 1.15, .10)))


def cells(w, h, px, n, seed):
    p = Y.rng(seed).random((n, 2)) * [w * px, h * px]
    x, y = np.meshgrid((np.arange(w) + .5) * px, (np.arange(h) + .5) * px)
    d, i = cKDTree(p, boxsize=[w * px, h * px]).query(np.stack([x.ravel(), y.ravel()], 1), k=2)
    return (d[:, 1] - d[:, 0]).reshape(h, w), d[:, 0].reshape(h, w), i[:, 0].reshape(h, w)


def fires(t, z):
    w, h, px = 1024, 512, .72 / 1024
    gap, mid, i = cells(w, h, px, 170, 71)
    a, b = noise(h, w, px, .3, .05, 1.4, 501), noise(h, w, px, .03, .004, 1.0, 502)
    heat = Y.rng(72).random(170)[i]
    ash = smooth(.004, .018, gap)
    glow = (1 - ash) * .75 + ash * np.clip(.10 + .50 * heat ** 2 + .14 * a + .07 * b, 0, .7)
    c = mix(V(.05, .03, .02), V(.32, .29, .27), ash * np.clip(.4 + .2 * a + .1 * b, 0, 1))
    save(ME, "coals", c, .8, 0, slope(.012 * np.clip(gap, 0, .03) / .03 + .0004 * b, px, True), (.72, .36), t, glow=(np.clip(glow, 0, 1), V(16, 4.4, .95)))
    n, px = 512, .8 / 512
    gap, mid, i = cells(n, n, px, 46, 73)
    a, b = noise(n, n, px, .5, .08, 1.4, 503), noise(n, n, px, .05, .008, 1.0, 504)
    glow = np.clip(.62 + .16 * a + .06 * b - .30 * smooth(.012, .0, gap), .12, 1)
    save(ME, "ember", mix(V(.5, .26, .12), V(.2, .09, .05), glow), .6, 0, slope(.0006 * b, px, True), (.8, .8), t, glow=(glow ** 2.2, V(1.5, .40, .03)))
    for name, colour, levels in (("hotgold", V(2.9, 1.75, .56), (1, .42, .3, .2)), ("hotred", V(1.05, .17, .016), (1, .38, .11, .05)), ("evening", V(3.0, 2.05, 1.15), (1, .30, .13, .045))):
        n = 64
        a = noise(n, 4 * n, .1 / n, .06, .008, 1.2, len(name))
        g = np.repeat(np.array(levels), n)[None] * (1 + .10 * a)
        x, y = np.meshgrid((np.arange(4 * n) % n + .5) / n - .5, (np.arange(n) + .5) / n - .5)
        g = g * (.30 + .70 * smooth(.46, .16, np.hypot(x, y))) * (1 - .55 * smooth(1.0, 2.2, a))
        save(ME, name, np.broadcast_to(V(.12, .06, .045), (n, 4 * n, 3)), .6, .2, slope(.0003 * a, .1 / n, True), (.4, .1), t, glow=(np.clip(g, 0, 1), colour))
    flat(ME, "cold", (.6, .5, .4), t, glow=(6.2, 4.0, 2.1))
    flat(ME, "lampglow", (1, .8, .6), t, glow=(34, 26, 17))
    flat(ME, "standin", (.20, .19, .18), t, metal=1, rough=.6)
    flat(ME, "mark", (.30, .27, .22), t, metal=.6, rough=.6)


def rivet(t, z):
    """Eight cold heads: dark scale, a few flat blows, and one spot worn bare, never in the middle."""
    n, px = 128, .1 / 128
    x, y = np.meshgrid((np.arange(8 * n) % n + .5) / n - .5, (np.arange(n) + .5) / n - .5)
    k = np.arange(8 * n) // n
    r = Y.rng(91).random((8, 4))[k]
    a, b = noise(n, 8 * n, px, .05, .008, 1.4, 701), noise(n, 8 * n, px, .010, .0015, 1.0, 702)
    g = r[:, 0] * TAU
    spot = smooth(.26, .05, np.hypot(x - .13 * np.cos(g), y - .13 * np.sin(g)) + .035 * a) * (.25 + .60 * r[:, 1])
    ring = smooth(.30, .44, np.hypot(x, y))
    c = mix(SCALE * .95, GREY * .85, np.clip(.4 + .22 * a + .12 * b, 0, 1))
    c = mix(mix(c, IRON * .70, spot * .35), SOOT, ring * .45) * .75
    save(ME, "rivet", c, .72 - .05 * spot + .03 * b + .08 * ring, np.clip(.40 + .10 * spot, 0, 1), slope(.0005 * a * (1 - ring) + .00002 * b, px), (.8, .1), t)


def fence(t, z):
    w, h, px = 512, 1024, .4 / 512
    A = Area(w, h, px)
    u, v = A.uv()
    f = noise(h, w, px, .2, .02, 1.3, 601)
    P, wd = .2, .0135
    d1 = np.abs(((u + v) / P + .5) % 1 - .5) * P / math.sqrt(2)
    d2 = np.abs(((u - v) / P + .5) % 1 - .5) * P / math.sqrt(2)
    a, b = d1 < wd, d2 < wd
    over = np.where((np.floor((u + v) / P + .5) + np.floor((u - v) / P + .5)) % 2 < 1, a, ~b & a)
    x, y = (u / P + .5) % 1 - .5, (v / P + .5) % 1 - .5
    x2, y2 = (u / P) % 1 - .5, (v / P) % 1 - .5
    r = np.minimum(np.hypot(x, y), np.hypot(x2, y2)) * P
    dome = np.sqrt(np.maximum(0, 1 - (r / .0125) ** 2))
    frame = (v < .03) | (v > .8 - .03)
    e = np.where(over, wd - d1, np.where(b, wd - d2, 0))
    edge = smooth(.0035, .0008, e) * (a | b)
    hgt = np.where(over, .003, 0) + .0065 * dome + np.where(frame, .003, 0) - .0015 * edge
    show = np.clip(np.maximum(dome * .8, edge * .7) + .08 * f, 0, 1)
    c = mix(GREY * (1 + .15 * f)[..., None], EDGE, show)
    save(ME, "fence", c, .44 - .15 * show, .75 + .25 * show, slope(hgt, px, True) + A.slope("rub", .4, .8), (.4, .8), t, cut=(a | b | frame).astype(np.float32))


def blows(w, h, px, n, seed, tilt):
    """The face of the hammer leaves shallow round dishes that run into each other; where two meet stands a soft ridge."""
    W, H = w * px, h * px
    k = max(2, int(round(math.sqrt(n * W / H))))
    m = max(2, int(round(n / k)))
    r = Y.rng(seed + 1)
    g = np.stack(np.meshgrid((np.arange(k) + .5) * W / k, (np.arange(m) + .5) * H / m), -1)
    g[1::2, :, 0] += .5 * W / k
    p = (g + r.uniform(-.34, .34, g.shape) * [W / k, H / m]).reshape(-1, 2) % [W, H]
    x, y = np.meshgrid((np.arange(w) + .5) * px, (np.arange(h) + .5) * px)
    d, i = cKDTree(p, boxsize=[W, H]).query(np.stack([x.ravel(), y.ravel()], 1), k=3)
    lift = r.uniform(0, .0011, len(p))
    dish = np.sort(d ** 2 / (2 * .80) + lift[i], 1).reshape(h, w, 3)
    low = gaussian_filter(dish[..., 0], .0045 / px, mode="wrap")
    return slope(low * tilt / .085, px, True), smooth(.0012, .0, dish[..., 1] - dish[..., 0]), gaussian_filter(r.random(len(p))[i[:, 0]].reshape(h, w), .010 / px, mode="wrap")


def within(P, big, small, beta, seed):
    """Noise that lives in space and not on the sheet: at the joint of two pieces of a picture it goes on unbroken."""
    r, out, all_, cell, k = Y.rng(seed, 5), 0, 0, big / 2, 0
    while cell > small / 2.2 and k < 6:
        box = gaussian_filter(r.normal(0, 1, (48, 48, 48)).astype(np.float32), .7, mode="wrap")
        box /= box.std()
        amp = cell ** (beta / 2)
        out = out + amp * map_coordinates(box, [(P[..., i] / cell + 17.3 * k) % 48 for i in range(3)], order=1, mode="grid-wrap")
        all_, cell, k = all_ + amp ** 2, cell / 2, k + 1
    return (out / math.sqrt(all_)).astype(np.float32) * 1.15


def hammered(w, h, px, seed, n, P=None, on=None):
    """Black forge scale under the blows of the hammer. P: where in the room every place of the picture lies."""
    if P is None:
        noise_ = lambda big, small, beta, k: noise(h, w, px, big, small, beta, seed + k)
        s, ridge, tone = blows(w, h, px, n, seed + 3, .085)
    else:
        noise_ = lambda big, small, beta, k: within(P, big, small, beta, seed + k)
        r = Y.rng(seed + 4)
        at = np.argwhere(on)
        p = P[tuple(at[r.integers(0, len(at), 6 * n)].T)]
        # blows never fall twice on one place
        keep, far = [], np.full(len(p), 9.0)
        for _ in range(n):
            i = int(np.argmax(far)) if keep else 0
            keep.append(i)
            far = np.minimum(far, np.linalg.norm(p - p[i], axis=1) * r.uniform(.75, 1.25, len(p)))
        p = p[keep]
        d, i = cKDTree(p).query(P[on], k=3)
        lift = r.uniform(0, .0011, len(p))
        dish = np.sort(d ** 2 / (2 * .80) + lift[i], 1)
        full = lambda v: (lambda q: (q.__setitem__(on, v), q)[1])(np.zeros((h, w), np.float32))
        s = slope(gaussian_filter(full(dish[:, 0]), .0045 / px), px)
        ridge, tone = smooth(.0012, .0, full(dish[:, 1] - dish[:, 0]) + (~on)), gaussian_filter(full(r.random(len(p))[i[:, 0]]), .010 / px)
    a, b, d = noise_(.5, .05, 1.4, 0), noise_(.06, .008, 1.1, 1), noise_(.012, .002, .9, 2)
    ridge = ridge * np.clip(.55 + .3 * a, 0, 1)
    c = mix(V(.052, .060, .078), V(.118, .130, .158), np.clip(.42 + .10 * a + .07 * b + .12 * (tone - .5) + .05 * d, 0, 1))
    c = c * (1 + .10 * np.clip(noise_(.45, .16, 1.8, 9), -1.6, 1.6)[..., None] * V(.30, -.05, .40))
    c = mix(c, V(.30, .31, .33), ridge * .05)
    return np.clip(c, 0, 1), .44 + .02 * b + .02 * d - .06 * ridge + .06 * (tone - .5), np.clip(.62 + .15 * ridge, 0, 1), s + slope(.000022 * b + .00001 * d, px, P is None)


def cooling(d):
    """What the heat left at d metres from the bottom of the cut: how strongly it glows, and the narrow colours after it."""
    glow = np.interp(d, [0, .025, .055, .090, .125, .165, .215, .27], [1, .84, .46, .20, .085, .030, .008, 0])
    band = np.interp(d, [.30, .335, .36, .385, .41, .435, .47], [2.15, 2.15, 1.75, 1.42, 1.22, .95, .60])
    return glow, band, smooth(.285, .33, d) * smooth(.48, .415, d)


GLOW = V(1.25, .29, .004)
CORE = V(2.6, 1.45, .16)


def heated(c, r, m, d, a):
    """Hammered iron with the heat on it: under the glow a dull red skin, then straw, violet and blue in a narrow band, then black scale."""
    glow, band, k = cooling(d)
    red = smooth(.24, .10, d)
    c = mix(c, V(.050, .012, .006), red * .95)
    c = mix(c, Y.temper(band).astype(np.float32) * .30, k * np.clip(.50 + .16 * a, 0, 1))
    return c, r + .32 * red - .06 * k, np.clip(m * (1 - .85 * red) + .20 * k, 0, 1), glow


def scaled(c, r, m, glow, d, edge, noise_, seed):
    """Forge scale as it is: thin plates with sharp edges, lifted at the rim, black and blue; where one has just sprung off the iron lies bare. Returns the height of it too."""
    big, fine = noise_(.026, .006, .9, seed), noise_(.009, .003, .6, seed + 1)
    two, bare_ = noise_(.019, .005, .9, seed + 2), noise_(.045, .010, 1.1, seed + 3)
    most = np.interp(d, [0, .05, .12, .25], [2.0, 1.45, .85, .62])
    s1, s2 = big + .22 * fine - most, two + .22 * fine - most - .65
    p1, p2 = np.clip(s1 / .07 + .5, 0, 1), np.clip(s2 / .07 + .5, 0, 1)
    lift = p1 * np.exp(-np.clip(s1, 0, 9) / .20) + p2 * np.exp(-np.clip(s2, 0, 9) / .20)
    h = .0005 * p1 + .0004 * p2 + .0007 * lift
    blue = np.clip(.5 + .4 * bare_, 0, 1)
    plate = mix(V(.024, .027, .032), V(.034, .039, .049), blue)
    c = mix(c, plate, np.clip(p1 * .85 + p2 * .3, 0, 1))
    c = c * (1 + 1.3 * lift * p1 * smooth(.10, .2, d))[..., None]
    off = (1 - p1) * smooth(1.75, 1.95, bare_ + .15 * fine) * smooth(.14, .24, d)
    worn = smooth(.0075, .0025, edge + .0030 * fine) * smooth(-.1, .5, bare_ + .4 * two) * smooth(.12, .22, d)
    shine = np.clip(off * .45 + worn * .85, 0, 1)
    c = mix(c, V(.27, .275, .285), shine)
    r = r + .20 * p1 - .06 * p2 - .22 * shine
    m = np.clip(m + (.95 - m) * shine - .20 * p1 * (1 - shine), 0, 1)
    return c, r, m, glow * (1 - np.clip(.72 * p1 + .2 * p2, 0, .9)), h * (1 - worn)


def slits(t, z):
    """The great bar and the three bars of the groups, each with its own picture: the shape itself says how far every place is from the cut."""
    import bars as made
    from hall import Hall
    H = Hall(ME, cuts=(0, 90, 180, 270), n=184, **Y.WALL)
    made.everything(H)
    for i, (name, body) in enumerate(H.bodies.items()):
        W, T = body.size
        w = (4096 if name == "slit" else 2048) // z
        px = W / w
        h = int(round(T / px / 4)) * 4
        x, y = np.meshgrid((np.arange(w) + .5) * px, (np.arange(h) + .5) * px)
        D, cut, edge = (np.zeros((h, w), np.float32) for _ in range(3))
        near, place_ = np.full((h, w), 9e9), np.zeros((h, w, 3), np.float32)
        for r, i_, (u, v, d, e) in zip(body.runs, body.id, body.heat()):
            i0, i1, j0, j1 = int(max(v.min() - .02, 0) / px), min(h, int((v.max() + .02) / px) + 1), int(max(u.min() - .02, 0) / px), min(w, int((u.max() + .02) / px) + 1)
            P = np.stack([u.ravel(), v.ravel()], 1)
            _, one = np.unique(np.round(P, 5), axis=0, return_index=True)
            P, d = P[one], np.concatenate([d.reshape(-1, 1), body.smooth_[i_[r["lo"]:r["hi"]]].reshape(-1, 3), e.reshape(-1, 1)], 1)[one]
            X = np.stack([x[i0:i1, j0:j1].ravel(), y[i0:i1, j0:j1].ravel()], 1)
            inside = LinearNDInterpolator(P, d)(X)
            out = np.isnan(inside[:, 0])
            far, k = cKDTree(P).query(X)
            q = np.where(out[:, None], d[k], inside).reshape(i1 - i0, j1 - j0, 5)
            far = np.where(out, far, 0).reshape(i1 - i0, j1 - j0)
            s_ = np.s_[i0:i1, j0:j1]
            new = far < near[s_]
            near[s_][new], D[s_][new], cut[s_][new] = far[new], q[new][:, 0], float(not r["out"])
            place_[s_][new], edge[s_][new] = q[new][:, 1:4], q[new][:, 4]
        on = near < .011  # a little more than the pieces themselves; the rest of the sheet stays empty
        full = lambda v: (lambda q: (q.__setitem__(on, v), q)[1])(np.zeros((h, w), np.float32))
        some = place_[on]
        D = np.where(on, D, .6)
        a, b, step = (full(within(some, *v, 875 + 10 * i + n)) for n, v in enumerate(((.30, .05, 1.5), (.05, .006, 1.0), (.045, .012, 1.2))))
        noise_ = lambda big, small, beta, k: full(within(some, big, small, beta, 911 + 10 * i + k))
        fine = noise_(.06, .008, 1.1, 0)
        deep, gap = body.dish(some)
        deep, ridge = full(deep) * (1 - .85 * cut), full(smooth(.0007, 0, gap)) * (1 - cut)
        c = mix(V(.030, .033, .039), V(.058, .062, .072), np.clip(.45 + .14 * a + .10 * fine, 0, 1))
        c, r, m = mix(c, V(.30, .31, .33), ridge * .02), .46 + .03 * fine - .06 * ridge, .60 + .15 * ridge
        heat = np.maximum(D * (.80 if name == "slit" else 1.05) + .010 * a + 1.2 * (deep - .0025), 0)
        c, r, m, glow = heated(c, r + .22 * cut, m * (1 - .5 * cut), heat, a)
        c, r, m, glow, thick = scaled(c, r, m, glow, heat + .05 * cut * smooth(.0, .1, heat), edge, noise_, 1)
        # the chisel went through in short steps and tore the last of it: low ridges across the cut, and a rough grain
        rough = (.0034 * step + .0008 * b) * cut
        sl = slope(gaussian_filter(deep, .0022 / px), px) + slope(gaussian_filter(thick + rough + .00004 * fine, .0010 / px), px)
        # deep in the cut it is hottest; its torn edges have cooled to cherry
        deepest = smooth(.002, .050, edge + .010 * a)
        glow = glow * (1 + .34 * step * cut + .05 * b) * np.where(cut > .5, .16 + .95 * deepest ** 1.4, 1 - .55 * np.exp(-(edge / .007) ** 2))
        if name == "slit":  # the faces inside the cut wear the skin "core": the same picture, but its glow is yellow, and it falls off sooner
            glow = np.clip(glow, 0, 1) ** (1 + .5 * cut)
        save(ME, name, np.clip(c, 0, 1), np.clip(r, .2, .9), m, sl, (W, h * px), t, glow=(np.clip(glow, 0, 1), GLOW))
        if name == "slit":
            t["core"] = {**t["slit"], "glowColour": [round(float(v) * BRIGHT, 3) for v in CORE]}
            painter.keep(ME, t)


def bars(t, z):
    """The skins of the split bars: hammered iron, the colours the heat left beside the cut, the filed edge, the watered plate and the table."""
    n = 1024 // z
    c, r, m, s = hammered(n, n, 1.0 / n, 801, 170)
    save(ME, "forged", c * 1.3, r, m, s, (1.0, 1.0), t)

    w, h = 512 // z, 1024 // z
    px = 1.024 / h
    c, r, m, s = hammered(w, h, px, 821, 90)
    v = ((np.arange(h) + .5) * px)[:, None] + .004 * noise(h, w, px, .30, .08, 1.6, 831)
    c, r, m, glow = heated(c, r, m, np.maximum(v, 0), 0)
    save(ME, "fork", c, r, m, s, (w * px, h * px), t, glow=(np.clip(glow, 0, 1), GLOW))

    n = 512 // z
    px = .5 / n
    a = noise(n, n, px, .3, .03, 1.4, 841)
    cut = np.repeat(noise(n, n, px, .02, .0022, .5, 842)[:, :n // 16], 16, 1)[:, :n]
    cut = gaussian_filter1d(cut, 14, axis=1, mode="wrap") * 2.2
    save(ME, "filed", mix(V(.170, .175, .184), V(.085, .090, .099), np.clip(.45 + .28 * a, 0, 1)), .40 + .04 * a + .008 * cut, .88, slope(.00002 * cut, px, True), (.5, .5), t)

    n = 2048 // z
    px = 1.1 / n
    a, b, d = noise(n, n, px, .26, .06, 1.6, 851), noise(n, n, px, .070, .016, 1.3, 852), noise(n, n, px, .012, .0025, 1.0, 853)
    x, y = np.meshgrid((np.arange(n) + .5) / n, (np.arange(n) + .5) / n)
    f = TAU * (42 * y + 3 * x) + 3.0 * a + .85 * b + .10 * d
    f2 = TAU * (87 * y - 5 * x) + 3.0 * a + .8 * b
    line = .5 + .5 * np.sin(f)
    water = np.clip(.58 * line ** 2.4 + .30 * (.5 + .5 * np.sin(f2)) ** 2 + .10 * d, 0, 1)
    c = mix(V(.009, .010, .013), V(.024, .027, .033), water)
    save(ME, "watered", c * (1 + .03 * a)[..., None], .58 - .06 * water, .30, slope(.000035 * water, px, True), (1.1, 1.1), t)

    n = 1024 // z
    c, r, m, s = hammered(n, n, 1.0 / n, 881, 420)
    u, v = Area(n, n, 1.0 / n).uv()
    vein = smooth(.10, .02, np.abs(((v * 9 + 2.2 * np.abs((u * 2) % 1 - .5)) % 1) - .5))
    save(ME, "leaf", mix(c * 1.12, V(.40, .42, .47), vein * .06), r - .04, m, s * .6, (1.0, 1.0), t)
    c, r, m, s = hammered(n, n, 1.0 / n, 891, 150)
    save(ME, "block", c * V(.32, .30, .28), r + .08, m * .75, s, (1.0, 1.0), t)

    n = 512 // z
    px = .8 / n
    a, b = noise(n, n, px, .4, .04, 1.4, 861), noise(n, n, px, .03, .004, 1.0, 862)
    c, r, m, s = hammered(n, n, px, 863, 420)  # black oiled iron, beaten thin
    save(ME, "table", c * .34, r - .06 + .03 * b, m * .8, s * .8 + slope(.00006 * b, px, True), (.8, .8), t)


def everything(z=1, *what):
    t = {}
    if what:
        from paint import table
        t = table(ME)
    for f in what or ("slits", "bars", "sheets", "layers", "floor", "inlay", "heatway", "fires", "rivet", "fence", "seam", "hem", "cap", "wall"):
        a = time.time()
        globals()[f](t, z)
        print(f, round(time.time() - a, 1), "s", flush=True)


if __name__ == "__main__":
    everything(int(sys.argv[1]) if len(sys.argv) > 1 else 1, *sys.argv[2:])
