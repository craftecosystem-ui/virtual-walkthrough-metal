"""Body: how metal holds on to us. East: one great clasp, its spring, bow, pin and catch; behind the catch the ornaments of someone who is not there. West: the envelope only, until the east is accepted."""
import math

import numpy as np

import skins
from clasp import UP, Clasp, Wearer, clasp, wearer, ball, bar
from parts import *
from ring import A0, A1, Room, plan, pt, r3, smooth, soften, unit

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
WHO = Wearer(EYE, WEAR, 1.65)  # the ornaments stand from the floor to 2.95 m


class Straight:
    """The older sister of the clasp: a straight pin with a head of wound wire, without spring and without catch. It lies on two forks and points to the same place."""
    L, HEAD, TIP = 6.5, 1.02, .88

    def __init__(s, foot, to, side):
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
        return float(np.interp(t, [0, .5, s.L - 1.4, s.L], [.050, .044, .034, .006]))


OLD = Straight(EYE * [1, 0, 1] + [0, Y, 0] + _d * 5.5 - _l * 2.25, WEAR - _l * 2.1, _l)
PANELS = 84  # sheets of the outer wall, each as wide as a third of its picture
SHEET = (A1 - A0) / PANELS


def field():
    """The first of the sheets of wall that lie behind the ornaments as one sees them from the door: they stay dark and quiet, so that the gold stands out."""
    q = WEAR + _d * np.linspace(0, 12, 6001)[:, None]
    p = q[int(np.argmin(np.abs(np.hypot(q[:, 0], q[:, 2]) - OUTER)))]
    return round((math.degrees(math.atan2(p[0], -p[2])) - A0) / SHEET - 6)


FIRST = field()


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


def rope(R, r, sign, y, thick, n):
    """A cord of twisted wire, laid along the wall."""
    a = np.linspace(A0 + .02, A1 - .02, n + 1)
    C, _ = line(lambda q: 0 * q + r, A0 + .02, A1 - .02, n, y, thick * .8, sign)
    R.tube("b-rope", C, thick, 8, dens=.5)


def ends(R):
    """The two walls with the doors."""
    for part, b, s in (("north", A0, 1), ("south", A1, -1)):
        f = lambda r, y, b=b: pt(r, b, Y + y)
        n = unit(pt(1, b + 90 * s, 0))
        pierced(R, "b-wall", f, INNER - .02, OUTER + .02, ENTRY[part], DOOR["w"], DOOR["spring"], DOOR["rise"], lambda x: roof(x) - Y + .02, n, side=6, rows=(4, 5), n=8)
        frame(R, "b-tin", f, n, ENTRY[part], DOOR["w"], DOOR["spring"], DOOR["rise"], prof=((.030, .034), (.095, .020)), n=8, steps=9)


def floor(R, west):
    ground(R, lambda a: 0 * a + INNER - .02, lambda a: 0 * a + OUTER + .03, A0 - .1, A1 + .1, Y, n=96, parts=8, skin="b-floor", rows=8)
    if west:
        return
    # a fine line runs from the door, under the pin, to the one it held, and round the place where nobody stands
    p = np.stack([PIN.at(t, .0014, 0) for t in np.linspace(1.6, PIN.L + .4, 9)])
    inlay(R, p, np.repeat(PIN.x[None], 9, 0), .012)
    g = np.linspace(0, TAU, 65)
    c = WEAR + _d * .15 + [0, .0014, 0]
    q = (2.60 * np.cos(g))[:, None] * _d + (1.45 * np.sin(g))[:, None] * _l
    n = unit(np.cos(g)[:, None] * _d / 2.60 + np.sin(g)[:, None] * _l / 1.45)
    inlay(R, c + q, n, .014)
    inlay(R, c + q * .965, n, .005)


