"""The clasp of the Body storey: one great pin of drawn wire with its spring, bow and catch, and the ornaments of someone who is not there."""
import math

import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator

from parts import half
from ring import TAU, faces, runs, smooth, unit

UP = np.array([0, 1.0, 0])
WIDE = .36  # the wire's picture goes round a whole number of times


def bar(R, skin, C, A, a, b, p=2.0, twist=0.0, n=16, dens=.8, off=0.0, caps=(False, False), wide=WIDE):
    """Wire of any section along C: half measures a (towards A) and b (across), p 2 is round, 8 is square with soft edges."""
    C = np.asarray(C, float)
    m = len(C)
    t = unit(np.gradient(C, axis=0))
    A = np.broadcast_to(np.asarray(A, float), C.shape)
    A = unit(A - t * np.einsum("ij,ij->i", A, t)[:, None])
    B = np.cross(t, A)
    a, b, p, w, off = (np.broadcast_to(np.asarray(v, float), (m,)) for v in (a, b, p, twist, off))
    A, B = A * np.cos(w)[:, None] + B * np.sin(w)[:, None], B * np.cos(w)[:, None] - A * np.sin(w)[:, None]
    g = np.linspace(0, TAU, n + 1)
    c, s = np.cos(g), np.sin(g)
    po = lambda v, e: np.sign(v) * np.abs(v) ** e
    x, y = (po(np.where(abs(v) < 1e-9, 0, v)[None], 2 / p[:, None]) for v in (c, s))
    nx, ny = (po(np.where(abs(v) < 1e-9, 0, v)[None], 2 - 2 / p[:, None]) for v in (c, s))
    nx, ny = nx / a[:, None], ny / b[:, None]
    k = np.maximum(np.hypot(nx, ny), 1e-9)
    nx, ny = nx / k, ny / k
    u, v = x * a[:, None] + nx * off[:, None], y * b[:, None] + ny * off[:, None]
    P = C[:, None] + u[..., None] * A[:, None] + v[..., None] * B[:, None]
    N = nx[..., None] * A[:, None] + ny[..., None] * B[:, None]
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    d = np.maximum(np.r_[1e-9, np.diff(along)], 1e-9)
    # where the wire swells or thins, the faces lean with it
    slope = np.gradient(np.einsum("ijk,ijk->ij", P - C[:, None], N), axis=0) / np.gradient(along)[:, None]
    N = unit(N - np.clip(slope, -3, 3)[..., None] * t[:, None])
    per = np.linalg.norm(np.diff(P, axis=1), axis=2).sum(1)
    q = np.c_[np.zeros(m), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), axis=1)] / per[:, None]
    for i, j in runs(per, 1.5):
        h = slice(i, j + 1)
        turn = per[h].mean()
        turn = turn if turn < .7 * wide else max(1, round(turn / wide)) * wide  # a thin wire takes a strip of the skin, not the whole width pressed together; where it is twisted the marks turn half as fast
        R.add(skin, P[h], N[h], np.stack([(q[h] + .5 * w[h, None] / TAU) * turn, np.broadcast_to(along[h, None], q[h].shape)], -1), dens=dens)
    for on, i, e in ((caps[0], 0, -1), (caps[1], m - 1, 1)):
        if on:
            Q = np.stack([np.repeat(C[i][None], n + 1, 0), P[i]])
            R.add(skin, Q, np.broadcast_to(t[i] * e, Q.shape), np.stack([(Q - C[i]) @ A[i], (Q - C[i]) @ B[i]], -1), look=t[i] * e, dens=dens)
    return P


def ball(R, skin, p, r, axis=UP, n=8, m=5, flat=1.0, share=1.0):
    t = np.linspace(-np.pi / 2 if share == 1 else 0, np.pi / 2, m)
    R.turned(skin, np.stack([r * np.cos(t) + 1e-9, r * np.sin(t) * flat], 1), p, n, axis=axis, dens=.6)


