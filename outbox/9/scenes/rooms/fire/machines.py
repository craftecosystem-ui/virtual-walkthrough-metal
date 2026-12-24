"""Plain stand-ins of the eight machines, so that light and pictures can be judged. The engine puts the real scans here; no scan's true size is known, so the size follows the plan's circle."""
import math

import numpy as np

from layout import *
from shape import *
from level import mouth

W, S, G = "onlywood", "onlyiron", "onlysteel"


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


box = lambda s, x, y, z, skin="blackiron", **k: block(s, "onlywork", skin, x, y, z, k.pop("b", .015), under=True, **k)
cyl = lambda s, r, a, b, skin="blackiron", n=20: (spun(s, "onlywork", skin, [(0, 0), (r, 0), (r, math.dist(a, b)), (0, math.dist(a, b))], a, np.asarray(b, float) - np.asarray(a, float), n))


def wheel(s, c, R, axis=(1, 0, 0), rim=.07, spokes=6, skin="blackiron", wide=1.0):
    hoop(s, "onlywork", skin, c, R - rim, rim, 40, 8, axis=axis, flat=1)
    w = unit(np.asarray(axis, float))
    u = np.array([0, 1., 0])
    v = np.cross(w, u)
    for i in range(spokes):
        a = i * 2 * math.pi / spokes + .3
        d = u * math.cos(a) + v * math.sin(a)
        rod(s, "onlywork", skin, np.asarray(c) + d * R * .1, np.asarray(c) + d * (R - rim), (.045, .03), 6)
    cyl(s, R * .16, np.asarray(c) - w * .12, np.asarray(c) + w * .12, skin, 14)


def trip(s):
    for x in (-.55, .55):
        beam_(s, (x, 0, -.3), (x, 1.5, -.3), .2, .24)
    beam_(s, (-.75, 1.42, -.3), (.75, 1.42, -.3), .18, .2)
    beam_(s, (0, 1.0, -1.7), (0, 1.12, 1.35), .22, .26)
    box(s, (-.14, .14), (.72, 1.35), (1.15, 1.45), "blackiron")
    box(s, (-.24, .24), (0, .55), (1.0, 1.6), "handiron")
    wheel(s, (.0, .95, -1.75), .72, (1, 0, 0), .08, 8, "darkwood")
    beam_(s, (-1.4, .95, -1.75), (1.4, .95, -1.75), .16, .16)


def mumbling(s):
    for x in (-.5, .5):
        box(s, (x - .13, x + .13), (0, 1.7), (-.55, .15))
    cyl(s, .12, (-.7, 1.3, -.2), (.7, 1.3, -.2), "handiron")
    beam_(s, (0, 1.25, -1.3), (0, 1.15, 1.2), .26, .3)
    box(s, (-.2, .2), (.7, 1.45), (.95, 1.35), "handiron")
    box(s, (-.35, .35), (0, .6), (.75, 1.5))
    wheel(s, (0, 1.05, -1.45), 1.0, (1, 0, 0), .10, 8)


def hearth(s):
    box(s, (-1.5, 1.5), (0, 1.25), (-1.0, .9), "brick", b=.03)
    box(s, (-1.56, 1.56), (1.25, 1.36), (-1.05, .95), "blackiron")
    box(s, (-1.2, 1.2), (1.36, 2.2), (-1.0, .1), "brick", b=.03)
    box(s, (-.42, .42), (2.2, 5.4), (-1.0, -.2), "brick", b=.03)
    mouth(s, "onlywork", (-.38, .55, .925), (.76, 0, 0), (0, .5, 0))
    for x in (-1.15, -.55, .55, 1.15):
        box(s, (x - .06, x + .06), (0, 1.36), (.9, .98))


def steam(s):
    for k in (-1, 1):
        beam_(s, (k * 1.05, 0, 0), (k * .42, 2.25, 0), .34, .46, "blackiron")
    box(s, (-.62, .62), (2.2, 2.45), (-.32, .32))
    cyl(s, .30, (0, 2.45, 0), (0, 3.5, 0))
    cyl(s, .36, (0, 3.5, 0), (0, 3.6, 0), "handiron")
    cyl(s, .07, (0, 1.9, 0), (0, 2.3, 0), "handiron")
    box(s, (-.24, .24), (1.2, 1.95), (-.22, .22), "handiron")
    box(s, (-.32, .32), (0, .72), (-.32, .32), "handiron")
    rod(s, "onlywork", "handiron", (.5, 2.6, .3), (1.0, 1.2, .45), .02)


def engine(s):
    box(s, (-1.9, 1.9), (0, .4), (-.6, .6), "blackiron")
    cyl(s, .52, (-1.2, .4, 0), (-1.2, 1.9, 0))
    cyl(s, .60, (-1.2, 1.9, 0), (-1.2, 1.98, 0), "handiron")
    cyl(s, .62, (1.15, .4, 0), (1.15, 1.65, 0))
    for x in (-.18, .18):
        cyl(s, .09, (x, .4, -.35), (x, 2.9, -.35))
        cyl(s, .09, (x, .4, .35), (x, 2.9, .35))
    beam_(s, (-1.35, 3.05, 0), (1.3, 2.95, 0), .16, .42, "blackiron")
    for x, y in ((-1.2, 1.98), (1.15, 1.65)):
        cyl(s, .045, (x, y, 0), (x, 2.95, 0), "steel", 10)
    wheel(s, (.05, 1.45, -.95), 1.35, (0, 0, 1), .10, 8)


