"""Sheaves of horns that hold the works of Voice. Each horn is built as an instrument maker builds it: tapering tube with a seam,
ferrules over the joints, stays between the tubes, a flared bell with an engraved garland and a rim rolled over wire."""
import math

import numpy as np
from scipy.interpolate import CubicSpline

from parts import beam, half
from ring import TAU, runs, soften, unit

SIDES, ROUND, BACK, DEEP = 9, 56, 20, 12  # corners of a tube, of a rim, of a bell from behind, of the throat
FELT = 6.0  # light points: the shadow at the foot of a small work needs them
GARLAND = .16  # metres of one figure of the garland


class Group:
    """Local measure of a sheaf: u to the right as the visitor sees it, y above the floor, n towards the visitor."""

    def __init__(self, R, foot, n, floor, mirror=False, tube="v-bell", bright="v-horn"):
        self.R, self.o, self.Y, self.tube, self.bright = R, np.asarray(foot, float) * [1, 0, 1], floor, tube, bright
        self.pipe = {"v-bell": "v-tube", "v-pale": "v-draw"}.get(tube, tube)
        self.n = unit(np.asarray(n, float) * [1, 0, 1])
        self.t = np.cross([0, 1, 0], self.n) * (-1 if mirror else 1)

    def at(self, p):
        p = np.asarray(p, float)
        return self.o + p[..., :1] * self.t + (p[..., 1:2] + self.Y) * np.array([0, 1, 0]) + p[..., 2:] * self.n

    def way(self, v):
        v = np.asarray(v, float)
        return unit(v[0] * self.t + v[1] * np.array([0, 1, 0]) + v[2] * self.n)


class Wall(Group):
    """The same measure on a curved wall: u runs along the wall from the bearing c, n stands off it."""

    def __init__(self, R, c, floor, outer, s_of, a_of, normal, sign=1, tube="v-bell", bright="v-horn"):
        super().__init__(R, [0, 0, 0], normal(c), floor, False, tube, bright)
        self.f, self.sign = (outer, float(s_of(c)), a_of, normal), sign
        self.t = np.cross([0, 1, 0], self.n) * sign * (1 if np.cross([0, 1, 0], self.n) @ (self.spot(.1) - self.spot(-.1)) > 0 else -1)

    def spot(self, u):
        outer, s, a_of, _ = self.f
        a = np.radians(a_of(s + np.asarray(u, float)))
        r = outer(np.degrees(a))
        return np.stack([r * np.sin(a), 0 * a, -r * np.cos(a)], -1)

    def at(self, p):
        p = np.asarray(p, float)
        u = p[..., 0] * self.sign
        return self.spot(u) + (p[..., 1:2] + self.Y) * np.array([0, 1, 0]) + p[..., 2:] * self.f[3](self.f[2](self.f[1] + u))


def path(pts, step=.55, bend=.36):
    """A smooth line through the points: long pieces where it runs straight, short ones where it bends (radians for each piece)."""
    p = np.asarray(pts, float)
    k = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1) ** .5)]
    q = CubicSpline(k, p)(np.linspace(0, k[-1], 1500))
    d = np.linalg.norm(np.diff(q, axis=0), axis=1)
    s = np.r_[0, np.cumsum(d)]
    T = unit(np.gradient(q, axis=0))
    turn = np.r_[0, np.cumsum(np.arccos(np.clip(np.einsum("ij,ij->i", T[1:], T[:-1]), -1, 1)))]
    c = np.maximum.accumulate(s / step + turn / bend)
    g = np.interp(np.linspace(0, c[-1], max(6, int(np.ceil(c[-1]))) + 1), c, s)
    return np.stack([np.interp(g, s, q[:, i]) for i in range(3)], 1), g


def frames(C):
    T = unit(np.gradient(C, axis=0))
    v = np.array([0, 1, 0.]) if abs(T[0, 1]) < .9 else np.array([1, 0, 0.])
    A = np.zeros_like(C)
    for i in range(len(C)):
        v = unit(v - T[i] * (v @ T[i]))
        A[i] = v
    return T, A, np.cross(T, A)


