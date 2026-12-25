import math

import numpy as np

from base import C, H, q
from parts import TAU, curve, faces, loft, normals, scallop, top, torus, tube, turned

PI = math.pi
DAIS = 1.78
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
    for r, y0, y1 in ((DAIS, 0, .12), (DAIS - .33, .12, .24), (DAIS - .66, .24, UP)):
        loft(q, "dais", "dark", [(r - .02, y0), (r - .02, y1 - .03), (r, y1 - .022)], (C[0], 0, C[2]), s, H.az, 72)
        loft(q, "dais", "gold", [(r, y1 - .023), (r + .009, y1 - .016), (r + .009, y1 - .006), (r, y1), (r - .035, y1)], (C[0], 0, C[2]), s, H.az, 72)
        top(q, "dais", "sheet", r - .034, y1 - .001, (C[0], 0, C[2]), s, H.az, 72)


def pavilion(hanging, rope):
    base, ring, R = .90, 2.95, .84
    y = np.array([UP, UP + .5, 1.6, 2.4, ring])
    r = np.array([base, base + .15, base + .23, base + .12, R])
    P = curve(np.stack([r, y], 1), 8)
    long = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    s = np.linspace(0, 1, 27)
    P = np.stack([np.interp(s * long[-1], long, P[:, c]) for c in (0, 1)], 1)
    k = np.clip((s - .74) / .26, 0, 1)
    wide = .034 * np.clip(s / .05, .35, 1) + .20 * k * k * (3 - 2 * k)
    for i in range(8):
        a = TAU * (i + .5) / 8 + H.az
        d, t = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
        M = np.array([C[0], 0, C[2]]) + P[:, :1] * d + P[:, 1:] * np.array([0, 1.0, 0])
        turn = 6 * PI * s
        for e in (-1, 1):
            L = M + e * ((wide * np.cos(turn))[:, None] * t + (.034 * np.sin(turn))[:, None] * d)
            tube(q, "stems", "rope", L, .026, 4, up=d)
        turned(q, "stems", "gold", curve([(.095, 0), (.088, .02), (.046, .05), (.062, .085), (.040, .12)], 2), M[0], 12)
        turned(q, "stems", "gold", [(.040, -.05), (.066, 0), (.040, .05)], M[int(.74 * 26)], 10)
    turn = TAU / 16 + H.az
    petals(R, ring - .04, R + .46, ring + .60, 8, .165, turn, "leaves", "sheet")
    for e in (-1, 1):
        petals(R, ring - .04, R + .27, ring + .36, 8, .095, turn + e * .262, "leaves", "sheet")
    torus(q, "stems", "rope", (C[0], ring, C[2]), R, .032, 0, 40, 5)
    torus(q, "stems", "grains", (C[0], ring + .045, C[2]), R, .016, 0, 40, 4)
    for i in range(8):
        a = TAU * i / 8 + H.az
        hanging((C[0] + R * math.sin(a), ring - .03, C[2] - R * math.cos(a)), .40, .034, "stems", "gold", 6, False)


def heart(hanging, rope):
    dais()
    petals(.42, UP + .02, .98, .98, 12, .20, H.az)
    petals(.40, UP + .02, .74, 1.16, 12, .155, H.az + TAU / 24)
    pavilion(hanging, rope)
