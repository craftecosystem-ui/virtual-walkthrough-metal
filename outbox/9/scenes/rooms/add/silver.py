"""For the finished Silver Bell (bake d561fb5). The new moon laid down as a table: a hunting plate upright in its middle, bowls in its left horn, what is left of five more on a slope in its right one, under low light."""
import math

import numpy as np

from parts import TAU, spun, top, unit
from solid import Parts, curve, faces, soft, tube, turned

C, UP, COOL, FULL = np.array([35.2922, 0, 14.6185]), np.array([0, 1.0, 0]), (.90, .95, 1.0), "full"
q, lights, rows = Parts(), [], {}


def ray(a):
    return np.array([math.sin(math.radians(a)), 0, -math.cos(math.radians(a))])


def spot(name, at, power, size, to, wide, blend):
    f = lambda v: [float(x) for x in v]
    lights.append(dict(name=name, kind="SPOT", at=f(at), power=float(power), colour=list(COOL), size=size, to=f(to), wide=wide, blend=blend, **({"dark": True} if name == "work" else {})))      # the lamps of the works light nothing that mirrors them: the floor would show them through the table


def lamp(p, aim, power, wide, name, stem):
    tube(q, "stems", "arm", stem, np.interp(np.linspace(0, 1, len(stem)), [0, 1], [.013, .009]), 10)
    d = unit(np.asarray(aim) - p)
    spun(q, "stems", "arm", curve([(.012, -.085), (.030, -.075), (.040, -.035), (.050, 0)], 3), p, d, 24)
    g = np.linspace(0, TAU, 21)                           # the lit glass, its skin laid flat on it, in metres
    e = unit(np.cross(UP if abs(d @ UP) < .99 else np.array([1.0, 0, 0]), d))
    o = np.array([.036, 0])[:, None, None] * np.stack([np.cos(g), np.sin(g)], -1)
    P = p + o @ np.stack([e, np.cross(d, e)]) - d * np.array([.022, .020])[:, None, None]
    q.add("stems", "lampglow", P, np.broadcast_to(d, P.shape), o, faces(2, 21))
    s = float(np.linalg.norm(np.asarray(aim) - p))
    spot(name, p + d * .03, power * s * s / .12, .02, aim, wide, .9)


BACK, TURNED = 292.5, 10.0                                # it stands between the two doors, eleven metres from both; its hollow opens to who comes in (bearing 190)
AT, R, DEEP, HIGH = 5.55, 1.75, .66, .80                  # from the middle of the room to the middle of the outer curve; its radius; how deep the table is in the middle; its height
TIP = 80.0
OUT, SIDE = ray(TURNED), ray(TURNED + 90)
MID = np.array([C[0], 0, C[2]]) + AT * ray(BACK)
SLOPE = 25.0                                              # the pieces lean towards the visitor by so much
PLATE = 8.0                                               # the plate leans back by so much

# spot: work, bearing on the table in degrees from its middle (left below nought), distance from the middle of the curve, width, height, depth as built, how it lies
SET = {
    23: ("met322973", 0, 1.40, (0.219, 0.217, 0.045), "plate"),
    14: ("met243823", -17, 1.58, (0.170, 0.033, 0.168), "bowl"),
    15: ("met243838", -25, 1.29, (0.178, 0.030, 0.175), "bowl"),
    12: ("met243820", -33, 1.58, (0.151, 0.052, 0.157), "bowl"),
    13: ("met243822", -42, 1.33, (0.153, 0.040, 0.154), "bowl"),
    21: ("met243829", -50, 1.59, (0.103, 0.054, 0.103), "bowl"),
    22: ("met243837", -58, 1.52, (0.172, 0.033, 0.170), "bowl"),
    17: ("met243825", 20, 1.44, (0.181, 0.043, 0.178), "piece"),
    18: ("met243826", 31.5, 1.45, (0.175, 0.041, 0.165), "piece"),
    16: ("met243824", 42.5, 1.46, (0.153, 0.039, 0.153), "piece"),
    19: ("met243827", 51.5, 1.48, (0.060, 0.006, 0.041), "piece"),
    20: ("met243828", 58, 1.50, (0.033, 0.003, 0.044), "piece"),
}
LOW, STAND = .030, .190                                   # the lower edge of the slope over the table; the height of the plate's drum
LEDGE = (13.0, 62.0, 1.30, 1.60)                          # from and to in degrees, from and to in metres


