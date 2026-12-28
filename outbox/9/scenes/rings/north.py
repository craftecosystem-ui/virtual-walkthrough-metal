"""The north hall of the House: a low broad block for the guardian lion and a high stand for the small temple lion on the one side, a household's brass on three low steps on the other.

The vessels are forms of every day, modelled for this museum, no copy of any one piece. Nothing of the household stands by the lion, and the floor before it stays free.
`north(room)` draws into anything that has add, light and a list `works` (lib.Ring, or the group of add/house.py).
"""
from lib import *
from rooms import grid, moved
import swing

LION = dict(id="e16e5d2c", size=(.377, .80, .583), at=(2.62, -19.30), high=.50)
SNOW = dict(id="2f2e5cb5", size=(.183, .200, .117), at=(2.96, -17.0), high=1.08)  # a temple lion, small and nearly black: high up before the pale wall
SIDE, MIDDLE = -11.2, 19.35              # the west wall of the hall in degrees, and how far from the axis the middle of the steps stands
STEPS = ((1.24, .17), (.84, .35), (.44, .55))  # how far each step reaches from the wall, and its height
WIDE = 1.52


def curved(q, fine=3):
    """A smooth line through the points."""
    q = np.asarray(q, float)
    e = np.concatenate([[2 * q[0] - q[1]], q, [2 * q[-1] - q[-2]]])
    t = np.linspace(0, 1, fine, endpoint=False)[:, None]
    out = [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(e, e[1:], e[2:], e[3:])]
    return np.concatenate([*out, q[-1:]])


def block(w, d, q, r=.045, corner=6):
    """A body on an oblong with round corners; q tells (in from the outline, height) from the foot up. Local axes: x right, y up, z to the visitor."""
    a = np.linspace(0, np.pi / 2, corner)
    P, N = [], []
    for k, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        g = a + k * np.pi / 2
        n = np.stack([np.cos(g), np.sin(g)], 1)
        P.append(np.array([sx * (w / 2 - r), sz * (d / 2 - r)]) + n * r)
        N.append(n)
    P, N = np.concatenate([*P, P[0][:1]]), np.concatenate([*N, N[0][:1]])
    u = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    out, v = [], 0.0
    for part in runs(np.asarray(q, float), 35):
        t = np.gradient(part, axis=0)
        t = t / np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)          # (in, up)
        l = np.r_[0, np.cumsum(np.hypot(*np.diff(part, axis=0).T))]
        G = np.stack([np.stack([P[:, 0] - N[:, 0] * i, np.full(len(P), y), P[:, 1] - N[:, 1] * i], 1) for i, y in part])
        M = np.stack([np.stack([N[:, 0] * e[1], np.full(len(P), e[0]), N[:, 1] * e[1]], 1) for e in t])
        out.append(grid(G, M, np.stack([np.repeat(u[None], len(part), 0), np.repeat((l + v)[:, None], len(P), 1)], -1)))
        v += l[-1]
    i, y = q[-1]
    e = P[:-1] - N[:-1] * i
    n = len(e)
    top_ = np.concatenate([[[0, 0]], e])
    F = np.stack([0 * np.arange(n), (np.arange(n) + 1) % n + 1, np.arange(n) + 1], 1)
    out.append((np.stack([top_[:, 0], np.full(n + 1, y), top_[:, 1]], 1), np.tile([0, 1.0, 0], (n + 1, 1)), top_ * [1, -1], F))
    return out


FOOT = [(.020, 0), (.020, .010)], [(.020, .010), (.0, .015)]          # a dark joint at the floor, so that a heavy body is seen to rest on it


def side(a):
    c, s = math.cos(rad(a)), math.sin(rad(a))
    return np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])


def back(a):
    c, s = math.cos(rad(a)), math.sin(rad(a))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


# ---- the vessels: outside from the foot to the lip, then the inside down again

JAR = ([(.40, 0), (.43, .04), (.74, .22), (.95, .50), (1.0, .78), (.91, 1.10), (.68, 1.36), (.48, 1.50), (.42, 1.60), (.46, 1.72), (.62, 1.82), (.70, 1.85)], [(.69, 1.87), (.60, 1.84), (.44, 1.73), (.39, 1.60), (.46, 1.46), (.60, 1.36)], 1.34)
LOTA = ([(.50, 0), (.53, .05), (.80, .30), (.98, .66), (.99, .92), (.86, 1.22), (.66, 1.44), (.62, 1.56), (.70, 1.70), (.84, 1.80)], [(.82, 1.82), (.67, 1.71), (.58, 1.56), (.62, 1.42), (.76, 1.28)], 1.26)
BOWL = ([(.36, 0), (.39, .05), (.66, .14), (.88, .34), (.985, .58), (1.0, .66)], [(.975, .665), (.955, .58), (.85, .36), (.63, .18), (.30, .10)], .09)


