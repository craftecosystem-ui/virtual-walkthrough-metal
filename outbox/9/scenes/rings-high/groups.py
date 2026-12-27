"""One group more for each of Voice and Body: everyday Indian forms modelled for this museum (forms.py, forms.md), with places kept for real works.
Voice: two horns wound along the outer wall by the door; bells, cymbals and dancers' bells hang from them, gongs and two horns stand below, and one large bell stands on the open floor.
Body: the bench of a jeweller on the open floor to the right of the old pin, bent out of one great wire: dies, punches, anvil, and what comes from them.
KEPT names the places where a real work comes; until its file is there, the modelled piece named with it stands in its place."""
import math

import numpy as np

import forms as F
from parts import *
from ring import TAU, pt, soften, unit

UP = np.array([0, 1.0, 0])
FINE = {k for k, v in vars(F).items() if getattr(v, "__module__", "") == "forms"} | {"voice", "body", "standing", "wire"}  # who draws them; from a few metres they are shown finer than the rest of the room
KEPT = {"voice": {"hand bell": "0e38f4e9", "dancers' bells": "47ce3844", "cattle bells": "ia4060290", "belt": "1cbc8f99", "bowl": "80f09dd8"}, "body": {"first leaf": "c14ac110", "last leaf": "3c3fe3bc", "torque": "cba35793", "bazuband": None}}
TRUE = {"voice": set(), "body": set()}  # what has its file already: its modelled piece goes


def real(R, stand, work, at, f, pose=None):
    """The place of a real work: the point of its foot, the way its front looks. rooms/add takes them from here."""
    R.real = getattr(R, "real", []) + [dict(stand=stand, id=work, at=[float(v) for v in at], turn=math.degrees(math.atan2(f[0], f[2])), **({"pose": pose} if pose else {}))]


def helix(o, r, turns, y0, y1, n=12):
    g = np.linspace(0, TAU * turns, int(n * turns) + 1)
    return o + np.stack([r * np.cos(g), y0 + (y1 - y0) * g / g[-1], r * np.sin(g)], 1)


# ---- Voice
BY_DOOR = 27.0  # bearing of the middle of the row
LOWER = [(3.0, .2, .52), (3.0, 1.1, .50), (2.80, 1.92, .50), (2.2, 2.30, .50), (1.35, 2.24, .50), (.55, 2.12, .50), (-.25, 2.22, .50), (-1.05, 2.34, .50), (-1.85, 2.22, .54), (-2.45, 2.18, .64), (-2.85, 2.24, .82), (-3.05, 2.28, 1.04)]  # it swings as the wall does
UPPER = [(-1.75, .2, .50), (-1.75, 1.1, .46), (-1.62, 1.95, .42), (-1.1, 2.56, .42), (-.3, 2.72, .42), (.6, 2.62, .42), (1.4, 2.74, .42), (2.2, 2.92, .50), (2.75, 3.07, .64), (3.0, 3.18, .84)]
HUNG = [("cattle bells", -1.52, 1.72, .30), ("cymbals", -.98, 1.66, .32), ("temple bell", -.40, 1.88, .30), ("dancers' bells", .08, 1.66, .34), ("temple bell", .54, 1.84, .21), ("small cymbals", .94, 1.64, .15), ("temple bell", 1.36, 1.92, .25), ("cattle bell", 1.80, 1.74, .24)]
METAL = {-.40: ("v-brass", "v-bronze"), .54: ("v-bronze", "v-brass"), 1.36: ("v-bell", "v-brass")}  # brass, old bronze, copper  # way along the wall, height of its middle, how large
GONGS = [(-.66, .40), (-.16, .34), (.27, .29), (.63, .25)]  # a row that climbs: way along the wall, how wide
RACK = (-1.02, .98, 1.33)  # its two feet and its height
HORNS = [(1.52, .34, "crescent"), (2.28, .34, "double bend")]
BELL_AT = (-2.42, 1.16, .155)
BELT, BOWL = (38.4, .62, .66, .165), (43.6, 1.35, .90, .150)  # bearing, metres before the wall, height, half the width of their drums
FREE = (18.25, 40.0)  # the large bell on the open floor, from the door in the gap between the great gong and the first horns: metres from the axis, bearing


