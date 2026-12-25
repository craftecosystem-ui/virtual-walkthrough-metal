import math
import sys
import time

import numpy as np

import paint
from paint import V, Area, flat, keep, mix, noise, ring, save, slope, smooth, table

ME = "bronze"
TAU = 2 * math.pi
DARK, WARM, RUB, FINE = V(.036, .034, .029), V(.125, .094, .058), V(.545, .425, .265), V(.88, .735, .52)


def wrap(n, tile, long, short, beta, seed):
    return noise(n, n, tile / n, long, short, beta, seed)


def floor(t, n=3072, tile=7.2):
    A = Area(n, n, tile / n)
    big, cloud, mist = wrap(n, tile, 7.2, 1.2, 1.4, 1), wrap(n, tile, 2.4, .4, 1.6, 2), wrap(n, tile, .8, .12, 1.4, 3)
    u, v = A.uv()
    g = tile / 6
    rng = np.random.default_rng(5)
    G = rng.standard_normal((6, 6, 4)).astype(np.float32)
    i, j = (u / g).astype(int) % 6, (v / g).astype(int) % 6
    x, y = np.abs((u / g + .5) % 1 - .5) * g, np.abs((v / g + .5) % 1 - .5) * g
    e = np.minimum(x, y)
    joint = smooth(.0042, .0020, e)
    q = G[i, j]
    walk = np.clip(.55 + .22 * big + .16 * cloud + .05 * mist, 0, 1)
    c = mix(V(.062, .049, .035), V(.235, .172, .104), walk * .75)
    c = c * (1 + .09 * q[..., 0])[..., None]
    c = mix(c, V(.080, .078, .064), smooth(.6, 2.0, cloud - .5 * big) * .5)
    c = c * (1 - .82 * joint)[..., None]
    rough = np.clip(.245 - .085 * walk + .022 * cloud + .012 * q[..., 1], .12, .4) + .4 * joint
    h = -.0030 * joint + .00022 * cloud
    s = slope(h, A.px, True) + A.slope("beat", 2.4, .035, 0, (.3, .1)) + A.slope("rub", 1.2, .8, 0, (.1, .6))
    s[..., 0] += q[..., 2] * .0016
    s[..., 1] += q[..., 3] * .0016
    save(ME, "floor", c, rough, 1, s, (tile, tile), t)


def castskin(t, n=1024, tile=1.6):
    A = Area(n, n, tile / n)
    cloud, mist = wrap(n, tile, 1.6, .3, 1.5, 11), wrap(n, tile, .5, .08, 1.3, 12)
    worn = smooth(.3, 1.9, cloud + .4 * mist)
    c = mix(DARK * 1.25, WARM * 1.05, np.clip(.35 + .20 * cloud, 0, 1))
    c = mix(c, RUB * .85, worn * .42)
    save(ME, "cast", c, .50 - .13 * worn + .02 * mist, np.clip(.72 + .28 * worn, 0, 1), A.slope("beat", .8, .10, 0, (.2, .4)) + A.slope("rub", .8, .9) + slope(.0005 * mist, A.px, True), (tile, tile), t)


def stands(t, n=2048):
    W, H = 1.2, 1.2
    A = Area(n, n, W / n)
    u, v = A.uv()
    cloud, mist = wrap(n, W, 1.2, .3, 1.5, 21), wrap(n, W, .4, .07, 1.3, 22)

    def body(h, seed, lift=1.0, burn=None):
        up = np.clip(h / max(float(np.abs(h).max()), 1e-6), 0, 1)
        w = np.clip(np.maximum(.24 + .16 * cloud, burn * (.86 + .14 * cloud)), 0, 1)
        c = mix(mix(DARK, WARM, np.clip(.78 + .22 * cloud, 0, 1.2)), RUB, w)
        c = mix(c, V(.075, .082, .070), smooth(.8, 2.2, -cloud + .3 * mist) * (1 - w) * .6)
        return c, .47 - .17 * w + .02 * mist, np.clip(.70 + .30 * w, 0, 1), slope(h + .0004 * mist, A.px, True) + A.slope("rub", .6, .8, 0, (.4, .2)) + A.slope("beat", 1.2, .05, 0, (.1, .8))

    p = np.abs((v / .10 + .5) % 1 - .5) * .10
    line = np.sqrt(np.maximum(0, 1 - (p / .0042) ** 2))
    q = np.abs((v / .10 + .5) % 1 - .5) * .10
    pair = np.sqrt(np.maximum(0, 1 - ((q - .0115) / .0024) ** 2))
    c, r, m, s = body(.0028 * line + .0014 * pair, 0, burn=np.maximum(line * .55, pair * .40))
    save(ME, "stand", c, r, m, s, (W, H), t)

    L = .20
    h, on = np.zeros((n, n), np.float32), np.zeros((n, n), np.float32)
    done = np.zeros((n, n), bool)
    for row in range(-1, 14):
        y0 = row * L * .25
        x = (u / L + (.5 if row % 2 else 0) + .5) % 1 - .5
        d = np.hypot(x * L, v - y0)
        d2 = np.hypot(x * L, v - y0 - H)
        for D in (d, d2):
            inside = (D < L * .5) & ~done
            k = D / (L * .5)
            w = np.sqrt(np.maximum(0, 1 - ((np.abs(((1 - k) / .27) % 1 - .30)) / .22) ** 2)) * (k > .16)
            h = np.where(inside, .0030 * w, h)
            on = np.where(inside, w * .60, on)
            done |= inside
    c, r, m, s = body(h, 1, burn=on)
    save(ME, "standb", c, r, m, s, (W, H), t)

    k = 30
    x = (u / W * k) % 1 - .5
    rib = np.cos(x * math.pi) ** .7
    c, r, m, s = body(.0065 * rib, 2, burn=smooth(.80, 1.0, rib) * .55)
    save(ME, "standc", c, r, m, s, (W, H), t)


