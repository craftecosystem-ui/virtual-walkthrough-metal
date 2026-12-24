import math

import numpy as np

from form import Wall
from paint import V, Area, black, wide, flat, mix, ring, save, smooth
from parts import TAU

F = Wall("copper", cap=6.5)
ROW, WIDE, TURN = .150, .185, .034
END = float(F.S[-1])
CAP = F.top - F.s1 + .05
QUARTER = F.round * F.ref / 4
V0, V1 = float(F.q(F.lip)) * F.ref, F.q1 * F.ref
CENTRE = END - .62
ROSE, SALMON, BROWN, DARK, VIOLET, GREEN = V(.92, .62, .52), V(.95, .71, .62), V(.58, .33, .22), V(.24, .13, .095), V(.37, .185, .27), V(.135, .36, .285)


def dice(i, j, k):
    h = np.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453
    return (h - np.floor(h)).astype(np.float32)


def blows(a, s, r):
    i0, quarter = np.floor(s / ROW), TAU / 4
    marks = []
    for di in (-1, 0, 1):
        i = i0 + di
        rr = np.maximum(np.interp((i + .5) * ROW, F.S, F.Rr), .05)
        n = np.maximum(np.round(quarter * rr / WIDE), 1)
        x = (a / quarter) * n - i * TURN / quarter * n
        for dj in (-1, 0, 1):
            j = np.floor(x) + dj
            m = np.mod(j, n)
            cx = j + .5 + (dice(i, m, 1) - .5) * .50 * (m > 0)
            cy = i + .5 + (dice(i, m, 2) - .5) * .42 * (m > 0)
            dx, dy = (x - cx) / n * quarter * np.maximum(r, .05), s - cy * ROW
            deep = .75 + .55 * dice(i, m, 3)
            sa = dx * deep * 1.35 + (dice(i, m, 4) - .5) * .036
            sb = dy * deep * 1.35 + (dice(i, m, 5) - .5) * .036
            marks.append([v.astype(np.float32) for v in (dx * dx + dy * dy - .0022 * dice(i, m, 7), sa, sb, dice(i, m, 6), (m == 0) * 1.0)])
    low = np.minimum.reduce([q[0] for q in marks])
    total, out = np.zeros(a.shape, np.float32), [np.zeros(a.shape, np.float32) for _ in range(4)]
    for d, *v in marks:
        w = np.exp(-(d - low) / .0016)
        total += w
        for o, k in zip(out, v):
            o += w * k
    return [o / total for o in out]


def fold(a, s, seed):
    p = np.random.default_rng(seed).uniform(0, TAU, 12)
    out = sum(np.sin(4 * k * a + p[k] + .55 * k * np.sin(s * (.35 + .13 * k) + p[k + 5])) / k for k in range(1, 6))
    return (out / 3.2).astype(np.float32)


def sheet(a, s, r, m, f):
    sa, sb, own, line = blows(a, s, r)
    way = s / CENTRE + .035 * fold(a, s, 3) + .05 * (m[..., 1] - .5)
    c = mix(ROSE, SALMON, smooth(.08, .26, way) * (1 - smooth(.30, .44, way)))
    c = mix(c, BROWN, smooth(.44, .64, way) * .85)
    c = mix(c, VIOLET, smooth(.62, .80, way) * .92)
    c = mix(c, DARK, smooth(.80, .97, way) * .70)
    c = c * (.93 + .12 * own)[..., None]
    old = smooth(.52, .98, m[..., 1] * .72 + f[..., 1] * .28)
    c = mix(c, DARK, old * .45)
    rough = .19 + .13 * own + .16 * old + .05 * f[..., 0]
    first = smooth(CENTRE - .04, CENTRE + .02, s)
    bright = np.maximum(smooth(.55, .80, line), first)
    c = mix(c, V(.985, .70, .56), bright * .92)
    rough = rough + (.105 - rough) * bright * .9
    runs = m[..., 2]
    low = np.exp(-s / (.16 + 1.15 * runs))
    wet = smooth(.40, .78, low * (.30 + .55 * f[..., 1] + .45 * f[..., 0])) * (.35 + .65 * f[..., 2]) * (1 - bright)
    c = mix(c, mix(V(.075, .11, .080), V(.19, .37, .30), smooth(.25, .75, f[..., 0] * .5 + f[..., 2] * .5)), wet * .85)
    rough = rough + (.72 - rough) * wet
    return c, rough, 1 - .85 * wet, np.stack([sa * (1 - first), sb * (1 - first)], -1)


def spots(h, w, px, seed=1):
    f = lambda long, short, b, k: np.clip(wide(h, w, px, long, short, b, seed + k, wrap=True) * .22 + .5, 0, 1)
    x = np.arange(w) * px
    rng = np.random.default_rng(seed + 2)
    drip = np.zeros(w)
    for at, size, much in zip(rng.uniform(0, w * px, 16), rng.uniform(.05, .22, 16), rng.uniform(.4, 1, 16)):
        d = np.abs((x - at + w * px / 2) % (w * px) - w * px / 2)
        drip = np.maximum(drip, much * np.exp(-(d / size) ** 2))
    return np.dstack([f(5, .3, 1.0, 0), f(QUARTER, .35, 1.25, 1), np.clip(drip[None] * (.55 + .9 * f(2, .12, .9, 3)), 0, 1)]).astype(np.float32)


