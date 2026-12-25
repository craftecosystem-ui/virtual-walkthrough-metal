import math

import numpy as np
from scipy.interpolate import CubicSpline

from yarn import Yarn, smooth

CELL, LACE = (1.72, 2.04), (1.44, 1.71)


def spl(*P, n=60, closed=False):
    P = np.array(P, float)
    if closed:
        P = np.concatenate([P, P[:1]])
    s = np.r_[0, np.cumsum(np.maximum(np.linalg.norm(np.diff(P, axis=0), axis=1), 1e-6) ** .6)]
    t = np.linspace(0, s[-1], n)
    return CubicSpline(s, P, bc_type="periodic" if closed else "natural")(t)


def spiral(c, r0, r1, turns, a0=0.0, way=1, n=None, squash=(1, 1)):
    t = np.linspace(0, 1, n or max(24, int(abs(turns) * 26)))
    a = a0 + way * 2 * math.pi * turns * t
    r = r0 + (r1 - r0) * t
    return np.stack([c[0] + r * np.cos(a) * squash[0], c[1] + r * np.sin(a) * squash[1]], 1)


def ring(c, r, squash=(1, 1), n=40):
    return spiral(c, r, r, 1, 0, 1, n, squash)


def zig(p, q, n, amp, soft=True):
    p, q = np.array(p, float), np.array(q, float)
    d = q - p
    m = np.array([-d[1], d[0]]) / np.linalg.norm(d)
    t = np.linspace(0, 1, n * 10 + 1)
    w = np.sin(np.pi * n * t) if soft else 2 / np.pi * np.arcsin(np.sin(np.pi * n * t))
    return p + d * t[:, None] + m * (amp * w)[:, None]


def between(P, Q, n, amp=0.0, lo=.0, hi=1.0):
    P, Q = (np.stack([np.interp(np.linspace(lo, hi, 4 * n + 1), np.linspace(0, 1, len(v)), v[:, i]) for i in (0, 1)], 1) for v in (np.asarray(P, float), np.asarray(Q, float)))
    k = np.arange(4 * n + 1)
    t = (.5 - .5 * np.cos(np.pi * k / 2))[:, None]
    return spl(*(P * (1 - t) + Q * t)[::2], n=n * 22)


class Draw:
    def __init__(self, yarn, flip=1.0, scale=1.0, move=(0, 0)):
        self.y, self.f, self.k, self.m = yarn, flip, scale, np.array(move, float)

    def __call__(self, P, r=.010, z=0.0):
        P = np.asarray(P, float) * [self.f * self.k, self.k] + self.m
        self.y.lay(P, r, z)

    def drop(self, c, r=.016, z=0.0):
        self.y.ball(np.array(c, float) * [self.f * self.k, self.k] + self.m, r, z)


B, M, T = .0205, .0145, .0112


def hatch(d, poly, gap, r, wave=.0, turn=0.0, z=-.004, seed=1):
    P = np.asarray(poly, float)
    c, s = math.cos(turn), math.sin(turn)
    Q = np.stack([P[:, 0] * c + P[:, 1] * s, P[:, 1] * c - P[:, 0] * s], 1)
    Q = np.concatenate([Q, Q[:1]])
    rng = np.random.default_rng(seed)
    y = Q[:, 1].min() + gap * .6
    while y < Q[:, 1].max():
        a, b = Q[:-1], Q[1:]
        k = (a[:, 1] <= y) != (b[:, 1] <= y)
        x = np.sort(a[k, 0] + (y - a[k, 1]) / (b[k, 1] - a[k, 1]) * (b[k, 0] - a[k, 0]))
        for u, v in zip(x[::2], x[1::2]):
            if v - u > r * 3:
                t = np.linspace(u, v, max(4, int((v - u) / .03)))
                w = y + wave * np.sin(t * 34 + y * 60) + rng.normal(0, gap * .05) + gap * .10 * np.sin(t * 5 + rng.uniform(0, 6))
                d(np.stack([t * c - w * s, t * s + w * c], 1), r, z)
        y += gap


