"""Body: how metal holds on to us. East: one great clasp, its spring, bow, pin and catch; behind the catch the ornaments of someone who is not there. West: the envelope only, until the east is accepted."""
import json
import math
import sys

import numpy as np

import groups
import skins
from clasp import UP, Clasp, Wearer, clasp, pinway, wearer, ball, bar
from measure import settle
import south
from parts import *
from ring import HERE, A0, A1, Room, plan, pt, r3, smooth, soften, unit

P_ = plan()
Y = P_["floors"]["body"]
EDGE = P_["lay"]["body"]["edge"]
OUTER, INNER, HIGH = 24.9, 11.75, 4.86
DOOR = dict(w=1.0, spring=1.78, rise=.70)
ENTRY = {"north": 18.3, "south": 18.3}
vault = lambda r: Y + HIGH + 0 * np.asarray(r, float)
roof = lambda r: Y + 4.52 + .30 * np.sin(np.pi * np.clip((np.asarray(r, float) - INNER) / (OUTER - INNER), 0, 1)) ** .8
outer, inner = (lambda a: OUTER + 0 * np.asarray(a, float)), (lambda a: INNER + 0 * np.asarray(a, float))

EYE = pt(18.3, 14.6, Y + 1.62)
WEAR = pt(21.9, 58.0, Y)
_d = unit((WEAR - EYE) * [1, 0, 1])
WEAR = WEAR - _d * 1.2
_l = np.cross(UP, _d)  # to the left hand of whoever comes in, towards the outer wall
FOOT = EYE * [1, 0, 1] + [0, Y, 0] + _d * 4.0 + _l * 2.0
PIN = Clasp(FOOT, WEAR + _l * 1.45, -_l)  # its point ends beside the ornaments, so that nothing stands before them
WHO = Wearer(EYE, WEAR, 1.35)  # the ornaments stand from the floor to 2.4 m


class Straight:
    """The older sister of the clasp: a straight pin with a head of wound wire, without spring and without catch. It lies on two forks and points to the same place."""
    HEAD, TIP = 1.02, .88

    def __init__(s, foot, to, side, long=6.5, head=.50, turns=5, wire=.041, thick=1.0):
        s.L, s.head, s.turns, s.wire, s.thick = long, head, turns, wire, thick
        s.o, s.u = np.asarray(foot, float), unit((np.asarray(to, float) - foot) * [1, 0, 1])
        s.x = np.cross(s.u, UP)
        s.x = s.x * np.sign(s.x @ side)

    def at(s, t, h, x=0.0):
        t, h, x = np.broadcast_arrays(*(np.asarray(v, float) for v in (t, h, x)))
        return s.o + t[..., None] * s.u + h[..., None] * UP + x[..., None] * s.x

    def pinline(s, t):
        t = np.asarray(t, float)
        return s.at(t, s.HEAD + (s.TIP - s.HEAD) * t / s.L)

    def pinr(s, t):
        return float(np.interp(t, [0, .5, s.L - 1.4, s.L], [.050, .044, .034, .006])) * s.thick


OLD = Straight(EYE * [1, 0, 1] + [0, Y, 0] + _d * 4.2 - _l * 1.75, WEAR - _l * 2.2, _l)
SISTER = Straight(pt(20.9, 101, Y), pt(20.9, 123, Y), pt(-1, 112, 0), 7.6, .21, 3, .030, .72)  # in the south, quieter: thinner, with a small head
SPRUNG = Clasp(FOOT, WEAR + _l * 1.45, -_l)  # the west: the same clasp, its pin sprung out of the catch
SPRUNG.swing = .45
GLASS_AT = WEAR + _d * .7 + _l * .05
SOUTH = 118.0  # where the great torc stands, degrees from the north
TORC = south.Torc(18.2, SOUTH, Y)
TRUE = pt(18.2, SOUTH, Y) - TORC.u * 2.7
PANELS = 84  # sheets of the outer wall, each as wide as a third of its picture
SHEET = (A1 - A0) / PANELS


def field():
    """The first of the sheets of wall that lie behind the ornaments as one sees them from the door: they stay dark and quiet, so that the gold stands out."""
    q = WEAR + _d * np.linspace(0, 12, 6001)[:, None]
    p = q[int(np.argmin(np.abs(np.hypot(q[:, 0], q[:, 2]) - OUTER)))]
    return round((math.degrees(math.atan2(p[0], -p[2])) - A0) / SHEET - 6)


FIRST = field()
FIELD = A0 + SHEET * (FIRST + 6)


def wall(R, west):
    f = lambda a, y: pt(OUTER, a, Y + y)
    top = float(roof(OUTER)) - Y + .02
    ys = np.linspace(-.02, top, 5)
    u = lambda a: (a - A0) / SHEET * .8
    spans = [(0, FIRST, "b-wall"), (FIRST, FIRST + 12, "b-shade"), (FIRST + 12, PANELS, "b-wall")] if not west else [(0, PANELS, "b-wall")]
    for i, j, skin in spans:
        for k in range(i, j, 6):
            m = min(k + 6, j)
            a, y = np.meshgrid(A0 + SHEET * np.linspace(k, m, (m - k) * 2 + 1), ys)
            P = f(a, y)
            T = np.stack([u(a) - (u(A0 + SHEET * FIRST) if skin == "b-shade" else 0), y], -1)
            R.add(skin, P, -unit(P * [1, 0, 1]), T, dens=1.6 if skin == "b-shade" else .8)
    a, y = np.meshgrid(np.linspace(A0, A1, 57), np.linspace(-.02, float(roof(INNER)) - Y + .02, 4))
    P = pt(INNER, a, Y + y)
    R.add("b-wall", P, unit(P * [1, 0, 1]), np.stack([np.radians(a) * INNER, y], -1), dens=.7)


def rope(R, r, sign, y, thick, n, k=8):
    """A cord of twisted wire, laid along the wall."""
    a = np.linspace(A0 + .02, A1 - .02, n + 1)
    C, _ = line(lambda q: 0 * q + r, A0 + .02, A1 - .02, n, y, thick * .8, sign)
    R.tube("b-rope", C, thick, k, dens=.5)


def ends(R):
    """The two walls with the doors."""
    for part, b, s in (("north", A0, 1), ("south", A1, -1)):
        f = lambda r, y, b=b: pt(r, b, Y + y)
        n = unit(pt(1, b + 90 * s, 0))
        pierced(R, "b-wall", f, INNER - .02, OUTER + .02, ENTRY[part], DOOR["w"], DOOR["spring"], DOOR["rise"], lambda x: roof(x) - Y + .02, n, side=6, rows=(4, 5), n=8)
        frame(R, "b-tin", f, n, ENTRY[part], DOOR["w"], DOOR["spring"], DOOR["rise"], prof=((.030, .034), (.095, .020)), n=8, steps=9)


STEP = (1.32, 1.22, .075)


def floor(R, west):
    ground(R, lambda a: 0 * a + INNER - .02, lambda a: 0 * a + OUTER + .03, A0 - .1, A1 + .1, Y, n=96, parts=8, skin="b-floor", rows=8)
    if west:
        return
    # a fine line runs from the door, under the pin, to the one it held, and round the place where nobody stands
    p = np.stack([PIN.at(t, .0014, 0) for t in np.linspace(1.6, PIN.L + .4, 9)])
    inlay(R, p, np.repeat(PIN.x[None], 9, 0), .012)
    g = np.linspace(0, TAU, 65)
    c = WEAR + _d * .15 + [0, .0014, 0]
    q = (1.56 * np.cos(g))[:, None] * _d + (1.46 * np.sin(g))[:, None] * _l
    n = unit(np.cos(g)[:, None] * _d / 1.56 + np.sin(g)[:, None] * _l / 1.46)
    inlay(R, c + q, n, .014)
    inlay(R, c + q * .965, n, .005)
    # one low step of the same stone: a place kept free, and nobody walks into it by mistake
    c = WEAR + _d * .15
    e = (STEP[0] * np.cos(g))[:, None] * _d + (STEP[1] * np.sin(g))[:, None] * _l
    n = unit(np.cos(g)[:, None] * _d / STEP[0] + np.sin(g)[:, None] * _l / STEP[1])
    P = np.stack([c + UP * STEP[2] + (e - n * .012) * k for k in (1e-3, .35, .7, 1)])
    R.add("b-floor", P, np.broadcast_to(UP, P.shape), np.stack([P[..., 0], -P[..., 2]], -1), look=UP)
    R.swept("b-floor", c + e, n, [(-.010, 0), (-.010, .010), (0, .012), (0, STEP[2] - .012), (-.004, STEP[2] - .003), (-.012, STEP[2])])


