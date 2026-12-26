"""Lamp: the room is one lamp. One walks on its dark oil; the bowl's wall swings up on the outer side, and in its spouts, where the flames would be, stand the works."""
import json
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "rings-high"))
from parts import frame, ground, halls, half, pierced
from ring import A0, A1, OUT, TAU, WORK, Room, faces, plan, pt, r3, smooth, soften, unit

P_ = plan()
Y = P_["floors"]["lamp"]
EDGE = P_["lay"]["lamp"]["edge"]
ROOF = np.array(P_["lampRoof"], float)
roof = lambda r: np.interp(r, ROOF[:, 0], ROOF[:, 1])
vault = lambda r: Y + roof(r)
DOOR = dict(w=1.5, spring=2.35, rise=.95)
DOORS = {"north": 17.05, "south": 17.05}
FOOT, LEAN = 18.72, 1.95
wall = lambda y: FOOT + LEAN * np.sqrt(np.maximum(y, 0) / 3.0)  # the bowl leans out, steeper the higher
M = 1 / (19.5 * math.radians(1))  # degrees for a metre along the bowl
# Spouts: bearing, half width, height of the lip, how far the rim rises behind it, tip and place of the work (metres from the axis)
# The goal is the second spout: the highest, the farthest into the room, before a sail of polished brass
SPOUTS = [dict(a=a, w=w, y=y, h=h, tip=t, at=s) for a, w, y, h, t, s in (
    (21.6, .85, 1.08, 1.80, 17.90, 18.40), (37.0, 1.32, 1.55, 2.92, 17.25, 17.90), (68.0, 1.05, 1.12, 2.20, 17.80, 18.32), (93.0, .95, 1.08, 2.40, 17.84, 18.34), (119.0, 1.18, 1.06, 2.60, 17.72, 18.28), (145.5, .98, 1.12, 2.05, 17.82, 18.34))]
LAMP = {"11c7bd3d": 1.2, "83f15d05": .74, "1946d782": .46, "c9244485": 4.2, "fcf2c297": 1.25, "40c2bc86": 1.6, "1dbca904": 1.5, "576fcff6": 1.4,
        "78cc9857": 1.5, "a1bda431": 1.5, "187cc45f": 1.25, "5f677163": 4.0, "cbf81e09": .75}  # a work darker than the others has stronger lamps
BRIGHT = {"11c7bd3d"}  # St Fillan's Bell: a quiet niche of its own, one calm light, a brighter ground
# stand: work, width, height, depth, sacred
WORKS = {"east": {12: ("1946d782", .285, .182, .112, 0), 13: ("83f15d05", .270, .499, .183, 1), 14: ("eaf19353", .134, .338, .128, 0), 15: ("fcf2c297", .258, .309, .257, 0), 16: ("c6cbf2bb", .479, .723, .391, 0), 17: ("c0308e64", .181, .298, .181, 0),
                  1: ("1dbca904", .155, .461, .126, 1), 2: ("6ca1b0e9", .128, .292, .129, 1), 3: ("d2e466c9", .313, .483, .272, 1), 4: ("19f2d33e", .076, .181, .039, 1), 5: ("a2c46e73", .311, .426, .202, 1), 6: ("11c7bd3d", .181, .339, .150, 1),
                  7: ("eeccd2bb", .081, .123, .072, 1), 8: ("a1bda431", .094, .110, .055, 1), 9: ("c2de7dd4", .061, .1695, .033, 1), 10: ("c1c3d5a4", .470, .533, .266, 1), 11: ("2d214e38", .122, .224, .096, 1)},
         "west": {12: ("1c7cbe00", .048, .124, .112, 0), 13: ("de8310ea", .292, .586, .170, 1), 14: ("1034cd8e", .225, .272, .152, 0), 15: ("c9244485", .105, .125, .141, 0), 16: ("b487349b", .142, .229, .141, 1), 17: ("260cdf80", .080, .118, .044, 0),
                  1: ("40c2bc86", .540, .401, .156, 1), 2: ("576fcff6", .100, .183, .084, 1), 3: ("1a9fe5cc", .187, .416, .136, 1), 4: ("07b33958", .179, .396, .047, 1), 5: ("60c29a8c", .189, .494, .204, 1), 6: ("bcceaf7e", .301, .396, .206, 1),
                  7: ("d15b7543", .067, .208, .064, 1), 8: ("40fd0379", .066, .176, .065, 1), 9: ("187cc45f", .144, .172, .144, 1), 10: ("78cc9857", .068, .089, .076, 1), 11: ("d98fb929", .167, .204, .242, 0)}}
HALLS = {"lamp-herald-north": ("5f677163", .146, .203, .140), "lamp-herald-south": ("9f109d60", .081, .234, .084), "lamp-herald-south-2": ("cbf81e09", .152, .305, .101)}

# The lock from the same house as the lamp lies before it, on its back, its works towards the visitor: work, size as it lies, turn (x, y, z, w) and shift of its upright file
LOCK = ("98a093f6", (.272, .071, .230), (-.66834, -.02498, .02777, .74292), (.00114, .01633, .11566))
READY = {w[0] for q in (WORKS["east"], WORKS["west"], HALLS) for w in q.values()} | {LOCK[0]}  # works whose files are here; every other stand stays empty and has no lamp of its own

# Works that cannot stand by themselves, both in the west: how much higher the work stands, and the post under it: radius, top and place before the middle of the work, all measured on its file
HOLD = {"07b33958": (.036, .0055, .036 + .060, -.004),  # a peg goes up into its hollow foot
        "60c29a8c": (0, .030, .1230, -.036)}  # its seat is lost: a plain round post where the seat was


def held(R, work, p, n):
    """A plain dark post on a small foot; returns where the work stands."""
    if work not in HOLD:
        return p
    up, r, top, z = HOLD[work]
    q = p + n * z - [0, .002, 0]
    foot = max(r + .014, .026)
    R.turned("v-dark", soften([(foot, 0), (foot, .007, .002), (r + .002, .010, .002), (r, .016), (r, top + .002), (1e-9, top + .002)], .002, 2), q, 20, dens=2)
    return p + [0, up, 0]


def together(R, g):
    """Szymon Kluger's lamp and lock, the two alone on one stand: the lamp behind, on the visitor's left. Both or none."""
    if not {g["work"], LOCK[0]} <= READY:
        return []
    x, y, z, w = np.array(LOCK[2]) / np.linalg.norm(LOCK[2])
    pose = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    s = math.radians(g["turn"])
    at = lambda a, b: [g["at"][0] + a * math.cos(s) + b * math.sin(s), g["at"][1], g["at"][2] - a * math.sin(s) + b * math.cos(s)]
    return [{**g, "at": at(-.06, -.104)}, {**g, "at": at(0, .031), "work": LOCK[0], "size": list(LOCK[1]), "pose": pose, "shift": list(LOCK[3]), "second": True}]