def elephant(d):
    back = spl((-.43, .02), (-.44, .17), (-.36, .29), (-.18, .345), (.02, .32), (.13, .275), (.19, .335), (.28, .375), (.37, .33), (.425, .20), (.435, .03), (.40, -.13), (.41, -.27), (.47, -.325), (.525, -.28), (.50, -.22), n=130)
    d(back, B)
    hatch(d, np.concatenate([back[:86], [(.35, .06), (.30, -.09), (-.42, -.09)]]), .036, T * .85)
    d(spl((.35, .06), (.335, -.08), (.325, -.22), (.36, -.36), (.455, -.40), (.555, -.35), (.575, -.25), n=60), M)
    d(between(spl((.39, .03), (.365, -.13), (.37, -.29), (.46, -.36), n=30), spl((.35, .05), (.335, -.08), (.325, -.22), (.38, -.375), n=30), 9), T)
    for x0, x1, x2 in ((-.43, -.41, -.29), (-.22, -.20, -.10), (.07, .09, .19), (.21, .23, .32)):
        d(spl((x0, .02 if x0 < -.4 else -.10), (x1 - .012, -.24), (x1 - .02, -.425), n=24), B)
        d(spl((x2 + .01, -.10), (x2, -.24), (x2 + .012, -.425), n=24), B)
        for y in (-.40, -.355, -.31):
            d([(x1 - .02, y), (x2 + .012, y)], T)
        d(zig((x1 + .045, -.27), (x1 + .045, -.10), 4, .032), T)
    d(spl((-.29, -.10), (-.255, -.075), (-.22, -.10), n=12), M)
    d(spl((-.10, -.10), (-.015, -.125), (.07, -.10), n=16), M)
    d(spiral((.185, .115), .012, .125, 3.1, 1.9, -1, squash=(.92, 1.12)), M, .004)
    d(spiral((-.17, .10), .010, .195, 4.4, 2.2, 1, squash=(1.02, .92)), T)
    d(spl((-.415, .10), (-.40, .22), (-.32, .275), (-.18, .325), n=24), T)
    d(spl((.33, .10), (.40, .06), (.485, .075), (.535, .125), n=20), M, .006)
    d(ring((.335, .235), .024), T, .004)
    d.drop((.335, .235), .009, .006)
    d(spl((-.445, .15), (-.51, .08), (-.50, -.05), (-.525, -.15), n=24), M)
    d(spiral((-.525, -.175), .004, .024, 1.4), T)
    d(spl((-.30, .325), (-.31, .20), (-.245, .115), n=16), T, .005)
    for x in (-.26, -.17, -.08):
        d.drop((x, .375), .017)
    d([(-.36, .345), (.02, .345)], M, .004)


def dancer(d, up=1):
    d(ring((0, .395), .066, (.92, 1.05)), B)
    d(spiral((0, .39), .004, .044, 2.0), T)
    d(spiral((.082, .455), .004, .042, 1.6, 0), M)
    for i, x in enumerate((-.05, 0, .05)):
        d(spl((x * .8, .46), (x * 1.6, .53), (x * 2.2, .575 - abs(x)), n=12), T)
        d.drop((x * 2.3, .585 - abs(x)), .013)
    d([(0, .33), (0, .285)], B)
    for y, w in ((.292, .052), (.268, .075), (.244, .090)):
        d(spl((-w, y + .020), (0, y - .016), (w, y + .020), n=14), T, .004)
    d(spl((-.115, .262), (-.085, .15), (-.055, .055), n=20), B)
    d(spl((.115, .262), (.085, .15), (.055, .055), n=20), B)
    d(zig((0, .215), (0, .07), 5, .050), T)
    d([(-.085, .045), (.085, .045)], B, .004)
    d([(-.090, .015), (.090, .015)], M, .004)
    L = spl((-.10, .265), (-.21, .245), (-.31, .335), (-.33, .47), n=34)
    R = spl((.10, .265), (.21, .225), (.30, .115), (.42, .145), n=34) if up == 1 else L * [-1, 1]
    for q in (L, R):
        d(q, .0185)
        for k in (.55, .63, .85, .92):
            i = int(k * 33)
            t = q[min(33, i + 1)] - q[i - 1]
            m = np.array([-t[1], t[0]]) / np.linalg.norm(t) * .026
            d([q[i] - m, q[i] + m], T, .012)
    for q, a in ((L, 1.6), (R, .3 if up == 1 else 1.5)):
        for g in (-.55, 0, .55):
            v = np.array([math.cos(a + g), math.sin(a + g)]) * .050
            d([q[-1], q[-1] + v], T)
    d(spl((-.085, .0), (-.15, -.13), (-.235, -.29), n=20), B)
    d(spl((.085, .0), (.15, -.13), (.235, -.29), n=20), B)
    hatch(d, [(-.10, .262), (.10, .262), (.05, .05), (-.05, .05)], .030, T * .85)
    for i in range(-5, 6):
        x = i / 5.6
        d(spl((x * .080, .0), (x * .145 + .008 * (i % 2), -.12), (x * .225, -.285), n=20), T)
    hem = spl(*[(-.245 + .49 * k / 12, -.295 - .012 * (k % 2) - .018 * math.sin(math.pi * k / 12)) for k in range(13)], n=60)
    d(hem, M, .004)
    d(hem - [0, .030], M, .004)
    for x in (-.075, .085):
        d(spl((x, -.33), (x * 1.05, -.40), (x * 1.1, -.445), n=12), .0185)
        d([(x * 1.1 - .030, -.415), (x * 1.1 + .030, -.415)], T, .010)
        d(spl((x * 1.1 - .02, -.455), (x * 1.1 + .035 * np.sign(x), -.455), (x * 1.1 + .085 * np.sign(x), -.462), n=8), .015)