class Clasp:
    """Everything is told in the clasp's own measures: t along the pin, h above the floor, x to the side where one walks."""
    L, HIGH, R0, W, TURNS = 9.2, 1.25, 1.02, .112, 3

    swing = 0.0  # how far the pin has sprung out of the catch, to the side where one walks
    K = L / 11  # the measures along the bow were found on a clasp of 11 m

    def __init__(s, foot, to, side):
        s.o, s.u = np.asarray(foot, float), unit((np.asarray(to, float) - foot) * [1, 0, 1])
        s.x = np.cross(s.u, UP)
        s.x = s.x * np.sign(s.x @ side)

    def at(s, t, h, x=0.0):
        t, h, x = np.broadcast_arrays(*(np.asarray(v, float) for v in (t, h, x)))
        return s.o + t[..., None] * s.u + h[..., None] * UP + x[..., None] * s.x

    def shape(s):
        """The way of the wire: the straight pin, the spring, the bow."""
        hc = s.R0 + s.W + .004
        tip = np.array([s.L, s.HIGH])
        g = np.linspace(math.pi * .7, math.pi, 4001)  # where a straight pin leaves the round of the spring
        q = np.stack([s.R0 * np.sin(g), hc + s.R0 * np.cos(g)], 1)
        i = int(np.argmin(np.abs(((tip - q) * np.stack([np.sin(g), np.cos(g)], 1)).sum(1))))
        s.t0, s.h0, a0 = q[i, 0], q[i, 1], g[i]
        s.pin = lambda t: s.h0 + (s.HIGH - s.h0) * (np.asarray(t, float) - s.t0) / (s.L - s.t0)
        a = np.linspace(a0, TAU * (s.TURNS + 1), 32 * s.TURNS + 18)
        v = (a - a0) / (a[-1] - a0)
        s.lie = .44 - .88 * v
        coil = np.stack([s.R0 * np.sin(a), hc + s.R0 * np.cos(a), s.lie], 1)
        radial = np.stack([np.sin(a), np.cos(a), 0 * a], 1)
        k = np.array([(0, hc + s.R0, -.44), (.55, hc + s.R0 + .06, -.45), (1.5, 2.62, -.42), (2.9, 3.22, -.36), (4.4, 3.52, -.28), (6.0, 3.40, -.20), (7.4, 2.92, -.15), (8.6, 2.32, -.13), (9.6, 1.80, -.13), (10.3, s.HIGH + .20, -.13), (11.0, s.HIGH + .16, -.13), (11.42, s.HIGH + .16, -.13)])
        k[2:, 0] *= s.K
        w = np.r_[0, np.cumsum(np.linalg.norm(np.diff(k, axis=0), axis=1))]
        s.bow = CubicSpline(w, k, bc_type=((1, np.array([1.0, 0, 0])), "not-a-knot"))
        s.end = w[-1]
        fine = np.linspace(0, w[-1], 2000)
        s.s_of = lambda t: np.interp(t, s.bow(fine)[:, 0], fine)
        return coil, radial

    def world(s, q):
        return s.at(q[:, 0], q[:, 1], q[:, 2])

    def dirs(s, q):
        return q[:, :1] * s.u + q[:, 1:2] * UP + q[:, 2:3] * s.x


# half height, half width, squareness along the bow, by t
BOW_ = np.array([(0, .112, .112, 2), (.42, .112, .112, 2), (.62, .118, .118, 7), (2.15, .118, .118, 7), (2.36, .105, .125, 4), (2.9, .070, .22, 2.6), (3.8, .050, .36, 2.4), (5.0, .046, .39, 2.4), (6.1, .056, .31, 2.4), (6.9, .085, .15, 3.2), (7.15, .098, .098, 7), (8.45, .092, .092, 7), (8.65, .086, .086, 2.2), (9.35, .085, .080, 2.4), (9.9, .13, .044, 3.5), (10.4, .165, .024, 6), (11.42, .165, .024, 6)])
TWISTS_ = ((.70, 2.05, 12), (7.24, 8.36, 10))  # from, to, quarter turns: together a number that brings the wire back upright