def rim(a):
    """Height of the rim: low between the spouts, high behind them."""
    a = np.asarray(a, float)
    h = 1.24 + .13 * np.sin(np.radians(a * 7.3)) + .06 * np.sin(np.radians(a * 17 + 40))
    top = 0 * a
    for k, s in enumerate(SPOUTS):
        d = a - s["a"]
        if k == 1:  # the sail: it stays high as far as the work is seen before it from the door
            d = np.where(d < 0, d / (s["w"] * M * 1.35), np.maximum(d - 17.5, 0) / 5.5)
        else:
            d = d / (s["w"] * M * 1.35)
        top = top + ((s["h"] - h) * np.exp(-np.abs(d) ** 2.4)) ** 4
    return np.minimum(h + top ** .25, 2.95)


def beak(u):
    """How far the lip is drawn out, across the spout: a rounded nose, then pinched in like the lip of a clay lamp."""
    return np.maximum(1 - np.abs(u) ** 2.2, 0) ** 3.2


def lip(s, u):
    a = s["a"] + u * s["w"] * M
    g = beak(u)
    y = s["y"] + (rim(a) - .22 - s["y"]) * np.maximum(1 - g, 0) ** 2.4 * .72
    return a, g, y, wall(y) - (wall(s["y"]) - s["tip"]) * g


def across(n):
    v = np.linspace(-1, 1, 2 * n + 3)
    return np.sign(v) * np.abs(v) ** 1.25


ALONG = lambda a: np.radians(np.asarray(a, float)) * 19.5  # metres along the bowl


def spout(R, s, clean):
    us = across(12)

    def hull(u, v):  # from the foot in the oil out to the lip, like the underside of a prow
        a, g, y, _ = lip(s, u)
        return pt(wall(y * np.maximum(v, 0) ** 1.5) - (wall(s["y"]) - s["tip"]) * g * np.maximum(v, 0) ** 2, a, Y + y * np.maximum(v, 0) ** 1.5)

    def bed(u, v):  # the channel in which wick and oil would lie
        a, g, y, r = lip(s, u)
        return pt(r + (wall(y) - r) * v, a, Y + y - .10 * np.maximum(g, 0) ** .7 * np.sin(np.pi * np.clip(v, 0, 1)))

    def back(u, v):
        a, g, y, _ = lip(s, u)
        q = y + (rim(a) - y) * v
        return pt(wall(q), a, Y + q)
    to = -pt(1, s["a"], 0)
    A, B = np.meshgrid(us, np.linspace(0, 1, 13))
    H = hull(A, B)
    side = np.cumsum(np.r_[np.zeros((1, H.shape[1])), np.linalg.norm(np.diff(H, axis=0), axis=2)], 0)
    wide = np.array([np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))] for q in H])
    v = np.linspace(0, 1, 13)
    for i, j, k in ((0, 6, 3), (6, 9, 7), (9, 12, 11)):  # in three belts, each as wide in the picture as it is in truth; the brass is even, so no seam is seen
        T = np.stack([np.broadcast_to(ALONG(s["a"]) + wide[k] - wide[k][-1] / 2, H.shape[:2]), side], -1)[i:j + 1]
        R.surface("v-spout", hull, us, v[i:j + 1], to, dens=1.0, T=T)
    R.surface("v-bed", bed, us, np.linspace(0, 1, 9), (0, 1, 0), dens=1.4, T=lambda P: np.stack([P[..., 0], -P[..., 2]], -1))
    U, V = np.meshgrid(us, np.linspace(0, 1, 11))
    H = back(U, V)[..., 1] - Y
    R.surface("v-clean" if clean else "v-soot", back, us, np.linspace(0, 1, 11), to, dens=1.4, T=np.stack([1.2 + U * s["w"], (H - s["y"]) * (1.15 if s["h"] - s["y"] < 1.2 else 1)], -1))
    q = across(16)[1:-1]
    a, g, y, r = lip(s, q)
    k = .030 + .026 * np.sqrt(np.maximum(g, 0))
    C = pt(r - k * .3, a, Y + y + k * .2)
    R.tube("v-rim", C, k, 8, dens=1.0)
    for i in (0, -1):  # the lip ends in a knob before the seam
        R.turned("v-rim", half(1e-9, 1.25 * float(k[i]), 7), C[i], 12, dens=.5)
    for e in (-1, 1):  # the seam where the spout was joined: a strap with rivets
        v = np.linspace(.02, 1, 10)
        b = s["a"] + e * s["w"] * M
        h = float(rim(b))
        C = pt(wall(h * np.maximum(v, 0) ** 1.5), b, Y + h * np.maximum(v, 0) ** 1.5)
        t = unit(np.gradient(C, axis=0))
        x = unit(pt(1, b + 90, 0))
        n = unit(np.cross(x, t))
        n = n * np.sign((n * to).sum(1))[:, None]
        w = np.array([-.045, -.038, .038, .045])
        o = np.array([-.004, .012, .012, -.004])
        P = C[None] + w[:, None, None] * x + o[:, None, None] * n[None]
        N = np.array([-.8, -.35, .35, .8])[:, None, None] * x + n[None]
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        R.add("v-bronze", P, N, np.stack(np.broadcast_arrays(L[None], w[:, None]), -1), dens=.8)
        for z in np.arange(.10, L[-1] - .05, .17):
            p = np.array([np.interp(z, L, C[:, i]) for i in range(3)])
            m = unit(np.array([np.interp(z, L, n[:, i]) for i in range(3)]))
            R.turned("v-rim", [(.017, .010), (.013, .020), (1e-9, .024)], p, 7, axis=m, dens=.3)