def drummer(d):
    d(ring((-.02, .37), .066, (.95, 1.05)), B)
    d(spiral((-.02, .365), .004, .044, 2.0, 1), T)
    d(spl((-.085, .40), (-.13, .47), (-.07, .52), (0, .47), (.05, .43), n=30), M)
    for g in (.1, .35, .6):
        d(spl((-.05, .48), (-.12 - g * .1, .56 - g * .02), (-.20 - g * .12, .565 - g * .12), n=14), T)
    d([(-.02, .305), (-.02, .27)], B)
    d(spl((-.125, .25), (-.105, .12), (-.075, .0), n=20), B)
    d(spl((.085, .25), (.080, .12), (.055, .0), n=20), B)
    for y in (.235, .205, .175):
        d(spl((-.115, y + .008), (-.02, y - .012), (.080, y + .008), n=10), T)
    a, b = spl((-.31, .155), (-.355, .055), (-.30, -.045), n=24), spl((.27, .165), (.325, .065), (.29, -.035), n=24)
    d(a, B, .010), d(b, B, .010)
    d(spl((-.31, .155), (-.27, .055), (-.30, -.045), n=24), M, .010)
    d(spl((-.31, .158), (-.02, .185), (.27, .168), n=24), B, .010)
    d(spl((-.30, -.048), (-.02, -.078), (.29, -.038), n=24), B, .010)
    d(between(spl((-.265, .14), (-.02, .165), (.27, .15), n=20), spl((-.262, -.03), (-.02, -.058), (.29, -.02), n=20), 8), T, .010)
    for x in (-.17, .15):
        d(spl((x, .172), (x + .025, .055), (x, -.066), n=16), M, .013)
    d(spl((-.115, .25), (-.24, .245), (-.355, .175), (-.375, .085), n=26), .0185, .014)
    d(spl((.085, .25), (.22, .265), (.345, .19), (.365, .08), n=26), .0185, .014)
    for p, a in (((-.375, .085), -1.9), ((.365, .08), -1.2)):
        for g in (-.5, 0, .5):
            d([p, (p[0] + .045 * math.cos(a + g), p[1] + .045 * math.sin(a + g))], T, .014)
    d(spl((-.08, -.07), (-.15, -.17), (-.115, -.28), (-.17, -.44), n=30), .020)
    d(spl((.055, -.06), (.17, -.15), (.13, -.29), (.20, -.44), n=30), .020)
    d(spl((-.075, -.075), (-.02, -.20), (.05, -.07), n=20), M)
    d(zig((-.055, -.105), (.035, -.105), 3, .022), T)
    d(spl((-.02, -.14), (-.045, -.24), (-.015, -.33), n=14), M)
    for x, e in ((-.17, -1), (.20, 1)):
        d(spl((x, -.45), (x + e * .04, -.458), (x + e * .09, -.462), n=8), .015)
        for y in (-.40, -.375):
            d([(x - e * .010 - .028, y), (x - e * .010 + .028, y)], T, .012)


