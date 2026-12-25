import json
import math
import os
from pathlib import Path

import numpy as np

from form import Wall
from paint import V, Area, black, wide, flat, mix, ring, save, smooth
from parts import TAU

F = Wall("copper", cap=6.5)
ROW, COURSE, TURN = .205, .90, .056
END = float(F.S[-1])
CAP = F.top - F.s1 + .05
QUARTER = F.round * F.ref / 4
V0, V1 = float(F.q(F.lip)) * F.ref, F.q1 * F.ref
CENTRE = END - .62
BELT = 1.72, 2.52
MIDDLE = 2.12
LIP = .62
GROOVES = (.050, .009), (LIP, .009), (CENTRE - .03, .009)
ROWS = (1.56, 1.63, 2.61, 2.68)
QM = float(F.q(F.y_of_s(MIDDLE))) * F.ref
ROSE, SALMON, BROWN, DARK, VIOLET, GREEN = V(.93, .70, .62), V(.955, .76, .69), V(.80, .56, .47), V(.24, .13, .095), V(.37, .185, .27), V(.135, .36, .285)


# the vessel in the middle: outline from the foot to the rim, metres; ROUND is the radius at which one turn of its picture has true length
BODY = np.array([(0, .006), (.10, .012), (.185, .030), (.27, .070), (.36, .148), (.425, .255), (.450, .370), (.437, .475), (.385, .565), (.300, .630), (.226, .664), (.192, .695), (.197, .735), (.232, .775), (.262, .797), (.270, .808)])
INNER = [(.16, .60), (.176, .66), (.181, .695), (.187, .735), (.223, .778), (.255, .803), (.270, .808)]
ROUND = .36
BEATEN = .66


def outline(points, fine=5):
    from parts import curve
    return curve([tuple(p) for p in points], fine)


def dice(i, j, k):
    h = np.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453
    return (h - np.floor(h)).astype(np.float32)


def dishes(a, s, r, pitch, rim, parts, seed, jig=.22, lines=False, lean=0, vary=False):
    """Blows of the hammer. `vary`: some are two and a half times as wide as others, the small ones lie on the large. Gives the slopes, the lines of first blows and the edges between two blows."""
    i0, piece = np.floor(s / pitch), TAU / parts
    sa, sb, line, total, top, rand = (np.zeros(a.shape, np.float32) for _ in range(6))
    near = (-2, -1, 0, 1, 2) if vary else (-1, 0, 1)
    for di in near:
        i = i0 + di
        rr = np.maximum(np.interp((i + .5) * pitch, F.S, F.Rr), .05)
        n = np.maximum(np.round(piece * rr / pitch), 1)
        x = a / piece * n - (i * TURN * pitch / ROW / piece * n if lines else i * .5 + .3 * dice(i, i * 0, seed + 9))
        for dj in near:
            j = np.floor(x) + dj
            m = np.mod(j, n)
            free = (m > 0) if lines else 1
            dx = (x - j - .5 - (dice(i, m, seed + 1) - .5) * 2 * jig * free) / n * piece * np.maximum(r, .05)
            dy = s - (i + .5 + (dice(i, m, seed + 2) - .5) * 2 * jig * free) * pitch
            wide_ = dice(i, m, seed + 3)
            big = pitch * np.where(free, .58 + .87 * wide_ ** 1.4, .80) if vary else pitch * .80 * (1 + .12 * (wide_ - .5))
            d = np.hypot(dx, dy)
            first = dice(i, m, seed + 7) - (.45 * wide_ if vary else 0)
            on = ((1 - smooth(big * (.88 if vary else .60), big, d)) * np.exp((60 if vary else 8) * np.where((m == 0) & lines, 1.1, first)) + 1e-6).astype(np.float32)
            k = rim * (.80 + .40 * dice(i, m, seed + 4)) / big
            sa += on * (dx * k + (dice(i, m, seed + 5) - .5) * (rim * .25 + lean))
            sb += on * (dy * k + (dice(i, m, seed + 6) - .5) * (rim * .25 + lean))
            line += on * (m == 0)
            total += on
            rand, top = np.where(on > top, smooth(.90, .985, d / big), rand), np.maximum(top, on)
    return sa / total, sb / total, line / total, rand


