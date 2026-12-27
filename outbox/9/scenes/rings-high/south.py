"""The south of Body: metal that needs no spring, no pin and no catch. West a torc of twisted wire, wide enough to walk through; east a second straight pin, the smaller sister of the first."""
import math

import numpy as np

from clasp import UP, ball, bar
from parts import *
from ring import pt, r3, smooth, unit


class Torc:
    """An open ring that stands upright across the way. x to one side of the way, y up, z along it. Its shape follows the torc of the Hunt Museum: the ring open below, each end turned outward into a flat scroll; only the opening is wider, for people."""
    CLEAR, WIDE, HIGH, ROD = 1.30, 2.62, 4.30, .165  # half the way between the ends, half the whole width, the height, half the thickness of the rope
    SCROLL, DEEP = .37, .185

    def __init__(s, r, az, Y):
        s.o, s.side, s.u = pt(r, az, Y), pt(1, az, 0), unit(pt(1, az + 90, 0))
        s.R = s.WIDE - s.ROD
        s.c = s.HIGH - s.ROD - s.R

    def at(s, x, y, z=0.0):
        x, y, z = np.broadcast_arrays(*(np.asarray(v, float) for v in (x, y, z)))
        return s.o + x[..., None] * s.side + y[..., None] * UP + z[..., None] * s.u

    def way(s, n=400):
        """The middle line of one half, from the top down to where the scroll begins: a circle that draws in below, as the real one does."""
        end = np.array([s.CLEAR + s.SCROLL + .02, 2 * s.SCROLL - .075])
        a = np.linspace(0, math.radians(113), n)
        p = np.stack([s.R * np.sin(a), s.c + s.R * np.cos(a)], 1)
        k = p[-1]
        v = np.linspace(0, 1, 90)[1:, None]
        t0, t1 = unit(p[-1] - p[-2]) * 1.55, np.array([-1.0, .10]) * .95
        q = (2 * v ** 3 - 3 * v ** 2 + 1) * k + (v ** 3 - 2 * v ** 2 + v) * t0 + (3 * v ** 2 - 2 * v ** 3) * end + (v ** 3 - v ** 2) * t1
        p = np.concatenate([p, q])
        g = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
        w = np.linspace(0, g[-1], n)
        return np.stack([np.interp(w, g, p[:, i]) for i in (0, 1)], 1), g[-1]


def strand(R, C, away, r, skins, n=11, cut=112):
    """One wire of the rope. Its back, turned outward, is polished by hands; toward the others it stays dark."""
    t = unit(np.gradient(C, axis=0))
    A = unit(away - t * np.einsum("ij,ij->i", away, t)[:, None])
    B = np.cross(t, A)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    r = np.broadcast_to(np.asarray(r, float), (len(C),))[:, None]
    for skin, a, b, m in ((skins[0], -cut, cut, n), (skins[1], cut, 360 - cut, 3)):
        g = np.radians(np.linspace(a, b, m + 1))
        N = np.cos(g)[None, :, None] * A[:, None] + np.sin(g)[None, :, None] * B[:, None]
        for i in range(0, len(C) - 1, 40):  # in lengths, so that the light keeps its measure
            h = slice(i, min(i + 41, len(C)))
            R.add(skin, C[h, None] + N[h] * r[h, None], N[h], np.stack([np.broadcast_to(g * float(r.mean()), N[h].shape[:2]), np.broadcast_to(L[h, None], N[h].shape[:2])], -1), dens=1.0 if m == n else .5)