def peacock(d):
    d(spl((-.10, -.16), (.03, -.20), (.15, -.13), (.205, .01), (.20, .15), (.245, .27), (.31, .31), n=60), B)
    d(spl((-.10, -.14), (-.06, -.04), (.05, .02), (.115, .10), (.13, .22), (.18, .335), (.265, .375), (.325, .345), (.395, .315), n=60), B)
    d([(.31, .312), (.395, .315)], M)
    d.drop((.272, .338), .011, .004)
    for g in (-.25, .05, .35):
        p = (.235 - g * .15, .372 + g * .01)
        q = (p[0] - .03 - g * .14, p[1] + .085 - abs(g) * .05)
        d([p, q], T)
        d.drop(q, .014)
    d(spiral((.045, -.085), .008, .085, 2.6, .6, 1, squash=(1.12, .86)), M, .004)
    d(between(spl((.13, .02), (.15, .14), (.20, .28), n=20), spl((.185, -.01), (.185, .14), (.235, .27), n=20), 7), T)
    hatch(d, np.concatenate([spl((-.10, -.16), (.03, -.20), (.15, -.13), (.205, .01), (.20, .15), (.245, .27), n=40), spl((.18, .335), (.13, .22), (.115, .10), (.05, .02), (-.06, -.04), (-.10, -.14), n=40)]), .032, T * .85)
    for i, a in enumerate(np.radians(np.linspace(97, 203, 8))):
        L = .56 - .06 * abs(i - 3.5) / 3.5
        p0 = np.array([-.075, -.10]) + .055 * np.array([math.cos(a), math.sin(a)])
        p1 = p0 + (L - .10) * np.array([math.cos(a), math.sin(a)])
        if p1[1] < -.36:
            p1[1] = -.36
        d(spl(tuple(p0), tuple((p0 + p1) / 2 + .02 * np.array([-math.sin(a), math.cos(a)])), tuple(p1), n=24), T)
        c = p1 + .036 * np.array([math.cos(a), math.sin(a)])
        d(spiral(c, .006, .044, 1.9, a + math.pi, 1), M * .9)
        for k in (.42, .60, .78):
            q = p0 + (p1 - p0) * k
            for e in (-1, 1):
                v = np.array([math.cos(a + e * .8), math.sin(a + e * .8)]) * .055
                d([q, q + v], T * .9)
    for x in (.02, .085):
        d(spl((x, -.19), (x + .012, -.30), (x - .005, -.44), n=16), .0135)
        for g in (-2.6, -1.57, -.5):
            d([(x - .005, -.435), (x - .005 + .055 * math.cos(g), -.455 + .012 * math.sin(g))], T)


def deer(d):
    d(spl((-.33, .02), (-.35, .11), (-.27, .165), (-.10, .135), (.07, .145), (.16, .22), (.205, .33), (.26, .385), (.335, .365), (.42, .305), (.435, .275), (.35, .275), (.305, .255), (.275, .14), (.245, .02), (.16, -.055), n=130), B)
    d(spl((-.23, -.045), (-.08, -.03), (.07, -.055), n=24), B)
    hatch(d, [(-.33, .02), (-.35, .11), (-.27, .165), (-.10, .135), (.07, .145), (.16, .22), (.205, .33), (.275, .14), (.245, .02), (.16, -.055), (.07, -.055), (-.08, -.03), (-.23, -.045)], .033, T * .85, .003)
    for x0, k, x1 in ((-.33, -.36, -.30), (-.24, -.21, -.245), (.09, .115, .075), (.17, .215, .195)):
        d(spl((x0, .0 if x0 < -.3 else -.045), (k, -.19), (x1, -.29), (x1 + .008, -.445), n=26), .0165)
        d([(x1 - .02, -.40), (x1 + .036, -.40)], T, .012)
    for e, z in ((1, 0), (-1, .004)):
        A = spl((.262, .39), (.24 - .05 * e, .47), (.20 - .13 * e, .53), (.22 - .20 * e, .605), n=34)
        d(A, M, z)
        for k, L, g in ((.35, .11, .35), (.60, .115, .2), (.82, .09, .1)):
            p = A[int(k * 33)]
            a = 1.35 + e * -g * .3
            d(spl(tuple(p), (p[0] + .035 * e, p[1] + L * .45), (p[0] + .030 * e, p[1] + L), n=12), T, z)
            d.drop((p[0] + .030 * e, p[1] + L), .012)
    d(spl((.235, .345), (.165, .385), (.125, .37), (.205, .315), n=20), M, .005)
    d.drop((.325, .335), .010, .004)
    d(spiral((-.17, .055), .008, .082, 2.6, .3, 1, squash=(1.15, .95)), T)
    d(spiral((.055, .045), .008, .072, 2.3, 2.6, -1), T)
    d(zig((.215, .10), (.27, .26), 4, .025), T)
    d(spl((-.335, .10), (-.40, .115), (-.415, .05), n=12), M)


