"""The maker's table: the steps of Bidri on a table, modelled for this museum. Five dishes with one drawing stand in the order of the work, and behind them vessels that wait at some of the steps.
The order and what each step looks like follow the pages named in sources.md; the forms are everyday ones and no copy of any piece."""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "bidri"))        # the room's own drawings and metals

import skins
from garden import K, TAU, draw_leaf, zigzag
from kit import LOTUS, Sheet, bez, flower, iris, petal, poppy, turn
from paint import Area, V, mix, noise, save, smooth  # noqa: F401
from sheet import pixels
from solid import Parts, ball, curve, faces, soft, tube, turned

CAST, CUT, LAID, FILED, BLACK = range(5)              # from the mould; blackened for a while and cut; silver hammered in; filed until the first black is gone; blackened for good
CELL, TALL, FACE, LOW, BAND = .256, .400, .1180, .272, .120     # one step's part of the picture: its width and height; radius of the dish; where the frieze begins and how high it is
WIDE = 5 * CELL
BARE = {CAST: "blank", CUT: "coat", LAID: "coat", FILED: "bare", BLACK: "satin"}      # the same step where nothing is drawn


def drawing(G=8.0):
    """A dish: a flower, eight poppies round it, a hem of small leaves. Above it a frieze of four arches with a plant in each.
    Drawn G times as large as it is laid on, because the gaps of the kit are made for plants of a metre."""
    s = Sheet(0, 0, CELL * G, TALL * G, .00025 * G, 71)
    s.nib = 1.6
    rng = np.random.default_rng(9)
    m = np.array([CELL / 2, CELL / 2]) * G
    a = np.linspace(0, TAU, 181)
    E = np.stack([np.cos(a), np.sin(a)], 1)

    def ring(r, w):
        s.poly(np.concatenate([m + (r + w / 2) * G * E, m + (r - w / 2) * G * E[::-1]]), "s", mark=False)
    for r, w in ((.0275, .0016), (.0302, .0006), (.0900, .0016), (.0932, .0006), (.1125, .0016)):
        ring(r, w)
    s.mark(m + .0312 * G * E)
    flower(s, m, .0245 * G, 8, .5, heart=.6, heartmetal="s")
    stems = []
    for i in range(8):
        f = i * TAU / 8
        d, n = np.array([math.cos(f), math.sin(f)]) * G, np.array([-math.sin(f), math.cos(f)]) * G
        S = bez(m + d * .0312, m + d * .042 + n * .007, m + d * .052 - n * .005, m + d * .0625, 40)
        poppy(s, S[-1] - d * .001, f, .0225 * G, n=5, cupmetal="s")
        stems.append((S, f))
    for S, f in stems:
        for j, e in ((5, 1), (13, -1), (22, 1), (29, -1)):
            draw_leaf(s, S[j], f + e * .85, .0205 * G, -e * .8, .25, 5, .30, need=.90, shrink=6)
    for S, _ in stems:
        s.strand(S, .0014 * G, .0010 * G)
    for i in range(8):                                # a bud between two poppies
        g = (i + .5) * TAU / 8
        q = np.array([math.cos(g), math.sin(g)]) * G
        s.poly(turn(petal(.0120 * G, .0036 * G, LOTUS), g - math.pi / 2, m + q * .0745), "s")
        s.mark(m + q * .080 + K * .006 * G)
    for _ in range(2600):
        r, g = rng.uniform(.034, .0875), rng.uniform(0, TAU)
        c = m + r * G * np.array([math.cos(g), math.sin(g)])
        if s.free(K * .0025 * G + c) > .999:
            s.poly(K * .00085 * G + c, "s")
            s.mark(K * .0034 * G + c)
    for i in range(48):
        g = i * TAU / 48
        s.poly(turn(petal(.0130 * G, .0033 * G, LOTUS), g - math.pi / 2, m + .0963 * G * np.array([math.cos(g), math.sin(g)])), "s", mark=False)
    y0 = LOW * G
    for y, w in ((.0045, .0016), (.0072, .0006), (.0205, .0006), (.0232, .0016), (BAND - .0045, .0016), (BAND - .0072, .0006)):
        s.poly(np.array([(-.01, y - w / 2), (CELL + .01, y - w / 2), (CELL + .01, y + w / 2), (-.01, y + w / 2)]) * G + (0, y0), "s", mark=False)
    zigzag(s, y0 + .0100 * G, CELL * G / 20, .0072 * G, .0020 * G)
    c = CELL * G / 4
    at = lambda x, y: (x, y0 + y * G)
    for i in range(4):
        x = (i + .5) * c
        for e in (-1, 1):                             # the arch, and a leaf in the corner over it
            A = np.concatenate([bez(at(x + e * c * .47, .024), at(x + e * c * .47, .060), at(x + e * c * .50, .076), at(x + e * c * .30, .088), 20), bez(at(x + e * c * .30, .088), at(x + e * c * .16, .096), at(x + e * c * .05, .098), at(x, .110), 16)[1:]])
            s.strand(A, .0013 * G, .0013 * G)
            s.poly(turn(petal(.0125 * G, .0040 * G, LOTUS), e * -.95, at(x + e * c * .30, .0935)), "s")
        P = bez(at(x, .0245), at(x + .004 * G, .040), at(x - .004 * G, .054), at(x, .0665), 40)
        (iris if i % 2 else poppy)(s, P[-1], math.pi / 2, (.0290 if i % 2 else .0235) * G)
        for j, e in ((2, 1), (7, -1), (14, 1), (20, -1), (27, 1), (32, -1)):
            draw_leaf(s, P[j], math.pi / 2 - e * .85, (.0250 - .0003 * j) * G, e * .9, .25, 5, .30, need=.88, shrink=6)
        s.strand(P, .0015 * G, .0010 * G)
        for _ in range(500):
            q = np.array(at(x + rng.uniform(-.42, .42) * c, rng.uniform(.027, .094)))
            if s.free(K * .0025 * G + q) > .999:
                s.poly(K * .00085 * G + q, "s")
                s.mark(K * .0036 * G + q)
    return s


