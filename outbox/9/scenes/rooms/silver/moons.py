"""Four discs of raised silver, and what they carry."""
import math

import numpy as np

from base import BEFORE, BIG, BLIND, BLIND_R, BLIND_Y, C, COME, FULL, GREAT, GROUPS, GUESTS, H, HALF, LIFT, MOON, NEW, OLD, SOON, TOP, TRUE, UP, frame, pos, q, ray
from form import WORKS
from parts import TAU, ball, curve, faces, soft, spun, top, tube, turned, unit, way
from skins import LACE, edge_of
from solid import normals

THICK = .012
COOL, MOONLIGHT = (.90, .95, 1.0), (.74, .86, 1.0)
LAMP = {2: .4, 3: 18, 4: 22, 5: 17, 6: 32, 7: 27, 8: 40, 9: 17, 10: 16, 11: 12}        # 11 is not measured yet
# plate and dish lean back in their files: width, height and depth as they stand, from the release's sources.json
LEANS = {2: (.3199, .2907, .1477), 6: (.2060, .1967, .0856)}
SIDE = {NEW: 1.9, HALF: 1.9, OLD: 1.9}


def outline(m, n=20):
    """From the middle to the rim: radius, and depth behind the rim."""
    R, D = MOON[m]["R"], MOON[m]["D"]
    r = R * np.linspace(0, 1, n) ** .8
    return np.stack([r, D * (1 - (r / R) ** 2)], 1)


arc = lambda p: np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]


def axes(m):
    at, out, side = frame(m)
    t = math.radians(MOON[m]["up"])
    return at(0, 0, MOON[m]["y"]), -math.cos(t) * out + math.sin(t) * UP, math.cos(t) * UP + math.sin(t) * out, side


def on(m, x, y, lift=0.0):
    """A point of the hollow side, x to the right and y up in the disc itself."""
    o, n, v, side = axes(m)
    R, D = MOON[m]["R"], MOON[m]["D"]
    x, y = np.asarray(x, float), np.asarray(y, float)
    return o + x[..., None] * side + y[..., None] * v - (D * (1 - (x * x + y * y) / R ** 2) - lift)[..., None] * n


def behind(m, u, y):
    """How far behind the middle of the rim the hollow side lies, at u to the side and the height y."""
    k = MOON[m]
    t, lo, hi = math.radians(k["up"]), -.5, 1.0
    for _ in range(40):
        w = (lo + hi) / 2
        d, v = w * math.cos(t) - (y - k["y"]) * math.sin(t), w * math.sin(t) + (y - k["y"]) * math.cos(t)
        r = math.hypot(u, v)
        lo, hi = (w, hi) if d < k["D"] * (1 - (r / k["R"]) ** 2) else (lo, w)
    return lo


def disc(m):
    o, n, v, side = axes(m)
    p = outline(m)
    s = arc(p)
    half = s[-1] + .03
    a = np.linspace(0, TAU, 81)
    ring = np.cos(a)[:, None] * v + np.sin(a)[:, None] * side
    for skin, g, way_ in ((m, p, 1), ("back", p + [0, THICK], -1)):
        P = o + g[:, None, :1] * ring[None] - g[:, None, 1:] * n
        N = unit(n[None, None] - 2 * MOON[m]["D"] / MOON[m]["R"] ** 2 * g[:, None, :1] * ring[None]) * way_
        T = np.stack([s[:, None] * np.sin(a) + half, s[:, None] * np.cos(a) + half], -1)
        q.add("moons", skin, P, N, T, faces(*P.shape[:2]))
    R = MOON[m]["R"]
    tube(q, "moons", "rim", o + (R + .008) * ring - .010 * n, .026, 10, up=n, closed=True)   # the rim, turned over a wire