def tree(d):
    d(spl((-.055, -.445), (-.030, -.25), (-.035, -.05), (-.02, .16), n=30), B)
    d(spl((.055, -.445), (.030, -.25), (.035, -.05), (.02, .16), n=30), B)
    d(zig((0, -.42), (0, .12), 11, .026), T)
    for e in (-1, 1):
        for y, a, L, r in ((-.12, .25, .36, .062), (.02, .55, .34, .058), (.13, .95, .30, .054)):
            p = np.array([e * .032, y])
            q = p + L * np.array([e * math.cos(a), math.sin(a)])
            m = (p + q) / 2 + np.array([0, -.035])
            A = spl(tuple(p), tuple(m), tuple(q), n=26)
            d(A, M)
            d(spiral((q[0] + e * r * .3, q[1] + r * .85), .006, r, 2.3, -math.pi / 2, e), M)
            for k, s in ((.40, 1), (.62, -1), (.80, 1)):
                b = A[int(k * 25)]
                g = math.atan2(*(A[-1] - A[12])[::-1]) + s * 1.0
                c = b + .075 * np.array([math.cos(g), math.sin(g)])
                d([b, c], T)
                d(spiral(c + .024 * np.array([math.cos(g), math.sin(g)]), .004, .026, 1.4, g + math.pi), T)
        d(spl((e * .055, -.445), (e * .12, -.43), (e * .19, -.462), n=14), M)
        c = np.array([e * .235, -.235])
        d(spl((c[0] - e * .075, c[1] - .015), (c[0], c[1] - .045), (c[0] + e * .075, c[1] + .01), (c[0] + e * .105, c[1] + .055), (c[0] + e * .14, c[1] + .045), n=30), M)
        d(spl((c[0] - e * .13, c[1] + .035), (c[0] - e * .05, c[1] + .035), (c[0] + e * .06, c[1] + .06), (c[0] + e * .105, c[1] + .075), n=24), M)
        d([(c[0], c[1] - .045), (c[0], -.445)], T)
    d(spiral((0, .245), .008, .080, 2.7, -math.pi / 2), M)
    d(ring((0, .245), .100), T)
    for i in range(9):
        a = math.radians(-20 + 220 * i / 8)
        d([(.100 * math.cos(a), .245 + .100 * math.sin(a)), (.150 * math.cos(a), .245 + .150 * math.sin(a))], T)
        d.drop((.158 * math.cos(a), .245 + .158 * math.sin(a)), .013)


def rider(d):
    d(spl((-.36, .03), (-.375, .115), (-.28, .155), (-.10, .10), (.06, .12), (.15, .22), (.215, .32), (.29, .335), (.37, .245), (.43, .165), (.405, .13), (.33, .165), (.275, .18), (.245, .06), (.17, -.05), n=120), B)
    d(spl((-.25, -.055), (-.08, -.045), (.08, -.06), n=24), B)
    hatch(d, [(-.36, .03), (-.375, .115), (-.28, .155), (-.10, .10), (.06, .12), (.15, .22), (.215, .32), (.29, .335), (.275, .18), (.245, .06), (.17, -.05), (.08, -.06), (-.08, -.045), (-.25, -.055)], .033, T * .85, .003)
    for x0, k, x1 in ((-.36, -.385, -.33), (-.26, -.225, -.255), (.09, .13, .10), (.18, .26, .235)):
        d(spl((x0, .0 if x0 < -.3 else -.05), (k, -.19), (x1, -.30), (x1 + .01, -.445), n=26), .0175)
        d([(x1 - .022, -.405), (x1 + .04, -.405)], T, .012)
    d(between(spl((.13, .20), (.18, .29), (.235, .34), n=20), spl((.075, .235), (.12, .33), (.20, .395), n=20), 6), T)
    d(spl((-.37, .10), (-.45, .10), (-.475, -.02), (-.455, -.17), n=26), M)
    d(spl((-.375, .08), (-.425, .06), (-.435, -.05), (-.42, -.15), n=26), T)
    d.drop((.305, .27), .010, .004)
    d(spl((.375, .19), (.25, .14), (.10, .215), (-.01, .235), n=26), T, .006)
    d(spl((-.12, .13), (-.105, .24), (-.115, .335), n=16), B, .004)
    d(spl((.01, .13), (.0, .24), (-.005, .335), n=16), B, .004)
    d(zig((-.055, .14), (-.055, .325), 5, .038), T, .004)
    d(ring((-.055, .425), .060), B)
    d(spiral((-.055, .42), .004, .040, 1.9), T)
    d(spl((-.11, .47), (-.055, .535), (0, .47), n=18), M)
    d([(-.055, .53), (-.055, .585)], T)
    d.drop((-.055, .592), .014)
    d(spl((-.11, .325), (-.215, .285), (-.255, .385), n=22), .0165, .006)
    d([(-.255, .20), (-.255, .56)], T, .008)
    d(spl((-.29, .53), (-.255, .60), (-.22, .53), n=14), T, .008)
    d(spl((-.02, .13), (.055, .02), (.035, -.10), (.085, -.125), n=22), .0165, .010)
    d(spiral((-.20, .035), .008, .072, 2.3, .4), T)
    d([(-.17, .118), (.075, .118)], M, .007)
    d(zig((-.15, .075), (.02, .075), 6, .022), T, .006)


