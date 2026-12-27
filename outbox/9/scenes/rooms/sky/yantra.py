"""What we model ourselves for the bench in Sky: the instruments of the Jantar Mantar as small brass models, and the parts of an astrolabe before it is finished.
Right in form, each after the pages named in sources.md; no copy of any one piece, and never labelled as a historic work."""
import json
import math
from pathlib import Path

import numpy as np

import skins
from ring import TAU, smooth, unit

JAIPUR, TILT = 27.0, 23.44                            # latitude; how far the ecliptic leans against the equator
D = np.radians
SCALE = .04                                           # one picture of the divided scale is fifteen degrees
GREAT = .0873                                         # one of the great instrument is five


class Seat:
    """A place on a table: x to the right, y up, z towards the one who looks."""

    def __init__(self, R, at, n, turn=0.0, dens=2.6, lean=0.0, size=1.0):
        c, s = math.cos(D(turn)), math.sin(D(turn))
        n = unit(np.asarray(n, float))
        t = np.cross([0, 1.0, 0], n)
        M = np.stack([t * c - n * s, [0, 1.0, 0], n * c + t * s])
        c, s = math.cos(D(lean)), math.sin(D(lean))      # lean: what lies on it looks up at the visitor
        self.R, self.o, self.M, self.dens, self.k = R, np.asarray(at, float), np.stack([M[0], M[1] * c + M[2] * s, M[2] * c - M[1] * s]), dens, size

    def p(self, q):
        return self.o + self.k * np.asarray(q, float) @ self.M

    def d(self, q):
        return np.asarray(q, float) @ self.M

    def add(self, skin, P, N, T, I=None, L=None):
        self.R.add(skin, self.p(P), self.d(N), T if skin in ("climate", "scale", "great") else np.asarray(T) * self.k, I, dens=self.dens, L=L)

    def turned(self, skin, prof, at=(0, 0, 0), axis=(0, 1, 0), n=32, **k):
        self.R.turned(skin, np.asarray(prof, float) * self.k, self.p(at), n, self.d(axis), dens=self.dens, **k)

    def tube(self, skin, path, r, n=8):
        self.R.tube(skin, self.p(path), r * self.k if np.ndim(r) == 0 else np.asarray(r) * self.k, n, dens=self.dens)

    def box(self, skin, at, size, axes=np.eye(3)):
        """at: the middle; size along the three axes."""
        A, h = np.asarray(axes, float), np.asarray(size, float) / 2
        for i in range(3):
            j, k = (i + 1) % 3, (i + 2) % 3
            for e in (-1, 1):
                P = np.array([[np.asarray(at) + A[i] * e * h[i] + A[j] * a * h[j] + A[k] * b * h[k] for a in (-1, 1)] for b in (-1, 1)])
                T = np.array([[(a * h[j], b * h[k]) for a in (-1, 1)] for b in (-1, 1)])
                self.add(skin, P, np.broadcast_to(A[i] * e, P.shape), T)

    def arc(self, skin, c, u, v, r0, r1, w, a0=0.0, a1=360.0, inner=None, outer=None, face=None, back=None, n=None):
        """A ring, a wall, a disc with a hole, or a part of one: everything between the radii r0 and r1 and as thick as w along u x v, from a0 to a1 degrees. Each face may wear its own skin; "scale" is laid on by the degree."""
        c, u, v = (np.asarray(q, float) for q in (c, u, v))
        ax, whole = np.cross(u, v), a1 - a0 > 359.9
        a = np.linspace(D(a0), D(a1), (n or max(2, int((a1 - a0) / 5))) + 1)
        e = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v
        mid = (r0 + r1) / 2

        def sheet(k, P, N, across, r):
            st = np.r_[0, across]
            size, steps = (GREAT, (5,)) if k == "great" else (SCALE, (5, 10, 15, 30, 45, 90))
            band = .0675 if k == "great" else .034 / max(1, self.k)
            if k in ("scale", "great") and across * self.k > size * 1.25:   # a broad face carries its scale as a band along one edge
                f = 1 - band / across
                M = P[0] + (P[1] - P[0]) * f
                sheet(skin, np.stack([P[0], M]), N, across * f, r)
                sheet(k, np.stack([M, P[1]]), N, band, r)
                return
            L = np.stack(np.broadcast_arrays((a * r)[None], st[:, None]), -1)
            T = L
            if k in ("scale", "great"):                   # one picture holds as many degrees as keep the strokes about their own width apart
                q = P.mean(0) - c
                true = float(np.linalg.norm(q - (q @ ax)[:, None] * ax, axis=1).mean())       # where the band lies, not the middle of the whole face
                step = min(steps, key=lambda d: abs(math.log(D(d) * true * self.k / size)))
                T = np.stack(np.broadcast_arrays((np.degrees(a) / step * size)[None], (size + (st - across) * self.k)[:, None]), -1)
            self.add(k, P, N, T, L=L)
        for r, k, sign in ((r0, inner or skin, -1), (r1, outer or skin, 1)):
            if r > 1e-6:
                sheet(k, np.stack([c + e * r - ax * w / 2, c + e * r + ax * w / 2]), np.broadcast_to(e * sign, (2, *e.shape)), w, r)
        for k, sign in ((face or skin, 1), (back or skin, -1)):
            P = np.stack([c + e * r0 + ax * sign * w / 2, c + e * r1 + ax * sign * w / 2])
            sheet(k, P, np.broadcast_to(ax * sign, P.shape), r1 - r0, mid)
        for i, sign in () if whole else ((0, -1), (-1, 1)):
            m = np.cross(ax, e[i]) * sign
            P = np.array([[c + e[i] * r + ax * z for r in (r0, r1)] for z in (-w / 2, w / 2)])
            self.add(skin, P, np.broadcast_to(m, P.shape), np.array([[(r, z) for r in (r0, r1)] for z in (0, w)]))