def stage(k, on, tag, wire, cut, A):
    """Colour, roughness, metal and slopes of one step."""
    U = np.full_like(on, 0 if k == CAST else 1.3)
    c, r, q = skins.zinc(A, U, .3 + .1 * k)
    m, z = np.full_like(on, .60), np.zeros_like(on)
    fine = A.stain(.09, .5, (.4, .9))
    if k == CAST:                                     # a small thing cast in fine sand: hardly a pit; dark zinc grey, with the dull shine of metal, not of clay
        return (.45 * c + .55 * skins.CAST) * V(.60, .625, .66), np.clip(r - .10, .34, .8), np.full_like(on, .86), .4 * q
    if k in (CUT, LAID):
        c, r, m = mix(c, V(.0125, .0125, .0130) * (1 + .8 * fine[..., 0:1]), np.full_like(on, .96)), .60 + .1 * fine[..., 1], np.full_like(on, .04)
    if k == CUT:                                      # the bed the chisel leaves: grey metal, its wall in shade; no silver yet
        near = skins.gaussian_filter(on, 1.6)
        wall = np.clip(1.8 * (1 - near), 0, 1) * on
        X, Y = A.uv()
        marks = .5 + .5 * np.sin((X * np.cos(tag * 6.28) + Y * np.sin(tag * 6.28)) / A.k / .0011 * 6.28)
        c, r, m = mix(c, skins.FRESH * .82 * (1 - .72 * wall - .22 * marks)[..., None], on), mix(r, .46 + .2 * wall, on), np.maximum(m, on)
        return c, r, m, q + skins.slope(-.00050 * near + .00004 * marks * on, A.px)
    if k == BLACK:
        c, r, q = skins.ground(A, .3)
        m = np.zeros_like(on)
    sc, sr, sq = skins.silver(on, tag, wire, cut, A, .3, age=.25)     # just finished: hardly any piece has gone grey
    if k != BLACK:                                    # fresh from the hammer, or from the file: bright and dull, without a mirror; filed, it hardly parts from the zinc
        sc = mix(sc, skins.FRESH * (1.35 if k == LAID else 1.18) * (1 - .8 * cut)[..., None], np.full_like(on, .75))
        sr = np.maximum(sr, .44)
    o = on[..., None]
    z = skins.rim(on, tag, cut, A, .00028 if k == LAID else .00008)
    return mix(c, sc, on), mix(r, sr, on), m * (1 - on) + on * (1 - .9 * cut), q * (1 - o) + sq + skins.slope(z, A.px)


def steps(t):
    """The five steps side by side in one picture. One point is a third of a millimetre."""
    w, h = 768, 1200
    p = pixels(drawing(), w, h)
    out = [stage(k, *p, Area(w, h, CELL / w, k * CELL, 0, 4.0)) for k in range(5)]
    c, r, m, q = (np.concatenate([np.broadcast_to(o[i], (h, w, *np.shape(o[i])[2:])) for o in out], 1) for i in range(4))
    save(skins.ME, "steps", c, r, m, q, (WIDE, TALL), t)


