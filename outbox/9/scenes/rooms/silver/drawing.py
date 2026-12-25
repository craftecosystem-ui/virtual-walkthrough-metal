"""The two drawings of the Silver Bell, each 14 x 11.9 m unrolled: A the winged griffin, B the lion and the ibex."""
import math
import sys

import numpy as np

from relief import TAU, Relief, look, turn, way

WIDE, HIGH = 13.992, 11.897


class Beast:
    def __init__(self, S, at, k, face=1, tilt=0.0, high=.16):
        self.S, self.at, self.k, self.f, self.t, self.h = S, np.array(at, float), k, face, tilt, high

    def p(self, P):
        P = np.asarray(P, float).reshape(-1, 2) * [self.f, 1]
        return turn(P, self.t, self.at, self.k)

    def limb(self, P, r, high=1.0, soft=.025, full=.10, base=0.0, n=10, keep=.3, melt=False):
        q = self.p(way(P, n) if len(P) > 2 else P)
        w = np.interp(np.linspace(0, 1, len(q)), np.linspace(0, 1, len(r)), r) * self.k
        self.S.body([(*q[i], w[i], *q[i + 1], w[i + 1]) for i in range(len(q) - 1)], self.h * high, soft * self.k * .35, full * self.k, base * self.h, keep, melt)

    def draw(self, P, w=.007, deep=.12, n=16):
        self.S.cut(self.p(way(P, n) if len(P) > 2 else P), w * self.k * .5, self.h * deep)

    def leaf(self, x, y, a, L, high=.4, wide=.36, bend=.2, base=.5, veins=0, keep=.2, quill=False):
        a = a if self.f > 0 else math.pi - a
        self.S.leaf(*self.p([(x, y)])[0], a + self.t, L * self.k, self.h * high, wide, bend * self.f, 0, veins, self.h * base, keep, .004 * self.k, quill)

    def eye(self, x, y, r=.012):
        q = self.p([(x, y)])[0]
        self.S.ball(*q, r * self.k * 1.7, self.h * .07, self.h * .05, 1)
        self.S.ring(*q, r * self.k * 1.25, r * self.k * .4, -self.h * .10, 0, 1)

    def paw(self, x, y, a=0.0, k=1.0):
        for i in range(4):
            b = a - .35 + i * .22
            self.limb([(x, y), (x + .055 * k * math.cos(b), y + .055 * k * math.sin(b))], [.016 * k, .015 * k], .55, .01, .025, .10)


def fur(B, back, belly, n=150, seed=3):
    """short hairs drawn from the front, lying along the body"""
    rng = np.random.default_rng(seed)
    a, b = way(back, 60), way(belly, 60)
    for _ in range(n):
        i, u = int(rng.integers(2, 56)), rng.random() ** .8
        p = a[i] * (1 - u) + b[i] * u
        d = (a[i + 1] - a[i - 1]) * (1 - u) + (b[i + 1] - b[i - 1]) * u
        d = d / np.linalg.norm(d) * rng.uniform(.018, .034)
        n_ = np.array([d[1], -d[0]]) * .35
        B.draw([p, p - d * .5 + n_ * .3, p - d + n_], .0034, .045, 5)


def quarters(B, lean=0.0):
    B.draw([(-.36, .10), (-.30, .02), (-.33, -.07)], .009, .10)
    B.draw([(-.27, .12), (-.21, .03), (-.24, -.09)], .006, .07)


def tail(B, P, tuft=True):
    B.limb(P, [.026, .020, .018], .55, n=22, full=.03)
    if tuft:
        a = np.array(P[-1]) - np.array(P[-2])
        t = math.atan2(a[1], a[0])
        for e in (-.75, .75, -.38, .38, 0):
            B.leaf(*P[-1], t + e, .13, .4, .42, .3 * (1 if e > 0 else -1), .1, 1)


