"""The maker's table for the finished Bidri Bell (bake abd9947): one more leaf of the pen, laid flat beside the way, with the steps of the work on dishes, the vessels that wait
at some of them, and in their middle an old huqqa base from the Deccan, the one historic work on it. The pieces are in bidri_hand.py, their sources in ../bidri/sources.md.
Metres; `ahead` from the middle of the bell towards the door, `right` to the visitor's right."""
import math

import numpy as np
from scipy.interpolate import PchipInterpolator

import bidri_hand as hand
from parts import bead
from ribbon import spot
from solid import Parts, faces, soft, tube, turned

TAU, UP = 2 * math.pi, np.array([0, 1.0, 0])
C = np.array([35.2922, 0, -14.6185])
FRONT = spot(0, 1.0)
SIDE = np.array([-FRONT[2], 0, FRONT[0]])
SIDE = -SIDE if SIDE @ spot(90, 1.0) < 0 else SIDE
WARM, CLEAR, STOP = (1, .90, .77), (.95, .97, 1), 2 ** .5
SPOT = 12
# the walk round the room runs 9.4 m from the middle; the table stays inside it, 1.5 m from the next stand
TABLE = dict(ahead=7.40, right=2.40, turn=90, long=3.1, half=.66, high=.80)


def frame():
    """Middle on the floor, the way along the leaf from its foot to its tip, and across it away from the visitor."""
    b, t = TABLE, math.radians(TABLE["turn"])
    return C + FRONT * b["ahead"] + SIDE * b["right"], -FRONT * math.cos(t) - SIDE * math.sin(t), SIDE * math.cos(t) - FRONT * math.sin(t)


def leaf(q):
    """The leaf that stands behind the single works, laid flat on two feet: black stone with a line of silver round it, its point bent up like the end of a stroke."""
    b = TABLE
    mid, a, s = frame()
    root = mid - a * b["long"] / 2
    g = np.linspace(0, 1, 44)
    v = b["half"] * PchipInterpolator([0, .06, .25, .56, .80, .93, 1], [.10, .34, .74, 1, .66, .27, .03])(g)
    y = b["high"] + .16 * np.clip((g - .84) / .16, 0, 1) ** 2.2
    M = root + a * (b["long"] * g)[:, None] + UP * y[:, None] - s * (.16 * np.clip((g - .55) / .45, 0, 1) ** 2)[:, None]
    T = np.gradient(M, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    N = np.cross(s, T)
    N *= np.sign(N[:, 1:2])
    u, t = np.linspace(-1, 1, 7), .034
    for k, o in ((0, 1), (-t, -1)):
        P = M[:, None] + s * (v[:, None] * u)[..., None] + N[:, None] * k
        q.add("leaf" if o > 0 else "under", "table" if o > 0 else "satin", P, np.broadcast_to(N[:, None] * o, P.shape), np.stack([v[:, None] * u + b["half"], np.broadcast_to(b["long"] * g[:, None], P.shape[:2])], -1), faces(len(g), len(u)), out=o * UP)
    m, w, f = M - N * t / 2, v[:, None], np.linspace(0, math.pi, 9)[1:, None]
    ring = np.concatenate([m - s * w, m[-1] + s * (v[-1] * np.linspace(-1, 1, 5)[1:-1])[:, None], (m + s * w)[::-1], m[0] + s * v[0] * np.cos(f) - a * v[0] * .6 * np.sin(f)])
    tube(q, "feet", "edge", ring, t * .56, 8, up=UP, closed=True)
    for at, r in ((.24, .15), (.66, .20)):
        i = int(at * (len(g) - 1))
        p, h = np.array([M[i][0], 0, M[i][2]]), float(y[i]) - t
        turned(q, "feet", "satin", soft([(r + .05, 0), (r + .05, .028), (r - .02, .11), (r - .05, h * .55), (r - .02, h - .06), (r + .05, h + .002)], .014), tuple(p), 64)
        turned(q, "feet", "edge", bead(.045, r + .038, .007), tuple(p), 64)
    return root, a, s, lambda x: float(np.interp(x / b["long"], g, y))


def outline():
    b = TABLE
    c, a, s = frame()
    return [[round(float(v[0]), 3), round(float(v[2]), 3)] for v in (c - a * f * (b["long"] / 2 + .05) + s * e * (b["half"] + .05) for f, e in ((1, -.35), (.4, -.95), (-.2, -1), (-1, -.25), (-1, .1), (-.2, 1), (.4, .95), (1, .35)))]


def group(sizes, vault=None):
    q, lights = Parts(), []

    def lamp(name, at, aim, k, colour, size=.04, wide=24):
        s = float(np.linalg.norm(at - aim))
        lights.append(dict(name=name, kind="SPOT", at=[float(v) for v in at], power=k * s * s * STOP, colour=list(colour), size=size, to=[float(v) for v in aim], wide=wide, blend=1.0))
    root, a, s, level = leaf(q)
    old = hand.place(q, root, a, -s, level)
    for x, z, k in hand.LAMPS:
        aim = root + a * (hand.FLIP - x) - s * z + UP * (level(hand.FLIP - x) + .06)
        lamp("work", aim - s * 1.90 + a * .55 + UP * 1.95, aim, k, WARM, wide=16)      # so far out that the top does not mirror it to whoever stands before it
    aim = root + a * (hand.FLIP - .80) - s * .04 + UP * (level(hand.FLIP - .80) + .05)
    lamp("work", aim - s * 1.75 - a * .60 + UP * 1.90, aim, 30, WARM, wide=25, size=.10)      # a soft one more from the other side for the raw dish, the cut one and the box: the dark end of the table
    aim = old + UP * .11                                  # the old piece has one of its own, no wider than itself
    lamp("work", aim - s * 1.80 - a * .60 + UP * 1.80, aim, 32, WARM, wide=9)
    for e in (.3, .75):                                   # along the leaf, low: its silver line shows the shape from the door
        p = root + a * TABLE["long"] * e
        lamp("strip", p + UP * 2.6 - a * .6 - s * 1.3, p + UP * TABLE["high"], 7, CLEAR, wide=40, size=.10)
    id_ = hand.CENTRE["work"]
    works = [dict(spot=SPOT, id=id_, x=float(old[0]), y=round(float(old[1]), 4), z=float(old[2]), turn=round(math.degrees(math.atan2(-s[0], -s[2])), 2), size=list(sizes.get(id_, (.183409, .206727, .185529))), sacred=False, title="")]
    near = [("hand", .0002), ("leaf", .0008), ("under", .002), ("feet", .0010)]
    middle = [("hand", .0012), ("leaf", .003), ("under", .004), ("feet", .004)]
    far = [("hand", .005), ("leaf", .008), ("under", .01), ("feet", .010)]
    own = {k: ("cap-1.npy", v) for k, v in dict(steps=hand.steps, blank=hand.bare(hand.CAST), coat=hand.bare(hand.CUT), bare=hand.bare(hand.FILED), table=hand.stone).items()}
    return dict(parts=q, works=works, lights=lights, blocked=[dict(what="the maker's table", floor=0, high=1.2, poly=outline())], near=near, middle=middle, far=far,
                dense=[("hand", 200), ("leaf", 150), ("under", 40), ("feet", 80)], skip_far=(), skip_middle=(), skins=own)