def arm(R, t, high, x, rod=None):
    """A small arm of the clasp's own wire: wound round the pin, it rises like a thorn and carries a dish."""
    rod = rod or PIN
    p, r = rod.pinline(np.array([t]))[0], rod.pinr(t)
    g = np.linspace(0, TAU * 3.25, 33)
    d = unit(rod.pinline(np.array([t + .1]))[0] - p)
    up = unit(UP - d * (UP @ d))
    X = rod.x * (1 if x > 0 else -1)
    coil = p + d * (np.linspace(-.055, .055, 33))[:, None] + (r + .009) * (np.cos(g)[:, None] * up + np.sin(g)[:, None] * X)
    top = p * [1, 0, 1] + [0, Y + high, 0] + X * abs(x)
    a = coil[-1]
    way = np.concatenate([coil, [a + X * .055 + d * .012 - UP * .004, a + X * (.6 * abs(x) + .02) + UP * .03, (a * [1, 0, 1] + top * [1, 0, 1]) / 2 + X * abs(x) * .35 + UP * (a[1] + (top[1] - a[1]) * .30), top - UP * (top[1] - a[1]) * .38, top - UP * .10, top]])
    from scipy.interpolate import CubicSpline
    k = way[32:]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(k, axis=0), axis=1))]
    way = np.concatenate([way[:32], CubicSpline(s, k)(np.linspace(0, s[-1], 20))])
    R.tube("b-tin", way, np.r_[np.linspace(.004, .009, 9), np.full(23, .009), np.linspace(.009, .0065, 20)], 6, dens=.7)
    return top


def turned_to(f):
    return math.degrees(math.atan2(f[0], f[2]))


def tip(a):
    """Leans a work back by a degrees; its front looks along z."""
    a = math.radians(a)
    return [[1, 0, 0], [0, math.cos(a), math.sin(a)], [0, -math.sin(a), math.cos(a)]]


def hairpin(R):
    """First at the door: the hairpin from Hampi. The true piece on a small tilted dish, above it the same six times larger."""
    n, times = "body-east-1", 6
    f = unit(PIN.x - PIN.u * .55)  # towards whoever comes from the door along the pin
    lean = 34
    c, s = math.cos(math.radians(lean)), math.sin(math.radians(lean))
    top = arm(R, 3.45, 1.44, .50)
    face = unit(f * c + UP * s)  # the dish looks up at the visitor
    rise = unit(UP * c - f * s)
    dish = top + UP * .012
    R.turned("b-tin", [(.010, -.020), (.016, -.012), (.050, -.007), (.053, -.002), (.053, .004), (.049, .005)], dish, 40, axis=face, dens=1.6)
    R.turned("b-pale", [(.049, .0045), (1e-9, .0050)], dish, 40, axis=face, dens=2.4)
    at = dish + face * (.0055 + .0025) - rise * .0058
    R.guests.append(dict(stand=n, work="8b342c6a", at=[float(v) for v in at], size=[.052, .0115, .0048], turn=turned_to(f), pose=tip(lean)))
    side = np.cross(UP, f)
    for e in (-1, 1):  # two fine claws
        q = dish + side * e * .019 + face * .005
        R.tube("b-tin", [q - rise * .0085, q - rise * .0085 + face * .0060, q - rise * .0045 + face * .0066], [.0008, .0008, .0004], 6, dens=1.0)
    R.stands[n] = {"top": round(float(dish[1]) - Y, 3)}
    big = arm(R, 3.66, 1.66, .24)
    g = 8
    c, s = math.cos(math.radians(g)), math.sin(math.radians(g))
    w, h, d = .052 * times, .0115 * times, .0048 * times
    base = big + f * .035
    R.guests.append(dict(stand=n, work="8b342c6a", at=[float(v) for v in base + UP * .0035], size=[w, h, d], turn=turned_to(f), scale=times, pose=tip(g)))
    R.turned("b-tin", [(.012, -.012), (.015, 0), (.012, .012), (1e-9, .013)], big, 14, dens=.8)
    R.tube("b-tin", np.stack([big + side * v + f * .004 for v in np.linspace(-.105, .105, 9)]), .0055, 8, dens=.7)
    for e in (-1, 1):
        q = big + side * e * .105 + f * .004
        R.tube("b-tin", [q, q + f * .030 - UP * .004, q + f * .054 - UP * .001, q + f * .058 + UP * .018], [.0055, .0055, .0045, .002], 8, dens=.7)
    for p, k, wide in ((dish, 7.0, .10), (big + UP * .05, 11, .22)):
        beam(R, p + f * .95 + UP * 1.75 + side * .35, p, (.40 if p is dish else .53) * k / 7, (1, .93, .84), (.05, .05), 14 + wide * 45)
        beam(R, p + f * .55 + UP * .9 - side * 1.15, p, (.25 if p is dish else .35) * k / 7, (1, .80, .60), (.05, .05), 16 + wide * 45)


# The other works on the pin: stand, work, place along the pin, side and height of its arm, size, how many times it is enlarged behind (0: not at all, its pictures are too coarse),
# median brightness of its metal, and the points where it may be touched, in metres from the middle of its foot, z of its back there.
HELD = [
    (PIN, "body-east-6", "f35af8dc", 2.35, .40, 1.44, (.0091, .0520, .0032), 6, .12, [(0, .028, -.0010), (0, .003, -.0010)]),
    (OLD, "body-east-4", "zen18949204", 1.00, .40, 1.44, (.0957, .0464, .0167), 3, .11, [(-.030, .0070, 0), (.0245, .0020, .002)]),
    (OLD, "body-east-2", "zen18949287", 1.75, .40, 1.44, (.0630, .0668, .0334), 0, .0112, [(-.016, .055, -.015), (.017, .055, -.015)]),
    (OLD, "body-east-9", "zen18946798", 2.45, .40, 1.44, (.0302, .0532, .0136), 5, .20, [(0, .0115, -.002)]),
    (OLD, "body-east-3", "zen18949274", 3.20, .40, 1.44, (.0578, .0766, .0310), 0, .0214, [(0, .020, -.011), (-.011, .070, -.004)]),
    (OLD, "body-east-5", "zen4560326", 3.90, .40, 1.44, (.0443, .0430, .0097), 6, .11, [(-.0195, .0125, -.001), (.0195, .0125, -.001), (0, .0415, -.001)]),
    (OLD, "body-east-7", "zen18947577", 4.65, .40, 1.44, (.0825, .0780, .0163), 0, .015, [(-.002, .0625, .007)]),
    (OLD, "body-east-8", "zen18946766", 5.35, .40, 1.44, (.1449, .0396, .0288), 0, .16, [(-.051, .024, .002), (.051, .024, .002)]),
    (PIN, "body-east-11", "cdb70a7b", 6.05, .42, 1.44, (.0750, .0608, .0093), 0, .35, [(-.0275, .0122, -.0029), (-.0350, .0334, -.0011), (-.0219, .0517, -.0009)]),
]

# West: the mirrors on the pin that is free.
GLASS = [
    (SPRUNG, "body-west-2", "e543b1b4", 4.75, .42, 1.42, (.1126, .1160, .0370), 3, .11, [(-.036, .058, -.004), (.036, .058, -.004)]),
    (SPRUNG, "body-west-11", "c7281659", 5.95, .42, 1.42, (.1397, .1395, .0092), 2.5, .16, [(-.045, .070, -.001), (.045, .070, -.001)]),
    (SPRUNG, "body-west-9", "1ce7763a", 7.25, .42, 1.42, (.1620, .1617, .0111), 0, .16, [(-.052, .080, -.001), (.052, .080, -.001)]),
    (SPRUNG, "body-west-1", "4bfb7b8e", 2.35, .42, 1.42, (.0575, .1310, .0052), 0, .26, [(-.0201, .0262, -.0005), (-.0053, .0721, -.0010), (-.0005, .1114, -.0014)]),
    (SPRUNG, "body-west-3", "8c4c382f", 3.10, .42, 1.42, (.0710, .0707, .0071), 2.5, .047, [(0, .0142, -.0030), (0, .0389, -.0034), (0, .0601, -.0026)]),
    (SPRUNG, "body-west-4", "1944d4e2", 3.95, .42, 1.42, (.0640, .1720, .0486), 0, .23, [(-.0021, .0344, -.0129), (-.0043, .0946, -.0134), (-.0197, .1462, -.0193)]),
    (SPRUNG, "body-west-5", "3b8423c2", 5.35, .42, 1.42, (.0422, .0444, .0032), 3, .073, [(.0063, .0089, -.0008), (0, .0244, -.0014), (-.0077, .0377, -.0008)]),
]