def sun(d):
    d(spiral((0, 0), .008, .150, 4.3, 0), M)
    d(ring((0, 0), .172, n=60), B)
    d(ring((0, 0), .262, n=80), M)
    n = 16
    for i in range(n):
        a = 2 * math.pi * i / n
        b = a + math.pi / n
        u, v = np.array([math.cos(a), math.sin(a)]), np.array([math.cos(b), math.sin(b)])
        d([u * .172, v * .262], T), d([v * .262, u * .172 if False else np.array([math.cos(a + 2 * math.pi / n), math.sin(a + 2 * math.pi / n)]) * .172], T)
        L = .46 if i % 2 == 0 else .36
        d([v * .262 if False else u * .262, u * L], M)
        if i % 2 == 0:
            d(spiral(u * (L + .040), .005, .042, 1.8, a + math.pi), M)
        else:
            d.drop(u * (L + .012), .017)


FIGURES = [elephant, dancer, drummer, peacock, tree, rider, sun, deer]
PLACE = {elephant: (.90, (-.02, -.062)), peacock: (.92, (.05, -.036)), deer: (.95, (-.01, -.022)), rider: (.96, (0, -.018)), drummer: (.97, (0, -.013)), tree: (1.0, (0, 0))}


class Trace:
    def __init__(self):
        self.q = []

    def lay(self, P, r, z=0.0):
        self.q.append((np.asarray(P, float), float(np.max(r)), z))

    def ball(self, c, r, z=0.0):
        pass


def bodies(k, least=.0155, long=.09):
    t = Trace()
    d, f = Draw(t), FIGURES[k]
    if f is dancer:
        f(d, 1 if k % 2 else 0)
    elif f is sun:
        f(d)
    else:
        s, m = PLACE[f]
        f(Draw(t, scale=s, move=m))
    return [(P, r, z) for P, r, z in t.q if r >= least and np.linalg.norm(np.diff(P, axis=0), axis=1).sum() > long]


def lace(d, W, H, inner=.090, waves=9):
    q = lambda k: [(0, H / 2 * k), (W / 2 * k, 0), (0, -H / 2 * k), (-W / 2 * k, 0)]
    a, b = q(1.0), q(1 - inner / (W / 2) * 1.35)
    for i in range(4):
        d([b[i], b[(i + 1) % 4]], M)
        p, r = np.array([a[i], a[(i + 1) % 4]]), np.array([b[i], b[(i + 1) % 4]])
        t = np.linspace(.055, .945, waves * 2 + 1)
        P = [tuple((p if k % 2 else r)[0] * (1 - v) + (p if k % 2 else r)[1] * v) for k, v in enumerate(t)]
        d(spl(*P, n=waves * 20), T)
        d([a[i], b[i]], M)
    return b


def hold(d, W, H, k, y0, ys):
    wide = lambda y: W / 2 * (k - abs(y) / (H / 2)) * 1.0
    for y, r in ys:
        d([(-wide(y), y), (wide(y), y)], r)
    return wide