def d(t):
    return math.cos(math.radians(t)) * OUT + math.sin(math.radians(t)) * SIDE


def on(t, r, y=0.0):
    return MID + r * d(t) + y * UP


def deep(t):
    return DEEP * np.maximum(np.cos(np.radians(np.abs(t) * 90 / TIP)), 0) ** .62 + .006


def outline(a=0.0):
    """The edge of the moon, once round; a: how far inside."""
    t = TIP * np.sin(np.linspace(-1, 1, 49) * math.pi / 2)
    return [on(k, R - a) for k in t] + [on(k, R - max(deep(k) - a, a)) for k in t[::-1][1:-1]]


def table():
    t = TIP * np.sin(np.linspace(-1, 1, 49) * math.pi / 2)
    flat = lambda P: np.stack([(P - MID) @ SIDE + 3, (P - MID) @ OUT + 3], -1)
    P = np.array([[on(k, R - .012 - f * (deep(k) - .024 if deep(k) > .03 else 0), HIGH) for k in t] for f in np.linspace(0, 1, 4)])
    q.add("foot", "block", P, np.broadcast_to(UP, P.shape), flat(P), faces(*P.shape[:2]))
    for edge, sign in ((lambda k, a: R - a, 1), (lambda k, a: R - max(deep(k) - a, a), -1)):
        for (a0, y0), (a1, y1) in (((.090, 0), (.090, .070)), ((.090, .070), (.0, .078)), ((.0, .078), (.0, HIGH - .012)), ((.0, HIGH - .012), (.012, HIGH))):
            L = np.array([on(k, edge(k, 0)) for k in t])
            s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]
            P = np.array([[on(k, edge(k, a), y) for k in t] for a, y in ((a0, y0), (a1, y1))])
            g = np.gradient(L, axis=0)
            n = unit(np.cross(g, UP))
            n = n * np.sign((n * np.array([d(k) for k in t])).sum(1))[:, None] * sign
            slant = math.atan2((a1 - a0), (y1 - y0))
            N = n * math.cos(slant) + UP * math.sin(slant)
            tall = a0 == a1 == 0                      # the body of the moon is beaten silver like the great discs; it hovers on a dark foot set back
            T = np.stack(np.broadcast_arrays((.66 * (s - s[-1] / 2) + 1.66)[None] if tall else s[None], np.array([y0, y1])[:, None] * (.75 if tall else 1) + (1.1 if tall else 0)), -1)
            q.add("foot", FULL if tall else "block", P, np.broadcast_to(N, P.shape), T, faces(*P.shape[:2]))
    for y, a, w in ((HIGH - .010, -.003, .009), (.082, -.002, .006)):      # the thin moon that one sees from both doors: a wire of silver round the edge
        tube(q, "foot" if y > .5 else "wires", "rim", np.array([p + UP * y for p in outline(a)]), w, 7, up=UP, closed=True)


def slope():
    """One leaning face for the five pieces, lower towards the visitor."""
    t0, t1, r0, r1 = LEDGE
    t, k = np.linspace(t0, t1, 27), math.tan(math.radians(SLOPE))
    y = lambda r: HIGH + LOW + (r - r0) * k
    late = lambda a: R - deep(a) + .045 - r0
    front = lambda a: r0 + .5 * (late(a) + math.hypot(late(a), .05))       # where the horn grows narrow the slope draws back with it
    rr = lambda a, k: front(a) + k * (r1 - front(a))
    P = np.array([[on(a, rr(a, k), y(rr(a, k))) for a in t] for k in (0, .5, 1)])
    n = np.array([UP * math.cos(math.radians(SLOPE)) - d(a) * math.sin(math.radians(SLOPE)) for a in t])
    q.add("holder", "felt", P, np.broadcast_to(n, P.shape), np.array([[(math.radians(a) * 1.45, rr(a, k)) for a in t] for k in (0, .5, 1)]), faces(*P.shape[:2]))
    for edge, s in ((front, -1), (lambda a: r1, 1)):
        P = np.array([[on(a, edge(a), HIGH + h * (y(edge(a)) - HIGH)) for a in t] for h in (0, 1)])
        q.add("holder", "block", P, np.broadcast_to(s * np.array([d(a) for a in t]), P.shape), np.array([[(math.radians(a) * 1.45, h * (y(edge(a)) - HIGH)) for a in t] for h in (0, 1)]), faces(2, len(t)))
    for a, s in ((t0, -1), (t1, 1)):
        ends = (front(a), r1)
        P = np.array([[on(a, r, HIGH) for r in ends], [on(a, r, y(r)) for r in ends]])
        side = s * (math.cos(math.radians(a)) * SIDE - math.sin(math.radians(a)) * OUT)
        q.add("holder", "block", P, np.broadcast_to(side, P.shape), np.array([[(r, 0) for r in ends], [(r, y(r) - HIGH) for r in ends]]), faces(2, 2))
    tube(q, "wires", "rim", np.array([on(a, front(a), y(front(a)) + .001) for a in t]), .003, 6, up=UP)
    return y