def flare(k, r, long, g=.75, n=6):
    """Radius and way from the joint of a bell that opens faster and faster, as brass bells do."""
    x0 = long / ((k / r) ** (1 / g) - 1)
    x = long * np.linspace(1, 0, n) ** 1.7
    return k * ((x + x0) / x0) ** -g, long - x


def ferrule(G, p, t, r, wide=.055, n=8):
    q = [(r - .002, -wide / 2 - .006), (r + .010, -wide / 2 + .004), (r + .010, wide / 2 - .004), (r - .002, wide / 2 + .006)]
    G.R.turned("v-brass" if r < .07 else G.bright, q, p, n, axis=t, dens=.5)


def horn(G, pts, k, long, r0=.028, r1=.062, dark=.27, joints=(.22, .48, .74), shape=.75, garland=.075, sing=False, bend=.36, sides=SIDES, round_=None, wire=None, rows=6):
    """pts: the way of the tube in the group's own measure, its last stretch points where the bell opens."""
    R = G.R
    rim, back, deep = (20, 14, 10) if sing else (round_ or ROUND, 36 if round_ else BACK, DEEP)
    L, s = path(pts, bend=bend)
    C = G.at(L)
    T, A, B = frames(C)
    r = r0 + (r1 - r0) * (s / s[-1]) ** 1.6
    R.tube(G.pipe, C, r, sides, dens=.8)
    f = 2.2 + .25 * np.sin(s * 1.3)  # the seam wanders a little, as a soldered one does
    e = np.stack([np.cos(f), np.sin(f)], 1)
    side = -np.sin(f)[:, None] * A + np.cos(f)[:, None] * B
    out = e[:, :1] * A + e[:, 1:] * B
    P = np.stack([C + out * (r * .985)[:, None] - side * .0065, C + out * (r + .0045)[:, None], C + out * (r * .985)[:, None] + side * .0065])
    R.add(G.bright, P, np.stack([out - side, out, out + side]), np.stack(np.broadcast_arrays(s[None], np.array([0, .007, .014])[:, None]), -1), dens=.3)
    for j in joints:
        i = int(j * (len(C) - 1))
        ferrule(G, C[i], T[i], r[i])
    ax = G.way(np.array(pts[-1]) - np.array(pts[-2]))
    p0 = C[-1] - ax * .02
    q, z = flare(k, r1, long, shape, rows)
    zz = np.sort(np.r_[z, long - garland])
    qq = np.interp(zz, z, q)
    i = int(np.searchsorted(zz, long - garland))
    prof = np.stack([qq, zz], 1)
    cut = max(2, i // 2)
    R.turned(G.tube, prof[:i + 1], p0, back, axis=ax, dens=1.0, cuts=(cut,))
    rounds = max(4, round(TAU * k / GARLAND)) * GARLAND / TAU
    g = prof[i:]
    band = max(4, round(TAU * float(g[:, 0].mean()) / GARLAND)) * GARLAND / TAU  # measured at the middle of the band
    R.turned("v-garland", np.stack([g[:, 0] + .003, g[:, 1]], 1), p0, back, axis=ax, dens=1.1, wide=band)
    R.turned(G.bright, half(float(qq[i]) + .001, .007, 3), p0 + ax * zz[i], back, axis=ax, dens=.4)
    a = np.linspace(-140, 80, 4)  # the rim is rolled over a wire
    w = wire or (.013 if sing else .019)
    R.turned(G.bright, [(k + w * .35 + w * math.cos(math.radians(v)), long + w * math.sin(math.radians(v))) for v in a] + [(k * .966 - .002, long + .007)], p0, rim, axis=ax, dens=.6)
    d = min(dark, k * .66)
    inn = np.stack([qq * .966, zz + .006], 1)
    zd = float(np.interp(d, qq, zz))
    z0 = min(.24 * long, zd * .6)  # the black ends here, so that nothing of the bent tube behind looks through
    a = np.r_[[[float(np.interp(z0, zz, inn[:, 0])), z0]], inn[(zz > z0 + .01) & (zz < zd - .004)], [[d * .966, zd + .006]]]
    b = np.r_[[[d * .966, zd + .006]], inn[zz > zd + .004]]
    a = np.r_[[[1e-9, a[0, 1] + .004], [a[0, 0] * .97, a[0, 1] + .004]], a[1:-1] * [.97, 1], a[-1:]]
    R.turned("v-deep", a, p0, deep, axis=ax, dens=.6, inside=True, cuts=[i for _, i in runs(a[:, 0], 1.5)[:-1]])
    if sing:
        R.turned("v-throat", b, p0, rim, axis=ax, dens=1.2, inside=True, wide=(k + d) / 2)
    else:  # an engraved band between two beads runs round inside the rim as well
        w = np.r_[0, np.cumsum(np.linalg.norm(np.diff(b, axis=0), axis=1))]
        c, c1 = (np.array([np.interp(w[-1] - v, w, b[:, i]) for i in (0, 1)]) for v in (garland + .013, .010))
        R.turned("v-cone", np.r_[b[w < w[-1] - garland - .017], [c]], p0, rim, axis=ax, dens=1.4, inside=True, wide=(k + d) / 2)
        R.turned("v-garland", [c, c1], p0, rim, axis=ax, dens=1.5, inside=True, wide=rounds)
        R.turned(G.bright, [c1, b[-1]], p0, rim, axis=ax, dens=.8, inside=True, wide=k)
        R.turned(G.bright, [c + [.006, .001], c + [-.001, .008], c + [-.008, .000]], p0, rim, axis=ax, dens=.4)
    R.turned("v-throat", [(d * .966 + .002, zd + .006), (d * .966 - .007, zd + .015), (d * .966 - .022, zd - .002)], p0, max(rim, 80) if not sing else back, axis=ax, dens=.3)
    R.turned(G.tube, soften([(r0 + .030, -.02), (r0 + .030, .03, .01), (r0 + .004, .06)], .01, 3), C[0], 9, axis=T[0], dens=.4)
    D = path(pts, .03)
    return dict(line=D[0], r=np.interp(D[1], s, r), ax=ax, rim=p0 + ax * long, mouth=p0 + ax * long, k=k, throat=(p0 + ax * zd, d), inside=lambda b: float(np.interp(long - b, zz, inn[:, 0])))


def stay(G, a, b, r=.008):
    """A small turned stay between two tubes."""
    R, t, h = G.R, unit(b - a), np.linalg.norm(b - a)
    R.turned("v-brass", [(.019, 0), (r, .018), (r * 2, h * .5), (r, h - .018), (.019, h)], a, 5, axis=t, dens=.3)


def reed(G, h, low=.17, reach=.02, dish=.10, back=.30):
    """The tongue in the mouth that bears the work, and the point on which the work stands."""
    R = G.R
    ax = unit(h["ax"] * [1, 0, 1])
    c = h["mouth"]
    end = c - [0, low, 0] + ax * (reach - dish)
    start = c - h["ax"] * back - [0, max(.085, h["inside"](back) + .006), 0]  # its root lies in the wall of the throat
    P = np.stack([start, start + ax * .10 - [0, .030, 0], (start + end) / 2 + ax * .02 - [0, .035, 0], end - ax * .02 - [0, .030, 0], end + ax * dish * .6 - [0, .036, 0]])  # it ends inside the stem of the dish
    side = np.repeat(np.cross([0, 1, 0], ax)[None], 5, 0)
    R.swept(G.bright, P, side, [(-.030, 0), (-.022, -.012), (.022, -.012), (.030, 0), (0, .004), (-.030, 0)], dens=.4)
    top = end + ax * dish * .6
    R.turned(G.bright, soften([(1e-9, -.075), (.024, -.062, .01), (.037, -.036, .01), (dish * .96, -.012, .01), (dish, 0, .004), (dish - .008, .001)], .01, 2), top, 28, dens=.7)
    R.turned("v-felt", [(dish - .007, .001), (1e-9, .001)], top, 28, dens=FELT)
    return top


def cone(wide, away):
    """Angle of a beam that lights a work and little else, and how much weaker it must be to stay as bright as one of 25 degrees."""
    a = float(np.clip(2 * math.degrees(math.atan(wide * .85 / away)), 9, 40))
    return a, (a / 25) ** 2


def lamp(G, h, to, value=1.0, up=.17, out=.44, wide=.3, colour=(1, .92, .80), deep=True):
    """A small lamp on a thin arm that stands on the rim. wide: the larger measure of what it lights."""
    R = G.R
    a = h["mouth"] + np.array([0, h["k"] + .004, 0])
    f = unit(h["ax"] * [1, 0, 1])
    e = a + f * out + [0, up, 0]
    q = np.stack([a, a + f * .10 + [0, up * .72, 0], a + f * .30 + [0, up * 1.12, 0], e])
    L, _ = path(q, .2, .4)
    R.tube(G.bright, L, .0065, 5, dens=.2)
    d = unit(np.asarray(to) - e)
    R.turned("v-brass", [(.008, -.045), (.020, -.034), (.026, .012), (.022, .014)], e, 10, axis=d, dens=.3)
    R.turned("v-glow", [(.021, .010), (1e-9, .011)], e, 10, axis=d, dens=.2)
    w = np.linalg.norm(np.asarray(to) - e)
    a, k = cone(wide, w)
    beam(R, e + d * .02, to, value * k * 4.2 * w ** 2, colour, (.04, .04), a)
    s = np.cross([0, 1, 0], f)
    q = np.asarray(to) + f * .95 + s * 1.15 + [0, .55, 0]
    a, k = cone(wide, 1.6)
    beam(R, q, to, value * k * .16 * 4.2 * 1.6 ** 2, (1, .86, .70), (.05, .05), a)  # the second lamp, more than 35 degrees to the side
    d = unit(h["ax"])
    q, k = h["mouth"] + d * 1.0 + s * -.35 + [0, .12, 0], float(h["k"])
    a = math.degrees(2 * math.atan(k * .92 / 1.0))
    beam(R, q, h["mouth"] - d * k * .6, .9 * (a / 25) ** 2, (1, .80, .56), (.05, .05), a)  # the third is for the horn itself: the inside of its mouth, warm and well below the work
    if not deep:
        return
    t, r = h["throat"]  # and a trace of light just behind the ring of the throat, above: the dark there is a horn, no hole
    v = unit(np.array([0, 1, 0.]) - d * d[1])
    q, e = t - v * r * .35 + d * .02, t + v * r * .95 - d * r * .55
    beam(R, q, e, (.75 if r > .24 else .22) * (100 / 25) ** 2 * float(np.sum((e - q) ** 2)), (1, .74, .48), (.05, .05), 100)


def foot(G, r=.30):
    R, p = G.R, G.at([0, 0, 0])
    R.turned(G.tube, soften([(r, -.01), (r, .035, .015), (r * .86, .055, .01), (r * .62, .12, .05), (r * .55, .20, .02)], .02, 2), p, 20, dens=.9)
    R.turned("v-garland", [(r * .60, .195), (r * .60, .275)], p, 20, dens=.9, wide=GARLAND * round(TAU * r * .6 / GARLAND) / TAU)
    for y in (.190, .280):
        R.turned(G.bright, half(r * .60, .010, 3), p + [0, y, 0], 20, dens=.4)
    R.turned("v-deep", [(r * .60, .280), (1e-9, .262)], p, 20, dens=.3)


def bundle(j, n, y1=.92, turn=1.9, r=.112):
    """The first stretch of stem j of n: out of the foot and round the others."""
    a = TAU * j / n + .4
    return [(r * (1 + .25 * v) * math.cos(a + turn * v), .22 + (y1 - .22) * v, r * (1 + .25 * v) * math.sin(a + turn * v)) for v in (0, .33, .67, 1)]


# The mouths. Every one ends straight; u, y, n is the end of the tube, `yaw` degrees turn it to the side and `lift` tips it up.
def ending(u, y, n, yaw=0, lift=0):
    a, b = math.radians(yaw), math.radians(lift)
    d = np.array([math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)])
    return lambda k: tuple(np.array([u, y, n]) - d * k)


