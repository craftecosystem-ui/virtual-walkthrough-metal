"""Everyday Indian forms, modelled for this museum: what rings in a hand, on a foot, on a cow, at a door, and what a jeweller has on the bench.
Every shape follows pictures of real pieces, named in forms.md; none is the copy of one piece, and no label may call it a historic work.
Each function sets one piece into a Room: `o` where it stands or hangs, `f` its front, both in metres of the room."""
import math

import numpy as np

from ring import TAU, unit

UP = np.array([0, 1.0, 0])


def turn(f):
    f = unit(np.asarray(f, float) * [1, 0, 1])
    return f, np.cross(UP, f)


def tube(R, skin, C, r, n=8, dens=.6, flat=1.0):
    """A wire. The room lays its picture round nothing thinner than 8 mm; here it goes round the wire as it is, so that no fine wire is pulled long."""
    i, m = len(R.rows), float(np.mean(r))
    R.tube(skin, C, r, n, dens, flat)
    if m < .008:
        R.rows[i:] = [(*q[:4], q[4] * [m / .008, 1], *q[5:]) for q in R.rows[i:]]


def laid(R, i, o, f, to, face, down):
    """Sets upright what was made lying on `o` with its front `f`, all rows since i: its axis comes to look along `face`, its front `down`, its foot comes to `to`."""
    f, s = turn(f)
    o, to, face = np.asarray(o, float), np.asarray(to, float), unit(np.asarray(face, float))
    down = unit(np.asarray(down, float) - face * (np.asarray(down, float) @ face))
    A = np.stack([np.cross(face, down), face, down], 1) @ np.stack([s, UP, f])
    R.rows[i:] = [(*q[:2], (q[2] - o) @ A.T + to, q[3] @ A.T, *q[4:]) for q in R.rows[i:]]


def ring_(R, skin, o, u, v, r, wire, n=28, k=6, dens=.8):
    g = np.linspace(0, TAU, n + 1)
    tube(R, skin, np.asarray(o) + r * (np.cos(g)[:, None] * u + np.sin(g)[:, None] * v), wire, k, dens=dens)


def ball(R, skin, o, r, n=8, m=5, squash=1.0, dens=.6, axis=UP):
    a = np.linspace(-math.pi / 2, math.pi / 2, m + 1)
    R.turned(skin, np.stack([np.maximum(r * np.cos(a), 1e-9), r * squash * np.sin(a)], 1), o, n, axis=axis, dens=dens)


def box(R, skin, o, x, y, z, a, b, c, edge=.002, dens=1.0, grain=None):
    """A block with broken edges, its middle at o; half as wide a, b, c along x, y, z. grain: the direction in which wood has grown."""
    way = lambda P, q: q if grain is None else np.stack([P @ unit(np.cross(grain, n_)), P @ grain], 1) if np.linalg.norm(np.cross(grain, n_)) > .5 else q
    o = np.asarray(o, float)
    M = np.array([x, y, z])
    h = np.array([a, b, c])
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3
        for s in (-1, 1):
            q = np.array([(p, w) for p in (-1, 1) for w in (-1, 1)], float) * [h[j] - edge, h[k] - edge]
            P = o + s * h[i] * M[i] + q[:, :1] * M[j] + q[:, 1:] * M[k]
            n_ = M[i]
            R.add(skin, P, np.broadcast_to(s * M[i], P.shape), way(P - o, q), np.array([(0, 1, 3), (0, 3, 2)]), look=s * M[i], dens=dens)
        for s in (-1, 1):  # the four edges along k
            for t in (-1, 1):
                q = np.array([(h[i], h[j] - edge), (h[i] - edge, h[j])]) * [s, t]
                P = np.stack([o + p[0] * M[i] + p[1] * M[j] + w * (h[k] - edge) * M[k] for w in (-1, 1) for p in q])
                n = unit(s * M[i] + t * M[j])
                w_ = unit(s * M[i] - t * M[j])
                R.add(skin, P, np.broadcast_to(n, P.shape), np.stack([P @ w_, P @ M[k]], 1), np.array([(0, 1, 3), (0, 3, 2)]), look=n, dens=dens)