def pose(x):
    """A turn about the work's own x axis, rows first: over nought its front goes down, below nought its top goes back."""
    c, s = math.cos(math.radians(x)), math.sin(math.radians(x))
    return [[1, 0, 0], [0, c, -s], [0, s, c]]


def works():
    y, shown = slope(), []
    for n, (w, t, r, size, how) in SET.items():
        if w in rows:
            size = tuple(rows[w])
        f = -d(t)
        across = math.cos(math.radians(t)) * SIDE - math.sin(math.radians(t)) * OUT
        turn = math.degrees(math.atan2(f[0], f[2]))
        v = dict(spot=n, id=w, turn=turn, size=[float(k) for k in size], sacred=False, title="")
        if how == "bowl":
            p, v["y"] = on(t, r, HIGH), HIGH + .0012
        elif how == "piece":
            c, s = math.cos(math.radians(SLOPE)), math.sin(math.radians(SLOPE))
            up = UP * c + f * s
            p = on(t, r, y(r)) + up * .0008
            v.update(y=float(p[1]), pose=pose(SLOPE))
            for e in (-1, 1) if size[0] > .05 else (0,):  # two pins at its lower edge, so that it cannot slide
                u, z = (.437, .27) if n == 18 else (.30, .40) if e else (0, .5)      # the rim with the feast is open in front
                b = on(t, r, y(r)) + across * e * size[0] * u + (f * c - UP * s) * (size[2] * z + .0035)
                tube(q, "pins", "arm", np.array([b - up * .004, b + up * (.006 + .45 * size[1])]), .0016, 6)
        else:
            p = on(t, r, HIGH)
            turned(q, "holder", "block", soft([(.125, 0), (.125, STAND - .006), (.119, STAND)], .004), p, 40)
            top(q, "holder", "block", .119, STAND, p, n=40)
            tube(q, "wires", "rim", p + np.array([.1255 * (np.sin(a) * OUT + np.cos(a) * SIDE) + (STAND - .012) * UP for a in np.linspace(0, TAU, 41)]), .0035, 6, up=UP, closed=True)
            s, c = math.sin(math.radians(PLATE)), math.cos(math.radians(PLATE))
            lift = .018                                   # its lowest point over the drum; its depth lies before the plane of the back
            v.update(y=HIGH + STAND + lift, pose=pose(-PLATE))
            b = p + UP * (STAND + lift)
            D, W, h = size[2] / 2 + .003, size[0], size[1]
            for e in (-1, 1):                             # two wires: a hook under the rim, and up behind it
                x = e * W * .30
                rise = h / 2 - math.sqrt((h / 2) ** 2 - x ** 2)      # the round edge stands higher beside its middle
                at = lambda z, k: b + across * x + f * (z * c - k * s) + UP * (k * c + z * s)
                L = [at(D, rise + .012), at(D, rise - .004), at(-D, rise - .004), at(-D - .001, h * .72)]
                tube(q, "pins", "arm", np.array(L), .0026, 8, up=across)
                tube(q, "pins", "arm", np.array([at(-D, rise - .004), at(-D, rise - .004) * [1, 0, 1] + UP * (HIGH + STAND - .002)]), .0030, 8)
            o = p - f * .27 + UP * (STAND + lift + h / 2)          # behind it a small dark moon: the light rim stands before it, as the works do before the great discs
            for a, b_, k in ((0, 1, 1), (-.008, 1, -1)):
                g = np.linspace(0, TAU, 49)
                ring = np.cos(g)[:, None] * UP + np.sin(g)[:, None] * across
                P = o + a * f + np.linspace(0, .28, 5)[:, None, None] * ring[None]
                T = np.stack([(P - o) @ across + 1.86, (P - o) @ UP + 1.86], -1)
                q.add("holder", "back", P, np.broadcast_to(f * k, P.shape), T, faces(*P.shape[:2]))
            tube(q, "ring", "rim", o + .283 * ring - .004 * f, .007, 7, up=f, closed=True)
        v.update(x=float(p[0]), z=float(p[2]))
        shown.append(v)
    return shown