def mill(s, k=1.0):
    for x in (-.85 * k, .85 * k):
        for z in (-.38, .38):
            box(s, (x - .16, x + .16), (.2, 2.0 * k), (z - .14, z + .14))
        box(s, (x - .18, x + .18), (2.0 * k, 2.3 * k), (-.54, .54))
        box(s, (x - .24, x + .24), (0, .22), (-.75, .75))
        for z in (-.15, .15):
            cyl(s, .05, (x, 2.3 * k, z), (x, 2.75 * k, z), "handiron", 10)
        wheel(s, (x, 2.78 * k, 0), .30, (0, 1, 0), .03, 4)
    for y in (.72, 1.32):
        cyl(s, .27 * k, (-.7 * k, y * k, 0), (.7 * k, y * k, 0), "steel", 28)
        cyl(s, .13, (-1.75, y * k, 0), (-.7 * k, y * k, 0), "handiron", 14)
    box(s, (-2.0, -1.6), (.2, 1.75 * k), (-.4, .4))
    if k > 1:
        wheel(s, (1.75, 1.3, -.1), 1.1, (1, 0, 0), .1, 8)
    box(s, (-.6 * k, .6 * k), (.80, .86), (.35, 1.5), "blackiron")


def shear(s):
    box(s, (-.32, .32), (0, 1.1), (-.9, .8))
    box(s, (-.30, .30), (1.1, 2.1), (-.9, .05))
    box(s, (-.22, .22), (1.45, 2.05), (.0, .85))
    box(s, (-.05, .05), (1.25, 1.5), (.2, .8), "steel")
    box(s, (-.05, .05), (1.08, 1.16), (.2, .8), "steel")
    wheel(s, (.55, 1.6, -.45), .85, (1, 0, 0), .09, 6)
    cyl(s, .08, (-.5, 1.6, -.45), (.7, 1.6, -.45), "handiron", 12)


FORM = {"trip hammer": trip, "mumbling hammer": mumbling, "Lancashire hearth": hearth, "steam hammer": steam, "blowing engine": engine, "rolling mill": mill, "heavy rolling mill": lambda s: mill(s, 1.12), "shear": shear}


def around(q):
    """What the light meets outside our own rooms: the lining above, the gong docked over the pit's mouth with its post, the rising way behind the doors."""
    band(q, "onlyround", "brick", [(10.92, 8.24), (10.92, 14.0)], 0, 360, (0, 11), step=7.5)
    P = np.array([[polar(a, r, 14.0) for a in np.linspace(0, 360, 25)] for r in (.01, 10.95)])
    grid(q, "onlyround", "blackiron", P, np.broadcast_to([0., -1, 0], P.shape), np.stack([P[..., 0], P[..., 2]], -1))
    turned(q, "onlypost", "bronze", [(1.5, -1.0), (1.5, 14)], (0, Y0, 0), 32)
    for m in (0, 180):
        a, b = m - 7, m + 7
        band(q, "onlyway", "brick", [(26.2, 0), (26.2, 3.6)], a, b, (20, 2))
        band(q, "onlyway", "sootbrick", [(22.7, 3.6), (26.2, 3.6)], a, b, (24, 0))
        band(q, "onlyway", "plate", [(22.7, -.005), (26.2, -.005)], a, b, (24, 3))
        for e, k in ((a, 1), (b, -1)):
            P = np.array([[polar(e, 22.7, y), polar(e, 26.2, y)] for y in (0, 3.6)])
            t = np.array([math.cos(math.radians(e)), 0, math.sin(math.radians(e))]) * k
            grid(q, "onlyway", "brick", P, np.broadcast_to(t, P.shape), np.array([[(0, 0), (3.5, 0)], [(0, 3.6), (3.5, 3.6)]]))


def shaft(q):
    """The beam of cool light, from the slit down to the sand by the first hammer."""
    az = SLIT["az"]
    a = [polar(az + s * 1.45, 21.95, y) for s, y in ((-1, 4.95), (1, 4.95), (1, 7.4), (-1, 7.4))]
    b = [polar(204 + s, r, .02) for s, r in ((-3.6, 15.2), (3.6, 15.2), (3.6, 18.4), (-3.6, 18.4))]
    a, b = np.array(a), np.array(b)
    P = np.stack([np.concatenate([v, v[:1]]) for v in (a, b)])
    m = P.mean(1, keepdims=True)
    N = unit(P - m)
    grid(q, "onlybeam", "beamcool", P, N, np.stack(np.meshgrid(np.linspace(0, 1, 5), [0, 1]), -1))


def build(q):
    s0 = Parts()
    s0.only = "fine"
    for m in MACHINES:
        if m["id"] == "trip hammer":  # a true model stands there, see movers.py
            continue
        s = Parts()
        FORM[m["id"]](s)
        place(s0, s, bearing(m["x"], m["z"]), math.hypot(m["x"], m["z"]), y=.121)
    around(s0)
    shaft(s0)
    for k, v in s0.p.items():
        q.p.setdefault(k, []).extend(v)
        q.m.setdefault(k, []).extend([{**m, "only": "fine"} for m in s0.m[k]])
