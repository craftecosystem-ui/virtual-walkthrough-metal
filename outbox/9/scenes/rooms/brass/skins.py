"""Paints the skins of the Brass Bell: four petals, the spun crown, the floor and the turned parts."""
import math
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import zoom
from scipy.spatial import cKDTree

import paint
from petals import F, FLUTES, FOOT, H, LOW, MOULD, TAU, TIP, W, dishes, flute, half, low
from paint import V, flat, mix, noise, smooth, table

ME = "brass"
DARK, DULL, WARM, GOLD = V(.046, .034, .017), V(.205, .146, .060), V(.470, .350, .148), V(.91, .76, .415)
CAP = 14.1
# the ground of each petal as it came from the mould: greener, nearly black, redder, olive brown
GROUND = (V(.172, .152, .062), V(.066, .053, .033), V(.232, .136, .058), V(.205, .146, .060))


def slope(h, px, wrap=False):
    """Slopes with a soft end at .9: a steeper picture in 8 bits would show steps in the polished places."""
    s = paint.slope(h, px, wrap)
    return s / (1 + (np.linalg.norm(s, axis=2, keepdims=True) / .9) ** 2) ** .5


def save(*a, **k):
    paint.save(*a, **k)


def metal(p, dirt, dull=DULL):
    """Colour, roughness and metalness for a polish p (0 as cast, 1 mirror) and dirt."""
    c = mix(mix(dull, WARM if dull is DULL else .45 * WARM + .55 * dull * 1.6, smooth(.05, .5, p)), GOLD, smooth(.38, .95, p))
    c = mix(c, DARK, np.clip(dirt, 0, 1))
    return c, np.clip(.50 - .385 * smooth(.0, .95, p) + .16 * dirt, .10, .62), np.clip(.80 + .25 * p - .30 * dirt, .35, 1)


def turned(d, r, s, seed, a=0.0):
    """Height and polish of one turned dish of radius r at distance d from its centre."""
    x = d / r
    if s == 2:
        leaf = np.abs((a / TAU * 24) % 1 * 2 - 1)
        h = .030 * np.sqrt(np.maximum(0, 1 - (x / .30) ** 2)) * (x < .30)
        h = h + .022 * np.exp(-((x - .36) / .022) ** 2) + .050 * smooth(.99, .86, x) * smooth(.40, .80, x)
        h = h + .017 * np.exp(-((x - .95) / .020) ** 2) - .006 * np.exp(-((x - .80) / .010) ** 2) - .006 * np.exp(-((x - .60) / .008) ** 2)
        line = .00016 * np.sin(TAU * d / .0125) * (x > .40)
        p = .96 - .50 * smooth(.42, .30, x) - .55 * np.exp(-((x - .40) / .025) ** 2) - .5 * np.exp(-((x - .80) / .013) ** 2) - .4 * np.exp(-((x - .60) / .012) ** 2)
        band = smooth(.635, .66, x) * smooth(.935, .90, x)
        lobe = np.sqrt(np.maximum(0, 1 - (leaf / np.maximum(.93 * np.sqrt(np.maximum(0, 1 - np.clip((x - .80) / .125, 0, 1) ** 2.2)), .02)) ** 2))
        h = h + .030 * lobe * band
        p = p * (1 - band) + band * (.22 + .74 * smooth(.1, .55, lobe))
        p = p - .34 * smooth(.42, .44, x) * smooth(.595, .575, x)
        return h + line, p * smooth(1.0, .985, x)
    deep = r * .30
    body = np.sqrt(np.maximum(0, 1.25 - (np.minimum(x, .80) / .80) ** 2)) - .5
    h = deep * body * s if s > 0 else -deep * .9 * body
    rim = r * .085 * np.exp(-((x - .90) / .062) ** 2)
    nip = r * .035 * np.exp(-(x / .085) ** 2) * (seed % 3 == 0)
    p = .97 - .75 * np.exp(-((x - .81) / .035) ** 2)
    return (h * (x < .80) + rim + nip) * smooth(1.0, .97, x), p * smooth(1.0, .97, x)