def griffin(S, at, k, face=1):
    B = Beast(S, at, k, face)
    # far legs
    B.limb([(-.33, -.03), (-.26, -.17), (-.31, -.27), (-.24, -.40)], [.070, .045, .028, .024], .45, base=0)
    B.paw(-.24, -.405)
    B.limb([(.24, -.03), (.33, -.11), (.44, -.08), (.47, -.19)], [.065, .042, .026, .022], .45, base=0)
    B.paw(.47, -.20, -.5)
    tail(B, [(-.43, .06), (-.56, .02), (-.62, .16), (-.52, .30), (-.60, .42)])
    # body
    B.limb([(-.36, .02), (-.12, -.005), (.10, .00), (.28, .055)], [.135, .098, .112, .140], 1.0, .05, .13, 0, 14)
    B.limb([(.27, .08), (.35, .24), (.36, .38)], [.125, .082, .068], 1.0, .05, .11, .05, melt=True)
    # near legs
    B.limb([(-.35, .03), (-.29, -.13), (-.40, -.25), (-.37, -.41)], [.120, .062, .032, .027], .75, .03, .10, .30, melt=True)
    B.paw(-.37, -.415)
    B.limb([(.27, .04), (.23, -.14), (.245, -.27), (.23, -.41)], [.105, .050, .031, .026], .75, .03, .10, .30, melt=True)
    B.paw(.23, -.415)
    quarters(B)
    fur(B, [(-.44, .10), (-.30, .125), (-.10, .075), (.12, .09)], [(-.40, -.05), (-.28, -.07), (-.10, -.08), (.10, -.09)])
    for i in range(5):
        x = -.13 + i * .055
        B.draw([(x, .060), (x + .022, .0), (x + .005, -.062)], .005, .07)
    # chest feathers
    for r in range(6):
        for j in range(5):
            x, y = .235 + .030 * r + (j - 2) * .038, .06 + .054 * r - abs(j - 2) * .010
            B.leaf(x, y, -1.45 + .22 * (j - 2) - .10 * r, .075, .10, .62, 0, .16, 0, .82)
    # head of an eagle with ears and comb
    B.limb([(.36, .40), (.42, .455), (.47, .445)], [.074, .066, .046], .62, .04, .10, .42, melt=True)
    beak = [(.475, .487), (.53, .480), (.572, .440), (.575, .395), (.548, .412), (.515, .418), (.478, .410)]
    S.pad(B.p(way(beak, 40, True)), B.h * .72, .04 * k, B.h * .22, .1)
    B.draw([(.485, .438), (.52, .443), (.555, .425)], .006, .22)
    B.leaf(.385, .50, 1.95, .15, .45, .42, -.15, .35, 0)
    B.leaf(.345, .48, 2.25, .12, .40, .42, -.15, .30, 0)
    for i in range(6):
        B.leaf(.33 - .018 * i, .455 - .055 * i, 2.75 + .07 * i, .085, .30, .42, .3, .25, 0)
    B.eye(.448, .468, .013)
    B.draw([(.415, .488), (.45, .497), (.478, .483)], .006, .16)
    # wing: three rows of feathers, sweeping up and back
    for row, (n, L0, L1, w, hi, base) in enumerate(((11, .66, .34, .20, .40, .50), (10, .40, .22, .30, .36, .72), (8, .20, .13, .46, .30, .95))):
        for i in range(n):
            t = i / (n - 1)
            a = 1.66 + 1.12 * t
            x, y = .20 - .16 * t, .10 + .02 * math.sin(t * 3)
            r = (.085, .06, .035)[row]
            B.leaf(x + r * math.cos(a), y + r * math.sin(a), a + .16, L0 + (L1 - L0) * t, hi, w, -.42, base - .012 * i, 9 if row == 0 else 4, .12, quill=True)
    B.limb([(.19, .06), (.215, .13), (.17, .19)], [.045, .055, .035], .45, .03, .05, 1.15, keep=.1)
    B.limb([(.215, .10), (.17, .12), (.165, .085), (.19, .08)], [.012, .010, .008], .12, .01, .012, .25, 12, 1)
    return B