# West, along the inner wall: what stands on a wire of its own. Bearing in degrees, then as above.
FREE = [
    ("body-west-14", "e187aaa0", 92.60, 1.40, (.0720, .0692, .0179), 3, .083, [(-.0114, .0138, -.0042), (-.0120, .0381, -.0048), (-.0114, .0588, -.0051)]),
    ("body-west-16", "46e55882", 110.30, 1.40, (.0855, .0176, .0083), 3, .090, [(0, .0097, -.0035), (-.0249, .0150, -.0037)]),
    ("body-west-18", "3e78238d", 128.00, 1.40, (.0750, .0453, .0280), 3, .101, [(0, .0091, .0119), (-.0331, .0249, -.0129), (0, .0385, .0116)]),
    ("body-west-19", "8fa42b3a", 136.85, 1.40, (.1215, .2191, .1001), 0, .061, [(-.0324, .0438, .0175), (.0010, .1205, -.0055), (.0425, .1862, -.0379)]),
]
# Works that come after this bake: their supports are built now, by the sizes of the pages, and need no pegs. A work shows as soon as design/works.json has it.
# What is flat leans on a leaf and stands on two hooks: stand, work, bearing, height, size, times, brightness, how high its edge lies above its lowest point where the hooks are (share of its height).
LEAN = [
    ("body-west-15", "58a73c02", 101.45, 1.40, (.0540, .1550, .0300), 0, .063, .0),
    ("body-west-20", "62b95f1a", 145.70, 1.40, (.0860, .1760, .0090), 0, .08, .546),  # its handle is slim: the hooks carry the disc
    ("body-west-21", "7c42c53b", 154.55, 1.40, (.1020, .0260, .0140), 3, .30, .0),
    ("body-west-22", "36c682be", 163.40, 1.40, (.0280, .0430, .0190), 3, .30, .0),
    ("body-east-25", "55f80738", 124.0, 1.40, (.0800, .0640, .0070), 0, .35, .086),
    ("body-east-28", "0756bdac", 163.0, 1.40, (.0700, .0660, .0150), 0, .12, .086),
]
LEAN_PIN = [  # the same on the pin: place along it, side and height of the arm instead of the bearing
    (SPRUNG, "body-west-6", "75c91dcc", 6.60, .42, 1.42, (.0600, .0450, .0040), 0, .15, .0),
    (SPRUNG, "body-west-7", "9115e130", 7.95, .42, 1.42, (.0230, .0240, .0300), 3, .35, .086),
]
# What stands on its own rim, on a plate lined with felt: stand, bearing, height, half the plate, [work, place to the side, size], brightness
PLATES = [
    ("body-east-23", 98.0, 1.16, .085, [("6ac15e87", 0, (.065, .027, .069))], .12),
    ("body-east-24", 111.0, 1.16, .132, [("a962c9c8", -.060, (.089, .071, .081)), ("3cdd8a20", .060, (.088, .070, .072))], .30),
    ("body-east-26", 137.0, 1.16, .115, [("eca69b5a", 0, (.147, .060, .150))], .06),
    ("body-east-27", 150.0, 1.16, .095, [("5b2d3257", 0, (.100, .118, .117))], .10),
]
TURN = {"eca69b5a": 135}  # its high ribbed side to the visitor, its opening behind
# What stands by itself on a drum: stand, bearing, ring, height, half its width, work, size, brightness
DRUMS = [
    ("body-west-17", 119.15, 12.6, .92, .215, "739ba0a3", (.353, .075, .352), .10),
    ("body-west-23", 122.0, 23.6, .80, .30, "138bf646", (.507, .266, .265), .035),
    ("body-west-25", 137.2, 23.6, .80, .30, "47a48a61", (.365, .109, .093), .058),
    ("body-west-26", 144.8, 23.6, .80, .30, "670c62c8", (.266, .219, .235), .085),
    ("body-west-27", 152.4, 23.6, .80, .30, "66f2559c", (.176, .089, .175), .135),
    ("body-west-28", 160.0, 23.6, .80, .30, "4bdfa94c", (.288, .275, .082), .075),
]
# What lies spread out on a sloping round desk: stand, bearing, ring, height of its middle, half its width, slope, work, size as it stands upright, brightness
DESKS = [("body-west-24", 129.6, 23.6, .90, .295, 35, "2b2dbd1a", (.368, .495, .012), .20)]  # a chain of office, spread out with its pendant below
PIN_DESK = (PIN, "body-east-12", "e98db808", 6.90, .42, 1.32, .098, 40, (.0509, .154, .0138), .12, (-.04422, .06341))  # a bronze pin from a settlement; last, where its foot comes: up and towards the visitor from the middle of the felt, as its own record tells
RAISED = {"body-west-25": .075, "body-west-27": .0023}  # how high the lowest point of the work lies over its drum
FORKS = {"body-west-25": [(-.105, .0015, -.019, .024), (.030, .0035, -.016, .022)]}  # along x, the height of its underside there, and the strip that touches
RIM = {"body-west-27": (.0745, .005, .014, .0225)}  # a ring in two halves: radius, width, height, and half the gap for what hangs under the rim at both sides
READY = {w["id"] for w in json.loads((HERE.parents[1] / "design" / "works.json").read_text(encoding="utf-8"))["works"]}

# The two figures of the halls: work, size, turn
HALLS = {"body-herald-north": ("88c18407", (.6715, 1.8220, .5263), -34.5), "body-herald-south": ("675678f1", (.2694, .4700, .1869), 145.5)}


# South: brooches and pins of one time from the north of Norway, by size on the second pin
FAMILY = [
    (SISTER, "body-east-13", "tro-TS2049", 0.95, .40, 1.42, (0.0889, 0.1705, 0.0286), 0, 0.0794, [(-0.006, 0.114, 0.002), (0.008, 0.114, 0.002), (0, 0.025, -0.008)]),
    (SISTER, "body-east-14", "tro-TS3539_A_1", 1.62, .40, 1.42, (0.0484, 0.1665, 0.0339), 0, 0.0848, [(-0.007, 0.105, 0.002), (0.004, 0.105, 0.002), (0, 0.025, -0.009)]),
    (SISTER, "body-east-15", "tro-TS1123", 2.29, .40, 1.42, (0.0706, 0.1532, 0.0354), 0, 0.0614, [(-0.006, 0.098, 0.008), (0.006, 0.098, 0.008), (0, 0.045, -0.012)]),
    (SISTER, "body-east-16", "tro-TS956", 2.95, .40, 1.42, (0.043, 0.1422, 0.0305), 0, 0.1273, [(-0.006, 0.094, 0.003), (0.004, 0.094, 0.003), (0, 0.06, -0.011)]),
    (SISTER, "body-east-17", "tro-TS1122", 3.6, .40, 1.42, (0.0674, 0.1386, 0.0281), 0, 0.0429, [(-0.006, 0.088, 0.002), (0.006, 0.088, 0.002), (0, 0.04, -0.01)]),
    (SISTER, "body-east-18", "tro-TS748", 4.25, .40, 1.42, (0.0679, 0.1317, 0.0273), 0, 0.0601, [(-0.007, 0.082, 0.007), (0.007, 0.082, 0.007)]),
    (SISTER, "body-east-19", "tro-TS5253_A", 4.9, .40, 1.42, (0.0598, 0.1278, 0.0263), 0, 0.0914, [(-0.005, 0.078, 0.006), (0.005, 0.078, 0.006), (0, 0.053, -0.012)]),
    (SISTER, "body-east-20", "tro-TS2134", 5.5, .40, 1.42, (0.0263, 0.0738, 0.0239), 0, 0.0658, [(-0.004, 0.041, 0.003), (0.003, 0.041, 0.003)]),
    (SISTER, "body-east-21", "tro-TS1126a", 6.02, .40, 1.42, (0.012, 0.048, 0.0036), 5, 0.0642, [(-0.001, 0.02, -0.0014), (-0.001, 0.006, -0.0014)]),
    (SISTER, "body-east-22", "tro-TS1130", 6.68, .40, 1.42, (0.0338, 0.0353, 0.0135), 0, 0.06, [(0, 0.032, -0.0045), (-0.012, 0.017, -0.004), (0.012, 0.017, -0.004)]),
]


def cup(R, at, face, rise, r, skin="b-pale", hollow=.026):
    """A leaf of silver, cupped by the hammer and lined with felt; its tip points up. What it holds stands before it and throws a shadow into it."""
    side = np.cross(rise, face)
    g = np.linspace(0, TAU, 41)  # a visitor bends over it: no corner of its rim may show
    far = r * (1 + .40 * np.exp(-(np.minimum(g, TAU - g) / .26) ** 1.5) + .03 * np.cos(g))
    way = lambda v, z: at + (v * far * np.sin(g))[:, None] * side + (v * far * np.cos(g))[:, None] * rise + face * z
    deep = lambda v: hollow * v ** 2.2
    s = np.array([1e-6, .3, .55, .76, .91, 1.0])
    P = np.stack([way(v, deep(v)) for v in s])
    N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))
    N = unit(N * np.sign(N @ face)[..., None] + face * 1e-9)
    N[:, -1] = N[:, 0]
    T = lambda P: np.stack([(P - at) @ side, (P - at) @ rise], -1)
    R.add(skin, P[:5], N[:5], T(P[:5]), look=face, dens=2.0)
    R.add("b-tin", P[4:], N[4:], T(P[4:]), look=face, dens=1.4)
    rear(R, np.stack([way(v, deep(v) - .0035) for v in s]), -N, T, face)
    R.tube("b-tin", way(1.0, deep(1.0) - .0017), .0028, 6, dens=1.0)
    R.turned("b-tin", [(1e-9, -.026), (.010, -.024), (.016, -.012), (.013, -.004)], at, 14, axis=face, dens=.8)


def rear(R, Q, N, T, face):
    """The back of a leaf, by itself: thinned for afar it must never come through the front."""
    k = np.ix_([0, 2, 5], np.arange(0, Q.shape[1], 2))
    R.add("b-tin", Q[k], N[k], T(Q[k]), look=-face, dens=1.0)


