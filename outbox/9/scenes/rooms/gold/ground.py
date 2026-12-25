import math

import numpy as np
from scipy.ndimage import gaussian_filter

from base import C, F, H, N, q
from lay import GOLD, OLD, Lay
from paint import V, mix, noise, save, slope, smooth
from parts import TAU, faces, loft, scallop, top

PI = math.pi
HALF = PI / N
KINDS, PITCH, LONG = 4, 1.70, 12.5
ISLE = 2.75
BLACK, RED, HONEY, IVORY = (V(.012, .010, .009), V(.030, .025, .021)), (V(.050, .005, .006), V(.110, .012, .011)), (V(.075, .042, .018), V(.150, .090, .040)), (V(.150, .112, .072), V(.255, .200, .138))
line = lambda *p: np.array(p, float)


def turned_(P, a, at=(0, 0)):
    P = np.asarray(P, float)
    c, s = math.cos(a), math.sin(a)
    return np.stack([P[:, 0] * c + P[:, 1] * s, P[:, 1] * c - P[:, 0] * s], 1) + at


def leaf(long, wide, n=30):
    t = np.linspace(0, TAU, n + 1)
    return np.stack([wide * np.sin(t) * np.abs(np.sin(t / 2)) ** .6, long * (1 - np.cos(t)) / 2], 1)


def spiral(x, y, r, turns=2.1, way=1, start=0.0, n=44):
    k = np.linspace(0, 1, n)
    g, a = r * (1 - .86 * k), start + way * k * turns * TAU
    return np.stack([x + g * np.cos(a), y + g * np.sin(a)], 1)


def to_sheet(k):
    x = (k % KINDS + .5) * PITCH
    return (lambda P: np.asarray(P, float) + [x, 0]) if k % 2 == 0 else (lambda P: [x, LONG] - np.asarray(P, float))


def arc(r, a=HALF * 1.004, n=9):
    t = np.linspace(-a, a, n)
    return np.stack([r * np.sin(t), r * np.cos(t)], 1)


def big(grow=0.0):
    t = np.linspace(0, TAU, 73)
    s = np.sin(np.minimum(t, TAU - t)) * np.sin(np.minimum(t, TAU - t) / 2)
    x = np.where(t > PI, -1, 1) * s / .7698 * (.86 + grow)
    y = 6.42 - (3.08 + grow * 1.4) * np.cos(t)
    return np.stack([x, y], 1)


def clip(s, was, mask):
    h, on, tag = was
    s.h, s.on, s.tag = np.where(mask, s.h, h), np.where(mask, s.on, on), np.where(mask, s.tag, tag)


def fill(s, k, t):
    if k == 0:
        for j in range(30):
            for i in range(-5, 6):
                x, r = (i + .5 * (j % 2)) * .27, 3.7 + j * .205
                a = np.linspace(0, PI, 15)
                s.wire(t(np.stack([x + .135 * np.cos(a), r + .185 * np.sin(a)], 1)), .0085)
                s.leaf(t(turned_(leaf(.12, .030), 0, (x, r + .02))), .0004, .01)
    elif k == 1:
        s.wire(t(line((0, 3.6), (0, 9.3))), .014)
        for i, r in enumerate(np.linspace(4.6, 8.85, 8)):
            w = np.interp(r, [3.5, 5, 7, 8.2, 9.3], [.03, .16, .30, .33, .20])
            for e in (-1, 1):
                s.wire(t(np.concatenate([line((0, r - w * 1.5)), spiral(e * (w * 1.02 + .02), r, w, 2.0, e, PI if e > 0 else 0.0)])), .0095)
                s.leaf(t(turned_(leaf(w * .9, w * .26), e * 1.0, (e * w * .55, r - w * 1.45))), .0004, .01)
                s.leaf(t(leaf(w * .34, w * .17) + [e * (w * 1.02 + .02), r - w * .17]), .0004, .01)
    elif k == 2:
        for r in np.arange(3.9, 9.2, .33):
            w = np.interp(r, [3.5, 5, 7, 8.2, 9.3], [.08, .36, .66, .78, .52])
            for e in (-1, 1):
                s.leaf(t(turned_(leaf(w * 1.12, .105), e * .92, (e * .03, r - .30))), .0004, .01)
        s.wire(t(line((0, 3.6), (0, 9.2))), .016)
    else:
        for j in range(21):
            for i in range(-3, 4):
                x, r = (i + .5 * (j % 2)) * .42, 3.8 + j * .28
                d = line((0, -.25), (.19, 0), (0, .25), (-.19, 0), (0, -.25)) + [x, r]
                s.wire(t(d), .0085)
                s.leaf(t(line((0, -.10), (.075, 0), (0, .10), (-.075, 0)) + [x, r]), .0004, .01)