X, Y, Z = np.eye(3)


def foot(S, wide, deep, high=.016):
    S.box("cast", (0, high / 2, 0), (wide, high, deep))
    S.box("brass", (0, high + .0015, 0), (wide - .016, .003, deep - .016))
    return high + .003


def samrat(S):
    """The great sundial: a wall whose upper edge points to the pole of the sky, with steps in it, and two quadrants in the plane of the equator."""
    y0, long, w = foot(S, .56, .42), .48, .050
    t = math.tan(D(JAIPUR))
    x0, high = -long / 2, long * t
    pole = np.array([math.cos(D(JAIPUR)), math.sin(D(JAIPUR)), 0])
    up = np.array([-pole[1], pole[0], 0])
    for z in (-1, 1):                                 # the two cheeks, and between them the stairs
        for e in (-1, 1):
            zz = z * (w / 2 - .005) + e * .005
            P = np.array([(x0, y0, zz), (-x0, y0, zz), (-x0, y0 + high, zz)])
            S.add("brass", P, np.broadcast_to(Z * e, P.shape), P[:, :2], np.array([[0, 1, 2]]))
        P = np.array([[(x0, y0, z * (w / 2 - .005) + s * .005) for s in (-1, 1)], [(-x0, y0 + high, z * (w / 2 - .005) + s * .005) for s in (-1, 1)]])
        g = long / math.cos(D(JAIPUR))
        S.add("scale", P, np.broadcast_to(up, P.shape), np.array([[(0, SCALE - .010), (0, SCALE)], [(16 * SCALE, SCALE - .010), (16 * SCALE, SCALE)]]), L=np.array([[(0, 0), (0, .01)], [(g, 0), (g, .01)]]))
    P = np.array([[(-x0, y0 + k, z) for z in (-w / 2, w / 2)] for k in (0, high)])
    S.add("brass", P, np.broadcast_to(X, P.shape), P[..., [2, 1]])
    m = 22
    for i in range(m):
        a, b = x0 + long * i / m, x0 + long * (i + 1) / m
        h = y0 + high * (i + .25) / m
        for Q, N in (([(a, h), (b, h)], Y), ([(a, max(y0, h - high / m)), (a, h)], -X)):
            P = np.array([[(q[0], q[1], z) for z in (-w / 2 + .010, w / 2 - .010)] for q in Q])
            S.add("cast", P, np.broadcast_to(N, P.shape), np.stack([P[..., 0] + P[..., 1], P[..., 2]], -1))
    r = .185
    for z in (-1, 1):
        edge = np.array([0, y0 + high / 2, z * w / 2])     # the edge that throws the shadow is the middle of the quadrant's circle
        lift = r * math.cos(D(JAIPUR)) - high / 2 + .004
        c = edge + pole * lift / math.sin(D(JAIPUR)) * .55
        S.arc("brass", c, -up, Z * z, r, r + .012, .060, 7, 90, inner="scale", n=20)
        for a in (30, 62):                            # what carries it, from below
            q = c + (r + .012) * (math.cos(D(a)) * -up + math.sin(D(a)) * Z * z)
            S.box("brass", (q[0], (y0 + q[1] - .002) / 2, q[2] + .005 * z), (.020, q[1] - .002 - y0, .010))
    k = np.array([-x0 - .022, y0 + high, 0])          # the small roofed seat on the top
    for i in (-1, 1):
        for j in (-1, 1):
            S.tube("brass", [k + [i * .014, -.014, j * .018], k + [i * .014, .040, j * .018]], .0022, 6)
    S.turned("brass", [(.030, 0), (.030, .003), (.024, .006), (.021, .015), (.012, .024), (.003, .029), (.002, .037), (0, .038)], k + [0, .040, 0], n=20)