def held(R, top, f, lean, work, stand, size, times, touch, ground, skin="b-pale"):
    """A work held from behind by thin pegs: before a cupped leaf or, enlarged, on a small boss with arms."""
    c, s = math.cos(math.radians(lean)), math.sin(math.radians(lean))
    face, rise, side = unit(f * c + UP * s), unit(UP * c - f * s), np.cross(UP, f)
    w, h, d = (v * times for v in size)
    k = min(times, 3)
    gap = d / 2 + (.038 if ground else .022)
    foot = top + face * gap - rise * h / 2
    if ground:
        cup(R, top, face, rise, .5 * math.hypot(w, h) + .020, skin)
    else:
        R.turned("b-tin", [(.010, -.014), (.014, -.004), (.011, .006), (1e-9, .007)], top, 16, axis=face, dens=.8)
    for x, y, z in touch:
        q = foot + side * x * R.hand * times + rise * y * times + face * z * times
        flat = q - face * ((q - top) @ face)
        if ground:
            way = [flat, q - face * .002, q + face * .001]
        else:
            way = [top, top + (flat - top) * .5 + face * .001, flat, q - face * .002, q + face * .001]
        R.tube("b-tin", np.stack(way), .0011 * k, 7, dens=.8)
    R.guests.append(dict(stand=stand, work=work, at=[float(v) for v in foot], size=[w, h, d], turn=turned_to(f) * R.hand, pose=tip(lean), **({"scale": times} if times != 1 else {})))


def fork(R, F, t):
    """A dark post with two fingers under a pin."""
    p, q = F.pinline(np.array([t]))[0], F.pinr(t)
    top = float(p[1]) - Y - q
    R.turned("b-cradle", [(.20, -.01), (.20, .012), (.185, .020), (.125, .023), (.080, .0255), (.045, .028), (.026, .055), (.022, .4), (.022, top - .09), (.034, top - .055), (1e-9, top - .03)], p * [1, 0, 1] + [0, Y, 0], 24, dens=1.6, cuts=(2, 3, 4, 5))
    g = np.radians(np.linspace(200, 340, 11))
    R.tube("b-cradle", p + F.x * (np.cos(g) * (q + .020))[:, None] + UP * (np.sin(g) * (q + .020))[:, None], .013, 8, dens=.5)
    for v in (g[0], g[-1]):
        ball(R, "b-cradle", p + (F.x * math.cos(v) + UP * math.sin(v)) * (q + .020), .016, UP, 10, 6)


def straight(R, F):
    """The straight pin: one drawn wire. It comes forward along the shaft, bends over and winds itself flat to a head as large as a shield; a cord of finer wire where head and shaft meet, and the two forks it lies on."""
    turns = F.turns
    g = np.linspace(TAU * .62, TAU * turns, 38 * turns)
    rad = np.interp(g, [0, TAU * .5, TAU * turns], [.0, .14 * F.head, F.head])
    c = F.pinline(0.0)
    wound = c - F.u * (.020 + .05 * (1 - rad / F.head))[:, None] + F.x * (rad * np.cos(g))[:, None] + UP * (rad * np.sin(g))[:, None]  # a little domed towards the door
    t = np.linspace(F.L, .30, 30)
    shaft = F.pinline(t)
    v = np.linspace(0, 1, 16)[1:-1, None]  # the bend between them
    a, b, da, db = shaft[-1], wound[0], unit(shaft[-1] - shaft[-2]) * .84 * F.head, unit(wound[1] - wound[0]) * .60 * F.head
    bend = (2 * v ** 3 - 3 * v ** 2 + 1) * a + (v ** 3 - 2 * v ** 2 + v) * da + (3 * v ** 2 - 2 * v ** 3) * b + (v ** 3 - v ** 2) * db
    C = np.concatenate([shaft, bend, wound])
    thick = np.concatenate([[F.pinr(q) for q in t], np.linspace(F.pinr(.30), F.wire, len(bend) + 2)[1:-1], np.interp(g, [0, TAU * (turns - .5), TAU * turns], [F.wire, F.wire, .3 * F.wire])])
    T = unit(np.gradient(C, axis=0))
    A = [UP - T[0] * (UP @ T[0])]
    for q in T[1:]:  # carried along without a twist
        A.append(unit(A[-1] - q * (A[-1] @ q)))
    bar(R, "b-tin", C, np.stack(A), thick, thick, n=14, caps=(True, True))
    g = np.linspace(0, TAU * 7, 113)
    way = F.pinline(np.linspace(.06, .24, 113)) + (F.pinr(.15) + .010) * (np.cos(g)[:, None] * UP + np.sin(g)[:, None] * F.x)
    R.tube("b-gold", way, .010, 7, dens=.8)
    for v in (.62, F.L - 1.0):
        fork(R, F, v)
    # its light: the head looks to the door and is seen from there at once
    h = c - F.u * .02
    beam(R, h - F.u * 1.7 + F.x * 1.5 + UP * 2.6, h, 26 * (F.head / .5) ** 1.5, (1, .94, .85), (.18, .18), 34)
    m = F.pinline(4.0)
    beam(R, m + F.x * 2.0 + UP * 3.0, m, 16, (1, .92, .80), (1.6, .15), 70, F.u)


def shown(R, row):
    for rod, stand, work, t, x, high, size, times, shine, touch in row:
        f = unit(rod.x * np.sign(x) - rod.u * (.55 if rod is PIN else .95))
        side = np.cross(UP, f)
        top = arm(R, t, high, x, rod)
        held(R, top + UP * .012, f, 20, work, stand, size, 1, touch, True, "b-pale" if shine > .03 else "b-linen")  # only what is nearly black stands before something pale
        R.stands[stand] = {"top": round(float(top[1]) + .012 - Y, 3)}
        spots = [(top, max(size[:2]))]
        if times:
            big = arm(R, t + .20, high + .06 + size[1] * times * .5 + .10, x * .62, rod)
            held(R, big, f, 6, work, stand, size, times, touch, False)
            spots.append((big, max(size[:2]) * times))
        for p, wide in spots:
            lit(R, p, f, side, wide, shine, p is top)


def lit(R, p, f, side, wide, shine, true):
    """The lamps of one piece."""
    a = 15 + wide * 50
    k = 1.9 * min((.25 / shine) ** .65, 3.2) * (a / 18) ** 2 * (.18 if true else .38)
    if shine > .03:
        beam(R, p + f * .95 + UP * 1.75 + side * .35, p, k, (1, .90, .76), (.05, .05), a)
        beam(R, p + f * .55 + UP * .9 - side * 1.15, p, k * .55, (1, .80, .60), (.05, .05), a + 2)
    else:  # dark patina: a broad weak light where its polish mirrors it to whoever bends over it, and one at each side from a little behind, so that the edges shine and the ground stays calm
        beam(R, p + f * 1.55 + UP * 1.05, p, 7.0, (1, .92, .80), (1.2, 1.0), 66)
        for e in (1, -1):
            beam(R, p + side * 1.05 * e - f * .16 + UP * .62, p + f * .03, k * 1.5, (1, .90, .76), (.30, .30), a + 8)


def bow(P, n):
    from scipy.interpolate import CubicSpline
    return CubicSpline(np.linspace(0, 1, len(P)), np.stack(P))(np.linspace(0, 1, n))


def post(R, a, high, up=False):
    """One drawn wire: wound flat on a dark foot, it rises as a stem and bends forward to a leaf, or stays upright under a plate."""
    n = unit(pt(1, a, 0))
    o = pt(12.6, a, Y)
    f = unit(n + np.cross(UP, n) * np.sign(np.cross(UP, n) @ (pt(12.6, a - 5, 0) - pt(12.6, a, 0))) * .45)  # a little towards whoever comes from the north
    side = np.cross(UP, f)
    R.turned("b-cradle", [(.27, -.01), (.27, .010), (.255, .018), (.10, .021), (1e-9, .022)], o, 32, dens=.7, cuts=(2, 3))
    g = np.linspace(TAU * 4.0, 0, 84)
    rad = .020 + .205 * g / g[0]
    wound = o + (rad * np.cos(g))[:, None] * f + (rad * np.sin(g))[:, None] * side + UP * .031
    top = o + (f * .02 if up else f * .13) + UP * high
    stem = [wound[-1], o - f * .012 + UP * .20, o - f * .035 + UP * .62]
    stem += [o - f * .012 + UP * (high - .25), top - UP * .10, top - UP * .010] if up else [o - f * .030 + UP * (high - .33), o + f * .055 + UP * (high - .13), top - UP * .012]
    R.tube("b-tin", wound, np.r_[np.linspace(.004, .0125, 8), np.full(76, .0125)], 6, dens=.7)
    R.tube("b-tin", bow(stem, 20), np.linspace(.0125, .0085 if up else .0065, 20), 8, dens=.7)
    return o, top, f, side


def second(R, o, f, side, high, size, times):
    """A second wire, wound round the first, carries the enlargement above and behind."""
    big = o - f * .10 + UP * (high + .20 + size[1] * times * .5)
    g = np.linspace(0, TAU * 3.25, 33)
    c = o - f * .034 + UP * .70
    coil = c + UP * np.linspace(-.05, .05, 33)[:, None] + .020 * (np.cos(g)[:, None] * f + np.sin(g)[:, None] * side)
    R.tube("b-tin", np.concatenate([coil, bow([coil[-1], coil[-1] + side * .03 - f * .04 + UP * .12, big - UP * .28 - f * .02, big], 20)[1:]]), np.r_[np.linspace(.004, .009, 9), np.full(24, .009), np.linspace(.009, .0065, 19)], 7, dens=.7)
    return big