def pinway(F, t):
    """The middle of the pin: in the catch it runs straight; set free it springs aside in one long soft bend."""
    t = np.asarray(t, float)
    d = np.maximum(t - F.t0, 0)
    side = .44 + F.swing * d * d / (d + 1.6) if F.swing else .44 * (1 - smooth(F.t0, 6.5, t))
    return F.at(t, F.pin(t), side)


def clasp(R, F, tin="b-tin", worn="b-worn", dark="b-cradle"):
    K, BOW, TWISTS = F.K, BOW_ * [F.K, 1, 1, 1], [(i * F.K, j * F.K, k) for i, j, k in TWISTS_]
    coil, radial = F.shape()
    # the pin: drawn round, hammered to a point, rubbed bright where a thumb pressed it into the catch
    t = np.r_[np.linspace(F.t0, F.L - 2.1, 22), np.linspace(F.L - 1.8, F.L + .30, 16)]
    r = np.interp(t, [F.t0, 1.4, F.L - 3, F.L - .9, F.L + .30], [F.W, .088, .074, .070, .010])
    C = pinway(F, t)
    m = 22
    bar(R, tin, C[:m], UP, r[:m], r[:m], n=14)
    bar(R, worn, C[m - 1:], UP, r[m - 1:], r[m - 1:], n=14, caps=(False, True))
    F.pinline = lambda v: pinway(F, v)
    F.pinr = lambda v, t=t, r=r: float(np.interp(v, t, r))
    bar(R, "b-coil", F.world(coil), F.dirs(radial), F.W, F.W, n=16)
    # the bow
    keep = [np.linspace(0, .7 * K, 6)]
    for a, b, q in TWISTS:
        keep += [np.linspace(a, b, q * 6 + 1)]
    keep += [np.linspace(2.05, 7.24, 34) * K, np.linspace(8.36, 11.42, 30) * K]
    s = np.unique(np.round(np.concatenate([F.s_of(k) for k in keep]), 4))
    q = F.bow(s)
    x = np.maximum.accumulate(q[:, 0])
    a, b, p = (PchipInterpolator(BOW[:, 0], BOW[:, k])(x) for k in (1, 2, 3))
    w = sum(np.interp(x, [i, j], [0, k * math.pi / 2]) for i, j, k in TWISTS)
    d = F.bow(s, 1)
    up = unit(np.stack([-d[:, 1], d[:, 0], 0 * d[:, 0]], 1))
    C, A = F.world(q), F.dirs(up)
    cut = int(np.searchsorted(x, 9.12 * K))
    bar(R, tin, C[:cut + 1], A[:cut + 1], a[:cut + 1], b[:cut + 1], p[:cut + 1], w[:cut + 1], n=24)
    bar(R, worn, C[cut:], A[cut:], a[cut:], b[cut:], p[cut:], w[cut:], n=24, caps=(False, True))
    F.C = lambda v: F.world(F.bow(np.atleast_1d(F.s_of(v))))

    def frame(v):
        s_ = np.atleast_1d(F.s_of(v))
        d_ = F.bow(s_, 1)
        return F.world(F.bow(s_)), F.dirs(unit(np.stack([-d_[:, 1], d_[:, 0], 0 * d_[:, 0]], 1))), unit(F.dirs(d_)), [PchipInterpolator(BOW[:, 0], BOW[:, k])(v) for k in (1, 2, 3)]

    # chased bands: true shape, three rolls and two fine cords, a seam of solder on each side
    for v, wide, rolls in ((.46, .13, 3), (2.24, .12, 3), (7.02, .12, 3), (8.56, .09, 2)):
        v = v * K
        e = np.linspace(-1, 1, 6 * rolls + 5)
        z = v + e * wide * .9
        c, up_, _, (a_, b_, p_) = frame(z)
        roll = np.where(np.abs(e) > .985, -.006, .008 + .024 * np.abs(np.sin(np.pi * rolls * (e + 1) / 2)) ** .8)
        bar(R, tin, c, up_, a_, b_, p_, off=roll, n=24, dens=.9)
        for k in (-1, 1):
            g = np.linspace(0, TAU, 33)
            c, up_, d_, (a_, b_, p_) = frame(np.array([v + k * (wide * .9 + .010)]))
            side = np.cross(d_[0], up_[0])
            po = lambda y: np.sign(y) * np.abs(y) ** (2 / p_[0])
            o = c[0] + ((po(np.cos(g)) * a_[0])[:, None] * up_[0] + (po(np.sin(g)) * b_[0])[:, None] * side)
            lump = .011 + .004 * np.sin(5 * g + v) + .003 * np.sin(11 * g)
            lump[-1] = lump[0]
            R.tube("b-solder", o, lump, 6, dens=.6)
    # the leaf of the bow: hammered broad, two ridges and a row of bosses beaten out of it, above and below
    z = np.linspace(2.62, 6.72, 44) * K
    c, up_, d_, (a_, b_, p_) = frame(z)
    side = np.cross(d_, up_)
    skin_at = lambda f: (f[:, None] * b_[:, None]) * side, lambda f, k: a_ * (1 - np.abs(f) ** p_) ** (1 / p_) * k
    for k in (-1, 1):
        for f, r in ((-.72, .013), (.72, .013), (-.60, .007), (.60, .007)):
            f = np.full(len(z), f)
            R.tube(tin, c + skin_at[0](f) + up_ * (skin_at[1](f, k) - k * r * .15)[:, None], np.sin(np.linspace(0, np.pi, len(z))) ** .4 * r + .001, 6, dens=.5)
        n = 23
        z2 = np.linspace(2.95, 6.45, n) * K
        c2, up2, _, (a2, b2, _) = frame(z2)
        for i in range(n):
            big = float(np.interp(z2[i] / K, [2.95, 4.9, 6.45], [.030, .062, .030])) * (1 if i % 2 == 0 else .55)
            ball(R, tin, c2[i] + up2[i] * k * (a2[i] - .003), big, up2[i] * k, 12, 5, .62, .5)
    # the catch: the plate is beaten thin, bent under the pin and rolled at its lip
    g = np.radians(np.linspace(180, 372, 15))
    mid = np.stack([.130 * np.cos(g), .130 * np.sin(g)], 1)
    mid = np.concatenate([[(-.130, .06)], mid, [(.150, .062), (.168, .066), (.176, .052)]])
    d = np.gradient(mid, axis=0)
    nn = unit(np.stack([d[:, 1], -d[:, 0]], 1))
    thick = np.r_[np.full(len(mid) - 3, .013), .014, .015, .012][:, None]
    loop = np.concatenate([mid + nn * thick, (mid - nn * thick)[::-1], (mid + nn * thick)[:1]])
    z = np.linspace(F.L - .72, F.L + .36, 8)
    R.swept(worn, F.at(z, F.pin(z), 0), np.repeat(F.x[None], 8, 0), loop, dens=1.0)
    for e, k in ((z[0], -1), (z[-1], 1)):
        Q = np.stack([F.at(e, float(F.pin(e)), 0) + v[:, :1] * F.x + v[:, 1:] * UP for v in (mid + nn * thick, mid - nn * thick)])
        R.add(worn, Q, np.broadcast_to(F.u * k, Q.shape), np.stack(np.broadcast_arrays(np.arange(len(mid))[None] * .03, np.array([[0], [.026]])), -1), look=F.u * k)
    # the foot runs back and is wound round the bow
    e = F.bow(F.end)
    c, up_, d_, (a_, b_, _) = frame(np.linspace(9.30, 8.80, 97) * K)
    side = np.cross(d_, up_)
    g = np.linspace(0, TAU * 5.5, 97)
    wind = c + ((a_ + .030) * np.cos(g))[:, None] * up_ + ((b_ + .030) * np.sin(g))[:, None] * side
    k = np.array([e + [-.30, 0, 0], e + [.08, .01, 0], e + [.36, .16, 0], e + [.42, .42, 0], e + [.18, .66, 0], e + [-.40, .78, 0], e + [-1.2, .88, 0]])
    K = np.concatenate([F.world(k), wind[:1] + d_[:1] * .28 + up_[:1] * .05])
    q = np.r_[0, np.cumsum(np.linalg.norm(np.diff(K, axis=0), axis=1))]
    way = np.concatenate([CubicSpline(q, K)(np.linspace(0, q[-1], 46)), wind])
    soft = way.copy()  # the wire takes no corner where it begins to wind
    for _ in range(60):
        soft[1:-1] = (soft[:-2] + 2 * soft[1:-1] + soft[2:]) / 4
    near = np.exp(-((np.arange(len(way)) - 45) / 7.0) ** 2)[:, None]
    way = way * (1 - near) + soft * near
    r = np.interp(np.arange(len(way)), [0, 5, 10, 16, 40, 60, len(way) - 1], [.012, .020, .040, .054, .036, .030, .022])
    R.tube(worn, way, r, 10, dens=.8)
    # what carries it: two feet under the spring, a dark forked post under the catch
    for e, high in ((-1, .080), (1, .034)):  # two forged feet under the spring, of its own metal: a flat bar across, its ends drawn out and rolled up
        g = np.linspace(0, TAU * 1.15, 20)
        rho = np.linspace(.080, .040, 20)
        u = np.linspace(-.56, .56, 12)[1:-1]
        belly = .024 + (high - .024) * np.cos(np.pi * u / 1.12) ** .8
        thin = np.interp(g, [0, TAU * .6, g[-1]], [.024, .015, .008])
        roll = np.stack([.56 + rho * np.sin(g), .024 + rho[0] - rho * np.cos(g)], 1)
        x, h, a = np.r_[-roll[::-1, 0], u, roll[:, 0]], np.r_[roll[::-1, 1], belly, roll[:, 1]], np.r_[thin[::-1], belly, thin]
        tx, th = np.gradient(x), np.gradient(h)
        bar(R, tin, F.at(np.full(len(x), e * .50), h + .001, x), F.at(np.zeros(len(x)), tx, -th) - F.at(np.zeros(len(x)), 0 * x, 0 * x), a, np.interp(a, [.008, .024], [.040, .062]), 5.0, n=12, caps=(True, True))
    o = F.at(F.L - .20, 0, 0)
    top = float(F.pin(F.L - .20)) - .145
    R.turned(dark, [(.24, -.01), (.24, .014), (.225, .022), (.150, .025), (.090, .028), (.05, .030), (.030, .06), (.026, .5), (.026, top - .10), (.040, top - .06), (1e-9, top - .03)], o, 24, dens=.7, cuts=(2, 3, 4, 5))
    g = np.radians(np.linspace(200, 340, 11))
    R.tube(dark, F.at(F.L - .20, top + .145 + .160 * np.sin(g), .160 * np.cos(g)), .016, 8, dens=.5)
    for v in (g[0], g[-1]):
        ball(R, dark, F.at(F.L - .20, top + .145 + .160 * math.sin(v), .160 * math.cos(v)), .019, UP, 10, 6)


