"""Anvil, crucible furnaces and foot lathe, made after measures and drawings that sources.md names. Only the shapes; places.py and movers.py set them down."""
import math

import numpy as np

from layout import *
from shape import *
from solid import normals

IN = .0254


def skinned(s, name, skin, P, out, T=None):
    """A bent sheet with soft normals, looking away from the point `out` (or, given one point a row, from that row's own)."""
    P = np.asarray(P, float)
    N = normals(P)
    if ((P - out) * N).sum(2).mean() < 0:
        N = -N
    if T is None:
        u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2).max(0))]
        v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).max(1))]
        T = np.stack(np.meshgrid(u, v), -1)
    grid(s, name, skin, P, N, T)


def anvil(s, at=(0, 0, 0), k=1.0, name="anvil"):
    """London pattern: feet cut in on all four sides, waist, heel tapering below, hardened face with a square and a round hole, softer step, round horn. Horn to +x, y 0 under the feet, .335 high."""
    at = np.asarray(at, float)
    I = "blackiron"
    # body from the feet to the underside of the top
    rows = ((0, .180, .122, .020, .016), (.030, .180, .122, .020, .016), (.046, .170, .112, .018, .014), (.080, .132, .084, .010, .006), (.120, .104, .066, .003, .001), (.165, .096, .058, 0, 0), (.205, .108, .056, 0, 0), (.232, .134, .056, 0, 0), (.246, .148, .050, 0, 0))
    P = []
    for y, hx, hz, dx, dz in rows:
        c = .012
        side = np.linspace(-1, 1, 7)
        dent = (1 + np.cos(side * math.pi)) / 2
        a = [(t * (hx - c), hz - dz * d) for t, d in zip(side, dent)]
        b = [(hx - dx * d, -t * (hz - c)) for t, d in zip(side, dent)]
        ring = a + b + [(-x, -z) for x, z in a] + [(-x, -z) for x, z in b]
        P.append([(x, y, z) for x, z in ring + ring[:1]])
    skinned(s, name, I, np.array(P) * k + at, at + [0, .12 * k, 0])
    # the top: heel and face, then the step
    w, c, q = .0575, .004, .011

    def bar(xs, bottom, top, half, holes=()):
        n = len(xs)
        yb = np.interp(xs, *bottom)
        ring = [(half - c, top, 0, 0), (half, top - c, 0, 0), (half, c, 1, 0), (half - c, 0, 1, 0)]
        for m in (1, -1):
            for (z0, y0, b0, _), (z1, y1, b1, _) in zip(ring[:-1], ring[1:]):
                Q = np.array([[(x, y + (b if f else 0), m * z) for x, b in zip(xs, yb)] for z, y, f in ((z0, y0, b0), (z1, y1, b1))])
                skinned(s, name, I, Q * k + at, at + [np.mean(xs) * k, (top - .03) * k, 0])
        Q = np.array([[(x, b, z) for x, b in zip(xs, yb)] for z in (-half + c, half - c)])
        skinned(s, name, I, Q * k + at, at + [np.mean(xs) * k, top * k, 0])
        for j, (z0, z1) in enumerate(((-half + c, -q), (-q, q), (q, half - c))):
            for i in range(n - 1):
                if j == 1 and i in holes:
                    continue
                Q = np.array([[(xs[i], top, z0), (xs[i + 1], top, z0)], [(xs[i], top, z1), (xs[i + 1], top, z1)]])
                grid(s, name, "steel", Q * k + at, np.broadcast_to([0., 1, 0], Q.shape), Q[..., [0, 2]] * k)
        for e, sg, b in ((xs[0], -1, yb[0]), (xs[-1], 1, yb[-1])):
            zs = np.array([-half, -half + c, -q, q, half - c, half])
            hi = np.array([top - c, top, top, top, top, top - c])
            lo = np.array([b + c, b, b, b, b, b + c])
            Q = np.stack([np.stack([np.full(6, e), y, zs], 1) for y in (lo, hi)])
            grid(s, name, I, Q * k + at, np.broadcast_to([sg, 0., 0], Q.shape), Q[..., [2, 1]] * k)
    xs = [-.272, -.240, -.218, -.196, -.174, -.150, .130]
    bar(xs, ([-.272, -.150, .130], [.292, .246, .246]), .335, w, holes=(1, 3))
    bar([.130, .196], ([.130, .196], [.246, .219]), .318, .052)
    # square hole: four walls; round hole: a collar from the square to the round and a turned wall
    for sg in (1, -1):
        for A, n in ((np.array([[(-.240, y, sg * q), (-.218, y, sg * q)] for y in (.300, .335)]), (0, 0, -sg)), (np.array([[(-.229 + sg * q, y, -q), (-.229 + sg * q, y, q)] for y in (.300, .335)]), (-sg, 0, 0))):
            grid(s, name, "blackiron", A * k + at, np.broadcast_to(np.array(n, float), A.shape), np.array([[(0, 0), (.022, 0)], [(0, .035), (.022, .035)]]) * k)
    x = -.185
    C = np.array([(x + q * a, .335, q * b) for a, b in ((1, 1), (-1, 1), (-1, -1), (1, -1))])
    g = np.arange(8) * math.pi / 4
    R = np.stack([x + .0075 * np.cos(g), np.full(8, .335), .0075 * np.sin(g)], 1)
    V = np.concatenate([C, R])
    F = []
    for i in range(4):
        a, b = 4 + (2 * i + 1) % 8, 4 + (2 * i + 2) % 8
        F += [(i, (i + 1) % 4, b), (i, a, b), ((i + 1) % 4, b, 4 + (2 * i + 3) % 8)]
    s.add(name, "steel", V * k + at, np.broadcast_to([0., 1, 0], V.shape), V[:, [0, 2]] * k, np.array(F), L=V[:, [0, 2]] * k)
    turned(s, name, "blackiron", [(.0075 * k, .302 * k), (.0075 * k, .335 * k)], at + [x * k, 0, 0], 8, outward=False)
    for x0 in (-.229, -.185):
        disc(s, name, "black", np.array([x0, .3015, 0]) * k + at, (0, 1, 0), .0165 * k, 8)
    # horn: the back rises a little, the belly sweeps up to the point
    t = np.array([0, .12, .26, .42, .58, .73, .86, .95, 1.0])
    r = np.array([.0465, .0462, .0450, .0415, .036, .0275, .018, .010, .0])
    x, yt = .196 + .285 * t, .313 + .012 * t ** 2
    g = np.linspace(0, 2 * math.pi, 17)
    P = np.array([[(a, b - d * 1.0 + d * math.sin(u), d * math.cos(u)) for u in g] for a, b, d in zip(x, yt, r)])
    skinned(s, name, "steel", P * k + at, at + [.30 * k, .275 * k, 0], np.stack(np.meshgrid(g * .035 * k, .285 * t * k), -1))