def free(R):
    """Small dress along the inner wall, each on a wire of its own."""
    for stand, work, a, high, size, times, shine, touch in FREE:
        o, top, f, side = post(R, a, high)
        held(R, top, f, 20, work, stand, size, 1, touch, True, "b-pale")
        R.stands[stand] = {"top": round(float(top[1]) - Y, 3)}
        lit(R, top, f, side, max(size[:2]), shine, True)
        if times:
            big = second(R, o, f, side, high, size, times)
            held(R, big, f, 6, work, stand, size, times, touch, False)
            lit(R, big, f, side, max(size[:2]) * times, shine, False)


def leant(R, top, f, lean, work, stand, size, times, lift, ground):
    """A work that leans on a flat leaf, or enlarged on a small boss, and stands on two hooks."""
    c, s = math.cos(math.radians(lean)), math.sin(math.radians(lean))
    face, rise, side = unit(f * c + UP * s), unit(UP * c - f * s), np.cross(UP, f)
    w, h, d = (v * times for v in size)
    k = min(times, 2.2)
    if ground:
        cup(R, top, face, rise, .5 * math.hypot(w, h) + .022, "b-pale", .004)
    else:
        R.turned("b-tin", [(.010, -.014), (.014, -.004), (.011, .002), (1e-9, .003)], top, 16, axis=face, dens=.8)
    foot = top + face * (d / 2 + .0045) - rise * h / 2
    for e in (-1, 1):
        q = foot + side * w * .28 * e + rise * (lift * h - .0014 * k)
        back, front = q - face * (d / 2 + (.006 if ground else .004)), q + face * (d / 2 + .0035)
        way = [back, q, front - face * .002, front + rise * .003, front + rise * (.006 + .004 * k)]
        R.tube("b-tin", np.stack(way if ground else [top, top + (back - top) * .5, *way]), .0014 * k, 8, dens=.8)
    if work in READY:
        R.guests.append(dict(stand=stand, work=work, at=[float(v) for v in foot], size=[w, h, d], turn=turned_to(f) * R.hand, pose=tip(lean), **({"scale": times} if times != 1 else {})))


def leaning(R, stand, work, top, f, side, size, shine, lift, big, times):
    leant(R, top, f, 20, work, stand, size, 1, lift, True)
    R.stands[stand] = {"top": round(float(top[1]) - Y, 3)}
    lit(R, top, f, side, max(size[:2]), shine, True)
    if times:
        leant(R, big, f, 6, work, stand, size, times, lift, False)
        lit(R, big, f, side, max(size[:2]) * times, shine, False)


def desk(R, stand, work, a, ring, high, q, slope, size, shine):
    """A round desk lined with felt, on a turned foot like the drums beside it. The work lies on it and needs nothing that holds it."""
    o = pt(ring, a, Y)
    n = unit(pt(1, a, 0)) * (1 if ring < 18 else -1)
    f = unit(n + unit((pt(ring, a - 5, 0) - pt(ring, a, 0))) * .35)
    c, s = math.cos(math.radians(slope)), math.sin(math.radians(slope))
    face, rise, side = unit(UP * c + f * s), unit(UP * s - f * c), np.cross(UP, f)
    m = o + UP * high
    neck = m - face * .055  # a ball in the neck, so that nothing of the foot comes through the sloping felt
    low, o = neck[1] - Y, neck * [1, 0, 1] + UP * Y
    R.turned("b-cradle", [(.215, 0), (.220, .012), (.200, .030), (.150, .075), (.105, .16), (.074, low * .55), (.060, low - .12), (.050, low - .035), (.046, low - .01)], o, 40, dens=.9, cuts=(3, 5))
    ball(R, "b-cradle", neck, .052, face, 24, 7)
    R.turned("b-cradle", [(1e-9, -.052), (.13, -.050), (.19, -.034), (q - .030, -.022), (q - .008, -.016)], m, 64, axis=face, dens=1.4)
    R.turned("b-tin", [(q - .008, -.016), (q, -.012), (q + .002, -.004), (q, .003), (q - .005, .005), (q - .009, .001)], m, 64, axis=face, dens=1.8)
    R.turned("b-pale", [(q - .009, 0), (q * .5, 0), (1e-9, 0)], m, 64, axis=face, dens=3.0)
    if work in READY:
        R.guests.append(dict(stand=stand, work=work, at=[float(v) for v in m + face * (size[2] / 2 + .001) - rise * size[1] / 2], size=list(size), turn=turned_to(f) * R.hand, pose=tip(90 - slope)))
    R.stands[stand] = {"top": round(high, 3)}
    lit(R, m, unit(f + UP * .5), side, max(size[:2]), shine, True)


def small_desk(R, rod, stand, work, t, x, high, q, slope, size, shine, foot):
    """The same on an arm of the pin: a round dish the size of a hand, for something slim that has no foot."""
    f = unit(rod.x * np.sign(x) - rod.u * .55)
    c, s = math.cos(math.radians(slope)), math.sin(math.radians(slope))
    face, rise, side = unit(UP * c + f * s), unit(UP * s - f * c), np.cross(UP, f)
    top = arm(R, t, high, x, rod)
    m = top + face * .012
    R.turned("b-tin", [(1e-9, -.014), (.012, -.013), (.030, -.009), (q - .004, -.007), (q, -.003), (q, .0015), (q - .003, .003), (q - .006, .0005)], m, 48, axis=face, dens=1.6)
    R.turned("b-pale", [(q - .006, 0), (q * .5, 0), (1e-9, 0)], m, 48, axis=face, dens=2.4)
    if work in READY:
        R.guests.append(dict(stand=stand, work=work, at=[float(v) for v in m + UP * foot[0] + f * foot[1]], size=list(size), turn=turned_to(f) * R.hand, pose=tip(90 - slope)))
    R.stands[stand] = {"top": round(float(m[1]) - Y, 3)}
    lit(R, m, unit(f + UP * .5), side, max(size[:2]), shine, True)


def coming(R, half):
    """The supports of the works that come after the bake."""
    for stand, work, a, high, size, times, shine, lift in LEAN:
        if half in stand:
            o, top, f, side = post(R, a, high)
            leaning(R, stand, work, top, f, side, size, shine, lift, second(R, o, f, side, high, size, times) if times else None, times)
    for rod, stand, work, t, x, high, size, times, shine, lift in LEAN_PIN:
        if half in stand:
            f = unit(rod.x * np.sign(x) - rod.u * .95)
            leaning(R, stand, work, arm(R, t, high, x, rod) + UP * .012, f, np.cross(UP, f), size, shine, lift, arm(R, t + .20, high + .16 + size[1] * times * .5, x * .62, rod) if times else None, times)
    for stand, a, high, q, works, shine in PLATES:
        if half in stand:
            o, top, f, side = post(R, a, high, True)
            R.turned("b-pale", [(q - .006, 0), (q * .5, 0), (1e-9, 0)], top, 40, dens=1.6)
            R.turned("b-tin", [(1e-9, -.013), (q * .55, -.011), (q - .004, -.007), (q, -.003), (q, .0015), (q - .003, .003), (q - .006, .0005)], top, 40, dens=1.2)
            for work, x, size in works:
                if work in READY:
                    R.guests.append(dict(stand=stand, work=work, at=[float(v) for v in top + side * x], size=list(size), turn=turned_to(f) * R.hand + TURN.get(work, 0)))
            R.stands[stand] = {"top": round(float(top[1]) - Y, 3)}
            lit(R, top + UP * .04, f, side, q * 1.6, shine, True)
    if half == "east":
        small_desk(R, *PIN_DESK)
    for stand, a, ring, high, q, slope, work, size, shine in DESKS:
        if half in stand:
            desk(R, stand, work, a, ring, high, q, slope, size, shine)
    for stand, a, ring, high, q, work, size, shine in DRUMS:
        if half in stand:
            o = pt(ring, a, Y)
            n = unit(pt(1, a, 0)) * (1 if ring < 18 else -1)
            f = unit(n + unit((pt(ring, a - 5, 0) - pt(ring, a, 0))) * .35)
            top = o + UP * high
            line = [(q - .015, 0), (q - .010, .012), (q - .030, .030), (q - .055, .10), (q - .062, high * .45), (q - .050, high - .12), (q - .018, high - .045), (q - .004, high - .030), (q, high - .020), (q, high - .004), (q - .004, high)]
            R.turned("b-cradle", line, o, 48, dens=.9, cuts=(3, 6))
            R.turned("b-pale", [(q - .004, high), (q * .5, high), (1e-9, high)], o, 48, dens=1.2)
            for y in (.040, high - .104):  # a wire laid round it twice, below and above; it follows the outline of the drum
                g = np.linspace(0, TAU * 2, 73)
                h = y + .0165 * g / TAU
                r = np.interp(h, [v for _, v in line], [v for v, _ in line]) + .0045 - .010 * np.r_[1, np.zeros(71), 1]
                g = g + math.pi  # both ends lie behind and dive into the metal
                R.tube("b-tin", o + (r * np.cos(g))[:, None] * f + (r * np.sin(g))[:, None] * np.cross(UP, f) + UP * h[:, None], np.r_[.002, np.full(71, .008), .002], 6, dens=.8)
            up, side = RAISED.get(stand, 0), np.cross(UP, f)
            for x, y, z0, z1 in FORKS.get(stand, []):
                p, y = top + side * x * R.hand, up + y - .0030
                R.tube("b-tin", bow([p + f * (z0 - .013) + UP * (y + .016), p + f * (z0 - .006) + UP * (y + .003), p + f * z0 + UP * y, p + f * z1 + UP * y, p + f * (z1 + .006) + UP * (y + .003), p + f * (z1 + .013) + UP * (y + .016)], 16), .0030, 8, dens=.9)
                R.tube("b-tin", np.stack([p + f * (z0 + z1) / 2 + UP * v for v in (0, y * .5, y)]), .0042, 10, dens=.9)
                R.turned("b-tin", [(.016, 0), (.015, .003), (.005, .006)], p + f * (z0 + z1) / 2, 20, dens=.9)
            if stand in RIM:
                q_, wide, tall, gap = RIM[stand]
                share = .5 - math.asin(gap / q_) / math.pi
                for e in (1, -1):
                    R.turned("b-tin", [(q_ - wide / 2, 0), (q_ - wide / 2, tall), (q_ + wide / 2, tall), (q_ + wide / 2, 0)], top, 24, up=f * e, share=share, a0=-math.pi * share, dens=.9)
            if work in READY:
                R.guests.append(dict(stand=stand, work=work, at=[float(v) for v in top + UP * up], size=list(size), turn=turned_to(f) * R.hand))
            R.stands[stand] = {"top": round(high, 3)}
            lit(R, top + UP * (up + size[1] * .45), f, np.cross(UP, f), max(size[:2]), shine, True)