def straight(b, u, y, n, yaw=0, lift=0):
    """A long natural trumpet, laid level: the stem goes up behind and turns over."""
    e = ending(u, y, n, yaw, lift)
    q = np.array(e(1.0))
    return b + [tuple((np.array(b[-1]) + q) / 2 + [0, -.10, -.18]), tuple(q + [0, -.17, -.10]), e(.92), e(.55), e(.25), e(0)]


def crook(b, u, y, n, yaw=0, lift=0):
    """Up, over and down again into a flat bell."""
    s, e = (1 if u > 0 else -1), ending(u, y, n, yaw, lift)
    return b + [(s * .36, 1.30, -.24), (u * .55, y + .40, -.36), (u * .90, y + .60, -.42), (u + s * .22, y + .36, -.40), tuple(np.array(e(.32)) + [s * .08, .03, 0]), e(.16), e(0)]


def ram(b, u, y, n, yaw=0, lift=0, r=.60, turns=1.36):
    """Wound once and more round its own mouth, like the horn of a ram, and as thick as one towards the end."""
    s, e = (1 if u > 0 else -1), ending(u, y, n, yaw, lift)
    c = np.array(e(.22))
    g = np.linspace(0, 1, 15)
    a = -2.3 + TAU * turns * g
    k = r * (1 - .22 * g ** 2)
    way = [tuple(c + [s * k_ * math.cos(a_), k_ * math.sin(a_), -.30 + .24 * g_]) for a_, g_, k_ in zip(a, g, k)]
    x = np.array(way[-1])
    return b + way + [tuple(x * .42 + c * .58 + [0, 0, -.03]), e(.07), e(0)]