# ------------------------------------------------------------ the one who is not there

def hoop(R, skin, c, axis, rad, r, kind="plain", front=None, n=36, k=8, squash=1.0, share=1.0):
    """A ring worn: plain wire, twisted of strands, set with grains, or a band."""
    ax = unit(np.asarray(axis, float))
    f = unit(np.asarray(front, float) - ax * (np.asarray(front, float) @ ax))
    s = np.cross(ax, f)
    g = np.linspace(-share, share, n + 1) * math.pi  # what is open is open behind
    way = lambda g, d=0.0: np.asarray(c, float) + ((rad * squash + d) * np.cos(g))[:, None] * f + ((rad + d) * np.sin(g))[:, None] * s
    if kind == "plain":
        R.tube(skin, way(g), r, k, dens=1.0)
    elif kind == "twist":
        turns = max(5, round(TAU * rad / (r * 7)))
        g = np.linspace(-share, share, turns * 9 + 1) * math.pi
        o = way(g) - np.asarray(c, float)
        out = unit(o)
        for i in range(3):
            w = turns * (g - g[0]) / share + TAU * i / 3
            R.tube(skin, way(g) + (np.cos(w) * r * .52)[:, None] * out + (np.sin(w) * r * .52)[:, None] * ax, r * .56, 6, dens=1.0)
    elif kind == "grain":
        R.tube(skin, way(g), r * .55, 6, dens=1.0)
        m = max(12, round(TAU * rad / (r * 1.9)))
        for q in way(np.arange(m) * TAU / m if share == 1 else np.linspace(-share, share, round(m * share)) * math.pi):
            ball(R, skin, q, r, ax, 6, 4)
    elif kind == "band":  # r is half its height
        q = np.array([(0, -1), (.0045, -.97), (.0065, -.82), (.0030, -.76), (.0030, -.40), (.0050, -.33), (.0050, -.25), (.0030, -.18), (.0030, .18), (.0050, .25), (.0050, .33), (.0030, .40), (.0030, .76), (.0065, .82), (.0045, .97), (0, 1)]) * [1, r]
        P = np.stack([way(g, d) + ax * h for d, h in q])
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
        d = np.gradient(q, axis=0)
        nn = unit(np.stack([d[:, 1], -d[:, 0]], 1))
        o = unit((way(g) - np.asarray(c, float)) * 1.0)
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(way(g), axis=0), axis=1))]
        R.add(skin, P, nn[:, None, :1] * o[None] + nn[:, None, 1:] * ax, np.stack(np.broadcast_arrays(L[None], t[:, None]), -1), dens=1.2)
        P = np.stack([way(g, 0) + ax * h for h in (-r, r)])
        R.add(skin, P, np.broadcast_to(-o[None], P.shape), np.stack(np.broadcast_arrays(L[None], np.array([[0], [2 * r]])), -1), dens=1.0)


