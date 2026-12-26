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
        k = max(1, round(per[h].mean() / wide))
        R.add(skin, P[h], N[h], np.stack([q[h] * k * wide, np.broadcast_to(along[h, None], q[h].shape)], -1), dens=dens)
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
        a = np.linspace(a0, TAU * (s.TURNS + 1), 38 * s.TURNS + 20)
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


def clasp(R, F, tin="b-tin", worn="b-worn", dark="b-cradle"):
    K, BOW, TWISTS = F.K, BOW_ * [F.K, 1, 1, 1], [(i * F.K, j * F.K, k) for i, j, k in TWISTS_]
    coil, radial = F.shape()
    # the pin: drawn round, hammered to a point, rubbed bright where a thumb pressed it into the catch
    t = np.r_[np.linspace(F.t0, F.L - 2.1, 22), np.linspace(F.L - 1.8, F.L + .30, 16)]
    r = np.interp(t, [F.t0, 1.4, F.L - 3, F.L - .9, F.L + .30], [F.W, .088, .074, .070, .010])
    C = F.at(t, F.pin(t), .44 * (1 - smooth(F.t0, 6.5, t)))
    m = 22
    bar(R, tin, C[:m], UP, r[:m], r[:m], n=14)
    bar(R, worn, C[m - 1:], UP, r[m - 1:], r[m - 1:], n=14, caps=(False, True))
    F.pinline = lambda v: F.at(v, F.pin(v), .44 * (1 - smooth(F.t0, 6.5, v)))
    F.pinr = lambda v, t=t, r=r: float(np.interp(v, t, r))
    bar(R, tin, F.world(coil), F.dirs(radial), F.W, F.W, n=16)
    # the bow
    keep = [np.linspace(0, .7 * K, 6)]
    for a, b, q in TWISTS:
        keep += [np.linspace(a, b, q * 7 + 1)]
    keep += [np.linspace(2.05, 7.24, 34) * K, np.linspace(8.36, 11.42, 30) * K]
    s = np.unique(np.round(np.concatenate([F.s_of(k) for k in keep]), 4))
    q = F.bow(s)
    x = np.maximum.accumulate(q[:, 0])
    a, b, p = (PchipInterpolator(BOW[:, 0], BOW[:, k])(x) for k in (1, 2, 3))
    w = sum(np.interp(x, [i, j], [0, k * math.pi / 2]) for i, j, k in TWISTS)
    d = F.bow(s, 1)
    up = unit(np.stack([-d[:, 1], d[:, 0], 0 * d[:, 0]], 1))
    C, A = F.world(q), F.dirs(up)
    cut = int(np.searchsorted(x, 9.9 * K))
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
    k = np.array([e + [-.10, 0, 0], e + [.10, .02, 0], e + [.36, .16, 0], e + [.42, .42, 0], e + [.18, .66, 0], e + [-.40, .78, 0], e + [-1.2, .88, 0]])
    K = np.concatenate([F.world(k), wind[:1] + d_[:1] * .28 + up_[:1] * .05])
    q = np.r_[0, np.cumsum(np.linalg.norm(np.diff(K, axis=0), axis=1))]
    way = np.concatenate([CubicSpline(q, K)(np.linspace(0, q[-1], 46)), wind])
    r = np.interp(np.arange(len(way)), [0, 10, 40, 60, len(way) - 1], [.050, .056, .036, .030, .022])
    R.tube(worn, way, r, 10, dens=.8)
    # what carries it: two wedges under the spring, a forked post under the catch, both dark
    for e in (-1, 1):
        P = np.stack([F.at(e * v, h, x) for x in (-.62, .62) for v, h in ((.20, 0), (.60, 0), (.60, .20 if e < 0 else .055), (.20, .030))]).reshape(2, 4, 3)
        flat = [(P[0, 3], P[0, 2], P[1, 2], P[1, 3], UP), (P[0, 2], P[0, 1], P[1, 1], P[1, 2], F.u * e), (P[0, 0], P[0, 1], P[0, 2], P[0, 3], -F.x), (P[1, 0], P[1, 1], P[1, 2], P[1, 3], F.x)]
        for A_, B_, C_, D_, look in flat:
            Q = np.array([[A_, B_], [D_, C_]])
            h = np.linalg.norm(B_ - A_), np.linalg.norm(D_ - A_)
            R.add(dark, Q, np.broadcast_to(np.cross(B_ - A_, D_ - A_), Q.shape), np.array([[(0, 0), (h[0], 0)], [(0, h[1]), (h[0], h[1])]]), look=look, dens=.6)
    o = F.at(F.L - .20, 0, 0)
    top = float(F.pin(F.L - .20)) - .145
    R.turned(dark, [(.24, -.01), (.24, .014), (.225, .022), (.05, .030), (.030, .06), (.026, .5), (.026, top - .10), (.040, top - .06), (1e-9, top - .03)], o, 24, dens=.7)
    g = np.radians(np.linspace(200, 340, 11))
    R.tube(dark, F.at(F.L - .20, top + .145 + .160 * np.sin(g), .160 * np.cos(g)), .016, 8, dens=.5)