def border(w, h, px, k=4):
    """True distance to the petal's inner outline, plus inside."""
    e = np.linspace(0, 1, 9001)[1:-1]
    q = FOOT + (TIP - FOOT) * (.5 - .5 * np.cos(np.pi * e))
    a = half(q)
    n = len(range(0, 400))
    foot = np.linspace(-a[0], a[0], n)
    P = np.r_[np.c_[a, q], np.c_[-a, q], np.c_[foot, np.full(n, FOOT)], [[0, TIP]]]
    y, x = (np.arange(h // k) + .5) * k * px, (np.arange(w // k) + .5) * k * px - W / 2
    G = np.stack(np.meshgrid(x, y), -1).reshape(-1, 2)
    d = cKDTree(P).query(G)[0].reshape(h // k, w // k)
    inside = (np.abs(x)[None] < half(y)[:, None]) & (y > FOOT)[:, None] & (y < TIP)[:, None]
    return zoom(np.where(inside, d, -d).astype(np.float32), k, order=1, grid_mode=True, mode="nearest")


def petal(t, kind, w=1536):
    px = W / w
    h = int(round(H / px / 4)) * 4
    x = (np.arange(w, dtype=np.float32) + .5) * px - W / 2
    v = (np.arange(h, dtype=np.float32) + .5) * px
    X, Y = np.meshgrid(x, v)
    A = border(w, h, px)
    big, cloud, mist = (noise(h, w, px, l, s, b, 10 * kind + i) for i, (l, s, b) in enumerate(((5, .8, 1.2), (1.1, .12, 1.5), (.16, .012, 1.0))))
    inside = smooth(-.01, .01, A)
    hand = smooth(2.2, .0, Y)
    z = .0032 * cloud * .5 + .00022 * mist + .010 * big * .3
    z = z - .014 * inside
    p = .15 + .028 * cloud + .022 * mist + .03 * big + .10 * hand + .30 * hand * smooth(-.8, 2.4, big + .22 * cloud)
    dirt = .30 + .09 * smooth(.2, 2.2, -cloud) + .03 * mist + .08 * smooth(6, 11, Y) + .16 * smooth(7, 12, Y)
    edge = np.exp(-(A / .030) ** 2)
    ends = smooth(TIP + .03, TIP - .05, Y)
    z += .013 * ends * np.exp(-((A + .012) / .024) ** 2)
    p = np.maximum(p, .82 * ends * np.exp(-((A + .012) / .020) ** 2) + .05 * mist * edge)
    dirt += .55 * np.exp(-((A - .035) / .030) ** 2)
    side = smooth(.04, .10, -A) * smooth(.80, 1.0, Y)
    a = noise(h, w, px, .5, .10, 1.0, 90 + kind)
    # broad strokes of a scraper, about 48 mm apart: every reach of the arm has its own direction, length and pressure
    rs = np.random.default_rng(90 + kind)
    seeds = rs.uniform((-W / 2, 0), (W / 2, H), (420, 2))
    k = 4
    G = np.stack([X[k // 2::k, k // 2::k], Y[k // 2::k, k // 2::k]], -1)
    D, N2 = cKDTree(seeds).query(G.reshape(-1, 2) + .05 * np.stack([a[k // 2::k, k // 2::k], cloud[k // 2::k, k // 2::k]], -1).reshape(-1, 2), 2)
    near = np.repeat(np.repeat(N2[:, 0].reshape(G.shape[:2]), k, 0), k, 1)[:h, :w]
    seam = zoom((D[:, 1] - D[:, 0]).reshape(G.shape[:2]).astype(np.float32), k, order=1, grid_mode=True, mode="nearest")[:h, :w]
    way, wide, press = rs.normal(.55, .38, 420)[near], rs.uniform(.036, .062, 420)[near], rs.uniform(.25, 1, 420)[near]
    phase = TAU * (X * np.sin(way) + Y * np.cos(way)) / wide + 1.4 * cloud + .5 * a
    file = np.sin(phase) * press * smooth(.0, .06, seam) * smooth(-1.3, .1, noise(h, w, px, .42, .09, 1.0, 95 + kind))
    far = smooth(1.0, .15, (W / 2 - np.abs(X)) / (.46 + .06 * a))
    z += .0017 * file * side * far
    p += side * far * (.17 + .24 * smooth(.1, .95, file))
    for y, r in MOULD:
        d = np.abs(Y - y) / r
        z *= 1 - .85 * smooth(1.25, 1.0, d)
        z += r * .75 * np.sqrt(np.maximum(0, 1 - d * d)) + .00005 * np.sin(TAU * Y / .0125) * (d < 1)
        p = np.where(d < 1, (.94 if r == .022 else .56) - .42 * d ** 5 + .03 * cloud, p)
        dirt = np.where(d < 1, .10 * smooth(.8, 1, d), dirt + .5 * np.exp(-((d - 1.05) / .22) ** 2))
    if kind == 2:
        q, on, up = flute(X, Y)
        wide = 2 * half(v)[:, None] / FLUTES
        end = np.sqrt(np.maximum(0, 1 - np.clip(1 - up / np.maximum(wide * .5, .02), 0, 1) ** 2))
        on = on & (A > .02) & (np.abs(q) < .96 * end)
        k = np.sqrt(np.maximum(0, 1 - (q / np.maximum(end, .02) / .96) ** 2)) * on
        z += .15 * wide * k + .00012 * np.sin(TAU * X / .013) * on
        p = np.where(on, .10 + .40 * smooth(.62, .98, k) * (1 - .45 * smooth(3, 10, Y)) + .06 * cloud, p)
        dirt = np.where(on, dirt * .6 + .7 * smooth(.55, .0, k), dirt)
    rng = np.random.default_rng(kind)
    for i, (cx, cy, r, s) in enumerate(low() + dishes(kind)):
        m = r * 1.35
        a0, a1 = max(0, int((cx - m + W / 2) / px)), min(w, int((cx + m + W / 2) / px) + 2)
        b0, b1 = max(0, int((cy - m) / px)), min(h, int((cy + m) / px) + 2)
        c = np.s_[b0:b1, a0:a1]
        tilt = rng.normal(0, .035, 2)
        dx, dy = X[c] - cx, Y[c] - cy
        d = np.hypot(dx, dy)
        g, q = turned(d, r, s, i, np.arctan2(dx, dy))
        on = smooth(r * 1.005, r * .985, d)
        tone = rng.normal(0, .05) - (.10 if rng.random() < .12 else 0)
        z[c] = z[c] * (1 - on) + on * (z[c].mean() + .004 + g + (dx * tilt[0] + dy * tilt[1]) * (s != 2))
        p[c] = p[c] * (1 - on) + on * np.clip(.48 * q + .7 * tone + .03 * cloud[c] - .16 * smooth(4, 10, cy), 0, 1)
        dirt[c] = dirt[c] * (1 - on) + (1 - on) * .75 * np.exp(-((d - r) / (.10 * r + .006)) ** 2) + on * .55 * smooth(.55, .1, q)
<<<<<<< HEAD
    c, r, m = metal(np.clip(p, 0, 1), np.clip(dirt * .82, 0, .80), .98 * mix(GROUND[kind], DULL, smooth(TIP - .3, H, Y)))
    c = c * V(1.22, 1.05, .80) * (1 - .30 * smooth(3, 11, Y)) * (.40 + .60 * smooth(.7, 3.6, Y))[..., None]
=======
    c, r, m = metal(np.clip(p, 0, 1), np.clip(dirt, 0, .92), .40 * mix(GROUND[kind], DULL, smooth(TIP - .3, H, Y)))
    c = c * V(1.32, 1.05, .74) * (1 - .50 * smooth(2.5, 10, Y))[..., None]
>>>>>>> origin/main
    save(ME, f"petal{kind}", c, r + .010 * mist, m, slope(z, px), (W, H), t)


def cap(t, n=2048):
    px = CAP / n
    x = (np.arange(n, dtype=np.float32) + .5) * px - CAP / 2
    X, Y = np.meshgrid(x, x)
    R, A = np.hypot(X, Y), np.arctan2(-X, Y) % TAU
    f = F.factor(A).astype(np.float32)
    q = R / f
    big, cloud, mist = noise(n, n, px, 5, .8, 1.2, 71), noise(n, n, px, 1.1, .15, 1.5, 72), noise(n, n, px, .2, .02, 1, 73)
    z = .0016 * cloud + .003 * big
    p, dirt = .15 + .03 * cloud + .02 * mist, .34 + .07 * smooth(.2, 2, -cloud)
    for a, b, k in ((1.15, 2.30, 1), (3.18, 4.35, 1), (5.42, 5.95, .9)):
        on = smooth(a - .012, a + .012, q) * smooth(b + .012, b - .012, q)
        mid = (q - a) / (b - a)
        z = z * (1 - .75 * on) + on * (.085 * (b - a) * np.sqrt(np.maximum(0, 1 - (2 * mid - 1) ** 2 * .96)) + .00034 * np.sin(TAU * q / .036) + .00055 * np.sin(TAU * q / .117) + .0006 * np.sin(A * 48 + 9 * q) * smooth(.5, 1.4, big))
        p = p * (1 - on) + on * (k * .60 + .03 * cloud - .30 * smooth(.92, .99, np.abs(2 * mid - 1)))
        dirt = dirt * (1 - on) + .5 * np.exp(-((q - a) / .035) ** 2) + .5 * np.exp(-((q - b) / .035) ** 2)
    for rad, r, k in ((2.74, .255, 24), (4.89, .300, 36), (6.33, .145, 60)):
        for i in range(k):
            a = (i + .5) * TAU / k
            f0 = float(F.factor(np.array(a)))
            cx, cy = -rad * f0 * math.sin(a), rad * f0 * math.cos(a)
            i0, i1, j0, j1 = (int((c + CAP / 2) / px) for c in (cy - r * 1.4, cy + r * 1.4, cx - r * 1.4, cx + r * 1.4))
            c = np.s_[max(i0, 0):i1, max(j0, 0):j1]
            d = np.hypot(X[c] - cx, Y[c] - cy)
            g, u = turned(d, r, -1 if k == 36 and i % 3 == 1 else 1, 1)
            on = smooth(r * 1.01, r * .97, d)
            z[c] = z[c] * (1 - on) + on * (.004 + g)
            p[c] = p[c] * (1 - on) + on * u
            dirt[c] = dirt[c] * (1 - on) + (1 - on) * .6 * np.exp(-((d - r) / .03) ** 2)
    c, r, m = metal(np.clip(p, 0, 1), np.clip(dirt, 0, .9))
<<<<<<< HEAD
    save(ME, "cap", c * V(1.0, .84, .62), r + .012 * mist, m, slope(z, px), (CAP, CAP), t)
=======
    save(ME, "cap", c * V(.64, .52, .38), r + .012 * mist, m, slope(z, px), (CAP, CAP), t)
>>>>>>> origin/main


def wrap(n, tile, a, b, k, seed):
    return noise(n, n, tile / n, a, b, k, seed)


def floor(t, n=2048, tile=4.8):
    """Plates of brass, gone dark green brown, worn lighter where people walk."""
    px = tile / n
    x = (np.arange(n, dtype=np.float32) + .5) * px
    X, Y = np.meshgrid(x, x)
    big, cloud, mist = wrap(n, tile, 4.8, 1, 1.4, 1), wrap(n, tile, 1.6, .2, 1.6, 2), wrap(n, tile, .4, .02, 1.1, 3)
    g = 1.2
    row = (Y / g).astype(int)
    U = X + (row % 2) * g / 2
    i, j = (U / g).astype(int) % 4, row % 4
    G = np.random.default_rng(5).standard_normal((4, 4, 3)).astype(np.float32)
    a, b = np.abs((U / g + .5) % 1 - .5) * g, np.abs((Y / g + .5) % 1 - .5) * g
    e = np.minimum(a, b)
    joint = smooth(.0045, .0020, e)
    walk = np.clip(.42 + .24 * big + .14 * cloud, 0, 1)
    c = mix(V(.026, .050, .036), V(.082, .108, .058), walk)
    c = mix(c, V(.040, .100, .074), smooth(.5, 2, cloud - .4 * big) * .55) * (1 + .13 * G[j, i, 0])[..., None]
    rivet = np.hypot(a - .055, b - .055)
    c = mix(c, WARM * .8, smooth(.0125, .0105, rivet)) * (1 - .8 * joint)[..., None]
    z = -.0026 * joint + .0014 * np.sqrt(np.maximum(0, 1 - (rivet / .0125) ** 2)) + .00030 * cloud + .000025 * mist
    s = slope(z, px, True)
    s[..., 0] += G[j, i, 1] * .0018
    s[..., 1] += G[j, i, 2] * .0018
    save(ME, "floor", c, np.clip(.400 - .08 * walk + .025 * cloud + .015 * mist, .26, .60) + .35 * joint, 1, s, (tile, tile), t)


def stone(t, n=2048, tile=4.8):
<<<<<<< HEAD
    """Pale brown stone in slabs, honed and worn; the way to the globe is one dark green stone without a joint."""
=======
    """Dark green-black stone in slabs, quietly polished; for the path the same slabs lighter and browner, honed and worn."""
>>>>>>> origin/main
    px = tile / n
    x = (np.arange(n, dtype=np.float32) + .5) * px
    X, Y = np.meshgrid(x, x)
    big, cloud, mist, grain = wrap(n, tile, 4.8, 1, 1.4, 1), wrap(n, tile, 1.6, .2, 1.6, 2), wrap(n, tile, .3, .02, 1.1, 3), wrap(n, tile, .03, .006, .6, 4)
    g = 1.2
    row = (Y / g).astype(int)
    U = X + (row % 2) * g / 2
    i, j = (U / g).astype(int) % 4, row % 4
    G = np.random.default_rng(5).standard_normal((4, 4, 3)).astype(np.float32)
    e = np.minimum(np.abs((U / g + .5) % 1 - .5), np.abs((Y / g + .5) % 1 - .5)) * g
    joint = smooth(.0042, .0018, e)
    vein = np.exp(-((np.sin(TAU * (Y / 4.8 * 6 + .35 * big + .16 * cloud) + 1.7 * G[j, i, 0])) / .16) ** 2)
    tone = np.clip(.5 + .15 * cloud + .12 * big + .09 * grain, 0, 1)
    look = lambda a, b, v: mix(mix(a, b, tone), v, .36 * vein * np.clip(.6 + .3 * mist, 0, 1)) * (1 + .10 * G[j, i, 0])[..., None] * (1 - .62 * joint)[..., None]
    s = slope(-.0022 * joint + .00025 * cloud + .00004 * grain, px, True)
<<<<<<< HEAD
    calm = np.clip(.5 + .10 * cloud + .10 * grain, 0, 1)
    save(ME, "path", mix(V(.026, .036, .027), V(.046, .060, .043), calm), np.clip(.34 + .03 * cloud + .02 * mist, .28, .44), 0, slope(.00020 * cloud + .00004 * grain, px, True), (tile, tile), t)
    save(ME, "floor", look(V(.078, .066, .046), V(.150, .127, .088), V(.205, .168, .108)), np.clip(.36 + .04 * cloud + .02 * mist, .28, .48) + .25 * joint, 0, s, (tile, tile), t)
=======
    save(ME, "path", look(V(.092, .074, .044), V(.170, .138, .082), V(.200, .150, .075)), np.clip(.42 + .04 * cloud + .03 * mist, .32, .56) + .2 * joint, 0, s, (tile, tile), t)
    save(ME, "floor", look(V(.013, .028, .019), V(.030, .056, .038), V(.052, .072, .042)), np.clip(.36 + .04 * cloud + .02 * mist, .28, .48) + .25 * joint, 0, s, (tile, tile), t, f0=.025)
>>>>>>> origin/main


def write(text, size, w, h, x, y):
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new("L", (w * 2, h * 2))
    ImageDraw.Draw(im).text((x * 2, y * 2), text, font=ImageFont.load_default(size * 2), fill=255, anchor="mm")
    return np.asarray(im.resize((w, h), Image.LANCZOS), np.float32)[::-1] / 255


<<<<<<< HEAD
def cutin(name, W_, H_, on, t, polish=.62, deep=.0016, extra=0.0, seed=1, cut=None):
=======
def cutin(name, W_, H_, on, t, polish=.52, deep=.0016, extra=0.0, seed=1, cut=None):
>>>>>>> origin/main
    h, w = on.shape
    px = W_ / w
    cloud, mist = noise(h, w, px, .5, .06, 1.3, seed), noise(h, w, px, .08, .006, .9, seed + 1)
    y = ((np.arange(h) + .5) * px)[:, None]
    c, r, m = metal(np.clip(polish + .04 * cloud - .30 * on, 0, 1), np.clip(.04 + .88 * on + .05 * smooth(1, 2, -cloud), 0, .92))
    save(ME, name, c, r + .008 * mist, m, slope(-deep * on + .000018 * np.sin(TAU * y / .0045) + extra, px), (W_, H_), t, **({} if cut is None else {"cut": cut}))


def bands(t):
    """The three makes of the great rings: engraved degrees, turned grooves, pierced work; and the shelf."""
    W_, H_, w = .96, .16, 1920
    px = W_ / w
    h = int(round(H_ / px))
    X, Y = np.meshgrid((np.arange(w) + .5) * px, (np.arange(h) + .5) * px)
    line = lambda d, r: smooth(r + px, r - px * .2, np.abs(d))

    def degrees(X, Y, top, long):
        q = np.zeros_like(X)
        for step, l, r in ((W_ / 30, long * .42, .0011), (W_ / 6, long * .75, .0015), (W_ / 3, long * 1.5, .0020)):
            d = (X / step + .5) % 1 - .5
            q = np.maximum(q, line(d * step, r) * (Y < top) * (Y > top - l))
        return q

    on = np.zeros_like(X)
    for y, r in ((.012, .0016), (.018, .0008), (.050, .0012), (.112, .0012), (.148, .0016), (.142, .0008)):
        on = np.maximum(on, line(Y - y, r))
    on = np.maximum(on, degrees(X, Y, .142, .030))
    for k, s in enumerate(("10", "20", "30")):
        on = np.maximum(on, write(s, 88, w, h, int((k + .5) * w / 3), int(h - .081 / px)))
        for e in (-1, 1):
            x0 = (k + .5) * W_ / 3 + e * .098
            d = np.hypot(X - x0, Y - .081)
            on = np.maximum(on, np.maximum(line(d - .014, .0010), smooth(.0045, .0035, d)))
    on = np.maximum(on, ((X / .032).astype(int) % 2 == 0) * smooth(.0235, .0245, Y) * smooth(.0450, .0440, Y) * .9)
    cutin("degree", W_, H_, on, t, seed=41)

    h2 = 672
    X2, Y2 = np.meshgrid((np.arange(w) + .5) * px, (np.arange(h2) + .5) * .34 / h2)
    on = np.zeros_like(X2)
    for y, r in ((.014, .0018), (.052, .0010), (.288, .0010), (.326, .0018)):
        on = np.maximum(on, line(Y2 - y, r))
    on = np.maximum(on, degrees(X2, Y2, .326, .026))
    on = np.maximum(on, ((X2 / .032).astype(int) % 2 == 0) * smooth(.0195, .0205, Y2) * smooth(.0470, .0460, Y2) * .85)
<<<<<<< HEAD
    cutin("horizon", W_, .34, on, t, polish=.58, seed=43)
=======
    cutin("horizon", W_, .34, on, t, polish=.46, seed=43)
>>>>>>> origin/main

    u = (X / .16) % 1 - .5
    v = (Y - .080) / .16
    a = np.hypot(u, v)
    g = np.arctan2(u, v)
    star = .33 * (.60 + .40 * np.abs(np.cos(4 * g)) ** .8)
    hole = np.minimum(star - a, a - .115)
    small = .062 - np.hypot(np.abs(u) - .5, v)
    side = .040 - np.hypot(np.abs(u) - .5, np.abs(v) - .245)
    hole = np.maximum.reduce([hole, small, side]) * .16
    rim = np.exp(-((hole + .003) / .0016) ** 2) * .5
    on = np.maximum(rim, np.maximum(line(Y - .012, .0014), line(Y - .148, .0014)))
<<<<<<< HEAD
    cutin("pierced", W_, H_, on, t, polish=.62, seed=47, cut=smooth(.0008, -.0008, hole))
=======
    cutin("pierced", W_, H_, on, t, polish=.52, seed=47, cut=smooth(.0008, -.0008, hole))
>>>>>>> origin/main


def strokes():
    """The signs of the twelve parts of the circle, each as lines through points in a box from -1 to 1."""
    c = lambda x, y, r: [(x + r * math.sin(a), y + r * math.cos(a)) for a in np.linspace(0, TAU, 25)]
    m = lambda q: [(-x, y) for x, y in q]
    ram = [(0, -1), (.02, .10), (.18, .74), (.50, .96), (.82, .72), (.74, .34), (.48, .30)]
    bow = [(-.85, .92), (-.42, .76), (0, .72), (.42, .76), (.85, .92)]
    claw = [(-.76, .34), (-.50, .70), (0, .84), (.52, .74), (.88, .50)]
    legs = [[(-.95, .72), (-.80, .84), (-.68, .62), (-.66, .20), (-.66, -.62)], [(-.66, .36), (-.50, .78), (-.30, .78), (-.18, .40), (-.18, -.62)]]
    wave = lambda y: [(x, y + (.17 if i % 2 else -.17)) for i, x in enumerate(np.linspace(-.92, .92, 7))]
    fish = [(-.80, .95), (-.44, .52), (-.32, 0), (-.44, -.52), (-.80, -.95)]
    return [
        [(1, ram), (1, m(ram))],
        [(0, c(0, -.36, .54)), (1, [(-.80, .95), (-.60, .50), (-.30, .24), (0, .18), (.30, .24), (.60, .50), (.80, .95)])],
        [(1, bow), (1, [(x, -y) for x, y in bow]), (0, [(-.34, .76), (-.34, -.76)]), (0, [(.34, .76), (.34, -.76)])],
        [(0, c(-.50, .30, .26)), (0, c(.50, -.30, .26)), (1, claw), (1, [(-x, -y) for x, y in claw])],
        [(0, c(-.52, -.30, .26)), (1, [(-.36, -.10), (-.54, .34), (-.38, .80), (0, .96), (.38, .80), (.46, .38), (.24, -.16), (.14, -.62), (.36, -.92), (.70, -.74)])],
        [(1, legs[0]), (1, legs[1]), (1, [(-.18, .36), (-.02, .78), (.18, .78), (.30, .40), (.30, -.40), (.46, -.80), (.80, -.98)]), (1, [(.30, .26), (.54, .52), (.76, .34), (.70, -.08), (.40, -.52), (.04, -.88)])],
        [(0, [(-.88, -.72), (.88, -.72)]), (0, [(-.88, -.26), (-.34, -.26)]), (0, [(.88, -.26), (.34, -.26)]), (1, [(-.34, -.26), (-.54, .10), (-.42, .54), (0, .74), (.42, .54), (.54, .10), (.34, -.26)])],
        [(1, legs[0]), (1, legs[1]), (1, [(-.18, .36), (-.02, .78), (.18, .78), (.30, .40), (.30, -.44), (.44, -.80), (.70, -.76), (.86, -.40)]), (0, [(.62, -.56), (.87, -.36), (.98, -.66)])],
        [(0, [(-.84, -.84), (.84, .84)]), (0, [(.20, .84), (.84, .84), (.84, .20)]), (0, [(-.66, 0), (0, -.66)])],
        [(1, [(-.92, .78), (-.70, .66), (-.58, .28), (-.56, -.40)]), (1, [(-.56, .24), (-.40, .70), (-.14, .72), (0, .28), (.02, -.36), (-.10, -.76), (-.38, -.96)]), (0, c(.40, -.32, .36))],
        [(0, wave(.34)), (0, wave(-.34))],
        [(1, fish), (1, m(fish)), (0, [(-.74, 0), (.74, 0)])],
    ]


def sign(k, n):
    from PIL import Image, ImageDraw
    from parts import way
    f, r = 4 * n, 4 * n * .055
    im = Image.new("L", (f, f))
    d = ImageDraw.Draw(im)
    for soft, q in strokes()[k]:
        q = way(q, 8) if soft else np.array(q, float)
        e = [(f / 2 * (1 + x * .86), f / 2 * (1 - y * .86)) for x, y in q]
        d.line(e, fill=255, width=int(2 * r))
        for x, y in e:
            d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    return np.asarray(im.resize((n, n), Image.LANCZOS), np.float32)[::-1] / 255


def degrees(t):
    """The broad bands of the great sphere: a whole circle in four rows of three signs, each sign with its figures 10, 20 and 30."""
    W_, H_, w = 3.84, .30, 4096
    px = W_ / w
    h = int(round(H_ / px))
    X, Y = np.meshgrid((np.arange(w) + .5) * px, (np.arange(h) + .5) * px)
    part = 1.28
    line = lambda d, r: smooth(r + px * .6, r - px * .6, np.abs(d))
    on = np.zeros_like(X)
    for y, r in ((.016, .0024), (.062, .0014), (.238, .0014), (.284, .0024)):
        on = np.maximum(on, line(Y - y, r))
    for step, l, r in ((part / 30, .020, .0014), (part / 6, .036, .0022)):
        d = (X / step + .5) % 1 - .5
        on = np.maximum(on, line(d * step, r) * (Y < .284) * (Y > .284 - l))
    on = np.maximum(on, ((X / (part / 30)).astype(int) % 2 == 0) * smooth(.0215, .0225, Y) * smooth(.0565, .0555, Y))
    field = smooth(.0632, .0645, Y) * smooth(.2368, .2355, Y)
    rows, n = [], int(round(.118 / px / 2)) * 2
    for row in range(4):
        high = np.zeros_like(X)
        for k in range(3):
            x0 = k * part
            for s, a in (("10", 10), ("20", 20)):
                high = np.maximum(high, write(s, 112, w, h, int((x0 + a / 30 * part) / px), int(h - .150 / px)))
            high = np.maximum(high, write("30", 112, w, h, int((x0 + 28.2 / 30 * part) / px), int(h - .150 / px)))
            i, j = int((x0 + part / 2) / px) - n // 2, int(.150 / px) - n // 2
            high[j:j + n, i:i + n] = np.maximum(high[j:j + n, i:i + n], sign(row * 3 + k, n))
            for c, r0 in ((part / 2, .078), (part / 6, 0), (24.2 / 30 * part, 0)):
                x = X - x0 - c
                d, a = np.hypot(x, Y - .150), np.arctan2(x, Y - .150)
                if r0:
                    high = np.maximum(high, line(d - r0, .0022))
                else:
                    star = .034 * (.36 + .64 * (np.abs((a / TAU * 8) % 1 * 2 - 1)) ** 1.6)
                    high = np.maximum(high, smooth(.0012, -.0012, d - star))
        rows.append(high)
    high, on, field = np.concatenate(rows), np.tile(on, (4, 1)), np.tile(field, (4, 1))
    cloud, mist = noise(4 * h, w, px, .5, .06, 1.3, 61), noise(4 * h, w, px, .08, .006, .9, 62)
<<<<<<< HEAD
    p = np.clip(.82 - .36 * field * (1 - high) - .30 * on * (1 - field) + .04 * cloud, 0, 1)
    dirt = np.clip(.05 + .24 * field * (1 - high) + .86 * on * (1 - field) + .06 * smooth(1, 2, -cloud), 0, .92)
=======
    p = np.clip(.78 - .44 * field * (1 - high) - .30 * on * (1 - field) + .04 * cloud, 0, 1)
    dirt = np.clip(.06 + .42 * field * (1 - high) + .86 * on * (1 - field) + .06 * smooth(1, 2, -cloud), 0, .92)
>>>>>>> origin/main
    c, r, m = metal(p, dirt)
    save(ME, "degrees", c, r + .008 * mist, m, slope(.0034 * high * field - .0016 * on * (1 - field), px), (W_, 4 * H_), t)


def ticks(t):
    """A band of fine lines and stars, without figures, for the small rings round the poles."""
    W_, H_, w = .96, .16, 1280
    px = W_ / w
    h = 208
    X, Y = np.meshgrid((np.arange(w) + .5) * px, (np.arange(h) + .5) * H_ / h)
    line = lambda d, r: smooth(r + px, r - px * .2, np.abs(d))
    on = np.zeros_like(X)
    for y, r in ((.012, .0016), (.044, .0010), (.148, .0016)):
        on = np.maximum(on, line(Y - y, r))
    on = np.maximum(on, line(((X / .032 + .5) % 1 - .5) * .032, .0012) * (Y > .012) * (Y < .044))
    x = (X / .16) % 1 * .16 - .08
    d, a = np.hypot(x, Y - .096), np.arctan2(x, Y - .096)
    on = np.maximum(on, smooth(.0012, -.0012, d - .040 * (.36 + .64 * np.abs((a / TAU * 8) % 1 * 2 - 1) ** 1.6)))
    cutin("ticks", W_, H_, on, t, seed=49)


def discs(t, n=1024, S=.6):
    """Behind each work: a plate of deep green patina with fine circles, and on its back the pierced star net."""
    px = S / n
    x = (np.arange(n, dtype=np.float32) + .5) * px - S / 2
    X, Y = np.meshgrid(x, x)
    d, a = np.hypot(X, Y) / (S / 2), np.arctan2(X, Y)
    cloud, mist = noise(n, n, px, .5, .05, 1.4, 51), noise(n, n, px, .08, .006, .9, 52)
    c = mix(V(.0032, .0115, .0088), V(.0075, .023, .0175), np.clip(.45 + .22 * cloud + .10 * mist, 0, 1))
    save(ME, "green", c, .66 + .05 * mist, 0, slope(.00012 * cloud, px, False), (S, S), t)
    line = np.zeros_like(d)
    for r, w in ((.95, .0045), (.86, .0025), (.62, .0018), (.38, .0018)):
        line = np.maximum(line, smooth(w * 1.5, w * .7, np.abs(d - r)))
    tick = np.abs((a / TAU * 72) % 1 - .5) * TAU / 72 * d
    line = np.maximum(line, smooth(.0040, .0020, tick) * (d > .87) * (d < .945))
    line = line * .75
    save(ME, "patina", mix(c, GOLD * .60, line), .66 + .05 * mist - .30 * line, line, slope(.00012 * cloud + .0003 * line, px), (S, S), t)
<<<<<<< HEAD
    save(ME, "plate", mix(c * .55, GOLD * .60, line), .66 + .05 * mist - .30 * line, line, slope(.00012 * cloud + .0003 * line, 2 * px), (1.24, 1.24), t)
=======
    save(ME, "plate", mix(c, GOLD * .60, line), .66 + .05 * mist - .30 * line, line, slope(.00012 * cloud + .0003 * line, 2 * px), (1.24, 1.24), t)
>>>>>>> origin/main
    body_ = np.zeros_like(d)
    for r, w in ((.94, .060), (.60, .030), (.20, .060)):
        body_ = np.maximum(body_, smooth(w * .5 + .006, w * .5 - .004, np.abs(d - r)))
    off = np.hypot(X, Y - .072) / (S / 2)
    body_ = np.maximum(body_, smooth(.024, .012, np.abs(off - .50)) * (d < .93))
    for k in range(12):
        t0 = k * TAU / 12 + .13
        bend = t0 + .55 * (d - .60) * (1 if k % 2 else -1)
        e = np.abs((a - bend + math.pi) % TAU - math.pi) * d
        wide = np.interp(d, [.58, .66, .88], [.055, .034, .0]) if k % 3 else np.interp(d, [.20, .30, .58], [.050, .030, .020])
        body_ = np.maximum(body_, smooth(.006, -.004, e - wide) * ((d > .59) & (d < .87) if k % 3 else (d > .20) & (d < .92)))
    c, r, m = metal(np.clip(.55 + .05 * cloud, 0, 1), np.full_like(d, .15))
    save(ME, "starnet", mix(V(.010, .034, .026), c, body_), .66 + (r - .66) * body_, body_ * m, slope(.0035 * body_, px), (S, S), t)


def body(p, z, px, cloud, mist, dirt):
    c, r, m = metal(np.clip(p, 0, 1), np.clip(dirt, 0, .9))
    return c, r + .012 * mist, m, slope(z + .00005 * mist, px, True)


def peacocks(t):
    """The front of the sheet of place 9, laid flat from its scan, the gold and the engraved lines a little stronger."""
    c = np.asarray(Image.open(Path(__file__).with_name("peacocks.jpg")).convert("RGB"), np.float32)[::-1] / 255
    c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92).astype(np.float32)
    none = smooth(.012, .002, c.max(2))
    gold = smooth(.06, .20, c[..., 0] - c[..., 2])
    save(ME, "peacocks", mix(np.clip(c * 1.5, 0, .9), V(.020, .032, .026), none), .56 - .22 * gold, .55 * gold, np.zeros((*c.shape[:2], 2), np.float32), (.4576, .2288), t)


def tiles(t):
    n, S = 1024, 1.2
    px = S / n
    x = (np.arange(n, dtype=np.float32) + .5) * px
    X, Y = np.meshgrid(x, x)
    cloud, mist = wrap(n, S, 1.2, .2, 1.5, 21), wrap(n, S, .3, .02, 1.2, 22)
    big = np.sqrt(np.maximum(0, 1 - (((Y / .15) % 1 * 2 - 1) / .55) ** 2))
    z = .0050 * big + .00010 * np.sin(TAU * Y / .0075)
    save(ME, "stand", *body(.18 + .34 * smooth(.3, .9, big) + .07 * cloud, z, px, cloud, mist, .15 + .4 * smooth(.25, 0, big)), (S, S), t)
    k = .10
    r_ = (Y / (k * .866)).astype(int)
    m = round(S / (k * .866) / 2) * 2
    v = (Y / S * m) % 1
    r_ = (Y / S * m).astype(int)
    u = (X / k + .5 * (r_ % 2)) % 1
    d = np.hypot((u - .5) * k, (v - .5) * S / m)
    g, p = turned(d, .041, 1, 1)
    save(ME, "standb", *body(np.where(d < .041, p * .93, .18 + .06 * cloud), g, px, cloud, mist, np.where(d < .041, .05, .30 + .4 * np.exp(-((d - .043) / .005) ** 2))), (S, S), t)
    q = np.abs((X / S * 24) % 1 * 2 - 1)
    rib = np.sqrt(np.maximum(0, 1 - q ** 2))
    save(ME, "standc", *body(.12 + .74 * smooth(.6, 1, rib) + .06 * cloud, .0105 * rib, px, cloud, mist, .10 + .7 * smooth(.6, .1, rib)), (S, S), t)
    save(ME, "cast", *body(.20 + .07 * cloud + .05 * mist, .0007 * cloud + .00025 * mist, px, cloud, mist, .15 + .12 * smooth(0, 2, -cloud)), (S, S), t)
    lay = np.where(wrap(n, S, .4, .1, 1, 25) > 0, X * 60 + Y * 40, X * 65 - Y * 45) / S * 1.2
    # the holders of the small works: dark and quiet, so that the work is the brighter of the two
    save(ME, "hold", *body(.20 + .05 * cloud, .00012 * cloud, px, cloud, mist, .55 + .06 * cloud), (S, S), t)
    # sawn through and left so: coarse lines across, yellower than the wall but not polished
    saw = np.sin(TAU * Y / .024 + .9 * cloud) + .6 * np.sin(TAU * Y / .0080 + 2 * cloud)
    save(ME, "cut", *body(.20 + .06 * saw + .06 * cloud, .00070 * saw, px, cloud, mist, .32), (S, S), t)
    n, S = 512, .6
    px = S / n
    cloud, mist = wrap(n, S, .6, .08, 1.4, 31), wrap(n, S, .1, .006, .8, 32)
    Y = np.meshgrid(np.arange(n) * px, np.arange(n) * px)[1].astype(np.float32)
    save(ME, "bright", *body(.90 + .04 * cloud - .08 * smooth(1.2, 2.2, -cloud), .000005 * np.sin(TAU * Y / .0050), px, cloud, mist * .6, .03 + .10 * smooth(1, 2, -cloud)), (S, S), t)
    save(ME, "worn", *body(.44 + .06 * cloud, .000005 * np.sin(TAU * Y / .0050), px, cloud, mist * .6, .24 + .10 * smooth(.8, 2, -cloud)), (S, S), t)
<<<<<<< HEAD
    # trodden brass, brushed rather than polished: its lines are seen from everywhere, not only where they mirror a lamp
    c, r, k, z = body(.80 + .10 * cloud, .00002 * mist, px, cloud, mist, .05)
    save(ME, "inlay", c, np.clip(r + .16, 0, .60), k * .55, z, (S, S), t)
=======
    save(ME, "inlay", *body(.80 + .10 * cloud, .00002 * mist, px, cloud, mist, .05), (S, S), t)
>>>>>>> origin/main


def fence(t, w=768):
    """Twelve-petalled flowers cut through a plate; the edges of the petals are filed bright."""
    Wd, Hg = .40, .80
    px = Wd / w
    h = w * 2
    x = (np.arange(w, dtype=np.float32) + .5) * px
    X, Y = np.meshgrid(x, (np.arange(h, dtype=np.float32) + .5) * px)
    c0, c1 = (X / .4) % 1 - .5, (Y / .4) % 1 - .5
    d, a = np.hypot(c0, c1) * .4, np.arctan2(c0, c1)
    m = np.abs((a / TAU * 12) % 1 * 2 - 1)
    leaf = .188 * (1 - .10 * m ** 2)
    wall = np.minimum.reduce([d - .056, leaf - .014 - d, (1 - m) * TAU / 24 * d - .0060])
    wall = np.maximum(wall, .040 - np.abs(d) - .012)
    star = .086 - np.hypot(.5 - np.abs(c0), .5 - np.abs(c1)) * .4
    hole = np.maximum(wall, star)
    edge = np.minimum.reduce([Y - .018, Hg - .018 - Y])
    hole = np.minimum(hole, edge)
    mist = noise(h, w, px, .2, .01, 1, 61)
    near = np.exp(-(hole / .0035) ** 2)
    z = .0030 * smooth(0, -.0045, hole)
    c, r, k = metal(np.clip(.14 + .36 * near + .05 * mist, 0, 1), .45 - .25 * near)
    save(ME, "fence", c, r, k, slope(z, px), (Wd, Hg), t, cut=smooth(.0012, -.0012, hole))
<<<<<<< HEAD
    flat(ME, "lampglow", (1, .86, .66), t, glow=(48.1, 39.6, 28.3))
    flat(ME, "channel", (1, .78, .50), t, glow=(0.453, 0.269, 0.106))
=======
    flat(ME, "lampglow", (1, .86, .66), t, glow=(34, 28, 20))
    flat(ME, "channel", (1, .78, .50), t, glow=(.62, .43, .22))
>>>>>>> origin/main


if __name__ == "__main__":
    t = table(ME)
    z = time.time()
    for what in sys.argv[1:] or ["petal0", "petal1", "petal2", "petal3", "cap", "stone", "bands", "degrees", "ticks", "discs", "tiles", "peacocks", "fence"]:
        petal(t, int(what[-1])) if what.startswith("petal") else globals()[what](t)
    print(round(time.time() - z, 1), "s")