def jai_prakash(S):
    """The bowl that is a picture of the sky: a half sphere cut into segments, between them the steps for the one who reads; the crossed wires carry a small plate whose shadow is the sun."""
    r, out = .165, .205
    y = r + .012
    S.arc("brass", (0, y / 2, 0), Z, X, out - .003, out, y, outer="brass", n=64)
    S.arc("brass", (0, y - .002, 0), Z, X, r + .008, out, .004, face="scale", n=64)
    a = np.linspace(0, math.pi / 2, 12)
    S.R.turned("cast", np.stack([(r + .008) * np.sin(a), y - (r + .008) * np.cos(a)], 1), S.p((0, 0, 0)), 48, (0, 1, 0), inside=True, dens=S.dens)
    for k in range(6):
        g = np.linspace(D(60 * k + 9), D(60 * k + 51), 9)
        f = np.linspace(D(31), D(90), 13)
        E = np.stack([np.sin(f)[:, None] * np.sin(g), np.broadcast_to(-np.cos(f)[:, None], (13, 9)), np.sin(f)[:, None] * np.cos(g)], -1)
        T = np.stack([np.broadcast_to(np.degrees(g) / 15 * SCALE, (13, 9)), np.broadcast_to((np.degrees(f) / 15 * SCALE)[:, None], (13, 9))], -1)
        S.add("sky", [0, y, 0] + E * r, -E, T, L=np.stack([np.broadcast_to(g * r * .7, (13, 9)), np.broadcast_to((f * r)[:, None], (13, 9))], -1))
        for i, e in ((0, -1), (-1, 1)):
            P = np.stack([[0, y, 0] + E[:, i] * r, [0, y, 0] + E[:, i] * (r + .009)])
            N = np.array([math.cos(g[i]), 0, -math.sin(g[i])]) * e
            S.add("brass", P, np.broadcast_to(N, P.shape), np.stack(np.broadcast_arrays((f * r)[None], np.array([0, .009])[:, None]), -1))
        P = np.stack([[0, y, 0] + E[0] * r, [0, y, 0] + E[0] * (r + .009)])
        S.add("brass", P, np.broadcast_to(-Y, P.shape) * .2 - E[0] * [1, 0, 1], np.stack(np.broadcast_arrays((g * r * .2)[None], np.array([0, .009])[:, None]), -1))
    for q in (X, Z):
        S.tube("steel", [-q * (r + .02) + Y * (y + .003), Y * (y + .0015), q * (r + .02) + Y * (y + .003)], .0008, 5)
    S.turned("brass", [(0, 0), (.011, 0), (.011, .0015), (0, .0015)], (0, y + .001, 0), n=24)