def bowl(R, clean):
    edge = [A0 - .3] + [s["a"] + e * s["w"] * M for s in SPOUTS for e in (-1, 1)] + [A1 + .3]
    for a, b in zip(edge[::2], edge[1::2]):
        n = max(6, int((b - a) / M / .30))
        f = lambda u, v: (lambda h: pt(wall(h * np.maximum(v, 0) ** 1.5), u, Y + h * np.maximum(v, 0) ** 1.5))(rim(u))
        U, V = np.meshgrid(np.linspace(a, b, n + 1), np.linspace(0, 1, 11))
        Q = f(U, V)
        T = np.stack([ALONG(U), np.r_[np.zeros((1, n + 1)), np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=2), 0)]], -1)
        R.surface("v-bowl", f, U[0], V[:, 0], -pt(1, (a + b) / 2, 0), T=T)
    for s, c in zip(SPOUTS, clean):
        spout(R, s, c)
    a = np.linspace(A0 - .3, A1 + .3, 241)
    h = rim(a)
    R.tube("v-rim", pt(wall(h) + .02, a, Y + h), .070 + .022 * smooth(1.2, 2.4, h), 9, dens=.9)
    a = a[::3]
    h = rim(a)
    P = np.stack([pt(wall(h) + .05, a, Y + h - .02), pt(np.full_like(a, 21.56), a, Y + np.minimum(h - .20, 2.70))])
    R.add("v-dark", P, np.broadcast_to([0, 1, 0], P.shape), np.stack([P[..., 0], -P[..., 2]], -1), look=(0, 1, 0), dens=.5)
    f = lambda u, v: pt(21.52 - .10 * np.sin(np.pi * v), u, Y + .7 + (roof(21.4) + .06 - .7) * v)
    c = np.linspace(A0 - .3, A1 + .3, 9)
    for i in range(8):
        R.surface("v-wall", f, np.linspace(c[i], c[i + 1], 11), np.linspace(0, 1, 5), -pt(1, (c[i] + c[i + 1]) / 2, 0), dens=.7, T=lambda P: np.stack([np.radians(np.degrees(np.arctan2(P[..., 0], -P[..., 2]))) * 21.5, P[..., 1] - Y], -1))


NW, SPRING, RISE = .98, 2.25, 1.05
NICHES = [A0 + 153.2 / 11 * (k + .5) for k in range(11)]


def niches(R, side):
    """Eleven deep hollows, one for each image; nothing in them but the image and its light."""
    m = 1 / (12.5 * math.radians(1))
    top = roof(12.5) + .08
    th = np.linspace(0, np.pi, 15)
    ph = np.linspace(0, np.pi / 2, 7)
    at = lambda a, x, d, y: pt(12.5 - d, a + x * m, Y + y)
    for i, a in enumerate(NICHES):
        n = pt(1, a, 0)
        w = WORKS[side].get(i + 1)
        ground_ = "v-niche2" if w and w[0] in BRIGHT else "v-niche"
        f = lambda u, v: at(a, NW * np.cos(u), 1.10 * np.maximum(np.sin(u), 0) ** .8, v)
        R.surface(ground_, f, th, np.linspace(0, SPRING, 5), n, dens=1.2, shift=(i * .9, i * .5))
        g = lambda u, v: at(a, NW * np.cos(u) * np.cos(v), 1.10 * np.maximum(np.sin(u), 0) ** .8 * np.cos(v), SPRING + RISE * np.sin(v))
        R.surface(ground_, g, th, ph[:-1].tolist() + [np.pi / 2 - .06], n - [0, .8, 0], dens=1.0, shift=(i * .9, i * .5 + SPRING))
        q = np.r_[np.linspace(0, np.pi, 17)]
        x, y = NW * np.cos(q), SPRING + RISE * np.sin(q)
        P = np.stack([at(a, x, 0, y + (top - y) * v) for v in np.linspace(0, 1, 4)])
        R.add("v-inner", P, np.broadcast_to(n, P.shape), np.stack([np.broadcast_to(a / m + x, P.shape[:2]), P[..., 1] - Y], -1), look=n, dens=.7)
        lo, hi = (A0 - .3 if i == 0 else a - 153.2 / 22), (A1 + .3 if i == 10 else a + 153.2 / 22)
        for b, c in ((lo, a - NW * m), (a + NW * m, hi)):
            u, v = np.meshgrid(np.linspace(b, c, 4), np.r_[np.linspace(0, SPRING, 5), np.linspace(SPRING, top, 4)[1:]])
            R.add("v-inner", pt(12.5, u, Y + v), pt(1, u, 0), np.stack([u / m, v], -1), look=n, dens=.7)
        X = np.r_[NW, x, -NW]
        Z = np.r_[0, y, 0]
        R.tube("v-rim", at(a, X, -.012, Z), .026, 7, dens=.6)


def base(R, id_, x, z, high, r, skin="v-dark"):
    q = soften([(r + .05, -.01), (r + .05, .05, .015), (r, .09, .02), (r - .035, .18, .04), (r - .035, high - .14, .04), (r, high - .07, .015), (r, high - .004, .006), (r - .012, high)], .02, 2)
    R.turned(skin, q, (x, Y, z), 20, dens=1.1)
    R.turned("v-rim", half(r + .002, .010, 5), (x, Y + high - .035, z), 20, dens=.4)
    R.turned("v-top", [(r - .012, high), (1e-9, high + .001)], (x, Y, z), 20, dens=2.2)
    R.stands[id_] = {"top": round(high, 3)}


def light(R, at, to, power, colour, spread, size=(.05, .05), baked=False):
    if power <= 0:
        return
    R.lamps.append(dict(at=[float(v) for v in at], to=[float(v) for v in to], power=power, colour=list(colour), size=list(size), spread=spread, kind="wash" if baked else "beam"))


def lit(R, p, w, h, n, side, value=1.0, work=None, niche=False):
    """Two lamps for each work: one steep from before it, one weaker from its other side, almost white, so that the metal keeps its own colour. In a niche one alone, from above, at the same place in all; at the bell it stands on the left, so that one flank is light."""
    if work not in READY:
        return
    t = np.cross([0, 1, 0], n)
    c = p + [0, h * .55, 0]
    value = value * LAMP.get(work, 1)
    two = ((n * 1.15 + t * .55 * side + [0, 1.55, 0], 2.3, (1, .90, .76)), (n * .75 - t * 1.05 * side + [0, .95, 0], .85, (1, .80, .58)))
    one = ((n * .45 - t * 1.05 + [0, .95, 0], 2.3, (1, .88, .72)),) if work in BRIGHT else ((n * .95 + [0, 1.50, 0], 2.9, (1, .89, .74)),)
    for off, power, colour in one if niche else two:
        d = float(np.linalg.norm(off))
        a = float(np.clip(2 * math.degrees(math.atan(max(w, h) * .80 / d)), 8, 40))
        light(R, c + off, c, power * value * (a / 25) ** 2 * d * d / 4, colour, a)


def guest(R, side, no, p, n):
    w = WORKS[side].get(no)
    if w and w[0] in READY:
        R.guests.append(dict(stand=f"lamp-{side}-{no}", work=w[0], at=[float(v) for v in p], size=list(w[1:4]), turn=math.degrees(math.atan2(n[0], n[2]))))
    return w


PARTS = (("v-fire", (0, .10, .24, .36)), ("v-flame", (.36, .60)), ("v-tip", (.60, .80, 1.0)))
SMALL = (("v-fire", (0, .13, .36)), ("v-flame", (.36, .60)), ("v-tip", (.60, 1.0)))
BELLY = lambda v: .80 * np.interp(v, [0, .05, .13, .24, .36, .48, .60, .73, .87, 1], [.050, .088, .122, .142, .137, .115, .086, .055, .026, 1e-9])
TILE = .20  # height of the pictures of the flames