def vessel(form, R, n=34):
    out, inside, floor = form
    o, i = curved(out), curved(inside)
    q = [o, np.concatenate([o[-1:], i]), np.array([inside[-1], (0, floor)])]
    return [m for v in q for m in turned(np.asarray(v) * R, n, size=.11)]


def turn_and_rest(M, how, wall=None):
    M = [(v[0] @ how.T, v[1] @ how.T, *v[2:]) for v in M]
    P = np.concatenate([v[0] for v in M])
    go = np.array([0, -P[:, 1].min(), 0 if wall is None else wall - P[:, 2].min()])
    return [(v[0] + go, *v[1:]) for v in M]


def tray(R):
    return [m for v in ([(0, 0), (R * .86, 0)], curved([(R * .86, 0), (R * .955, .012), (R, .030)], 4), [(R, .030), (R * .985, .034)], curved([(R * .985, .034), (R * .93, .018), (R * .85, .006)], 4), *(np.array(v) * [R, 1] for v in ([(.85, .006), (.63, .006)], [(.63, .006), (.62, .0085), (.60, .0085), (.59, .006)], [(.59, .006), (.23, .006)], [(.23, .006), (.22, .0085), (.20, .0085), (.19, .006)], [(.19, .006), (0, .006)]))) for m in turned(np.asarray(v, float), 44, size=.11)]


def mortar(k):
    q = curved(np.array([(.056, .034), (.066, .062), (.082, .130), (.090, .152)]) * k)
    foot = np.array([(.066, 0), (.070, .006), (.066, .014), (.052, .022), (.050, .028), (.056, .034)]) * k
    lip = np.array([(.090, .152), (.093, .158), (.090, .164), (.083, .163)]) * k
    inside = curved(np.array([(.083, .163), (.072, .110), (.050, .062), (.018, .048)]) * k)
    return [m for v in (foot, q, lip, inside, [(.018 * k, .048 * k), (0, .046 * k)]) for m in turned(np.asarray(v), 30, size=.08)]


def lamp(H, dishes=1):
    """A standing oil lamp: a domed foot, a stem with rings, a dish with five lips for wicks, a bud on top. Not lit."""
    k = H / .56
    foot = curved(np.array([(.112, .008), (.108, .020), (.070, .040), (.030, .062), (.018, .082)]) * k)
    stem = np.array([(.018, .082), (.028, .090), (.028, .100), (.014, .112), (.012, .200), (.024, .214), (.027, .224), (.024, .234), (.012, .248), (.011, .372), (.022, .384), (.022, .392), (.014, .402)]) * k
    dish = curved(np.array([(.014, .402), (.060, .408), (.096, .424), (.108, .440)]) * k)
    top_ = curved(np.array([(.105, .443), (.090, .430), (.055, .418), (.016, .418)]) * k)
    bud = curved(np.array([(.016, .418), (.012, .450), (.026, .476), (.030, .494), (.018, .524), (.006, .546), (0, .560)]) * k)
    M = [m for v in (np.array([(.112, 0), (.114, .004), (.112, .008)]) * k, foot, stem, dish, np.array([dish[-1], top_[0]]), top_, bud) for m in turned(np.asarray(v), 30, size=.08)]
    out = []
    for m in M:  # the dish runs out into five lips
        P = np.array(m[0], float)
        r, a = np.hypot(P[:, 0], P[:, 2]), np.arctan2(P[:, 0], P[:, 2])
        s = np.clip((r / k - .070) / .038, 0, 1) * ((P[:, 1] > .40 * k) & (P[:, 1] < .45 * k))
        f = 1 + .20 * s * np.maximum(0, np.cos(2.5 * a) ** 2) ** 5
        P[:, 0] *= f
        P[:, 2] *= f
        out.append((P, *m[1:]))
    return out


