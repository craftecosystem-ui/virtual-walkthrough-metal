"""Sets the seven machines of cast.py on their beds, and stands in for what the light meets outside our rooms."""
import math

import numpy as np

from layout import *
from shape import *

def beam_(s, a, b, w, h, skin="darkwood"):
    """A squared timber or bar from a to b."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = unit(b - a)
    x = unit(np.cross([0, 1, 0], d)) if abs(d[1]) < .95 else np.array([1., 0, 0])
    y = np.cross(d, x)
    c = np.array([(-w, -h), (w, -h), (w, h), (-w, h)]) / 2
    l = np.linalg.norm(b - a)
    for i in range(4):
        p, q = c[i], c[(i + 1) % 4]
        P = np.array([[a + x * p[0] + y * p[1], a + x * q[0] + y * q[1]], [b + x * p[0] + y * p[1], b + x * q[0] + y * q[1]]])
        n = unit(x * (p + q)[0] + y * (p + q)[1])
        grid(s, "onlywork", skin, P, np.broadcast_to(n, P.shape), np.array([[(0, 0), (0, np.linalg.norm(q - p))], [(l, 0), (l, np.linalg.norm(q - p))]]))
    for e, n in ((a, -d), (b, d)):
        P = np.array([[e + x * c[0][0] + y * c[0][1], e + x * c[1][0] + y * c[1][1]], [e + x * c[3][0] + y * c[3][1], e + x * c[2][0] + y * c[2][1]]])
        grid(s, "onlywork", skin, P, np.broadcast_to(n, P.shape), np.array([[(0, 0), (w, 0)], [(0, h), (w, h)]]))


def around(q):
    """What the light meets outside our own rooms: the lining above, the gong docked over the pit's mouth with its post, the rising way behind the doors."""
    band(q, "onlyround", "lining", [(10.92, 8.24), (10.92, 14.0)], 0, 360, (0, 11), step=7.5)
    P = np.array([[polar(a, r, 14.0) for a in np.linspace(0, 360, 25)] for r in (.01, 10.95)])
    grid(q, "onlyround", "blackiron", P, np.broadcast_to([0., -1, 0], P.shape), np.stack([P[..., 0], P[..., 2]], -1))
    turned(q, "onlypost", "postbronze", [(1.5, -1.0), (1.5, 14)], (0, Y0, 0), 64)
    H = Heap(5)
    for y in np.arange(.5, 13.6, 1.6):  # riveted hoops, so that one can judge whether its foot can be read
        turned(q, "onlypost", "postbronze", [(1.49, y), (1.525, y + .01), (1.525, y + .15), (1.49, y + .16)], (0, Y0, 0), 64)
        for g in np.arange(0, 360, 10):
            H.lump(polar(g, 1.525, y + .08), (.028, .028, .028), 0, True, False, 0)
    H.give(q, "onlypost", "postbronze")
    for m in (0, 180):  # the passage of the stairs as its maker gives it: 3.00 x 2.42 m from our wall, then the landing
        a, b = m - 5.4, m + 5.4
        for h0, h1, r0, r1 in ((0, 2.42, OUTER, 22.5), (0, 3.2, 22.5, 25.3)):
            w = 1.5 if r0 == OUTER else 2.1
            e = math.degrees(w / 22.2)
            band(q, "onlyway", "brick", [(r0, h1), (r1, h1)], m - e, m + e, (24, 0))
            band(q, "onlyway", "plate", [(r0, 0), (r1, 0)], m - e, m + e, (24, 3))
            for z, k in ((m - e, 1), (m + e, -1)):
                P = np.array([[polar(z, r0, y), polar(z, r1, y)] for y in (h0, h1)])
                t = np.array([math.cos(math.radians(z)), 0, math.sin(math.radians(z))]) * k
                grid(q, "onlyway", "brick", P, np.broadcast_to(t, P.shape), np.array([[(0, 0), (r1 - r0, 0)], [(0, h1), (r1 - r0, h1)]]))
        e = math.degrees(2.1 / 22.2)
        band(q, "onlyway", "brick", [(25.3, 0), (25.3, 3.2)], m - e, m + e, (20, 2))
        band(q, "onlyway", "brick", [(22.5, 2.42), (22.5, 3.2)], m - e, m + e, (24, 3))
        i = math.degrees(1.5 / 22.2)
        for u, v in ((m - e, m - i), (m + i, m + e)):  # beside the opening
            band(q, "onlyway", "brick", [(22.5, 0), (22.5, 2.42)], u, v, (24, 0))
        # a hooded lamp over the opening, like those at the doors of the core
        c, d = polar(m, 22.76, 0), polar(m, 1.0, 0) - polar(m, 0.0, 0)
        beam_(q, polar(m, 22.5, 2.80), polar(m, 22.76, 2.80), .022, .022, "blackiron")
        turned(q, "onlyway", "blackiron", [(.125, 2.60), (.118, 2.635), (.075, 2.685), (.030, 2.71), (0, 2.80)], (c[0], Y0, c[2]), 20)
        turned(q, "onlyway", "lampglass", [(0, 2.57), (.030, 2.582), (.040, 2.612), (.030, 2.645), (0, 2.66)], (c[0], Y0, c[2]), 12)


def shaft(q):
    """The beam of cool light, from the slit down to the sand by the first hammer."""
    az = SLIT["az"]
    g = np.linspace(0, 2 * np.pi, 33)
    a = np.stack([polar(az + 1.5 * np.cos(v), 21.95, 6.17 + 1.28 * np.sin(v)) for v in g])
    b = np.stack([polar(204 + 4.6 * np.cos(v), 16.9 - 2.0 * np.sin(v), .02) for v in g])
    P = np.stack([a, b])
    N = unit(P - P[:, :-1].mean(1, keepdims=True))
    grid(q, "onlybeam", "beamcool", P, N, np.stack(np.meshgrid(np.linspace(0, 1, 33), [0, 1]), -1))


def build(q, lights):
    from cast import FORM
    for m in MACHINES:
        if m["id"] != "trip hammer":  # that one moves, see movers.py
            to = place(q, FORM[m["id"]](), bearing(m["x"], m["z"]), math.hypot(m["x"], m["z"]), y=.121)
            if m["id"] == "Lancashire hearth":  # its fire lights the mouth and the floor before it
                lights.append(dict(name="inner", kind="POINT", at=to((0, .86, .72)), power=4, colour=(1, .50, .17), size=.05))
                lights.append(dict(name="hearthfire", kind="POINT", at=to((0, .92, 1.02)), power=40, colour=(1, .46, .15), size=.12))
    s = Parts()
    s.only = "fine"
    around(s)
    shaft(s)
    for k, v in s.p.items():
        q.p.setdefault(k, []).extend(v)
        q.m.setdefault(k, []).extend([{**m, "only": "fine"} for m in s.m[k]])