# calmer marks, by the word "calm" in job.json: rim = slope at the edge of a blow, lean = how far a blow may tilt, soft = how round the ridge between two is, dull = more roughness, small = width of a blow at the lip, large = under the crown
CALM = dict(
    b=dict(rim=.045, lean=.010, soft=15, dull=.08, small=.085, large=.19),
    d=dict(rim=.070, lean=.014, soft=16, dull=.08, small=.120, large=.28),
    f=dict(rim=.070, lean=.012, soft=30, dull=.07, small=.105, large=.25, free=2.6),
    g=dict(rim=.055, lean=.012, soft=30, dull=.07, small=.105, large=.25, free=3.4),
)
JOB = json.loads((Path(__file__).resolve().parent / "job.json").read_text(encoding="utf-8"))
MARKS = CALM.get(os.environ.get("CALM", JOB.get("calm")))


def courses(m):
    """the number of the course at each height: narrow courses at the lip, wide ones under the crown"""
    S = np.linspace(-1, END + 1, 4000)
    w = m["small"] + (m["large"] - m["small"]) * smooth(0, 9, S)
    return S, w, np.r_[0, np.cumsum((S[1] - S[0]) / w[:-1])]


def rounds(a, s, r, m, parts, seed):
    """Even courses of round, shallow blows that overlap like tiles: each course begins .382 of a blow further than the last. Gives the slopes, the line of first blows and how near the edge of a blow is."""
    S, W, U = courses(m)
    i0, piece = np.floor(np.interp(s, S, U)), TAU / parts
    sa, sb, line, total, best, second = (np.zeros(a.shape, np.float32) for _ in range(6))
    for di in (-1, 0, 1):
        i = i0 + di
        mid = np.interp(i + .5, U, S)
        w = np.interp(mid, S, W)
        rr = np.maximum(np.interp(mid, F.S, F.Rr), .05)
        n = np.maximum(np.round(piece * rr / w), 1)
        x = a / piece * n - .382 * i                       # never half: two courses on would lie in one line again, and read as ribs
        turn = np.floor(np.mod(mid * TURN / ROW / piece, 1) * n)
        for dj in (-1, 0, 1):
            j = np.floor(x) + dj
            k = np.mod(j, n)
            loose = m.get("free", 1)
            dx = (x - j - .5 - (dice(i, k, seed + 1) - .5) * .14 * loose) / n * piece * np.maximum(r, .05)
            dy = s - mid - (dice(i, k, seed + 2) - .5) * .10 * loose * w
            d2 = (dx * dx + dy * dy) / (w * w)
            if loose > 1:                                 # each blow has a width of its own, so that they meet in arcs
                d2 = d2 / (.84 + .32 * dice(i, k, seed + 7)) ** 2
            on = np.exp(-m["soft"] * d2 + (1.0 if loose == 1 else 2.0) * dice(i, k, seed + 3)).astype(np.float32)
            h = 2 * m["rim"] * (.85 + .30 * dice(i, k, seed + 4)) / w
            sa += on * (dx * h + (dice(i, k, seed + 5) - .5) * 2 * m["lean"])
            sb += on * (dy * h + (dice(i, k, seed + 6) - .5) * 2 * m["lean"])
            line += on * (k == turn) * (loose == 1)
            total += on
            second = np.where(on > best, best, np.maximum(second, on))
            best = np.maximum(best, on)
    return sa / total, sb / total, line / total, smooth(.55, 1.0, second / best)