def voice(R, V):
    """V: the room itself, for its wall, its drums and its lamps."""
    import horns as H
    was, first = R.part, len(R.lamps)
    R.part = "east-30"  # a part of its own among those that change with distance
    G = H.Wall(R, BY_DOOR, V.Y, V.outer, V.s_of, V.a_of, V.OUT_N, tube="v-bell")
    H.horn(G, LOWER, .30, .52, r0=.030, r1=.058, joints=(.12, .30, .52, .74), shape=.95, garland=.06, sing=True, bend=.14, sides=14)
    H.horn(G, UPPER, .22, .44, r0=.024, r1=.046, joints=(.14, .34, .56, .78), shape=.95, garland=.05, sing=True, bend=.14, sides=12)
    low, high = (H.path(L, .04)[0] for L in (LOWER, UPPER))
    on = lambda L, u: L[np.argmin(np.abs(L[:, 0] - u) + 9 * (L[:, 1] < 2.0))]
    for u, _, n in (LOWER[0], UPPER[0]):
        R.turned("v-bell", soften([(.24, -.01), (.24, .035, .015), (.20, .055, .01), (.13, .12, .05), (.07, .22, .02)], .02, 2), G.at([u, 0, n]), 30, dens=.9)
    for u in (1.9, .3, -1.5):  # tied together where they run one above the other
        H.stay(G, G.at(on(low, u)), G.at(on(high, u)))
    front = lambda u: G.f[3](G.f[2](G.f[1] + u))
    for what, u, y, size in HUNG:
        q = on(low, u)
        top, at, f = G.at(q), G.at([u, y, q[2]]), front(u)
        g = np.linspace(0, TAU, 15)
        F.tube(R, "v-brass", top + .064 * (np.cos(g)[:, None] * UP + np.sin(g)[:, None] * f), .006, 5, dens=.3)
        hook = top - UP * .068
        if what == "temple bell":
            F.temple_bell(R, at - UP * size * .42, f, size, *METAL[u], hung=hook)
        elif what == "cattle bell":
            F.cattle_bell(R, at - UP * size * .5, f, size)
            F.rope(R, "v-felt", [hook, (hook + at) / 2 + UP * .1, at + UP * size * .47], .0055, 60, 3)
        elif what == "cattle bells":
            if what not in TRUE["voice"]:
                F.bells_on_rope(R, hook, f, (.155, .135, .115))
            else:  # an old bell with a ring on top; it is closed below, so it hangs with its foot at the height of the eyes
                foot = np.array([hook[0], V.Y + 1.53, hook[2]])
                F.rope(R, "v-felt", [hook, foot + UP * .28, foot + UP * .174], .0040, 80, 3)
                real(R, "voice-east-24", KEPT["voice"][what], foot, f)
        elif what == "dancers' bells":
            peg = at + UP * size * .72
            if what not in TRUE["voice"]:
                F.rope(R, "v-felt", [hook, (hook + peg) / 2, peg], .0040, 80, 3)
                F.dancers_bells(R, peg, f)
            else:  # the string with bells from the leg of a camel or a horse, 26 cm high
                foot = np.array([hook[0], V.Y + 1.52, hook[2]])
                F.rope(R, "v-felt", [hook, foot + UP * .33, foot + UP * .260], .0032, 80, 3)
                real(R, "voice-east-26", KEPT["voice"][what], foot, f)
        else:
            peg = at + UP * (size * .5 + (.16 if size > .2 else .09))
            F.rope(R, "v-felt", [hook, (hook + peg) / 2, peg], .0040, 80, 3)
            F.cymbals(R, peg, f, size, drop=.16 if size > .2 else .09, apart=.10 * size + .004, n=28 if size > .2 else 20, skin="v-pale" if size > .2 else "v-brass")
        lamps(R, V, at, f, max(size, .24))
    a, b, y = RACK
    n = .84
    for u in (a, b):
        R.turned("v-bell", soften([(.17, -.01), (.17, .025, .01), (.12, .05, .02), (.040, .11, .03), (.024, .18, .01)], .015, 2), G.at([u, 0, n]), 26, dens=.9)
    rail = np.array([(a, .1, n), (a, y * .6, n), (a + .03, y - .06, n), (a + .14, y, n), ((a + b) / 2, y - .02, n), (b - .14, y, n), (b - .03, y - .06, n), (b, y * .6, n), (b, .1, n)])
    F.tube(R, "v-tube", G.at(H.path(rail, .08, .14)[0]), .020, 10, dens=.8)
    for i, (u, d) in enumerate(GONGS):
        F.gong(R, G.at([u, y - .10 - d * .5, n]), front(u), d, G.at([u, y - .028, n]), ("v-bell", "v-brass", "v-bell", "v-pale")[i])
        lamps(R, V, G.at([u, y - .10 - d * .5, n]), front(u), d, .34, True)
    F.mallet(R, G.at([b - .115, y - .018, n + .03]), front(b))
    for u, high_, kind in HORNS:
        p, f = G.at([u, 0, .60]), front(u)
        V.drum(R, p, .19, high_)
        s = np.cross(UP, f)
        o = p + UP * (high_ + .03)
        if kind == "crescent":
            C = [o + s * x + UP * h for x, h in ((-.10, .045), (.14, .06), (.33, .22), (.40, .48), (.32, .76), (.12, .95), (-.10, 1.00))]
            F.horn_(R, C, .0115, .028, .080, .085, (.16, .40, .62, .84))
        else:
            C = [o + s * x + UP * h for x, h in ((.05, .045), (-.16, .10), (-.30, .28), (-.24, .50), (-.02, .62), (.18, .74), (.24, .94), (.12, 1.10), (-.06, 1.13))]
            F.horn_(R, C, .0115, .030, .086, .090, (.14, .34, .50, .68, .86), "v-draw")
        c = np.array(C)
        for k, bent in ((1, .0), (len(C) - 4, .06)):  # a brass rod with two forks holds it from behind
            q = c[k] - f * .030
            F.tube(R, "v-brass", np.stack([q - s * .024 + f * .03, q - s * .012, q, q + s * .012, q + s * .024 + f * .03]), .0035, 6, dens=.3)
        q = np.stack([p + UP * high_ - f * .05 + s * .03, c[1] - f * .034, (c[1] + c[-4]) / 2 - f * .07, c[-4] - f * .034])
        F.tube(R, "v-brass", H.path(q, .10, .3)[0], .0045, 7, dens=.3)
        lamps(R, V, o + UP * .55, f, .8)
    u, y, h = BELL_AT
    p, f = G.at([u, 0, .60]), front(u)
    V.drum(R, p, .16, y)
    if "hand bell" not in TRUE["voice"]:
        F.hand_bell(R, p + UP * (y + .002), f, h)
    else:
        real(R, "voice-east-23", KEPT["voice"]["hand bell"], p + UP * (y + .001), f)
    lamps(R, V, p + UP * (y + .08), f, .2)
    for what, stand, (a, back, high_, wide) in (("belt", "voice-east-25", BELT), ("bowl", "voice-east-27", BOWL)):
        if what in TRUE["voice"]:  # two drums on the bare floor before the great gong, for works one looks down into
            p = pt(float(V.outer(a)) - back, a, V.Y)
            f = unit((pt(18.6, a - 6, V.Y) - p) * [1, 0, 1])
            V.drum(R, p, wide, high_)
            real(R, stand, KEPT["voice"][what], p + UP * (high_ + .001), f)
            beam(R, p + UP * (high_ + 2.1) + f * .75 - np.cross(UP, f) * .45, p + UP * (high_ + .03), 2.4, (1, .92, .80), (.12, .12), 26)
    standing(R, V)
    R.late = getattr(R, "late", []) + R.lamps[first:]  # new lamps stand after all others: the maps of the shadows name a lamp by its number
    del R.lamps[first:]
    R.part = was