def bare(k):
    """The same step where nothing is drawn."""
    def paint(t):
        n, S = 384, .30
        A = Area(n, n, S / n, 0, 0, 4.0)
        zero = np.zeros((n, n), np.float32)
        c, r, m, q = stage(k, zero, zero, zero, zero, A)
        if k == FILED:
            c, r, m, q = *skins.zinc(A, zero + 1.3, .6)[:2], .60, skins.zinc(A, zero + 1.3, .6)[2]
        save(skins.ME, BARE[k], c, r, m, q, (S, S), t)
    return paint


def stone(t):
    """The top of the table: the stone of the floor in one piece, honed and not polished, because the program mirrors only the floor truly."""
    n, S = 768, 1.2
    A = Area(n, n, S / n)
    big, mid, fine = A.stain(1.2, 0, (.3, .7)), A.stain(.4, 0, (.3, .7)), A.stain(.1, 0, (.3, .7))
    save(skins.ME, "table", mix(V(.0125, .0125, .0140), V(.0215, .0215, .0235), .6 * big[..., 1] + .4 * mid[..., 0]), .36 + .03 * mid[..., 1] + .02 * fine[..., 0], 0, A.slope("rub", 1.2, .03), (S, S), t, f0=.075)


def profile(points, n=5):
    return np.asarray(curve(points, n), float)


