"""Voice: a sheet of bell metal, struck once and stopped in the middle of its wave."""
import math
import sys

import numpy as np

import horns as H
import leaves
import skins
from parts import *
from ring import A0, A1, Room, plan, pt, r3, smooth, soften, unit

P_ = plan()
Y = P_["floors"]["voice"]
EDGE = P_["lay"]["voice"]["edge"]
w_ = lambda a: np.radians((np.asarray(a, float) - 13.4) * (900 / 153.2))
inner = lambda a: 14.3 - 2.3 * np.sin(w_(a))
outer = lambda a: 23.2 - 2.3 * np.sin(w_(a))
vault = lambda r: Y + 3.4 + 6.2 * (np.maximum(np.asarray(r, float) - 11.3, 0) / 14.6) ** 2.1
SWELL = (59.36, 120.64)
FINE = np.linspace(A0 - 1, A1 + 1, 3000)
ALONG = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pt(outer(FINE), FINE, 0), axis=0), axis=1))]
s_of, a_of = lambda a: np.interp(a, FINE, ALONG), lambda s: np.interp(s, ALONG, FINE)
GONG_Y, GONG_R = 3.24, 2.40
DOOR = dict(w=1.5, spring=2.35, rise=.95)
DADO, CORNICE = .66, .42


def into(a, r=outer, sign=-1):
    return line(r, float(a), float(a) + 1e-3, 1, 0, 0, sign)[1][0]


def dirs(r, sign):
    S = line(r, A0 - .6, A1 + .6, 1200, 0, 0, sign)[1]
    g = np.linspace(A0 - .6, A1 + .6, 1201)
    return lambda a: np.stack([np.interp(a, g, S[:, i]) for i in range(3)], -1)


OUT_N, IN_N = dirs(outer, -1), dirs(inner, 1)


def ripple(a, y):
    """Rings run out from each gong and pass through one another."""
    d = 0
    for c in SWELL:
        q = np.hypot(s_of(a) - s_of(c), y - Y - GONG_Y)
        d = d + .072 * np.exp(-np.maximum(q - 2.8, 0) / 6.5) * np.cos(TAU * (q - 2.7) / 1.18) * smooth(2.0, 3.1, q)
    return d * smooth(DADO, DADO + .7, y - Y) * smooth(0, 1.1, vault(outer(a)) - CORNICE - y) * smooth(A0, A0 + 2.5, a) * smooth(A1, A1 - 2.5, a)


