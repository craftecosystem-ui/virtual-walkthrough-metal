"""Voice: a sheet of bell metal, struck once and stopped in the middle of its wave."""
import json
import math
from pathlib import Path
import sys

import numpy as np
from scipy.spatial import ConvexHull

import horns as H
from measure import settle
import leaves
import groups
import skins
from parts import *
from ring import A0, A1, Room, plan, pt, r3, smooth, soften, unit

P_ = plan()
Y = P_["floors"]["voice"]
EDGE = P_["lay"]["voice"]["edge"]
w_ = lambda a: np.radians((np.asarray(a, float) - 13.4) * (900 / 153.2))
inner = lambda a: 14.3 - 2.3 * np.sin(w_(a))
outer = lambda a: 23.2 - 2.3 * np.sin(w_(a))
vault = lambda r: Y + 3.4 + 6.2 * (np.maximum(np.asarray(r, float) - 11.3, 0) / 14.6) ** 2.1
SWELL = (59.36, 120.64)
FINE = np.linspace(A0 - 1, A1 + 1, 3000)
ALONG = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pt(outer(FINE), FINE, 0), axis=0), axis=1))]
s_of, a_of = lambda a: np.interp(a, FINE, ALONG), lambda s: np.interp(s, ALONG, FINE)
GONG_Y, GONG_R = 3.24, 2.40
DOOR = dict(w=1.5, spring=2.35, rise=.95)
DADO, CORNICE = .66, .42


def into(a, r=outer, sign=-1):
    return line(r, float(a), float(a) + 1e-3, 1, 0, 0, sign)[1][0]


def dirs(r, sign):
    S = line(r, A0 - .6, A1 + .6, 1200, 0, 0, sign)[1]
    g = np.linspace(A0 - .6, A1 + .6, 1201)
    return lambda a: np.stack([np.interp(a, g, S[:, i]) for i in range(3)], -1)


OUT_N, IN_N = dirs(outer, -1), dirs(inner, 1)


def ripple(a, y):
    """Rings run out from each gong and pass through one another."""
    d = 0
    for c in SWELL:
        q = np.hypot(s_of(a) - s_of(c), y - Y - GONG_Y)
        d = d + 0 * np.exp(-np.maximum(q - 2.8, 0) / 6.5) * np.cos(TAU * (q - 2.7) / 1.18) * smooth(2.0, 3.1, q)
    return d * smooth(DADO, DADO + .7, y - Y) * smooth(0, 1.1, vault(outer(a)) - CORNICE - y) * smooth(A0, A0 + 2.5, a) * smooth(A1, A1 - 2.5, a)