def wall(t, n=4096):
    px = QUARTER / n
    h = int(round((V1 - V0) / px))
    A = Area(n, h, px)
    out = [np.empty((h, n, 3), np.float32), np.empty((h, n), np.float32), np.empty((h, n), np.float32), np.empty((h, n, 2), np.float32)]
    m, f = spots(h, n, px), A.stain(QUARTER / 11, 0, (.3, .6), (0, 1, 2))
    a = F.angle((np.arange(n) + .5) * px / F.ref)
    for i in range(0, h, 256):
        v = V0 + (np.arange(i, min(h, i + 256)) + .5) * px
        y = F.y_of_q(v / F.ref)
        q = np.meshgrid(a, F.s(y))
        r = np.repeat(F.r(y)[:, None], n, 1)
        for o, k in zip(out, sheet(*q, r, m[i:i + 256], f[i:i + 256])):
            o[i:i + 256] = k
    fine = A.slope("beat", QUARTER / 7, .22) + A.slope("rub", QUARTER / 12, .5)
    save("copper", "wall", out[0], out[1], out[2], out[3] + fine, (QUARTER, h * px), t)
    return h * px


def cap(t, n=4096):
    size = 2 * CAP
    px = size / n
    A = Area(n, n, px)
    m, f = spots(n, n, px, 11), A.stain(QUARTER / 11, 0, (.3, .6), (0, 1, 2))
    c, rough, metal, sl = np.empty((n, n, 3), np.float32), np.empty((n, n), np.float32), np.empty((n, n), np.float32), np.empty((n, n, 2), np.float32)
    x = (np.arange(n) + .5) * px - CAP
    for i in range(0, n, 256):
        X, Y = np.meshgrid(x, x[i:i + 256])
        q = np.hypot(X, Y)
        a = np.arctan2(-X, Y) % TAU
        s = np.minimum(F.top - q, END)
        r = np.interp(s, F.S, F.Rr)
        k = sheet(a, s, r, m[i:i + 256], f[i:i + 256])
        c[i:i + 256], rough[i:i + 256], metal[i:i + 256] = k[:3]
        ca, sa = np.cos(a), np.sin(a)
        ga, gs = k[3][..., 0], k[3][..., 1]
        sl[i:i + 256] = np.stack([-ga * ca + gs * sa, -ga * sa - gs * ca], -1)
    save("copper", "cap", c, rough, metal, sl + A.slope("beat", QUARTER / 7, .22), (size, size), t)


def floor(t, n=3072):
    R = F.floor_r + .05
    px = R / n
    A = Area(n, n, px)
    m, f = A.stain(4.2), A.stain(1.1, 0, (.3, .7))
    X, Y = A.uv()
    q, a = np.hypot(X, Y), np.arctan2(X, Y)
    row = .16
    i = np.floor(q / row)
    k = np.maximum(np.round(TAU / 4 * (i + .5) * row / .185), 1)
    x = a / (TAU / 4) * k
    j = np.floor(x)
    dx, dy = (x - j - .5) / k * TAU / 4 * q, q - (i + .5) * row
    d = np.hypot(dx, dy)
    dent = 1 - smooth(.045, .062, d)
    third = TAU / 12
    to = np.mod(1.15 * np.log(np.maximum((i + .5) * row, .1) / 1.6), third)
    line = sum((j == np.mod(np.floor((to + e * third) / (TAU / 4) * k), k)) * 1.0 for e in range(3)) * (q > 1.62)
    c = mix(V(.020, .015, .013), V(.050, .032, .025), m[..., 1])
    c = mix(c, V(.115, .058, .040), dent * .55)
    c = mix(c, V(.90, .50, .37), dent * line)
    rough = .42 + .10 * f[..., 0] - .10 * dent
    s = np.where(d < .055, d / .55, 0) * dent
    u = np.maximum(d, 1e-6)
    ga, gq = s * dx / u, s * dy / u
    ca, sa = np.cos(a), np.sin(a)
    save("copper", "floor", c, rough, .25 + .75 * dent * line, np.stack([ga * ca + gq * sa, -ga * sa + gq * ca], -1) + A.slope("beat", 2.4, .10), (R, R), t)


def small(t):
    ring("copper", t, "ring", (.955, .60, .47), (.26, .12, .08))
    for name, k in (("stand", 1), ("standb", 2), ("standc", 3)):
        n = 1024
        A = Area(n, n, 1.2 / n)
        m = A.stain(1.2, 0, (.2 * k, .3))
        c = mix(V(.62, .30, .20), V(.17, .075, .05), smooth(.25, .85, m[..., 1]))
        save("copper", name, c, .24 + .16 * m[..., 0], 1, A.slope("plan", 1.2, 1.1, 0, (.3 * k, 0)) + A.slope("rub", .6, .6), (1.2, 1.2), t)
    black("copper", t, "iron")
    flat("copper", "lampglow", (1, .7, .4), t, glow=(12, 8, 4.4))


def paint():
    t = {}
    high = wall(t)
    cap(t)
    floor(t)
    small(t)
    return high