def lion(S, at, k, face=1, tilt=.10):
    B = Beast(S, at, k, face, tilt)
    B.limb([(-.36, .02), (-.44, -.13), (-.57, -.19), (-.63, -.31)], [.070, .048, .029, .025], .45)
    B.paw(-.635, -.315, -.9)
    B.limb([(.27, .03), (.42, -.03), (.52, .03), (.62, .02)], [.070, .046, .030, .026], .45)
    B.paw(.625, .02, .1)
    tail(B, [(-.44, .09), (-.60, .10), (-.70, .23), (-.62, .37), (-.72, .47)])
    B.limb([(-.36, .05), (-.12, .015), (.10, .035), (.30, .10)], [.128, .088, .108, .138], 1.0, .05, .13, 0, 14)
    B.limb([(-.36, .05), (-.27, -.11), (-.40, -.20), (-.44, -.33)], [.118, .064, .033, .028], .75, .03, .10, .30, melt=True)
    B.paw(-.44, -.335, -.6)
    B.limb([(.29, .06), (.36, -.09), (.50, -.13), (.60, -.17)], [.105, .054, .033, .029], .75, .03, .10, .30, melt=True)
    B.paw(.605, -.175, -.2)
    quarters(B)
    fur(B, [(-.44, .12), (-.30, .15), (-.10, .09), (.14, .12)], [(-.42, -.02), (-.28, -.04), (-.10, -.055), (.14, -.055)], 190)
    for i in range(6):
        x = -.15 + i * .052
        B.draw([(x, .085 + .006 * i), (x + .024, .02), (x + .004, -.045)], .005, .08)
    # mane: rows of flame locks round the face, the outer ones first
    fx, fy = .455, .215
    for r, n, L in ((.150, 17, .150), (.110, 15, .125), (.075, 13, .100)):
        for i in range(n):
            a = .75 + (TAU - 1.75) * i / (n - 1)
            B.leaf(fx + r * math.cos(a), fy + r * math.sin(a), a - .35, L * (1.12 if 1.6 < a < 4.6 else .9), .32, .40, .5, .55 + (.15 - r) * 3.2, 1, .10)
    B.limb([(fx - .01, fy), (fx + .055, fy + .000)], [.082, .062], .55, .03, .08, .85, keep=.1)
    B.limb([(fx + .06, fy + .025), (fx + .125, fy + .006)], [.043, .037], .42, .02, .05, 1.10, keep=.12)
    B.limb([(fx + .045, fy - .062), (fx + .105, fy - .068)], [.026, .020], .35, .02, .03, 1.0, keep=.1)
    B.limb([(fx - .015, fy + .085), (fx - .035, fy + .110)], [.030, .024], .32, .01, .03, 1.1, keep=.1)
    B.limb([(fx + .152, fy + .022), (fx + .160, fy + .010)], [.017, .014], .16, .01, .02, .35, keep=1)
    B.eye(fx + .062, fy + .046, .011)
    B.draw([(fx + .030, fy + .062), (fx + .065, fy + .074), (fx + .095, fy + .052)], .007, .16)
    B.draw([(fx + .158, fy - .022), (fx + .110, fy - .036), (fx + .045, fy - .030)], .008, .30)
    for i in range(3):
        B.draw([(fx + .130, fy + .004 - .011 * i), (fx + .085, fy + .000 - .013 * i)], .004, .08)
    return B