class Wearer:
    """Ornaments held where they are worn, larger than life, each at a depth of its own along the line from the door. From there they are a person; one step aside and they are rings."""

    def __init__(s, eye, foot, times):
        s.eye, s.foot, s.times = np.asarray(eye, float), np.asarray(foot, float), times
        s.spread, s.bold = .14, 1.35  # how much of its depth each ornament keeps: near one another, so that the body appears from every side; and how much stouter the wires are
        s.far = float(np.linalg.norm((s.foot - s.eye) * [1, 0, 1]))
        s.f = unit((s.eye - s.foot) * [1, 0, 1])
        s.s = np.cross(UP, s.f)

    def at(s, x, y, z=0.0, deep=0.0):
        """x to the side, y up, z to the front, in the measures of a person; deep: metres further from the door."""
        p = s.foot + (s.s * x + UP * y + s.f * z) * s.times
        k = 1 + deep * s.spread / s.far
        p = s.eye + (p - s.eye) * k
        p[1] = max(p[1], s.foot[1] + .004)
        return p, k * s.times


def stalk(R, B, tip, out, back=.34, skin="b-stalk"):
    """What carries an ornament: a reed of gilded wire that stands on the floor beside the place and leans in from below and behind. Nothing hangs."""
    floor = B.foot[1]
    high = float(tip[1]) - floor
    foot = tip * [1, 0, 1] + UP * floor + B.s * out * .62 - B.f * back
    n = 8 + int(high * 6)
    t = np.linspace(0, 1, n)[:, None]
    knee = foot + UP * high * .80  # straight up like a reed, then over to its ornament; never wider than its foot
    C = foot * (1 - t) ** 2 + knee * 2 * t * (1 - t) + tip * t ** 2
    thick = .0024 + .0014 * high
    r = np.linspace(thick, .0023, n)
    bar(R, skin, C, B.f, r, r, n=6, dens=.5, wide=.04)
    R.turned(skin, [(.050, 0), (.050, .005), (.044, .009), (thick * 1.8, .014), (thick * 1.3, .030)], foot, 20, dens=.6)