def small_lamp(R):
    q = curved(np.array([(.42, 0), (.46, .06), (.72, .20), (.95, .40), (1.0, .50)]) * R)
    i = curved(np.array([(.97, .52), (.86, .38), (.55, .22), (.12, .16)]) * R)
    M = [m for v in (q, np.concatenate([q[-1:], i]), np.array([i[-1], (0, .155 * R)])) for m in turned(np.asarray(v), 28, size=.06)]
    out = []
    for m in M:  # drawn out in front to a lip for the wick
        P = np.array(m[0], float)
        a = np.arctan2(P[:, 0], P[:, 2])
        s = np.clip(np.hypot(P[:, 0], P[:, 2]) / R - .5, 0, .5) * 2
        P[:, 2] += R * .42 * s * np.exp(-(a / .42) ** 2)
        out.append((P, *m[1:]))
    return out


# what, skin, step from the front, along the step from the visitor's left, from the wall, size
HOUSEHOLD = [("jar", "cast", 2, -.44, .225, .200), ("jar", "pot", 2, -.07, .245, .158), ("lamp", "cast", 2, .43, .225, .62),
             ("tray", "cast", 1, -.33, .455, .215), ("mortar", "pot", 1, .05, .63, 1.15), ("lota", "cast", 1, .32, .610, .100),
             ("bowls", "pot", 0, -.42, 1.03, .155), ("lying", "cast", 0, -.09, 1.00, .105), ("light", "pot", 0, .28, 1.04, .078)]


def household(room):
    a = rad(SIDE)
    n = np.array([math.cos(a), math.sin(a)])                       # out of the wall into the hall: across the radius, to the east
    foot = polar(MIDDLE, a)
    m = math.atan2(-n[0], n[1])
    to = lambda x, y, z: tuple(float(v) for v in moved((np.array([[x, y, z]], float), np.array([[0, 1.0, 0]]), np.zeros((1, 2)), np.zeros((0, 3), int)), (foot[0], 0, foot[1]), m)[0][0])
    under = 0.0
    for deep, high in STEPS:
        z0 = .17                                                   # before the plinth of the wall
        M = block(WIDE - (.0 if under == 0 else .10 * (high > .4)), deep - z0, ([(.020, 0), (.020, .010), (.0, .015)] if under == 0 else [(.0, under - .002)]) + [(.0, high - .030), (-.010, high - .024), (-.012, high - .012), (-.006, high - .002), (.004, high)], .03, 4)
        room.add("stand", [moved(v, to(0, 0, z0 + (deep - z0) / 2), m) for v in M], "steps of the household", 1.2)
        under = high
    for what, skin, step, x, z, k in HOUSEHOLD:
        y = STEPS[step][1]
        put = lambda M, skin_=skin, at=(0, 0, 0), t=0.0: room.add(skin_, [moved(v, to(x + at[0], y + at[1], z + at[2]), m + rad(t)) for v in M], "household brass", 1.4)
        if what == "jar":
            put(vessel(JAR, k, 38))
        elif what == "lota":
            put(vessel(LOTA, k))
        elif what == "lying":
            put(turn_and_rest(turned(np.array([(0, 0), (.50, 0)]) * k, 34, size=.11) + vessel(LOTA, k), side(98)), t=-28)  # it shows its bottom
        elif what == "tray":
            put(turn_and_rest(tray(k), back(74), 0.0))
        elif what == "bowls":
            for i in range(3):
                put(vessel(BOWL, k * (1 - .055 * i)), ("pot", "cast", "pot")[i], (.004 * i, k * .15 * i, 0))
        elif what == "mortar":
            put(mortar(k))
            p, q = np.array(to(x + .012, y + .062 * k, z + .010)), np.array(to(x - .115 * k, y + .275 * k, z - .045))
            t = np.array([0, .06, .12, .18, .30, .60, .80, .86, .92, .97, 1.0])
            room.add("cast", swing.tube(p + t[:, None] * (q - p), np.array([.012, .019, .021, .017, .011, .010, .011, .017, .018, .014, .006]) * k, 16), "household brass", 1.4)
        elif what == "lamp":
            put(lamp(k))
        elif what == "light":
            put(small_lamp(k), t=18)
    return to