def torc(R, T, metal="b-wire", dark="b-cradle", collar="b-gold"):
    line, long_ = T.way()
    rope = 3  # wires
    ring, wire = T.ROD * .50, T.ROD * .50
    for e in (1, -1):
        m = 141
        w = np.linspace(0, 1, m) * (long_ - .52)
        g = np.linspace(0, long_, len(line))
        P = np.stack([np.interp(w, g, line[:, i]) for i in (0, 1)], 1)
        C = T.at(P[:, 0] * e, P[:, 1])
        t = unit(np.gradient(C, axis=0))
        out = np.cross(t, T.u)
        k = 1 - .30 * smooth(.55, 1.0, w / w[-1])  # the rope thins toward its ends
        turn = TAU * w / 1.05 * e
        for j in range(rope):
            a = turn + TAU * j / rope
            d = np.cos(a)[:, None] * out * e + np.sin(a)[:, None] * T.u
            strand(R, C + d * (ring * k)[:, None], d, wire * k * 1.02, (metal, dark))
        # the end: one flat band, beaten out of the rope, wound outward to a scroll; the scroll stands on the floor
        s = np.array([T.CLEAR + T.SCROLL, T.SCROLL])
        v = np.linspace(0, 1, 20)
        w = np.linspace(long_ - .56, long_, 20)
        a = np.stack([np.interp(w, g, line[:, i]) for i in (0, 1)], 1)
        turns = 1.75
        q = np.linspace(0, TAU * turns, 76)
        rad = np.interp(q, [0, TAU * turns], [T.SCROLL - .075, .085])
        b = s + np.stack([-np.sin(q) * rad, np.cos(q) * rad], 1)
        p = np.concatenate([a[:-1], b])
        p[:len(a) - 1] += (b[0] - a[-1]) * smooth(0, 1, v[:-1])[:, None]
        half = np.concatenate([.118 - .050 * smooth(0, 1, v[:-1]), np.interp(q, [0, TAU * turns], [.068, .040])])  # in the plane of the ring
        deep = np.concatenate([.118 + (T.DEEP - .118) * smooth(0, 1, v[:-1]), np.full(len(q), T.DEEP)])
        square = np.concatenate([2 + 4 * smooth(0, .8, v[:-1]), np.full(len(q), 6.0)])
        C = T.at(p[:, 0] * e, p[:, 1])
        bar(R, metal, C, np.cross(unit(np.gradient(C, axis=0)), T.u), half, deep, square, n=20, caps=(True, True))
        # a cord wound round where rope and band meet
        i0 = np.interp(np.linspace(long_ - .66, long_ - .50, 100), g, np.arange(len(g)))
        c = np.stack([np.interp(i0, np.arange(len(g)), line[:, i]) for i in (0, 1)], 1)
        c = T.at(c[:, 0] * e, c[:, 1])
        t = unit(np.gradient(c, axis=0))
        o = np.cross(t, T.u)
        g_ = np.linspace(0, TAU * 6, 100)[:, None]
        R.tube(collar, c + (np.cos(g_) * o + np.sin(g_) * T.u) * .128, .0145, 8, dens=.8)
        # a thin dark shoe keeps the scroll from rolling
        x0, x1 = (T.CLEAR + T.SCROLL - .24) * e, (T.CLEAR + T.SCROLL + .24) * e
        for x, lean in ((x0, -1), (x1, 1)):
            ball(R, dark, T.at(x, .022), .034, T.u, 10, 6, 1.0)


def before(R, T, held_at, stand, work, size):
    """The true torc in the axis of the great one: a thin post comes up behind it and carries its upper bend from inside; both scrolls stay free."""
    p, f = held_at, -T.u
    y = 1.44
    R.turned("b-cradle", [(.20, -.01), (.20, .012), (.185, .020), (.125, .023), (.080, .0255), (.045, .028), (.018, .055), (.012, .30), (.0095, y - .02), (.0095, y + .06), (1e-9, y + .066)], p - f * .055, 28, dens=1.8, cuts=(2, 3, 4, 5))  # a slim post that one walks round: fine light, so that no side shows where its picture begins
    top = p + UP * (y + .1225 - .0055)
    w = np.linspace(0, 1, 12)[:, None]
    for e in (-1, 1):
        a = p - f * .055 + UP * (y + .045)
        b = top + T.side * .014 * e
        R.tube("b-tin", a + (b - a) * w + (f * .010) * np.sin(np.pi * w), .0036, 8, dens=.8)
        ball(R, "b-tin", b + f * .004, .0052, f, 8, 5)
    q = p + UP * y
    R.guests.append(dict(stand=stand, work=work, at=[float(v) for v in q], size=list(size), turn=(math.degrees(math.atan2(f[0], f[2])) + 360) % 360 * R.hand))
    R.stands[stand] = {"top": round(y, 3)}
    m = q + UP * .08
    beam(R, m + f * 1.0 + UP * 1.7 + T.side * .45, m, 1.2, (1, .92, .80), (.06, .06), 24)
    beam(R, m + f * .5 + UP * .8 - T.side * 1.2, m, .7, (1, .80, .60), (.06, .06), 26)
    beam(R, m + f * 1.5 + UP * .95, m, 3.0, (1, .92, .80), (1.0, .8), 66)  # broad: what its dark polish mirrors


def torclight(R, T):
    for e, power, colour in ((1, 46, (1, .90, .74)), (-1, 30, (1, .82, .60))):
        beam(R, T.at(1.5 * e, 4.15, -2.9), T.at(1.5 * e, 2.0, 0), power, colour, (.25, .25), 70)
        beam(R, T.at(2.2 * e, 4.1, 2.3), T.at(1.4 * e, 1.9, 0), power * .55, colour, (.25, .25), 70)
    beam(R, T.at(0, 1.1, -2.6), T.at(0, 4.2, 0), 8, (1, .86, .68), (.5, .2), 90)