def rama(S):
    """A pair of round open buildings, a post in the middle: wall and post are as high as the building's half width. Twelve sectors, and where one of the pair has a gap, the other has a sector."""
    y0, r = foot(S, .54, .28), .110
    for k, x in enumerate((-.132, .132)):
        c = np.array([x, y0, 0])
        S.turned("brass", [(.0050, 0), (.0050, r - .002), (.0040, r), (0, r)], c, n=14)
        S.arc("brass", c + Y * (r - .003), Z, X, r, r + .009, .006, n=48)
        for i in range(12):
            a = 30 * i + 15 * k
            S.arc("brass", c + Y * .034, Z, X, .016, r - .001, .004, a, a + 15, face="scale", n=3)
            for rr in (.040, .088):
                q = c + rr * (math.cos(D(a + 7.5)) * Z + math.sin(D(a + 7.5)) * X)
                S.box("cast", q + Y * .016, (.005, .032, .005))
            S.arc("brass", c + Y * (r / 2 - .003), Z, X, r, r + .009, r - .006, a, a + 15, inner="scale", n=3)


def nadivalaya(S):
    """A drum whose two faces lie in the plane of the equator, one for the summer half of the year and one for the winter half, a rod to the pole in the middle of each."""
    y0 = foot(S, .30, .22)
    pole = np.array([math.cos(D(JAIPUR)), math.sin(D(JAIPUR)), 0])
    up = np.array([-pole[1], pole[0], 0])
    c, r, w = np.array([0, y0 + .150, 0]), .115, .052
    S.arc("cast", c, up, Z, .004, r, w, face="scale", back="scale", n=72)
    for e in (-1, 1):
        S.arc("brass", c + pole * e * (w / 2 + .001), up, Z, r - .020, r + .003, .004, n=72)
        S.tube("steel", [c + pole * e * w / 2, c + pole * e * (w / 2 + .055)], [.0022, .0010], 8)
    for z in (-1, 1):
        S.box("brass", (0, y0 + .062, z * .055), (.050, .124, .016))


def bhitti(S):
    """A wall that stands north and south, with a divided half circle on each face and a rod in its middle: at noon the rod's shadow shows how high the sun stands."""
    y0, w, r = foot(S, .62, .20), .030, .250
    top = y0 + .335
    S.box("brass", (0, (y0 + top) / 2, 0), (.56, top - y0, w))
    S.box("cast", (0, top + .004, 0), (.58, .008, w + .014))
    for e in (-1, 1):
        c = np.array([0, top - .040, e * (w / 2 + .0015)])
        S.arc("brass", c, X, Y * -1, r - .036, r, .003, 0, 180, face="scale", back="scale", n=60)
        S.arc("brass", c, X, Y * -1, r - .120, r - .100, .003, 0, 180, face="scale", back="scale", n=48)
        S.tube("steel", [c, c + Z * e * .050], .0024, 8)
        S.arc("brass", c, X, Y, .0030, .011, .004, n=20)


def digamsa(S):
    """Circles within circles: a post, a wall as high as the post, and an outer wall twice as high."""
    S.turned("cast", [(.158, 0), (.158, .010), (.154, .013), (0, .013)], (0, 0, 0), n=64)
    h = .048
    S.turned("brass", [(.009, 0), (.009, h - .002), (.007, h), (0, h)], (0, .013, 0), n=16)
    for r, k in ((.074, 1), (.140, 2)):
        for a in (0, 180):                            # a way in on two sides
            S.arc("brass", (0, .013 + h * k / 2, 0), Z, X, r, r + .008, h * k, a + 8, a + 172, face="scale", n=32)
    for q in (X, Z):
        S.tube("steel", [-q * .144 + Y * (.0135 + 2 * h), q * .144 + Y * (.0135 + 2 * h)], .0007, 5)


def altitude_ring(S):
    """Hung from a beam so that it turns: a divided ring with a cross in it and a hole in the middle."""
    r, y = .235, .305
    S.box("cast", (0, .012, 0), (.62, .024, .16))
    for x in (-.285, .285):
        S.box("cast", (x, .322, 0), (.026, .596, .034))
    S.box("cast", (0, .634, 0), (.66, .030, .044))
    S.arc("brass", (0, y, 0), Y, X, r - .030, r, .008, face="scale", back="scale", n=96)
    for u in (X, Y):
        v = np.cross(Z, u)
        for e in (-1, 1):
            S.box("brass", np.array([0, y, 0]) + u * e * (r - .028 + .018) / 2, (r - .028 - .018, .016, .006), (u, v, Z))
    S.arc("brass", (0, y, 0), Y, X, .010, .022, .008, n=32)
    S.arc("brass", (0, y + r + .010, 0), Y, X, .007, .012, .005, n=20)
    S.tube("steel", [(0, y + r + .018, 0), (0, .620, 0)], .0022, 8)