def sigh(b, u, y, n, yaw=0, lift=0):
    """The S of the horns that are held high; it ends looking up and out."""
    s = 1 if u > 0 else -1
    return b + [(u * .9 + s * .12, 1.45, -.30), (u + s * .34, 1.95, -.34), (u + s * .22, y - .42, -.22), (u - s * .10, y - .16, -.10), (u - s * .16, y + .02, n - .12), (u - s * .13, y + .13, n)]


def bearer(b, u, y, n, near=0):
    """A great bend from which a large work hangs free; near: how much nearer to the visitor than its foot."""
    s = 1 if u > 0 else -1
    return b + [(s * .30, 1.45, -.36), (s * .62, 2.15, -.42), (u * .52, y - .22, -.28 + near * .5), (u * .78, y, -.06 + near), (u, y - .06, .06 + near), (u + s * .34, y - .36, .16 + near), (u + s * .44, y - .66, n + near)]


def sheaf(G, plan):
    """plan: [(kind, place, bell)], one line for each horn; gives the horns back in the same order."""
    foot(G)
    n, got = len(plan), []
    for j, (kind, where, bell) in enumerate(plan):
        got.append(horn(G, kind(bundle(j, n), *where), **bell))
    for i in range(n if n > 2 else n - 1):  # tied together where the stems still run side by side
        a, b = got[i], got[(i + 1) % n]
        for y in (.62,):
            p, q = (G.at(h["line"][int(np.argmin(abs(h["line"][:20, 1] - y)))]) for h in (a, b))
            if .06 < np.linalg.norm(q - p) < .4:
                stay(G, p, q)
    return got