def stone(kind, a, b, c):
    return mix(kind[0], kind[1], np.clip(.45 + .24 * a + .16 * b + .08 * c, 0, 1))


def lay(name, s, zones, metres, t, seed):
    hh, w, px = s.hh, s.w, s.px
    a, b, c = noise(hh, w, px, 1.7, .19, 1.1, seed), noise(hh, w, px, .5, .02, .9, seed + 1), noise(hh, w, px, .06, .006, .4, seed + 2)
    base = stone(BLACK, a, b, c)
    for kind, mask in zones:
        base = mix(base, stone(kind, a, b, c), mask)
    gold = mix(GOLD * .97, OLD, np.clip(.10 + .10 * a + .06 * b, 0, .5))
    near = gaussian_filter(s.on, .004 / px, mode="wrap")
    base = base * (1 - .5 * np.clip(near * (1 - s.on) * 2, 0, 1))[..., None]
    save("gold", name, mix(base, gold, s.on), (.085 + .02 * smooth(0, 2, a) + .008 * b) * (1 - s.on) + (.19 + .02 * b) * s.on, s.on, slope(gaussian_filter(s.on, 1.2, mode="wrap") * .0005 + a * .00005, px, True), metres, t, f0=.05)
    print(f"  {name}: brass {s.share():.1%}", flush=True)


def floor(t, fine=1.0):
    s = Lay(KINDS * PITCH, LONG, .0032 * fine, (True, False), 51)
    zones = {id(z): [z, np.zeros_like(s.h)] for z in (RED, HONEY, IVORY)}
    zone = lambda kind, m: zones[id(kind)].__setitem__(1, np.maximum(zones[id(kind)][1], m))
    for k in range(KINDS):
        u = to_sheet(k)
        ring = lambda r0, r1: s.inside(u(np.concatenate([arc(r0), arc(r1)[::-1]])))
        zone(HONEY, ring(2.34, 3.02))
        zone(IVORY, ring(10.86, 11.52))
        zone(RED, ring(9.86, 10.74))
        outer, inner = s.inside(u(big(.02))), s.inside(u(big(-.11)))
        zone(IVORY if k % 2 else HONEY, np.clip(outer - inner, 0, 1))
        if k in (0, 3):
            zone(RED, inner)
        elif k == 2:
            zone(HONEY, inner * .55)
        was = s.h.copy(), s.on.copy(), s.tag.copy()
        fill(s, k, u)
        clip(s, was, s.inside(u(big(-.12))) > .5)
        s.wire(u(big(.02)), .019)
        s.wire(u(big(-.11)), .009)
        for e in (-1, 1):
            s.wire(u(line((e * 2.2 * math.sin(HALF), 2.2 * math.cos(HALF)), (e * 12.6 * math.sin(HALF), 12.6 * math.cos(HALF)))), .013)
            for r, l in ((3.35, .80), (8.75, .95)):
                if e * (r > 5) >= 0 or r < 5:
                    a = HALF * .72 * e
                    s.leaf(u(turned_(leaf(l, .06 if r < 5 else .085), a, (r * math.sin(a), r * math.cos(a)))), .0004, .01)
        for r, w in ((2.30, .017), (3.06, .014), (9.80, .015), (10.80, .012), (11.58, .017), (11.74, .007)):
            s.wire(u(arc(r)), w)
        for i in range(3):
            a = (i - 1) * HALF * 2 / 3
            s.leaf(u(turned_(line((-.075, 0), (.075, 0), (0, .50)), a, (2.40 * math.sin(a), 2.40 * math.cos(a)))), .0004, .01)
        for i in range(5):
            a = (i - 2) * HALF * 2 / 5
            s.leaf(u(turned_(line((-.20, 0), (.20, 0), (0, .62)), a, (9.86 * math.sin(a), 9.86 * math.cos(a)))), .0004, .01)
            b = a + HALF / 5
            if i < 4:
                s.leaf(u(turned_(leaf(.24, .05), b, (10.44 * math.sin(b), 10.44 * math.cos(b)))), .0004, .01)
        a = np.linspace(-HALF * 1.004, HALF * 1.004, 81)
        for e in (-1, 1):
            r = 11.19 + e * .23 * np.sin((a / HALF + 1) * PI * 2)
            s.wire(u(np.stack([r * np.sin(a), r * np.cos(a)], 1)), .020)
        for i in range(4):
            a = HALF * (i - 1.5) / 2
            s.leaf(u(turned_(leaf(.20, .062), a, (11.09 * math.sin(a), 11.09 * math.cos(a)))), .0004, .01)
    lay("floor", s, zones.values(), (s.W, s.H), t, 51)