def ibex(S, at, k, face=1, tilt=.22):
    B = Beast(S, at, k, face, tilt, .13)
    B.limb([(-.32, .02), (-.44, -.10), (-.56, -.12), (-.68, -.23)], [.052, .032, .018, .014], .45)
    B.limb([(.25, .02), (.38, -.06), (.40, -.15), (.50, -.13)], [.050, .030, .017, .014], .45)
    B.leaf(-.40, .10, 2.5, .13, .4, .42, -.3, .2, 2)
    B.limb([(-.31, .04), (-.10, .015), (.10, .02), (.25, .06)], [.100, .080, .086, .100], 1.0, .05, .10, 0, 14)
    B.limb([(-.31, .03), (-.33, -.12), (-.47, -.20), (-.54, -.33)], [.090, .042, .020, .015], .7, .03, .08, .30, melt=True)
    B.limb([(.25, .04), (.31, -.11), (.44, -.20), (.42, -.31)], [.080, .038, .019, .015], .7, .03, .08, .30, melt=True)
    for x, y, a in ((-.545, -.335, -1.7), (.418, -.315, -1.4), (-.685, -.235, -2.0), (.505, -.128, -.1)):
        B.leaf(x, y, a, .055, .4, .5, 0, .2, 0)
    B.limb([(.25, .08), (.35, .22), (.40, .31)], [.085, .050, .044], .9, .04, .07, .10, melt=True)
    B.limb([(.40, .33), (.47, .315), (.545, .270)], [.050, .040, .024], .8, .03, .05, .30)
    # looking forward, horns sweeping back in one great bow
    for o in (0, .030):
        h = way([(.395 + o, .365), (.36 + o, .52), (.22 + o, .60), (.06 + o, .56), (-.02 + o, .46)], 26)
        B.limb(h, [.027, .024, .017, .008], .5, .008, .025, .15 + 5 * o, 26)
        for i in range(2, 23, 2):
            t = h[i + 1] - h[i]
            u = np.array([-t[1], t[0]]) / np.linalg.norm(t) * (.026 - .0009 * i)
            B.draw([h[i] - u, h[i] + u], .006, .16)
    B.leaf(.375, .335, 2.75, .10, .35, .40, .1, .35, 1)
    B.leaf(.50, .255, -1.9, .075, .3, .4, .1, .1, 0)
    B.eye(.445, .338, .010)
    B.draw([(.548, .262), (.515, .264), (.49, .272)], .005, .2)
    for i in range(4):
        B.draw([(-.10 + i * .05, .055), (-.085 + i * .05, .01), (-.10 + i * .05, -.04)], .004, .07)
    quarters(B)
    fur(B, [(-.38, .10), (-.28, .12), (-.10, .08), (.20, .13)], [(-.36, -.03), (-.28, -.04), (-.10, -.05), (.20, -.02)], 130)
    return B


def curl(c, R, a, side):
    """one turn and a bit, from the rim inward"""
    t = np.linspace(0, 1, 90)
    r = R * (1 - .64 * t ** .95)
    b = a + side * t * TAU * 1.12
    return np.stack([c[0] + r * np.cos(b), c[1] + r * np.sin(b)], 1), b


def coil(S, c, R, P, b, side, kind, rng, w):
    for i in range(7):
        k = 3 + i * 11
        d = P[k + 1] - P[k]
        g = math.atan2(d[1], d[0])
        S.leaf(*P[k], g - side * (.70 + .2 * rng.random()), R * (.66 - .045 * i), .055, .62, -side * .40, 3 if R > .55 else 0, 5)
        if i > 1:
            S.leaf(*P[k], g + side * .85, R * .34, .045, .60, side * .4, 0, 3)
    S.stem(P, w, w * .5, .05)
    e = P[-1]
    if kind == 0:
        S.flower(*c, R * .46, 8, .10, rng.random(), 2)
    elif kind == 1:
        u = np.array([math.cos(b[-1]), math.sin(b[-1])])
        S.fruit(*(c + u * R * .30), b[-1] + math.pi, R * .70, .13)
    elif kind == 2:
        S.grapes(*e, b[-1] + math.pi, R * .84, .06)
    elif kind == 3:
        S.flower(*c, R * .46, 5, .10, rng.random(), 2, 1.12)
    else:
        S.flower(*c, R * .46, 13, .085, rng.random(), 3, 1.1)