def foot(m):
    """A low block of blackened wood in which the disc stands, and a strut behind it."""
    at, out, side = frame(m)
    o, n, v, _ = axes(m)
    k = MOON[m]
    low = k["y"] - k["R"] * math.cos(math.radians(k["up"]))
    p = at(0, float((o - k["R"] * v - at(0, 0, 0)) @ out), 0)
    turned(q, "foot", "block", soft([(.62, 0), (.62, low + .09), (.60, low + .11)], .010), p, 56)
    top(q, "foot", "block", .60, low + .11, p, n=56)
    a = np.linspace(0, TAU, 65)
    for y, r in ((low + .055, .622), (.030, .624)):       # two wires of silver round the block
        tube(q, "foot", "rim", p + np.stack([r * np.sin(a), 0 * a + y, r * np.cos(a)], 1), .009, 6, up=UP, closed=True)
    b = o - (k["D"] + THICK) * n
    w = float((b - at(0, 0, 0)) @ out)
    L = curve([(w + .62, .0), (w + .60, .7), (w + .42, b[1] - .28), (w + .03, b[1] - .02)], 6)
    tube(q, "foot", "iron", np.array([at(0, a, y) for a, y in L]), np.interp(np.linspace(0, 1, len(L)), [0, 1], [.050, .034]), 12, up=side)
    turned(q, "foot", "iron", soft([(.20, 0), (.20, .025), (.17, .035), (.06, .040)], .004), at(0, w + .62, 0), 40)


def hang():
    o, n, v, side = axes(FULL)
    R = MOON[FULL]["R"]
    for e in (-1, 1):
        f = e * .62
        p = o + R * (math.cos(f) * v + math.sin(f) * side) - .02 * n
        ball(q, "moons", "rim", p, .045, 16, 9)
        tube(q, "wires", "iron", np.array([p, [C[0] + .10 * e, 14.7, C[2]]]), .012, 8)


def halo():
    """A ring of soft light behind the rim of the full moon."""
    o, n, v, side = axes(FULL)
    a = np.linspace(0, TAU, 97)
    ring = np.cos(a)[:, None] * v + np.sin(a)[:, None] * side
    R = MOON[FULL]["R"]
    P = np.stack([o - .05 * n + (R + x) * ring for x in (-.04, .055)])
    q.add("halo", "halo", P, np.broadcast_to(n, P.shape), np.stack([np.stack([a * R, a * 0 + x], -1) for x in (0, .095)]), faces(2, 97))


def lace():
    """Twisted wire, soldered to a narrow band, along the inner side of the crescent next to the door."""
    R = MOON[NEW]["R"]
    y = np.linspace(-.90 * R, .90 * R, 73)
    x = edge_of(NEW, y, R)
    g = unit(np.stack([np.gradient(x), np.gradient(y)], 1))
    across = np.stack([-g[:, 1], g[:, 0]], 1)
    s = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
    w = LACE[1] * np.minimum(1, np.minimum(s, s[-1] - s) / .45 + .06)
    k = np.linspace(0, 1, 4)
    X, Y = x[:, None] + across[:, :1] * w[:, None] * k, y[:, None] + across[:, 1:] * w[:, None] * k
    P = on(NEW, X, Y, .010)
    N = normals(P)
    N = N * np.sign(np.einsum("ijk,k->ij", N, axes(NEW)[1]))[..., None]
    q.add("lace", "lace", P, N, np.stack([np.repeat(s[:, None], 4, 1), LACE[1] / 2 + (k - .5) * w[:, None]], -1), faces(*P.shape[:2]))
    L, m = np.arange(.20, s[-1] - .15, .108), .5 * (P[:, 1] + P[:, 2])
    for k_ in L:                                          # a row of beads: near by one sees the wire, from the door the string of beads
        ball(q, "lacewire", "rim", np.array([np.interp(k_, s, m[:, i]) for i in range(3)]) + .006 * axes(NEW)[1], .021 * min(1, .45 + min(k_, s[-1] - k_) * .9), 12, 6)
    for j, r in ((0, .010), (3, .010)):
        tube(q, "lacewire", "rim", P[:, j], r, 8, up=axes(NEW)[1])


def strap(a, b, up):
    a, b = np.asarray(a, float), np.asarray(b, float)
    m = a * .45 + b * .55
    m[1] = min(a[1], b[1]) - .04
    tube(q, "holder", "arm", way([a, m, b - [0, .045, 0], b], 7), .018, 12, up=up)
    ball(q, "holder", "arm", a, .030, 14, 8)


ROUND = 36 if COME else 56                                 # sides of a saucer: with more shelves in the room a little coarser, to stay within its triangles