def arm(R, t, high, x, rod=None):
    """A small arm of the clasp's own wire: wound round the pin, it rises like a thorn and carries a dish."""
    rod = rod or PIN
    p, r = rod.pinline(np.array([t]))[0], rod.pinr(t)
    g = np.linspace(0, TAU * 3.25, 53)
    d = unit(rod.pinline(np.array([t + .1]))[0] - p)
    up = unit(UP - d * (UP @ d))
    X = rod.x * (1 if x > 0 else -1)
    coil = p + d * (np.linspace(-.055, .055, 53))[:, None] + (r + .009) * (np.cos(g)[:, None] * up + np.sin(g)[:, None] * X)
    top = p * [1, 0, 1] + [0, Y + high, 0] + X * abs(x)
    a = coil[-1]
    way = np.concatenate([coil, [a + X * .055 + d * .012 - UP * .004, a + X * (.6 * abs(x) + .02) + UP * .03, (a * [1, 0, 1] + top * [1, 0, 1]) / 2 + X * abs(x) * .35 + UP * (a[1] + (top[1] - a[1]) * .30), top - UP * (top[1] - a[1]) * .38, top - UP * .10, top]])
    from scipy.interpolate import CubicSpline
    k = way[52:]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(k, axis=0), axis=1))]
    way = np.concatenate([way[:52], CubicSpline(s, k)(np.linspace(0, s[-1], 26))])
    R.tube("b-tin", way, np.r_[np.linspace(.004, .009, 12), np.full(40, .009), np.linspace(.009, .0065, 26)], 8, dens=.7)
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
    lean = 24
    c, s = math.cos(math.radians(lean)), math.sin(math.radians(lean))
    top = arm(R, 3.45, 1.44, .36)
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
        beam(R, p + f * .95 + UP * 1.75 + side * .35, p, 1.9 * k / 7, (1, .93, .84), (.05, .05), 14 + wide * 45)
        beam(R, p + f * .55 + UP * .9 - side * 1.15, p, 1.1 * k / 7, (1, .80, .60), (.05, .05), 16 + wide * 45)


# The other works on the pin: stand, work, place along the pin, side and height of its arm, size, how many times it is enlarged behind (0: not at all, its pictures are too coarse),
# median brightness of its metal, and the points where it may be touched, in metres from the middle of its foot, z of its back there.
HELD = [
    (PIN, "body-east-6", "f35af8dc", 2.35, .40, 1.44, (.0091, .0520, .0032), 6, .254, [(0, .028, -.0010), (0, .003, -.0010)]),
    (OLD, "body-east-4", "zen18949204", 1.00, .40, 1.44, (.0957, .0464, .0167), 2.5, .11, [(-.030, .0070, 0), (.0245, .0020, .002)]),
    (OLD, "body-east-2", "zen18949287", 1.75, .40, 1.44, (.0630, .0668, .0334), 0, .0112, [(-.016, .055, -.015), (.017, .055, -.015)]),
    (OLD, "body-east-9", "zen18946798", 2.45, .40, 1.44, (.0302, .0532, .0136), 2, .33, [(0, .0115, -.002)]),
    (OLD, "body-east-3", "zen18949274", 3.20, .40, 1.44, (.0578, .0766, .0310), 0, .0214, [(0, .020, -.011), (-.011, .070, -.004)]),
    (OLD, "body-east-5", "zen4560326", 3.90, .40, 1.44, (.0443, .0430, .0097), 5, .073, [(-.0195, .0125, -.001), (.0195, .0125, -.001), (0, .0415, -.001)]),
    (OLD, "body-east-7", "zen18947577", 4.65, .40, 1.44, (.0825, .0780, .0163), 0, .015, [(-.002, .0625, .007)]),
    (OLD, "body-east-8", "zen18946766", 5.35, .40, 1.44, (.1449, .0396, .0288), 0, .070, [(-.051, .024, .002), (.051, .024, .002)]),
]


def held(R, top, f, lean, work, stand, size, times, touch, ground):
    """A work held from behind by thin pegs, on a pale disc or, enlarged, on a small boss with arms."""
    c, s = math.cos(math.radians(lean)), math.sin(math.radians(lean))
    face, rise, side = unit(f * c + UP * s), unit(UP * c - f * s), np.cross(UP, f)
    w, h, d = (v * times for v in size)
    k = min(times, 3)
    gap = d / 2 + (.006 if ground else .022)
    foot = top + face * gap - rise * h / 2
    if ground:
        r = .5 * math.hypot(w, h) + .010
        R.turned("b-tin", [(1e-9, -.022), (.010, -.020), (.016, -.012), (r - .003, -.007), (r, -.003), (r, .002), (r - .004, .003)], top, 40, axis=face, dens=1.6)
        R.turned("b-pale", [(r - .004, .0010), (1e-9, .0015)], top, 40, axis=face, dens=2.4)
    else:
        R.turned("b-tin", [(.010, -.014), (.014, -.004), (.011, .006), (1e-9, .007)], top, 16, axis=face, dens=.8)
    for x, y, z in touch:
        q = foot + side * x * times + rise * y * times + face * z * times
        flat = q - face * ((q - top) @ face)
        if ground:
            way = [flat, q - face * .002, q + face * .001]
        else:
            way = [top, top + (flat - top) * .5 + face * .001, flat, q - face * .002, q + face * .001]
        R.tube("b-tin", np.stack(way), .0011 * k, 7, dens=.8)
    R.guests.append(dict(stand=stand, work=work, at=[float(v) for v in foot], size=[w, h, d], turn=turned_to(f), pose=tip(lean), **({"scale": times} if times != 1 else {})))