def rope(R, skin, C, r, twist=46, n=3, share=.62):
    """Two strands laid round each other along the points C."""
    from scipy.interpolate import CubicSpline
    C = np.asarray(C, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    m = max(5, int(s[-1] * twist / TAU * 5))
    q = np.linspace(0, s[-1], m)
    P = CubicSpline(s, C)(q) if len(C) > 2 else C[0] + (C[1] - C[0]) * (q / s[-1])[:, None]
    T = unit(np.gradient(P, axis=0))
    A = unit(np.cross(T, UP) + np.cross(T, [1., 0, 0]) * 1e-3 + np.cross(T, [0, 0, 1.]) * 1e-3)
    B = np.cross(T, A)
    for h in (0, math.pi):
        g = (q * twist + h)[:, None]
        tube(R, skin, P + r * share * (np.cos(g) * A + np.sin(g) * B), r * share, n, dens=.5)


def chain(R, skin, a, b, link=.030, wire=.0032):
    """Oval links from a to b, each across the one before."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    n = max(1, round(np.linalg.norm(b - a) / (link * .72)))
    t = unit(b - a)
    x = unit(np.cross(t, [.3, .1, .9]))
    y = np.cross(t, x)
    for i in range(n):
        o = a + (b - a) * (i + .5) / n
        ring_(R, skin, o, t * .5, (x if i % 2 else y) * .32, link, wire, 9, 4, .4)


# ---- what sounds
def temple_bell(R, o, f, d, skin="v-bell", bands="v-brass", hung=None, worn="v-horn", pull=0.0):
    """A bell at a temple's door: broad shoulder, drawn-in waist, wide lip, thick ringed crown. o: the middle of its mouth; d: across the lip; hung: where its chain is held.
    Old and dark on the shoulder, under the crown and beside the turned beads, where no cloth comes; worn bright at the lip, on the ring, on the clapper and in the band where a hand stills it.
    pull: how far a chain with a ring for the hand hangs down from the clapper."""
    o, n = np.asarray(o, float), 40 if d > .4 else 28 if d > .25 else 22
    old = "v-bronze" if skin != "v-bronze" else "v-throat"
    lip = np.array([(.485, .000), (.500, .008), (.498, .024), (.470, .050), (.4585, .064)])
    low = np.array([(.4585, .064), (.425, .105), (.385, .172)])
    side = np.array([(.385, .172), (.358, .260), (.345, .360), (.341, .430)])
    top = np.array([(.341, .430), (.339, .500), (.336, .560), (.318, .610), (.270, .640), (.170, .655), (.115, .665)])
    R.turned(worn, lip * d, o, n, dens=2.0)
    R.turned(worn, low * d, o, n, dens=2.0)
    R.turned(skin, side * d, o, n, dens=2.0)
    R.turned(old, top * d, o, n, dens=2.0, cuts=(3,))
    line = np.concatenate([lip[2:], low[1:], side[1:], top[1:4]])
    at = lambda y: float(np.interp(y, line[:, 1], line[:, 0]))
    for y, w in ((.066, .006), (.172, .009), (.430, .006), (.556, .012)):  # turned beads, and the tarnish that stays on both sides of them
        a = np.linspace(-90, 90, 3)
        R.turned(bands, [((at(y) + w * math.cos(math.radians(v))) * d, (y + w * math.sin(math.radians(v))) * d) for v in a], o, n, dens=.6)
        R.turned("v-deep", [((at(v) + .0014) * d, v * d) for v in (y - w * 2.2, y + w * 2.2)], o, n, dens=.3)
    R.turned(bands, [(.115 * d, .660 * d), (.118 * d, .700 * d), (.075 * d, .720 * d), (.070 * d, .745 * d), (.100 * d, .765 * d), (.100 * d, .790 * d), (.060 * d, .815 * d), (1e-9, .82 * d)], o, 18, dens=.8)
    _, s = turn(f)
    ring_(R, worn, o + UP * .875 * d, s, UP, .075 * d, .021 * d, 18, 8, .6)
    R.turned("v-deep", [(.485 * d, .000), (.440 * d, .004 * d), (.350 * d, .160 * d), (.305 * d, .420 * d), (.285 * d, .570 * d), (1e-9, .600 * d)], o, 22, inside=True, dens=1.0)
    tube(R, bands, [o + UP * .59 * d, o + UP * .25 * d, o - UP * .05 * d], np.array([.014, .014, .020]) * d, 8, dens=.4)
    ball(R, worn, o - UP * .085 * d, .066 * d, 14, 8, 1.15)
    ball(R, worn, o - UP * .180 * d, .028 * d, 10, 6)
    if pull:  # links that are seen to come out of the clapper, and a ring as wide as a hand
        p = o - UP * .200 * d
        chain(R, "v-brass", p + UP * .010, p - UP * pull, .021, .0026)
        ring_(R, worn, p - UP * (pull + .046), s, UP, .046, .0062, 24, 8, .6)
    if hung is not None:
        chain(R, "v-brass", hung, o + UP * .935 * d, max(.022, .105 * d), max(.0022, .011 * d))


def cattle_bell(R, o, f, h, skin="v-bronze"):
    """Hammered sheet bent to a tube, closed by a dome, washed with brass: a flat loop above, a wooden tongue within. o: the middle of its mouth."""
    o = np.asarray(o, float)
    f, s = turn(f)
    g = np.linspace(0, TAU, 15)
    lines = [(.285, 0), (.272, .010), (.262, .20), (.268, .48), (.262, .66), (.225, .80), (.140, .885), (1e-6, .905)]
    dent = 1 + .010 * np.sin(5 * g + 1) + .008 * np.sin(3 * g)
    dent[-1] = dent[0]
    P = np.stack([o + (h * r * dent * np.cos(g))[:, None] * s + (h * r * .86 * dent * np.sin(g))[:, None] * f + UP * h * y for r, y in lines])
    N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))
    out = P - (o + UP * h * .35)
    N = unit(N * np.sign(np.einsum("...i,...i", N, out))[..., None] + out * 1e-6)
    N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
    T = np.stack(np.broadcast_arrays((g * .26 * h)[None], np.array([y * h for _, y in lines])[:, None]), -1)
    R.add(skin, P, N, T, look=out.reshape(-1, 3), dens=2.0)
    R.add("v-deep", P[:7] - N[:7] * .0015, -N[:7], T[:7], look=-out[:7].reshape(-1, 3), dens=.5)
    ring_(R, skin, o, s * 1.0, f * .86, .280 * h, .012 * h, 20, 5)
    for x in (-1, 1):  # the lap of the sheet, hammered down
        tube(R, skin, [o + s * x * h * .268 + UP * h * y for y in (.02, .25, .5, .66)], .010 * h, 5, dens=.3)
    ring_(R, skin, o + UP * h * .93, s * .9, UP, .085 * h, .016 * h, 12, 5)
    R.turned("v-felt", [(1e-9, -.06 * h), (.040 * h, -.05 * h), (.034 * h, .12 * h), (.018 * h, .5 * h)], o, 8, dens=.5)


def bells_on_rope(R, top, f, sizes, fall=.17):
    """Cattle bells one below another on a rope, turned a little each its own way."""
    f, s = turn(f)
    y = top[1]
    for i, h in enumerate(sizes):
        y -= fall if i else .06
        e = -1 if i % 2 else 1
        o = np.array([top[0], 0, top[2]]) + s * .055 * e + UP * (y - h)
        cattle_bell(R, o, unit(f + s * .35 * e), h)
        rope(R, "v-felt", [np.array([top[0], y + .05, top[2]]), np.array([top[0], y + .01, top[2]]) + s * .03 * e, o + UP * h * .965], .0032, 90, 3)
    rope(R, "v-felt", [np.asarray(top, float), np.array([top[0], (top[1] + y) / 2, top[2]]), np.array([top[0], y - .02, top[2]])], .0055, 60, 3)


def pellet(R, skin, o, r, f):
    """A closed bell with a slit, a pea in it."""
    ball(R, skin, o, r, 7, 4)
    _, s = turn(f)
    tube(R, "v-deep", [np.asarray(o) + r * 1.012 * (math.cos(a) * s - math.sin(a) * UP) for a in np.linspace(.45, math.pi - .45, 3)], .10 * r, 3, dens=.2)


def dancers_bells(R, top, f, rows=4, n=11, r=.0095):
    """The dancer's band: rows of small bells knotted on cords, the ends of the cords hanging free. It hangs over a peg by its cords."""
    f, s = turn(f)
    top = np.asarray(top, float)
    ball(R, "v-felt", top, .0085, 8, 6, 1.3)
    for i in range(rows):
        x = (i - (rows - 1) / 2) * .0225
        C = [top + s * x * .12, top + s * x * .8 - UP * .07, top + s * x - UP * .115, top + s * x * 1.02 - UP * (.12 + n * .0215), top + s * x * 1.25 - UP * (.19 + n * .0215 + .02 * (i % 2))]
        rope(R, "v-felt", C, .0024, 64, 3)
        for j in range(n):
            pellet(R, "v-brass", top + s * (x * (1 + .02 * j / n)) + f * .010 - UP * (.125 + j * .0215 + .0105 * (i % 2)), r, unit(f + s * .3 * math.sin(3 * j + i)))


def cymbals(R, top, f, d, dome=.20, apart=.034, drop=.16, n=36, skin="v-pale"):
    """A pair, on the cord by which the hands hold them: a flat rim, a dome in the middle, turned rings. top: where the cord goes over its peg."""
    f, s = turn(f)
    top = np.asarray(top, float)
    ball(R, "v-felt", top, .0085, 8, 6, 1.3)
    for e in (-1, 1):
        ax = unit(f * e + s * .16 + UP * .05)
        o = top - UP * (drop + d * .5) + f * apart * .5 * e + s * .16 * d * e
        k = dome
        q = np.array([(.500, .000), (.492, .008), (.420, .013), (.330, .022), (k + .035, .034), (k, .045), (k * .92, .080), (k * .66, .108), (k * .30, .122), (1e-6, .124)]) * d
        i = 4  # the dome is held by the hand and stays bright, the rim grows dark
        R.turned(skin, q[:i + 1], o, n, axis=ax, dens=2.0, wide=.40 * d)
        R.turned("v-horn", q[i:], o, n, axis=ax, dens=2.0, wide=.11 * d)
        R.turned("v-deep", [((dome + .034) * d, .0350 * d), ((dome + .004) * d, .0455 * d)], o, n, axis=ax, dens=.3)
        R.turned("v-bell", [(q[0, 0], 0), (.42 * d, .006 * d), (k * d, .034 * d), (k * .6 * d, .095 * d), (1e-6, .112 * d)], o, n, axis=ax, inside=True, dens=1.0, wide=.30 * d)
        for r in (.455,):
            z = float(np.interp(-r, -q[:, 0] / d, q[:, 1] / d))
            R.turned("v-brass", [((r + .006) * d, z * d), (r * d, (z + .005) * d), ((r - .006) * d, (z + .001) * d)], o, n, axis=ax, dens=.4)
        knot = o + ax * .127 * d
        ball(R, "v-felt", knot, .012 + .02 * d, 8, 5)
        rope(R, "v-felt", [knot, knot + ax * .035 + UP * .06, top + f * .003 * e], .0028, 70, 3)


TILES = {"v-bronze": 1.2, "v-brass": 1.2, "v-bell": .64, "v-pale": .64, "v-horn": .64}  # how wide the picture of a skin is, in metres


def around(skin, r):
    """The radius at which this skin goes round a whole number of times, so that no seam is seen where it ends."""
    k = TILES[skin]
    return max(1, round(TAU * r / k)) * k / TAU


def gong(R, o, f, d, hung, skin="v-bell"):
    """A gong of beaten bell metal with a deep turned-in edge and a round boss, held by two holes at its rim: tarnished along the edge and round the foot of the boss, bright on the boss, where the mallet strikes.
    The lines of the tool run round its middle. o: its middle."""
    f, s = turn(f)
    f = unit(f - UP * .06)  # it hangs from its upper edge and leans a little
    o = np.asarray(o, float)
    v = unit(UP - f * (f @ UP))
    part = lambda skin, q, wide, n=36: R.turned(skin, np.array(q) * d, o, n, axis=f, dens=2.0, wide=around(skin, wide * d) if skin in TILES else wide * d)
    part("v-bronze", [(.470, -.110), (.492, -.090), (.500, -.040), (.494, -.006), (.472, .005), (.452, .003)], .48)
    part("v-bronze", [(.452, .003), (.420, .004), (.405, .001), (.392, .004)], .42)
    part(skin, [(.392, .004), (.375, .0085), (.290, .0125), (.205, .016)], .30)
    part("v-bronze", [(.205, .016), (.190, .0165), (.176, .022)], .19)  # the foot of the boss, where dirt stays
    g = np.radians(np.linspace(14, 90, 8))  # the boss: the upper part of a ball, drawn out of the sheet
    part("v-horn", np.c_[np.maximum(.176 * np.cos(g) / math.cos(g[0]), 1e-6), .022 + .098 * (np.sin(g) - math.sin(g[0])) / (1 - math.sin(g[0]))], .11)
    part_, skin_, P, N, T, *_, dens, who = R.rows.pop()  # the last ring round its top takes the picture flat: round a point it would run together to a star
    c = 37
    P, N, T, m = P.reshape(-1, c, 3), N.reshape(-1, c, 3), T.reshape(-1, c, 2), len(P) // c - 3
    R.add("v-horn", P[:m + 1], N[:m + 1], T[:m + 1], dens=dens)
    R.add("v-horn", P[m:], N[m:], np.stack([(P[m:] - o) @ s, (P[m:] - o) @ v], -1), dens=dens)
    part("v-deep", [(.398, .0035), (.392, .0049), (.387, .0063)], .39)
    R.turned("v-deep", [(.470 * d, -.110 * d), (.478 * d, -.016 * d), (1e-6, .004 * d)], o, 28, axis=f, inside=True, dens=.6)
    for e in (-1, 1):
        p = o + s * .17 * d * e + v * .474 * d - f * .05 * d
        rope(R, "v-felt", [p - v * .012, p + v * .020 + f * .012, np.asarray(hung, float) + s * .15 * d * e], .0030, 100, 3)


def mallet(R, o, f, long=.30):
    """What strikes a gong: a turned stick, its head wound with cord. It hangs by a loop; o: where the loop is held."""
    f, s = turn(f)
    o = np.asarray(o, float)
    ring_(R, "v-felt", o - UP * .030, s, UP, .030, .0016, 14, 4)
    R.turned("v-bronze", [(1e-6, .004), (.0075, .000), (.0090, -.012), (.0065, -.035), (.0080, -.10), (.0062, -long + .05), (.0070, -long)][::-1], o - UP * .058, 12, dens=1.0)
    c = o - UP * (.058 + long + .022)
    for i in range(5):
        a = math.radians(-64 + 32 * i)
        ring_(R, "v-felt", c + UP * .030 * math.sin(a), s, f, .024 * math.cos(a) + .002, .0076, 12, 4)


def horn_(R, C, r0, r1, bell, long, joints, skin="v-tube", knobs="v-brass", n=14):
    """A horn of thin sheet along the points C: its joints under double rings, a bell turned out at the end, a mouthpiece at the beginning."""
    from scipy.interpolate import CubicSpline
    C = np.asarray(C, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    g = np.linspace(0, 1, 44)
    P = CubicSpline(s / s[-1], C)(g)
    T = unit(np.gradient(P, axis=0))
    r = r0 + (r1 - r0) * g ** 1.35
    tube(R, skin, P, r, n, dens=1.2)
    for j in joints:
        i = int(j * 43)
        for z, w in ((-.0075, 1.30), (.0075, 1.30)):
            a = np.linspace(-90, 90, 3)
            R.turned(knobs, [(r[i] * (.98 + (w - 1) * math.cos(math.radians(v))), z + .0062 * math.sin(math.radians(v))) for v in a], P[i], 12, axis=T[i], dens=.5)
    v = np.linspace(0, 1, 8)
    q = np.stack([r1 + (bell - r1) * v ** 2.6, long * v], 1)
    R.turned(skin, q, P[-1], 24, axis=T[-1], dens=1.4, cuts=(4,))
    a = np.linspace(-90, 90, 5)
    R.turned(knobs, [(r1 * .985 + .0050 * math.cos(math.radians(x)), .0065 * math.sin(math.radians(x))) for x in a], P[-1], 24, axis=T[-1], dens=.5)
    R.turned("v-throat", np.c_[q[:, 0] * .965, q[:, 1] + .001][1:], P[-1], 24, axis=T[-1], inside=True, dens=.8, cuts=(4,))
    R.turned("v-deep", [(r1 * 1.0, long * .16), (1e-6, long * .12)], P[-1], 14, axis=T[-1], dens=.2)
    a = np.linspace(-120, 90, 5)
    R.turned(knobs, [(bell + .0045 * math.cos(math.radians(x)), long + .0045 * math.sin(math.radians(x))) for x in a], P[-1], 24, axis=T[-1], dens=.5)
    q = [(1e-6, -.030), (r0 * 1.2, -.034), (r0 * 1.9, -.036), (r0 * 2.0, -.028), (r0 * 1.15, -.004), (r0 * 1.05, .020), (r0 * 1.35, .030), (r0 * 1.35, .040), (r0 * 1.02, .052)]  # a mouthpiece like a small cup, set on
    R.turned("v-horn", q, P[0], 18, axis=T[0], dens=.8, cuts=(3, 6))


def hand_bell(R, o, f, h, skin="v-brass"):
    """A small hand bell on its mouth, its handle turned."""
    q = np.array([(.225, 0), (.224, .012), (.200, .040), (.178, .100), (.166, .220), (.158, .330), (.120, .395), (.045, .420)]) * h
    R.turned("v-bell", q, o, 22, dens=2.0)
    for r, y in ((.186, .075), (.170, .190), (.160, .325)):
        R.turned(skin, [(r * h, (y - .008) * h), ((r + .010) * h, y * h), (r * h * .99, (y + .008) * h)], o, 26, dens=.5)
    R.turned(skin, np.array([(.045, .418), (.060, .440), (.032, .465), (.026, .520), (.048, .570), (.026, .620), (.024, .700), (.046, .745), (.030, .790), (.022, .830), (.052, .880), (.046, .930), (.018, .965), (.012, .995), (1e-6, 1.0)]) * h, o, 14, dens=1.0, cuts=(5, 9))


# ---- what a jeweller has on the bench, and what comes from it
DARK, WOOD, STEEL = "b-bronze", "b-wood", "b-solder"


def draw_plate(R, o, f, wire="b-silver"):
    """A steel plate with thirty holes, each a little smaller than the last, held upright in a wooden block; a wire is halfway through."""
    f, s = turn(f)
    o = np.asarray(o, float)
    box(R, WOOD, o + UP * .020, s, UP, f, .115, .020, .038, .003, grain=s)
    m = o + UP * .068
    box(R, STEEL, m, s, UP, f, .150, .031, .0035, .0008, 2.0)
    for e in (-1, 1):
        R.turned(DARK, [(.009, .004), (.009, .009), (.006, .012), (1e-6, .0125)], m + s * .128 * e - UP * .004, 10, axis=f, dens=.4)
    for i in range(30):
        x, y = -.104 + (i % 10) * .0231 + .006 * (i // 10 % 2), .018 - (i // 10) * .018
        R.turned(DARK, [(.0048 - .00011 * i, .0040), (1e-6, .0041)], m + s * x + UP * y, 8, axis=f, dens=.1)
    p = m + s * (-.104 + 4 * .0231 + .006) + UP * 0
    ring_o = o - s * .19 - f * .075
    g = np.linspace(0, TAU * 6, 84)
    coil = ring_o + (.052 + .0016 * np.sin(g * .37))[:, None] * (np.cos(g)[:, None] * f + np.sin(g)[:, None] * s) + UP * (.004 + .011 * (1 + np.sin(g * .61))[:, None] / 2 * 1.0 + .0)
    tube(R, wire, coil, .0021, 5, dens=.4)
    tube(R, wire, [coil[-1], coil[-1] + s * .05 + UP * .012, p - f * .05 - s * .012, p - f * .004], .0021, 5, dens=.4)
    end = p + f * .055 - UP * .004
    tube(R, wire, [p + f * .004, p + f * .03, end], .0017, 5, dens=.4)
    tongs(R, end + f * .004, unit(f - UP * .32), s)


def tongs(R, o, d, s, long=.17):
    """Draw tongs: two short jaws, one rivet, two long arms."""
    n = np.cross(s, d)
    for e in (-1, 1):
        way = [o + s * .004 * e, o + d * .022 + s * .008 * e, o + d * .038 - s * .001 * e, o + d * .07 - s * .015 * e, o + d * (long * .72) - s * .021 * e, o + d * long - s * .014 * e]
        tube(R, STEEL, np.array(way) + n * .002 * e, np.array([.0040, .0062, .0066, .0048, .0040, .0036]), 7, dens=.6)
    R.turned(DARK, [(.0065, -.007), (.0065, .007), (1e-6, .0085)], o + d * .038, 10, axis=n, dens=.3)


def doming(R, o, f, a=.030):
    """A cube with a hollow in each face, and the punches that fit them, upright in a wooden block."""
    f, s = turn(f)
    o = np.asarray(o, float)
    M = [(s, UP, f), (f, s, UP), (UP, f, s)]
    c = o + UP * a
    g = np.linspace(-1, 1, 9)
    for x, y, z in M:
        for e in (-1, 1):
            if z @ UP * e < -.5:
                continue
            r = .74 if abs(z @ UP) > .5 else .55 if abs(z @ f) > .5 else .40
            X, Y = np.meshgrid(g, g)
            q = np.hypot(X, Y) / r
            deep = np.where(q < 1, -np.sqrt(np.maximum(1 - (q * .92) ** 2, 0)) + math.sqrt(1 - .92 ** 2), 0) * r * .62
            h = lambda d: c + a * (X[..., None] * x + Y[..., None] * y + e * (1 + d)[..., None] * z)
            P = h(deep)
            N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))
            R.add(STEEL, P, unit(N), np.stack([X, Y], -1) * a, look=e * z, dens=3.0)
    b = o + s * .115
    box(R, WOOD, b + UP * .018, s, UP, f, .050, .018, .030, .003, grain=s)
    for i, (r, x, z) in enumerate(((.0135, -.032, -.010), (.0110, -.008, .010), (.0085, .012, -.010), (.0065, .028, .010), (.0050, .040, -.012))):
        p = b + s * x + f * z + UP * .036
        t = .062 - .004 * i
        R.turned(STEEL, [(r * .55, -.004), (r * .55, t - r * 1.2), (r * .62, t - r * .9), (r * .95, t - r * .35), (r, t), (r * .86, t + r * .5), (r * .5, t + r * .86), (1e-6, t + r)], p, 12, dens=1.0)


def anvil(R, o, f):
    """A small stake anvil in a block of wood, a hammer laid beside it."""
    f, s = turn(f)
    o = np.asarray(o, float)
    R.turned(WOOD, [(.055, 0), (.056, .010), (.054, .058), (.050, .063), (1e-6, .064)], o, 24, dens=1.4)
    box(R, STEEL, o + UP * .078, s, UP, f, .013, .015, .013, .0015)
    box(R, STEEL, o + UP * .102, s, UP, f, .034, .010, .016, .002, 2.0)
    R.turned(STEEL, [(.0098, 0), (.0088, .014), (.0060, .034), (.0028, .050), (1e-6, .054)], o + UP * .102 + s * .033, 14, axis=s, dens=1.0)
    h, d = o - s * .105 + f * .035 + UP * .011, unit(f * .9 - s * .45)
    w = np.cross(UP, d)
    tube(R, WOOD, [h - d * .012, h + d * .05, h + d * .12, h + d * .20], np.array([.0048, .0050, .0062, .0070]), 9, dens=.8)
    R.turned(STEEL, [(1e-6, -.032), (.0100, -.0315), (.0108, -.028), (.0070, -.012), (.0082, 0), (.0070, .012), (.0045, .030), (1e-6, .034)], h, 14, axis=w, dens=1.0)


def blanks(R, o, f):
    """Not yet finished: discs cut out for bells, half shells already domed, a twisted wire still straight, two rings open at the joint."""
    f, s = turn(f)
    o = np.asarray(o, float)
    rng = np.random.default_rng(6)
    for i in range(7):
        p = o + s * rng.uniform(-.05, .03) + f * rng.uniform(-.03, .035) + UP * (.0012 + .0016 * (i % 3))
        R.turned("b-silver", [(.0090, -.0008), (.0092, 0), (.0088, .0007), (1e-6, .0008)], p, 10, dens=.4)
    for i in range(6):
        p = o + s * (.062 + .019 * (i % 3)) + f * (.012 - .021 * (i // 3))
        R.turned("b-silver", [(.0082, .0), (.0078, .004), (.0052, .0072), (1e-6, .0084)], p, 12, dens=.6)
    t = np.linspace(0, 1, 34)
    for h in (0, math.pi):
        g = t * TAU * 7 + h
        tube(R, "b-silver", o + s * (-.06 + .20 * t)[:, None] + f * .058 + UP * .0036 + .0016 * (np.cos(g)[:, None] * UP + np.sin(g)[:, None] * f), .0016, 3, dens=.3)
    for i, x in enumerate((-.10, -.145)):
        g = np.linspace(.12, TAU - .12, 26)
        tube(R, "b-worn", o + s * x + f * (.005 - .03 * i) + UP * .0045 + .030 * (np.cos(g)[:, None] * s + np.sin(g)[:, None] * f), .0042, 7, dens=.6)


def bangle(R, o, x, r, kind, skin):
    """One bangle hanging on a rod that runs along x; o: the lowest point of the rod's underside is touched from within by its top."""
    _u = np.cross(x, UP)
    c = np.asarray(o, float) - UP * r
    if kind == 0:  # plain wire
        ring_(R, skin, c, _u, UP, r, .0019, 24, 4)
    elif kind == 1:  # two wires laid together
        t = np.linspace(0, 1, 34)
        for h in (0, math.pi):
            g = t * TAU * 8 + h
            q = c + (r + .0015 * np.cos(g))[:, None] * (np.cos(t * TAU)[:, None] * _u + np.sin(t * TAU)[:, None] * UP) + .0015 * np.sin(g)[:, None] * x
            tube(R, skin, q, .0016, 3, dens=.4)
    elif kind == 2:  # a band with raised edges
        R.turned(skin, [(r - .0010, -.0048), (r + .0020, -.0046), (r + .0004, -.0026), (r + .0008, 0), (r + .0004, .0026), (r + .0020, .0046), (r - .0010, .0048)], c, 24, axis=x, dens=1.0)
        R.turned(skin, [(r - .0010, -.0048), (r - .0010, .0048)], c, 24, axis=x, inside=True, dens=.5)
    else:  # knobs all round
        ring_(R, skin, c, _u, UP, r, .0016, 26, 4)
        for a in np.linspace(0, TAU, 15)[:-1]:
            ball(R, skin, c + (r + .0010) * (math.cos(a) * _u + math.sin(a) * UP), .0035, 5, 3)


def bangle_rods(R, o, f, wide=.30):
    """Two wooden rods, one behind and above the other, on turned posts; the bangles hang on them, sorted by kind."""
    f, s = turn(f)
    o = np.asarray(o, float)
    for row, (y, z, n) in enumerate(((.105, .065, 7), (.225, -.055, 8))):
        for e in (-1, 1):
            R.turned(WOOD, [(.026, 0), (.026, .006), (.014, .012), (.008, .020), (.0075, y * .5), (.011, y * .5 + .008), (.0075, y * .5 + .016), (.0075, y - .012), (.012, y - .004), (.012, y + .012), (.004, y + .020), (1e-6, y + .021)], o + s * wide / 2 * e + f * z, 14, dens=1.0, cuts=(4, 7))
        a, b = (o + s * wide / 2 * e + f * z + UP * y for e in (-1, 1))
        tube(R, WOOD, np.linspace(a, b, 4), .0068, 10, dens=1.0)
        x = np.linspace(-wide / 2 + .035, wide / 2 - .035, n) + np.where(np.arange(n) % 4 == 3, .004, 0)
        for i in range(n):
            k = [0, 0, 1, 1, 0, 2, 2, 0, 3, 0, 1, 2, 0][(i + 5 * row) % 13]
            bangle(R, o + s * x[i] + f * z + UP * (y + .0066), unit(s + f * .06 * math.sin(2.3 * i + row)), .0325 + .001 * (i % 2), k, ("b-silver", "b-gold")[(i // 3 + row) % 2])


def kara(R, o, f, r=.073, skin="b-gold"):
    """A broad hollow anklet: it slopes from its opening to a sharp rim, in rows of beads and flutes; a clasp of knobs in front."""
    f, s = turn(f)
    o = np.asarray(o, float)
    k = r / .073
    prof = np.array([(.0400, .0440), (.0425, .0462), (.0440, .0440), (.0440, .0375), (.0500, .0345), (.0560, .0305), (.0620, .0265), (.0680, .0225), (.0730, .0190), (.0735, .0170), (.0690, .0120), (.0560, .0045), (.0440, .0010), (.0405, .0)]) * k
    amp = np.array([0, .0006, 0, 0, .0004, .0010, .0011, .0012, .0009, 0, 0, 0, 0, 0]) * k
    g = np.linspace(0, TAU, 109)
    P = o + ((prof[:, :1] + amp[:, None] * np.cos(36 * g)) * np.cos(g))[..., None] * s + ((prof[:, :1] + amp[:, None] * np.cos(36 * g)) * np.sin(g))[..., None] * f + (prof[:, 1:] + amp[:, None] * np.cos(36 * g))[..., None] * UP
    N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))
    N = unit(N)
    N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
    w = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]
    away = P - (o + UP * .02 * k) - (r * .72) * (np.cos(g)[None, :, None] * s + np.sin(g)[None, :, None] * f)
    R.add(skin, P, N, np.stack(np.broadcast_arrays((g * .06 * k)[None], w[:, None]), -1), look=away.reshape(-1, 3), dens=3.0)
    R.turned(skin, [(.0405 * k, 0), (.0390 * k, .022 * k), (.0400 * k, .0440 * k)], o, 40, inside=True, dens=.8)
    for y, rad in ((.0405, .0452), (.0352, .0500)):
        ring_(R, skin, o + UP * y * k, s, f, rad * k, .0010 * k, 40, 3, .4)
    for i in range(5):  # the clasp
        v = i / 4
        for x in (-1, 0, 1):
            q = np.array([.0465 + .0245 * v, .0385 - .0175 * v]) * k
            ball(R, skin, o + f * q[0] + UP * (q[1] + .001) + s * x * .0056 * k, .0029 * k, 6, 3)


def round_anklet(R, o, f, r=.045, skin="b-worn"):
    """A ring of a flat-bellied section with small flowers of wire along its shoulders; two knobs close it."""
    f, s = turn(f)
    o = np.asarray(o, float)
    g = np.linspace(.26, TAU - .26, 73)
    a = np.radians([-150, -100, -50, -15, 20, 55, 90, 125, 160, 210])
    thick = .0082 * np.minimum(1, .72 + .28 * np.sin(g / 2) ** .5)
    wav = .0007 * np.cos(24 * g)
    R_ = r + .003
    d = -(np.cos(g)[:, None] * f + np.sin(g)[:, None] * s) * -1
    P = np.stack([o + (R_ + (thick * 1.05 + (wav if 3 <= i <= 5 else 0)) * math.cos(v))[:, None] * d + (thick * .92 * (math.sin(v) + .95) + (wav if 3 <= i <= 5 else 0))[:, None] * UP for i, v in enumerate(a)])
    C = o + R_ * d + (thick * .92 * .95)[:, None] * UP
    away = P - C
    N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))
    N = unit(N * np.sign(np.einsum("...i,...i", N, away))[..., None] + away * 1e-3)
    w = np.r_[0, np.cumsum(np.full(len(a) - 1, .007))]
    R.add(skin, P, N, np.stack(np.broadcast_arrays((g * R_)[None], w[:, None]), -1), look=away.reshape(-1, 3), dens=3.0)
    for h in (.45, .78):
        ring = o + (R_ + .0087 * math.cos(h * 1.6)) * d + (.0082 * (math.sin(h * 1.6) + .95) * thick / .0082)[:, None] * UP
        tube(R, skin, ring[::2], .0008, 3, dens=.3)
    for e in (-1, 1):
        b = .235 * e
        p = o + R_ * (math.cos(b) * f + math.sin(b) * s) + UP * .0125
        t = unit(-math.sin(b) * f + math.cos(b) * s) * -e
        R.turned(skin, [(.0088, -.009), (.0104, -.007), (.0104, -.005), (.0125, -.001), (.0130, .003), (.0112, .008), (.0070, .011), (1e-6, .0125)], p, 16, axis=t, dens=.8)


def bells_anklet(R, o, f, r=.046, skin="b-silver"):
    """A supple anklet of laid wires with a fringe of small bells, lying in a ring."""
    f, s = turn(f)
    o = np.asarray(o, float)
    t = np.linspace(0, 1, 61)
    d = np.cos(t * TAU)[:, None] * s * 1.06 + np.sin(t * TAU)[:, None] * f
    for y in (.0120, .0172):
        tube(R, skin, o + r * d + UP * (y + .0009 * np.sin(t * TAU * 20))[:, None], .0023 + .0006 * np.cos(t * TAU * 20), 5, dens=.4)
    for i in range(17):
        a = TAU * i / 17
        e = math.cos(a) * s * 1.06 + math.sin(a) * f
        p = o + e * (r + .0085) + UP * .0066
        ball(R, skin, p, .0064, 12, 8)
        tube(R, skin, [o + e * (r + .0015) + UP * .0118, o + e * (r + .0052) + UP * .0112, p + UP * .0040], .0008, 4, dens=.2)


def neck_ring(R, o, face, rise, r=.070, skin="b-silver"):
    """A stiff ring for the neck: a thin wire behind, from two collars on it swells to two broad ends wound with wire, a small toothed clasp between them. It hangs before its leaf; o: its middle."""
    x = np.cross(rise, face)
    way = lambda g: np.asarray(o, float) + r * (np.cos(g)[:, None] * rise * 1.06 + np.sin(g)[:, None] * x)
    g = np.linspace(-1.15, 1.15, 25)
    tube(R, skin, way(g), .0017, 6, dens=.6)
    for e in (-1, 1):
        g = np.linspace(1.10, math.pi - .24, 44) * e
        v = np.linspace(0, 1, 44)
        rad = .0021 + .0078 * v ** 1.5 + .00045 * (np.arange(44) % 2) + .0010 * ((np.arange(44) % 14) < 2)
        P = way(g)
        tube(R, skin, P, rad, 9, dens=1.0)
        t = unit(P[-1] - P[-2])
        R.turned("b-worn", [(.0098, -.003), (.0112, -.001), (.0112, .002), (.0095, .0042), (.0050, .0054), (1e-6, .0056)], P[-1], 16, axis=t, dens=.8)
        R.turned(skin, [(.0024, -.0014), (.0058, -.0010), (.0060, .0010), (.0024, .0014)], P[0], 12, axis=unit(P[1] - P[0]), dens=.4)
    m = way(np.array([math.pi]))[0]
    box(R, skin, m, x, rise, face, .0135, .0032, .0014, .0005)
    for i in range(3):
        ball(R, skin, m + x * .0075 * (i - 1) - rise * .0050, .0022, 6, 4)


def armlet(R, o, f, r=.040, skin="b-gold"):
    """An armlet of nine small plates on cords, bent round a roll of linen; its cords hang to the bench. o: the middle of the roll."""
    f, s = turn(f)
    o = np.asarray(o, float)
    for i in range(9):
        a = math.radians(-20 + 27.5 * i)
        n = math.cos(a) * f + math.sin(a) * UP
        t = -math.sin(a) * f + math.cos(a) * UP
        k = 1.30 if i == 4 else 1.0
        p = o + n * (r + .0010)
        for m, h in ((.0085, .0030), (.0060, .0050)):
            q = np.array([(m, 0), (m, h * .55), (m * .72, h), (1e-6, h * 1.05)]) * k
            R.turned(skin, q, p, 8, axis=n, up=unit(t + s * math.tan(math.radians(22.5))), dens=1.0)
        ball(R, "b-worn", p + n * .0052 * k, .0030 * k, 7, 4)
        for e in (-1, 1):
            for w in (-.0055, .0055):
                ball(R, skin, p + s * .0116 * e * k + t * w * k + n * .0012, .0021 * k, 5, 3)
    for e in (-1, 1):
        g = np.radians(np.linspace(-32, 212, 28))
        tube(R, "b-bronze", o + (r + .0014) * (np.cos(g)[:, None] * f + np.sin(g)[:, None] * UP) + s * .0045 * e, .0013, 5, dens=.3)
    a = math.radians(-32)
    p = o + (r + .0014) * (math.cos(a) * f + math.sin(a) * UP)
    for e in (-1, 1):
        q = np.array([p, p + f * .012 - UP * .012 + s * .008 * e, p + f * .026 + s * .022 * e - UP * (p[1] - o[1] + r * .62), p + f * .050 + s * .034 * e - UP * (p[1] - o[1] + r + .012)])
        tube(R, "b-bronze", q, .0013, 5, dens=.3)


def roll(R, o, f, r, wide=.15):
    """A roll of linen on two wire feet. o: its middle."""
    f, s = turn(f)
    o = np.asarray(o, float)
    h = wide / 2
    R.turned("b-linen", [(r * .93, -h), (r * .985, -h + .003), (r, -h + .009), (r, h - .009), (r * .985, h - .003), (r * .93, h)], o, 30, axis=s, dens=3)
    for e in (-1, 1):
        R.turned("b-linen", [(r * .93, h * e), (1e-9, h * e)], o, 30, axis=s, dens=3, inside=e < 0)
    for e in (-1, 1):
        tube(R, "b-tin", [o + s * (h - .02) * e + f * r * 1.02 * k - UP * v for k, v in ((-1, r + .0135), (-.62, r * .86), (0, r * 1.03), (.62, r * .86), (1, r + .0135))], .0042, 6, dens=.7)


def neck_form(R, m, face, rise, to):
    """What carries a collar that is only the front of one, half round: a plain column as wide as its inside, with four pins of wire under its lower edge. m: the middle of the collar's box; to: the point below that holds the column."""
    x = np.cross(rise, face)
    c = np.asarray(m, float) - face * .0465
    R.turned("b-linen", [(1e-6, -.052), (.060, -.052), (.068, -.049), (.071, -.042), (.066, -.005), (.0615, .030), (.0600, .060), (.0580, .070), (.050, .074), (1e-6, .075)], c, 40, axis=rise, dens=2.5, cuts=(3, 7), wide=.066)
    for a, y in ((-86, -.014), (-28, -.037), (28, -.037), (86, -.010)):
        e = math.sin(math.radians(a)) * x + math.cos(math.radians(a)) * face
        tube(R, "b-tin", [c + e * .060 + rise * y, c + e * .097 + rise * y, c + e * .100 + rise * (y + .004)], .0011, 6, dens=.4)
    tube(R, "b-tin", [np.asarray(to, float), c - rise * .080 + face * .010, c - rise * .050], .0050, 8, dens=.6)


def cushion(R, o, r, high=.016):
    """A flat round cushion of cloth: its top sinks in the middle, a cord is sewn round its edge."""
    v = np.radians([-60, -30, 0, 30, 58])
    R.turned("b-linen", np.stack([r - high * .5 * (1 - np.cos(v)), high * (.5 + .56 * np.sin(v))], 1), o, 26, dens=3, wide=r)
    R.turned("b-linen", [(r - high * .235, high * .975), (r * .72, high * 1.10), (r * .35, high * .99), (1e-9, high * .97)], o, 26, dens=3, flat=True)
    g = np.linspace(0, TAU, 33)
    tube(R, "b-linen", np.asarray(o, float) + (r + .0005) * np.stack([np.cos(g), 0 * g, np.sin(g)], 1) + UP * high * .5, .0016, 4, dens=.4)


def mandrel(R, o, f, high=.27):
    """A tapering stick of turned wood on which bangles are made round, five of them on it."""
    f, s = turn(f)
    o = np.asarray(o, float)
    R.turned(WOOD, [(.062, 0), (.064, .006), (.062, .016), (.048, .022), (.040, .026)], o, 32, dens=1.4)
    wide = lambda y: .0365 - .0150 * (y - .026) / (high - .026)
    y = np.linspace(.026, high, 8)
    R.turned(WOOD, [*zip(wide(y), y), (.017, high + .005), (1e-6, high + .007)], o, 26, dens=2.0, wide=.028)
    for i, (y, kind, skin) in enumerate(((.040, 2, "b-silver"), (.056, 0, "b-gold"), (.064, 0, "b-gold"), (.092, 1, "b-silver"), (.118, 2, "b-gold"))):
        a = unit(UP + .05 * (math.sin(2 * i) * s + math.cos(3 * i) * f))
        r = float(wide(y)) + .0026
        c = o + UP * y
        bangle(R, c + UP * r, a, r, kind, skin)


def spool(R, o, f, r=.034, high=.085):
    """Drawn wire on a wooden spool, its end hooked over the rim."""
    f, s = turn(f)
    o = np.asarray(o, float)
    R.turned(WOOD, [(r * 1.20, 0), (r * 1.25, .004), (r * 1.20, .010), (r * .62, .014)], o, 26, dens=1.5)
    R.turned(WOOD, [(r * .62, high - .014), (r * 1.20, high - .010), (r * 1.25, high - .004), (r * 1.18, high), (r * .30, high), (r * .28, high - .006), (1e-6, high - .006)], o, 26, dens=1.5, cuts=(3,))
    y = np.linspace(.014, high - .014, 15)
    R.turned("b-silver", np.stack([r * (1 + .025 * (np.arange(15) % 2) + .05 * np.sin(np.linspace(.3, 2.8, 15))), y], 1), o, 26, dens=2.0)
    q = o + UP * (high - .015) + f * r * 1.05
    tube(R, "b-silver", [q, q + f * r * .22 + UP * .010, q + f * r * .10 + UP * .020, q - f * r * .25 + s * .012 + UP * .019], .0011, 5, dens=.4)


def bowl(R, o, f, r=.052):
    """A small wooden bowl with bells that wait for their loops."""
    f, s = turn(f)
    o = np.asarray(o, float)
    R.turned(WOOD, np.array([(.45, 0), (.50, .04), (.78, .22), (.96, .48), (1.0, .62), (.97, .64)]) * r, o, 32, dens=1.5)
    R.turned(WOOD, np.array([(.97, .64), (.91, .60), (.86, .44), (.62, .20), (1e-6, .12)]) * r, o, 32, dens=1.5, inside=True)
    rng = np.random.default_rng(4)
    for i in range(16):
        a, q = 2.4 * i, r * .70 * math.sqrt((i + .5) / 16)
        ball(R, "b-silver", o + q * (math.cos(a) * s + math.sin(a) * f) + UP * r * (.34 + .16 * (q / r) ** 2 + .10 * rng.random()), .0066, 9, 6)


def bazuband(R, o, face, rise, k_=1.3):
    """A broad armlet, opened flat: three stiff plates with knobs in rows, held together by rings, loops at both ends for the cords that tie it. o: its middle; k_: its scale, 1 is 15 cm wide. Gives back the two rings at its ends."""
    x = np.cross(rise, face)
    o = np.asarray(o, float)
    ends = []
    for e, k in ((-1, .80 * k_), (0, k_), (1, .80 * k_)):
        c = o + x * e * .0500 * k_ - face * abs(e) * .0075 * k_
        n = unit(face + x * e * .28)
        t = np.cross(rise, n)
        a, b = .0245 * k, .0310 * k
        g = np.linspace(0, TAU, 41)  # a plate of eight bows, raised in the middle
        far = 1 + .045 * np.cos(8 * g)
        rows = [(1.0, -.0022), (1.0, .0010), (.93, .0030), (.80, .0024), (.74, .0040), (.50, .0062), (.25, .0076), (1e-6, .0080)]
        P = np.stack([c + (v * a * far * np.cos(g))[:, None] * t + (v * b * far * np.sin(g))[:, None] * rise + n * z for v, z in rows])
        N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)) + n * 1e-9)
        N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
        T = np.stack([(P - c) @ t, (P - c) @ rise], -1)
        R.add("b-gold", P[1:], N[1:], T[1:], look=n, dens=3.0)
        w = np.stack([g * a, 0 * g], -1)
        R.add("b-gold", P[:2], np.stack([unit(P[1] - c - n * .001)] * 2), np.stack([w, w + [0, .0032]]), look=(P[:2] - c).reshape(-1, 3), dens=1.0)
        back = np.stack([P[0], c - n * .0022 + (P[0] - c) * 1e-4])
        R.add("b-worn", back, np.broadcast_to(-n, back.shape), np.stack([(back - c) @ t, (back - c) @ rise], -1), look=-n, dens=1.0)
        ball(R, "b-worn", c + n * .0085, .0058 * k, 14, 8, .8, axis=n)
        ring_(R, "b-gold", c + n * .0068, t, rise, .0088 * k, .0011, 22, 4)
        for i in range(12):
            q = TAU * i / 12
            ball(R, "b-gold", c + (.62 * a * math.cos(q)) * t + (.62 * b * math.sin(q)) * rise + n * .0056, .0021 * k, 6, 3, axis=n)
        for h in (-1, 1):
            for j in (-1, 1):
                ring_(R, "b-gold", c + j * t * a * 1.07 + rise * h * b * .34, t, n, .0044 * k_, .0010 * k_, 10, 4)
        if e:  # one more ring at each end, for the cord
            p = c + t * e * (a * 1.07 + .0062 * k_)
            tube(R, "b-gold", [p + rise * h * b * .34 for h in (-1, 0, 1)], .0014 * k_, 6, dens=.3)
            ends.append(p)
    return ends