def saucer(p, r):
    turned(q, "holder", "arm", curve([(.022, -.040), (r * .45, -.034), (r * .82, -.016), (r, .004), (r + .007, .009), (r + .002, .012), (r - .008, .008), (r - .018, .003)], 2), p, ROUND)
    top(q, "felt", "felt", r - .015, 0, p, n=ROUND, rings=3)


def easel(p, side, size, lean, t, apart=.16):
    """Two wires under and behind a thing that leans back; its lower edge lies in their hooks."""
    w, h, d = size
    s, c = math.sin(math.radians(lean)), math.cos(math.radians(lean))
    to = np.cross(side, UP)
    out = to if to @ frame(NEW)[1] > 0 or to @ frame(OLD)[1] > 0 else -to
    m = h / 2 * s
    Q = [(-d / 2 * c - m - t, d * s + .10 * h), (-d / 2 * c - m - t, t), (d / 2 * c - m + t, t * .6), (d / 2 * c - m + t + .7 * h * s, .7 * h * c)]
    for e in (-1, 1):
        tube(q, "holder", "arm", np.array([p + out * z + UP * y + side * e * apart * w for z, y in Q]), t, 10, up=side)


def cradle(n, p, turn, k):
    """What holds a horn that cannot stand: its underside, or its narrow neck, followed by a wire. Points in metres of the work itself."""
    a = math.radians(turn)
    R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
    up = LIFT[n]

    def wire(L, r, m=6):
        L = np.array(L, float)
        tube(q, "holder", "arm", p + way(L, m) @ R.T * k + UP * up * k, r * k, 8, up=UP if n == 5 else R @ np.array([1.0, 0, 0]))

    if n == 3:                                            # a forked saddle under the horn, and a small rest under its curve near the tip
        wire([(-.02, .052, .0365), (-.02, .031, .0275), (-.02, .0200, .0165), (-.02, .0135, .006), (-.02, .0110, -.004), (-.02, .0108, -.014), (-.02, .0150, -.0265), (-.02, .032, -.0345)], .0022)
        wire([(-.02, .0110, -.007), (-.02, .0, -.007), (-.02, -up, -.007)], .0032)
        wire([(.05, .0090, -.053), (.05, .0002, -.043), (.05, -.0012, -.032), (.05, -.0004, -.022), (.05, .0045, -.0125)], .0020)
        wire([(.05, -.0012, -.032), (.05, -.010, -.032), (.05, -up, -.032)], .0028)
    else:                                                 # a fork from behind round the neck between the two heads
        wire([(-.033, .068, -.012), (-.0365, .068, -.032), (-.0355, .068, -.049), (-.031, .068, -.060), (-.020, .068, -.0685), (-.008, .068, -.0705), (.004, .068, -.0685), (.0155, .068, -.060), (.0215, .068, -.049), (.0265, .068, -.032), (.0250, .068, -.012)], .0024)
        wire([(-.008, .068, -.0705), (-.008, .066, -.080), (-.008, .056, -.088), (-.008, .030, -.090), (-.008, -up, -.090)], .0032)


def lamp(p, aim, power, wide, name="work", stem=None):
    if stem is not None:
        tube(q, "arms", "arm", stem, np.interp(np.linspace(0, 1, len(stem)), [0, 1], [.013, .009]), 10)
    d = unit(np.asarray(aim) - p)
    spun(q, "arms", "arm", curve([(.012, -.085), (.030, -.075), (.040, -.035), (.050, 0)], 3), p, d, 24)
    g = np.linspace(0, TAU, 21)                           # the lit glass, its skin laid flat on it, in metres
    e = unit(np.cross(UP if abs(d @ UP) < .99 else np.array([1.0, 0, 0]), d))
    o = np.array([.036, 0])[:, None, None] * np.stack([np.cos(g), np.sin(g)], -1)
    P = p + o @ np.stack([e, np.cross(d, e)]) - d * np.array([.022, .020])[:, None, None]
    q.add("arms", "lampglow", P, np.broadcast_to(d, P.shape), o, faces(2, 21))
    s = float(np.linalg.norm(np.asarray(aim) - p))
    H.light(name, "SPOT", p + d * .03, power * s * s / .12, COOL, size=.02, to=aim, wide=wide, blend=.9)