def blaze(P, high, lean, bend, n, cuts):
    """The body of a flame from its foot up: clear, yellow, orange at the tip; it leans and turns back a little."""
    g = np.linspace(-np.pi, np.pi, n + 1)[None]
    out = []
    for skin, v in cuts:
        v = np.asarray(v, float)[:, None]
        r = high * BELLY(v ** (1 + 1.6 * float(np.clip(bend[0], -.12, .12)))) * (1 + .9 * float(np.clip(bend[1], -.12, .12)))  # none has its belly where the next has it
        x, z = (high * (lean[i] * v ** 1.6 + bend[i] * np.sin(np.pi * v) * v) for i in (0, 1))
        Q = P + np.stack(np.broadcast_arrays(r * np.sin(g) + x, high * v, r * np.cos(g) + z), -1)
        N = np.stack(np.broadcast_arrays(np.sin(g), .3 + 0 * v, np.cos(g)), -1)
        up = high * (v - v[0]) if skin == "v-fire" else TILE - high * (v[-1] - v)
        out.append((skin, Q, N, np.stack(np.broadcast_arrays((np.maximum(r, r[0] * .45) if skin == "v-tip" else (r + r.mean()) * .44) * g, up), -1)))
    return out


def flame(R, p, high, lean, bend, n):
    R.high = getattr(R, "high", []) + [[*(float(v) for v in p), float(high)]]
    for skin, P, N, T in blaze(p, high, lean, bend, n, PARTS if n > 5 else SMALL):
        R.add(skin, P, N, T, dens=.12)


def foot(R, p, high, out, run, near):
    """Black wick, the small blue foot of the flame, and the soot and oil that have run down below it."""
    g, y = np.linspace(-np.pi, np.pi, 5)[None], np.array([-.012, .018])[:, None]
    r = np.array([.0050, .0032])[:, None]
    P = p + np.stack(np.broadcast_arrays(r * np.sin(g), y, r * np.cos(g)), -1)
    R.add("v-wick", P, np.stack(np.broadcast_arrays(np.sin(g), 0 * y, np.cos(g)), -1), np.stack(np.broadcast_arrays(r * g, y), -1), dens=.3)
    if near:
        R.turned("v-rim", [(.022, -.014), (.032, .003), (.010, .001)], p, 7, dens=.2)
        r = high * .084
        R.turned("v-blue", [(r * .84, .007), (r * 1.14, .009 + high * .050)], p, 7, dens=.1)
    R.fires.append([float(v) for v in p])
    n = len(run)
    if n:
        out = out[:n]
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(run, axis=0), axis=1))]
        w = np.interp(L / L[-1], [0, .12, .45, .85, 1], [.026, .020, .0085, .0075, .0015])
        side = unit(np.cross(unit(np.gradient(run, axis=0)), out))
        o = np.array([-1, -.45, .45, 1])
        P = run[None] + (o[:, None] * w)[..., None] * side + (np.array([0, .0022, .0022, 0])[:, None] + .0010)[..., None] * out
        N = out[None] + (o * .5)[:, None, None] * side
        R.add("v-drip", P, N, np.stack(np.broadcast_arrays(o[:, None] * w, L), -1), dens=.4)


def clear(p, side):
    """Is the goal free of this flame, half a metre on either hand, seen from the door and from the place before it?"""
    o = pt(SPOUTS[1]["at"], SPOUTS[1]["a"], 0)
    for e in (pt(16.9, 14.6, 0), pt(16.42, 32.9, 0) if side == "east" else pt(16.20, 34.6, 0)):
        a, b = (o - e)[[0, 2]], (np.asarray(p) - e)[[0, 2]]
        far = np.hypot(*a)
        if b @ a > 0 and abs(a[0] * b[1] - a[1] * b[0]) / (b @ a) < .5 / far:
            return False
    return True


def fires(R, side):
    """One flame lights the next: a row along the whole rim, larger in the spouts, most at the goal. None stands before a work, and none within half a metre of the goal."""
    even = np.random.default_rng(7)
    size = lambda h: h * float(np.clip(even.normal(1, .26), .52, 1.55))
    breath = lambda b: (.17 + .07 * math.sin(b * .23)) * pt(1, b + 90, 0)[[0, 2]]  # one breath of air goes along the whole row
    lean = lambda b: (breath(b) + even.normal(0, .045, 2), -.35 * breath(b) + even.normal(0, .06, 2))
    a = np.linspace(A0 + 1.2, A1 - 1.2, 3000)
    h = rim(a)
    k = .070 + .022 * smooth(1.2, 2.4, h)
    C = pt(wall(h) + .02, a, Y + h + k - .004)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    z = .1
    while z < L[-1]:
        b, h_, k_ = (float(np.interp(z, L, q)) for q in (a, h, k))
        z += .31 * even.uniform(.86, 1.14)
        p = pt(wall(h_) + .02, b, Y + h_ + k_ - .004)
        if not clear(p, side):
            continue
        q, (l, m) = size(.105 if 33 < b < 56 else .088), lean(b)
        flame(R, p + [0, .010, 0], q, l, m, 5)
        t = np.linspace(.15, 2.0, 5)
        e = -pt(1, b, 0)
        run = pt(wall(h_) + .02, b, Y + h_) + k_ * (np.sin(t)[:, None] * e + np.cos(t)[:, None] * [0, 1, 0])
        out = np.sin(t)[:, None] * e + np.cos(t)[:, None] * [0, 1, 0]
        foot(R, p, q, out, run[:int(even.integers(3, 6))], False)
    for k, s in enumerate(SPOUTS):
        o = pt(s["at"], s["a"], 0)
        for e in (-1, 1):
            u = e * np.linspace(.30, .97, 300)
            a, g, y, x = lip(s, u)
            m = .030 + .026 * np.sqrt(np.maximum(g, 0))
            C = pt(x - m * .3, a, Y + y + m * 1.2 - .003)
            far = np.linalg.norm((C - o)[:, [0, 2]], axis=1) > (.58 if k == 1 else 0)
            first = int(np.argmax(far))
            C, m = C[first:], m[first:]
            L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
            t = unit(np.gradient(C, axis=0))
            for z in np.linspace(0, L[-1], 1 + int(L[-1] / (.165 if k == 1 else .24))):
                p, d = (np.array([np.interp(z, L, q[:, i]) for i in range(3)]) for q in (C, t))
                if k == 1 and not clear(p, side):
                    continue
                q, (l, b) = size(.150 if k == 1 else .125), lean(s["a"])
                flame(R, p + [0, .010, 0], q, l, b, 7)
                x = unit(np.cross(d, [0, 1, 0]))
                x = x * np.sign(x @ (p - o))  # outwards, away from the work
                w = np.linspace(.35, 2.3, 6)
                c = p - [0, float(np.interp(z, L, m)) - .003, 0]
                out = np.sin(w)[:, None] * x + np.cos(w)[:, None] * [0, 1, 0]
                foot(R, p, q, out, (c + float(np.interp(z, L, m)) * out)[:int(even.integers(4, 7))], True)