def cell_(k, w=1024, h=1024):
    W, H = CELL
    y = Yarn(W, H, w, h, -W / 2, -H / 2)
    d = Draw(y)
    lace(d, W, H)
    f = FIGURES[k]
    s = 1 - .09 / (W / 2) * 1.35
    base = -.462
    if f is sun:
        f(d)
        for a in (0, math.pi):
            e = math.cos(a)
            d([(e * .535, 0), (e * W / 2 * s, 0)], M)
        for e in (1, -1):
            d([(0, e * .535), (0, e * H / 2 * s)], M)
            for g in (1, -1):
                d(spiral((g * .085, e * .69), .006, .060, 2.0, math.pi * (0 if g < 0 else 1), g * e), M)
        return y
    wide = lambda v: W / 2 * (s - abs(v) / (H / 2))
    d([(-wide(base - .015), base - .015), (wide(base - .015), base - .015)], B)
    d([(-wide(base - .075), base - .075), (wide(base - .075), base - .075)], M)
    n = 8
    q = wide(base - .045)
    d(zig((-q, base - .045), (q, base - .045), n, .026), T)
    for e in (1, -1):
        d(spiral((e * .070, base - .150), .006, .054, 2.0, math.pi * (0 if e < 0 else 1), -e), M)
    d([(0, base - .075), (0, -H / 2 * s)], M)
    top = {tree: .43, dancer: .60, drummer: .60, elephant: .40, peacock: .44, deer: .50, rider: .60}[f]
    if f is dancer:
        f(d, 1 if k % 2 else 0)
    else:
        k_, m_ = PLACE[f]
        f(Draw(y, scale=k_, move=m_))
    c = .745
    if f in (tree, elephant, peacock):
        c = .64
        for e in (1, -1):
            d(spl((e * .30, wide(0) * 0 + .50), (e * .20, .56), (e * .10, .58), n=16), M) if f is not peacock else None
    d(spiral((-.052, c), .006, .050, 1.9, 0, 1), M)
    d(spiral((.052, c), .006, .050, 1.9, math.pi, -1), M)
    d([(0, c), (0, H / 2 * s)], M)
    for e in (1, -1):
        for v in (.20, -.16):
            x = wide(v)
            L = {elephant: (.10, .16), dancer: (.22, .30), drummer: (.17, .27), peacock: (.12, .22), tree: (.16, .24), rider: (.12, .22), deer: (.16, .24)}[f][0 if v > 0 else 1]
            d(spiral((e * (x - .055), v), .005, .048, 1.8, math.pi if e < 0 else 0, e), M)
            d(spiral((e * (x - .055), v - .100 if v < 0 else v + .100), .004, .034, 1.5, math.pi if e < 0 else 0, -e), T)
    return y