def over(m, x, aim, n, wide=22):
    """A lamp on a wire from the upper rim, x to the side of its middle, well before the works."""
    _, out, side = frame(m)
    o, _, v, _ = axes(m)
    R = MOON[m]["R"]
    f = math.asin(np.clip(x / R, -1, 1))
    root = o + R * (math.cos(f) * v + math.sin(f) * side)
    tip = root - out * 1.0 - UP * .16
    lamp(tip, aim, LAMP[n], wide, "work", way([root, root - out * .35 + UP * .11, root - out * .80 + UP * .04, tip - unit(aim - tip) * .08], 6))


def beside(m, e):
    """The second lamp of a disc, from the side at the height of the works."""
    at, out, side = frame(m)
    o, _, v, _ = axes(m)
    R, f = MOON[m]["R"], math.radians(80)
    root = o + R * (math.cos(f) * v + e * math.sin(f) * side)
    p = root - out * .50 + UP * .12 + e * side * .12
    aim = at({NEW: -.1, HALF: -.7, OLD: .4}[m], 0, 1.45)
    r = unit(aim - p)
    lamp(p, aim, SIDE[m], 70, "side", way([root, (root + p) / 2 + UP * .05 - out * .06, p - r * .08], 6))


def works_of(m):
    at, out, side = frame(m)
    placed, larges = {}, []
    turn = -MOON[m]["back"]
    for n, (u, w, y) in GROUPS[m].items():
        k = WORKS["silver"].get(n, {})
        size = np.array(LEANS.get(n) or [k["width"], k["height"], k["depth"]])

        def put(u, w, y, size, t):
            p = at(u, w, y)
            r = max(.052, .5 * math.hypot(size[0], size[2]) * .92 + .035)
            saucer(p, r)
            y0 = y - (.12 + .5 * r)
            strap(at(u, behind(m, u, y0) - .008, y0), p - UP * .036, side)
            if n in (2, 6):
                easel(p, side, size, 0, t)
            if n == 6:                                    # the scan is dark by itself: a dull black plate behind it keeps the shining disc from drowning it
                c = at(u, w + .058, y + t + size[1] * .5)
                for g, fine in (([(.134, .004), (.140, .001), (.140, -.005), (.134, -.009)], 5), ([(.134, -.009), (.07, -.009), (0, -.009)], 1)):
                    spun(q, "holder", "arm", curve(g, 3) if fine > 1 else g, c, -out, 48)      # its narrow edge has points of light of its own: with the dark back in one piece it took the shade of the back
                    q.m[("holder", "arm")][-1]["L"] = q.p[("holder", "arm")][-1][2] * fine
                spun(q, "felt", "felt", [(.134, .004), (.07, .004), (0, .004)], c, -out, 48)
            if n in LIFT:
                cradle(n, p, turn, t / .001)
            return p

        p = put(u, w, y, size, .0028 if n in (2, 6) else .001)
        placed[n] = dict(y=y + LIFT.get(n, 0), turn=turn)
        aim = p + UP * size[1] * .55
        if n in BIG:
            s, (u2, w2, y2) = BIG[n]
            b = put(u2, w2, y2, size * s, .001 * s)
            larges.append(dict(spot=n, scale=s, x=float(b[0]), y=float(b[1] + LIFT.get(n, 0) * s), z=float(b[2]), turn=turn, large=True, size=[float(x) for x in size * s]))
            aim = aim * .45 + (b + UP * size[1] * s * .5) * .55
        over(m, u * .85, aim, n, 24 if n == 5 else 13 if n == 6 else 36 if n in BIG else 18)      # the lamp of the heads is narrow: the bright plate stands close above them
    return placed, larges