def dots(a, s, r, at, step=.050, size=.017):
    k = np.round(TAU / 8 * float(np.interp(at, F.S, F.Rr)) / step)
    x = np.mod(a / (TAU / 8) * k, 1) - .5
    dx, dy = x / k * TAU / 8 * r, s - at
    d = np.hypot(dx, dy)
    on = 1 - smooth(size * .75, size, d)
    return dx / size * .42 * on, dy / size * .42 * on, on


def fold(a, s, seed):
    p = np.random.default_rng(seed).uniform(0, TAU, 12)
    out = sum(np.sin(4 * k * a + p[k] + .55 * k * np.sin(s * (.35 + .13 * k) + p[k + 5])) / k for k in range(1, 6))
    return (out / 3.2).astype(np.float32)


def sheet(a, s, r, m, f):
    burnt = smooth(BELT[0] - .02, BELT[0] + .02, s) * (1 - smooth(BELT[1] - .02, BELT[1] + .02, s))
    above = s > (BELT[0] + BELT[1]) / 2
    if above.any():
        wa, wb, line, rand = dishes(a, s, r, ROW, .068, 4, 20, .16, lines=True, lean=.046, vary=True)
        fa, fb, _, _ = dishes(a, s, r, .034, .016, 8, 40)
    else:
        wa, wb, line, rand = dishes(a, s, r, .150, .058, 8, 60, lean=.042, vary=True)
        line = line * 0
        fa, fb, _, _ = dishes(a, s, r, .044, .012, 8, 80)
    if MARKS:
        wa, wb, line, rand = rounds(a, s, r, MARKS, 4 if above.any() else 8, 20)
        fa, fb, line, rand = fa * .35, fb * .35, line if above.any() else line * 0, rand * .35
    way = s / CENTRE + .035 * fold(a, s, 3) + .05 * (m[..., 1] - .5)
    c = mix(ROSE, SALMON, smooth(.10, .26, way) * (1 - smooth(.30, .44, way)))
    c = mix(c, BROWN, smooth(.44, .64, way) * .55)
    c = mix(c, VIOLET, smooth(.68, .86, way) * .80)
    c = mix(c, DARK, smooth(.80, .97, way) * .70)
    old = smooth(.68, .86, m[..., 1] * .72 + f[..., 1] * .28) * (1 - burnt)
    low = (1 - smooth(.0, BELT[0], s)) * .30
    c = mix(c, DARK, np.maximum(old * .20, low * .3))
    rand = rand * (1 - burnt)
    c = mix(c, DARK, rand * .30)
    old = old * (s > BELT[1])                             # below the belt a rougher stain shows as a pale fleck
    rough = .13 + .09 * old + .02 * f[..., 0] + .10 * low + .08 * rand
    if MARKS:
        rough = rough + MARKS["dull"]
    first = smooth(CENTRE - .04, CENTRE + .02, s)
    bright = np.maximum(smooth(.5, .9, line) * (s > BELT[1] + .1), first)
    c = mix(c, V(.985, .74, .62), np.maximum(bright * .75, burnt * .85))
    rough = rough + (.11 - rough) * np.maximum(bright * .85, burnt * .8)
    soft_ = (1 - .93 * burnt) * (1 - first)
    sa, sb = (wa + fa * (1 - .8 * bright)) * soft_, (wb + fb * (1 - .8 * bright)) * soft_
    for at in ROWS:
        da, db, on = dots(a, s, r, at)
        sa, sb = sa * (1 - on) + da, sb * (1 - on) + db
        c = mix(c, DARK, on * .25)
    lip = 1 - smooth(LIP - .03, LIP + .03, s)
    if lip.any():
        la, lb, _, edge = rounds(a, s, r, MARKS, 8, 100) if MARKS else dishes(a, s, r, .150, .070, 8, 100, lean=.070, vary=True)
        edge = edge * (.35 if MARKS else 1)
        c = mix(c, mix(V(.965, .66, .55), V(.93, .60, .485), f[..., 1]), lip)
        c = mix(c, DARK, edge * lip * .45)
        rough = rough + (.13 + (MARKS["dull"] if MARKS else 0) + .03 * f[..., 0] + .10 * edge - rough) * lip
        rough = rough * (1 + .25 * (1 - smooth(.14, .19, s)))
        sa, sb = sa + (la - sa) * lip, sb + (lb - sb) * lip
    crust = np.zeros(s.shape, np.float32)
    for at, half in GROOVES:
        e = (s - at) / half
        in_ = np.abs(e) < 1
        sa, sb = np.where(in_, sa * .3, sa), np.where(in_, np.sin(np.pi * e) * .55, sb)
        c = mix(c, DARK, in_ * .75)
        rough = np.where(in_, .42, rough)
        ragged = .30 * m[..., 2] + .45 * f[..., 1] + .45 * f[..., 0]
        crust = np.maximum(crust, (np.abs(e + .5 * (f[..., 2] - .5)) < 2.1 * (ragged - .42)) * (ragged > .56))
    c = mix(c, mix(V(.035, .150, .140), V(.075, .270, .245), f[..., 0]), crust * .92)
    rough = np.where(crust > 0, .72, rough)
    return c, rough, 1 - .85 * crust, np.stack([sa, sb], -1).astype(np.float32)