# the net of an astrolabe, thrown from the pole onto the equator; 1 is the tropic of Capricorn, the edge of the plate
EQ = math.tan(D((90 - TILT) / 2))
CANCER = EQ * EQ
throw = lambda dec: EQ * np.tan(D((90 - np.asarray(dec, float)) / 2))


def disc(S, skin, r, thick, at=(0, 0, 0), rim="brass"):
    """A flat plate with its picture laid on once."""
    a = np.linspace(0, TAU, 73)
    e = np.stack([np.sin(a), 0 * a, np.cos(a)], -1)
    P = np.asarray(at) + Y * thick + np.stack([e * .0, e * r * .5, e * (r - .0006)])
    q = np.stack([P[..., 0] - at[0], -(P[..., 2] - at[2])], -1)
    S.add(skin, P, np.broadcast_to(Y, P.shape), (q / (2 * r) + .5) * .2, L=q)
    P = np.asarray(at) + np.stack([e * (r - .0006) + Y * thick, e * r + Y * (thick - .0006), e * r])
    S.add(rim, P, np.stack([e + Y, e, e]), np.stack(np.broadcast_arrays((a * r)[None], np.array([0, .001, thick])[:, None]), -1))


def blank(S):
    disc(S, "sheet", .090, .0024, rim="sheet")


def climate(S):
    """A plate for the latitude of Jaipur: the circles of height are cut, those of direction only on one side."""
    disc(S, "climate", .090, .0024)


def mater(S):
    """The body that holds the plates: a disc with a raised rim, its throne pierced, shackle and ring."""
    disc(S, "sheet", .092, .0030)
    S.arc("brass", (0, .0055, 0), -Z, X, .0905, .110, .0110, face="scale", n=96)
    for x, z, r in ((0, -.129, .017), (-.025, -.119, .013), (.025, -.119, .013), (0, -.153, .010)):
        S.arc("brass", (x, .0050, z), -Z, X, r - .006, r, .0060, n=28)
    S.arc("brass", (0, .0085, -.172), -Z, X, .009, .0125, .0040, n=28)
    S.arc("brass", (.004, .0050, -.205), -Z, X, .020, .0245, .0045, n=36)