def fill(S, rng, stop, low, high, most, least=.085):
    """leaves of the size of the gap, wherever ground is still too wide; they thin out upwards"""
    k = max(1, int(.035 / S.px))
    for _ in range(4):
        d = S.out()[::k, ::k].copy()
        y, x = np.mgrid[0:d.shape[0], 0:d.shape[1]] * k * S.px
        thin = np.clip((high - y) / (high - 7.6), 0, 1)
        d[(y < low) | (y > high) | (x < .42) | (x > S.wide - .42) | stop(x, y) | (d < least + .34 * (1 - thin))] = 0
        got = 0
        while got < 1500:
            j, m = np.unravel_index(int(np.argmax(d)), d.shape)
            r = float(d[j, m])
            if r <= 0:
                break
            got += 1
            c = np.array([x[j, m], y[j, m]])
            f = .92 * (.22 + .78 * thin[j, m])
            q = min(r * f, most)
            a = rng.uniform(0, TAU)
            kind = rng.random()
            if kind < .16 and q > .15:
                S.flower(*c, q * .95, int(rng.choice([5, 6, 8])), .06, a, 2)
            elif kind < .30 and q < .2:
                for e in range(3):
                    S.ball(*(c + q * .45 * np.array([math.cos(a + e * TAU / 3), math.sin(a + e * TAU / 3)])), q * .34, .025)
            else:
                L = q * 1.95
                S.leaf(*(c - .5 * L * np.array([math.cos(a), math.sin(a)])), a, L, .048, .62, rng.uniform(-.25, .25), 3 if q > .20 else 0, 5 if q > .16 else 3)
            z = r * (1.05 if thin[j, m] > .8 else 2.0) + q * .5
            i0, i1, n0, n1 = (max(0, int(v)) for v in (j - z / k / S.px, j + z / k / S.px + 1, m - z / k / S.px, m + z / k / S.px + 1))
            d[i0:i1, n0:n1] = np.where((x[i0:i1, n0:n1] - c[0]) ** 2 + (y[i0:i1, n0:n1] - c[1]) ** 2 < z * z, 0, d[i0:i1, n0:n1])
        if not got:
            break


def border(S):
    for y, w, h in ((.20, .05, .020), (.86, .06, .026)):
        S.stem(np.array([(-.1, y), (S.wide / 2, y), (S.wide + .1, y)]), w, w, h, .001)
    n = 60
    for i in range(n):
        x = (i + .5) * S.wide / n
        S.ball(x, .53, .078, .045)
        S.ring(x, .53, .103, .018, .012)


def packing(rng, stop, wide, y0, y1, big, small, tries=9000):
    C = []
    for i in range(tries):
        r = big + (small - big) * i / tries
        c = np.array([rng.uniform(.45 + r, wide - .45 - r), rng.uniform(y0 + r, y1 - r)])
        if stop(c[0], c[1], r) or any(np.hypot(*(c - q[:2])) < (r + q[2]) * .985 for q in C):
            continue
        C.append((*c, r))
    return C


def vines(S, rng, C, root):
    """every coil grows out of its nearest lower neighbour, so that all of it is one plant"""
    C = sorted(C, key=lambda c: c[1])
    lines = []
    for i, (x, y, r) in enumerate(C):
        c = np.array([x, y])
        low = [(np.hypot(*(c - q[:2])) - r - q[2], j) for j, q in enumerate(C[:i])]
        low += [(np.hypot(x - g[0], y - g[1]) - r, -1 - n) for n, g in enumerate(root)]
        _, j = min(low)
        if j < 0:
            s, u = np.array(root[-1 - j], float), np.array([0, 1.0])
        else:
            P = lines[j][0][:58]
            k = int(np.argmin(np.hypot(*(P - c).T)))
            k = max(1, k - 6)
            s, u = P[k], P[k + 1] - P[k - 1]
            u = u / np.linalg.norm(u)
        a = math.atan2(s[1] - y, s[0] - x)
        t = np.array([-math.sin(a), math.cos(a)])
        side = 1 if t @ u > 0 else -1
        a += side * .55
        p = c + r * .97 * np.array([math.cos(a), math.sin(a)])
        t = np.array([-math.sin(a), math.cos(a)]) * side
        L = np.hypot(*(p - s)) * .95
        z = np.linspace(0, 1, 30)[:, None]
        H = (2 * z ** 3 - 3 * z * z + 1) * s + (z ** 3 - 2 * z * z + z) * L * u + (3 * z * z - 2 * z ** 3) * p + (z ** 3 - z * z) * L * t
        w = .055 + .045 * r
        S.stem(H, w * 1.25, w, .05)
        lines.append((*curl(c, r * .97, a, side), side, w))
    for (x, y, r), (P, b, side, w) in zip(C, lines):
        coil(S, np.array([x, y]), r * .97, P, b, side, int(rng.integers(5)), rng, w)


EDGE = 9.62
BOWS = 10


def edge(x):
    """the drawn line where the black ground ends: a row of hanging bows, whole ones on every lobe"""
    return EDGE + .34 * np.abs(np.sin(np.asarray(x) * math.pi * BOWS / WIDE)) ** .8