def spots(h, w, px, seed=1):
    f = lambda long, short, b, k: np.clip(wide(h, w, px, long, short, b, seed + k, wrap=True) * .22 + .5, 0, 1)
    x = np.arange(w) * px
    rng = np.random.default_rng(seed + 2)
    drip = np.zeros(w)
    for at, size, much in zip(rng.uniform(0, w * px, 16), rng.uniform(.05, .22, 16), rng.uniform(.4, 1, 16)):
        d = np.abs((x - at + w * px / 2) % (w * px) - w * px / 2)
        drip = np.maximum(drip, much * np.exp(-(d / size) ** 2))
    return np.dstack([f(5, .3, 1.0, 0), f(QUARTER, .35, 1.25, 1), np.clip(drip[None] * (.55 + .9 * f(2, .12, .9, 3)), 0, 1)]).astype(np.float32)


def wall(t, name, size, v0, v1, seed, n=4096):
    px = size / n
    h = int(round((v1 - v0) / px))
    A = Area(n, h, px)
    out = [np.empty((h, n, 3), np.float32), np.empty((h, n), np.float32), np.empty((h, n), np.float32), np.empty((h, n, 2), np.float32)]
    m, f = spots(h, n, px, seed), A.stain(QUARTER / 12, 0, (.3, .6), (0, 1, 2))
    a = F.angle((np.arange(n) + .5) * px / F.ref)
    for i in range(0, h, 256):
        v = v0 + (np.arange(i, min(h, i + 256)) + .5) * px
        y = F.y_of_q(v / F.ref)
        q = np.meshgrid(a, F.s(y))
        r = np.repeat(F.r(y)[:, None], n, 1)
        for o, k in zip(out, sheet(*q, r, m[i:i + 256], f[i:i + 256])):
            o[i:i + 256] = k
    save("copper", name, out[0], out[1], out[2], out[3] + A.slope("rub", QUARTER / 12, .18), (size, h * px), t)