def figures(R):
    """The two figures of the halls, and their lamps: the standing one is lit from the feet to the head."""
    for g in R.guests:
        if g["stand"] in HALLS:
            work, size, turn = HALLS[g["stand"]]
            g |= dict(work=work, size=list(size), turn=turn)
            lamp = min((l for l in R.lamps if l["kind"] == "beam" and l["spread"] == 32), key=lambda l: np.linalg.norm(np.array(l["to"]) - g["at"]))
            if size[1] > 1:
                lamp["to"], lamp["spread"], lamp["power"] = [g["at"][0], Y + 1.8, g["at"][2]], 44, 14
            else:
                lamp["power"] = 6.3


def pieces(R):
    shown(R, HELD)
    # the ring with the mask sits on a rod as thick as a finger
    x, t, size = .42, 4.75, (.0238, .0275, .0266)
    f = unit(PIN.x - PIN.u * .55)
    side = np.cross(UP, f)
    top = arm(R, t, 1.47, x)
    big = arm(R, t + .20, 1.62, x * .62)
    for p, k in ((top, 1), (big, 4)):
        R.turned("b-tin", [(.004, -.016), (.022 * k ** .5, -.006), (.023 * k ** .5, 0), (.021 * k ** .5, .001), (.0105 * k, .0015), (.0100 * k, .008 * k), (1e-9, .0082 * k)], p, 24, dens=1.4)
        R.turned("b-cradle", [(.0070 * k, .0080 * k), (.0066 * k, .0215 * k), (.0045 * k, .0240 * k), (1e-9, .0245 * k)], p, 20, dens=1.4)  # the finger: dark, and no higher than the hoop
        R.guests.append(dict(stand="body-east-10", work="zen18948056", at=[float(v) for v in p + f * .003 * k], size=[v * k for v in size], turn=turned_to(f), **({"scale": k} if k != 1 else {})))
        q = p + UP * .014 * k
        beam(R, q + f * .95 + UP * 1.35 + side * .35, q, 1.3, (1, .90, .76), (.05, .05), 15 + 1.2 * k)
        beam(R, q + f * .55 + UP * .7 - side * 1.15, q, .8, (1, .80, .60), (.05, .05), 16 + 1.2 * k)
        beam(R, q + f * 1.5 + UP * .55, q, 2.2, (1, .92, .80), (1.0, .8), 66)  # what the gold mirrors
    R.stands["body-east-10"] = {"top": round(float(top[1]) - Y, 3)}


def mirror(R):
    """Where in the east somebody is missing, in the west stands a hand mirror as high as a person: whoever comes in stands before it. Its face is drawn a little round, so that it holds the whole room and nobody's features."""
    r, lean = .95, 5
    c, s = math.cos(math.radians(lean)), math.sin(math.radians(lean))
    face, rise = unit(-_d * c + UP * s), unit(UP * c + _d * s)
    side = np.cross(rise, face)
    m = GLASS_AT + UP * 2.08
    v = np.linspace(0, 1, 15)
    R.turned("b-mirror", np.stack([r * v[::-1] + 1e-9, .070 * (1 - v[::-1] ** 2)], 1), m, 72, axis=face, dens=1.6, flat=True)
    R.turned("b-tin", [(1e-9, -.042), (r * .5, -.040), (r + .004, -.032), (r + .030, -.024), (r + .040, -.006), (r + .030, .012), (r + .010, .018), (r - .006, .012), (r - .012, -.004)], m, 72, axis=face, dens=.8, cuts=(1, 2))
    n = 128
    for g in np.arange(n) * TAU / n:
        ball(R, "b-tin", m + (side * math.cos(g) + rise * math.sin(g)) * (r + .012) + face * .017, .0135, face, 8, 4, .8, .5)
    # the handle: a leaf where it meets the disc, a drawn shaft with three rolls, and a dark foot that lets it stand
    q = m - rise * (r + .02)
    h = float(q[1]) - Y
    R.turned("b-tin", [(.060, .055), (.060, .12), (.034, .21), (.046, .24), (.046, .27), (.031, .30), (.027, h - .50), (.030, h - .23), (.046, h - .21), (.046, h - .19), (.034, h - .17), (.050, h - .13), (.078, h - .07), (.052, h - .02), (.030, h + .03)], q * [1, 0, 1] + [0, Y, 0], 28, dens=.9)
    R.turned("b-cradle", [(.46, -.01), (.46, .018), (.44, .028), (.30, .034), (.19, .042), (.10, .062), (.062, .10), (1e-9, .11)], q * [1, 0, 1] + [0, Y, 0], 48, dens=.7, cuts=(2, 3, 4, 5))
    for e in (-1, 1):  # two leaves of wire hold the disc from below
        g = np.linspace(0, 1, 26)[:, None]
        way = q - UP * .10 + side * e * (.05 + .50 * g ** .8) + rise * (.34 * g ** 1.9 + .02) - face * (.030 + .02 * np.sin(np.pi * g))
        R.tube("b-tin", way, np.linspace(.016, .006, 26), 8, dens=.8)
        w = np.linspace(0, TAU * 1.4, 40)
        o = way[-1] + (rise * (np.sin(w) * .035 * (1 - w / 11))[:, None] + side * e * ((1 - np.cos(w)) * .035 * (1 - w / 11))[:, None])
        R.tube("b-tin", o, np.linspace(.006, .003, 40), 7, dens=.8)
    # a circle on the floor: the place before the mirror
    o = GLASS_AT - _d * 2.1 + UP * .0014
    g = np.linspace(0, TAU, 49)
    n = np.cos(g)[:, None] * _d + np.sin(g)[:, None] * _l
    for rad, wide in ((.62, .014), (.57, .005)):
        inlay(R, o + n * rad, n, wide)
    beam(R, m + face * 2.6 + side * 2.0 + UP * 1.9, m, 5, (1, .93, .82), (2.2, 2.2), 70)
    beam(R, m + face * 1.6 - side * 2.6 + UP * .8, m, 3, (1, .80, .60), (1.6, 1.6), 70)
    beam(R, m - face * 1.0 + UP * 2.2, m - face * 2.4, 34, (1, .88, .74), (1.4, .2), 110)  # the wall behind it


def lights(R):
    c = WEAR + UP * 1.6
    beam(R, c + WHO.f * 3.6 + WHO.s * 1.3 + UP * 2.7, c + UP * .20, 56, (1, .87, .68), (.55, .55), 48)  # the ornaments: one strong lamp from the front
    beam(R, c + WHO.f * 2.8 - WHO.s * 2.4 + UP * 1.6, c + UP * .3, 26, (1, .82, .58), (.45, .45), 54)
    beam(R, c + WHO.f * 2.2 + WHO.s * .5 - UP * 1.45, c - UP * .5, 16, (1, .88, .72), (.10, .10), 80)  # low: ankles and toes


def clasplight(R):
    beam(R, PIN.at(-2.3, .9, -1.6), PIN.at(-.3, .12, -.3), 3, (1, .86, .72), (.5, .3), 76)  # the forged foot under the spring, else a black hole at the door
    # the clasp: one long cool light from the side of the shaft, one warm from behind, each on its own part
    for t, h, x, to, power, spread, colour in ((-1.9, 4.45, 2.6, (0, 1.2, 0), 40, 52, (1, .90, .78)), (.9, 4.45, -2.4, (.1, 1.3, -.2), 18, 56, (1, .70, .46)), (3.6, 2.6, 3.2, (4.4, 3.3, -.2), 52, 66, (1, .95, .88)), (6.2, 4.4, 2.6, (6.4, 2.3, 0), 58, 60, (1, .95, .88)), (8.2, 4.45, 1.9, (8.9, 1.5, 0), 40, 40, (1, .93, .84)), (5.4, 4.45, -2.6, (5.2, 1.4, 0), 30, 64, (1, .72, .48))):
        beam(R, PIN.at(t, h, x), PIN.at(*to), power, colour, (.22, .22), spread)