def pattern_(k, w=512, h=512):
    W, H = LACE
    y = Yarn(W, H, w, h, -W / 2, -H / 2)
    d = Draw(y)
    s = 1 - .075 / (W / 2) * 1.35
    lace(d, W, H, .075, 7)
    wide = lambda v: W / 2 * (s - abs(v) / (H / 2))
    if k == 0:
        for e in (1, -1):
            for g in (1, -1):
                d(spiral((e * .135, g * .155), .008, .125, 2.7, math.pi if e > 0 else 0, e * g), B * .9)
            d(spiral((e * .40, 0), .006, .085, 2.2, 0 if e > 0 else math.pi, e), M)
            d([(0, e * .28), (0, e * H / 2 * s)], M)
        d([(-.32, 0), (.32, 0)], M)
    elif k == 1:
        for r in (.10, .20, .30, .40):
            q = [(0, H / W * r), (r, 0), (0, -H / W * r), (-r, 0), (0, H / W * r)]
            for i in range(4):
                d([q[i], q[i + 1]], M if r in (.10, .30) else B * .9)
        for e in (1, -1):
            d([(e * .40, 0), (e * W / 2 * s, 0)], M), d([(0, e * .47), (0, e * H / 2 * s)], M)
        d(between([(0, H / W * .30), (.30, 0)], [(0, H / W * .20), (.20, 0)], 5), T), d(between([(0, -H / W * .30), (-.30, 0)], [(0, -H / W * .20), (-.20, 0)], 5), T)
        d(between([(0, -H / W * .30), (.30, 0)], [(0, -H / W * .20), (.20, 0)], 5), T), d(between([(0, H / W * .30), (-.30, 0)], [(0, H / W * .20), (-.20, 0)], 5), T)
    elif k == 2:
        d(ring((0, 0), .27, n=70), B * .9), d(ring((0, 0), .085, n=40), B * .9)
        for i in range(12):
            a = i * math.pi / 6
            u = np.array([math.cos(a), math.sin(a)])
            d([u * .085, u * .27], M)
            d(spiral(u * .315, .005, .042, 1.6, a + math.pi), M)
        d(spiral((0, 0), .006, .065, 2.0), M)
        for e in (1, -1):
            d([(e * .36, 0), (e * W / 2 * s, 0)], M), d([(0, e * .36), (0, e * H / 2 * s)], M)
    elif k == 3:
        for i in range(-3, 4):
            v = i * .165
            x = wide(v) - .01
            d(zig((-x, v), (x, v), max(3, int(x / .055)), .048), M if i % 2 else B * .9)
    elif k == 4:
        d(spl((-.30, 0), (0, .20), (.30, .0), n=50), B * .9), d(spl((-.30, 0), (0, -.20), (.30, 0), n=50), B * .9)
        d(spl((.30, 0), (.40, .10), (.45, .13), n=16), M), d(spl((.30, 0), (.40, -.10), (.45, -.13), n=16), M), d([(.44, .13), (.40, 0), (.44, -.13)], M)
        d(spiral((-.19, .035), .005, .035, 1.6), T)
        for x in (-.10, -.03, .04, .11, .18, .24):
            h_ = .20 * (1 - (x / .30) ** 2)
            d(spl((x, h_ * .95), (x + .035, 0), (x, -h_ * .95), n=16), T)
        for e in (1, -1):
            d(zig((-wide(e * .34) + .01, e * .34), (wide(e * .34) - .01, e * .34), 7, .026), M)
            d(spiral((0, e * .52), .006, .070, 2.2, -e * math.pi / 2), M)
        d([(-.30, 0), (-W / 2 * s, 0)], M), d([(.45, 0), (W / 2 * s, 0)], M)
    elif k == 5:
        for i in range(8):
            a = i * math.pi / 4 + math.pi / 8
            u, m = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
            for e in (1, -1):
                d(spl((0, 0), tuple(u * .17 + m * e * .075), tuple(u * .34), n=24), M)
            d([u * .06, u * .28], T)
        d(spiral((0, 0), .005, .050, 1.8), M, .006)
        d(ring((0, 0), .36, (1, 1.12), n=80), B * .9)
        for e in (1, -1):
            d([(e * .36, 0), (e * W / 2 * s, 0)], M), d([(0, e * .40), (0, e * H / 2 * s)], M)
    elif k == 6:
        for i in range(-2, 3):
            x = i * .16
            h_ = H / 2 * (s - abs(x) / (W / 2)) - .02
            d(spl(*[(x + .035 * math.sin(j * math.pi / 2), -h_ + 2 * h_ * j / 16) for j in range(17)], n=120), B * .9 if i % 2 == 0 else M)
            for j in range(-3, 4):
                if abs(j * .15) < h_ - .05 and i % 2 == 0:
                    d.drop((x, j * .15), .020, .004)
    else:
        for e in (1, -1):
            for g in (1, -1):
                d(spl((0, 0), (e * .10, g * .16), (e * .24, g * .22), (e * .30, g * .10), (e * .20, g * .055), (e * .16, g * .11), n=60), M)
            d(spiral((e * .42, 0), .006, .080, 2.0, 0 if e > 0 else math.pi, e), M)
            d(spiral((0, e * .42), .006, .095, 2.3, -e * math.pi / 2, 1), B * .9)
            d([(0, 0), (0, e * .33)], M), d([(0, 0), (e * .34, 0)], M)
    return y


def cell(k, w=1024, h=1024):
    y = cell_(k, w, h)
    y.tied = y.tie(T)
    return y


def pattern(k, w=512, h=512):
    y = pattern_(k, w, h)
    y.tied = y.tie(M)
    return y


if __name__ == "__main__":
    from PIL import Image
    def shade(y):
        s = y.slope(.7)
        n = np.dstack([-s, np.ones(s.shape[:2])])
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        l = np.clip(n @ np.array([-.45, .6, .66]), 0, 1)
        on = y.Z > -.9
        c = np.array([214, 158, 82.]) * (.25 + .9 * l[..., None])
        return Image.fromarray(np.where(on[..., None], c, [40, 48, 70]).clip(0, 255).astype(np.uint8)[::-1])
    q = [np.asarray(shade(cell(k, 640, 760))) for k in range(8)]
    Image.fromarray(np.concatenate([np.concatenate(q[:4], 1), np.concatenate(q[4:], 1)])).save("../see/figures.png")
    q = [np.asarray(shade(pattern(k, 512, 608))) for k in range(8)]
    Image.fromarray(np.concatenate([np.concatenate(q[:4], 1), np.concatenate(q[4:], 1)])).save("../see/lace.png")