def torque(R, o, face, rise, r=.078, skin="b-worn"):
    """A heavy plain ring for the neck: eight-sided, swelling to the front, its two ends beaten out to a cube with cut corners. o: its middle."""
    x = np.cross(rise, face)
    o = np.asarray(o, float)
    g = np.linspace(.17, TAU - .17, 72)
    C = o + r * (np.cos(g)[:, None] * rise * 1.05 + np.sin(g)[:, None] * x)
    tube(R, skin, C, .0046 + .0050 * np.sin(g / 2) ** 3, 8, dens=1.2)
    for i in range(7):  # a few cut rings in front, where it is thickest
        a = math.pi + (i - 3) * .20
        t = unit(-math.sin(a) * rise * 1.05 + math.cos(a) * x)
        R.turned("b-silver", [(.0088, -.0022), (.0110, -.0010), (.0110, .0010), (.0088, .0022)], o + r * (math.cos(a) * rise * 1.05 + math.sin(a) * x), 16, axis=t, dens=.5)
    for i in (0, -1):
        t = unit(C[i] - C[1 if i == 0 else -2])
        R.turned("b-silver", [(.0046, -.004), (.0090, .000), (.0098, .003), (.0098, .012), (.0086, .016), (1e-6, .017)], C[i], 8, axis=t, dens=.8)