def broad(R, warm):
    """One soft light for the whole ring: on the red walls, up to the ceiling, back to the inner wall. No corner stays black."""
    for a in np.linspace(21, 159, 11):
        t = pt(1, a + 90, 0)
        more = 1 + .5 * (math.exp(-((a - FIELD - 26) / 13) ** 2))  # brighter beyond the dark field, behind the straight pin
        beam(R, pt(16.6, a, float(roof(16.6)) - .30), pt(OUTER, a, Y + 1.9), 88 * more, warm, (4.1, 1.3), 104, t)
        beam(R, pt(20.6, a, float(roof(20.6)) - .30), pt(INNER, a, Y + 1.8), 24 if a < 88 else 44, (1, .78, .58), (4.9, 1.3), 110, t)
        beam(R, pt(OUTER - .30, a, Y + .14), pt(19.0, a, Y + 5), 5, (1, .72, .50), (5.9, .05), 140, t)


def gallery(R, west):
    floor(R, west)
    wall(R, west)
    dome_(R, "b-vault", roof, inner, outer, A0 - .1, A1 + .1, 10, na=6, nr=14)
    for r, s in ((OUTER, -1), (INNER, 1)):
        rope(R, r, s, Y + .045, .045, 96)
        rope(R, r, s, float(roof(r)) - .05, .050, 72, 6)
    ends(R)
    broad(R, (1, .86, .70) if west else (1, .90, .78))
    if west:
        R.hand = -1  # built as the east and turned round: what is not turned with it, the works, is told so
        clasp(R, SPRUNG)
        fork(R, SPRUNG, 6.6)
        mirror(R)
        shown(R, GLASS)
        free(R)
        coming(R, "west")
        south.torc(R, TORC)
        south.before(R, TORC, TRUE, "body-west-13", "zen18946607", (.1578, .1406, .0156))
        south.torclight(R, TORC)
        clasplight(R)
        return
    R.hand = 1
    clasp(R, PIN)
    clasplight(R)
    wearer(R, WHO)
    straight(R, OLD)
    hairpin(R)
    pieces(R)
    lights(R)
    straight(R, SISTER)
    shown(R, FAMILY)
    groups.body(R, sys.modules[__name__])  # everyday forms, modelled
    coming(R, "east")


def ceiling(R, a0, a1):
    dome_(R, "b-vault", lambda r: Y + 4.62 + 0 * np.asarray(r, float), lambda a: 0 * a + 11.27, lambda a: 0 * a + EDGE + .1, a0, a1, 2, na=6, nr=8)


def lead(R, part, z):
    beam(R, pt(EDGE - 1.6, z, Y + 4.3), pt(EDGE, z, Y + 2.0), 110, (1, .80, .62), (2.4, .3), 150)
    beam(R, pt(17.4, z, Y + 4.25), pt(17.4, z, Y), 90, (1, .90, .78), (3.0, 3.0), 150)
    beam(R, pt(16.6, z, Y + 3.0), pt(11.3, z, Y + 2.6), 45, (1, .90, .76), (2.4, .5), 120)


# times its file, from the drawings of 67420e2, b8ab592 and 20742fb, carried over to these lamps; the first four, very dark bronzes, are given more light on purpose
SEEN = {"88c18407": .95, "675678f1": 1.1, "zen18946607": .5, "zen18947577": .5, "zen18949287": .5, "zen18949274": .5, "zen18948056": .9, "zen18948056 x4": .9, "8b342c6a": 2.0, "8b342c6a x6": 2.0, "c7281659": 2.0, "c7281659 x2.5": 1.45,
        "1ce7763a": 1.5, "zen18946766": 1.9, "zen18949204": 2.85, "zen18949204 x3": 1.85, "zen4560326": 2.7, "zen4560326 x6": 2.6, "zen18946798": 1.1, "zen18946798 x5": .95, "f35af8dc x6": .75, "tro-TS1130": .75, "e543b1b4": 1.7, "e543b1b4 x3": 1.1}


# Places in the west whose works may come after the bake: what holds them is a part of its own, "west-place-23", which the program hides until the work is there.
ALONE = {15: (101.45, 12.6)} | {23 + i: (122 + 7.6 * i, 23.6) for i in range(6)}
REACH = 2.65  # metres over the floor: from there up no eye comes nearer than one metre
SPAN = 8  # degrees round the ring that change together with distance


def near_by(row):
    """What is small belongs to a part of its own stretch of the ring; what runs a long way stays with its half."""
    if row[8] != "bell_lamp" and row[2][..., 1].min() > Y + REACH:
        row = (*row[:8], "high " + row[8])
    a = np.degrees(np.arctan2(np.abs(row[2][:, 0]), -row[2][:, 2]))
    for no, (bearing, ring) in ALONE.items():
        if row[0] == "west" and np.all(np.hypot(*(row[2] * [-1, 1, 1] - pt(ring, bearing, 0))[:, [0, 2]].T) < .42):
            return (f"west-place-{no}", *row[1:])
    if row[0] not in ("east", "west") or np.ptp(a) >= 15:
        return row
    if row[0] == "east" and np.linalg.norm(row[2][:, [0, 2]] - WEAR[[0, 2]], axis=1).max() < 2.2:  # who is not there: 50,000 triangles, near only to whoever is near
        return ("east-31", *row[1:])
    r = np.hypot(row[2][:, 0], row[2][:, 2])  # what stands on the floor apart from what lies on the walls, for the program measures from the box round all that belongs together
    return (f"{row[0]}-{(40 if INNER + .6 < r.min() and r.max() < OUTER - .4 else 1) + int(a.mean() // SPAN)}", *row[1:])


# The great wires, and the ornaments that nobody comes nearer to than 0.9 m, may differ from their round by 1.5 mm, everything else by 0.7.
STOUT = ("bar", "clasp", "hoop", "ball", "strand", "stalk")


def room():
    R = Room("body")
    R.back, R.sides = back("body"), 28
    R.pre, R.tie = "b-", "@"
    both(R, gallery)
    halls(R, P_, "body", Y, EDGE, vault, ENTRY, DOOR, ceiling, side="b-wall", end="b-wall", post=(12.4, 15.2, 21.6, 24.2), lampy=(3.15, 3.15), win=None, extra=lead, parts=(3, 6))
    figures(R)
    for l in R.lamps:
        if l["kind"] == "lamp":
            l["power"] *= 1.5  # the red walls of the halls swallow much
    R.lamps += R.late  # of the groups of everyday forms
    settle(R, seen=SEEN)
    R.rows = [near_by(q) for q in R.rows]
    return R


HULL = {"axis": [0, 0], "profile": [[25.2, round(Y, 2)], [25.2, round(Y + 4.9, 2)], [11.3, round(Y + 4.9, 2)]]}
_near = PIN.at(3.55, 1.56, .56)
def pinway_(rod, t):
    if isinstance(rod, Straight):
        return rod.pinline(t)
    if not hasattr(rod, "t0"):
        rod.shape()
    return pinway(rod, t)


def look_at(n, away=.74):
    rod, _, _, t, x, high, size, times, *_ = next(v for v in HELD + GLASS + FAMILY if v[1] == n)
    f = unit(rod.x * np.sign(x) - rod.u * (.55 if rod is PIN else .95))
    big = .17 + size[1] * times  # the true piece and the large one, both whole
    p = (rod.at(t, 0, x) if rod is PIN else pinway_(rod, t) + rod.x * x) * [1, 0, 1] + UP * (Y + high + (.5 * big - .04 if times else .02))
    return p + f * max(away, 1.05 * big + .45 if times else 0) + UP * (.05 if times else .16), p, 54


SHOTS = {
    "row": (OLD.at(-1.0, 1.62, 1.9), OLD.at(3.0, 1.30, .1), 72),
    "head": (OLD.at(-1.7, 1.62, .9), OLD.at(.3, 1.02, 0), 58),
    "spiral": look_at("body-east-4"),
    "coil": look_at("body-east-2"),
    "armlet": look_at("body-east-7"),
    "ring": (PIN.at(4.85, 1.66, .42) + unit(PIN.x - PIN.u * .55) * .75, PIN.at(4.87, 1.57, .38), 46),
    "door": (EYE, WEAR + UP * 1.60 + _l * 2.3, 74),
    "foot": (PIN.at(-2.2, 1.0, -1.7), PIN.at(0, .15, 0), 45),
    "middle": (WEAR - _l * 3.6 - _d * 1.0 + UP * 1.62, WEAR + UP * 1.30, 66),
    "true": (EYE + _d * 8.2, WEAR + UP * 1.55, 60),
    "near": (_near + unit(PIN.x - PIN.u * .55) * .80 + UP * .16, _near - UP * .0, 56),
    "catch": (PIN.at(PIN.L - 1.6, 1.62, 1.75), PIN.at(PIN.L - .15, 1.42, -.1), 60),
    "spring": (PIN.at(-2.2, 1.62, 2.7), PIN.at(1.2, 1.75, -.2), 74),
    "bow": (PIN.at(3.6, 1.62, 3.2), PIN.at(4.6, 2.45, -.2), 78),
    "back": (WEAR + _d * 1.2 - _l * 3.2 + UP * 1.62, PIN.at(4.6, 1.9, 0), 80),
    "sister": (SISTER.at(-1.9, 1.62, 1.9), SISTER.at(3.4, 1.35, .2), 72),
    "family": (SISTER.at(1.7, 1.62, 1.35), SISTER.at(2.6, 1.46, .4), 66),
    "cruciform": look_at("body-east-13", .55),
    "bird": look_at("body-east-21"),
    "bracelet": look_at("body-east-11"),
    "bronze-age": (pt(17.6, 0, Y + 1.62), np.array([2.885, Y + 1.75, -22.213]), 60),
    "anatomy": (pt(20.4, 180, Y + 1.62), np.array([-2.885, Y + 1.2, 22.213]), 50),
}
W_ = np.array([-1, 1, 1])