def star_net(S):
    """The rete while it is being cut out: the tips of its pointers stand at the true places of bright stars; the lower part is still whole sheet with the lines scribed on it."""
    r, h, y = .090, .0022, .0011
    S.arc("brass", (0, y, 0), -Z, X, r * .955, r, h, n=96)
    o = (1 - CANCER) / 2 * r
    c, q = np.array([0, y, -o]), (1 + CANCER) / 2 * r - .0010
    S.arc("brass", c, -Z, X, q - .0075, q, h, face="scale", n=72)
    S.arc("brass", (0, y, 0), -Z, X, .0035, .0105, h, n=24)
    for e in (-1, 1):
        S.box("brass", (e * (r * .955 + .0095) / 2, y, 0), (r * .955 - .0095, h, .0045))
    S.box("brass", (0, y, -(o + q - .0075 + .0095) / 2), (.0045, h, o + q - .0075 - .0095))
    S.arc("scribed", (0, y - .0002, 0), Z, X, r * .60, r * .957, h * .8, -62, 62, face="scribed", n=30)      # not cut out yet
    few, tips = 0, []
    for s in STARS:
        ra, dec = s
        k = float(throw(dec)) * r
        a = D(ra)                                     # the net shows the sky from outside: right ascension runs with the clock's hand seen from above
        p = np.array([k * math.sin(a), y, -k * math.cos(a)])
        if not r * .22 < k < r * .90 or p[2] > .012 or few >= 14:
            continue
        ring = float(np.hypot(p[0] - c[0], p[2] - c[2]))
        way = unit(p - c)
        base = c + way * (q - .004 if ring > q else q - .0072) if ring > 1e-3 else c
        if not .006 < np.linalg.norm(base - p) < .045:
            continue
        if any(np.linalg.norm(p - q0) < .013 or np.linalg.norm(base - b0) < .008 for q0, b0 in tips):
            continue
        tips.append((p, base))
        side = np.cross(Y, way)
        g = np.linspace(0, 1, 9)
        bend = side * (.18 * np.linalg.norm(p - base)) * np.sin(math.pi * g)[:, None]
        M = base + (p - base) * g[:, None] + bend
        w = .0034 * (1 - g ** 1.5) * (1 + .6 * np.sin(math.pi * g)) + .0002
        for e, k2 in ((1, h / 2), (-1, -h / 2)):
            P = np.stack([M - side * w[:, None], M + side * w[:, None]]) + Y * k2
            S.add("brass", P, np.broadcast_to(Y * e, P.shape), P[..., [0, 2]])
        for e in (-1, 1):
            P = np.stack([M + side * w[:, None] * e - Y * h / 2, M + side * w[:, None] * e + Y * h / 2])
            S.add("brass", P, np.broadcast_to(side * e, P.shape), np.stack(np.broadcast_arrays((g * .03)[None], np.array([0, h])[:, None]), -1))
        few += 1
    return few


def alidade(S):
    """The rule with two sights that turns on the back."""
    S.box("brass", (0, .0014, 0), (.196, .0028, .0125))
    S.turned("brass", [(.0125, 0), (.0125, .0030), (.0110, .0036), (0, .0036)], (0, 0, 0), n=28)
    for x in (-.074, .074):
        for z in (-.0052, .0052):
            S.box("brass", (x, .0128, z), (.0022, .020, .0036))
        S.box("brass", (x, .0238, 0), (.0022, .0036, .0140))


STARS = [(s[1], s[2]) for s in json.loads((Path(__file__).resolve().parent / "stars.json").read_text(encoding="utf-8"))["stars"]]


def reading_board(S):
    """A plate of dark iron that leans towards the visitor on two feet. The parts of the astrolabe lie on it, each held by two pins. Returns the seat for what lies on it."""
    lean, deep, wide = 26, .60, .84
    c, s = math.cos(D(lean)), math.sin(D(lean))
    mid = np.array([0, .016 + deep / 2 * s, .02])
    up, down = np.array([0, c, s]), np.array([0, -s, c])
    S.box("steel", mid - up * .006, (wide, .012, deep), (X, up, down))
    for x in (-.30, .30):
        for z, h in ((-.20, .20), (.20, -.20)):
            p = mid + down * z - up * .022
            S.box("steel", (x, p[1] / 2, p[2]), (.030, p[1] + .004, .018))
    B = Seat(S.R, S.p(mid), S.M[2], 0, S.dens, lean)
    return B


ON_BOARD = [("mater", -.23, .075, .110), ("star_net", .06, -.165, .090), ("blank", .29, -.135, .090), ("climate", .09, .065, .090), ("alidade", .27, .215, 0)]


def astrolabe(S):
    B = reading_board(S)
    for name, x, z, r in ON_BOARD:
        P = Seat(S.R, B.p((x, .0003, z)), (0, 0, 1), 0, S.dens)
        P.M = B.M
        globals()[name](P)
        for e in (-1, 1) if r else ():
            q = np.array([x + e * r * .5, 0, z + r * .866 + .0016])
            B.tube("brass", [q, q + Y * .012], .0014, 6)