def works(R, side):
    for k, s in enumerate(SPOUTS):
        no = 12 + k
        w = WORKS[side].get(no)
        n = -pt(1, s["a"], 0)
        t = np.cross([0, 1, 0], n)
        p = pt(s["at"], s["a"], Y + s["y"] + (.05, .57, .05, .05, .05, .05)[k] + (.13 if w and w[2] < .2 else 0))  # the goal and the small works stand clear of the flames
        r = .20 if k != 1 else .25
        if w:
            r = max(r, math.hypot(w[1], w[3]) / 2 + .025)
        r = min(r, .31)
        hang = no == 15 and side == "east"
        q = soften([(r - .03, -.16), (r, -.06, .02), (r, -.004, .008), (r - .012, 0)], .01, 2)
        R.turned("v-dark", q, p, 32, dens=1.2)
        R.turned("v-top", [(r - .012, 0), (1e-9, .001)], p, 32, dens=2.4)
        if k == 1:  # two steps higher than the others, so that from the door the rim behind passes below the figure
            R.turned("v-dark", soften([(r + .055, -.56), (r + .055, -.505, .015), (r - .045, -.455, .03), (r - .045, -.415, .02), (r + .05, -.355)], .01, 2), p, 32, dens=1.2)
            R.turned("v-rim", half(r - .042, .008, 5), p + [0, -.435, 0], 32, dens=.4)
            R.turned("v-dark", soften([(r + .05, -.36), (r + .09, -.24, .02), (r + .09, -.175, .01), (r + .078, -.165), (r - .04, -.163)], .01, 2), p, 32, dens=1.2)
            R.turned("v-rim", half(r + .092, .009, 5), p + [0, -.20, 0], 32, dens=.4)
        R.stands[f"lamp-{side}-{no}"] = {"top": round(float(p[1] - Y), 3)}
        if w:
            q = p + [0, .002, 0]
            if hang:  # it hangs from an arm that grows out of the rim behind it
                b = pt(float(wall(rim(s["a"]))), s["a"], Y + float(rim(s["a"])) + .03)
                q = p + [0, .62 - w[2], 0]
                c = q + t * -.0255 + n * .006 + [0, .310, 0]  # a ring through its hook, from front to back
                g = np.linspace(0, TAU, 17)[:, None]
                R.tube("v-rim", c + .021 * (np.sin(g) * n + np.cos(g) * np.array([0, 1, 0])), .0030, 6, dens=.2)
                o = c + [0, .024 - .03, 0]
                e = lambda v: (1 - v) ** 2 * b + 2 * v * (1 - v) * (np.array([(b[0] + o[0]) / 2, max(b[1], o[1]) + .16, (b[2] + o[2]) / 2])) + v * v * (o + [0, .03, 0])
                R.tube("v-rim", np.stack([e(v) for v in np.linspace(0, 1, 15)]), np.linspace(.024, .007, 15), 8, dens=.4)
                R.turned("v-rim", half(1e-9, .010, 6), o + [0, .03, 0], 10, dens=.2)
            look = n
            if k == 1 and side == "east":  # the Ganesha looks half way towards the door, so that its outline is read from there; the Buddha looks straight before him
                d = unit((pt(16.9, 14.6, 0) - pt(s["at"], s["a"], 0)))
                look = unit(n * .55 + d * .45)
            guest(R, side, no, q, look)
            lit(R, q, w[1], w[2], look, 1 if k % 2 else -1, (1.20 if side == "east" else .68) if k == 1 else 1.1, w[0])
        if k == 1:  # the flames of the goal are a live lamp too
            light(R, p + n * -.55 + [0, .55, 0], pt(20.3, s["a"], Y + s["y"] + .5), 3.5, (1, .66, .34), 150, (.3, .1))
        big = k == 1  # light of the flames on bowl and rubbed metal: in the bake alone
        for e in (-1, 1):
            light(R, p + n * -.15 + t * e * .75 + [0, .30, 0], pt(20.4, s["a"] + e * s["w"] * M * .4, Y + s["y"] + .75), (12 if big else 14), (1, .66, .36), 150, (.12, .12), True)
        light(R, p + n * 1.7 + [0, .9, 0], p + [0, -.45, 0], (15 if big else 11), (1, .72, .44), 90, (.9, .25), True)
    for k, a in enumerate(NICHES):
        no = k + 1
        n = pt(1, a, 0)
        p = pt(12.12, a, Y + 1.15)
        w = WORKS[side].get(no)
        r = .24 if not w else float(np.clip(math.hypot(w[1], w[3]) / 2 + .05, .22, .34))
        h = 1.22 if w and w[2] < .3 else 1.08
        base(R, f"lamp-{side}-{no}", p[0], p[2], h, r)
        if w:
            q = held(R, w[0], p * [1, 0, 1] + [0, Y + h + .002, 0], n)
            guest(R, side, no, q, n)
            lit(R, q, w[1], w[2], n, 1, .9, w[0], niche=True)
        if k:  # a little light runs down each pier from under the vault
            light(R, pt(14.4, a - 6.96, Y + 5.6), pt(12.5, a - 6.96, Y + 1.6), 44, (1, .74, .46), 100, (.5, .05), True)
        if w and w[0] in BRIGHT:  # its ground is lit from under the arch by a broad lamp, so that the dark bell stands before a calm glow
            light(R, pt(12.40, a, Y + 2.80), pt(11.42, a, Y + 1.40), 20, (1, .74, .44), 120, (1.1, .5), True)
            light(R, pt(13.6, a, Y + .9), pt(11.42, a, Y + 1.5), 2.6, (1, .74, .44), 70, (2.0, 1.7), True)
            continue
        light(R, pt(12.40, a, Y + 2.90), pt(11.5, a, Y + 1.4), 26, (1, .70, .40), 110, (.7, .25), True)