# ------------------------------------------------------------ the one who is not there

def hoop(R, skin, c, axis, rad, r, kind="plain", front=None, n=40, k=8, squash=1.0, share=1.0):
    """A ring worn: plain wire, twisted of strands, set with grains, or a band."""
    ax = unit(np.asarray(axis, float))
    f = unit(np.asarray(front, float) - ax * (np.asarray(front, float) @ ax))
    s = np.cross(ax, f)
    g = np.linspace(0, TAU * share, n + 1) + (1 - share) * math.pi
    way = lambda g, d=0.0: np.asarray(c, float) + ((rad * squash + d) * np.cos(g))[:, None] * f + ((rad + d) * np.sin(g))[:, None] * s
    if kind == "plain":
        R.tube(skin, way(g), r, k, dens=1.0)
    elif kind == "twist":
        turns = max(5, round(TAU * rad / (r * 7)))
        g = np.linspace(0, TAU * share, turns * 9 + 1) + (1 - share) * math.pi
        o = way(g) - np.asarray(c, float)
        out = unit(o)
        for i in range(3):
            w = turns * (g - g[0]) / share + TAU * i / 3
            R.tube(skin, way(g) + (np.cos(w) * r * .52)[:, None] * out + (np.sin(w) * r * .52)[:, None] * ax, r * .56, 6, dens=1.0)
    elif kind == "grain":
        R.tube(skin, way(g), r * .55, 6, dens=1.0)
        m = max(12, round(TAU * rad / (r * 1.9)))
        for q in way(np.arange(m) * TAU / m):
            ball(R, skin, q, r, ax, 7, 5)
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
    """Ornaments hung where they are worn, but each at a depth of its own along the line from the door. From there they are a person; one step aside and they are rings."""

    def __init__(s, eye, foot):
        s.eye, s.foot = np.asarray(eye, float), np.asarray(foot, float)
        s.far = float(np.linalg.norm((s.foot - s.eye) * [1, 0, 1]))
        s.f = unit((s.eye - s.foot) * [1, 0, 1])
        s.s = np.cross(UP, s.f)

    def at(s, x, y, z=0.0, deep=0.0):
        """x to the side, y up, z to the front, in the measures of a person; deep: metres further from the door."""
        p = s.foot + s.s * x + UP * y + s.f * z
        k = 1 + deep / s.far
        return s.eye + (p - s.eye) * k, k