REACH, RISE, DEEPEST = 1.70, 1.64, .27                    # the standing moon: half its width, its height along its own plane, how broad it is at the top
LEAN = unit(.50 * OUT + .866 * UP)                        # it leans away from the visitor, over the works and higher than a head


def bow(f, a=0.0):
    """A point of the standing moon, f degrees from its left tip; a: from its outer edge inwards."""
    f = math.radians(f)
    return MID + .30 * OUT + (HIGH - .01) * UP - (REACH - a) * math.cos(f) * SIDE + (RISE - a) * math.sin(f) * LEAN


def light():
    """A thin moon of beaten silver stands on the two horns of the table, as if the table's own edge rose. It carries all lamps, so nothing stands before a work and no stem throws its shade."""
    g = np.linspace(0, 180, 57)
    broad = lambda f: .012 + DEEPEST * math.sin(math.radians(f)) ** 1.5
    n = unit(np.cross(SIDE, LEAN))
    n = n * -np.sign(n @ OUT)                             # towards the visitor
    for side, sign in ((.008, 1), (-.008, -1)):
        P = np.array([[bow(f, k * broad(f)) + n * side for f in g] for k in (0, .5, 1)])
        T = np.stack([(P - MID) @ SIDE + 1.75, (P - MID) @ LEAN - .5], -1)
        q.add("arms", FULL, P, np.broadcast_to(n * sign, P.shape), T, faces(*P.shape[:2]))
    for k in (0, 1):
        tube(q, "wires" if k else "arms", "rim", np.array([bow(f, k * broad(f)) for f in g]), .010 if k == 0 else .008, 6, up=n)
    for f, aim, power, wide in (
        (50, on(0, 1.40, HIGH + STAND + .12), 11, 17),      # the plate, from the side
        (24, on(-54, 1.47, HIGH + .02), 8.6, 46),            # the bowls, low from the horn
        (68, on(-26, 1.45, HIGH + .04), 5.3, 42),            # and from above
        (156, on(42, 1.45, HIGH + .10), 2.6, 50),            # the pieces along their slope
        (114, on(26, 1.45, HIGH + .10), 3.6, 46),            # and from above, so that the pale lines read
    ):
        root = bow(f, broad(f))
        d_ = unit(aim - root)
        tip = root + d_ * .14
        lamp(tip, aim, power, wide, "work", np.array([root, root + d_ * .03, tip - d_ * .08]))
    # moonlight on the standing moon and on the body of the table, from high up in the room, so that both are seen as silver from the door
    for at, to, power, wide, size in ((MID - 3.2 * OUT + 1.2 * SIDE + 4.6 * UP, bow(92, .02), 3.8, 32, .4), (MID - 3.4 * OUT - 1.4 * SIDE + 3.9 * UP, MID + 1.0 * OUT + .55 * UP, 1.5, 36, 1.0)):
        spot("moonlight", at, power * float(np.linalg.norm(to - at)) ** 2 / .12, size, to, wide, 1.0)


def group(sizes, vault=None):
    q.p.clear()
    q.m.clear()
    lights.clear()
    rows.update({SET[n][0]: sizes[SET[n][0]] for n in SET if SET[n][0] in sizes})
    table()
    shown = works()
    light()
    p = [[round(float(v[0]), 3), round(float(v[2]), 3)] for v in outline(-.02)[::4]]
    return dict(parts=q, works=shown, lights=lights, blocked=[dict(what="new moon table", floor=0, high=round(HIGH + RISE * .866, 2), poly=p)],
                near=[("foot", .0010), ("holder", .0006), ("arms", .0012), ("pins", .0004), ("wires", .0006), ("ring", .0008), ("stems", .0012)], middle=[("foot", .004), ("holder", .003), ("arms", .004), ("pins", .002), ("wires", .003), ("ring", .003), ("stems", .004)], far=[("foot", .06), ("holder", .05), ("arms", .04)],
                dense=[("foot", 80), ("holder", 150), ("arms", 40), ("pins", 150), ("wires", 80), ("ring", 80), ("stems", 40)], skip_far=("pins", "wires", "stems", "ring"), skip_middle=(), fields=6,
                again=dict(skins=("water", "glade"), near=[(float(MID[0]), float(MID[2]), 4.5)], low=.08))