def straight(R, F):
    """The straight pin: drawn wire, its end wound flat to a head as large as a shield, a cord of finer wire where head and shaft meet, and the two forks it lies on."""
    t = np.linspace(-.02, F.L, 30)
    bar(R, "b-tin", F.pinline(t), UP, [F.pinr(v) for v in t], [F.pinr(v) for v in t], n=14, caps=(False, True))
    turns = 5
    g = np.linspace(0, TAU * turns, 40 * turns + 1)
    rad = np.interp(g, [0, TAU * .5, TAU * turns], [.0, .070, .50])
    thick = np.interp(g, [0, TAU * (turns - .5), TAU * turns], [.041, .041, .012])
    c = F.pinline(0.0)
    C = c - F.u * (.020 + .05 * (1 - rad / .5))[:, None] + F.x * (rad * np.cos(g))[:, None] + UP * (rad * np.sin(g))[:, None]  # a little domed towards the door
    bar(R, "b-tin", C[6:], F.u, thick[6:], thick[6:], n=12, caps=(True, True))
    ball(R, "b-gold", c - F.u * .070, .094, -F.u, 28, 9, .50, .5)
    g = np.linspace(0, TAU * 7, 113)
    way = F.pinline(np.linspace(.06, .24, 113)) + .059 * (np.cos(g)[:, None] * UP + np.sin(g)[:, None] * F.x)
    R.tube("b-gold", way, .010, 7, dens=.8)
    for v in (.62, F.L - 1.0):
        p, q = F.pinline(v), F.pinr(v)
        top = float(p[1]) - Y - q
        R.turned("b-cradle", [(.20, -.01), (.20, .012), (.185, .020), (.125, .023), (.080, .0255), (.045, .028), (.026, .055), (.022, .4), (.022, top - .09), (.034, top - .055), (1e-9, top - .03)], p * [1, 0, 1] + [0, Y, 0], 24, dens=.7, cuts=(2, 3, 4, 5))
        g = np.radians(np.linspace(200, 340, 11))
        R.tube("b-cradle", p + F.x * (np.cos(g) * (q + .020))[:, None] + UP * (np.sin(g) * (q + .020))[:, None], .013, 8, dens=.5)
        for v in (g[0], g[-1]):
            ball(R, "b-cradle", p + (F.x * math.cos(v) + UP * math.sin(v)) * (q + .020), .016, UP, 10, 6)
    # its light: the head looks to the door and is seen from there at once
    h = c - F.u * .02
    beam(R, h - F.u * 1.7 + F.x * 1.5 + UP * 2.6, h, 26, (1, .94, .85), (.18, .18), 34)
    m = F.pinline(4.0)
    beam(R, m + F.x * 2.0 + UP * 3.0, m, 16, (1, .92, .80), (1.6, .15), 70, F.u)