def lion(room):
    x, z = LION["at"]
    aim = unit(np.array([-.35, -16.4]) - [x, z])                     # it looks to who crosses the hall
    m = math.atan2(-aim[0], aim[1])
    H = LION["high"]
    q = np.concatenate([*FOOT, [(.0, .015), (.0, .060)], [(.012, .070)], curved([(.012, .070), (.040, .100), (.062, .150)], 4), curved([(.062, .150), (.066, .25), (.058, H - .130), (.030, H - .085), (.010, H - .070)], 4)[1:], [(.0, H - .066), (.0, H - .012), (.010, H)]])
    room.add("stand", [moved(v, (x, 0, z), m) for v in block(.70, .92, q, .06, 7)], "stands", 1.3)
    return x, z, m


def snow(room):
    x, z = SNOW["at"]
    m = math.atan2(1.0, -.16)                                        # its side to who comes down the hall
    H = SNOW["high"]
    q = np.concatenate([*FOOT, [(.0, .015), (.0, .050)], curved([(.010, .058), (.030, .080), (.044, .120)], 4), curved([(.048, .150), (.052, .50), (.044, H - .110), (.022, H - .070), (.008, H - .058)], 4), [(.0, H - .054), (.0, H - .010), (.008, H)]])
    room.add("stand", [moved(v, (x, 0, z), m) for v in block(.40, .32, q, .035, 7)], "stands", 1.3)
    return x, z, m


def lamps(room, x, z, m, to):
    """New lamps stand at the end of the list. Three for the lion, two for the household; all end on the group and the floor."""
    f, r = np.array([-math.sin(m), math.cos(m)]), np.array([math.cos(m), math.sin(m)])
    y = LION["high"] + .40
    for ahead, across, high, power, warm, wide in ((2.05, -1.25, 4.15, 330, (1, .90, .74), 25), (1.75, 1.45, 3.70, 130, (1, .84, .62), 25), (-.75, 1.10, 3.90, 110, (1, .88, .72), 24)):
        p = np.array([x, z]) + f * ahead + r * across
        room.light("works", "SPOT", [p[0], high, p[1]], power, warm, .05, [x, y, z], wide=wide, blend=.8)
    for a, b, power, warm in (((-.95, 3.95, 2.70), (-.10, .50, .55), 300, (1, .88, .68)), ((1.25, 3.60, 2.35), (.15, .45, .60), 120, (1, .82, .58))):
        room.light("household", "SPOT", to(*a), power, warm, .05, to(*b), wide=34, blend=.9)


def north(room):
    x, z, m = lion(room)
    to = household(room)
    lamps(room, x, z, m, to)
    a, b, g = snow(room)
    f, r = np.array([-math.sin(g), math.cos(g)]), np.array([math.cos(g), math.sin(g)])
    for ahead, across, high, power, warm in ((1.45, -.85, 3.10, 210, (1, .92, .78)), (1.30, 1.00, 2.70, 110, (1, .86, .66))):
        p = np.array([a, b]) + f * ahead + r * across
        room.light("works", "SPOT", [p[0], high, p[1]], power, warm, .05, [a, SNOW["high"] + .10, b], wide=15, blend=.8)
    turn = round(-math.degrees(m) % 360, 2)
    work = dict(id=LION["id"], x=x, y=LION["high"], z=z, turn=turn, size=list(LION["size"]))
    w = WIDE / 2 + .02
    d = STEPS[0][0] + .02
    poly = [[round(to(a, 0, b)[0], 3), round(to(a, 0, b)[2], 3)] for a, b in ((-w, .0), (w, .0), (w, d), (-w, d))]
    c, s = math.cos(m), math.sin(m)
    lion_ = [[round(x + a * c - b * s, 3), round(z + a * s + b * c, 3)] for a, b in ((-.36, -.47), (.36, -.47), (.36, .47), (-.36, .47))]
    small = dict(id=SNOW["id"], x=a, y=SNOW["high"], z=b, turn=round(-math.degrees(g) % 360, 2), size=list(SNOW["size"]))
    c, s = math.cos(g), math.sin(g)
    foot = [[round(a + u * c - v * s, 3), round(b + u * s + v * c, 3)] for u, v in ((-.21, -.17), (.21, -.17), (.21, .17), (-.21, .17))]
    return [work, small], [dict(what="the stand of the small temple lion", floor=0, high=1.3, poly=foot), dict(what="the steps of the household brass", floor=0, high=1.2, poly=poly), dict(what="the block of the guardian lion", floor=0, high=1.3, poly=lion_)]