def wearer(R, B, gold="b-gold", silver="b-silver"):
    def ring(x, y, z, deep, skin, rad, r, kind="plain", tilt=(0, 1, 0), lean=None, back=.34, **q):
        """lean: how far to the side its reed stands, in metres; None: it lies on the one before it."""
        p, k = B.at(x, y, z, deep)
        r = r * (B.bold if kind != "band" else 1.12)
        ax = unit(B.s * tilt[0] + UP * tilt[1] + B.f * tilt[2])
        hoop(R, skin, p, ax, rad * k, r * k, kind, B.f, **q)
        open_ = q.get("share", 1.0)
        if open_ < 1:  # a necklace is open at the nape; its ends are small balls
            f = unit(B.f - ax * (B.f @ ax))
            g = np.cross(ax, f)
            for e in (-1, 1):
                a = open_ * math.pi * e
                ball(R, silver if skin == gold else gold, p + (f * math.cos(a) + g * math.sin(a)) * rad * k, r * 1.25 * k, B.f, 10, 6)
        if lean is not None:
            behind = -unit(B.f - ax * (B.f @ ax)) * rad * q.get("squash", 1.0)
            if open_ < 1:
                a = open_ * math.pi * (1 if (g @ B.s) * lean > 0 else -1)
                behind = (f * math.cos(a) + g * math.sin(a)) * rad
            stalk(R, B, p + (behind - UP * r * .8) * k, lean, back)
        return p, k, ax

    def drops(p, k, ax, rad, n, step, long_, grow, skin=gold, squash=1.0):
        """A row of drops along the front of a ring."""
        f = unit(B.f - ax * (B.f @ ax))
        g = np.cross(ax, f)
        for i in range(-n, n + 1):
            q = p + (f * math.cos(i * step) * squash + g * math.sin(i * step)) * rad * k
            h = (long_ + grow * (n - abs(i))) * k
            R.turned(skin, [(.0024 * k, 0), (.0040 * k, .10 * h), (.0036 * k, .30 * h), (.0098 * k, .74 * h), (.0088 * k, .88 * h), (.0040 * k, h), (1e-9, h)], q, 10, axis=(0, -1, 0), dens=1.0)
            ball(R, silver if skin == gold else gold, q - UP * (h + .003 * k), .0048 * k, n=8, m=5)

    for e, d in ((-1, -.40), (1, .30)):  # feet: rings on two toes, three rings at the ankle
        for j, x in enumerate((.052, .086)):
            ring(e * x, .010, .150 - .016 * j, d, (gold, silver)[j], .0125, .0038, "plain", (0, .35, 1), n=18, k=6)
        ring(e * .078, .090, .0, d, gold, .060, .0110, "grain", (e * .05, 1, .10), lean=e * .16, back=.20)
        ring(e * .078, .126, .0, d, silver, .056, .0165, "twist", (e * .05, 1, .10))
        ring(e * .078, .164, .0, d, gold, .052, .0110, "grain", (e * .05, 1, .10))
    for e, d in ((-1, 1.30), (1, -1.35)):  # wrists: a pile that has slid down to the hand, and rings on two fingers
        for j in range(8):
            x, y = e * (.274 - j * .0040), .800 + j * .0225
            ring(x, y, .045 - .0035 * j, d, (gold, silver, gold, gold)[j % 4], .0375 + .0010 * ((j * 5) % 3), .0088, ("grain", "twist", "plain", "twist")[j % 4], (-e * .20, 1, -.12), lean=e * .42 if j == 0 else None, n=24)
        for j, x in enumerate((.262, .290)):
            ring(e * x, .688 - .010 * j, .06, d, (gold, silver)[j], .0112, .0030, "plain", (-e * .2, 1, -.1), n=18, k=6, lean=e * (.16 + .10 * j), back=.12)
    for e, d in ((-1, 1.70), (1, -.55)):  # upper arms
        ring(e * .210, 1.235, .0, d, gold, .054, .034, "band", (-e * .14, 1, 0), lean=e * .62, n=32)
        for y in (1.186, 1.284):
            ring(e * (.210 + (1.235 - y) * .14), y, .0, d, silver, .057, .0075, "grain", (-e * .14, 1, 0), n=32)
    for y, r, k_, skin in ((1.028, .0095, "grain", gold), (.985, .034, "band", silver), (.942, .0095, "grain", gold)):  # the belt
        p, k, ax = ring(0, y, .0, .75, skin, .166 if k_ == "grain" else .160, r, k_, (.04, 1, .08), lean={1.028: None, .985: -.85, .942: .80}[y], n=56, squash=.78)
    drops(p, k, ax, .166, 7, .150, .050, .005, squash=.78)
    p, k = B.at(0, .985, .136, .75)  # its clasp, small brother of the great one
    R.turned(gold, np.array([(.052, 0), (.052, .006), (.046, .010), (.038, .008), (.031, .013), (.013, .017), (1e-9, .017)]) * k, p, 30, axis=B.f, dens=1.2)
    for i in range(16):
        a = TAU * i / 16
        ball(R, silver, p + (B.s * math.cos(a) + UP * math.sin(a)) * .042 * k + B.f * .010 * k, .0052 * k, B.f, 7, 4)
    # neck and breast: from the narrowest to the widest, as they are put on
    ring(0, 1.448, .0, -1.10, gold, .066, .0140, "twist", (0, 1, .14), lean=.95)
    ring(0, 1.414, .012, .55, silver, .090, .0110, "grain", (0, 1, .26), lean=-.70, share=.70)
    ring(0, 1.372, .030, -.20, gold, .118, .0150, "twist", (0, 1, .40), lean=.60, n=48, share=.64)
    p, k, ax = ring(0, 1.318, .052, 1.05, gold, .150, .0105, "grain", (0, 1, .54), lean=-1.00, n=48, share=.58)
    drops(p, k, ax, .150, 6, .165, .022, .004, silver)
    p, k, ax = ring(0, 1.255, .080, -.75, gold, .186, .0100, "plain", (0, 1, .70), lean=.75, n=48, share=.54)
    drops(p, k, ax, .186, 7, .135, .034, .009)
    for e, d in ((-1, .15), (1, -.90)):  # ears
        p, k, _ = ring(e * .100, 1.548, .0, d, gold, .032, .0060, "plain", (e * .80, 0, .60), lean=e * .52, n=28)
        q = p + UP * .034 * k + B.f * .004
        R.turned(gold, np.array([(.017, 0), (.017, .003), (.012, .006), (.007, .010), (1e-9, .011)]) * k, q, 18, axis=B.f, dens=1.0)
        for j, h in enumerate((.041, .058, .072)):
            ball(R, (silver, gold, silver)[j], p - UP * h * k, (.0115, .0085, .0060)[j] * k, n=10, m=6)
    # forehead: half a ring of grains from ear to ear, one drop in its middle. No crown: it is open behind and lies low
    p, k = B.at(0, 1.640, .0, 1.45)
    ax = unit(UP - B.f * .20)
    f = unit(B.f - ax * (B.f @ ax))
    g = np.cross(ax, f)
    a = np.linspace(-1.75, 1.75, 41)
    C = p + (f * np.cos(a)[:, None] * .088 + g * np.sin(a)[:, None] * .080) * k
    R.tube(gold, C, .0030 * k, 6, dens=1.0)
    for q in C[::2]:
        ball(R, gold, q, .0058 * k, ax, 8, 5)
    drops(p, k, ax, .088, 0, 0, .034, 0)
    stalk(R, B, C[0], -.62, .30)
    # the pin that held the hair
    a, b = B.at(-.120, 1.700, -.05, -.25)[0], B.at(.120, 1.775, -.05, -.25)[0]
    k = B.times
    q = np.linspace(0, 1, 9)[:, None]
    R.tube(silver, a + (b - a) * q, np.interp(q[:, 0], [0, .5, 1], [.0014, .0042, .0056]) * k, 8, dens=1.0)
    ball(R, gold, b + unit(b - a) * .012 * k, .0170 * k, unit(b - a), 14, 8)
    hoop(R, gold, b - unit(b - a) * .006 * k, b - a, .0090 * k, .0034 * k, "grain", UP, n=16)
    stalk(R, B, a + (b - a) * .80, .85, .40)