def pieces(R):
    for rod, stand, work, t, x, high, size, times, shine, touch in HELD:
        f = unit(rod.x * np.sign(x) - rod.u * (.55 if rod is PIN else .95))
        side = np.cross(UP, f)
        top = arm(R, t, high, x, rod)
        held(R, top + UP * .012, f, 20, work, stand, size, 1, touch, True)
        R.stands[stand] = {"top": round(float(top[1]) + .012 - Y, 3)}
        spots = [(top, max(size[:2]))]
        if times:
            big = arm(R, t + .20, high + .06 + size[1] * times * .5 + .10, x * .62, rod)
            held(R, big, f, 6, work, stand, size, times, touch, False)
            spots.append((big, max(size[:2]) * times))
        power = min((.25 / shine) ** .65, 3.2)
        for p, wide in spots:
            a = 15 + wide * 50
            k = 1.9 * power * (a / 18) ** 2
            if shine > .03:
                beam(R, p + f * .95 + UP * 1.75 + side * .35, p, k, (1, .90, .76), (.05, .05), a)
                beam(R, p + f * .55 + UP * .9 - side * 1.15, p, k * .55, (1, .80, .60), (.05, .05), a + 2)
            else:  # dark patina: broad soft light from both sides and a little from behind, so that its edges shine; hardly any from the front
                for e, back in ((1, .10), (-1, .10), (.5, -.55)):
                    beam(R, p + side * 1.15 * e + f * back + UP * .75, p + f * .02, k * 1.05, (1, .93, .84), (.35, .35), a + 8)
    # the ring with the mask sits on a rod as thick as a finger
    x, t, size = .42, 4.75, (.0238, .0275, .0266)
    f = unit(PIN.x - PIN.u * .55)
    side = np.cross(UP, f)
    top = arm(R, t, 1.47, x)
    big = arm(R, t + .20, 1.60, x * .62)
    for p, k in ((top, 1), (big, 2.5)):
        R.turned("b-tin", [(.004, -.016), (.030 * k ** .5, -.006), (.031 * k ** .5, 0), (.029 * k ** .5, .001), (.0105 * k, .0015), (.0100 * k, .008 * k), (1e-9, .0082 * k)], p, 24, dens=1.4)
        R.turned("b-cradle", [(.0070 * k, .0080 * k), (.0066 * k, .0215 * k), (.0045 * k, .0240 * k), (1e-9, .0245 * k)], p, 20, dens=1.4)  # the finger: dark, and no higher than the hoop
        R.guests.append(dict(stand="body-east-10", work="zen18948056", at=[float(v) for v in p + f * .003 * k], size=[v * k for v in size], turn=turned_to(f), **({"scale": k} if k != 1 else {})))
        q = p + UP * .014 * k
        beam(R, q + f * .95 + UP * 1.35 + side * .35, q, 2.6, (1, .93, .84), (.05, .05), 15 + 1.2 * k)
        beam(R, q + f * .55 + UP * .7 - side * 1.15, q, 1.5, (1, .80, .60), (.05, .05), 16 + 1.2 * k)
    R.stands["body-east-10"] = {"top": round(float(top[1]) - Y, 3)}


def lights(R):
    c = WEAR + UP * 1.6
    beam(R, c + WHO.f * 3.6 + WHO.s * 1.3 + UP * 2.7, c + UP * .20, 78, (1, .90, .74), (.55, .55), 48)  # the ornaments: one strong lamp from the front
    beam(R, c + WHO.f * 2.8 - WHO.s * 2.4 + UP * 1.6, c + UP * .3, 34, (1, .84, .62), (.45, .45), 54)
    beam(R, c + WHO.f * 2.2 + WHO.s * .5 - UP * 1.45, c - UP * .5, 16, (1, .88, .72), (.10, .10), 80)  # low: ankles and toes
    # the clasp: one long cool light from the side of the shaft, one warm from behind, each on its own part
    for t, h, x, to, power, spread, colour in ((-1.9, 4.45, 2.6, (0, 1.2, 0), 40, 52, (1, .95, .88)), (.9, 4.45, -2.4, (.1, 1.3, -.2), 18, 56, (1, .70, .46)), (3.6, 2.6, 3.2, (4.4, 3.3, -.2), 52, 66, (1, .95, .88)), (6.2, 4.4, 2.6, (6.4, 2.3, 0), 58, 60, (1, .95, .88)), (8.2, 4.45, 1.9, (8.9, 1.5, 0), 40, 40, (1, .93, .84)), (5.4, 4.45, -2.6, (5.2, 1.4, 0), 30, 64, (1, .72, .48))):
        beam(R, PIN.at(t, h, x), PIN.at(*to), power, colour, (.22, .22), spread)


def broad(R, warm):
    """One soft light for the whole ring: on the red walls, up to the ceiling, back to the inner wall. No corner stays black."""
    for a in np.linspace(21, 159, 11):
        t = pt(1, a + 90, 0)
        beam(R, pt(16.6, a, float(roof(16.6)) - .30), pt(OUTER, a, Y + 1.9), 88, warm, (4.1, 1.3), 104, t)
        beam(R, pt(20.6, a, float(roof(20.6)) - .30), pt(INNER, a, Y + 1.8), 40, warm, (4.9, 1.3), 110, t)
        beam(R, pt(OUTER - .30, a, Y + .14), pt(19.0, a, Y + 5), 5, (1, .72, .50), (5.9, .05), 140, t)


def gallery(R, west):
    floor(R, west)
    wall(R, west)
    dome_(R, "b-vault", roof, inner, outer, A0 - .1, A1 + .1, 10, na=6, nr=14)
    for r, s in ((OUTER, -1), (INNER, 1)):
        rope(R, r, s, Y + .045, .045, 96)
        rope(R, r, s, float(roof(r)) - .05, .050, 96)
    ends(R)
    broad(R, (1, .86, .70) if west else (1, .95, .88))
    if west:
        return
    clasp(R, PIN)
    wearer(R, WHO)
    straight(R, OLD)
    hairpin(R)
    pieces(R)
    lights(R)