def glow(R):
    """The light of the rows of flames, gathered: down the inside of the vessel, up to the vault, over the rim on the green wall. In the bake alone."""
    for a in np.arange(A0 + 2, A1 - 1, 4.2):
        h = float(rim(a))
        r = float(wall(h))
        many = 1 + .7 * max(math.exp(-((a - s["a"]) / 4.5) ** 2) for s in SPOUTS) - .55 * float(smooth(41, 47, a) * smooth(60, 55, a))  # calmer brass behind the goal
        room_ = float(np.clip((roof(r) - h) / 2.2, .12, 1))
        for b in (a - 1.05, a + 1.05):  # close together, or their mirror images in the brass show steps
            q = float(rim(b))
            light(R, pt(float(wall(q)) - .55, b, Y + q + .32), pt(19.0, b, Y + .1), 2.1 * many, (1, .74, .45), 170, (1.1, .45), True)
        light(R, pt(r - .50, a, Y + h + .10), pt(17.2, a, Y + 5.8), 9 * many * room_, (1, .78, .52), 165, (1.5, .40), True)
        light(R, pt(r + .34, a, Y + h + .05), pt(21.5, a, Y + h + 1.0), 15 * float(np.clip((roof(21) - h - .45) / 1.1, 0, 1)), (1, .92, .78), 150, (1.5, .14), True)
    for a in np.arange(A0 + 5, A1 - 3, 7.0):
        light(R, pt(15.6, a, Y + 4.4), pt(19.4, a, Y + .6), 10.5, (1, .88, .70), 120, (1.9, 1.0), True)  # what the vault gives back on the vessel
        light(R, pt(13.1, a, Y + 4.7), pt(15.4, a, Y + 7.2), 7, (1, .86, .66), 150, (1.9, .3), True)
    for a, y in ((56.0, .45), (59.5, .6), (63.0, .9)):  # the sail behind the goal is bright from the door: it mirrors these
        light(R, pt(18.9, a, Y + y), pt(20.4, a - 8, Y + 2.2), 9, (1, .80, .52), 110, (1.0, .8), True)


def wick(R):
    """The one line of brass: a wick that lies in the oil and runs from spout to spout."""
    a = np.linspace(A0 + .1, A1 - .1, 161)
    r = 17.05 - .62 * smooth(0, 9, a - A0) * smooth(0, 9, A1 - a)
    for s in SPOUTS:
        r = r + (.42 if s["w"] > 1.3 else .52) * np.exp(-((a - s["a"]) / 6.2) ** 2)
    C = pt(r, a, Y)
    t = unit(np.gradient(C, axis=0))
    R.swept("v-line", C, np.stack([t[:, 2], 0 * a, -t[:, 0]], 1), [(-.022, 0), (-.016, .005), (.016, .005), (.022, 0)][::-1], dens=.4)


def ends(R):
    for a, s in ((A0, 1), (A1, -1)):
        f = lambda r, y, a=a: pt(r, a, y + Y)
        n = unit(pt(1, a + 90 * s, 0))
        pierced(R, "v-inner", f, 11.25, 21.62, DOORS["north"], DOOR["w"], DOOR["spring"], DOOR["rise"], lambda x: roof(x) + .10, n)
        frame(R, "v-bronze", f, n, DOORS["north"], DOOR["w"], DOOR["spring"], DOOR["rise"])


def lid(R, r0, r1, a0, a1, parts):
    """The vault, its rows of blows running round the bell without a seam."""
    c = np.linspace(a0, a1, parts + 1)
    f = lambda u, v: pt(r0 + (r1 - r0) * v, u, vault(r0 + (r1 - r0) * v))
    v = np.linspace(0, 1, 15)
    q = r0 + (r1 - r0) * v
    d = np.r_[0, np.cumsum(np.hypot(np.diff(q), np.diff(roof(q))))]
    for b, e in zip(c, c[1:]):
        U, V = np.meshgrid(np.linspace(b, e, 9), v)
        R.surface("v-vault", f, U[0], v, (0, -1, 0), dens=.6, T=np.stack([np.radians(U) * 17.0, np.broadcast_to(d[:, None], U.shape)], -1))


def gallery(R, side):
    R.fires = []
    ground(R, lambda a: 0 * a + 11.34, lambda a: 0 * a + FOOT + .06, A0 - .28, A1 + .28, Y)
    bowl(R, [bool(WORKS[side].get(12 + k) and WORKS[side][12 + k][4]) for k in range(6)])
    niches(R, side)
    lid(R, 12.4, 21.56, A0 - .3, A1 + .3, 8)
    ends(R)
    wick(R)
    works(R, side)
    fires(R, side)
    glow(R)


FACE, OPEN, HIGH, ARCH = 21.05, .80, 1.45, .92  # the niches of the halls: distance of their front, half width, where the arch springs, its rise


