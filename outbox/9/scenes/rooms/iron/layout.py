"""Where every sheet, rivet and hole of the Iron Bell lies. Used by the drawing, the shapes and the skins, so that they cannot differ.

x runs round the wall (F.along: metres at radius 1), s runs up the wall in metres from the lip, k counts the four walls; walls 2 and 3, behind the visitor, are cut alike and share one picture.
Wall 0 lies between the open seam (315 deg) and the hot seam (45 deg), wall 2 between the two doors (135, 225).
"""
import math

import numpy as np

WALL = dict(cap=6.5, cusps=(0, 90, 180, 270))
STRAP = [(-.42, 0), (-.42, .082), (-.414, .088), (-.40, .091), (-.012, .093), (.004, .100), (.010, .118), (.020, .131), (.040, .137), (.395, .133), (.413, .129), (.42, .122), (.42, 0)]
TAU = 2 * math.pi
COURSE = (0.0, 1.05, 2.42, 3.95, 5.62, 7.42, 9.62)
FACE = (8, 5, 5, 4, 4, 3, 3)
LAP, SIDE, BAND = .13, .12, .42
CORNER = (45, 135, 225, 315)
HOT, OPEN = 45, 315
SPOT = (180, 3.0)
STATE = ("white", "yellow", "orange", "red", "dull", "black")


def rng(*k):
    return np.random.default_rng(list(k))


def course(F):
    return np.r_[COURSE, F.s1]


def cuts(k, c):
    """Fractions of wall k where the sheets of course c meet; staggered, never quite even."""
    k = min(k, 2)
    n = FACE[c]
    if c and (c + k) % 2:
        e = np.r_[0, (np.arange(n) + .5) / n, 1]
    else:
        e = np.arange(n + 1) / n
    e = e.astype(float)
    e[1:-1] += rng(11, k, c).uniform(-.10, .10, len(e) - 2) / n
    return e


def wave(seed, t):
    p = rng(23, seed).uniform(0, TAU, 3)
    return .0055 * np.sin(t * 2.1 + p[0]) + .0035 * np.sin(t * 5.3 + p[1]) + .0018 * np.sin(t * 13.7 + p[2])


def low_edge(F, k, c, x):
    """Height s of the lower edge of course c, as cut by hand."""
    b = course(F)[c]
    return np.zeros_like(np.asarray(x, float)) if c == 0 else b - LAP + wave(10 * min(k, 2) + c, np.asarray(x) * F.ref)


def walls(F):
    q = F.round / 4
    return [(math.radians(-45 + 90 * k), F.along(math.radians(-45)) + q * k, q) for k in range(4)]


def heat(k, frac):
    """0 far from the hot seam, 1 on it: distance in metres at the middle radius."""
    return {0: 1 - frac, 1: frac}.get(k, np.full_like(np.asarray(frac, float), 9.0))


def seam(F):
    """The rivets on the four folded seams: corner, side, height, state."""
    out = []
    for g in CORNER:
        r = rng(31, g)
        s = .34
        while s < F.s1 + 1.2:
            for e in (-1, 1):
                t = s + (.17 if e > 0 else 0) + r.uniform(-.02, .02)
                if g == OPEN:
                    what = "hole"
                elif g == HOT:
                    u = t / F.s1
                    what = "hole" if u > .86 else STATE[int(np.clip((.86 - u) / .86 * 7.6, 0, 5))]
                else:
                    what = "black"
                out.append(dict(g=g, side=e, s=t, what=what, r=float(r.uniform(.034, .042)), turn=float(r.uniform(0, TAU)), lean=r.uniform(-.10, .10, 2).tolist()))
            s += .34
    return out