def fence(t, w=2048):
    W, H = 1.20, .87
    px = W / w
    h = int(round(H / px / 4)) * 4
    A = Area(w, h, px)
    u, v = A.uv()
    lines = np.zeros((h, w), np.float32)
    P = ((0, .42), (W, .42))
    for n, ((x, y), l) in enumerate(zip(P, (.1300, .1040))):
        d = np.hypot(u - x, v - y)
        k = np.abs((d / l + .5) % 1 - .5) * l + (d < l * .5) * 1.0
        half = .0108 - .0046 * np.clip(d / W, 0, 1)
        lines = np.maximum(lines, np.clip((half - k) / half, -1, 1))
    frame = np.maximum(np.clip((.015 - v) / .015, -1, 1), np.clip((v - H + .015) / .015, -1, 1))
    lines = np.maximum(lines, frame)
    cut = smooth(-.02 / 1, .02, lines)
    hgt = .0045 * np.sqrt(np.clip(lines, 0, 1))
    m = noise(h, w, px, .4, .05, 1.4, 31)
    burn = np.clip(smooth(.35, .95, lines) * .75 + .08 * m, 0, 1)
    c = mix(DARK * 1.3, FINE * .82, burn)
    save(ME, "fence", c, .42 - .17 * burn, .75 + .25 * burn, slope(hgt, px), (W, H), t, cut=cut)


def rest(t):
    ring(ME, t, "bright", V(.82, .665, .435), V(.34, .245, .145), 1.0, 1024, (.16, .33), (.40, 1.0))
    n, tile = 1024, .5
    A = Area(n, n, tile / n)
    u, v = A.uv()
    m, f = wrap(n, tile, .5, .06, 1.4, 61), wrap(n, tile, .10, .012, 1.2, 62)
    gone = np.clip(smooth(.05, .42, v) + .06 * m, 0, 1)
    c = mix(mix(V(.86, .70, .47), V(.52, .39, .235), np.clip(.30 + .22 * m, 0, 1)), V(.105, .080, .052), gone)
    save(ME, "inlay", c, .34 + .20 * gone + .03 * f, 1 - .35 * gone, slope(.00012 * f, A.px, True) + A.slope("rub", .3, .8), (tile, tile), t)
    n, tile = 1024, .6
    A = Area(n, n, tile / n)
    u, v = A.uv()
    m = wrap(n, tile, .6, .1, 1.3, 41)
    saw = np.cos(TAU * (u * 60 + v * 25)) * .5 + np.cos(TAU * (u * 45 - v * 38.3333) + m * .4) * .35
    save(ME, "cutface", mix(V(.88, .70, .47), V(.60, .44, .26), smooth(.2, 1.8, m) * .6), .27 + .03 * m, 1, slope(.00034 * saw, A.px, True) + A.slope("rub", .3, 1.2), (tile, tile), t)
    n, tile = 1024, 1.2
    A = Area(n, n, tile / n)
    a, b = wrap(n, tile, 1.2, .15, 1.5, 51), wrap(n, tile, .3, .03, 1.2, 52)
    u, v = A.uv()
    vein = np.exp(-np.abs(np.sin(TAU * (v * 2.5 + .16 * a) + .5 * b)) * 5)
    g = np.clip(.78 + .13 * a - .34 * vein, .2, 1.15)
    save(ME, "alabaster", mix(V(.80, .66, .48), V(.55, .38, .22), vein), .34, 0, slope(.0003 * b, A.px, True), (tile, tile), t, glow=(np.clip(g / 1.15, 0, 1), V(12.0, 9.2, 6.2)))
    flat(ME, "lampglow", (1, .86, .66), t, glow=(34, 28, 20))
    flat(ME, "channel", (1, .80, .56), t, glow=(8, 6.4, 4.3))


if __name__ == "__main__":
    t = table(ME)
    z = time.time()
    for what in sys.argv[1:] or ["floor", "castskin", "stands", "fence", "rest"]:
        globals()[what](t)
    print(round(time.time() - z, 1), "s")