def voice_outline(V):
    g = np.linspace(0, TAU, 13)[:-1]
    G = pt(*FREE, V.Y)
    return [G + .44 * np.array([math.cos(v), 0, math.sin(v)]) for v in g]


def lamps(R, V, at, f, size, value=.20, low=False):
    class one:
        n = f
    V.spots(R, one, at, max(size, .2), value, low=low)


def standing(R, V):
    """The large bell on the open floor. One horn carries it: it rises from its foot, bends over, dips where the bell hangs and sings upwards at the end. A cord hangs from the clapper to the hand."""
    import horns as H
    r, a = FREE
    p = pt(r, a, V.Y)
    f = unit(pt(18.6, 15.5, V.Y) - p)  # it looks to whoever comes from the door
    R.part = "east-31"
    G = H.Group(R, p, f, V.Y, tube="v-bell")
    H.foot(G, .34)
    way = [(0, .22, 0), (.05, .42, 0), (.22, .78, 0), (.35, 1.20, 0), (.32, 1.66, 0), (.14, 1.95, 0), (-.10, 1.99, 0), (-.30, 2.03, 0), (-.42, 2.20, .02), (-.47, 2.36, .05)]
    H.horn(G, way, .17, .32, r0=.034, r1=.050, joints=(.10, .30, .50, .74), shape=.95, garland=.06, sing=True, bend=.14, sides=14, dark=.09)
    top = H.path(way, .02)[0]
    q = top[np.argmin(np.abs(top[:, 0] + .06) + 9 * (top[:, 1] < 1.9))]
    c = G.at(q)
    F.ring_(R, "v-horn", c - UP * .012, UP, f, .062, .0075, 24, 8, .6)
    d = .50
    o = np.array([c[0], V.Y + 1.02, c[2]])
    F.temple_bell(R, o, f, d, "v-brass", "v-bronze", hung=c - UP * .076, pull=.14)
    lamps(R, V, o + UP * d * .4, f, .7, .26)
    b = o + UP * .3
    beam(R, b - f * 1.5 + UP * 2.2, b, 4.0, (1, .84, .62), (.12, .12), 34)  # a faint light on its back