def table(me, t):
    def spun(name, colour, rough, seed, cloud=.05, line=.000005, wide=.5):
        """Brass from the lathe: fine even lines, and between them nothing but a slow change of tone."""
        s = skins.Tile(wide, wide, 512, seed)
        a, b = s.noise(.30, 1, 2), s.noise(.12, 2, 2)
        c = skins.V(*colour) * (1 + cloud * (a - .5) * 2)[..., None]
        skins.save(me, name, s, c, np.clip(rough + .10 * (b - .5), .1, .8), np.ones_like(a), line * np.sin(TAU * s.y / .005), t)
    spun("brass", (.84, .62, .315), .24, 41)
    spun("cast", (.40, .285, .130), .38, 42, .10, .000002)
    spun("sheet", (.72, .54, .28), .36, 43, .06, .000003)
    spun("star", (.92, .70, .37), .40, 49, .04, 0)
    dark, bright = skins.V(.060, .040, .020), skins.V(.84, .62, .315)

    def cut(name, tile, line, base=bright, rough=.25):
        """Lines cut into brass and rubbed with black."""
        a = tile.noise(tile.w * .5, 1, 2)
        c = base * (.96 + .08 * a)[..., None]
        skins.save(me, name, tile, skins.mix(c, np.broadcast_to(dark, c.shape), .92 * line), np.clip(rough + .06 * (a - .5) + .30 * line, .1, .8), 1 - .55 * line, -.00012 * line, t)
    s = skins.Tile(SCALE, SCALE, 512, 44)             # fifteen degrees: each has its stroke, the fifth and the last a longer one
    x, y = s.x / SCALE * 15, s.y / SCALE
    line = np.zeros_like(x)
    for every, low in ((1, .70), (5, .46), (15, .10)):
        d = np.abs((x / every + .5) % 1 - .5) * every
        line = np.maximum(line, smooth(.17, .09, d) * (y > low))
    line = np.maximum(line, smooth(.016, .007, np.abs(y - .97)))
    cut("scale", s, line)
    s = skins.Tile(SCALE, SCALE, 512, 45)             # the net in the bowl: a line for every fifteen degrees both ways, a fine one for every fifth
    x, y = s.x / SCALE, s.y / SCALE
    line = np.zeros_like(x)
    for q in (x, y):
        for m, w, k in ((1, .016, 1), (3, .008, .7)):
            line = np.maximum(line, k * smooth(w, w * .5, np.abs((q * m + .5) % 1 - .5) / m))
    cut("sky", s, line)
    s = skins.Tile(SCALE, SCALE, 512, 46)
    x, y = s.x / SCALE, s.y / SCALE
    w = np.abs((y * 2 - .5 - .30 * np.sin(x * TAU * 2)) % 1 - .5) / 2
    cut("scribed", s, .75 * smooth(.018, .008, np.minimum(w, np.abs(y - .5))), skins.V(.76, .58, .30), .40)
    s = skins.Tile(.2, .2, 2048, 47)                  # the plate, .18 m across, laid on once
    x, y = (s.x / .2 - .5) * 2, (s.y / .2 - .5) * 2
    rr, fi = np.hypot(x, y), D(JAIPUR)
    line = np.zeros_like(x)
    mark = lambda c0, c1, r, w, on=True: smooth(w, w * .45, np.abs(np.hypot(x - c0, y - c1) - r)) * on
    inside = rr < .985
    horizon = np.hypot(x, y - EQ * math.cos(fi) / math.sin(fi)) < EQ / math.sin(fi)
    for h in range(0, 90, 6):
        k = math.sin(fi) + math.sin(D(h))
        line = np.maximum(line, mark(0, EQ * math.cos(fi) / k, EQ * math.cos(D(h)) / k, .0058 if h % 30 == 0 else .0036, inside))
    zenith, nadir = EQ * math.tan((math.pi / 2 - fi) / 2), -EQ * math.tan((math.pi / 2 + fi) / 2)
    m, half = (zenith + nadir) / 2, (zenith - nadir) / 2
    for a in range(0, 90, 10):                        # direction: cut on the left only
        line = np.maximum(line, mark(half * math.tan(D(a)), m, half / math.cos(D(a)), .0036, inside & horizon & (x < 0)))
    for r in (EQ, CANCER, .985):
        line = np.maximum(line, mark(0, 0, r, .0052))
    for q, on in ((x, True), (y, ~horizon | True)):
        line = np.maximum(line, smooth(.0050, .0022, np.abs(q)) * inside * on)
    line = np.maximum(line, smooth(.030, .024, rr))
    cut("climate", s, line)
    import gola
    cut("great", *gola.table(me, t))