def wearer(R, B, top, gold="b-gold", silver="b-silver", cord="b-cord"):
    def lines(p, axis, rad, pairs=(-1, 1)):
        ax = unit(np.asarray(axis, float))
        side = unit(np.cross(ax, B.f))
        for e in pairs:
            q = p + side * e * rad
            bar(R, cord, np.array([q, [q[0], (q[1] + top) / 2, q[2]], [q[0], top, q[2]]]), B.f, .0021, .0021, n=5, dens=.2, wide=.0132)
            R.turned(cord, [(.014, 0), (.014, -.008), (.004, -.022)][::-1], [q[0], top, q[2]], 8, dens=.3)

    def ring(x, y, z, deep, skin, rad, r, kind="plain", tilt=(0, 1, 0), hang=(-1, 1), **q):
        p, k = B.at(x, y, z, deep)
        ax = B.s * tilt[0] + UP * tilt[1] + B.f * tilt[2]
        hoop(R, skin, p, ax, rad * k, r * k, kind, B.f, **q)
        if hang:
            lines(p, ax, rad * k, hang)
        return p, k

    for e, d in ((-1, -.55), (1, .25)):  # ankles
        ring(e * .074, .135, .0, d, silver, .052, .0125, "twist", (e * .05, 1, .10))
        ring(e * .074, .100, .0, d, gold, .056, .0085, "grain", (e * .05, 1, .10), hang=())
    for e, d in ((-1, .95), (1, -1.30)):  # wrists: a pile that has slid down to the hand
        for j in range(7):
            x, y = e * (.266 - j * .0045), .835 + j * .0215
            ring(x, y, .045 - .004 * j, d + .035 * j, (gold, silver, gold)[j % 3], .036 + .0008 * ((j * 5) % 3), .0068, ("plain", "twist", "grain")[j % 3], (-e * .18, 1, -.12), hang=(-1, 1) if j in (0, 3, 6) else (), n=28)
        ring(e * .276, .690, .06, d - .05, gold, .0098, .0022, "plain", (-e * .2, 1, -.1), n=18, k=6)  # a finger
    for e, d in ((-1, 1.45), (1, -.35)):  # upper arms
        ring(e * .204, 1.225, .0, d, gold, .050, .030, "band", (-e * .16, 1, 0), n=32)
    ring(0, .985, .0, .55, silver, .158, .036, "band", (.04, 1, .08), n=56, squash=.78)
    ring(0, .930, .0, .55, gold, .166, .0095, "grain", (.05, 1, .10), hang=(), n=56, squash=.78)
    # the clasp of the belt, small brother of the great one
    p, k = B.at(0, .985, .132, .55)
    R.turned(gold, [(.050, 0), (.050, .006), (.044, .010), (.036, .008), (.030, .013), (.012, .016), (1e-9, .016)], p, 28, axis=B.f, dens=1.2)
    for i in range(16):
        a = TAU * i / 16
        ball(R, gold, p + (B.s * math.cos(a) + UP * math.sin(a)) * .040 * k + B.f * .010, .0050, B.f, 7, 4)
    # neck and breast: from the narrowest to the widest, as they are put on
    ring(0, 1.440, .0, -.95, gold, .070, .0125, "twist", (0, 1, .16))
    ring(0, 1.398, .018, .70, silver, .098, .0095, "grain", (0, 1, .30))
    ring(0, 1.345, .040, -.15, gold, .134, .0110, "twist", (0, 1, .46), n=48)
    p, k = ring(0, 1.275, .070, 1.15, silver, .172, .0062, "plain", (0, 1, .62), n=48)
    low = p + unit(np.cross(np.cross(UP + B.f * .62, B.f), UP + B.f * .62)) * .172 * k  # its lowest point, in front
    ax = unit(UP + B.f * .62)
    low = p + unit(B.f - ax * (B.f @ ax)) * .172 * k
    for i in range(-3, 4):
        a = i * .16
        q = p + (unit(B.f - ax * (B.f @ ax)) * math.cos(a) + unit(np.cross(ax, B.f)) * math.sin(a)) * .172 * k
        h = .030 + .014 * (3 - abs(i))
        R.turned(gold, [(.0022, 0), (.0040, .004), (.0095, h * .72), (.0088, h * .86), (.0040, h), (1e-9, h)], q - [0, .004, 0], 10, axis=(0, -1, 0), dens=1.0)
    for e, d in ((-1, .10), (1, -.75)):  # ears
        p, k = ring(e * .092, 1.515, .0, d, gold, .026, .0040, "plain", (e * .85, 0, .52), hang=(), n=28)
        lines(p + UP * .026 * k, UP, 0, (1,))
        for j, h in enumerate((.034, .049, .061)):
            ball(R, (gold, silver, gold)[j], p - UP * h * k, (.0095, .0070, .0045)[j], n=10, m=6)
    # the pin that held the hair
    a, b = B.at(-.105, 1.655, -.06, 1.7)[0], B.at(.105, 1.725, -.06, 1.7)[0]
    q = np.linspace(0, 1, 9)[:, None]
    R.tube(silver, a + (b - a) * q, np.interp(q[:, 0], [0, .5, 1], [.0012, .0036, .0048]), 8, dens=1.0)
    ball(R, gold, b + unit(b - a) * .010, .0145, unit(b - a), 14, 8)
    hoop(R, gold, b - unit(b - a) * .004, b - a, .0075, .0026, "grain", UP, n=16)
    for v in (.16, .84):
        p = a + (b - a) * v
        lines(p, UP, 0, (1,))