def cap(t, n=4096):
    size = 2 * CAP
    px = size / n
    A = Area(n, n, px)
    m, f = spots(n, n, px, 11), A.stain(QUARTER / 12, 0, (.3, .6), (0, 1, 2))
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
    save("copper", "cap", c, rough, metal, sl, (size, size), t)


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
    c = mix(V(.018, .016, .015), V(.042, .036, .033), m[..., 1])
    c = mix(c, V(.095, .066, .054), dent * .55)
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
    h, w = 1024, 512
    px = .40 / w
    A = Area(w, h, px)
    X, Y = A.uv()
    hole = np.full((h, w), 1e9, np.float32)
    for i in range(-1, 17):
        for j in range(-1, 9):
            hole = np.minimum(hole, np.hypot(X - (j + .5 * (i % 2)) * .05, Y - (i + .5) * .05) - .0155)
    rim = np.clip(hole / .006, 0, 1)
    m = A.stain(.4, 0, (.1, .6))
    edge = np.stack(np.gradient(np.minimum(hole, .006), px)[::-1], -1) * .5
    save("copper", "fence", mix(V(.62, .32, .22), V(.18, .085, .06), smooth(.3, .9, m[..., 1])), .28 + .12 * m[..., 0], 1, edge + A.slope("rub", .4, .6), (.40, .80), t, cut=smooth(0, .0012, hole))
    flat("copper", "lampglow", (1, .7, .4), t, glow=(12, 8, 4.4))
    flat("copper", "trough", (1, .8, .6), t, glow=(3.0, 2.5, 2.0))


def blows(a, s, r, S, R, pitch, last, seed):
    """Clean rows of blows on the vessel up to the row `last`: slopes, how far each point lies from the middle of its blow, a number for each blow, and where the sheet is beaten."""
    best = np.full(a.shape, -1, np.float32)
    sa, sb, far, rand = (np.zeros(a.shape, np.float32) for _ in range(4))
    i0 = np.floor(s / pitch)
    for di in (-1, 0, 1):
        i = i0 + di
        rr = np.maximum(np.interp((i + .5) * pitch, S, R), .05)
        n = np.round(TAU * rr / pitch * 1.04)
        x = a / TAU * n - .5 * (i % 2)
        for dj in (-1, 0, 1):
            j = np.floor(x) + dj
            m = np.mod(j, n)
            dx = (x - j - .5 - (dice(i, m, seed + 1) - .5) * .20) / n * TAU * r
            dy = s - (i + .5 + (dice(i, m, seed + 2) - .5) * .18) * pitch
            big = pitch * (.70 + .10 * dice(i, m, seed + 3))
            d = np.hypot(dx, dy) / big
            key = np.where((d < 1) & (i >= 0) & (i <= last), 1.5 - d * .9 + .5 * dice(i, m, seed + 4), -1)
            on = key > best
            k = .20 * (.8 + .4 * dice(i, m, seed + 5))
            sa = np.where(on, dx / big * k + (dice(i, m, seed + 6) - .5) * .11, sa)
            sb = np.where(on, dy / big * k + (dice(i, m, seed + 7) - .5) * .11, sb)
            far, rand, best = np.where(on, d, far), np.where(on, dice(i, m, seed + 8), rand), np.maximum(best, key)
    return sa, sb, far, rand, best > 0


def vessel(t, w=4096, pitch=.040):
    p = outline(BODY[2:])
    S = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    px = TAU * ROUND / w
    h = int(round(S[-1] / px))
    s, a = np.meshgrid((np.arange(h) + .5) * S[-1] / h, (np.arange(w) + .5) / w * TAU, indexing="ij")
    r = np.interp(s, S, p[:, 0]).astype(np.float32)
    last = math.floor(S[np.argmax(p[:, 1] > BEATEN * BODY[-1, 1])] / pitch) - 1
    sa, sb, far, rand, on = blows(a, s, r, S, p[:, 0], pitch, last, 210)
    q = lambda long, short, b, seed: np.clip(wide(h, w, px, long, short, b, seed, wrap=True) * .22 + .5, 0, 1).astype(np.float32)
    big, mid, fine = q(1.2, .06, 1.6, 221), q(.45, .02, 1.5, 222), q(.03, .002, .6, 223)
    # fire on the sheet that has not been beaten yet: dull, dark scale, red oxide and salmon where the scale came off
    fire = mix(V(.30, .105, .065), V(.050, .028, .030), smooth(.30, .72, big))
    fire = mix(fire, V(.16, .055, .085), smooth(.50, .85, mid) * .6)
    fire = mix(fire, V(.40, .085, .035), smooth(.48, .16, .5 * mid + .5 * big) * .7)
    fire = fire * (.86 + .28 * fine)[..., None]
    bright = mix(V(.955, .640, .520), V(.93, .56, .43), rand)
    bright = mix(bright, V(.42, .17, .11), smooth(.88, 1.0, far) * .55)
    c = mix(fire, bright, on * 1.0)
    rough = np.where(on, .22 + .07 * rand + .10 * smooth(.88, 1.0, far) + .03 * fine, .50 + .16 * mid)
    A = Area(w, h, px)
    still = (1 - on)[..., None]
    sl = np.stack([sa, sb], -1) * on[..., None] + wave(mid, px) * .0015 * still
    save("copper", "vessel", c, rough, np.where(on, 1, .60 + .25 * smooth(.6, .3, big)), sl + A.slope("rub", TAU * ROUND / 4, .3), (TAU * ROUND, float(S[-1])), t)