def surface(o, skin, prof, n, T):
    """A body of revolution whose picture is laid on by T(turn of 0 to 1, way along the outline of 0 to 1)."""
    q = np.asarray(prof, float)
    d = np.gradient(q, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    a = np.linspace(0, 1, n + 1)
    P = np.stack([q[:, :1] * np.sin(TAU * a), np.repeat(q[:, 1:], n + 1, 1), q[:, :1] * np.cos(TAU * a)], -1)
    N = np.stack([d[:, 1:] * np.sin(TAU * a), np.repeat(-d[:, :1], n + 1, 1), d[:, 1:] * np.cos(TAU * a)], -1)
    return P, N, a, s / s[-1], s[-1]


def frieze(o, k, prof, times, n=16):
    """The frieze of a step, `times` times round the body. Every length of it is a piece of its own, so that no neighbour in the picture shows."""
    P, N, a, s, _ = surface(o, None, prof, n * times, None)
    for i in range(times):
        c = slice(i * n, (i + 1) * n + 1)
        u = np.linspace(.0006, CELL - .0006, n + 1) + k * CELL
        T = np.stack(np.broadcast_arrays(u[None], (LOW + .0008 + s * (BAND - .0016))[:, None]), -1)
        o.add("hand", "steps", P[:, c], N[:, c], T, faces(len(prof), n + 1))


def woven(o, skin, prof, times, wide, n=48, at=0.0):
    """One of the room's own drawings, as small as it is on a vessel: `times` widths of it round the body."""
    P, N, a, s, long = surface(o, None, prof, n, None)
    r = float(np.mean(np.asarray(prof)[:, 0]))
    T = np.stack(np.broadcast_arrays((a * times * wide)[None], (at + s * long * times * wide / (TAU * r))[:, None]), -1)
    o.add("hand", skin, P, N, T, faces(len(prof), n + 1))


def round_(o, skin, prof, n=48, **k):
    turned(o, "hand", skin, prof, (0, 0, 0), n, **k)


def dish(k):
    o = Parts()
    r, m = np.array([.0004, .030, .060, .088, .094, .104, .1165]), (CELL * (k + .5), CELL / 2)
    y = np.array([.0060, .0060, .0060, .0062, .0072, .0112, .0150])
    P, N, a, _, _ = surface(o, None, np.stack([r, y], 1), 64, None)
    o.add("hand", "steps", P, N, np.stack([P[..., 0] + m[0], m[1] - P[..., 2]], -1), faces(len(r), 65), out=np.array([0, 1.0, 0]))
    round_(o, "edge" if k == BLACK else BARE[k], soft([(.1165, .0150), (.1180, .0158), (.1192, .0146), (.1180, .0132)], .0005), 64)
    if k == CAST:                                     # the stump of the runner, not yet cut off, and the seam round the edge
        g = np.linspace(0, TAU, 65)
        tube(o, "hand", "blank", np.stack([.1194 * np.sin(g), 0 * g + .0145, .1194 * np.cos(g)], 1), .0009, 5, up=np.array([0, 1.0, 0]), closed=True)
        d = np.array([math.sin(1.0), 0, math.cos(1.0)])
        tube(o, "hand", "blank", np.array([d * .1160, d * .1270, d * .1282]) + [0, .0135, 0], np.array([.0052, .0044, .0030]), 8, up=np.array([0, 1.0, 0]))
    round_(o, BARE[k], [(.1180, .0132), (.104, .0085), (.094, .0040), (.070, .0024), (.070, 0), (.066, 0), (.066, .0024), (.0004, .0024)], 64)
    return o


def seam(o, prof, turn_, w=.0011):
    """The thin ridge that stays where the two halves of a mould met."""
    e = np.array([math.sin(turn_), 0, math.cos(turn_)])
    q = np.asarray(prof, float)
    tube(o, "hand", "blank", q[:, :1] * e + q[:, 1:] * np.array([0, 1.0, 0]), w, 5, up=np.cross(e, [0, 1.0, 0]))


def huqqa(k):
    """A round base for a water pipe: a pressed ball on a small foot, a straight neck with a collar."""
    o = Parts()
    belly = profile([(.0500, .0100), (.0700, .0270), (.0800, .0560), (.0755, .0860), (.0560, .1080), (.0360, .1160)], 6)
    round_(o, BARE[k], soft([(.0420, 0), (.0520, 0), (.0530, .0040), (.0500, .0100)], .0012), 48)
    frieze(o, k, belly, 2, 24)
    neck = profile([(.0290, .1230), (.0245, .1340), (.0235, .1480), (.0250, .1590)], 4)
    round_(o, "edge" if k == BLACK else BARE[k], soft([(.0360, .1160), (.0372, .1180), (.0350, .1212), (.0290, .1230)], .0008), 48)
    if k == BLACK:
        woven(o, "chevron", neck, 1, 1.28, 40)
    else:
        round_(o, BARE[k], neck, 40)
    round_(o, "edge" if k == BLACK else BARE[k], soft([(.0250, .1590), (.0300, .1605), (.0305, .1650), (.0260, .1660), (.0205, .1655)], .0009), 40)
    round_(o, BARE[k], [(.0004, .1490), (.0195, .1500), (.0205, .1655)], 40, outward=False)
    return o


def vase(k):
    """A slender vase: a foot, a high shoulder, a narrow neck that opens again."""
    o = Parts()
    round_(o, "edge" if k == BLACK else BARE[k], soft([(.0300, 0), (.0420, 0), (.0430, .0045), (.0360, .0110), (.0250, .0170), (.0235, .0215)], .0012), 44)
    body = profile([(.0235, .0215), (.0310, .0420), (.0480, .0820), (.0585, .1160), (.0580, .1360), (.0480, .1560), (.0310, .1710), (.0215, .1840)], 5)
    neck = profile([(.0215, .1840), (.0180, .2050), (.0185, .2300), (.0260, .2520), (.0370, .2640)], 5)
    for t in (.75, .75 + math.pi) if k == CAST else ():
        seam(o, np.concatenate([body, neck[1:]]), t)
    for prof, skin, times, wide in ((body, "lattice", 1, 1.536), (neck, "chevron", 1, 1.28)):
        if k == BLACK:
            woven(o, skin, prof, times, wide, 48)
        else:
            round_(o, BARE[k], prof, 48)
    round_(o, "edge" if k == BLACK else BARE[k], soft([(.0370, .2640), (.0382, .2652), (.0370, .2664), (.0340, .2650)], .0006), 44)
    round_(o, BARE[k], np.r_[[(.0004, .2050)], profile([(.0340, .2650), (.0230, .2520), (.0155, .2300), (.0150, .2050)], 4)[::-1]], 36, outward=False)
    return o


def box(k):
    """A round box for betel with a low domed lid and a bud on top."""
    o = Parts()
    edge = "edge" if k == BLACK else BARE[k]
    round_(o, BARE[k], soft([(.0660, 0), (.0740, 0), (.0752, .0030), (.0765, .0060)], .0008), 48)
    frieze(o, k, [(.0765, .0060), (.0765, .0220), (.0765, .0400), (.0765, .0660)], 2, 24)
    round_(o, edge, soft([(.0765, .0660), (.0790, .0670), (.0790, .0705), (.0770, .0720)], .0006), 48)
    r = np.array([.0140, .0300, .0450, .0600, .0700, .0770])
    y = .0720 + .0210 * (1 - (r / .0770) ** 2) ** .8
    P, N, a, _, _ = surface(o, None, np.stack([r, y], 1), 56, None)
    g = FACE / .0790
    o.add("hand", "steps", P, N, np.stack([P[..., 0] * g + CELL * (k + .5), CELL / 2 - P[..., 2] * g], -1), faces(len(r), 57), out=np.array([0, 1.0, 0]))
    top = float(y[0])
    round_(o, edge, profile([(.0145, top - .0006), (.0110, top + .0030), (.0052, top + .0065), (.0060, top + .0095), (.0105, top + .0160), (.0085, top + .0230), (.0030, top + .0290), (.0003, top + .0310)], 3), 24)
    return o


def chisels():
    """Two small chisels with square shafts, and the point the drawing is scratched with."""
    o = Parts()
    for i, (x, turn_, long, w) in enumerate(((-.022, -.10, .125, .0034), (0, .05, .110, .0028), (.024, -.02, .150, .0020))):
        d, p = np.array([math.sin(turn_), 0, math.cos(turn_)]), np.array([x, w, 0])
        g = np.array([0, .72, .80, .94, 1.0])
        C = p + d * long * (g - .5)[:, None]
        flat_ = i < 2
        tube(o, "hand", "filed", C, w * (np.array([1, 1, .75, .75, .30]) if flat_ else np.array([1, 1, .8, .35, .08])), 6 if flat_ else 8, up=np.array([0, 1.0, 0]))
    return o


# piece, step, metres along the table from the visitor's left, metres across it towards the visitor, lean towards the visitor in degrees, height of a low base
FLIP = 2.80                                           # the leaf's foot lies at the visitor's right: a place x from the left is FLIP - x from the foot
CENTRE = dict(work="met454601", at=(1.50, -.13), base=(.115, .10))      # the old huqqa base from the Deccan, the only historic work on the table; without it (None) our own finished one stands here
SET = [(dish, CAST, .44, .10, 12, 0), (dish, CUT, .80, .19, 12, 0), (dish, LAID, 1.16, .26, 12, 0), (dish, FILED, 1.52, .28, 12, 0), (dish, BLACK, 1.88, .27, 12, 0),
       (vase, CAST, .66, -.16, 0, 0), (box, CUT, .96, -.22, 0, 0), (huqqa, LAID, 1.21, -.35, 0, 0), (vase, BLACK, 1.84, -.28, 0, 0), (box, BLACK, 2.14, -.06, 0, 0), (chisels, CUT, .98, -.01, 0, 0),
       (huqqa, BLACK, *((2.36, .12) if CENTRE["work"] else CENTRE["at"]), 0, 0 if CENTRE["work"] else CENTRE["base"][1])]
LAMPS = [(.50, .02, 32), (.98, 0, 36), (1.50, -.06, 42), (1.88, .05, 42), (2.20, 0, 40)]


def place(q, root, along, near, height):
    """Everything on the table. `along` the leaf from its foot, `near` towards the visitor; height(x): the table's top there, x from the foot."""
    up = np.array([0, 1.0, 0])
    r, h = CENTRE["base"]
    c = root + along * (FLIP - CENTRE["at"][0]) + near * CENTRE["at"][1] + up * height(FLIP - CENTRE["at"][0])
    turned(q, "hand", "satin", soft([(r + .012, 0), (r + .012, .010), (r, h - .008), (r - .003, h - .004)], .003), tuple(c), 64)
    turned(q, "hand", "edge", soft([(r - .003, h - .004), (r - .001, h - .002), (r - .003, h), (r - .010, h)], .0008), tuple(c), 64)
    turned(q, "hand", "satin", [(r - .010, h), (.0004, h)], tuple(c), 64)
    old = c + up * h                                      # where the old work stands
    for make, k, x, z, lean, high in SET:
        x = FLIP - x
        o = make(k) if make is not chisels else make()
        c, s = math.cos(math.radians(lean)), math.sin(math.radians(lean))
        side = np.cross(up, near)
        M = np.stack([side, up * c + near * s, near * c - up * s])
        p = root + along * x + near * z + up * (height(x) + high + .0006)
        if lean:                                      # it leans on a low black stud
            turned(q, "hand", "satin", soft([(.050, 0), (.046, FACE * s - .046 * s / c + .0010), (.0004, FACE * s - .046 * s / c + .0010)], .001), tuple(p), 24)
            p = p + up * FACE * s
        for key, v in o.p.items():
            q.p.setdefault(key, []).extend((P @ M.astype(np.float32) + p.astype(np.float32), N @ M.astype(np.float32), T, I) for P, N, T, I in v)
            q.m.setdefault(key, []).extend(o.m[key])
    return old