HALF = np.array([(0, 1.727), (.030, 1.722), (.060, 1.698), (.077, 1.650), (.077, 1.600), (.062, 1.545), (.050, 1.505), (.052, 1.450), (.080, 1.410), (.135, 1.380), (.183, 1.350), (.212, 1.305), (.224, 1.250), (.234, 1.170), (.243, 1.080), (.259, .980), (.274, .880), (.282, .820),
                 (.295, .760), (.291, .700), (.270, .668), (.250, .700), (.243, .770), (.236, .830), (.214, .950), (.194, 1.070), (.181, 1.160), (.170, 1.235), (.160, 1.200), (.150, 1.120), (.142, 1.050), (.144, .980), (.153, .900), (.156, .820), (.150, .700), (.138, .580), (.126, .470),
                 (.121, .380), (.117, .300), (.104, .200), (.090, .110), (.092, .060), (.110, .026), (.098, .0), (.030, .0), (.020, .050), (.016, .120), (.012, .190), (0, .230)])  # the legs close together, as in any dress


def figure(X, Yy):
    """The outline of a person at rest, in the measures of a person: distance to it, inside negative. Nobody's: no face, no dress."""
    from PIL import Image, ImageDraw
    from scipy.ndimage import distance_transform_edt, map_coordinates
    k = np.arange(len(HALF))
    one = CubicSpline(k, HALF)(np.linspace(0, k[-1], 500))
    o = np.concatenate([one, one[::-1] * [-1, 1]])
    o[:, 0] += .014 * np.sin((o[:, 1] - .05) * 3.7) + .03 * np.clip(o[:, 1] - 1.45, 0, 1)  # the weight on one leg, the head a little to the side
    px, x0, y0 = .002, -.6, -.3
    im = Image.new("L", (600, 1150))
    d = ImageDraw.Draw(im)
    at = lambda q: [((x - x0) / px, (y - y0) / px) for x, y in q]
    d.polygon(at(o), fill=255)
    g = np.linspace(0, TAU, 40)
    top = .014 * math.sin(1.60 * 3.7)
    for x, y, a, b in ((.002, 1.640, .076, .092), (-.016, 1.748, .058, .050)):  # the head, and the hair held by a pin
        d.polygon(at(np.stack([x + top + a * np.cos(g), y + b * np.sin(g)], 1)), fill=255)
    a = np.asarray(im) > 0
    D = (distance_transform_edt(~a) - distance_transform_edt(a)) * px
    return map_coordinates(D, [(np.asarray(Yy) - y0) / px, (np.asarray(X) - x0) / px], order=1, mode="nearest")
