import math

import numpy as np
from scipy.ndimage import gaussian_filter

from base import LOW, NIGHT, REF, TIP, V0, WIDE, drop, place
from ground import clip, leaf, line, spiral, turned_
from lay import Lay
from paint import V, mix, save, smooth
from parts import TAU

PI = math.pi
COLS, ROWS, PW, PH = 6, 2, 1.70, 4.86
TECH = ("granulation", "repousse", "filigree", "open work")


def corner(j):
    return (j % COLS + .5) * PW, (j // COLS) * PH - LOW + .06


def outline(grow=0.0):
    t = np.linspace(0, TAU, 73)
    w, v = drop(np.minimum(t, TAU - t), LOW - grow, TIP + grow * 2, WIDE + grow)
    return np.stack([np.where(t > PI, -1, 1) * w, v], 1)


def half(v):
    t = np.linspace(0, PI, 400)
    w, y = drop(t)
    return float(np.interp(v, y[::-1], w[::-1]))


def disc(r, n=33):
    t = np.linspace(0, TAU, n)
    return np.stack([r * np.sin(t), r * np.cos(t)], 1)


def flower(s, u, x, y, r, n, high=.018):
    for i in range(n):
        s.leaf(u(turned_(leaf(r * .80, r * 2.1 / n), TAU * i / n, (x + r * .2 * math.sin(TAU * i / n), y + r * .2 * math.cos(TAU * i / n)))), high, r * .10)


def grains(s, u, kind):
    dot = lambda x, y, r: s.grain(*u([[x, y]])[0], r)
    if kind == 0:
        for i in range(2600):
            r, a = .0360 * math.sqrt(i + .5), i * 2.399963
            x, y = r * math.sin(a), 1.90 + r * math.cos(a) * 1.55
            if LOW < y < TIP and abs(x) < half(y) - .07:
                dot(x, y, .0085 + .0060 * min(1, r / 1.2))
        flower(s, u, 0, 1.90, .15, 12, .012)
    elif kind == 1:
        g = .0125
        for j, y in enumerate(np.arange(LOW + .22, TIP - .35, .255)):
            w = half(y) - .07
            s.wire(u(line((-w, y), (w, y))), .0055, .018)
            for i in range(-6, 7):
                x = (i + .5 * (j % 2)) * .180
                for m in range(6):
                    for h in range(6 - m):
                        p, v = x + (h - (5 - m) / 2) * g * 2.05, y - .020 - m * g * 1.78
                        if abs(p) < half(v) - .075:
                            dot(p, v, g)
                if abs(x + .09) < w - .03:
                    dot(x + .09, y - .125, .0105)
    else:
        for j, y in enumerate(np.arange(LOW + .28, TIP - .5, .40)):
            n = max(1, int(half(y) / .23))
            for i in range(n):
                x = (i - (n - 1) / 2) * .40
                r = .125 if n > 1 else min(.125, half(y) * .55)
                for m, k in ((0, 0), (6, .36), (12, .70), (18, 1.04)):
                    for h in range(max(1, m)):
                        a = TAU * h / max(1, m)
                        dot(x + r * k * math.sin(a), y + r * k * math.cos(a), r * (.19 if m == 0 else .15))
                s.wire(u(disc(r * 1.32) + [x, y]), .0062)
        s.row(u(outline(-.13)), .0125, close=True)


def raised(s, u, kind):
    if kind == 0:
        s.wire(u(line((0, LOW + .1), (0, 3.35))), .020)
        for e in (-1, 1):
            for y, l, a in ((1.0, .68, 1.05), (1.45, .78, .85), (2.05, .70, .70), (2.60, .56, .55)):
                s.leaf(u(turned_(leaf(l, l * .20), e * a, (0, y - .15))), .030, .055)
        flower(s, u, 0, 3.42, .40, 12, .030)
        s.leaf(u(disc(.11) + [0, 3.42]), .045, .09)
        s.leaf(u(leaf(.72, .10) + [0, 3.92]), .025, .05)
    elif kind == 1:
        for j in range(15, -1, -1):
            y = LOW + .02 + j * .29
            n = 5
            for i in range(-n, n + 1):
                x = (i + .5 * (j % 2)) * .30
                s.h *= 1
                s.leaf(u(turned_(leaf(.44, .155), PI, (x, y + .44))), .012 + .0022 * (15 - j), .10)
                s.wire(u(line((x, y + .40), (x, y + .10))), .005, base=.014 + .0022 * (15 - j))
    else:
        for r, n, g in ((.62, 16, .020), (.40, 10, .034)):
            flower(s, u, 0, 1.62, r, n, g)
        s.leaf(u(disc(.15) + [0, 1.62]), .055, .13)
        for i, y in enumerate((2.45, 2.95, 3.40, 3.80, 4.14)):
            k = 1 - .15 * i
            for e in (-1, 0, 1):
                s.leaf(u(turned_(leaf(.42 * k, .13 * k), e * .75, (e * .05, y))), .026, .05)


def filigree(s, u, kind, twist=.030):
    if kind == 0:
        s.wire(u(line((0, LOW + .05), (0, TIP - .3))), .014, .04)
        for y in np.linspace(LOW + .45, TIP - 1.0, 9):
            w = (half(y) - .10) * .47
            for e in (-1, 1):
                s.wire(u(np.concatenate([line((0, y - w * 1.3)), spiral(e * (w + .03), y, w, 2.4, e, PI if e > 0 else 0.0, 60)])), .0085, twist)
                s.grain(*u([[e * (w + .03), y]])[0], .020)
                if w > .16:
                    s.wire(u(spiral(e * (w * 1.05), y + w * .98, w * .30, 1.6, -e, 0, 30)), .0065, twist)
    elif kind == 1:
        for j, y in enumerate(np.arange(LOW + .10, TIP - .35, .235)):
            for i in range(-3, 4):
                x = (i + .5 * (j % 2)) * .31
                if abs(x) < half(y + .1) + .1:
                    s.wire(u(np.stack([x + .150 * np.cos(np.linspace(-.35, PI + .35, 20)), y + .02 + .200 * np.sin(np.linspace(-.35, PI + .35, 20))], 1)), .0085, twist)
                    s.wire(u(spiral(x, y + .08, .078, 1.8, 1, 0, 30)), .0065, twist)
                    s.grain(*u([[x, y + .08]])[0], .016)
    else:
        for i, g in enumerate((.10, .235, .37, .505, .64)):
            k = 1 - g / WIDE
            P = outline() * [k, k ** .55] + [0, 1.72 * (1 - k ** .55)]
            s.wire(u(P), .0115, .034)
            if i < 4:
                m = [30, 24, 18, 12][i]
                k2 = 1 - (g + .067) / WIDE
                Q = outline() * [k2, k2 ** .55] + [0, 1.72 * (1 - k2 ** .55)]
                l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
                for h in range(m):
                    p = [np.interp((h + .5) / m * l[-1], l, Q[:, c]) for c in (0, 1)]
                    s.wire(u(spiral(p[0], p[1], .054, 1.6, 1 if h % 2 else -1, h, 26)), .0062, twist)
        s.grain(*u([[0, 1.72]])[0], .05)


def pierced(s, u, kind):
    if kind == 0:
        for j, y in enumerate(np.arange(LOW + .1, TIP, .36)):
            for i in range(-3, 4):
                x = (i + .5 * (j % 2)) * .416
                for k in range(3):
                    a = k * PI / 3
                    d = line((-.24 * math.cos(a), -.24 * math.sin(a)), (.24 * math.cos(a), .24 * math.sin(a))) + [x, y]
                    s.wire(u(d), .017)
                flower(s, u, x, y, .125, 6, .010)
    elif kind == 1:
        s.wire(u(line((0, LOW), (0, TIP - .1))), .026)
        for i, y in enumerate(np.linspace(LOW + .35, TIP - .9, 11)):
            e = 1 if i % 2 else -1
            w = half(y) - .06
            a = np.linspace(0, 1, 16)
            s.wire(u(np.stack([e * w * np.sin(a * PI * .62) * .92, y - .30 + .62 * a + .0 * a], 1)), .018)
            for b, l in ((.35, .30), (.75, .34)):
                s.leaf(u(turned_(leaf(l * (.4 + w), .105 * (.4 + w)), e * (.2 + b), (e * w * b * .86, y - .28 + .62 * b * .8))), .012, .03)
                s.leaf(u(turned_(leaf(l * (.4 + w), .095 * (.4 + w)), e * (1.9 + b * .3), (e * w * b * .86, y - .28 + .62 * b * .8))), .012, .03)
    else:
        for k in (.86, .64, .42, .22):
            s.wire(u(outline() * [k, k ** .7] + [0, 1.72 * (1 - k ** .7)]), .020)
        for i in range(28):
            a = TAU * i / 28
            s.wire(u(line((.12 * math.sin(a), 1.72 + .12 * math.cos(a)), (1.2 * math.sin(a), 1.72 + 3.9 * math.cos(a) * (1 if math.cos(a) > 0 else .4)))), .011)
        flower(s, u, 0, 1.72, .22, 10, .016)


def paint(t, fine=1.0):
    s = Lay(COLS * PW, ROWS * PH, .0030 * fine, (False, False), 71)
    tone, shine, hole, punch, soft = (np.zeros_like(s.h) for _ in range(5))
    for j in range(COLS * ROWS):
        x0, y0 = corner(j)
        u = lambda P, x0=x0, y0=y0: np.asarray(P, float) + [x0, y0]
        kind, m = j % 4, j // 4
        inner = s.inside(u(outline(-.045)))
        was = s.h.copy(), s.on.copy(), s.tag.copy()
        (grains, raised, filigree, pierced)[kind](s, u, m)
        clip(s, was, inner > .5)
        s.wire(u(outline(-.040)), .013, .040)
        band = s.inside(u(outline(.02))) - inner
        shine += .9 * band
        if kind == 3:
            near = gaussian_filter(s.on, .0035 / s.px)
            hole = np.maximum(hole, inner * (near < .12))
        elif kind == 1:
            punch = np.maximum(punch, inner * .8)
            tone -= .10 * inner
        else:
            tone -= (.62 if kind == 0 else .50) * inner
            soft += inner if kind == 0 else 0
    c, r, m, sl, _ = s.sheet(tone=tone, shine=np.clip(shine, 0, 1), punch=punch, pitch=.012, depth=.0006, cloud=1.2, seed=15, depth_of_gold=.7)
    c = c * (1 - (soft * s.on)[..., None] * (1 - V(.90, .82, .66)))
    r = r + .07 * soft * s.on
    c = mix(c, V(.030, .012, .008), hole)
    v = ((np.arange(s.hh) + .5) * s.py % PH)[:, None]
    save("gold", "panel", c, r, m * (1 - hole), sl, (s.W, s.H), t, glow=(np.clip(hole * (.45 + .55 * np.exp(-((v - 1.3) / 1.2) ** 2)), 0, 1), V(1.0, .50, .11) * .26))
    print(f"  panel: open {hole.mean():.1%}, {s.grains_n} grains", flush=True)
    return sl


def shapes(grid, rope, n=24):
    g = np.linspace(PI, 0, 17)
    w, v = drop(g)
    w[0] = w[-1] = 0
    x = np.linspace(-1, 1, 9)
    puff = .075 * (1 - x[None] ** 2) * np.sin(np.linspace(0, PI, 17))[:, None] ** .5
    for j, k in enumerate(range(0, n, 2)):
        a, b = corner(j)
        X = w[:, None] * x
        grid("panels", "panel", X, v[:, None], k, .012 + puff, T=np.stack([X + a, np.broadcast_to(v[:, None] + b, X.shape)], -1), chart=f"panel{k}")
        t = np.linspace(0, TAU, 31)
        e, f = drop(np.minimum(t, TAU - t))
        P, m = place(k, np.where(t > PI, -1, 1) * e, f, .010, REF, V0)
        rope("frame", P, m, .030, 4, close=True)