def blind():
    """Two dark discs, never polished, each on a low block: from its door the fountain stands before one of them."""
    out = []
    for (x, z), back in BLIND:
        n, side = -ray(back), ray(back + 90)
        o = pos(x, z) + BLIND_Y * UP
        r = BLIND_R * np.linspace(0, 1, 9)
        half, a = 1.86, np.linspace(0, TAU, 73)
        ring = np.cos(a)[:, None] * UP + np.sin(a)[:, None] * side
        for d, s in ((0, 1), (-THICK, -1)):
            P = o + r[:, None, None] * ring[None] + d * n
            q.add("moons", "back", P, np.broadcast_to(n * s, P.shape), np.stack([r[:, None] * np.sin(a) + half, r[:, None] * np.cos(a) + half], -1), faces(9, 73))
        tube(q, "moons", "rim", o + (BLIND_R + .006) * ring - THICK / 2 * n, .020, 8, up=n, closed=True)
        low = BLIND_Y - BLIND_R
        p = pos(x, z)
        turned(q, "foot", "block", soft([(.50, 0), (.50, low + .09), (.48, low + .11)], .010), p, 48)
        top(q, "foot", "block", .48, low + .11, p, n=48)
        b = [pos(x, z) + (BLIND_R + .05) * math.sin(k) * side + .52 * math.cos(k) * n for k in np.linspace(0, TAU, 20, endpoint=False)]
        out.append(dict(what=f"dark disc {back:.0f}", floor=0, high=2.0, poly=[[round(float(v[0]), 3), round(float(v[2]), 3)] for v in b]))
    return out


def guests():
    """The works before the dark discs: a saucer on a wire from the disc, and one narrow lamp from its upper rim."""
    placed = {}
    for n in COME:
        _, i, u, y = GUESTS[n]
        (x, z), back = BLIND[i]
        k, out, side = WORKS["silver"].get(n) or SOON[n], ray(back), ray(back + 90)
        o = pos(x, z) + u * side
        p = o - BEFORE * out + y * UP
        r = max(.052, .5 * math.hypot(k["width"], k["depth"]) * .92 + .035)
        saucer(p, r)
        strap(o + (y - .12 - .5 * r) * UP, p - UP * .036, side)
        placed[n] = dict(y=y, turn=-back)
        f = math.asin(np.clip(u * 1.3 / BLIND_R, -1, 1)) if u else -.42
        root = pos(x, z) + BLIND_Y * UP + BLIND_R * (math.cos(f) * UP + math.sin(f) * side)
        tip, aim = root - out * 1.05 + UP * .10, p + UP * k["height"] * .55
        lamp(tip, aim, LAMP[n], 26 if k["height"] > .3 else 18, "work", way([root, root - out * .35 + UP * .13, root - out * .80 + UP * .14, tip - unit(aim - tip) * .08], 6))
    return placed


def strips(at, w, to, power, rows=(3.05, 3.80), long=8.0, high=.12):
    """A narrow bright strip and a faint one over it, before a dark room: silver is known by dark next to bright. Every eye height sees the discs mirror what
    hangs between 2.4 and 3.7 m there, so they show on each disc from every side."""
    for y, k in zip(rows, (1.6, .4)):
        H.light("sheen", "AREA", at(0, w, y), power * k, MOONLIGHT, size=(long, high), to=at(0, 0, to), spread=120, seen=True)