def recesses(R):
    """In both halls the outer wall stands forward beside the door, with a niche on either hand: light comes out of them, and in it stands a lamp."""
    for part, z in (("north", 0), ("south", 180)):
        R.part = part
        o, x_ = pt(1, z, 0), pt(1, z + 90, 0)
        at = lambda x, d, y: o * d + x_ * x + [0, Y + y, 0]
        grid = lambda f, u, w: np.stack([np.stack([f(a, b) for a in u]) for b in w])
        x0, x1, c, m = 1.72, FACE * math.tan(math.radians(11)) + .04, 2.90, FACE
        top = lambda x: float(roof(math.hypot(x, m))) + .06
        for e in (-1, 1):
            q = np.linspace(0, np.pi, 17)
            ax, ay = c + OPEN * np.cos(q), HIGH + ARCH * np.sin(q)
            P = np.stack([np.stack([at(e * x, m, y + (top(x) - y) * v) for x, y in zip(ax, ay)]) for v in np.linspace(0, 1, 4)])
            flat = lambda P: np.stack([(P - o * m) @ x_, P[..., 1] - Y], -1)
            R.add("v-inner", P, np.broadcast_to(-o, P.shape), flat(P), look=-o, dens=.8)
            for a, b in ((x0, c - OPEN), (c + OPEN, x1)):
                P = np.concatenate([grid(lambda x, y: at(e * x, m, y), np.linspace(a, b, 3), np.linspace(0, HIGH, 4)), grid(lambda x, v: at(e * x, m, HIGH + (top(x) - HIGH) * v), np.linspace(a, b, 3), (.35, .7, 1))])
                R.add("v-inner", P, np.broadcast_to(-o, P.shape), flat(P), look=-o, dens=.8)
            P = grid(lambda d, v: at(e * x0, d, v * (float(roof(d)) + .06)), np.linspace(m, EDGE + .04, 5), np.linspace(0, 1, 6))
            R.add("v-inner", P, np.broadcast_to(-e * x_, P.shape), np.stack([P @ o, P[..., 1] - Y], -1), look=-e * x_, dens=.8)
            for lo, hi, dome in ((0, HIGH, False), (0, 1, True)):
                f = (lambda u, v: at(e * (c + OPEN * math.cos(u)), m + .95 * math.sin(u), v)) if not dome else (lambda u, v: at(e * (c + OPEN * math.cos(u) * math.cos(v * 1.52)), m + .95 * math.sin(u) * math.cos(v * 1.52), HIGH + ARCH * math.sin(v * 1.52)))
                u, w = np.linspace(0, np.pi, 19), np.linspace(lo, hi, 7)
                P = grid(f, u, w)
                mid = at(e * c, m - .3, 1.3)
                N = unit(mid * [1, 0, 1] - P * [1, 0, 1] + [0, 1e-9, 0]) + ([0, -.9, 0] * w[:, None, None] if dome else 0)
                T = np.stack(np.broadcast_arrays(u[None] * .88, (HIGH + w * 1.35 if dome else w)[:, None]), -1)
                R.add("v-niche2", P, unit(N), T, look=unit(mid - P.mean((0, 1))), dens=1.1)
            X, Z = np.r_[c + OPEN, ax, c - OPEN], np.r_[0, ay, 0]
            R.tube("v-rim", np.stack([at(e * x, m - .012, y) for x, y in zip(X, Z)]), .032, 7, dens=.6)
            R.tube("v-rim", np.stack([at(e * x0, m, y) for y in np.linspace(0, top(x0), 6)]), .028, 7, dens=.5)
            back = at(e * c, m + .55, 1.25)
            light(R, at(e * (c + .45), m + .12, 2.05), back, 14, (1, .80, .54), 130, (.16, .16))
            light(R, at(e * (c - .45), m + .10, .25), at(e * c, m + .6, 1.6), 18, (1, .72, .42), 140, (.5, .08), True)
            light(R, at(e * c, m - .5, 2.35), at(e * c, m - 4.5, .2), 16, (1, .80, .56), 150, (1.2, .3), True)  # what the niche throws into the hall
        for d, y, t, power in ((14.2, 5.6, 11.4, 60), (18.4, 3.9, 20.8, 34)):
            for e in (-1, 1):
                light(R, at(e * .9, d, y), at(e * 3.2, t if t > 15 else d, 1.4), power, (1, .84, .62), 150, (1.4, .5), True)
        even = np.random.default_rng(5 if z else 4)
        for e in (-1, 1):  # flames on the rail too: the hall belongs to the room
            n = pt(1, z + e * (11 - 90), 0)
            for r in (12.75, 13.45, 14.2, 18.95, 19.75):
                p = pt(r + float(even.uniform(-.1, .1)), z + e * 11, Y + .585) + n * .055
                h = float(even.uniform(.085, .15))
                flame(R, p + [0, .010, 0], h, .16 * o[[0, 2]] + even.normal(0, .045, 2), even.normal(0, .06, 2), 7)
                foot(R, p, h, None, (), True)
            for r in (13.5, 19.4):
                light(R, pt(r, z + e * 11, Y + .85) + n * .16, pt(r, z + e * 11, Y + 1.5), 3.5, (1, .66, .36), 160, (.8, .08), True)
        if part == "north":  # no work: a bowl of oil with seven flames
            q = at(-2.90, m + .12, 0)
            base(R, "lamp-fire-north", q[0], q[2], .86, .24)
            R.stands.pop("lamp-fire-north")
            q = q + [0, .86, 0]
            R.turned("v-rim", soften([(.10, 0), (.11, .02, .01), (.05, .05, .02), (.07, .09, .02), (.24, .17, .04), (.262, .205, .008), (.25, .21), (.20, .165), (1e-9, .150)], .012, 2), q, 24, dens=1.0)
            even = np.random.default_rng(3)
            for i in range(7):
                g = TAU * i / 7 + .2
                p = q + [.246 * math.sin(g), .205, .246 * math.cos(g)]
                h = float(even.uniform(.09, .16))
                flame(R, p + [0, .010, 0], h, even.normal(0, .12, 2), even.normal(0, .1, 2), 7)
                foot(R, p, h, None, (), True)


def ceiling(R, a, b):
    lid(R, 11.27, EDGE + .1, a, b, 1)


def back(at):
    """Where nobody stands: at the inner niches toward the shaft, at the spouts and in the halls toward the outer wall."""
    p = unit(np.array([at[0], 0, at[2]], float))
    return -p if math.hypot(at[0], at[2]) < 14 else p


def room():
    R = Room("lamp")
    R.back = back
    R.pre, R.part = "l-", "east"
    gallery(R, "east")
    W = Room("w")
    W.back = back
    W.pre = "l-"
    gallery(W, "west")
    R.mirrored(W.rows, "west")
    R.stands |= W.stands
    flip = lambda v: [-v[0], v[1], v[2]]
    R.lamps += [{**l, **{k: flip(l[k]) for k in ("at", "to") if k in l}} for l in W.lamps]
    R.guests += [{**g, "at": flip(g["at"]), "turn": -g["turn"]} for g in W.guests]
    R.fires += [flip(p) for p in W.fires]
    R.high += [[-q[0], *q[1:]] for q in W.high]
    n = len(R.lamps), len(R.guests)
    halls(R, P_, "lamp", Y, EDGE, vault, DOORS, DOOR, ceiling, side="v-inner", end="v-inner", post=(12.4, 20.6), lampy=(3.3, 3.6), win=None)
    for l in R.lamps[n[0]:]:
        l["power"] *= .55 if l["kind"] == "lamp" else .45
    recesses(R)
    R.guests[n[1]:] = [{**g, "work": HALLS[g["stand"]][0], "size": list(HALLS[g["stand"]][1:]), "turn": 180 if g["at"][2] > 0 else 0} for g in R.guests[n[1]:] if HALLS[g["stand"]][0] in READY]
    for l in R.lamps[n[0]:]:
        near = [g for g in R.guests[n[1]:] if l["kind"] == "beam" and math.dist(l["to"], np.add(g["at"], [0, g["size"][1] / 2, 0])) < .4]
        l["power"] *= LAMP.get(near[0]["work"], 1) if near else 1
    R.guests = [q for g in R.guests for q in (together(R, g) if g["stand"] == "lamp-herald-south" else [g])]
    return R