def isle(t, fine=1.0):
    W = 5.7
    s = Lay(W, W, W / 2048 * fine, (False, False), 57)
    x, y = np.meshgrid((np.arange(s.w) + .5) * s.px - W / 2, (np.arange(s.hh) + .5) * s.py - W / 2)
    r = np.hypot(x, y)
    band = lambda a, b: smooth(a - .003, a + .003, r) * (1 - smooth(b - .003, b + .003, r))
    red, honey, ivory = band(.62, 1.62), band(1.70, 1.98), band(2.36, 2.70)
    at = lambda P, a, k: turned_(P, a, (k * math.sin(a) + W / 2, k * math.cos(a) + W / 2))
    circle = lambda k: np.stack([W / 2 + k * np.sin(np.linspace(0, TAU, 121)), W / 2 + k * np.cos(np.linspace(0, TAU, 121))], 1)
    for k, w in ((.20, .010), (.60, .012), (1.64, .014), (2.02, .012), (2.34, .012)):
        s.wire(circle(k), w)
    for i in range(24):
        a = TAU * i / 24
        s.leaf(at(leaf(.36, .036 if i % 2 else .05), a, .22), .0004, .01)
        s.leaf(at(line((-.21, 0), (.21, 0), (0, .24)), a, 2.05), .0004, .01)
        for e in (-1, 1):
            s.wire(turned_(spiral(e * .125, 0, .115, 1.7, e, PI if e > 0 else 0), a, (1.84 * math.sin(a) + W / 2, 1.84 * math.cos(a) + W / 2)), .0075)
    for i in range(12):
        a = TAU * (i + .5) / 12
        P = leaf(.92, .215)
        s.wire(at(P, a, .665), .011)
        s.wire(at(P * [.78, .84] + [0, .07], a, .665), .006)
        s.leaf(at(leaf(.42, .075), a, 1.02), .0004, .01)
        b = a + TAU / 24
        s.leaf(at(leaf(.46, .045), b, 1.12), .0004, .01)
        for j in range(4):
            c = a + TAU * (j - 1.5) / 48
            s.leaf(at(leaf(.26, .075), c, 2.40), .0004, .01)
    lay("isle", s, ((RED, red), (HONEY, np.clip(honey + ivory, 0, 1))), (W, W), t, 61)


def ground():
    r = np.r_[0, .8, 2.2, 4.2, 6.2, 8.2, 10.2, 11.4, 12.0, F.floor_r]
    for k in range(N):
        a = F.angle(np.linspace(k, k + 1, 9) * F.round / N)
        P = np.stack([F.point(a, v, 0.0) for v in r])
        g = H.az + math.radians(360 / N) * (k + .5)
        x, z = P[..., 0] - C[0], P[..., 2] - C[2]
        local = np.stack([x * math.cos(g) + z * math.sin(g), x * math.sin(g) - z * math.cos(g)], -1)
        up = np.zeros_like(P)
        up[..., 1] = 1
        q.add("floor", "floor", P, up, to_sheet(k)(local.reshape(-1, 2)).reshape(local.shape), faces(*P.shape[:2]), L=np.stack([x, -z], -1), chart="floor")


def isles(places):
    s = scallop(12, .045)
    for x, z, a in places:
        at = (x, 0, z)
        top(q, "isle", "isle", ISLE - .012, .010, at, s, a, 72)
        P, n, _t, i = q.p[("isle", "isle")][-1]
        u, v = P[:, 0] - x, P[:, 2] - z
        q.p[("isle", "isle")][-1] = (P, n, np.stack([u * math.cos(a) + v * math.sin(a), u * math.sin(a) - v * math.cos(a)], -1).astype(np.float32) + 2.85, i)
        loft(q, "islerim", "gold", [(ISLE + .012, 0), (ISLE, .010), (ISLE - .014, .0102)], at, s, a, 72)