def sheet_east(R):
    f = lambda u, v: (lambda y: pt(outer(u), u, y) + OUT_N(u) * ripple(u, y)[..., None])(Y + .5 + (vault(outer(u)) + .30 - Y - .5) * v)
    n = 96
    cut = a_of(np.linspace(s_of(A0 - .3), s_of(A1 + .3), n + 1))
    for i in range(4):
        k = slice(i * n // 4, (i + 1) * n // 4 + 1)
        R.surface("v-wall", f, cut[k], np.linspace(0, 1, 5), lambda P: -P * [1, 0, 1], shift=(s_of(cut[k][0]), 0))


def moulding(R, r, sign, y, prof, skin, n, tile=None, a0=A0 - .1, a1=A1 + .1, dens=.9):
    C, S = line(r, a0, a1, n, y, 0, sign)
    R.swept(skin, C, S, prof, dens=dens, tile=tile)


def skirting(R, r, sign, n=64):
    """Foot of the wall: a roll, a band of petals, a roll, and behind its lip the trough of light."""
    moulding(R, r, sign, Y, [(.17, -.02), (.17, .08), (.152, .112), (.105, .13)], "v-bronze", n)
    moulding(R, r, sign, Y, [(.105, .125), (.080, .525)], "v-petals", n, tile=1.6)
    moulding(R, r, sign, Y, [(.080, .52), (.130, .54), (.150, .59), (.140, .635), (.116, .650), (.105, .600)], "v-brass", n)
    moulding(R, r, sign, Y, [(.107, .602), (-.02, .602)], "v-trough", n)


def cornice(R, r, sign, n=60):
    C, S = line(r, A0 - .1, A1 + .1, n, 0, 0, sign)
    C[:, 1] = vault(r(np.linspace(A0 - .1, A1 + .1, n + 1)))
    R.swept("v-bronze", C, S, [(-.02, -CORNICE), (.055, -CORNICE + .015), (.075, -.36), (.055, -.32), (.060, -.30)], dens=.8)
    R.swept("v-petals", C, S, [(.060, -.30), (.200, .02)], dens=.8, tile=1.6)
    R.swept("v-brass", C, S, [(.195, -.02), (.250, -.005), (.268, .045), (.24, .11), (.10, .30)], dens=.6)


def inside_wall(R):
    """The wall towards the shaft carries the shaft's own waves, gold on a dark ground, in panels between ribs."""
    k = 13
    a = np.linspace(A0 - .3, A1 + .3, k * 8 + 1)
    f = lambda u, v: pt(inner(u), u, Y + .5 + (vault(inner(u)) + .30 - Y - .5) * v)
    for i in range(k):
        R.surface("v-wave", f, a[i * 8:i * 8 + 9], np.linspace(0, 1, 6), lambda P: P * [1, 0, 1], shift=(.9 * i, 0))
    for i in range(1, k):
        c = a[i * 8]
        t = unit(np.cross([0, 1, 0], IN_N(c)))
        p, top = pt(inner(c), c, 0), float(vault(inner(c)))
        path = np.stack([p + [0, y, 0] for y in np.linspace(Y + .62, top - .30, 4)])
        R.swept("v-bronze", path, np.repeat(t[None], 4, 0), soften([(-.11, -.02), (-.11, .045, .012), (-.055, .055, .01), (-.045, .10, .02), (0, .125, .03), (.045, .10, .02), (.055, .055, .01), (.11, .045, .012), (.11, -.02)], .02)[::-1], up=IN_N(c), dens=.7)


def beaten(R, p, n, k, face):
    """The face of the gong. Its boss is plain and polished; round it the picture of the blows runs in circles, a whole number of times."""
    q = np.asarray(face, float)
    seam = skins.GONG["r0"] + .005  # under a polished ring
    z = lambda r: np.interp(r, q[::-1, 0], q[::-1, 1])
    r = np.r_[k * .965, np.linspace(k * .94, seam, 9)]
    s = np.gradient(z(r), r)
    u = np.array([0, 1, 0]) - n * n[1]
    b = np.cross(u, n)
    g = np.linspace(0, TAU, 81)[:, None]
    e = np.sin(g)[..., None] * b + np.cos(g)[..., None] * u
    P = p + r[None, :, None] * e + z(r)[None, :, None] * n
    R.add("v-disc", P, n - s[None, :, None] * e, np.stack(np.broadcast_arrays(g * skins.GONG["mid"], r - skins.GONG["r0"]), -1), look=n, dens=1.6)
    R.turned("v-boss", np.r_[[[seam, float(z(seam))]], q[q[:, 0] < seam - .01]], p, 56, axis=n, dens=1.2)


def gong(R, c):
    n = OUT_N(c)
    p = pt(outer(c), c, Y + GONG_Y) + n * .82
    k = GONG_R
    face = [(k * .965, .030), (k * .90, .012), (k * .66, .052), (k * .60, .030), (k * .36, .075), (k * .30, .060), (k * .245, .100), (k * .19, .205), (k * .10, .262), (.004, .275)]
    beaten(R, p, n, k, soften(face, .04, 2))
    R.turned("v-gong", soften([(k - .02, -.28), (k + .02, -.08, .04), (k, .0, .03), (k * .965, .030)], .02, 2), p, 64, axis=n, dens=1.2)
    for v, w, z in ((.945, .050, .024), (.63, .042, .041), (.33, .036, .067)):  # rings beaten up from behind and polished
        R.turned("v-horn", [(k * v + w * math.cos(g), z - .010 + w * .8 * math.sin(g)) for g in np.linspace(0, np.pi, 4)], p, 56, axis=n, dens=.6)
    R.turned("v-bronze", soften([(k - .03, -.28), (k * .5, -.22), (1e-9, -.14)], .02, 3), p, 28, axis=n, dens=.3, inside=True)
    t = unit(np.cross([0, 1, 0], n))
    for s in (-1, 1):
        a = p + t * s * k * .40 + np.array([0, k * .945, 0]) - n * .09
        b = np.array([a[0], Y + GONG_Y + k + .95, a[2]])  # straight above: the chains hang plumb
        R.turned("v-brass", half(.055, .016, 5, -90, 270), a - [0, .035, 0], 12, axis=t, dens=.4)  # the eye on the rim that takes the chain
        m = 9
        for j in range(m):
            e = a + (b - a) * (j + .5) / m
            g = np.linspace(0, TAU, 7)
            v = t if j % 2 else n
            R.tube("v-brass", e + np.sin(g)[:, None] * v * .026 + np.cos(g)[:, None] * np.array([0, 1, 0]) * (np.linalg.norm(b - a) / m * .74), .015, 3, dens=.3)
        R.turned("v-brass", soften([(1e-9, .0), (.06, .02), (.075, .06), (.05, .10), (.05, 1.05)], .02), b + n * .10, 12, axis=-n, dens=.4)
    beam(R, p + n * 1.5 + [0, 3.5, 0], p + n * .1 - [0, .3, 0], 78, (1, .87, .68), (2.6, .22), 80, t)  # along the face from above: it finds every dent, and its mirror image falls to the floor


def great(R, c, sign):
    """The Blown: one horn as long as the wall. Its mouthpiece waits beside the door at the height of a mouth, the tube runs along the wall with the leaves,
    winds twice and opens in a mouth as wide as a man is tall and more. sign: which way along the wall the breath goes."""
    G = H.Wall(R, c, Y, outer, s_of, a_of, OUT_N, sign, "v-pale")
    g = [float(s_of(v)) for v in SWELL]
    far = abs(float(s_of(c)) - float(s_of(A0 if sign > 0 else A1))) - .75
    high = lambda u: float(leaves.rail(3, s_of(c) + sign * u, g)) + .16
    y, k = 3.30, 2.42
    way = [(-far, 1.42, .52), (-far + .16, 1.42, .40), (-far + .42, 1.60, .30), (-far + .66, 2.4, .27), (-far + 1.0, 3.6, .27), (-far + 1.7, high(-far + 1.7) - .05, .30)]
    way += [(u, high(u), .34) for u in np.arange(-far + 2.9, -4.4, 1.2)]
    way += [(-3.3, 5.35, .32)]
    for a in np.linspace(100, -500, 26):  # wound over the top and round, and nearer to the visitor with every turn
        v = (100 - a) / 600
        r = k - .50 * v
        way.append((r * math.cos(math.radians(a)), y + r * math.sin(math.radians(a)), .26 + .30 * v))
    way += [(-.75, y + .55, .40), (-.16, y + .08, .34), (0, y, .52), (0, y, .72)]
    h = H.horn(G, way, 1.86, 1.05, r0=.026, r1=.20, dark=.98, joints=np.linspace(.04, .93, 12), shape=.80, garland=.155, bend=.26, sides=10, round_=64, wire=.042, rows=8)
    m = G.at(np.array(way[:1]))[0]
    d = unit(G.at(np.array(way[:1]))[0] - G.at(np.array(way[1:2]))[0])
    R.turned(G.bright, soften([(.022, -.02), (.026, .02, .006), (.024, .05, .01), (.040, .10, .012), (.047, .112, .004), (.040, .118, .004), (.020, .085, .01), (1e-9, .075)], .006, 3), m, 18, axis=d, dens=.8)  # the mouthpiece
    for u in np.arange(-far + 2.3, -3.4, 2.4):  # the wall carries the tube on small brackets
        p, q = G.at(np.array([(u, high(u), .0), (u, high(u), .34)]))
        R.tube(G.bright, np.stack([p, q]), .014, 5, dens=.2)
    beam(R, m + d * 1.1 + [0, 1.5, 0], m + [0, .1, 0], 34, (1, .88, .70), (.05, .05), 44)  # the mouthpiece is found at once
    n = OUT_N(c)
    o = pt(outer(c), c, Y + y)
    t = unit(np.cross([0, 1, 0], n))
    beam(R, o + n * 2.9 + [0, 3.0, 0], o + n * 1.4 - [0, .4, 0], 72, (1, .88, .70), (2.2, .25), 80, t)
    return h


def floor(R):
    a = np.linspace(A0 - .28, A1 + .28, 97)
    flat = lambda P: np.stack([P[..., 0], -P[..., 2]], -1)
    for i in range(8):
        b = a[i * 12:i * 12 + 13]
        P = np.stack([pt(inner(b) - .06 + (outer(b) - inner(b) + .12) * v, b, Y) for v in np.linspace(0, 1, 5)])
        R.add("v-floor", P, np.broadcast_to([0, 1, 0], P.shape), flat(P), look=(0, 1, 0))


def inlay(R, C, S, w=.022, h=.005):
    R.swept("v-line", C, S, [(-w - .006, 0), (-w, h), (w, h), (w + .006, 0)][::-1], dens=.4)


def lines(R, west):
    """Brass in the floor. Along the hall the wave of the wall; round each gong the rings that answer a step."""
    for k, v in enumerate((.17, .5, .83)):
        r = lambda a, v=v: inner(a) + (outer(a) - inner(a)) * v
        C, S = line(r, A0 + .1, A1 - .1, 60, Y)
        inlay(R, C, S, .024 if k == 1 else .012)
    for c in SWELL:
        o = pt(outer(c), c, Y)
        for q in (3.3, 3.8, 4.5, 5.4, 6.6):
            g = np.linspace(0, TAU, 161)
            C = o + q * np.stack([np.sin(g), 0 * g, -np.cos(g)], 1)
            r, a = np.hypot(C[:, 0], C[:, 2]), np.degrees(np.arctan2(C[:, 0], -C[:, 2])) % 360
            ok = (r < outer(a) - .19) & (r > inner(a) + .19) & (a > A0 + .4) & (a < A1 - .4)
            runs = np.split(np.arange(161), np.flatnonzero(np.diff(ok.astype(int))) + 1)
            for m in runs:
                if ok[m[0]] and len(m) > 4:
                    m = m[::2] if len(m) % 2 else np.r_[m[::2], m[-1]]
                    inlay(R, C[m] + [0, .0012, 0], unit(C[m] - o), .036 - .0038 * q)


def ends(R):
    for a, s in ((A0, 1), (A1, -1)):
        f = lambda r, y, a=a: pt(r, a, y + Y)
        n = unit(pt(1, a + 90 * s, 0))
        x0, x1 = float(inner(a)) - .1, float(outer(a)) + .1
        pierced(R, "v-bossed", f, x0, x1, 18.7, DOOR["w"], DOOR["spring"], DOOR["rise"], lambda x: vault(x) - Y + .30, n)
        frame(R, "v-brass", f, n, 18.7, DOOR["w"], DOOR["spring"], DOOR["rise"])
        for r, d in ((float(outer(a)) - .05, -1), (float(inner(a)) + .05, 1)):  # a round bead in each corner, so that no wall ends in a bare edge
            p = pt(r, a, Y) + n * .05
            top = float(vault(r)) - Y + .05
            R.turned("v-brass", [(.085, .60), (.085, top)], p, 10, dens=.5)


def hanging(R):
    """The leaves that carry the wave, and the rails they hang from."""
    here = list(leaves.places(s_of, a_of, SWELL))
    k, w = leaves.LONG, leaves.WIDE / 2
    rng = np.random.default_rng(4)
    for s, y, a in here:
        lean, twist = rng.normal(0, .045), rng.normal(0, .11)  # no two hang quite alike, so each mirrors another part of the room
        n, p = OUT_N(a), pt(outer(a), a, Y + y) + OUT_N(a) * leaves.OFF
        t = unit(np.cross([0, 1, 0], n))
        n, t = n * math.cos(twist) + t * math.sin(twist), t * math.cos(twist) - n * math.sin(twist)
        n = unit(n + np.array([0, lean, 0]))
        size, curl = rng.uniform(.90, 1.08), rng.uniform(.02, .07)  # each is cut by hand and a little bent, its tip most
        q = np.array([(m * x, v) for m in (1, -1) for x, v in leaves.HALF]) * [w * size, k * size]
        out = .035 * (1 - np.abs(q[:, 0]) / w) + curl * (q[:, 1] / k) ** 2 - q[:, 1] * lean  # folded along its rib
        P = p + q[:, :1] * t - (q[:, 1:] + .015) * np.array([0, 1, 0]) + out[:, None] * n
        side = np.sign(q[:, :1]) * np.minimum(1, np.abs(q[:, :1]) / w * 1.6)
        N = n + side * t * .34 + (2 * curl * q[:, 1:] / k ** 2) * np.array([0, 1, 0])
        R.hinges.append(p)
        R.add("v-leaf", P, N, q / size, np.array([(m, m + j, m + j + 1) for m in (0, len(leaves.HALF)) for j in range(1, len(leaves.HALF) - 1)]), look=n, dens=1.3)
    g = [float(s_of(c)) for c in SWELL]
    for k in range(len(leaves.RAILS)):
        for lo, hi in ((A0 + .5, SWELL[0] - 6.6), (SWELL[0] + 6.6, SWELL[1] - 6.6), (SWELL[1] + 6.6, A1 - .5)):
            m = max(6, int((hi - lo) / 1.5))
            C, _ = line(outer, lo, hi, m, 0, leaves.OFF, -1)
            C[:, 1] = Y + leaves.rail(k, s_of(np.linspace(lo, hi, m + 1)), g)
            R.tube("v-bronze", C, .011, 3, dens=.2)


LONG = dict(k=.50, long=.78, shape=1.15, r1=.070)  # the straight trumpet
FLAT = dict(k=.40, long=.24, shape=.70, r1=.052, joints=(.30, .55, .80))  # the crooked horn with its flat bell
RAM = dict(k=.36, long=.46, shape=1.0, r1=.098, r0=.026, dark=.23, joints=(.16, .60), bend=.25, sides=11)  # wound and thick
HIGH = dict(k=.25, long=.50, r1=.046, shape=.95, garland=.055, sing=True)
BEAR = dict(sides=7, bend=.42, k=.24, long=.42, r1=.066, shape=.95, garland=.05, sing=True)
# The works: number of the stand: name, width, height and depth in metres, how many times the larger one behind is enlarged.
WORKS = {
    "east": {1: ("84c1d028", .056, .055, .056, 5), 3: ("21a87af8", .142, .115, .142, 1), 7: ("1c03f9b5", .187, .294, .158, 1), 12: ("88d8a0c1", .394, .771, .226, 1)},
    "west": {9: ("3c0f4b92", .067, .018, .018, 4), 17: ("9adc7405", .058, .044, .011, 4.5), 19: ("7c66f838", .0295, .0155, .0155, 8), 21: ("8c621ade", .181, .215, .189, 1)},
    "herald": {"north": ("5d1a9309", .092, .052, .028, 3)},
}
# Chosen, their files not there yet: the holders are drawn from the size measured or estimated so far.
HOPED = {
    "east": {2: ("00263509", .28, .49, .16, 1), 4: ("zen18946620", .13, .20, .11, 1), 5: ("zen18949370", .08, .12, .07, 1), 6: ("e2668556", .49, .50, .49, 1), 8: ("b44d77d2", .223, .381, .212, 1), 9: ("29e48564", .154, .186, .072, 1), 10: ("b2b009d7", .133, .150, .101, 1),
             11: ("db1b5faa", .234, .235, .234, 1), 13: ("34d0cda5", .08, .15, .05, 3), 14: ("zen18949350", .132, .172, .132, 1), 15: ("e264b354", .06, .10, .05, 1), 16: ("f76efbfc", .55, .55, .55, 1), 17: ("213dd8e3", .32, .32, .32, 1),
             18: ("a27a3c53", .017, .020, .017, 8), 19: ("454ea8be", .027, .050, .018, 4), 20: ("9dc61bc9", .104, .146, .095, 3), 21: ("c86d4e78", .27, .43, .28, 1), 22: ("254a664e", .092, .051, .030, 5)},
    "west": {1: ("48ced6a3", .25, .25, .25, 1), 2: ("a29553ec", .36, .20, .15, 1), 6: ("04de2722", .285, .350, .151, 1), 7: ("a5b108e3", .171, .078, .052, 1), 10: ("7e2a3e1e", .202, .300, .269, 1), 13: ("e4f8a843", .080, .025, .025, 3), 14: ("zen18949582", .10, .13, .08, 1), 18: ("e5017ef3", .32, .32, .32, 1)},
}
HOPED["west"] |= {3: ("ec83c593", .350, .940, .348, 1), 5: ("7d05cf76", .123, .853, .123, 1), 11: ("fb4a138f", .224, .315, .158, 1), 22: ("d0948991", .216, .527, .216, 1)}
HOPED["west"] |= {15: ("a4d46e57", .142, .300, .142, 1), 20: ("ad399a15", .202, .219, .202, 1)}
for _side, _q in HOPED.items():
    WORKS[_side] |= _q
_LIST = json.loads((Path(__file__).resolve().parents[2] / "design" / "works.json").read_text(encoding="utf-8"))["works"]
TRUE = {q["spot"]: q for q in _LIST if q["room"] == "voice"}  # what the prepared files measure goes before every estimate
for _side, _q in WORKS.items():
    for _no, _w in _q.items():
        if (_t := TRUE.get(f"{_side}-{_no}")) and _t["id"] == _w[0]:
            _q[_no] = (_w[0], _t["width"], _t["height"], _t["depth"], _w[4])
WORKS = {s: {no: w for no, w in q.items() if w[0] in {t["id"] for t in _LIST}} if s != "herald" else q for s, q in WORKS.items()}  # no file, no work: its mouth stays empty
if "90e60b55" in {t["id"] for t in _LIST}:
    WORKS["herald"]["south"] = ("90e60b55", .875, .771, .875, 1)
WORKS["west"][2] = ("a29553ec", .1774, .1172, .3600, 1)  # the post horn lies, its mouth towards the visitor
# Works that cannot stand by themselves: pins from the foot, each (x, z, height, radius) in metres of the true piece. They end inside or behind it.
PINS = {
    ("west", 13): [(-.020, 0, .0062, .0014), (.020, 0, .0072, .0014)],
    ("west", 9): [(-.020, 0, .008, .0016), (.012, 0, .008, .0016)],
    ("west", 19): [(-.007, 0, .005, .0009)],
    ("east", 19): [(0, -.001, .030, .0013)],  # up into the open mouth
    ("east", 21): [(-.030, -.143, .392, .008), (.030, -.143, .392, .008)],  # its own bracket leans on two posts
    ("west", 21): [(.003, -.077, .046, .0028), (-.032, -.017, .046, .0028), (.038, -.017, .046, .0028)],  # three feet under the case; the open lid hangs free
    ("west", 17): [(-.016, -.0072, .030, .0011), (.012, -.0072, .030, .0011), (-.002, .0072, .006, .0011)],
}
# Small works that hang from a hook: upper edge of the loop's hole, its x, then z of the post behind, of the hook's end, and radius; in metres of the true piece.
HOOKS = {("east", 15): (.096, .0015, -.036, .013, .0012), ("east", 18): (.0150, 0, -.0125, .0034, .0004)}
# How far a work is lifted over its felt because its tongue or its round belly is the lowest, or sunk because modern pins belong into the base; metres of the true piece.
LIFT = {("west", 2): .0586, ("west", 21): .006, ("east", 15): .012, ("east", 18): .003, ("east", 19): .005, ("east", 21): .015, ("east", 20): -.0175, ("east", 22): -.0047}
SOCKET = {("east", 13): (.0135, .010), ("west", 1): (.083, .0262)}  # a ring round the foot of a tube: radius, height. The ship's bell rests on its mouth, its tongue hangs lower
# Works that hang by a loop of their own: upper edge of its hole, half its thickness, z and x of its middle, in metres from the work's foot and middle, after its turn.
LOOP = {("east", 12): (.618, .012, 0, 0), ("east", 6): (.4775, .027, .006, 0), ("east", 16): (.540, .017, .0115, .009)}
# Figures that make music: they stand upright on a base of their own under the arch of a horn, never in a mouth.
# Promised, its file still to come (width, height, depth): its base is built and stays unlit; the engine gives it a light of its own.
READY = {("west", 8): (.275, .350, .090)}
RING = {("west", 15): (.066, .010, 34)}  # stands on the rim of its mouth, its clapper hangs lower and out to its right: an open ring of wire, its half, the height of the rim, half the gap in degrees
LOW = {("west", 7)}  # lit more from the front
# Works that stand on the floor before their horn: along the sheaf, out from it, height and radius of the drum.
PLACED = {("west", 3): (-.80, .30, .60, .25), ("west", 5): (1.42, .92, 1.02, .17), ("herald", "south"): (.0, 1.12, .34, .50), ("west", 20): (1.25, 1.00, 1.05, .16)}
RODS = {("west", 5): (-.055, [(.19, -.017), (.38, -.019), (.47, -.019)])}  # behind the tenora: the rod, and where its forks reach the metal
NAILED = {("west", 11): (.004, .246, (.051, .276), -.079)}  # nail hole, upper and lower edge of the board, its back
FIGURES = {("west", 7), ("west", 22), ("east", 2), ("east", 13), ("east", 20), ("east", 22)}
WIDE = {**FLAT, "k": .46}
# bearing, wall, turned (degrees), mirrored, horns: kind, place of the mouth, bell, number of the stand. A mouth whose stand has no work stays dark and only sings. West 4, 12 and 16 went to the House; 20 has no work and is not built.
SHEAVES = {"east": [
    (41, "inner", -60, True, [(H.straight, (-.02, 1.55, .10, -4, 5), LONG, 7), (H.crook, (-1.10, 1.44, .30, -24, 0), FLAT, 4), (H.ram, (1.08, 1.62, .10, 12, 0), RAM, 5), (H.bearer, (2.36, 3.04, .30, .42), BEAR, 2)]),
    (72, "outer", 22, True, [(H.ram, (.0, 1.60, .30, 0, 4), RAM, 8), (H.straight, (-1.24, 1.52, .0, -22, 4), LONG, 9), (H.crook, (1.02, 1.44, .30, 20, 0), FLAT, 10), (H.bearer, (-2.46, 3.14, .30, .30), BEAR, 12), (H.bearer, (2.36, 3.04, .30, .42), BEAR, 13)]),
    (90, "inner", 0, False, [(H.ram, (.10, 1.60, .30, 0, 4), RAM, 3), (H.straight, (-1.24, 1.52, .0, -22, 4), LONG, 11), (H.crook, (1.16, 1.44, .30, 24, 0), FLAT, 14), (H.bearer, (2.36, 3.04, .30, .42), {**BEAR, "r1": .085}, 16)]),
    (108, "outer", -22, False, [(H.ram, (.0, 1.60, .30, 0, 4), RAM, 15), (H.straight, (-1.24, 1.52, .0, -22, 4), LONG, 17), (H.crook, (1.02, 1.44, .30, 20, 0), FLAT, 18), (H.bearer, (-2.46, 3.14, .30, .30), {**BEAR, "r1": .085}, 6), (H.bearer, (2.44, 3.10, .30, .42), BEAR, 20)]),
    (139, "inner", 60, False, [(H.crook, (-.02, 1.46, .30, 4, 3), WIDE, 1), (H.straight, (-1.16, 1.52, .0, -20, 4), LONG, 21), (H.ram, (1.08, 1.62, .10, 12, 0), RAM, 19), (H.bearer, (2.36, 3.04, .30, .42), BEAR, 22)]),
], "west": [
    (41, "inner", -60, True, [(H.crook, (.02, 1.46, .34, -2, 3), WIDE, 9), (H.straight, (-1.22, 1.52, .0, -20, 4), LONG, 2), (H.ram, (1.20, 1.66, .10, 38, 34), RAM, 1), (H.sigh, (-.62, 2.74, .22), HIGH, 3)]),
    (72, "outer", 22, True, [(H.crook, (.0, 1.46, .36, 0, 3), WIDE, 13), (H.straight, (-1.24, 1.52, .0, -22, 4), LONG, 6), (H.ram, (1.20, 1.66, .10, 38, 34), RAM, 5), (H.sigh, (-.60, 2.98, .18), HIGH, 7), (H.bearer, (2.30, 3.04, .30), BEAR, 8)]),
    (90, "inner", 0, False, [(H.straight, (.0, 1.52, .16, 0, 4), LONG, 21), (H.crook, (-1.16, 1.44, .30, -24, 0), FLAT, 10), (H.ram, (1.20, 1.66, .10, 38, 34), RAM, 11)]),
    (108, "outer", -22, False, [(H.crook, (.0, 1.46, .36, 0, 3), WIDE, 17), (H.straight, (-1.24, 1.52, .0, -22, 4), LONG, 15), (H.crook, (1.04, 1.44, .30, 20, 0), FLAT, 14)]),
    (139, "inner", 60, False, [(H.crook, (.0, 1.46, .34, 2, 3), WIDE, 19), (H.crook, (-1.16, 1.44, .30, -24, 0), FLAT, 18), (H.bearer, (2.30, 3.04, .30), BEAR, 22)]),
]}
SEAT = {("west", 2): dict(pose=[[1, 0, 0], [0, 0, 1], [0, -1, 0]], ahead=.085), ("east", 3): dict(turn=-90), ("east", 6): dict(turn=100), ("east", 16): dict(turn=25)}  # the clearest words of the Roman bell to the front; the crowns of the two great bells open to it
# How much light the metal of each work throws back: the median of the colour in its prepared file, linear, 0 to 1. A lamp of one strength for all burns the pale bells white and dark bronze to plaster.
SHINE = {"48ced6a3": .097, "a29553ec": .165, "e4f8a843": .166, "zen18949582": .100, "e5017ef3": .169, "7e2a3e1e": .034, "8c621ade": .166, "00263509": .040, "1c03f9b5": .048, "213dd8e3": .128, "21a87af8": .106, "254a664e": .070, "29e48564": .027, "34d0cda5": .057, "3c0f4b92": .158, "454ea8be": .215, "5d1a9309": .076, "7c66f838": .072, "84c1d028": .057, "88d8a0c1": .266,
         "9adc7405": .086, "9dc61bc9": .179, "a27a3c53": .083, "b2b009d7": .029, "b44d77d2": .023, "c86d4e78": .103, "db1b5faa": .109, "e264b354": .106, "e2668556": .164, "f76efbfc": .292, "zen18946620": .039, "zen18949350": .015, "zen18949370": .046}
# How strong the lamps of a work are: a pale work ends a little brighter than a dark one, as it should, but none burns out.
LIGHT = {(side, no): .032 * (SHINE[w[0]] / .1) ** .35 / SHINE[w[0]] for side, q in WORKS.items() for no, w in q.items() if w[0] in SHINE}
LIGHT |= {("east", 11): .50, ("east", 14): 2.0, ("east", 21): .22}  # seen in the pictures: two sink into their mouths, one is half white paint
LIGHT[("east", 2)] *= 2.4  # stands before the lit wall
LIGHT[("east", 16)] *= .6
LIGHT[("west", 3)] = LIGHT.get(("west", 3), 1) * 2.2  # measured in the pictures of 8fb80bb: a quarter of its file
LIGHT[("west", 7)] = LIGHT.get(("west", 7), 1) * 1.4
LIGHT |= {("west", 13): .15, ("west", 14): .19, ("west", 18): .15}  # pale in the first drawing; the letters and the small cross want less light
# Brown bronze whose file has no sheen of its own colour (Krishna's has) gets a warmer lamp: its files count as no metal, so that the sheen takes the colour of the lamp, and a white lamp turns it to silver.
BROWN = {"1c03f9b5", "29e48564", "84c1d028", "b2b009d7", "b44d77d2", "zen18949370"}
AMBER = (1, .76, .48)
# SEAT: stand: turn in degrees, or more that the measured file asks for


def group(R, side, i):
    a, wall, turn, mirror, plan = SHEAVES[side][i]
    n = OUT_N(a) if wall == "outer" else IN_N(a)
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    return H.Group(R, pt((outer if wall == "outer" else inner)(a), a, 0) + n * 1.75, [n[0] * c - n[2] * s, 0, n[0] * s + n[2] * c], Y, mirror, "v-pale" if side == "west" else "v-bell"), plan


def put(R, side, no, at, f, times=1):
    """The true work, or its enlargement, with its base at `at` and its front towards f."""
    name, w, h, d, _ = WORKS[side][no]
    q = dict(SEAT.get((side, no), {}))
    base = np.asarray(at, float)
    at = base + [0, LIFT.get((side, no), 0) * times, 0] + np.asarray(f) * q.pop("ahead", 0)
    R.guests.append(dict(stand=f"voice-{side}-{no}", work=name, at=[float(v) for v in at], size=[w * times, h * times, d * times], turn=math.degrees(math.atan2(f[0], f[2])) + q.pop("turn", 0), scale=times, **q))
    side_ = np.array([f[2], 0, -f[0]])
    if (side, no) == ("west", 2):  # its rim lies on the felt, its mouthpipe in a small fork behind
        for e in (-1, 1):
            way = np.array([(-.090, .001, 0), (-.150, .014, 0), (-.215, .024, 0), (-.233, .034, .006), (-.235, .0445, .0085), (-.235, .0530, .0090)])
            R.tube("v-brass", base + way[:, :1] * np.asarray(f) + way[:, 1:2] * [0, 1, 0] + side_ * (way[:, 2:] * e - .0285), .0024, 6, dens=.3)
    for x, z, high, r in PINS.get((side, no), []):
        o = base + (side_ * x + np.asarray(f) * z) * times
        R.turned("v-brass", [(r * times, -.004), (r * times, high * times), (1e-9, high * times + .001)], o, 7, dens=.3)
    if (side, no) in HOOKS:
        y, x, z0, z1, r = (v * times for v in HOOKS[side, no])
        up = at[1] - base[1] + y - r
        way = np.array([(z0, -.003), (z0, up * .5), (z0, up - 5 * r), (z0 + 1.5 * r, up - 1.5 * r), (z0 + 5 * r, up), (z1 - r, up), (z1, up + 1.2 * r)])
        R.tube("v-brass", base + side_ * x + way[:, :1] * np.asarray(f) + way[:, 1:] * [0, 1, 0], r, 6, dens=.3)
    if (side, no) in RING:
        r, high, gap = RING[side, no]
        g = np.radians(np.linspace(gap, 360 - gap, 40))
        R.tube("v-brass", base + (r * np.cos(g))[:, None] * side_ * -R.hand + (r * np.sin(g))[:, None] * np.asarray(f) + [0, high - .0035, 0], .0035, 8, dens=.6)
    if (side, no) in SOCKET:
        r, high = (v * times for v in SOCKET[side, no])
        R.turned("v-brass", [(r * 1.35, 0), (r * 1.25, high * .7), (r * 1.05, high), (r * .8, high * .9)], base, 14, dens=.4)


def sheaves(R, side):
    for i in range(5):
        G, plan = group(R, side, i)
        fill(R, G, plan, side, i)
        o = G.at([.0, .0, .25])
        g = np.linspace(0, TAU, 33)
        inlay(R, o + 1.95 * (np.cos(g)[:, None] * G.t * 1.12 + np.sin(g)[:, None] * G.n * .62), unit(np.cos(g)[:, None] * G.t + np.sin(g)[:, None] * G.n), .018)


def fill(R, G, plan, side, i):
    """Builds one sheaf and sets the works into its mouths."""
    start = len(R.rows)
    set_in(R, G, plan, side, i)
    HELD.append((side, f"horns {i + 1}", faces(R.rows[start:])))


def faces(rows):
    return np.concatenate([P.reshape(-1, 3)[np.asarray(I).reshape(-1, 3)] for _, _, P, _, _, _, I, _, _ in rows])


def set_in(R, G, plan, side, i):
    for (kind, _, bell, no), h in zip(plan, H.sheaf(G, [q[:3] for q in plan])):
        if no is None:
            continue
        R.stands[f"voice-{side}-{no}"] = {"top": round(float(h["mouth"][1]) - Y, 3)}
        R.spots[f"voice-{side}-{no}"] = (i + 1, h["mouth"] - h["ax"] * [1, 0, 1] * .1, h["k"])
        if no not in WORKS[side]:
            if (side, no) in READY:
                w, t, d = READY[side, no]
                p, _, y = base(R, G, h, w, t, d)
                top = p + [0, y, 0]
                R.stands[f"voice-{side}-{no}"] = {"top": round(float(top[1]) - Y, 3)}
                R.spots[f"voice-{side}-{no}"] = (i + 1, top + [0, t * .5, 0], h["k"])
            continue
        _, wide, high, _, times = WORKS[side][no]
        if (side, no) in FIGURES:
            R.spots[f"voice-{side}-{no}"] = (i + 1, based(R, G, h, side, no), h["k"])
            continue
        if (side, no) in PLACED:
            R.spots[f"voice-{side}-{no}"] = (i + 1, placed(R, G, h, side, no), h["k"])
            continue
        if (side, no) in NAILED:
            R.spots[f"voice-{side}-{no}"] = (i + 1, nailed(R, G, h, side, no), h["k"])
            continue
        if kind is H.bearer:
            R.spots[f"voice-{side}-{no}"] = (i + 1, hung(R, G, h, side, no), h["k"])
            continue
        if (side, no) == ("west", 6):
            R.spots[f"voice-{side}-{no}"] = (i + 1, walled(R, G, h, side, no), h["k"])
            continue
        flat = bell["long"] < .4
        top = H.reed(G, h, low=.17, dish=.125 if times > 1 else max(.10, wide * .60), reach=.15 if flat else .02)  # in a shallow bell it stands further out
        f = unit(h["ax"] * [1, 0, 1])
        R.stands[f"voice-{side}-{no}"] = {"top": round(float(top[1]) - Y, 3)}
        if times > 1:  # the larger one behind, the true one before it
            R.turned("v-felt", [(.075, 0), (.075, .035)], top - f * .035, 20, dens=H.FELT)
            R.turned("v-felt", [(.075, .035), (1e-9, .036)], top - f * .035, 20, dens=H.FELT)
            put(R, side, no, top - f * .035 + [0, .036, 0], f, times)
            R.turned("v-felt", [(.030, .001), (.030, .012)], top + f * .085, 14, dens=H.FELT)
            R.turned("v-felt", [(.030, .012), (1e-9, .013)], top + f * .085, 14, dens=H.FELT)
            put(R, side, no, top + f * .085 + [0, .013, 0], f)
        else:
            put(R, side, no, top + [0, .001, 0], f)
        H.lamp(G, h, top + [0, high * times * .62, 0], .72 * LIGHT.get((side, no), 1), wide=max(wide, high) * times, colour=AMBER if WORKS[side][no][0] in BROWN else (1, .92, .80))  # a narrow cone, a little high: the lip below stays calm
    if (side, i) == ("west", 4):  # a quiet place without a horn
        R.spots["voice-west-20"] = (i + 1, placed(R, G, h, side, 20), h["k"])


def walled(R, G, h, side, no):
    """What hung on a wall and has no back: close before a disc of pale bronze that shuts the throat of its horn, on two small hooks."""
    _, wide, high, deep, _ = WORKS[side][no]
    t, r = h["throat"]
    f = unit(h["ax"] * [1, 0, 1])
    s = np.cross([0, 1, 0], f)
    R.turned("v-pale", [(r - .004, .010), (1e-9, .012)], t, 40, axis=h["ax"], dens=H.FELT)
    back = t + f * .030
    foot = back - [0, high / 2, 0] + f * deep / 2
    for e in (-1, 1):
        q = foot - f * deep / 2 + s * wide * .28 * e
        R.tube("v-brass", np.stack([q - f * .028 - [0, .004, 0], q + f * .02 - [0, .005, 0], q + f * .045 - [0, .004, 0], q + f * .052 + [0, .008, 0]]) + [0, .024, 0], .004, 7, dens=.3)  # its cord hangs lower than its case
    R.stands[f"voice-{side}-{no}"] = {"top": round(float(foot[1]) - Y, 3)}
    put(R, side, no, foot, f)
    H.lamp(G, h, foot + [0, high * .55, 0], .72 * LIGHT.get((side, no), 1), up=.26, out=.62, wide=high, deep=False)
    return foot + [0, high / 2, 0]


def hung(R, G, h, side, no, low=1.46):
    """A large work hangs free on two cords from the highest point of the bend, its lip `low` metres above the floor."""
    _, wide, high, _, _ = WORKS[side][no]
    L = G.at(h["line"])
    m = int(np.argmax(L[:, 1]))
    top = L[m] - [0, h["r"][m], 0]
    low = min(low, float(top[1]) - Y - high - .28)
    k = float(top[1]) - Y - low - high
    apart = wide * .32 if wide > 1.5 * high else min(.055, wide * .15)  # what is long hangs level from two points
    R.turned(G.bright, half(float(h["r"][m]) + .004, .010, 5), L[m], 12, axis=unit(L[m + 1] - L[m - 1]), dens=.3)
    foot = top - [0, k + high, 0]
    for e in (-1, 1):
        if (side, no) in LOOP:  # one cord before the loop, one behind it, both through its hole
            y, d, z, x = LOOP[side, no]
            foot_ = foot + G.n * z + np.cross([0, 1, 0], G.n) * x
            way = [top, top - [0, .10, 0] + G.n * .02 * e, foot_ + [0, high + .01, 0] + G.n * (d + .008) * e, foot_ + [0, y + .006, 0] + G.n * (d + .005) * e, foot_ + [0, y - .005, 0]]
        else:
            way = [top, top - [0, .10, 0] + G.t * .02 * e, top - [0, k - .02, 0] + G.t * apart * e]
        R.tube(G.bright, np.stack(way), .005, 5, dens=.2)
    put(R, side, no, top - [0, k + high, 0], G.n)
    q = top - [0, k + high * .5, 0]
    spots(R, G, q, max(high, wide), LIGHT.get((side, no), 1), WORKS[side][no][0] in BROWN)
    return q


def spots(R, G, q, wide, value, brown=False, low=False):
    """The two lamps of a work that stands or hangs free: one steep from above, so that its light falls to the floor and not on the wall, one weaker from the side. low: more from the front, for dark metal that shows only its upright faces."""
    s = np.cross([0, 1, 0], G.n)
    for at, power, colour in ((G.n * 1.45 + s * .25 + [0, 1.05, 0] if low else G.n * .85 + s * .35 + [0, 1.85, 0], 17, (1, .92, .80)), (G.n * 1.0 - s * .95 + [0, 1.45, 0], 3.5, (1, .86, .70))):
        a, k = H.cone(wide, float(np.linalg.norm(at)))
        beam(R, q + at, q, power * k * value * (25 / 40) ** 2 * 2.6, AMBER if brown else colour, (.05, .05), a)


def bands(R, p, r, y):
    R.turned("v-felt", [(r - .012, y), (1e-9, y + .001)], p, 32, dens=H.FELT)
    for v in (.082, y - .060):
        R.turned("v-brass", half(r + .004, .008, 3), p + [0, v, 0], 26, dens=.4)


def base(R, G, h, w, t, d, more=0, eye=1.50):
    """A quiet round base under the highest point of the bend; the middle of the figure comes to the height of the eyes, but the base is never lower than a table."""
    L = G.at(h["line"])
    top = L[int(np.argmax(L[:, 1]))]
    r = max(.17, math.hypot(w, d) / 2 + .045) + more
    y = float(np.clip(eye - t * .5, .72, 1.18))
    p = np.array([top[0], Y, top[2]])
    drum(R, p, r, y)
    return p, r, y


def drum(R, p, r, y):
    R.turned("v-bronze", soften([(r + .06, -.01), (r + .06, .05, .015), (r + .01, .075, .01), (r - .02, .11, .03), (r - .02, y - .10, .03), (r + .005, y - .05, .012), (r + .005, y - .004, .006), (r - .012, y)], .02, 2), p, 26, dens=1.2)
    bands(R, p, r, y)


def placed(R, G, h, side, no):
    """A tall or heavy work on a drum of its own before or under its horn: where it stands from the middle of its sheaf, how high, and what holds it."""
    out, over, y, r = PLACED[side, no]
    _, wide, high, deep, _ = WORKS[side][no]
    p = G.at([out, 0, over])
    p = np.array([p[0], Y, p[2]])
    drum(R, p, r, y)
    R.stands[f"voice-{side}-{no}"] = {"top": round(y, 3)}
    foot = p + [0, y + .002, 0]
    put(R, side, no, foot, G.n)
    if (side, no) in RODS:  # a thin rod behind it with small forks, each under a joint
        s = np.cross([0, 1, 0], G.n)
        z, forks = RODS[side, no]
        R.tube("v-brass", np.stack([foot + G.n * z - [0, .004, 0], foot + G.n * z + [0, forks[-1][0] * .5, 0], foot + G.n * z + [0, forks[-1][0], 0]]), .0035, 7, dens=.3)
        for v, back in forks:
            for e in (-1, 1):
                R.tube("v-brass", np.stack([foot + G.n * z + [0, v, 0], foot + G.n * (back - .006) + s * .010 * e + [0, v, 0], foot + G.n * (back + .004) + s * .019 * e + [0, v, 0], foot + G.n * (back + .016) + s * .022 * e + [0, v, 0]]), .002, 5, dens=.2)
    q = foot + [0, high * .55, 0]
    spots(R, G, q, max(high, wide), LIGHT.get((side, no), 1), WORKS[side][no][0] in BROWN)
    return q


def nailed(R, G, h, side, no):
    """A wall clock whose dial reaches beyond its back board: a small plate on a stem out of the throat touches the board alone, a pin takes its nail hole."""
    _, wide, high, deep, _ = WORKS[side][no]
    t, r = h["throat"]
    R.turned("v-pale", [(r - .004, .010), (1e-9, .012)], t, 40, axis=h["ax"], dens=H.FELT)
    f = unit(h["ax"] * [1, 0, 1])
    s = np.cross([0, 1, 0], f)
    x, hole, board, z = NAILED[side, no]
    wall = t + f * (high / 2 * abs(h["ax"][1]) / math.hypot(h["ax"][0], h["ax"][2]) + .05)  # the disc leans back, the clock hangs straight
    foot = wall - f * z - [0, (board[0] + board[1]) / 2, 0]
    R.tube("v-brass", np.stack([t + h["ax"] * .008, (t + wall) / 2, wall - f * .004]), .014, 10, dens=.4)
    R.turned("v-brass", [(.075, -.008), (.075, -.001), (1e-9, 0)], wall, 28, axis=f, dens=.4)
    pin = foot + [0, hole, 0] + s * x
    R.tube("v-brass", np.stack([pin + f * (z - .004), pin + f * (z + .008), pin + f * (z + .016) + [0, .003, 0]]), .002, 5, dens=.2)
    R.stands[f"voice-{side}-{no}"] = {"top": round(float(foot[1]) - Y, 3)}
    put(R, side, no, foot, f)
    H.lamp(G, h, foot + [0, high * .55, 0], .72 * LIGHT.get((side, no), 1), up=.26, out=.62, wide=high, deep=False)
    return foot + [0, high / 2, 0]


def based(R, G, h, side, no):
    """A small one stands in true size before its enlargement."""
    _, wide, high, deep, times = WORKS[side][no]
    t, w = high * times, wide * times
    p, r, y = base(R, G, h, w, t, deep * times, .05 if times > 1 else 0)
    R.stands[f"voice-{side}-{no}"] = {"top": round(y, 3)}
    if (side, no) in LOW:  # something small, dark and low stands on a plate of pale brass
        R.turned("v-brass", [(r - .030, 0), (r - .030, .004), (r - .034, .006)], p + [0, y, 0], 40, dens=1.0)
        R.turned("v-pale", [(r - .034, .006), (1e-9, .006)], p + [0, y, 0], 40, dens=H.FELT)
        y += .006
    back = r * .30 if times > 1 else 0
    put(R, side, no, p + [0, y + .002, 0] - G.n * back, G.n, times)
    if times > 1:
        put(R, side, no, p + [0, y + .002, 0] + G.n * (r - .035 - deep / 2), G.n)
    q = p + [0, y + t * .55, 0]
    spots(R, G, q, max(t, w), LIGHT.get((side, no), 1), WORKS[side][no][0] in BROWN, (side, no) in LOW)
    return q


def gallery(R, west):
    side = "west" if west else "east"
    floor(R)
    sheet_east(R)
    lobes(R, "v-vault", "v-brass", vault, lambda a: inner(a) - .03, lambda a: outer(a) + .05, A0 - .3, A1 + .3, 26, deep=.34, nr=7, na=5, grow=lambda r: smooth(10.5, 21, r) * .8 + .2)
    inside_wall(R)
    skirting(R, outer, -1)
    skirting(R, inner, 1, 52)
    cornice(R, outer, -1)
    cornice(R, inner, 1, 48)
    lines(R, west)
    ends(R)
    for i, c in enumerate(SWELL):
        start = len(R.rows)
        great(R, c, -1 if i else 1) if west else gong(R, c)
        F = faces(R.rows[start:])
        HELD.append((side, f"{'great horn' if west else 'gong'} {i + 1}", F[np.hypot(F[..., 0], F[..., 2]).max(1) < outer(c) - .02]))
    hanging(R)
    sheaves(R, side)
    if not west:  # everyday forms, modelled
        groups.voice(R, sys.modules[__name__])
    mid = lambda a: (inner(a) + outer(a)) / 2
    for i, a in enumerate((20, 31, 82, 98, 149, 160)):
        x, _, z = pt(mid(a), a, 0)
        bell_lamp(R, x, Y + 3.55 + .25 * (i % 2), z, float(vault(mid(a))) + .1, .27, power=60, colour=(1, .82, .60))
    for r, sign in ((outer, -1), (inner, 1)):
        C, S = line(r, A0 + 2, A1 - 2, 90 if sign < 0 else 60, Y + .66, .06, sign)
        for i in range(len(C) - 1):
            p = (C[i] + C[i + 1]) / 2
            beam(R, p, p + [0, 3, 0] - S[i] * .25, (2.4 if sign < 0 else 1.6), (1, .78, .50), (float(np.linalg.norm(C[i + 1] - C[i])), .05), 150, C[i + 1] - C[i])
    soft, warm = ((1, .82, .60), (1, .78, .54)) if west else ((.93, .96, 1.0), (1, .90, .76))  # morning in the east, evening in the west, one strength
    for a in np.linspace(20, 160, 13):  # one long soft sheet of light from the crest of the inner wall
        wide = 3.0 if min(a - A0, A1 - a) < 8 else 4.4  # the first and last end before the hall: a longer plate stands through its wall
        r = float(inner(a)) + .9  # below the vault everywhere, and equally far from the wall: an even light
        beam(R, pt(r, a, float(vault(r)) - .40), pt(outer(a), a, Y + 2.7), (84 if west else 74) * wide / 4.4, soft, (wide, .5), 96)
        beam(R, pt(float(outer(a)) - 2.4, a, float(vault(outer(a) - 2.4)) - 1.3), pt(12.5, a, Y + 4.2), 24, warm, (4.4, 1.8), 140)


def halls(R):
    for part, z in (("north", 0), ("south", 180)):
        R.part = part
        L = 11.0
        a = np.linspace(z - L - .3, z + L + .3, 13)
        P = np.stack([pt(r, a, Y) for r in np.linspace(11.3, EDGE + .05, 7)])
        R.add("v-floor", P, np.broadcast_to([0, 1, 0], P.shape), np.stack([P[..., 0], -P[..., 2]], -1), look=(0, 1, 0))
        high = lambda r: vault(r) + .42 * np.exp(-(np.maximum(0, np.asarray(r, float) - 11.3) / 2.6) ** 2)  # lifted at the gate, so that the arch stands free
        lobes(R, "v-vault", "v-brass", high, lambda a: 0 * a + 11.27, lambda a: 0 * a + EDGE + .1, z - L - .3, z + L + .3, 5, deep=.34, nr=11, na=6, grow=lambda r: smooth(10.5, 21, r) * .5 + .5)
        for s in (-1, 1):
            b, b2 = z + s * L, z + s * A0
            f, g = (lambda r, y, b=b: pt(r, b, y + Y)), (lambda r, y, b2=b2: pt(r, b2, y + Y))
            n = unit(pt(1, b - 90 * s, 0))
            pierced(R, "v-bossed", f, 11.28, EDGE + .1, 18.7, DOOR["w"], DOOR["spring"], DOOR["rise"], lambda x: vault(x) - Y + .80, n, side=5)
            frame(R, "v-brass", f, n, 18.7, DOOR["w"], DOOR["spring"], DOOR["rise"])
            reveal(R, "v-bronze", f, g, 18.7, DOOR["w"], DOOR["spring"], DOOR["rise"])
            k = np.linspace(b - s * .16, b2 + s * .13, 4)
            P = np.stack([pt(np.full(4, r), k, Y + .006) for r in (17.16, 20.24)])
            R.add("v-line", P, np.broadcast_to([0, 1, 0], P.shape), np.stack([P[..., 0], -P[..., 2]], -1), look=(0, 1, 0), dens=.8)
            for x in (13.6, 16.3, 21.1, 23.8):
                pilaster(R, f, n, None, x, .55, float(high(x)) - Y - .02, r=.095)
            plinth = lambda x: R.turned("v-bronze", soften([(.17, -.02), (.17, .10, .02), (.13, .14, .02), (.13, .54, .02), (.16, .57, .02), (.16, .62, .02), (1e-9, .64)], .02), f(np.array([x]), np.array([0.0]))[0], 12, dens=.7)
            plinth(16.98), plinth(20.42)
            for x0, x1 in ((11.5, 17.0), (20.4, EDGE)):
                C = pt(np.linspace(x0, x1, 4), b, Y)
                R.swept("v-petals", C, np.repeat(n[None], 4, 0), [(.075, .10), (.055, .50)], tile=1.6)
                R.swept("v-bronze", C, np.repeat(n[None], 4, 0), soften([(.14, -.02), (.14, .08, .02), (.075, .105)], .02), dens=.8)
                R.swept("v-brass", C, np.repeat(n[None], 4, 0), soften([(.055, .49), (.11, .515, .02), (.11, .56, .02), (-.01, .59)], .02), dens=.8)
        arc = lambda r: (lambda x, y: pt(r, z + np.degrees(x / r), y + Y))
        n = pt(1, z, 0)
        gate_wall(R, "v-bronze", z, Y, 4.45, math.radians(L + .2) * 11.3)
        x1 = math.radians(L + .2) * EDGE
        pierced(R, "v-wave", arc(EDGE), -x1, x1, 0, *PASS, lambda x: 0 * x + float(vault(EDGE)) - Y + .3, -n, side=5, rows=(4, 7))
        reveal(R, "v-bronze", arc(EDGE), arc(EDGE + .05), 0, *PASS)
        frame(R, "v-brass", arc(EDGE), -n, 0, *PASS)
        window(R, arc(EDGE), -n, 0, 1.25, 4.35, 6.4, 1.45, "v-cool")
        for x in (-2.15, 2.15):
            pilaster(R, arc(EDGE), -n, None, x, 0, float(vault(EDGE)) - Y - .05)
        p = pt(21.5, z, 0)
        bell_lamp(R, p[0], Y + 4.1, p[2], float(vault(21.5)) + .1, .34, power=260, colour=(1, .82, .60))
        p = pt(15.2, z, 0)
        bell_lamp(R, p[0], Y + 3.0, p[2], float(vault(15.2)) + .1, .24, power=130, colour=(1, .82, .60))
        beam(R, pt(EDGE - .5, z, Y + 5.3), pt(17, z, Y + .3), 120, (.92, .94, 1.0), (2.2, 1.2), 90)  # daylight of the window, well below the climbing vault
        for u in (-5.5, 5.5):  # well under the vault, so that no lobe is burnt; each lights the far corner and the wall across
            beam(R, pt(15.5, z + u, Y + 3.1), pt(EDGE, z - u, Y + 6.0), 300, (1, .88, .72), (1.6, 1.0), 140)
            beam(R, pt(20.6, z + u, Y + 3.3), pt(12.0, z - u, Y + 2.0), 190, (1, .88, .72), (1.6, 1.0), 140)  # and back: whoever returns to the gate sees lit walls too
        s = HERALDS[part]  # two horns wound round each other: one holds the herald, one sings above it
        p = np.array([s["x"], 0, s["z"]])
        fill(R, H.Group(R, p, pt(15.5, z, 0) - p, Y), [(H.crook, (.0, 1.46, .34, 0, 3), WIDE, part), (H.sigh, (-.55, 2.80, .2), HIGH, None)], "herald", 0)


CUT = 51.0, 129.0  # bearings at which each half is cut in three, clear of gongs and sheaves


def thirds(row):
    """From the gate one sees into both halves; cut in three, only what is in sight has to be drawn. A small piece stays whole."""
    part, skin, P, N, T, L, I, dens, who = row
    if part not in ("east", "west"):
        return [row]
    a = np.degrees(np.arctan2(np.abs(P[:, 0]), -P[:, 2]))
    if np.ptp(a) < 15:
        return [(f"{part}-{1 + int(np.digitize(a.mean(), CUT))}", *row[1:])]
    k = np.digitize(a[I].mean(1), CUT)
    got = []
    for i in np.unique(k):
        J = I[k == i]
        v, J = np.unique(J, return_inverse=True)
        got.append((f"{part}-{1 + int(i)}", skin, P[v], N[v], T[v], L[v], J.reshape(-1, 3), dens, who))
    return got


SPAN = 18  # degrees round the ring that change together with distance


def near_by(row):
    """What stands on the floor belongs to a part of its own stretch of the ring; walls, vault and what runs a long way stay with their third."""
    part, skin, P = row[:3]
    a, r = np.degrees(np.arctan2(np.abs(P[:, 0]), -P[:, 2])), np.hypot(P[:, 0], P[:, 2])
    if part in ("north", "south"):  # the two halls change as a whole
        return (part + "-1", *row[1:])
    if part.split("-")[0] not in ("east", "west") or part in ("east-30", "east-31") or np.ptp(a) >= 15:
        return row
    free = np.all(r > inner(a) + .3) and np.all(r < outer(a) - .3) and P[:, 1].min() < Y + 2.6
    return (f"{part.split('-')[0]}-{40 + int(a.mean() // SPAN)}", *row[1:]) if free else row


def room():
    R = Room("voice")
    R.tie = "@"
    R.part, R.hinges, R.hand, R.back, R.sides = "east", [], 1, back("voice"), 28
    gallery(R, False)
    W = Room("w")
    W.hinges, W.hand, W.back, W.sides = [], -1, back("voice", -1), 28  # built as the east and turned round, the works are not
    gallery(W, True)
    R.mirrored(W.rows, "west")
    R.stands |= W.stands
    R.hinges += [p * [-1, 1, 1] for p in W.hinges]
    flip = lambda v: [-v[0], v[1], v[2]]
    R.lamps += [{**l, **{k: flip(l[k]) for k in ("at", "to", "long") if k in l}} for l in W.lamps]
    R.guests += [{**g, "at": flip(g["at"]), "turn": -g["turn"]} for g in W.guests]
    R.spots |= {k: (i, p * [-1, 1, 1], r) for k, (i, p, r) in W.spots.items()}
    halls(R)
    R.lamps += R.late  # of the groups of everyday forms
    settle(R, near=.4, seen={"48ced6a3": 1.12, "e5017ef3": .91, "04de2722": .83, "a5b108e3": .85, "1c03f9b5": 1.05, "a29553ec": .6, "zen18946620": 1.5, "zen18949350": .34, "db1b5faa": 1.1})  # as drawn at fbad3a1 and fd8f2bb; the post horn is bare metal, its middle value says little
    R.rows = [near_by(q) for r in R.rows for q in thirds(r)]
    return R


HULL = {"axis": [0, 0], "profile": [[25.4, round(Y, 2)], [25.2, round(Y + 7.5, 2)], [21, round(Y + 6, 2)], [12, round(Y + 3.5, 2)]]}
def before(side, i, u, y, d, to=(0, 1.55)):
    """A look at sheaf i from d metres before it, u to the side."""
    G = group(None, side, i)[0]
    return G.at([u, y, d]), G.at([to[0], to[1], 0])


HERALDS = {"north": {"x": 2.885, "z": -22.2134}, "south": {"x": -2.885, "z": 22.2134}}  # the foot of each pair of horns; the plan has the place of the work


def near_herald():
    s = HERALDS["north"]
    p = np.array([s["x"], 0, s["z"]])
    f = unit(pt(15.5, 0, 0) - p)
    return p + f * 1.95 + [0, Y + 1.60, 0], p + f * .3 + [0, Y + 1.47, 0]


def close(side, i, eye, at):
    G = group(None, side, i)[0]
    return G.at(eye), G.at(at)


SHOTS = {
    "group": (*before("east", 0, .35, 1.62, 4.6, (.45, 1.75)), 62),
    "beyond": (*before("east", 1, .4, 1.62, 4.8, (.5, 1.75)), 66),
    "mouth": (*before("east", 0, .15, 1.62, 1.85, (.02, 1.5)), 58),
    "back": (pt(17.6, 55, Y + 1.62), pt(15.6, 40.5, Y + 1.7), 74),
    "gate": (pt(18.6, 4, Y + 1.62), pt(11.3, 0, Y + 2.3), 78),
    "door": (pt(18.6, 15.5, Y + 1.62), pt(18.6, 47.5, Y + 2.25), 80),
    "strike": (pt(20.4, 53, Y + 1.62), pt(outer(59.4), 59.8, Y + 2.9), 80),
    "swell": (pt(16.6, 41, Y + 1.62), pt(24.2, 66, Y + 2.9), 82),
    "gong": (pt(18.2, 57, Y + 1.62), pt(outer(59.4), 59.4, Y + 2.75), 70),
    "middle": (pt(20.0, 81, Y + 1.62), pt(14.5, 96, Y + 2.1), 84),
    "west": (pt(17.0, 41, Y + 1.62) * [-1, 1, 1], pt(24.2, 64, Y + 3.1) * [-1, 1, 1], 82),
    "west-door": (pt(18.6, 15.5, Y + 1.62) * [-1, 1, 1], pt(18.6, 47.5, Y + 2.25) * [-1, 1, 1], 80),
    "breath": (pt(19.2, 27, Y + 1.62) * [-1, 1, 1], pt(outer(17), 17.5, Y + 2.3) * [-1, 1, 1], 76),
    "great": (pt(19.6, 63.5, Y + 1.62) * [-1, 1, 1], pt(outer(59.4), 59.2, Y + 3.0) * [-1, 1, 1], 84),
    "west-group": (*(p * [-1, 1, 1] for p in before("west", 0, .35, 1.62, 4.6, (.1, 1.85))), 62),
    "dotaku": (*before("east", 1, -1.5, 1.62, 2.9, (-1.75, 1.85)), 60),
    "krishna": (*before("east", 0, 1.5, 1.62, 1.9, (1.95, 1.5)), 56),
    "rim": (*close("east", 2, (.42, 1.80, 1.30), (.36, 1.80, .70)), 58),
    "bell": (*close("east", 2, (.30, 1.62, 1.50), (.08, 1.50, .80)), 50),
    "tube": (*close("east", 0, (1.75, 1.35, 1.10), (1.30, 1.10, .20)), 58),
    "leaf": (pt(outer(24) - 1.15, 24, Y + 3.30), pt(outer(24.8), 24.8, Y + 3.62), 60),
    "gong4": (pt(outer(59.4) - 4.6, 56.5, Y + 1.62), pt(outer(59.4), 59.4, Y + 2.6), 74),
    "sheaf": (*close("east", 0, (.55, 1.62, 2.1), (.30, 1.45, .4)), 72),
    "hunt": (*close("east", 0, (.10, 1.66, 1.75), (-.06, 1.56, .83)), 52),
    "badoney": (*close("east", 0, (-1.65, 1.60, 1.55), (-1.23, 1.38, .60)), 46),
    "pierced": (*close("east", 2, (1.70, 1.60, 1.50), (1.29, 1.37, .60)), 46),
    "chapel": (*close("east", 2, (-1.92, 1.62, 1.68), (-1.51, 1.52, .67)), 46),
    "skin": (pt(outer(61) - 1.75, 61.6, Y + 1.75), pt(outer(60.2) - .8, 60.2, Y + 2.15), 58),
    "roman": (*before("east", 2, .2, 1.62, 1.7, (.08, 1.55)), 58),
    "hook": (*before("east", 3, .12, 1.60, 1.35, (.02, 1.50)), 44),
    "crown": (*before("east", 3, -1.9, 1.62, 2.5, (-2.46, 1.78)), 58),
    "bear": (*before("east", 3, 2.1, 1.60, 1.9, (2.44, 1.35)), 56),
    "orion": (*before("east", 4, -1.0, 1.60, 1.9, (-1.12, 1.52)), 52),
    "mikiphone": (*(p * [-1, 1, 1] for p in before("west", 2, .2, 1.60, 1.6, (.02, 1.47))), 50),
    "masonic": (*(p * [-1, 1, 1] for p in before("west", 2, -1.35, 1.60, 1.6, (-1.16, 1.42))), 54),
    "posthorn": (*(p * [-1, 1, 1] for p in before("west", 0, -1.05, 1.62, 1.75, (-1.22, 1.44))), 46),
    "sepia": (*(p * [-1, 1, 1] for p in before("west", 0, 1.45, 1.62, 1.8, (1.2, 1.86))), 46),
    "frigate": (*(p * [-1, 1, 1] for p in before("west", 1, 0.15, 1.6, 1.6, (0, 1.38))), 46),
    "cross": (*(p * [-1, 1, 1] for p in before("west", 3, 1.2, 1.62, 1.7, (1.04, 1.42))), 46),
    "waiting": (*(p * [-1, 1, 1] for p in before("west", 1, -.9, 1.62, 3.4, (-.2, 1.5))), 76),
    "telephone": (*(p * [-1, 1, 1] for p in before("west", 1, -1.9, 1.62, 1.5, (-1.26, 1.44))), 52),
    "key": (np.array([-19.66, 31.45, -7.50]), np.array([-20.53, 31.03, -7.39]), 40),
    "caesar": (*(p * [-1, 1, 1] for p in before("west", 4, -1.3, 1.62, 1.9, (-1.16, 1.45))), 50),
    "west-middle": (pt(20.0, 81, Y + 1.62) * [-1, 1, 1], pt(14.5, 96, Y + 2.1) * [-1, 1, 1], 84),
    "whistle": (*(p * [-1, 1, 1] for p in before("west", 0, .15, 1.60, 1.7, (.02, 1.47))), 52),
    "lyre": (*near_herald(), 56),
    "herald": (pt(15.0, -1, Y + 1.62), pt(22.4, 6.5, Y + 1.85), 78),
    "hall": (pt(13.0, 0, Y + 1.62), pt(24, 4, Y + 3.0), 84),
}


def facing(foot, turn, away, high, fov):
    """From before a work, by where it stands and whither it looks."""
    foot, w = np.array(foot), math.radians(turn)
    return foot * [1, 0, 1] + np.array([math.sin(w), 0, math.cos(w)]) * away + [0, Y + 1.62, 0], foot + [0, high, 0], fov


SHOTS |= {
    "ship": facing((-8.538, 30.852, 13.579), 62.4, 1.3, .11, 46),
    "crier": facing((-19.544, 31.204, 6.777), 79.4, 1.3, .15, 46),
    "monstrance": facing((-8.209, 30.402, -11.438), 117.6, 1.9, .50, 46),
    "tenora": facing((-20.929, 30.822, -9.377), 122.6, 1.7, .42, 46),
    "wallclock": facing((-14.259, 31.488, -1.52), -128.0, 1.3, .16, 46),
    "garniture": facing((-9.759, 30.982, 13.714), 62.4, 1.4, .26, 46),
    "ironbell": facing((-2.443, 30.142, 21.184), 156.7, 2.3, .40, 52),
}

SHOTS |= {
    "chime": (pt(18.6, 17.5, Y + 1.62), pt(outer(27.) - .5, 28., Y + 1.60), 70),
    "chime-bells": (pt(outer(27.2) - 1.55, 27.2, Y + 1.64), pt(outer(26.4) - .5, 26.4, Y + 1.74), 62),
    "chime-horns": (pt(outer(31.8) - 1.6, 31.0, Y + 1.50), pt(outer(32.2) - .5, 32.2, Y + .98), 62),
    "chime-gongs": (pt(outer(26.0) - 2.2, 25.0, Y + 1.50), pt(outer(26.6) - .8, 26.6, Y + 1.10), 62),
    "chime-free": (pt(17.9, 34.5, Y + 1.62), pt(*groups.FREE, Y + 1.35), 62),
}

CAPTURES = [{"file": f"cap-{i + 1}.npy", "at": [round(float(v), 2) for v in p]} for i, p in enumerate((pt(18.6, 38, Y + 1.9), pt(18.4, 88, Y + 1.9), pt(18.6, 140, Y + 1.9), pt(18.6, 322, Y + 1.9), pt(18.4, 272, Y + 1.9), pt(18.6, 220, Y + 1.9), pt(18.2, 0, Y + 2.2), pt(18.2, 180, Y + 2.2), pt(float(outer(59.4)) - 2.6, 59.4, Y + GONG_Y)))]  # before the sheaves, at the height of the mouths; the last before the boss of the gong


def wave(R, mesh, got):
    """What the wave needs. Leaves: way along the wall / 128, metres below the rail; outward bearing / 360, distance from the hinge's plane + .5.
    Rims and garlands of the horns: only the way along the wall, so that each lights up as the wave passes."""
    along = lambda P: s_of(np.degrees(np.arctan2(np.abs(P[:, 0]), -P[:, 2]))) / 128
    out, hinge = {}, {}
    for p, r in zip(R.hinges, [r for r in R.rows if r[1] == "v-leaf"], strict=True):
        hinge.setdefault(r[0], []).append(p)
    for side in sorted(hinge):
        look = {}
        for p, (P, N, T, L, I) in zip(hinge[side], got[(side, "v-leaf")], strict=True):
            n = unit(N[0] * [1, 0, 1])
            E = np.stack([0 * P[:, 0] + along(p[None])[0], p[1] - P[:, 1], 0 * P[:, 0] + (math.degrees(math.atan2(n[0], -n[2])) % 360) / 360, (P - p) @ n + .5], 1)
            for l, e in zip(np.asarray(L, np.float64), E):
                look[(round(float(l[0]), 7), round(float(l[1]), 7))] = e
        _, P, N, T, L, I = mesh[f"v-leaf{R.tie}{side}"]
        out[f"v-leaf{R.tie}{side}"] = np.array([look[(round(float(l[0]), 7), round(float(l[1]), 7))] for l in np.asarray(L, np.float64)])
    for name, q in mesh.items():
        skin, side = name.split(R.tie)
        if skin in ("v-horn", "v-garland") and side.split("-")[0] in ("east", "west"):
            a = along(q[1])
            out[name] = np.stack([a, 0 * a, 0 * a, 0 * a + .5], 1)
    return out


def clip(P, at, d):
    """A convex outline without what lies beyond the line through `at` across `d`."""
    s, out = (P - at) @ d, []
    for i in range(len(P)):
        j = (i + 1) % len(P)
        if s[i] <= 0:
            out.append(P[i])
        if s[i] * s[j] < 0:
            out.append(P[i] + (P[j] - P[i]) * s[i] / (s[i] - s[j]))
    return np.array(out)


def full(Q, F):
    """Which share of a convex outline has something over it: outlines round air help nobody."""
    G = np.stack(np.meshgrid(*[np.arange(Q[:, i].min(), Q[:, i].max(), .07) for i in (0, 1)]), -1).reshape(-1, 2)
    cross = lambda a, b, p: (b[..., 0] - a[..., 0]) * (p[..., 1] - a[..., 1]) - (b[..., 1] - a[..., 1]) * (p[..., 0] - a[..., 0])
    s = np.stack([cross(Q[i], Q[(i + 1) % len(Q)], G) for i in range(len(Q))])
    G = G[(s >= 0).all(0) | (s <= 0).all(0)]
    s = np.stack([cross(F[:, i][:, None], F[:, (i + 1) % 3][:, None], G[None]) for i in range(3)])
    return ((s >= 0).all(0) | (s <= 0).all(0)).any(0).mean() if len(G) else 0


def looks():
    """Where one stands to look at each work: before it, on the side of the walk (as in tools/keys/blocked.ts)."""
    a, b = (np.concatenate([np.asarray(l, float)[k] for l in plan()["routes"]["voice"]]) for k in (slice(None, -1), slice(1, None)))
    out = []
    for q in plan()["stands"]:
        if q["level"] == "voice":
            p, d = np.array([q["x"], q["z"]]), q["r"] + 1.2
            t = np.clip(((p - a) * (b - a)).sum(1) / np.maximum(((b - a) ** 2).sum(1), 1e-9), 0, 1)
            w = a + (b - a) * t[:, None]
            n = np.linalg.norm(w - p, axis=1)
            i = int(np.argmin(n))
            out.append(w[i] if n[i] <= d else p + (w[i] - p) / n[i] * d)
    return out


HELD = []  # what stands of each sheaf: side, number, points of its surface


def blocked():
    """Outlines on the floor of what the sheaves take of it below 2.1 m: nobody walks there. The mouths and the figures' bases have their own circles in the plan."""
    here = [q for q in plan()["stands"] if q["level"] == "voice"]
    free = [f"voice-{side}-{no}" for side, q in SHEAVES.items() for *_, sheaf in q for kind, _, _, no in sheaf if kind is H.bearer]
    out, look, mix = [], looks(), np.random.default_rng(1).dirichlet((1, 1, 1), 12)
    for side, name, F in HELD:
        F = F * [-1 if side == "west" else 1, 1, 1]
        F = F[(F[..., 1].max(1) > Y + .05) & (F[..., 1].min(1) < Y + 2.1)]
        P = np.r_[F.reshape(-1, 3), np.einsum("kj,tjc->tkc", mix, F).reshape(-1, 3)]
        P = P[(P[:, 1] > Y + .05) & (P[:, 1] < Y + 2.1)][:, [0, 2]]
        for q in here:
            P = P[np.hypot(P[:, 0] - q["x"], P[:, 1] - q["z"]) > q["r"] + (.75 if q["id"] in free else .35)]
        if len(P) < 20:
            continue
        way = np.linalg.svd(P - P.mean(0), full_matrices=False)[2][0]  # cut across in three, so that an outline lies close round what it holds
        k = (P - P.mean(0)) @ way
        cut = np.linspace(k.min(), k.max(), 4)
        for a, b in zip(cut, cut[1:]):
            Q = P[(k >= a) & (k <= b)]
            if len(Q) < 20 or np.linalg.matrix_rank(Q - Q[0], tol=.02) < 2:
                continue
            Q = Q[ConvexHull(Q).vertices]
            for q in look:  # where one stands to see a work the floor stays free: the outline is cut off straight before it
                m = Q.mean(0)
                d = unit(q - m)
                e = float((q - m) @ d) - .32
                if np.any((Q - m) @ d > e) and ConvexHull(np.r_[Q, q[None] - d * .30]).volume < ConvexHull(Q).volume * 1.001:
                    Q = clip(Q, m + d * e, d)
            if len(Q) > 2 and ConvexHull(Q).volume > .25 and full(Q, F[..., [0, 2]]) > (.36 if (name, side) == ("horns 1", "west") else .32):  # there the thin end holds too little
                out.append({"what": f"{name}, {side}", "floor": round(Y, 2), "high": 2.1, "poly": [[round(float(v), 3) for v in p] for p in Q]})
    out.append({"what": "the large bell on the open floor, east", "floor": round(Y, 2), "high": 2.1, "poly": [[round(float(p[0]), 3), round(float(p[2]), 3)] for p in groups.voice_outline(sys.modules[__name__])]})
    return out


def leaf_afar(q):
    """A leaf seen from outside: four triangles instead of twelve, from its own corners, so that light, picture and wave still fit."""
    P, N, T, L, I = q
    k = np.array([0, 2, 4, 7, 8, 10, 12, 15])
    return P[k], N[k], T[k], L[k], np.array([[2, 1, 0], [3, 2, 0], [4, 5, 6], [4, 6, 7]])


def export():
    HELD.clear()
    R = room()
    shades = [{"at": r3(l["at"]), "radius": round(l["size"] / .27, 3)} for l in R.lamps if l["kind"] == "lamp"]  # globes under a shade, for whoever packs the panoramas
    R.export(skins.table("voice"), more=wave, near=("v-throat", "v-horn", "v-tube", "v-draw", "v-deep", "v-cone", "v-garland", "v-brass", "v-bronze", "v-gold", "v-line", "v-boss", "v-bell", "v-pale"), far=("stay", "lamp", "ferrule", "set_in", "put", "lobes", "bands", "walled", "nailed", "set_in", "based", "placed"), few={"v-leaf": leaf_afar}, middle=(lambda who: (.0035, 50) if who in groups.FINE else (.007, 75), 6, 18, {"east-30": 4.5, "east-31": 4}), coarse=lambda who: (.036, 180) if who in ("drum", "gong", "reed") else (.029, 180), covers=["voice-hall-north", "voice-hall-south", "voice-east", "voice-west"], captures=CAPTURES, shades=shades, blocked=blocked(), hull=HULL,
                  shots=[dict(name=k, eye=r3(e), at=r3(a), fov=f) for k, (e, a, f) in SHOTS.items()])


if __name__ == "__main__":
    export()