v = lambda r, a, y: pt(r, a, Y + y)
W_ = np.array([-1, 1, 1])
G_ = SPOUTS[1]
SHOTS = {
    "bell": (v(14.3, NICHES[5] + 3.5, 1.62), v(12.0, NICHES[5] - .2, 1.38), 56),
    "door": (v(16.9, 14.6, 1.62), v(18.3, 44, 1.80), 84),
    "middle": (v(15.6, 24.5, 1.62), v(18.3, 41, 1.85), 78),
    "sword": (v(16.75, SPOUTS[2]["a"] - 1.6, 1.60), v(18.6, SPOUTS[2]["a"] + .3, 1.38), 66),
    "ganesha": (v(16.42, G_["a"] - 4.1, 1.62), v(17.9, G_["a"] + .5, 2.02), 66),
    "west": (v(16.9, 14.6, 1.62) * W_, v(18.3, 44, 1.80) * W_, 84),
    "buddha": (v(16.20, G_["a"] - 2.4, 1.62) * W_, v(18.6, G_["a"] + .3, 2.0) * W_, 70),
    "tree": (v(16.5, SPOUTS[3]["a"] + 1.5, 1.60), v(18.6, SPOUTS[3]["a"] - .2, 1.50), 62),
    "first": (v(16.9, SPOUTS[0]["a"] + 1.0, 1.60), v(18.6, SPOUTS[0]["a"] - .1, 1.42), 54),
    "eagle": (v(16.9, SPOUTS[3]["a"] + 1.2, 1.60) * W_, v(18.6, SPOUTS[3]["a"] - .1, 1.45) * W_, 50),
    "censer": (v(16.6, SPOUTS[2]["a"] - 1.5, 1.60) * W_, v(18.6, SPOUTS[2]["a"] + .2, 1.36) * W_, 60),
    "niche": (v(15.2, NICHES[2] + 5, 1.62), v(12.0, NICHES[2] - .5, 1.5), 72),
    "hall": (v(15.0, 180 + 3.5, 1.62), v(21.0, 180 - 3.2, 1.35), 72),
    "north": (v(15.0, -3.5, 1.62), v(21.0, 3.2, 1.35), 72),
    "back": (v(16.9, 165.4, 1.62), v(18.3, 130, 1.72), 84),
}
CAPTURES = [{"file": f"cap-{i + 1}.npy", "at": [round(float(x), 2) for x in p]} for i, p in enumerate((v(16.4, 45, 1.7), v(16.4, 110, 1.7), v(16.4, 45, 1.7) * W_, v(16.4, 110, 1.7) * W_, v(16.8, 0, 1.7), v(16.8, 180, 1.7)))]
HULL = {"axis": [0, 0], "profile": [[19.4, round(Y, 2)], [21.4, round(Y + 2.9, 2)], [17.0, round(Y + 5.9, 2)], [12.5, round(Y + 7.5, 2)]]}


def blocked():
    """The spouts reach into the room below 2.1 m: nobody walks under them."""
    out = []
    for side, f in (("east", 1), ("west", -1)):
        for k, s in enumerate(SPOUTS):
            u = np.linspace(-.80, .80, 13)
            a, _, _, r = lip(s, u)
            P = np.r_[pt(np.minimum(r, FOOT - .02), a, 0), pt(np.array([FOOT + .05] * 2), a[[-1, 0]], 0)]
            out.append({"what": f"spout {k + 1}, {side}", "floor": round(Y, 2), "high": 1.9, "poly": [[round(f * float(p[0]), 3), round(float(p[2]), 3)] for p in P]})
    for part, f in (("north", -1), ("south", 1)):
        for e in (-1, 1):  # the walls that stand forward in the halls, niches and all
            out.append({"what": f"niche, {part}, {'east' if e > 0 else 'west'}", "floor": round(Y, 2), "high": 2.6, "poly": [[round(e * x, 3), round(f * z, 3)] for x, z in ((1.72, FACE), (4.12, FACE), (4.35, EDGE - .1), (1.72, EDGE))]})
    return out


def afar(skin, q):
    """A flame from afar: three sides, three rows."""
    P, N, T, L, I = q
    r = {"v-fire": (3, 4), "v-flame": (2, 2), "v-tip": (2, 3)}[skin]
    n, r = (6, r[0]) if len(P) == 6 * r[0] else (8, r[1])
    rows = [0, r - 1]
    k = np.array([[a * n + b for b in (0, n // 3, 2 * (n // 3), n - 1)] for a in rows]).ravel()
    I = faces(len(rows), 4)
    P = P[k]
    area = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1)
    return P, N[k], T[k], L[k], I[area > 1e-7]


FIRE = ("l-fire", "l-flame", "l-tip", "l-blue")


def apart(R, table):
    """The flames leave the room's meshes: the engine draws its own, which move. The drawings and the panoramas still show these, from files of their own."""
    rows, R.rows = [q for q in R.rows if q[1] in FIRE], [q for q in R.rows if q[1] not in FIRE]
    at, skins = Path(WORK) / "shapes" / "lamp", Path(WORK) / "skins" / "lamp" / "table.json"
    for skin in FIRE:
        some, k, I = [q for q in rows if q[1] == skin], 0, []
        for q in some:
            I.append(q[6] + k)
            k += len(q[2])
        np.savez(at / f"only-{skin}.npz", skin=skin, P=np.concatenate([q[2] for q in some]).astype(np.float32), N=np.concatenate([q[3] for q in some]).astype(np.float32), T=np.concatenate([q[4] for q in some]).astype(np.float32), I=np.concatenate(I).astype(np.int32))
    # foot and height of each, as the packer reads them: x, y, z, height
    np.save(at / "next" / "flames.npy", np.array(R.high, np.float32))

    def told():
        """The scene paints them with these skins and lets them cast no shadow."""
        for f, change in ((skins, lambda q: q | {s: table[s] for s in FIRE}), (at / "info.json", lambda q: q | {"ghosts": [*q["ghosts"], *FIRE]})):
            f.write_text(json.dumps(change(json.loads(f.read_text(encoding="utf-8")))), encoding="utf-8")
    return told


def export():
    f = OUT / "lamp" / "table.json"
    names = "bowl spout fire flame tip blue wick drip niche2 bed clean soot rim dark wall niche inner top bronze brass petals floor line vault stand lit trough glow".split()
    table = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {f"l-{n}": {} for n in names}
    R = room()
    for side, s in (("east", 1), ("west", -1)):
        print(side, "live lamps", sum(l["kind"] == "beam" and l["at"][0] * s > 0 and 12 < abs(math.degrees(math.atan2(l["at"][0], -l["at"][2]))) < 168 for l in R.lamps), "flames", sum(p[0] * s > 0 for p in R.fires))
    if WORK:
        (Path(WORK) / "shapes" / "lamp" / "next").mkdir(parents=True, exist_ok=True)
        told = apart(R, table)
    R.tie = "@"  # each quarter is a piece of its own for the engine: one near, the others from the far file
    R.export(table, polished={"skins": ["l-floor"], "y": Y}, far=("foot", "<lambda>"), near=("l-inner", "l-wall", "l-rim", "l-bronze", "l-niche", "l-niche2", "l-dark", "l-top", "l-stand", "l-brass", "l-bed", "l-soot", "l-clean", "l-vault"), few={f"l-{k[2:]}": (lambda q, k=k: afar(k, q)) for k in ("v-fire", "v-flame", "v-tip")}, lists={"files": ["room.glb", "far.glb"], "cells": {k: [6] for k in ("east", "west", "north", "south")}}, covers=["lamp-hall-north", "lamp-hall-south", "lamp-east", "lamp-west"], captures=CAPTURES, hull=HULL, blocked=blocked(), shots=[dict(name=k, eye=r3(e), at=r3(a), fov=f) for k, (e, a, f) in SHOTS.items()], flames="flames.npy" if WORK else [], apart=True)
    if WORK:
        told()


if __name__ == "__main__":
    export()