def shine():
    """Moonlight: a lamp for each bright part, one for the full moon, and what the full moon sends down to the fountain."""
    for m in (NEW, HALF, OLD):                            # silver is seen by what it mirrors: a dark room, one narrow bright strip, a little blue from above
        at, out, side = frame(m)
        strips(at, -4.2, 2.1, 1.0)
        H.light("sheen", "AREA", at(.1, -4.3, 3.15), .6, MOONLIGHT, size=(7.4, 2.2), to=at(.1, 0, 2.2), spread=120, seen=True)
        H.light("sheen", "AREA", at(0, -2.6, 7.6), 2.6, (.30, .50, 1.0), size=(4.0, 1.6), to=at(0, 0, 2.0), spread=120, seen=True)
    for m, n_, u, w, y in ((HALF, 7, -1.5, -1.7, 1.75), (OLD, 6, .95, -1.9, 1.95)):   # tureen and hunting dish are polished and dark: each mirrors a small sheet of its own
        at, (a, b, c) = frame(m)[0], GROUPS[m][n_]
        H.light("sheen", "AREA", at(u, w, y), .16, COOL, size=(.5, .7), to=at(a, b, c + (.18 if n_ == 7 else .10)), spread=50, seen=True)
    for n_, e in ((9, -1), (10, 1)):                      # mug and goblet too, before their dark discs
        if n_ in COME:
            _, i, u, y = GUESTS[n_]
            (x, z), back = BLIND[i]
            p = pos(x, z) + u * ray(back + 90) - BEFORE * ray(back) + (y + .5 * WORKS["silver"][n_]["height"]) * UP
            H.light("sheen", "AREA", p - 1.5 * ray(back) + .95 * e * ray(back + 90) + .35 * UP, .16, COOL, size=(.5, .9), to=p, spread=50, seen=True)
    o, n, v, side = axes(FULL)
    for e in (-1, 1):
        H.light("moon", "SPOT", o + n * 2.6 - UP * 1.2 + side * e * 1.5, 110, MOONLIGHT, size=.35, to=o, wide=46, blend=1.0)
    at = frame(FULL)[0]                                   # the full moon has a wide soft sheet too: it is the one thing that glows
    for u, w, y, wide, high, power in ((-2.6, -4.3, 3.6, 2.2, 1.3, .45), (-.4, -2.1, 4.75, 1.3, .8, .13), (5.4, -3.6, 4.2, 3.6, 1.6, .80)):     # what it mirrors to the first door, to the middle, to the second door
        H.light("sheen", "AREA", at(u, w, y), power, MOONLIGHT, size=(wide, high), to=o, spread=60 if w > -3 else 38, seen=True)
    H.light("full", "SPOT", o + n * .60 - UP * .7, 260, MOONLIGHT, size=.30, to=np.array([C[0], TOP, C[2]]), wide=22, blend=.8, dark=True)   # on the fountain
    # its light on the floor: a wide pale pool with a soft edge, in which the fountain stands and throws its shadow; no metal shows the lamp itself
    H.light("full", "SPOT", o + n * .45 - UP * .4, 900, MOONLIGHT, size=.90, to=np.array([C[0], 0, C[2]]), wide=104, blend=1.0, dark=True)
    w = WORKS["silver"][1]["height"]
    great = np.array([C[0], TOP + GREAT * w * .55, C[2]])
    true = np.array(C) * [1, 0, 1] + TRUE["r"] * ray(TRUE["back"]) + UP * (TRUE["y"] + w * .55)
    for a, r, power in ((-1.9, -3.2, 900), (-3.4, 1.5, 900), (2.6, -2.2, 560)):   # gilt silver shows its lamps: one from the side of each door, one across
        H.light("work", "SPOT", pos(a, r, 3.3), power, (1, .80, .54), size=.10, to=great, wide=24, blend=.7)
    for e in (-38, 38):                                   # the true piece has two of its own
        H.light("work", "SPOT", true + 2.2 * ray(TRUE["back"] + e) + UP * 1.7, 1050, (1, .84, .62), size=.06, to=true, wide=13, blend=.7)
    for door in (249.1, 335.9):                           # and what the polished parts mirror to each door: two tall sheets of light
        for e in (-42, 42):
            H.light("sheen", "AREA", np.array(C) * [1, 0, 1] + 2.1 * ray(door + e) + UP * 3.7, 2.4, (1, .82, .58), size=(.34, 1.2), to=great, spread=40, seen=True)


def all_of():
    placed, larges, blocked = guests(), [], blind()
    for m in MOON:
        disc(m)
    hang()
    halo()
    lace()
    for m, e in ((NEW, 1), (HALF, 1), (OLD, -1)):         # the second lamp stands at the bright side: the shadows fall into the dark
        foot(m)
        beside(m, e)
        a, b = works_of(m)
        placed.update(a)
        larges += b
        at, out, side = frame(m)
        R, g = MOON[m]["R"], np.linspace(0, TAU, 24, endpoint=False)
        ring = [at((R + .08) * math.sin(k), .42 + .78 * math.cos(k), 0) for k in g]
        blocked.append(dict(what=f"moon {m}", floor=0, high=2.0, poly=[[round(float(p[0]), 3), round(float(p[2]), 3)] for p in ring]))
    shine()
    return placed, larges, blocked