def pierced(s, name, skin, c, hw, z0, z1, y, r, m=6):
    """A level field with a round hole; its rim has 4 m sides, the outer edge the same points."""
    u = np.linspace(-1, 1, m + 1)[:-1]
    sq = np.concatenate([np.stack([u, 0 * u - 1], 1), np.stack([0 * u + 1, u], 1), np.stack([-u, 0 * u + 1], 1), np.stack([0 * u - 1, -u], 1), [[-1, -1]]])
    x, z = c[0] + sq[:, 0] * hw, (z0 + z1) / 2 + sq[:, 1] * (z1 - z0) / 2
    a = np.arctan2(z - c[1], x - c[0])
    P = np.stack([np.stack([x, np.full(len(x), y), z], 1), np.stack([c[0] + r * np.cos(a), np.full(len(x), y), c[1] + r * np.sin(a)], 1)])
    grid(s, name, skin, P, np.broadcast_to([0., 1, 0], P.shape), P[..., [0, 2]])
    return a


FURNACES = (-1.0, 0.0, 1.0)
MOUTH = 9.5 * IN


def melting(s, z, pot):
    """Three crucible furnaces in a row: iron cylinder lined to ten inches, mouth nine and a half inches over the floor, an iron plate called a tile for a cover, loose grating over the ash pit, and for each its own flue with a damper."""
    y, r = MOUTH, 5 * IN
    d0, d1 = z + .22, z + 1.05
    m = 6
    for i, x in enumerate(FURNACES):
        c = (x, z + .60)
        a = pierced(s, "holes", "brickb", c, .5, d0, d1, y, r, m)
        # lining, seen from inside, on the same points as the rim
        P = np.array([[(c[0] + q * math.cos(g), h, c[1] + q * math.sin(g)) for g in a] for q, h in ((r, .012), (r, y))])
        N = np.array([[(-math.cos(g), 0, -math.sin(g)) for g in a]] * 2)
        l = np.unwrap(a) * r
        grid(s, "holes", "slagged", P, N, np.stack([np.stack([l, 0 * l], 1), np.stack([l, 0 * l + y], 1)]))
        turned(s, "holes", "castplate", [(r + .004, y + .001), (r + .006, y + .020), (r + .014, y + .024), (11 * IN, y + .024), (11.4 * IN, y + .016), (11.4 * IN, y - .004)], (c[0], 0, c[1]), 28)
        disc(s, "holes", "ember", (c[0], .075, c[1]), (0, 1, 0), r - .001, 20)
        H = Heap(60 + i)
        for j in range(13):
            g = j * .4833 + H.rng.uniform(-.1, .1)
            H.lump((c[0] + .105 * math.cos(g), .10 + .035 * (j % 3), c[1] + .105 * math.sin(g)), H.rng.uniform(.8, 1.2) * np.array([.026, .020, .024]), .3)
        H.give(s, "coals", "charcoal")
        pot(s, (c[0], .012, c[1]), .084, .185, glow=True)
        if i == 0:  # covered and blowing up its heat; the tile leaves a crack open
            q = (c[0] + .035, 0, c[1] + .02)
            turned(s, "holes", "blackiron", [(.165, y + .026), (.172, y + .032), (.170, y + .046), (.05, y + .052), (0, y + .052)], q, 22)
            hoop(s, "holes", "handiron", (q[0], y + .085, q[2]), .040, .008, 12, 5, axis=(0, 0, 1))
        # damper in its frame on the flue
        block(s, "holes", "blackiron", (x - .15, x + .15), (1.18, 1.23), (d0 - .01, d0 + .035), .005, under=True)
        for k in (-1, 1):
            block(s, "holes", "blackiron", (x + k * .135 - .02, x + k * .135 + .02), (.92, 1.18), (d0 - .01, d0 + .03), .005, under=True)
        h = (.05, .15, .10)[i]
        block(s, "holes", "blackiron", (x - .112, x + .112), (.94 + h, 1.30 + h), (d0 - .004, d0 + .010), .002, under=True)
        rod(s, "holes", "handiron", (x - .05, 1.25 + h, d0 + .028), (x + .05, 1.25 + h, d0 + .028), .008, 6, ends=True)
        # loose grating over the ash pit, level with the floor as near as a floor allows
        plane(s, "holes", "black", (x - .30, .006, d1 + .40), (.60, 0, 0), (0, 0, -.36))
        for x0, x1, a0, a1 in ((-.33, .33, .03, .06), (-.33, .33, .38, .41), (-.33, -.30, .06, .38), (.30, .33, .06, .38)):
            block(s, "holes", "blackiron", (x + x0, x + x1), (0, .024), (d1 + a0, d1 + a1), .003)
        for j in range(11):
            u = x - .27 + .054 * j
            block(s, "holes", "handiron", (u - .010, u + .010), (.010, .022), (d1 + .06, d1 + .38), .002)
    u = np.linspace(-1, 1, m + 1)
    edge = np.concatenate([[-1.62], *[c + u[(0 if i == 0 else 1):] * .5 for i, c in enumerate(FURNACES)], [1.62]])
    P = np.array([[(e, h, d1) for e in edge] for h in (0, y)])
    grid(s, "holes", "brickb", P, np.broadcast_to([0., 0, 1], P.shape), P[..., [0, 1]])
    zz = (d0 + d1) / 2 + u * (d1 - d0) / 2
    for k in (-1, 1):
        P = np.array([[(k * e, y, v) for v in zz] for e in (1.5, 1.62)])
        grid(s, "holes", "brickb", P, np.broadcast_to([0., 1, 0], P.shape), P[..., [0, 2]])
        P = np.array([[(k * 1.62, h, v) for v in zz] for h in (0, y)])
        grid(s, "holes", "brickb", P, np.broadcast_to([float(k), 0, 0], P.shape), P[..., [2, 1]])
    block(s, "holes", "blackiron", (-1.64, 1.64), (y - .055, y - .012), (d1 - .02, d1 + .012), .004, under=True)
    # the wall that holds the flues, under the stack
    block(s, "holes", "brickb", (-1.45, 1.45), (0, 2.02), (z, d0), .012)