def rows(F):
    """The rivets along the laps: wall, fraction, height; in the upper laps about every third hole stays open, never in step."""
    out = []
    b = course(F)
    for k, (a0, x0, q) in enumerate(walls(F)):
        same = min(k, 2)
        for c in range(0, len(COURSE)):
            s = .13 if c == 0 else b[c] - LAP * .45
            y = float(F.y_of_s(s))
            wide = q * float(F.r(y))
            pitch = (.235, .235, .27, .29, .31, .33, .36)[c]
            n = int(round((wide - 2 * BAND - .10) / pitch))
            r = rng(41, same, c)
            gone = 2
            for i in range(n):
                m = BAND + .05 + (i + .5) * (wide - 2 * BAND - .10) / n + r.uniform(-.055, .055)
                hole = c >= 2 and r.random() < (.12 if gone < 1 else .42 if gone < 3 else .80)
                gone = 0 if hole else gone + 1
                out.append(dict(k=k, c=c, f=m / wide, s=s + r.uniform(-.010, .010), hole=hole, r=float(r.uniform(.022, .028)), turn=float(r.uniform(0, TAU)), lean=r.uniform(-.12, .12, 2).tolist()))
        for c in range(1, len(COURSE)):
            for f in cuts(k, c)[1:-1]:
                lo, hi = b[c] + .10, (b[c + 1] - LAP - .08)
                r = rng(43, same, c, int(f * 1e4))
                n = max(2, int(round((hi - lo) / .30)))
                for i in range(n):
                    s = lo + (i + .5) * (hi - lo) / n
                    wide = q * float(F.r(float(F.y_of_s(s))))
                    out.append(dict(k=k, c=c, f=f + (SIDE * .45 + r.uniform(-.008, .008)) / wide, s=s, hole=False, up=True, r=float(r.uniform(.020, .026)), turn=float(r.uniform(0, TAU)), lean=r.uniform(-.12, .12, 2).tolist()))
    return out


# The feet of the pair of candelabra, measured in the scan (middle across, lowest point, middle along, in metres): the left one ends 4 mm higher, so the pair is let down by most of that.
FEET = ((-0.115, 0.004, 0.0248), (-0.2145, 0.004, 0.066), (-0.1587, 0.0044, -0.0769), (-0.257, 0.0044, -0.0355), (0.1893, 0.0, 0.0845), (0.0926, 0.0001, 0.0284), (0.2425, 0.0004, -0.0082), (0.1505, 0.0004, -0.0641))
SINK = .0032
RINGS = (9.9,)
RINGW, PITCH = .28, .90


def feet(F):
    """The same points on the plate of stand 5: metres east and south of its middle, and the height."""
    s = next(q for q in F.stands if q["id"].endswith("-5"))
    t = math.atan2(s["x"] - F.c[0], s["z"] - F.c[1]) + math.pi
    return [(math.cos(t) * x + math.sin(t) * z, -math.sin(t) * x + math.cos(t) * z, y) for x, y, z in FEET]


TEMPER = ((0.0, (.150, .165, .185)), (.55, (.130, .185, .265)), (.95, (.070, .120, .330)), (1.25, (.150, .080, .300)), (1.50, (.260, .095, .160)), (1.75, (.360, .190, .080)), (2.15, (.500, .360, .150)), (2.70, (.420, .390, .320)), (3.40, (.200, .205, .215)))


def temper(d):
    """Colour of clean iron at d metres from the heat: grey-blue, blue, purple, brown, straw, then plain."""
    x = [p for p, _ in TEMPER]
    t = np.stack([np.interp(d, x, [c[i] for _, c in TEMPER]) for i in range(3)], -1)
    grey = t.mean(-1, keepdims=True)
    return grey + (t - grey) * .72


def reach(s, s1):
    """How far the heat went: widest where the seam is hottest, narrow where it has long been cold."""
    u = np.clip(s / s1, 0, 1.2)
    return .42 + .75 * np.exp(-((u - .70) / .26) ** 2) + .16 * u


def across(half):
    """The section of a corner strap: distance from the crease, height, and the way along the bent sheet, all in metres."""
    u, d = np.array(STRAP).T
    u = u * half
    return u, d, np.r_[0, np.cumsum(np.hypot(np.diff(u), np.diff(d)))] + .02

# Good places for the still panoramas that the metal mirrors: before the great work, before each group, inside both doors. For a bake they go into job.json as captures.
MIRRORS = [
    (13.624, 1.8, -32.89),
    (16.034, 1.8, -38.711),
    (18.88, 1.8, -31.47),
    (8.902, 1.8, -35.603),
    (7.448, 2.0, -32.093),
    (17.426, 2.0, -27.96),
]