# ---- Body
C0 = np.array([12.2, 0, -7.9])  # the middle of the bow of the bench: on the bare floor inside the walk, seen from the door to the right of the old pin
OUT0 = unit(np.array([-.14, 0, -.99]))  # where its bow, its loops and its volute look: to the door and to the walk that comes round the pin
MID, DEEP, HIGH = 1.45, .235, .80  # radius of its middle line, half its width, its height
ENDS = (-66.0, 66.0)
SHARE = ENDS[1] / 92  # the places on the board are told as on a half ring
LOOPS = [(.92, "kara"), (.49, "torque"), (.06, "bazuband"), (-.37, "neck ring")]  # where the wire winds round an ornament, at the height of the eyes: metres to the side of the middle
EYES, BIG, FORE = 1.54, .150, 1.02  # middle and radius of these loops, and how far before the middle of the bow they stand
LEAVES = [(42, "first leaf"), (-3, "last leaf")]
VOLUTE = (-1.22, .60, .36)  # its middle to the side, its radius, how far before the middle of the bow it stands


def at_(phi, r, y, B):
    """A place in the measure of the bench: degrees from the middle of its bow, metres from its centre, metres over the floor."""
    a = np.radians(np.asarray(phi, float))
    s = np.cross(UP, OUT0)
    phi, r, y = np.broadcast_arrays(np.asarray(phi, float), np.asarray(r, float), np.asarray(y, float))
    return C0 + (r * np.cos(a))[..., None] * OUT0 + (r * np.sin(a))[..., None] * s + (y + B.Y)[..., None] * UP


