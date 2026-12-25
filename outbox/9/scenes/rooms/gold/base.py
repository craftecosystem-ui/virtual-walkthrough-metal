import math

import numpy as np

from hall import Hall

N = 24
H = Hall("gold", cap=6.5, cuts=tuple(range(0, 360, 360 // N)), n=N * 6, thin=.36, bow=.20)
F, O, q, C = H.F, H.O, H.q, H.C
F.factor = lambda a: .95 + .05 * np.abs(np.sin(np.asarray(a, float) * N / 2))
_x = np.stack([F.factor(F.a_) * np.sin(F.a_), F.factor(F.a_) * np.cos(F.a_)], 1)
F.l_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(_x, axis=0), axis=1))]
F.round = float(F.l_[-1])

FRINGE, TOP, HIGH = 3.95, 15.2, 16.5
REF = F.ref
REF2 = math.sqrt(float(F.r(TOP)) * float(F.r(HIGH)))
BAY, BAY2 = F.round / N * REF, F.round / N * REF2
GROUPS = {337.5: {3: (-1.65, .60), 4: (0, -.76), 8: (1.65, .60)}, 82.5: {5: (-1.65, .60), 10: (0, -.76), 2: (1.65, .60)}, 172.5: {6: (-2.50, 1.0), 7: (-1.07, -.96), 9: (1.07, -.96), 11: (2.50, 1.0)}}
FAR = 4.90
SPOTS = {}
for _b, _g in GROUPS.items():
    _a = math.radians(_b)
    for _n, (_u, _w) in _g.items():
        SPOTS[_n] = (float(C[0] + (FAR + _w) * math.sin(_a) + _u * math.cos(_a)), float(C[2] - (FAR + _w) * math.cos(_a) + _u * math.sin(_a)))
F.stands = [{**s, **({"x": SPOTS[n][0], "z": SPOTS[n][1]} if (n := int(s["id"].split("-")[-1])) in SPOTS else {})} for s in F.stands]
V = lambda y, ref=REF: float(F.q(y)) * ref
V0, V1 = V(FRINGE), V(TOP)
HEM = V0
NIGHT = V1 - V0
DOME = V(HIGH, REF2) - V(TOP, REF2)
LOW, TIP, WIDE = .62, 5.35, .80


def drop(t, low=LOW, tip=TIP, wide=WIDE, m=1.0):
    t = np.asarray(t, float)
    x = np.sin(t) * np.sin(t / 2) ** m
    k = np.linspace(0, math.pi, 2001)
    return wide * x / (np.sin(k) * np.sin(k / 2) ** m).max(), (low + tip) / 2 + (tip - low) / 2 * np.cos(t)


def surf(a, y, lift=0.0):
    a, y, lift = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float), np.asarray(lift, float))
    p = lambda a, y: F.point(a, F.r(y), y)
    e = 2e-3
    P = p(a, y)
    n = np.cross(p(a + e, y) - p(a - e, y), p(a, np.minimum(y + e * 4, 16.99)) - p(a, y - e * 4))
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-12)
    c = np.array(C) - P
    c[..., 1] = 0
    n = n * np.where(np.sum(n * c, -1) < 0, -1.0, 1.0)[..., None]
    return P + n * lift[..., None], n


def place(k, u, v, lift=0.0, ref=REF, v0=0.0):
    a = F.angle(((k + .5) * F.round / N) + np.asarray(u, float) / ref)
    return surf(a, F.y_of_q((np.asarray(v, float) + v0) / ref), lift)


def length(i):
    return .52 + .66 * math.sin(math.pi * (i % 8 + .5) / 8) ** .8


if __name__ == "__main__":
    print("one petal", round(BAY, 3), "m at", round(REF, 2), "; hem", round(HEM, 3), "night", round(NIGHT, 3), "dome", round(BAY2, 3), round(DOME, 3), "at", round(REF2, 2))
    for y in (2.2, FRINGE, 5, 7, 9, 11, TOP, 16, HIGH):
        print(y, "radius", round(float(F.r(y)), 2), "v", round(V(y) - V0, 2))
    print("niche from", [round(float(F.y_of_q((v + V0) / REF)), 2) for v in (LOW, TIP)], "headroom under the lip", round(F.lip - .055, 3), "lip", round(float(F.r(2.2)) * .95, 2), "to", round(F.R, 2), "rail at", round((F.floor_r - .2) * .95, 2))