def before(stand, away=1.0):
    a, high, size, times = next((v[2], v[3], v[4], v[5]) for v in FREE if v[0] == stand)
    o, n = pt(12.6, a, Y), unit(pt(1, a, 0))
    f = unit(n + (pt(12.6, a - 5, 0) - pt(12.6, a, 0)) / 1.0997 * .45)
    p = o + UP * (high + (.09 + size[1] * times * .5 if times else .02))
    return p + f * away + UP * .06, p, 54


_m = GLASS_AT + UP * 1.75
SHOTS |= {k: (e * W_, a * W_, f) for k, (e, a, f) in {
    "west": (EYE, WEAR + UP * 1.60 + _l * .7, 74),
    "glass": (GLASS_AT - _d * 2.1 + UP * 1.62, _m, 62),
    "free": (SPRUNG.at(3.2, 1.62, 4.4), SPRUNG.at(7.4, 1.55, 1.5), 74),
    "athena": look_at("body-west-2", 1.0),
    "han": look_at("body-west-11", 1.0),
    "torc": (TORC.at(1.0, 1.62, -5.6), TORC.at(0, 1.9, 0), 74),
    "true-torc": (TRUE - TORC.u * .75 + UP * 1.62 + TORC.side * .05, TRUE + UP * 1.60, 60),
    "through": (TORC.at(.9, 1.62, -1.6), TORC.at(-1.4, 1.5, .3), 74),
    "comb": look_at("body-west-5", 1.0),
    "parthian": look_at("body-west-3", 1.0),
    "strigil": look_at("body-west-4"),
    "razor": look_at("body-west-1"),
    "glasses": (SPRUNG.at(1.6, 1.62, 2.3), SPRUNG.at(4.3, 1.45, .4), 74),
    "star": before("body-west-14"),
    "propeller": before("body-west-16"),
    "shoe": before("body-west-18"),
    "iron": before("body-west-19", .8),
    "wall": (pt(16.6, 88, Y + 1.62), pt(12.8, 112, Y + 1.35), 74),
    "westback": (WEAR + _d * .6 - _l * 2.6 + UP * 1.62, SPRUNG.at(3.5, 1.6, .6), 80),
}.items()}


def coming_view(a0, r0, a1, r1, high, fov, west=True):
    """What came last, from the walk: bearing and ring of the eye, bearing and ring of the place."""
    k = W_ if west else np.ones(3)
    return pt(r0, a0, Y + 1.62) * k, pt(r1, a1, Y + high) * k, fov


SHOTS |= {
    "north": (pt(16.0, 180, Y + 1.62) * [1, 1, -1], pt(24.2, 6, Y + 3.4), 80), "torcfoot": (np.array([-17.95, Y + 1.62, 3.9]), np.array([-17.34, Y + .3, 6.16]), 60),  # the hall up to its ceiling; the slim foot in the axis of the great torc
    "etui": coming_view(99.5, 13.75, 101.45, 12.7, 1.42, 54), "belt": coming_view(117, 14.6, 119.15, 12.6, 1.05, 54), "leaning": coming_view(146, 16.2, 154, 12.6, 1.35, 70),
    "drums": coming_view(116, 19.6, 134, 23.6, 1.0, 74), "forks": coming_view(135.5, 22.45, 137.2, 23.6, .92, 54), "needle": (PIN.at(6.55, 1.62, 1.12), PIN.at(6.90, 1.33, .42), 54), "desk": coming_view(128.2, 22.35, 129.6, 23.6, .90, 54), "horse": coming_view(158.2, 22.35, 160, 23.6, .94, 54), "rim": coming_view(150.5, 22.45, 152.4, 23.6, .86, 54),
    "scent": look_at("body-west-9", 1.3), "plates": coming_view(92, 16.0, 112, 12.8, 1.2, 74, False), "pair": coming_view(109, 13.75, 111, 12.6, 1.2, 54, False), "collar": coming_view(133, 14.8, 146, 12.6, 1.25, 70, False),
}
_me = sys.modules[__name__]
SHOTS |= {
    "bench": (groups.by(-.75, 4.3, 1.62, _me), groups.by(-.2, .9, 1.18, _me), 62),
    "bench-tools": (groups.at_(-38, 2.35, 1.50, _me), groups.at_(-37, 1.45, .90, _me), 62),
    "bench-rods": (groups.at_(27, 2.40, 1.55, _me), groups.at_(27, 1.45, .95, _me), 62),
    "bench-loops": (groups.by(.27, 2.05, 1.62, _me), groups.by(.27, 1.0, 1.52, _me), 66),
    "entry": (EYE, EYE + unit(_d + _l * .10) * 5, 91.5),  # as wide as the program opens
}

PLACES = (EYE + _d * 5.6 - _l * .3, WEAR - _d * 3.0 + UP * 1.7, pt(18, 100, Y + 1.7), pt(18, 145, Y + 1.7), pt(14.8, 32, Y + 1.7) * W_, (GLASS_AT - _d * 2.1 + UP * 1.7) * W_, pt(18, 100, Y + 1.7) * W_, pt(18, 145, Y + 1.7) * W_, pt(18.2, 0, Y + 2.0), pt(18.2, 180, Y + 2.0))
CAPTURES = [{"file": f"cap-{i + 1}.npy", "at": r3(p)} for i, p in enumerate(PLACES)]


def blocked():
    """Outlines on the floor of what is lower than 2.1 m: nobody walks through a pin or into the place where nobody stands."""
    out = []

    def add(what, side, P):
        out.append({"what": f"{what}, {side}", "floor": round(Y, 2), "high": 2.1, "poly": [[round(float(p[0]) * (1 if side == "east" else -1), 3), round(float(p[2]), 3)] for p in P]})
    strip = lambda C, X, w: [*(C + X * w), *(C - X * w)[::-1]]
    for side, F in (("east", PIN), ("west", SPRUNG)):
        add("the spring", side, [F.at(t, 0, x) for t, x in ((-1.15, -.62), (1.15, -.62), (1.15, .62), (-1.15, .62))])
        t = np.array([1.15, 2.6, 4.2, 5.8, 7.4, 9.5])
        C = pinway(F, t)
        T = np.gradient(C * [1, 0, 1], axis=0)
        add("the pin", side, strip(C, unit(np.cross(T, UP)), .10))
    add("the catch", "west", [SPRUNG.at(t, 0, x) for t, x in ((7.9, -.28), (9.7, -.28), (9.7, .25), (7.9, .25))])
    add("the straight pin", "east", strip(OLD.at(np.array([0, OLD.L]), 0, 0), OLD.x, .12))
    add("the second pin", "east", strip(SISTER.at(np.array([-.05, SISTER.L]), 0, 0), SISTER.x, .07))
    for e in (1, -1):
        add("an end of the great torc", "west", [TORC.at(x * e, 0, z) for x, z in ((1.30, -.20), (2.62, -.20), (2.62, .20), (1.30, .20))])
    add("the wound head", "east", [OLD.at(t, 0, x) for t, x in ((-.12, -.50), (.12, -.50), (.12, .50), (-.12, .50))])
    add("the bench of the jeweller", "east", groups.body_outline(_me))
    g = np.linspace(0, TAU, 17)[:-1]
    add("the place where nobody stands", "east", WEAR + _d * .15 + (STEP[0] * np.cos(g))[:, None] * _d + (STEP[1] * np.sin(g))[:, None] * _l)
    add("the great mirror", "west", [GLASS_AT + _d * a + _l * b for a, b in ((-.22, -.97), (.22, -.97), (.22, .97), (-.22, .97))])
    return out


def export():
    R = room()
    R.export(skins.table("body"), covers=["body-hall-north", "body-hall-south", "body-east", "body-west"], captures=CAPTURES, hull=HULL, blocked=blocked(), near=lambda who, P: (.0038 * max(1, P[:, 1].min() - Y - 1.62), 36) if who[:4] == "high" else (.0024, 30) if who == "bar" else (.0018, 30) if who == "hoop" else (.0015, 30) if who in STOUT else (.0005, 12) if who in ("cup", "desk", "small_desk") else (.0012, 28) if who == "rear" else (.0007, 14) if who == "bell_lamp" else (.0012, 24) if who in ("post", "arm", "coming", "stalk", "stand") else (.0007, 16), middle=(lambda who: (.0012, 40) if who in ("cup", "rear") else (.0035, 50) if who in STOUT or who in groups.FINE else (.007, 75), 6, 18, {"east-30": 2.0, "east-31": 3.0, "east-32": 2.6}), far=("ball", "high ball", "drops", "held", "leant", "rear", "inlay", "arm", "second"), coarse=lambda who: (.020, 150) if who in ("hoop", "cup") else (.029, 180),
             shots=[dict(name=k, eye=r3(e), at=r3(a), fov=f) for k, (e, a, f) in SHOTS.items()])


if __name__ == "__main__":
    export()