def ceiling(R, a0, a1):
    dome_(R, "b-vault", lambda r: Y + 4.62 + 0 * np.asarray(r, float), lambda a: 0 * a + 11.27, lambda a: 0 * a + EDGE + .1, a0, a1, 2, na=6, nr=8)


def lead(R, part, z):
    beam(R, pt(EDGE - 1.6, z, Y + 4.3), pt(EDGE, z, Y + 2.0), 110, (1, .80, .62), (2.4, .3), 150)
    beam(R, pt(17.4, z, Y + 4.25), pt(17.4, z, Y), 90, (1, .90, .78), (3.0, 3.0), 150)
    beam(R, pt(16.6, z, Y + 3.0), pt(11.3, z, Y + 2.6), 45, (1, .90, .76), (2.4, .5), 120)


def room():
    R = Room("body")
    R.pre = "b-"
    both(R, gallery)
    halls(R, P_, "body", Y, EDGE, vault, ENTRY, DOOR, ceiling, side="b-wall", end="b-wall", post=(12.4, 15.2, 21.6, 24.2), lampy=(3.15, 3.15), win=None, extra=lead, parts=(3, 6))
    return R


HULL = {"axis": [0, 0], "profile": [[25.2, round(Y, 2)], [25.2, round(Y + 4.9, 2)], [11.3, round(Y + 4.9, 2)]]}
_near = PIN.at(3.55, 1.56, .56)
def look_at(n, away=.74):
    rod, _, _, t, x, high, size, times, *_ = next(v for v in HELD if v[1] == n)
    f = unit(rod.x * np.sign(x) - rod.u * (.55 if rod is PIN else .95))
    p = rod.at(t, 0, x) * [1, 0, 1] + UP * (Y + high + (.10 + .5 * size[1] * times if times else .02))
    return p + f * away + UP * .16, p, 52


SHOTS = {
    "row": (OLD.at(-1.0, 1.62, 1.9), OLD.at(3.0, 1.30, .1), 72),
    "head": (OLD.at(-1.7, 1.62, .9), OLD.at(.3, 1.02, 0), 58),
    "spiral": look_at("body-east-4"),
    "coil": look_at("body-east-2"),
    "armlet": look_at("body-east-7"),
    "ring": (PIN.at(4.75, 1.62, .42) + unit(PIN.x - PIN.u * .55) * .50, PIN.at(4.8, 1.55, .40), 46),
    "door": (EYE, WEAR + UP * 1.60 + _l * 2.3, 74),
    "middle": (WEAR - _l * 5.0 + _d * .2 + UP * 1.62, WEAR + UP * 1.55 + _d * .1, 72),
    "true": (EYE + _d * 8.2, WEAR + UP * 1.55, 60),
    "near": (_near + unit(PIN.x - PIN.u * .55) * .80 + UP * .16, _near - UP * .0, 52),
    "catch": (PIN.at(PIN.L - 1.6, 1.62, 1.75), PIN.at(PIN.L - .15, 1.42, -.1), 60),
    "spring": (PIN.at(-2.2, 1.62, 2.7), PIN.at(1.2, 1.75, -.2), 74),
    "bow": (PIN.at(3.6, 1.62, 3.2), PIN.at(4.6, 2.45, -.2), 78),
    "back": (WEAR + _d * 1.2 - _l * 3.2 + UP * 1.62, PIN.at(4.6, 1.9, 0), 80),
}
W_ = np.array([-1, 1, 1])
CAPTURES = [{"file": f"cap-{i + 1}.npy", "at": r3(p)} for i, p in enumerate((pt(17.6, 38, Y + 1.7), pt(17.6, 70, Y + 1.7), pt(18, 110, Y + 1.7), pt(18, 145, Y + 1.7), pt(18, 90, Y + 1.7) * W_, pt(18.2, 0, Y + 2.0), pt(18.2, 180, Y + 2.0)))]


def export():
    R = room()
    R.export(skins.table("body"), covers=["body-hall-north", "body-hall-south", "body-east", "body-west"], captures=CAPTURES, hull=HULL,
             shots=[dict(name=k, eye=r3(e), at=r3(a), fov=f) for k, (e, a, f) in SHOTS.items()])


if __name__ == "__main__":
    export()