def sheet_east(R):
    f = lambda u, v: (lambda y: pt(outer(u), u, y) + OUT_N(u) * ripple(u, y)[..., None])(Y + .5 + (vault(outer(u)) + .30 - Y - .5) * v)
    n = 136
    cut = a_of(np.linspace(s_of(A0 - .3), s_of(A1 + .3), n + 1))
    for i in range(4):
        k = slice(i * n // 4, (i + 1) * n // 4 + 1)
        R.surface("v-wall", f, cut[k], np.linspace(0, 1, 15), lambda P: -P * [1, 0, 1], shift=(s_of(cut[k][0]), 0))


def moulding(R, r, sign, y, prof, skin, n, tile=None, a0=A0 - .1, a1=A1 + .1, dens=.9):
    C, S = line(r, a0, a1, n, y, 0, sign)
    R.swept(skin, C, S, prof, dens=dens, tile=tile)


def skirting(R, r, sign, n=64):
    """Foot of the wall: a roll, a band of petals, a roll, and behind its lip the trough of light."""
    moulding(R, r, sign, Y, [(.17, -.02), (.17, .08), (.152, .112), (.105, .13)], "v-bronze", n)
    moulding(R, r, sign, Y, [(.105, .125), (.080, .525)], "v-petals", n, tile=1.6)
    moulding(R, r, sign, Y, [(.080, .52), (.130, .54), (.150, .59), (.140, .635), (.116, .650), (.105, .600)], "v-brass", n)
    moulding(R, r, sign, Y, [(.107, .602), (-.02, .602)], "v-trough", n)


def cornice(R, r, sign, n=60):
    C, S = line(r, A0 - .1, A1 + .1, n, 0, 0, sign)
    C[:, 1] = vault(r(np.linspace(A0 - .1, A1 + .1, n + 1)))
    R.swept("v-bronze", C, S, [(-.02, -CORNICE), (.055, -CORNICE + .015), (.075, -.36), (.055, -.32), (.060, -.30)], dens=.8)
    R.swept("v-petals", C, S, [(.060, -.30), (.200, .02)], dens=.8, tile=1.6)
    R.swept("v-brass", C, S, [(.195, -.02), (.250, -.005), (.268, .045), (.24, .11), (.10, .30)], dens=.6)


def inside_wall(R):
    """The wall towards the shaft carries the shaft's own waves, gold on a dark ground, in panels between ribs."""
    k = 13
    a = np.linspace(A0 - .3, A1 + .3, k * 8 + 1)
    f = lambda u, v: pt(inner(u), u, Y + .5 + (vault(inner(u)) + .30 - Y - .5) * v)
    for i in range(k):
        R.surface("v-wave", f, a[i * 8:i * 8 + 9], np.linspace(0, 1, 6), lambda P: P * [1, 0, 1], shift=(.9 * i, 0))
    for i in range(1, k):
        c = a[i * 8]
        t = unit(np.cross([0, 1, 0], IN_N(c)))
        p, top = pt(inner(c), c, 0), float(vault(inner(c)))
        path = np.stack([p + [0, y, 0] for y in np.linspace(Y + .62, top - .30, 4)])
        R.swept("v-bronze", path, np.repeat(t[None], 4, 0), soften([(-.11, -.02), (-.11, .045, .012), (-.055, .055, .01), (-.045, .10, .02), (0, .125, .03), (.045, .10, .02), (.055, .055, .01), (.11, .045, .012), (.11, -.02)], .02)[::-1], up=IN_N(c), dens=.7)


def gong(R, c):
    n = OUT_N(c)
    p = pt(outer(c), c, Y + GONG_Y) + n * .82
    k = GONG_R
    face = [(k * .965, .030), (k * .90, .012), (k * .66, .052), (k * .60, .030), (k * .36, .075), (k * .30, .060), (k * .245, .100), (k * .19, .205), (k * .10, .262), (.004, .275)]
    R.turned("v-disc", soften(face, .04, 2), p, 48, axis=n, dens=1.6, flat=True)
    R.turned("v-gong", soften([(k - .02, -.28), (k + .02, -.08, .04), (k, .0, .03), (k * .965, .030)], .02, 3), p, 48, axis=n, dens=1.2)
    for v, w, z in ((.945, .050, .024), (.63, .042, .041), (.33, .036, .067)):  # rings beaten up from behind and polished
        R.turned("v-horn", [(k * v + w * math.cos(g), z - .010 + w * .8 * math.sin(g)) for g in np.linspace(0, np.pi, 5)], p, 48, axis=n, dens=.6)
    R.turned("v-bronze", soften([(k - .03, -.28), (k * .5, -.22), (1e-9, -.14)], .02, 3), p, 28, axis=n, dens=.3, inside=True)
    t = unit(np.cross([0, 1, 0], n))
    for s in (-1, 1):
        a = p + t * s * k * .40 + np.array([0, k * .945, 0]) - n * .09
        b = np.array([a[0], Y + GONG_Y + k + .95, a[2]])  # straight above: the chains hang plumb
        R.turned("v-brass", half(.055, .016, 5, -90, 270), a - [0, .035, 0], 12, axis=t, dens=.4)  # the eye on the rim that takes the chain
        m = 9
        for j in range(m):
            e = a + (b - a) * (j + .5) / m
            g = np.linspace(0, TAU, 7)
            v = t if j % 2 else n
            R.tube("v-brass", e + np.sin(g)[:, None] * v * .026 + np.cos(g)[:, None] * np.array([0, 1, 0]) * (np.linalg.norm(b - a) / m * .74), .015, 3, dens=.3)
        R.turned("v-brass", soften([(1e-9, .0), (.06, .02), (.075, .06), (.05, .10), (.05, 1.05)], .02), b + n * .10, 12, axis=-n, dens=.4)
    beam(R, p + n * 1.5 + [0, 3.5, 0], p + n * .1 - [0, .3, 0], 120, (1, .87, .68), (2.6, .22), 80, t)  # along the face from above: it finds every dent, and its mirror image falls to the floor


def bells_row(R, c, count=7):
    """Bells of one shape and falling size on one bar: a scale one can read from the wall."""
    n, t = OUT_N(c), unit(np.cross([0, 1, 0], OUT_N(c)))
    base = pt(outer(c), c, 0) + n * .52
    y = Y + 4.35
    R.tube("v-bronze", [base + t * u + [0, y, 0] for u in np.linspace(-2.25, 2.25, 7)], .045, 10, dens=.6)
    for s in (-1, 1):
        R.turned("v-brass", soften([(1e-9, -.02), (.075, 0), (.085, .05), (.05, .10), (.05, .14)], .02), base + t * s * 2.27 + [0, y, 0], 16, axis=-t * s, dens=.5)
        R.tube("v-bronze", [base + t * s * 1.9 + [0, y, 0], base + t * s * 1.9 + [0, y + .10, 0] - n * .30, base + t * s * 1.9 + [0, y + .06, 0] - n * .62], .032, 8, dens=.5)
    for j in range(count):
        u = -1.72 + 3.44 * j / (count - 1)
        k = .300 * 2 ** (-j / 9)
        top = y - .10 - .12
        q = soften([(.012, .02), (.30 * k, .0, .02), (.52 * k, -.12 * k, .05), (.60 * k, -.55 * k, .15), (.70 * k, -1.35 * k, .3), (.94 * k, -1.86 * k, .06), (1.0 * k, -2.0 * k, .01), (.93 * k, -2.02 * k)], .02)
        p = base + t * u + [0, top, 0]
        R.turned("v-gong", q[::-1], p, 26, dens=1.2, cuts=(len(q) // 4, len(q) // 2, len(q) - 5))
        R.turned("v-bronze", [(.012, -.10 * k), (.50 * k, -.35 * k), (.60 * k, -1.3 * k), (.94 * k, -2.0 * k)][::-1], p, 18, dens=.3, inside=True)
        R.turned("v-bronze", soften([(1e-9, -2.12 * k), (.10 * k, -2.02 * k), (.10 * k, -1.86 * k), (.03 * k, -1.72 * k), (.02 * k, -.2 * k)], .01), p, 10, dens=.3)
        R.tube("v-brass", [p + [0, .0, 0], p + [0, .11, 0], p + [0, .23, 0]], .02, 7, dens=.3)
    for u in (-1.35, 0, 1.35):  # the bells' own light, from the front and a little above
        beam(R, base + n * 2.1 + t * (u + .5) + [0, y + 1.0, 0], base + t * u + [0, y - .35, 0], 62, (1, .90, .74), (.7, .25), 60)


def pipes_west(R):
    """The Blown: the wall is a row of pipes; where the wave swells they rise and open as horns."""
    top = lambda a: Y + 3.0 + 1.15 * np.cos(np.radians((a - SWELL[0]) * 360 / (SWELL[1] - SWELL[0]))) + .0 * a
    s0, s1 = s_of(A0) + .05, s_of(A1) - .05
    n = int((s1 - s0) / .33)
    for i in range(n):
        a = a_of(s0 + (s1 - s0) * (i + .5) / n)
        k = (s1 - s0) / n / 2 * .97
        nn = OUT_N(a)
        h = float(top(a)) + .10 * math.sin(i * 2.399) - Y
        p = pt(outer(a), a, Y) + nn * .035
        R.turned("v-pipe", [(k, .55), (k, h - .09), (k * 1.10, h - .05), (k * .86, h)], p, 6, up=nn, share=.62, a0=-TAU * .31, dens=.8)
        R.turned("v-dark", [(k * .87, h - .004), (1e-9, h - .10)], p, 7, dens=.2, flat=True)
    f = lambda u, v: (lambda y: pt(outer(u), u, y) + OUT_N(u) * (.030 * np.sin(s_of(u) * TAU / 1.9) * smooth(2.2, 4.6, y - Y) * smooth(0, 1, vault(outer(u)) - CORNICE - y))[..., None])(Y + .5 + (vault(outer(u)) + .30 - Y - .5) * v)
    cut = a_of(np.linspace(s_of(A0 - .3), s_of(A1 + .3), 161))
    for i in range(4):
        R.surface("v-gold", f, cut[i * 40:i * 40 + 41], np.linspace(0, 1, 16), lambda P: -P * [1, 0, 1], shift=(s_of(cut[i * 40]) + 3.3, 1.1))


def horns(R, c, count=7):
    n, t = OUT_N(c), unit(np.cross([0, 1, 0], OUT_N(c)))
    base = pt(outer(c), c, Y) + n * .46
    for j in range(count):
        u = (j - (count - 1) / 2)
        k = .56 - .06 * abs(u)
        y1 = 5.35 - .50 * abs(u) - .10 * (j % 2)
        way = np.array([(u * .20, .10, 0), (u * .20, 1.4, 0), (u * .25, 2.7, .0), (u * .50, y1 - .80, .04), (u * .74, y1 - .24, .20), (u * .86, y1 + .02, .56)])
        s = np.linspace(0, 1, len(way))
        from scipy.interpolate import PchipInterpolator
        g = np.linspace(0, 1, 15)
        q = np.stack([PchipInterpolator(s, way[:, i])(g) for i in range(3)], 1)
        C = base + q[:, :1] * t + q[:, 1:2] * np.array([0, 1, 0]) + q[:, 2:] * n
        R.tube("v-brass", C, .050 + .042 * g ** 2, 9, dens=.8)
        ax = unit(C[-1] - C[-2])
        e = np.linspace(0, 1, 9)
        r = .092 + (k - .092) * e ** 3.2
        z = .74 * e
        R.turned("v-gong", np.stack([r, z], 1), C[-1] - ax * .03, 22, axis=ax, dens=1.2, cuts=(4, 6, 7))
        R.turned("v-brass", [(k - .004, .728), (k + .016, .730), (k + .020, .744), (k * .965, .746)], C[-1] - ax * .03, 22, axis=ax, dens=.8)
        R.turned("v-brass", np.stack([r * .97, z + .004], 1), C[-1] - ax * .03, 22, axis=ax, dens=1.2, inside=True, cuts=(4, 6, 7))
        for v in (.30, .55, .78):
            i = int(v * 14)
            R.turned("v-bronze", half(.050 + .042 * g[i] ** 2 - .004, .020, 4), C[i], 9, axis=unit(C[i + 1] - C[i - 1]), dens=.4)
        R.turned("v-bronze", soften([(.10, 0), (.10, .08), (.05, .14), (.045, .20)], .02), base + t * u * .20, 14, dens=.5)
    beam(R, base + n * 3.0 + t * 1.3 + [0, 6.0, 0], base + [0, 4.4, 0] + n * .4, 120, (1, .88, .70), (.5, .5), 85)


def floor(R):
    a = np.linspace(A0 - .28, A1 + .28, 97)
    flat = lambda P: np.stack([P[..., 0], -P[..., 2]], -1)
    for i in range(8):
        b = a[i * 12:i * 12 + 13]
        P = np.stack([pt(inner(b) - .06 + (outer(b) - inner(b) + .12) * v, b, Y) for v in np.linspace(0, 1, 5)])
        R.add("v-floor", P, np.broadcast_to([0, 1, 0], P.shape), flat(P), look=(0, 1, 0))


def inlay(R, C, S, w=.022, h=.005):
    R.swept("v-line", C, S, [(-w - .006, 0), (-w, h), (w, h), (w + .006, 0)][::-1], dens=.4)


def lines(R, west):
    """Brass in the floor. Along the hall the wave of the wall; round each gong the rings that answer a step."""
    for k, v in enumerate((.17, .5, .83)):
        r = lambda a, v=v: inner(a) + (outer(a) - inner(a)) * v
        C, S = line(r, A0 + .1, A1 - .1, 60, Y)
        inlay(R, C, S, .024 if k == 1 else .012)
    for c in SWELL:
        o = pt(outer(c), c, Y)
        for q in (3.3, 3.8, 4.5, 5.4, 6.6):
            g = np.linspace(0, TAU, 161)
            C = o + q * np.stack([np.sin(g), 0 * g, -np.cos(g)], 1)
            r, a = np.hypot(C[:, 0], C[:, 2]), np.degrees(np.arctan2(C[:, 0], -C[:, 2])) % 360
            ok = (r < outer(a) - .19) & (r > inner(a) + .19) & (a > A0 + .4) & (a < A1 - .4)
            runs = np.split(np.arange(161), np.flatnonzero(np.diff(ok.astype(int))) + 1)
            for m in runs:
                if ok[m[0]] and len(m) > 4:
                    m = m[::2] if len(m) % 2 else np.r_[m[::2], m[-1]]
                    inlay(R, C[m] + [0, .0012, 0], unit(C[m] - o), .036 - .0038 * q)


def ends(R):
    for a, s in ((A0, 1), (A1, -1)):
        f = lambda r, y, a=a: pt(r, a, y + Y)
        n = unit(pt(1, a + 90 * s, 0))
        x0, x1 = float(inner(a)) - .1, float(outer(a)) + .1
        pierced(R, "v-bossed", f, x0, x1, 18.7, DOOR["w"], DOOR["spring"], DOOR["rise"], lambda x: vault(x) - Y + .30, n)
        frame(R, "v-brass", f, n, 18.7, DOOR["w"], DOOR["spring"], DOOR["rise"])


def hanging(R):
    """The leaves that carry the wave, and the rails they hang from."""
    here = list(leaves.places(s_of, a_of, SWELL))
    k, w = leaves.LONG, leaves.WIDE / 2
    rng = np.random.default_rng(4)
    for s, y, a in here:
        lean, twist = rng.normal(0, .045), rng.normal(0, .11)  # no two hang quite alike, so each mirrors another part of the room
        n, p = OUT_N(a), pt(outer(a), a, Y + y) + OUT_N(a) * leaves.OFF
        t = unit(np.cross([0, 1, 0], n))
        n, t = n * math.cos(twist) + t * math.sin(twist), t * math.cos(twist) - n * math.sin(twist)
        n = unit(n + np.array([0, lean, 0]))
        size, curl = rng.uniform(.90, 1.08), rng.uniform(.02, .07)  # each is cut by hand and a little bent, its tip most
        q = np.array([(m * x, v) for m in (1, -1) for x, v in leaves.HALF]) * [w * size, k * size]
        out = .035 * (1 - np.abs(q[:, 0]) / w) + curl * (q[:, 1] / k) ** 2 - q[:, 1] * lean  # folded along its rib
        P = p + q[:, :1] * t - (q[:, 1:] + .015) * np.array([0, 1, 0]) + out[:, None] * n
        side = np.sign(q[:, :1]) * np.minimum(1, np.abs(q[:, :1]) / w * 1.6)
        N = n + side * t * .34 + (2 * curl * q[:, 1:] / k ** 2) * np.array([0, 1, 0])
        R.add("v-leaf", P, N, q, np.array([(0, 1, 2), (0, 2, 3), (0, 3, 4), (5, 6, 7), (5, 7, 8), (5, 8, 9)]), look=n, dens=.6)
    g = [float(s_of(c)) for c in SWELL]
    for k in range(len(leaves.RAILS)):
        for lo, hi in ((A0 + .5, SWELL[0] - 6.6), (SWELL[0] + 6.6, SWELL[1] - 6.6), (SWELL[1] + 6.6, A1 - .5)):
            m = max(6, int((hi - lo) / 1.5))
            C, _ = line(outer, lo, hi, m, 0, leaves.OFF, -1)
            C[:, 1] = Y + leaves.rail(k, s_of(np.linspace(lo, hi, m + 1)), g)
            R.tube("v-bronze", C, .011, 3, dens=.2)


def bell_of(R, top, high, wide, skin="v-old", n=26):
    """A plain bell of a true size, only for the drawings: it keeps the place until the measured work comes."""
    k, h = wide / 2, high
    q = soften([(k * .93, 0), (k, .012 * h), (k * .93, .10 * h, .05 * h), (k * .74, .38 * h, .15 * h), (k * .62, .72 * h, .08 * h), (k * .30, .80 * h, .02 * h), (1e-9, .82 * h)], .01)
    R.turned(skin, q, top, n, dens=1.5)
    g = np.linspace(0, np.pi, 9)
    R.tube(skin, np.asarray(top) + np.stack([np.cos(g) * k * .30, .80 * h + np.sin(g) * .19 * h, 0 * g], 1), .10 * k, 6, dens=.5)


LONG = dict(k=.50, long=.78, shape=1.15, r1=.070)  # the straight trumpet
FLAT = dict(k=.40, long=.24, shape=.70, r1=.052, joints=(.30, .55, .80))  # the crooked horn with its flat bell
RAM = dict(k=.36, long=.46, shape=1.0, r1=.098, r0=.026, dark=.23, joints=(.16, .60), bend=.28, sides=9)  # wound and thick
HIGH = dict(k=.25, long=.50, r1=.046, shape=.95, garland=.055, sing=True)
BEAR = dict(k=.24, long=.42, r1=.066, shape=.95, garland=.05, sing=True)
# The works whose measure holds: number of the stand: name, height and width in metres, how many times the larger one behind is enlarged.
WORKS = {1: ("84c1d028", .055, .056, 5), 2: ("88d8a0c1", .772, .44, 1), 3: ("21a87af8", .115, .142, 1), 7: ("1c03f9b5", .294, .187, 1), 13: ("7e2a3e1e", .30, .21, 1)}
# bearing, wall, turned (degrees), mirrored, horns: kind, place of the mouth, bell, number of the stand. A mouth whose stand has no work stays dark and only sings.
SHEAVES = [
    (41, "inner", -60, True, [(H.straight, (-.02, 1.55, .10, -4, 5), LONG, 7), (H.crook, (-1.10, 1.44, .30, -24, 0), FLAT, 4), (H.ram, (1.20, 1.62, .10, 20, 0), RAM, 5), (H.sigh, (-.42, 2.80, .22), HIGH, 6), (H.bearer, (2.30, 3.04, .30), BEAR, 2)]),
    (72, "outer", 34, True, [(H.ram, (.0, 1.60, .30, 0, 4), RAM, 8), (H.straight, (-1.24, 1.52, .0, -22, 4), LONG, 9), (H.crook, (1.02, 1.44, .30, 20, 0), FLAT, 10), (H.sigh, (-.52, 2.84, .2), HIGH, 12), (H.bearer, (2.30, 3.04, .3), BEAR, 13)]),
    (90, "inner", 0, False, [(H.ram, (.10, 1.60, .30, 0, 4), RAM, 3), (H.straight, (-1.24, 1.52, .0, -22, 4), LONG, 11), (H.crook, (1.16, 1.44, .30, 24, 0), FLAT, 14), (H.sigh, (.62, 2.80, .20), HIGH, 16)]),
    (108, "outer", -34, False, [(H.ram, (.10, 1.60, .30, 0, 4), RAM, 15), (H.crook, (-1.18, 1.44, .30, -24, 0), FLAT, 18), (H.straight, (1.22, 1.52, .0, 20, 4), LONG, 17), (H.sigh, (-.62, 2.80, .20), HIGH, 20)]),
    (139, "inner", 60, False, [(H.crook, (-.02, 1.46, .30, 4, 3), {**FLAT, "k": .46}, 1), (H.straight, (-1.16, 1.52, .0, -20, 4), LONG, 21), (H.ram, (1.20, 1.62, .10, 20, 0), RAM, 19), (H.sigh, (-.50, 2.80, .22), HIGH, 22)]),
]


def group(R, i):
    a, wall, turn, mirror, plan = SHEAVES[i]
    n = OUT_N(a) if wall == "outer" else IN_N(a)
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    return H.Group(R, pt((outer if wall == "outer" else inner)(a), a, 0) + n * 1.75, [n[0] * c - n[2] * s, 0, n[0] * s + n[2] * c], Y, mirror), plan


def sheaves(R):
    for i in range(len(SHEAVES)):
        G, plan = group(R, i)
        for (kind, _, bell, no), h in zip(plan, H.sheaf(G, [q[:3] for q in plan])):
            if no not in WORKS:
                continue
            _, high, wide, times = WORKS[no]
            if kind is H.bearer:
                hung(R, G, h, high, wide)
                continue
            flat = bell["long"] < .4
            top = H.reed(G, h, low=.17, dish=.125 if times > 1 else max(.10, wide * .60), reach=.15 if flat else .02)  # in a shallow bell it stands further out
            f = unit(h["ax"] * [1, 0, 1])
            if times > 1:  # the larger one behind, the true one before it
                R.turned("v-felt", [(.075, 0), (.075, .035), (1e-9, .036)], top - f * .035, 20, dens=.4)
                bell_of(R, top - f * .035 + [0, .036, 0], high * times, wide * times)
                R.turned("v-felt", [(.030, .001), (.030, .012), (1e-9, .013)], top + f * .078, 14, dens=.4)
                bell_of(R, top + f * .078 + [0, .013, 0], high, wide, n=18)
            else:
                bell_of(R, top + [0, .001, 0], high, wide)
            H.lamp(G, h, top + [0, high * times * .5, 0], 1.0)
        o = G.at([.0, .0, .25])
        g = np.linspace(0, TAU, 45)
        inlay(R, o + 1.95 * (np.cos(g)[:, None] * G.t * 1.12 + np.sin(g)[:, None] * G.n * .62), unit(np.cos(g)[:, None] * G.t + np.sin(g)[:, None] * G.n), .018)


def hung(R, G, h, high, wide, low=1.46):
    """A large work hangs free on two cords from the highest point of the bend, its lip `low` metres above the floor."""
    L = G.at(h["line"])
    m = int(np.argmax(L[:, 1]))
    top = L[m] - [0, h["r"][m], 0]
    k = float(top[1]) - Y - low - high
    R.turned(G.bright, half(float(h["r"][m]) + .004, .010, 5), L[m], 12, axis=unit(L[m + 1] - L[m - 1]), dens=.3)
    for e in (-1, 1):
        R.tube(G.bright, np.stack([top, top - [0, .10, 0] + G.t * .02 * e, top - [0, k - .02, 0] + G.t * min(.055, wide * .15) * e]), .005, 5, dens=.2)
    bell_of(R, top - [0, k + high * .96, 0], high, wide)
    q = top - [0, k + high * .5, 0]
    beam(R, q + G.n * 1.5 + [0, 1.5, 0], q, 17, (1, .92, .80), (.05, .05), 34 if high > .5 else 20)


def gallery(R, west):
    floor(R)
    (pipes_west if west else sheet_east)(R)
    lobes(R, "v-vault", "v-brass", vault, lambda a: inner(a) - .03, lambda a: outer(a) + .05, A0 - .3, A1 + .3, 26, deep=.34, nr=7, na=5, grow=lambda r: smooth(10.5, 21, r) * .8 + .2)
    inside_wall(R)
    skirting(R, outer, -1)
    skirting(R, inner, 1, 52)
    cornice(R, outer, -1)
    cornice(R, inner, 1, 48)
    lines(R, west)
    ends(R)
    for c in SWELL:
        (horns if west else gong)(R, c)
    if not west:
        hanging(R)
        sheaves(R)
    mid = lambda a: (inner(a) + outer(a)) / 2
    for i, a in enumerate((22, 38, 47, 69, 79, 101, 111, 133, 142, 158) if west else (20, 31, 82, 98, 149, 160)):
        x, _, z = pt(mid(a), a, 0)
        bell_lamp(R, x, Y + 3.55 + .25 * (i % 2), z, float(vault(mid(a))) + .1, .27, power=95 if west else 70, colour=(1, .82, .60))
    for r, sign in ((outer, -1), (inner, 1)):
        C, S = line(r, A0 + 2, A1 - 2, 90 if sign < 0 else 60, Y + .66, .06, sign)
        for i in range(len(C) - 1):
            p = (C[i] + C[i + 1]) / 2
            soft = 1 if west else 1 - .35 * math.exp(-((math.degrees(math.atan2(abs(p[0]), -p[2])) - 86) / 16) ** 2)  # weaker below the bells
            beam(R, p, p + [0, 3, 0] - S[i] * .25, (4.6 if sign < 0 else 2.7) * soft, (1, .78, .50), (float(np.linalg.norm(C[i + 1] - C[i])), .05), 150, C[i + 1] - C[i])
    for a in np.linspace(20, 160, 13):  # one long soft sheet of light from the crest of the inner wall; dim behind the bells
        quiet = 1 if west else 1 - .65 * math.exp(-((a - 90) / 14) ** 2)
        wide = 3.0 if min(a - A0, A1 - a) < 8 else 4.4  # the first and last end before the hall: a longer plate stands through its wall
        if west:
            beam(R, pt(float(inner(a)) + .75, a, Y + 3.5), pt(outer(a), a, Y + 4.0), 50 * quiet * wide / 4.4, (.80, .90, 1.0), (wide, 1.5), 170)
        else:  # below the vault everywhere, and equally far from the wall: an even light
            r = float(inner(a)) + .9
            beam(R, pt(r, a, float(vault(r)) - .30), pt(outer(a), a, Y + 3.4), 62 * wide / 4.4, (1.0, .93, .82), (wide, .5), 120)
        beam(R, pt(float(outer(a)) - 2.4, a, float(vault(outer(a) - 2.4)) - 1.3), pt(12.5, a, Y + 4.2), 72 if west else 24, (1, .88, .70), (4.4, 1.8), 140)
    side = "west" if west else "east"
    for s in P_["stands"]:
        if west and s["room"] == f"voice-{side}":
            k = int(s["id"].rsplit("-", 1)[1])
            x, z = abs(s["x"]), s["z"]
            stand(R, s["id"], x, z, Y, s["r"], .95 if k % 2 else (1.05 if k % 4 else .80), n=14)
            R.guests.append(dict(stand=s["id"], at=[x, Y + R.stands[s["id"]]["top"], z], size=[.34, .50, .34] if k % 3 else [.44, .30, .44]))
            m = pt(mid(math.degrees(math.atan2(x, -z))), math.degrees(math.atan2(x, -z)), 0)
            q = np.array([x, Y + 1.25, z])
            beam(R, q + unit(m - [x, 0, z]) * 1.7 + [0, 3.0 if math.hypot(x, z) > 18 else 1.75, 0], q, 26, (1, .86, .66), (.06, .06), 32)


def halls(R):
    for part, z in (("north", 0), ("south", 180)):
        R.part = part
        L = 11.0
        a = np.linspace(z - L - .3, z + L + .3, 13)
        P = np.stack([pt(r, a, Y) for r in np.linspace(11.3, EDGE + .05, 7)])
        R.add("v-floor", P, np.broadcast_to([0, 1, 0], P.shape), np.stack([P[..., 0], -P[..., 2]], -1), look=(0, 1, 0))
        high = lambda r: vault(r) + .42 * np.exp(-(np.maximum(0, np.asarray(r, float) - 11.3) / 2.6) ** 2)  # lifted at the gate, so that the arch stands free
        lobes(R, "v-vault", "v-brass", high, lambda a: 0 * a + 11.27, lambda a: 0 * a + EDGE + .1, z - L - .3, z + L + .3, 5, deep=.34, nr=11, na=6, grow=lambda r: smooth(10.5, 21, r) * .5 + .5)
        for s in (-1, 1):
            b, b2 = z + s * L, z + s * A0
            f, g = (lambda r, y, b=b: pt(r, b, y + Y)), (lambda r, y, b2=b2: pt(r, b2, y + Y))
            n = unit(pt(1, b - 90 * s, 0))
            pierced(R, "v-bossed", f, 11.28, EDGE + .1, 18.7, DOOR["w"], DOOR["spring"], DOOR["rise"], lambda x: vault(x) - Y + .80, n, side=5)
            frame(R, "v-brass", f, n, 18.7, DOOR["w"], DOOR["spring"], DOOR["rise"])
            reveal(R, "v-bronze", f, g, 18.7, DOOR["w"], DOOR["spring"], DOOR["rise"])
            k = np.linspace(b - s * .16, b2 + s * .13, 4)
            P = np.stack([pt(np.full(4, r), k, Y + .006) for r in (17.16, 20.24)])
            R.add("v-line", P, np.broadcast_to([0, 1, 0], P.shape), np.stack([P[..., 0], -P[..., 2]], -1), look=(0, 1, 0), dens=.8)
            for x in (13.6, 16.3, 21.1, 23.8):
                pilaster(R, f, n, None, x, .55, float(high(x)) - Y - .02, r=.095)
            plinth = lambda x: R.turned("v-bronze", soften([(.17, -.02), (.17, .10, .02), (.13, .14, .02), (.13, .54, .02), (.16, .57, .02), (.16, .62, .02), (1e-9, .64)], .02), f(np.array([x]), np.array([0.0]))[0], 12, dens=.7)
            plinth(16.98), plinth(20.42)
            for x0, x1 in ((11.5, 17.0), (20.4, EDGE)):
                C = pt(np.linspace(x0, x1, 4), b, Y)
                R.swept("v-petals", C, np.repeat(n[None], 4, 0), [(.075, .10), (.055, .50)], tile=1.6)
                R.swept("v-bronze", C, np.repeat(n[None], 4, 0), soften([(.14, -.02), (.14, .08, .02), (.075, .105)], .02), dens=.8)
                R.swept("v-brass", C, np.repeat(n[None], 4, 0), soften([(.055, .49), (.11, .515, .02), (.11, .56, .02), (-.01, .59)], .02), dens=.8)
        arc = lambda r: (lambda x, y: pt(r, z + np.degrees(x / r), y + Y))
        n = pt(1, z, 0)
        gate_wall(R, "v-bronze", z, Y, 4.45, math.radians(L + .2) * 11.3)
        x1 = math.radians(L + .2) * EDGE
        pierced(R, "v-wave", arc(EDGE), -x1, x1, 0, *PASS, lambda x: 0 * x + float(vault(EDGE)) - Y + .3, -n, side=5, rows=(4, 7))
        reveal(R, "v-bronze", arc(EDGE), arc(EDGE + .05), 0, *PASS)
        frame(R, "v-brass", arc(EDGE), -n, 0, *PASS)
        window(R, arc(EDGE), -n, 0, 1.25, 4.35, 6.4, 1.45, "v-cool")
        for x in (-2.15, 2.15):
            pilaster(R, arc(EDGE), -n, None, x, 0, float(vault(EDGE)) - Y - .05)
        p = pt(21.5, z, 0)
        bell_lamp(R, p[0], Y + 4.1, p[2], float(vault(21.5)) + .1, .34, power=260, colour=(1, .82, .60))
        p = pt(15.2, z, 0)
        bell_lamp(R, p[0], Y + 3.0, p[2], float(vault(15.2)) + .1, .24, power=130, colour=(1, .82, .60))
        beam(R, pt(EDGE - .5, z, Y + 5.3), pt(17, z, Y + .3), 120, (.92, .94, 1.0), (2.2, 1.2), 90)  # daylight of the window, well below the climbing vault
        for u in (-5.5, 5.5):  # well under the vault, so that no lobe is burnt; each lights the far corner and the wall across
            beam(R, pt(15.5, z + u, Y + 3.1), pt(EDGE, z - u, Y + 6.0), 300, (1, .88, .72), (1.6, 1.0), 140)
            beam(R, pt(20.6, z + u, Y + 3.3), pt(12.0, z - u, Y + 2.0), 190, (1, .88, .72), (1.6, 1.0), 140)  # and back: whoever returns to the gate sees lit walls too
        for s in P_["stands"]:
            if s["room"] == f"voice-hall-{part}":
                stand(R, s["id"], s["x"], s["z"], Y, s["r"], .95)
                R.guests.append(dict(stand=s["id"], at=[s["x"], Y + .95, s["z"]], size=[.46, .62, .46]))
                q = np.array([s["x"], Y + 1.3, s["z"]])
                beam(R, q * [.80, 1, .80] + [0, 2.9, 0], q, 40, (1, .86, .66), (.06, .06), 32)


def room():
    R = Room("voice")
    R.part = "east"
    gallery(R, False)
    W = Room("w")
    gallery(W, True)
    R.mirrored(W.rows, "west")
    R.stands |= W.stands
    flip = lambda v: [-v[0], v[1], v[2]]
    R.lamps += [{**l, **{k: flip(l[k]) for k in ("at", "to", "long") if k in l}} for l in W.lamps]
    R.guests += [{**g, "at": flip(g["at"])} for g in W.guests]
    halls(R)
    return R


HULL = {"axis": [0, 0], "profile": [[25.4, round(Y, 2)], [25.2, round(Y + 7.5, 2)], [21, round(Y + 6, 2)], [12, round(Y + 3.5, 2)]]}
def before(i, u, y, d, to=(0, 1.55)):
    """A look at sheaf i from d metres before it, u to the side."""
    G = group(None, i)[0]
    return G.at([u, y, d]), G.at([to[0], to[1], 0])


SHOTS = {
    "group": (*before(0, .35, 1.62, 4.6, (.45, 1.75)), 62),
    "beyond": (*before(1, .4, 1.62, 4.8, (.5, 1.75)), 66),
    "mouth": (*before(0, .15, 1.62, 1.85, (.02, 1.5)), 58),
    "back": (pt(17.6, 55, Y + 1.62), pt(15.6, 40.5, Y + 1.7), 74),
    "gate": (pt(18.6, 4, Y + 1.62), pt(11.3, 0, Y + 2.3), 78),
    "door": (pt(18.6, 15.5, Y + 1.62), pt(18.6, 47.5, Y + 2.25), 80),
    "strike": (pt(20.4, 53, Y + 1.62), pt(outer(59.4), 59.8, Y + 2.9), 80),
    "swell": (pt(16.6, 41, Y + 1.62), pt(24.2, 66, Y + 2.9), 82),
    "gong": (pt(18.2, 57, Y + 1.62), pt(outer(59.4), 59.4, Y + 2.75), 70),
    "middle": (pt(20.0, 81, Y + 1.62), pt(14.5, 96, Y + 2.1), 84),
    "west": (pt(17.0, 41, Y + 1.62) * [-1, 1, 1], pt(24.2, 64, Y + 3.1) * [-1, 1, 1], 82),
    "hall": (pt(13.0, 0, Y + 1.62), pt(24, 4, Y + 3.0), 84),
}

CAPTURES = [{"file": f"cap-{i + 1}.npy", "at": [round(float(v), 2) for v in p]} for i, p in enumerate((pt(18.6, 59, Y + 2.2), pt(18.6, 121, Y + 2.2), pt(18.6, 301, Y + 2.2), pt(18.6, 239, Y + 2.2), pt(18.2, 0, Y + 2.4), pt(18.2, 180, Y + 2.4)))]


def export():
    room().export(skins.table("voice"), covers=["voice-hall-north", "voice-hall-south", "voice-east", "voice-west"], captures=CAPTURES, hull=HULL,
                  shots=[dict(name=k, eye=r3(e), at=r3(a), fov=f) for k, (e, a, f) in SHOTS.items()])


if __name__ == "__main__":
    export()