def by(x, fore, y, B):
    """A place in the plane of the loops: metres to the side, metres before the middle of the bow, metres over the floor."""
    x, fore, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(fore, float), np.asarray(y, float))
    return C0 + x[..., None] * np.cross(UP, OUT0) + fore[..., None] * OUT0 + (y + B.Y)[..., None] * UP


def wire(B):
    """One wire makes the bench: it winds up to a great volute at the near end, runs on as the edge of the board, rises at the other end, comes back at the height of the eyes in four loops, all turned to the visitor, and closes in a small spiral. Points and thickness."""
    import horns as H
    edge, low = MID + DEEP + .016, HIGH - .012
    side, big, fore = VOLUTE
    turns = 4.0
    g = [0.0]  # from the middle outwards, in shorter pieces the wider it grows; the last turn ends below, on its way to the board
    while g[-1] < TAU * turns:
        g.append(g[-1] + min(.36, .150 * math.sqrt(big / (.055 + (big - .055) * g[-1] / (TAU * turns)))))
    g = np.array(g) * TAU * turns / g[-1]
    q = .055 + (big - .055) * g / g[-1]
    e = -math.pi / 2 - (g[-1] - g)
    volute = by(side - q * np.cos(e), fore + .030 * (1 - g / g[-1]), low + big + q * np.sin(e), B)
    along = at_(np.linspace(ENDS[0] + 2, ENDS[1] - 1, 30), edge, low, B)
    x1, f1 = edge * math.sin(math.radians(ENDS[1])), edge * math.cos(math.radians(ENDS[1]))
    rise = by([x1 + .05, x1 + .02, x1 - .10, x1 - .30], [f1 - .12, f1 - .10, (f1 + FORE) / 2, FORE - .02], [low + .06, low + .28, EYES - .36, EYES - .21], B)
    way = [rise]
    for k, (x, _) in enumerate(LOOPS):
        g2 = np.linspace(0, TAU, 25)
        way.append(by(x - BIG * np.sin(g2), FORE - .022 + .044 * g2 / TAU, EYES - BIG * np.cos(g2), B))
        if k < len(LOOPS) - 1:
            way.append(by([(x + LOOPS[k + 1][0]) / 2], [FORE], [EYES - BIG - .022], B))
    x0 = LOOPS[-1][0]
    g3 = np.linspace(0, TAU * 2.1, 30)  # the end closes in a small spiral
    r3 = .078 - .062 * g3 / g3[-1]
    curl = by(x0 - .30 - r3 * np.sin(g3), FORE + .02, EYES - BIG + .075 - r3 * np.cos(g3), B)
    C = np.concatenate([along[-1:], *way, curl])
    upper = H.path(C[:-28], .12, .16)[0]
    upper = np.concatenate([upper, C[-28:]])  # the spiral keeps its own points: 26 degrees apart, on a hand's breadth
    start = H.path(np.concatenate([volute[-3:], by([side - .22, side - .385, side - .43], [fore + .010, fore + .085, fore + .225], [low, low, low], B), along[:3]]), .12, .20)[0]
    n = len(volute) - 3
    C = np.concatenate([volute[:n], start[:-1], along[2:], upper[1:]])
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    m = n + len(start) - 1 + len(along) - 2
    thick = np.interp(d, [0, d[n // 3], d[n], d[m - 1], d[m] + .9, d[-1]], [.012, .028, .036, .030, .0145, .0070])
    return C, thick


def body(R, B):
    was, first, begin = R.part, len(R.lamps), len(R.rows)
    R.part = "east-30"  # a part of its own among those that change with distance
    C, thick = wire(B)
    F.tube(R, "b-tin", C, thick, 12, dens=1.0)
    R.rows[begin:] = [(*q[:8], "wire") for q in R.rows[begin:]]  # by this name it is kept rounder than the rest
    F.ball(R, "b-tin", C[0], .013, 10, 6)
    F.ball(R, "b-tin", C[-1], .0115, 12, 8)
    # the board: a thick plank of dark wood, cut to the bow; its grain runs along it
    phi = np.linspace(*ENDS, 41)
    P0 = at_(phi, MID, 0, B)
    S = P0 - (C0 + UP * B.Y)
    prof = soften([(DEEP - .012, HIGH - .048), (DEEP, HIGH - .036, .010), (DEEP, HIGH - .012, .010), (DEEP - .012, HIGH, .006), (-DEEP + .010, HIGH, .006), (-DEEP, HIGH - .010, .008), (-DEEP, HIGH - .040, .008), (-DEEP + .012, HIGH - .048), (DEEP - .012, HIGH - .048)], .01, 2)
    i = len(R.rows)
    R.swept("b-wood", P0, S, prof, dens=2.2)
    R.rows[i:] = [(*q[:4], q[4][:, ::-1], *q[5:]) for q in R.rows[i:]]
    for k, s in ((0, -1), (-1, 1)):
        t = unit(P0[1] - P0[0]) if k == 0 else unit(P0[-1] - P0[-2])
        q = prof[:-1]
        P = np.concatenate([P0[k] + q[:, :1] * unit(S[k]) + q[:, 1:] * UP, [P0[k] + UP * (HIGH - .024)]])
        R.add("b-wood", P, np.broadcast_to(t * s, P.shape), np.r_[q, [[0, HIGH - .024]]], np.array([(len(q), j, (j + 1) % len(q)) for j in range(len(q))]), look=t * s)
    # it rests on springs, as the clasp does
    for a, r, w in ((-59, .140, .020), (-20, .125, .017), (20, .125, .017), (59, .125, .017)):
        o = at_(a, MID, 0, B)
        R.turned("b-cradle", soften([(r + .085, -.01), (r + .085, .012, .006), (r + .055, .024, .008), (1e-9, .026)], .006, 2), o, 24, dens=.9, cuts=(3,))
        F.tube(R, "b-tin", helix(o, r, 3.5, .040, HIGH - .066, 16), w, 7, dens=.7)
    # the low stool of the one who works here
    o = at_(4, .66, 0, B)
    R.turned("b-wood", [(1e-6, .385), (.150, .385), (.172, .392), (.178, .405), (.170, .417)], o, 30, dens=1.2, cuts=(1,))
    F.cushion(R, o + UP * .417, .160, .036)
    for k in range(3):
        g = TAU * k / 3 + .5
        v = np.array([math.cos(g), 0, math.sin(g)])
        R.turned("b-wood", [(.013, 0), (.019, .02), (.015, .06), (.021, .19), (.016, .30), (.018, .395)], o + v * .145, 10, axis=unit(UP - v * .10), dens=1.0)

    def at(a, r, lean=.0):
        """A place on the board, r metres outwards of its middle, and the way it looks: outwards."""
        o = at_(a * SHARE, MID + r, HIGH, B)
        f = unit((o - C0) * [1, 0, 1])
        return o, unit(f + np.cross(UP, f) * lean)

    def shine(o, f, wide, value=.25):
        B.lit(R, o, f, np.cross(UP, f), wide, value, True)

    for a, what in LOOPS:
        f = OUT0
        m = by(a, FORE, EYES, B)
        face, rise, x = f, UP, np.cross(UP, f)
        if what == "torque" and what in TRUE["body"]:  # the front of an old collar, on a plain column
            F.neck_form(R, m, face, rise, m - rise * (BIG - .010))
            real(R, "body-east-31", KEPT["body"][what], m - rise * .035, f)
        elif what == "torque":
            F.torque(R, m + face * .012 - rise * .005, face, rise, .094)
            for e in (-1, 1):  # it hangs from the loop by two hooks of fine wire
                p = m + face * .012 + x * e * .030 + rise * .0885
                F.tube(R, "b-tin", [p + face * .010 - rise * .012, p - rise * .014, p - face * .009 - rise * .004, m + x * e * .040 + rise * (BIG - .010)], .0016, 6, dens=.4)
        elif what == "neck ring":
            F.neck_ring(R, m + face * .012 - rise * .004, face, rise, .092)
            for e in (-1, 1):
                p = m + face * .012 + x * e * .036 + rise * .0862
                F.tube(R, "b-tin", [p + face * .006 - rise * .003, p - rise * .006, p - face * .006, m + x * e * .043 + rise * (BIG - .011)], .0016, 6, dens=.4)
        elif what == "bazuband":
            for e, q in zip((-1, 1), F.bazuband(R, m + face * .010, face, rise, 1.28)):
                w = m + x * e * (BIG - .010) + rise * .012
                F.ball(R, "b-linen", q, .0058, 8, 6)  # the cord is knotted into the last ring
                F.rope(R, "b-linen", [q, (q + w) / 2 - rise * .003, w], .0036, 90, 4)
                F.ball(R, "b-linen", w, .0075, 8, 6)
                F.rope(R, "b-linen", [w, w - rise * .05 + face * .012, w - rise * .10 + face * .006 + x * e * .008], .0028, 90, 3)
        else:  # the broad anklet, turned with its flutes to whoever comes; a bent wire holds it through its opening
            i, z = len(R.rows), at_(a, 0, 0, B) * 0 + [0, B.Y + 3.0, 0]
            F.kara(R, z, f, .094)
            F.laid(R, i, z, f, m - face * .018, face, -rise)
            F.tube(R, "b-tin", [m + face * .038 + rise * .042, m + face * .026 + rise * .0465, m - face * .014 + rise * .047, m - face * .024 + rise * .090, m + rise * (BIG - .010)], .0026, 7, dens=.4)
        shine(m, f, .30, .25)
    for a, what in LEAVES:  # two leaves like those of the pins, for two small works
        o, f = at(a, -.10)
        top = o + f * .04 + UP * .36
        coil = helix(o, .040, 2, .007, .012, 14)
        F.tube(R, "b-tin", coil, .006, 6, dens=.7)
        F.tube(R, "b-tin", B.bow([coil[-1], o - f * .012 + UP * .11, o - f * .025 + UP * .25, top - f * .024 - UP * .03, top - f * .016 - UP * .004], 18), np.linspace(.0080, .0055, 18), 7, dens=.7)
        c, z = math.cos(math.radians(24)), math.sin(math.radians(24))
        face, rise = unit(f * c + UP * z), unit(UP * c - f * z)
        B.cup(R, top, face, rise, .080)
        x = np.cross(rise, face)
        if what not in TRUE["body"]:
            if what == "first leaf":  # two rings for the ear, each with three bells
                for w in (-1, 1):
                    m = top + face * .024 + x * .028 * w
                    F.ring_(R, "b-gold", m, x, rise, .019, .0015, 26, 6)
                    for k in (-.6, 0, .6):
                        F.ball(R, "b-gold", m + .0250 * (math.sin(k) * x - math.cos(k) * rise), .0045, 12, 8)
                    F.tube(R, "b-tin", np.stack([m + rise * .019 - face * .022, m + rise * .0185 + face * .004, m + rise * .024 + face * .007]), .0012, 6, dens=.5)
            else:
                F.bangle(R, top + face * .028 + UP * .034, face, .034, 1, "b-silver")
                for w in (-1, 1):
                    p = top + x * w * .024 + rise * .0235
                    F.tube(R, "b-tin", np.stack([p + face * .004, p + face * .034, p + face * .037 + rise * .004]), .0012, 6, dens=.5)
        else:  # a hairpin lies on two pins, across the leaf, its good side to the visitor
            for w in (-1, 1):
                F.tube(R, "b-tin", np.stack([top + x * w * .015 - face * .002, top + x * w * .015 + face * .014]), .0016, 6, dens=.5)
            real(R, f"body-east-{29 if what == 'first leaf' else 30}", KEPT["body"][what], top + face * .014, f, [[1, 0, 0], [0, z, -c], [0, c, z]])
        shine(top, f, .18)
    o, f = at(-83, .02)  # a coil of thick wire, not yet drawn
    g = np.linspace(0, TAU * 4, 72)
    F.tube(R, "b-worn", o + (.072 + .004 * np.sin(g * .83))[:, None] * (np.cos(g)[:, None] * f + np.sin(g)[:, None] * np.cross(UP, f)) + UP * (.006 + .0095 * g / TAU + .002 * np.sin(g * .5))[:, None], .0048, 6, dens=.5)
    shine(o + UP * .03, f, .20, .15)
    o, f = at(-66, .02, .10)
    F.draw_plate(R, o, f)
    shine(o + UP * .06, f, .30, .12)
    o, f = at(-47.5, .10)
    F.doming(R, o - np.cross(UP, f) * .05, f)
    shine(o + UP * .05, f, .24, .12)
    o, f = at(-32, .02)
    F.anvil(R, o, f)
    shine(o + UP * .06, f, .24, .12)
    o, f = at(-14, .13)
    F.blanks(R, o, f)
    shine(o, f, .26, .30)
    o, f = at(-20, -.13)
    F.bowl(R, o, f)
    o, f = at(3, .12)
    F.cushion(R, o, .068)
    F.round_anklet(R, o + UP * .0165, f)
    shine(o + UP * .03, f, .16)
    o, f = at(20, .03)
    F.bangle_rods(R, o, f, .30)
    shine(o + UP * .14, f, .34)
    o, f = at(37, .13)
    F.roll(R, o + UP * .053, f, .040)
    F.armlet(R, o + UP * .053, f)
    shine(o + UP * .07, f, .16)
    o, f = at(52, .10)
    F.cushion(R, o, .068)
    F.bells_anklet(R, o + UP * .0165, f)
    shine(o + UP * .03, f, .16)
    o, f = at(63, -.06)
    F.mandrel(R, o, f)
    shine(o + UP * .12, f, .26)
    o, f = at(74, .06)
    F.spool(R, o, f)
    shine(o + UP * .04, f, .16)
    m = C0 + UP * (B.Y + 1.1)  # a faint light on its back, for whoever walks past it
    beam(R, m - OUT0 * 1.3 + UP * 2.6, m, 5.0, (1, .90, .76), (.3, .3), 50)
    m = by(VOLUTE[0], VOLUTE[2], HIGH + VOLUTE[1], B)  # and one for the volute, from the side of the door
    beam(R, m + OUT0 * 1.7 - np.cross(UP, OUT0) * .3 + UP * 1.7, m, 12.0, (1, .94, .85), (.12, .12), 40)
    R.late = getattr(R, "late", []) + R.lamps[first:]
    del R.lamps[first:]
    for k in range(begin, len(R.rows)):  # the ornaments change on their own: whoever passes the tools does not draw them at their finest
        P = R.rows[k][2]
        if np.ptp(P[:, [0, 2]], axis=0).max() < .5 and (P[:, 0].mean() < C0[0] + .06 or P[:, 1].min() > B.Y + 1.3 and P[:, 0].mean() < C0[0] + .5):
            R.rows[k] = ("east-32", *R.rows[k][1:])
    R.part = was


def body_outline(B):
    """What the bench takes of the floor: nobody steps between it and its stool."""
    r = MID + DEEP + .06
    side, big, fore = VOLUTE
    return [*at_(np.linspace(ENDS[0], ENDS[1], 15), r, 0, B), *by([.75, -.75], [.30, .20], 0, B), *by([side - big - .04] * 2, [fore - .06, fore + .10], 0, B)]