# ------------------------------------------------------------------ the foot lathe
BEDTOP = 30 * IN
STEPS = (18 * IN / 2, 17.0625 * IN / 2, 16.125 * IN / 2)
AXLE = 15.5 * IN


def lathe(s, timber):
    """Foot lathe on a wooden frame. Returns the height of the spindle, the place of the drive wheel and the two radii of the belt."""
    A, W = "@lathe", "@fly"
    y, x0 = BEDTOP + .155, -.43
    for z in (-.080, .080):
        timber(s, "lathebed", "wood", (-24 * IN, BEDTOP - 1.875 * IN, z), (24 * IN, BEDTOP - 1.875 * IN, z), 1.75 * IN, 3.75 * IN)
    for x in (-.555, .555):
        for k in (-1, 1):
            timber(s, "lathebed", "darkwood", (x, 0, k * .185), (x, BEDTOP - .10, k * .080), 3 * IN, 4 * IN)
        timber(s, "lathebed", "darkwood", (x, .15, -.16), (x, .15, .16), 2 * IN, 3 * IN)
        timber(s, "lathebed", "darkwood", (x, BEDTOP - .055, -.056), (x, BEDTOP - .055, .056), 3 * IN, 3 * IN)
        for k in (-1, 1):
            spun(s, "lathebed", "handiron", [(.016, 0), (.016, .008), (0, .010)], (x, BEDTOP - .05, k * .1025), (0, 0, k), 6)
    timber(s, "lathebed", "darkwood", (-.52, 9 * IN, -.150), (.52, 9 * IN, -.150), 2 * IN, 3 * IN)
    # fast headstock: one casting, two bearings with caps
    block(s, "lathebed", "blackiron", (-.545, -.285), (BEDTOP, BEDTOP + .026), (-.075, .075), .006)
    for x in (-.525, -.310):
        block(s, "lathebed", "blackiron", (x - .021, x + .021), (BEDTOP + .026, y - .006), (-.058, .058), .008, taper=.36)
        spun(s, "lathebed", "blackiron", [(.024, -.024), (.036, -.024), (.039, -.018), (.039, .018), (.036, .024), (.024, .024)], (x, y, 0), (1, 0, 0), 16)
        spun(s, "lathebed", "brass", [(.0145, -.027), (.024, -.027), (.024, .027), (.0145, .027)], (x, y, 0), (1, 0, 0), 14)
        for k in (-1, 1):
            spun(s, "lathebed", "handiron", [(.008, 0), (.008, .010), (.003, .013), (0, .013)], (x, y + .030, k * .024), (0, 1, 0), 6)
    # mandrel with its stepped pulley and a cup chuck
    spun(s, "lathe", "steel" + A, [(0, -.135), (.010, -.133), (.014, -.128), (.014, .150), (.030, .152), (.030, .163), (.018, .166), (.018, .176), (.044, .180), (.050, .188), (.050, .222), (.046, .226), (0, .226)], (x0, y, 0), (1, 0, 0), 16)
    p = (.034, .046, .058)
    e = 1.125 * IN
    w = .012
    spun(s, "lathe", "wood" + A, [(.014, -1.5 * e), (p[0], -1.5 * e), (p[0] + .001, -e), (p[0], -.5 * e), (p[1], -.5 * e), (p[1] + .001, 0), (p[1], .5 * e), (p[2], .5 * e), (p[2] + .001, e), (p[2], 1.5 * e), (.014, 1.5 * e)], (x0, y, 0), (1, 0, 0), 22)
    spun(s, "lathe", "black" + A, [(0, 0), (.040, .002), (.050, .012), (.092, .050), (.106, .078), (.110, .105), (.106, .132), (.090, .164), (.060, .196), (.046, .218), (.042, .240), (.048, .268), (.066, .290), (.064, .294), (.040, .272), (0, .262)], (-.205, y, 0), (1, 0, 0), 28)
    for x, r in ((.050, .0922), (.105, .1102), (.150, .0982)):
        spun(s, "lathe", "steel" + A, [(r - .003, -.0022), (r + .0016, -.0016), (r + .0016, .0016), (r - .003, .0022)], (-.205 + x, y, 0), (1, 0, 0), 28)
    # movable headstock: foot, bent pillar, bored barrel, point, hand wheel
    c = .235
    block(s, "lathebed", "blackiron", (c - .075, c + .085), (BEDTOP, BEDTOP + .024), (-.070, .070), .006)
    block(s, "lathebed", "blackiron", (c - .032, c + .045), (BEDTOP + .024, y - .010), (-.050, .050), .010, taper=.42)
    spun(s, "lathebed", "blackiron", [(.018, -.075), (.030, -.075), (.034, -.068), (.034, .078), (.028, .088), (.012, .090)], (c, y, 0), (1, 0, 0), 18)
    spun(s, "lathebed", "steel", [(.018, .074), (.018, .125), (.013, .130), (.0095, .148), (0, .171)], (c, y, 0), (-1, 0, 0), 12)
    spun(s, "lathebed", "handiron", [(.010, .088), (.010, .135), (0, .137)], (c, y, 0), (1, 0, 0), 8)
    hoop(s, "lathebed", "handiron", (c + .120, y, 0), .062, .008, 20, 6, axis=(1, 0, 0))
    for j in range(4):
        g = j * math.pi / 2 + .5
        rod(s, "lathebed", "handiron", (c + .120, y, 0), (c + .120, y + .060 * math.sin(g), .060 * math.cos(g)), (.007, .005), 5)
    rod(s, "lathebed", "handiron", (c + .02, y + .03, 0), (c + .02, y + .072, 0), .005, 5)
    rod(s, "lathebed", "handiron", (c + .02, y + .070, -.032), (c + .02, y + .070, .032), .0055, 6, ends=True)
    # hand rest: slide across the bed, socket, tee
    block(s, "lathebed", "blackiron", (-.125, -.065), (BEDTOP, BEDTOP + .020), (-.06, .235), .005, under=True)
    spun(s, "lathebed", "blackiron", [(.030, 0), (.024, .012), (.021, .020), (.021, .080), (.012, .082)], (-.095, BEDTOP + .020, .165), (0, 1, 0), 12)
    rod(s, "lathebed", "handiron", (-.095, BEDTOP + .09, .165), (-.095, y - .034, .165), .011, 8)
    block(s, "lathebed", "handiron", (-.215, .025), (y - .034, y - .012), (.140, .170), .005, under=True, taper=.0)
    rod(s, "lathebed", "handiron", (-.074, BEDTOP + .07, .165), (-.030, BEDTOP + .07, .165), .005, 5, ends=True)
    # a turning tool left lying across the tee
    rod(s, "tools", "steel", (-.105, y - .006, .118), (-.080, y - .0035, .300), (.004, .0055), 5, ends=True)
    spun(s, "tools", "brass", [(.007, 0), (.0115, .002), (.0115, .018), (.009, .020)], (-.080, y - .0035, .300), (.13, .02, 1), 8)
    spun(s, "tools", "wood", [(.0095, .018), (.014, .05), (.015, .09), (.0125, .14), (.0145, .185), (.010, .205), (0, .208)], (-.080, y - .0035, .300), (.13, .02, 1), 9)
    # the wooden drive wheel: three layers, three steps, a bolt through the left cross piece
    q = [(.016, -1.5 * e), (STEPS[0], -1.5 * e), (STEPS[0] + .0015, -e), (STEPS[0], -.5 * e), (STEPS[1], -.5 * e), (STEPS[1] + .0015, 0), (STEPS[1], .5 * e), (STEPS[2], .5 * e), (STEPS[2] + .0015, e), (STEPS[2], 1.5 * e), (.016, 1.5 * e)]
    spun(s, "fly", "wood" + W, q, (x0, AXLE, 0), (1, 0, 0), 36)
    spun(s, "fly", "brass" + W, [(.0128, 1.5 * e - .002), (.030, 1.5 * e), (.030, 1.5 * e + .003), (.0128, 1.5 * e + .004)], (x0, AXLE, 0), (1, 0, 0), 14)
    crank = 2.5 * IN
    spun(s, "fly", "handiron" + W, [(.008, 1.5 * e), (.008, 1.5 * e + .045), (.014, 1.5 * e + .046), (.012, 1.5 * e + .056), (0, 1.5 * e + .057)], (x0, AXLE - crank, 0), (1, 0, 0), 8)
    rod(s, "lathebed", "handiron", (-.60, AXLE, 0), (x0 + 1.5 * e + .022, AXLE, 0), .0127, 10, ends=True)
    timber(s, "lathebed", "darkwood", (-.555, AXLE, -.13), (-.555, AXLE, .13), 2 * IN, 3 * IN)
    # belt: once round, on the middle steps
    R, r, L = STEPS[1] + .003, p[1] + .003, y - AXLE
    al = math.asin((R - r) / L)
    lo = [(AXLE + R * math.sin(g), R * math.cos(g), g) for g in np.linspace(al, -math.pi - al, 19)]
    hi = [(y + r * math.sin(g), r * math.cos(g), g) for g in np.linspace(math.pi - al, al, 9)]
    loop = lo + hi + lo[:1]
    for o in (1, -1):
        n = np.array([(0, math.sin(g), math.cos(g)) for _, _, g in loop]) * o
        P = np.stack([np.array([(x0 + h, a, b) for a, b, _ in loop]) + n * .0018 for h in (-w, w)])
        l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[0], axis=0), axis=1))]
        grid(s, "belt", "leather", P, np.stack([n, n]), np.stack([np.stack([l, 0 * l], 1), np.stack([l, 0 * l + 2 * w], 1)]))
    # treadle: frame on a shaft at the back, a long board in front, rod up to the pin
    back, front = -.235, -.235 + 25 * IN
    rod(s, "lathebed", "handiron", (-.555, 2.5 * IN, back), (.555, 2.5 * IN, back), .0127, 8, ends=True)
    for k in (-1, 1):
        block(s, "lathebed", "darkwood", (k * .555 - .04, k * .555 + .04), (0, 4.2 * IN), (back - .035, back + .035), .006)
    for x in (-.40, .06):
        timber(s, "lathebed", "darkwood", (x, 2.5 * IN, back), (x, 3.6 * IN, front - .06), 1.6 * IN, 2 * IN)
    timber(s, "lathebed", "wood", (-.53, 4.85 * IN, front - .08), (-.53 + 32 * IN, 4.85 * IN, front - .08), 6 * IN, 1 * IN)
    u = x0 + 1.5 * e + .026
    rod(s, "lathebed", "handiron", (u, AXLE - crank, .0), (u, 3.8 * IN, .10), .0065, 6)
    timber(s, "lathebed", "darkwood", (-.40, 3.3 * IN, .10), (.06, 3.3 * IN, .10), 2 * IN, 1 * IN)
    return y, (x0, AXLE, 0), R / r