def crest(S):
    """the line itself; on every bow stands a leaf between two smaller ones, over them three dots, and that is all"""
    x = np.linspace(-.1, S.wide + .1, 900)
    S.stem(np.stack([x, edge(x)], 1), .045, .045, .030, .001)
    b = S.wide / BOWS
    for i in range(BOWS):
        c = (i + .5) * b
        y = float(edge(c))
        S.leaf(c, y + .03, math.pi / 2, .60, .045, .40, 0, 3, 5)
        for e in (-1, 1):
            S.leaf(c + e * .05, y + .02, math.pi / 2 - e * .85, .40, .038, .40, -.25 * e, 0, 4)
        for z, r in ((.75, .038), (.89, .029), (1.0, .021)):
            S.ball(c, y + z, r, .02)
        m = c + b / 2
        if i == BOWS - 1:
            break
        y = float(edge(m))
        S.leaf(m, y + .02, math.pi / 2, .30, .035, .40, 0, 0, 3)
        S.ball(m, y + .41, .024, .016)


def draw(which, nx=2048):
    S = Relief(WIDE, HIGH, nx)
    rng = np.random.default_rng({"A": 11, "B": 29}[which])
    border(S)
    crest(S)
    if which == "A":
        c, R = np.array([WIDE / 2, 4.55]), 2.72
        stop = lambda x, y, r=0.0: np.hypot(x - c[0], y - c[1]) < R + r + (.12 if np.isscalar(r) and r else .06)
        C = packing(rng, stop, WIDE, 1.0, EDGE - .06, 1.12, .42)
        vines(S, rng, C, [(c[0] - R, 1.4), (c[0] + R, 1.4)])
        fill(S, rng, lambda x, y: stop(x, y) | (y > edge(x) - .10), 1.12, 11.0, .42)
        S.ring(*c, R - .05, .10, .045)
        S.ring(*c, R - .52, .10, .045)
        for i in range(44):
            a = i * TAU / 44
            S.ball(c[0] + (R - .285) * math.cos(a), c[1] + (R - .285) * math.sin(a), .150, .085)
        griffin(S, c + [-.05, -.12], 3.15)
        for a, L in ((-2.35, .5), (-.8, .5), (-1.1, .42), (-2.05, .42), (-1.57, .5)):
            p = c + (R - .545) * np.array([math.cos(a), math.sin(a)])
            S.leaf(*p, a + math.pi + .5 * (1 if a < -1.57 else -1), L * 1.25, .06, .50, .2, 3, 4)
            S.ball(*p, .085, .06)
    else:
        L, I = np.array([4.75, 3.55]), np.array([9.75, 5.35])
        ell = lambda x, y, e, a, b, t, r: ((((x - e[0]) * math.cos(t) + (y - e[1]) * math.sin(t)) / (a + r)) ** 2 + ((-(x - e[0]) * math.sin(t) + (y - e[1]) * math.cos(t)) / (b + r)) ** 2) < 1
        stop = lambda x, y, r=0.0: ell(x, y, L + [0, .25], 3.05, 1.75, .12, r) | ell(x, y, I + [0, .30], 2.35, 1.62, .25, r)
        C = packing(rng, stop, WIDE, 1.0, EDGE - .06, 1.05, .40)
        vines(S, rng, C, [(1.2, 1.0), (7.2, 1.0), (12.4, 1.0)])
        fill(S, rng, lambda x, y: stop(x, y) | (y > edge(x) - .10), 1.12, 11.2, .42)
        lion(S, L, 3.9)
        ibex(S, I, 3.3)
        fill(S, rng, lambda x, y: ~stop(x, y), 1.05, 9, .16, .15)
    return S


if __name__ == "__main__":
    which, nx, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    S = draw(which, nx)
    H, d = S.finish()
    g = np.where(d > 0, .30 + .7 * np.exp(-d / .004), 1)
    im = look(H, S.px, ground=g, width=1700)
    im.convert("L").save(out, quality=88)
    print(which, H.shape, "height", H.min().round(3), H.max().round(3), "covered", S.on.mean().round(3))