def wave(h, px):
    return np.stack([(np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px), np.gradient(h, px, axis=0)], -1)


def wood(t):
    w, h, px = 2048, 512, TAU * .45 / 2048
    x, y = np.arange(w), np.arange(h)[:, None]
    warp = wide(h, w, px, .8, .08, 1.2, 301, wrap=True) * 5
    line = lambda long, short, seed: wide(1, w, px, long, short, .6, seed, wrap=True)[0]
    at = lambda k: np.interp(np.mod(x + warp, w), x, k).astype(np.float32)
    grain, crack = np.clip(at(line(.10, .004, 302)) * .22 + .5, 0, 1), smooth(1.75, 2.4, at(line(.20, .010, 303)))
    m = np.clip(wide(h, w, px, .5, .05, 1.0, 304, wrap=True) * .22 + .5, 0, 1)
    c = mix(mix(V(.105, .055, .030), V(.235, .140, .078), grain), V(.07, .040, .026), smooth(.45, .8, m) * .6)
    c = mix(c, V(.010, .006, .004), crack * .9)
    save("copper", "wood", c, .62 + .16 * grain, 0, wave(grain * .0006 - crack * .0025, px), (TAU * .45, h * px), t)
    n, px = 1024, 1 / 1024
    X, Y = np.meshgrid((np.arange(n) + .5) * px, (np.arange(n) + .5) * px)
    X, Y = X - np.round(X), Y - np.round(Y)
    warp = wide(n, n, px, .5, .06, 1.2, 305, wrap=True)
    q, a = np.hypot(X, Y) + .006 * warp, np.arctan2(X, Y)
    ringed = .5 + .5 * np.sin(TAU * q / .0115 + 1.2 * np.sin(q * 60))
    split = sum(smooth(.006 * k, .001, np.abs(np.sin(a - b + .018 * warp)) * q) * (np.cos(a - b) > 0) * smooth(.06, .14, q) for b, k in ((.4, 1.0), (1.9, .6), (3.3, .8), (4.4, .5), (5.5, .9)))
    split = np.clip(split, 0, 1)
    m = np.clip(wide(n, n, px, .4, .02, 1.0, 306, wrap=True) * .22 + .5, 0, 1)
    c = mix(mix(V(.15, .085, .048), V(.29, .180, .105), ringed * .42 + .5 * m), V(.06, .036, .024), smooth(.5, .85, m) * .6)
    save("copper", "woodend", mix(c, V(.010, .006, .004), split * .9), .66 + .12 * m, 0, wave(ringed * .0005 + m * .002 - split * .003, px), (1, 1), t)


def paint():
    from greats import greats
    t = {}
    greats(t)
    wall(t, "low", QUARTER / 2, V0, QM, 31)
    wall(t, "wall", QUARTER, QM, V1, 1)
    cap(t)
    floor(t)
    small(t)
    vessel(t)
    wood(t)
    ring("copper", t, "steel", "iron", (.10, .085, .075), .3, 512, (.24, .48))
