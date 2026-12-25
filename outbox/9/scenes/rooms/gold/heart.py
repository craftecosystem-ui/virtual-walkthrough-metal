import math

import numpy as np

from base import C, H, q
from parts import TAU, curve, faces, loft, normals, scallop, top, torus, tube, turned

PI = math.pi
DAIS = 1.95
UP = .36


def petals(r0, y0, r1, y1, n, wide, turn, name="calyx", skin="gold"):
    v, u = np.linspace(0, 1, 7), np.linspace(-1, 1, 7)
    for i in range(n):
        a = TAU * i / n + turn
        r = r0 + (r1 - r0) * v ** 1.7
        y = y0 + (y1 - y0) * np.sin(v * PI / 2) ** .9
        w = wide * np.sin(np.clip(v * .86 + .14, 0, 1) * PI) ** .75
        w[-1] = 0
        d, s = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
        for e in (0, 1):
            P = np.array(C)[None, None] + (r[:, None] - .16 * wide * u[None] ** 2 + e * .008)[..., None] * d + (w[:, None] * u[None])[..., None] * s
            P[..., 1] = y[:, None] + .02 * (1 - u[None] ** 2)
            M = normals(P)
            to = d * (1 if e else -1)
            M = M * np.where(np.einsum("ijk,k->ij", M, to + [0, -.4 if e else .4, 0]) < 0, -1.0, 1.0)[..., None]
            q.add(name, skin, P, M, np.stack([w[:, None] * u[None], np.repeat((v * 1.0)[:, None], 7, 1)], -1), faces(7, 7))


def dais():
    s = scallop(24, .030)
    for r, y0, y1 in ((DAIS, 0, .12), (DAIS - .36, .12, .24), (DAIS - .72, .24, UP)):
        loft(q, "dais", "dark", [(r - .02, y0), (r - .02, y1 - .03), (r, y1 - .022)], (C[0], 0, C[2]), s, H.az, 72)
        loft(q, "dais", "gold", [(r, y1 - .023), (r + .009, y1 - .016), (r + .009, y1 - .006), (r, y1), (r - .035, y1)], (C[0], 0, C[2]), s, H.az, 72)
        top(q, "dais", "sheet", r - .034, y1 - .001, (C[0], 0, C[2]), s, H.az, 72)


def pavilion(hanging, rope):
    base, ring = 1.05, 3.42
    y = np.array([UP, UP + .5, 1.6, 2.4, 3.0, ring])
    r = np.array([base, base + .13, base + .20, base + .12, base - .06, base - .22])
    for i in range(8):
        a = TAU * (i + .5) / 8 + H.az
        P = curve(np.stack([r, y], 1), 3)
        L = np.array([[C[0] + p * math.sin(a), h, C[2] - p * math.cos(a)] for p, h in P])
        tube(q, "stems", "rope", L, .026, 6, up=(math.cos(a), 0, math.sin(a)))
        turned(q, "stems", "gold", curve([(.075, 0), (.070, .02), (.034, .05), (.050, .085), (.028, .12)], 2), L[0], 12)
        for e in (-1, 1):
            k = np.linspace(0, 1, 9)
            b = a + e * k * TAU / 16
            h = 2.30 + (ring - 2.34) * np.sin(k * PI / 2) ** 1.25
            g = np.interp(h, y, r)
            tube(q, "stems", "gold", np.stack([C[0] + g * np.sin(b), h, C[2] - g * np.cos(b)], 1), .012, 5, up=(math.sin(a), 0, -math.cos(a)))
    R = base - .22
    at = (C[0], 0, C[2])
    torus(q, "stems", "rope", (C[0], ring, C[2]), R, .040, 0, 48, 6)
    torus(q, "stems", "gold", (C[0], ring + .19, C[2]), R + .01, .016, 0, 56, 5)
    loft(q, "stems", "grains", [(R, ring + .03), (R + .035, ring + .10), (R + .01, ring + .18)], at, None, 0, 56)
    loft(q, "stems", "liner", [(R - .012, ring + .03), (R - .006, ring + .18)], at, None, 0, 40, inside=True)
    for i in range(24):
        a = TAU * i / 24 + H.az
        hanging((C[0] + R * math.sin(a), ring - .03, C[2] - R * math.cos(a)), .27 if i % 3 else .40, .030, "stems", "gold", 5, False)
        if i % 3 == 0:
            turned(q, "stems", "gold", curve([(0, .20), (.012, .16), (.034, .09), (.040, .06), (.018, .02), (.024, 0)], 2)[::-1], (C[0] + R * math.sin(a), ring + .20, C[2] - R * math.cos(a)), 8)


def heart(hanging, rope):
    dais()
    petals(.42, UP + .02, .98, .98, 12, .20, H.az)
    petals(.40, UP + .02, .74, 1.16, 12, .155, H.az + TAU / 24)
    pavilion(hanging, rope)
