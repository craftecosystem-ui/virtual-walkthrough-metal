"""The great instrument of the southern hall, a sphere of rings (gola-yantra) as wide as a tall man's reach and more, and the northern sky in brass studs on the wall behind it.
Right in form after the pages in sources.md; no copy of any one piece."""
import json
import math
from pathlib import Path

import numpy as np

import yantra
from ring import pt, unit

D = np.radians
X, Y, Z = np.eye(3)
AT, HIGH, WIDE = (0.0, 14.9), 1.40, 1.30              # where it stands; its middle over the floor; half its breadth
PLINTH = .16


def sphere(R, floor):
    """Fixed: the horizon, level, and the meridian, upright in it. Within them, on the axis that points to the pole, the turning part: equator, tropics, polar circles, the two colures and the leaning ecliptic with its 27 parts."""
    at = np.array([AT[0], floor, AT[1]])
    R.turned("block", [(.80, 0), (.80, PLINTH - .012), (.788, PLINTH)], at, 64, dens=1.4)
    R.turned("top", [(.788, PLINTH), (0, PLINTH)], at, 64, dens=1.0, flat=True)
    S = yantra.Seat(R, at, Z, dens=1.8)
    c = np.array([0, HIGH, 0])
    S.arc("brass", c, Z, X, 1.150, WIDE, .024, face="great", n=96)
    S.arc("brass", c, Y, Z, 1.070, 1.144, .022, face="great", back="great", n=96)
    for k in range(4):                                # four bent legs under the horizon
        g = D(45 + 90 * k)
        out = math.sin(g) * X + math.cos(g) * Z
        s = np.linspace(0, 1, 6)
        r = np.interp(np.linspace(0, 1, 19), s, (1.235, 1.225, 1.09, .82, .60, .58))
        y = np.interp(np.linspace(0, 1, 19), s, (HIGH - .012, 1.16, .84, .56, .34, PLINTH))
        for _ in range(3):
            r[1:-1], y[1:-1] = (r[:-2] + 2 * r[1:-1] + r[2:]) / 4, (y[:-2] + 2 * y[1:-1] + y[2:]) / 4
        w = np.interp(np.linspace(0, 1, 19), (0, .06, .12, .5, .88, 1), (.036, .026, .020, .027, .020, .030))
        S.tube("cast", out * r[:, None] + Y * y[:, None], w, 10)
        S.turned("brass", [(.055, 0), (.055, .010), (.040, .022), (.026, .030)], out * .58 + Y * PLINTH, n=20)
    S.turned("cast", [(.625, 0), (.625, .010), (.620, .014), (.540, .014), (.535, .010), (.535, 0)], (0, PLINTH, 0), n=72)
    S.turned("cast", [(.100, 0), (.100, .016), (.060, .034), (.045, .070), (.060, HIGH - 1.144 - PLINTH + .020), (0, HIGH - 1.144 - PLINTH + .020)], (0, PLINTH, 0), n=28)

    pole = np.array([0, math.sin(D(yantra.JAIPUR)), -math.cos(D(yantra.JAIPUR))])
    q = np.cross(pole, X)
    e = lambda ra: math.cos(D(ra + 28)) * X + math.sin(D(ra + 28)) * q         # turned a little, so that no ring hides behind the meridian
    r0, r1 = 1.027, 1.041
    S.tube("steel", [c - pole * 1.115, c + pole * 1.115], .009, 10)
    for s in (-1, 1):
        S.turned("brass", [(.030, 0), (.030, .012), (.016, .020), (.013, .050), (0, .056)], c + pole * s * 1.142, pole * s, n=20)
    S.arc("brass", c, e(0), e(90), r0, r1, .050, outer="great", n=96)
    for dec, w, n in ((yantra.TILT, .034, 96), (-yantra.TILT, .034, 96), (90 - yantra.TILT, .026, 56), (yantra.TILT - 90, .026, 56)):
        k = math.cos(D(dec))
        S.arc("brass", c + pole * 1.034 * math.sin(D(dec)), e(0), e(90), 1.034 * k - .007, 1.034 * k + .007, w, n=n)
    for ra in (0, 90):
        S.arc("brass", c, pole, e(ra), r0 + .003, r1 + .003, .036, n=96)
    lean = math.cos(D(yantra.TILT)) * e(90) + math.sin(D(yantra.TILT)) * pole
    S.arc("brass", c, e(0), lean, r0 - .004, r1 - .003, .110, outer="great", n=108)
    up = np.cross(e(0), lean)
    for i in range(27):                               # the ecliptic in 27 equal parts of 13 degrees 20 minutes, a stud at each
        a = D(360 * i / 27)
        d = math.cos(a) * e(0) + math.sin(a) * lean
        S.turned("star", [(.0125, 0), (.0100, .0035), (0, .0050)], c + d * (r1 - .003) - up * .020, d, n=10)
    b = np.linspace(-math.pi / 2, math.pi / 2, 17)
    S.turned("cast", np.stack([.115 * np.cos(b), .115 * np.sin(b)], 1), c, pole, n=32)
    S.turned("brass", [(.1165, -.006), (.1185, -.004), (.1185, .004), (.1165, .006)], c, pole, n=40)
    return c + at


NORTH = json.loads((Path(__file__).resolve().parent / "north.json").read_text(encoding="utf-8"))["stars"]
STEP, POLE, ABOVE = .045, 5.55, 188.0                 # metres of wall for one degree; height of the pole over the floor; the right ascension that stands right above it
FIGURES = {"UMa": "ηζεδαβγδ", "UMi": "αδεζβγηζ", "Cas": "εδγαβ", "Cep": "γβαζιγ,ιβ", "Dra": "γξνβγ,ξδεχζηθιακλ", "Cyg": "αγβ,δγε", "Lyr": "αζβγδζ", "Boo": "αεδβγρα", "CrB": "θβαγδε", "Per": "ηγαδεζ,ακβ", "Aur": "αβθια", "And": "αδβγ", "Her": "πηζεπ", "Leo": "εμζγηα", "Tri": "αβγα"}


def night(R, floor, inner, half, vault, arch):
    """The northern sky on the wall over the gate, the pole in the middle, unrolled round the two corners: each star at its true place, the brighter the larger. half: degrees from the middle of the wall to its corner."""
    wide = math.radians(half) * inner

    def spot(x, y, out=0.0):
        """Point and normal; x to the right of one who looks at the gate."""
        d = abs(x) - wide
        if d <= 0:
            a = 180 - math.degrees(x / inner)
            return pt(inner + out, a, floor + y), pt(1, a, 0)
        s = 1 if x > 0 else -1
        n = pt(1, 180 - s * half + s * 90, 0)
        return pt(inner + d, 180 - s * half, floor + y) + n * out, n

    def lay(ra, dec):
        r, a = STEP * (90 - dec), D(ra - ABOVE)
        return r * math.sin(a), POLE + r * math.cos(a)

    def fits(x, y, m):
        d = abs(x) - wide
        return abs(d) > m + .03 and d < 7.6 and arch(x, max(0, d)) + m < y < vault(inner + max(0, d)) - floor - m - .32
    many, stars = 0, {}
    for name, ra, dec, m in NORTH:
        x, y = lay(ra, dec)
        stars.setdefault(name, (x, y))
        r = float(np.clip(.090 * 10 ** (-.125 * m), .021, .095))
        if not fits(x, y, r):
            continue
        p, n = spot(x, y)
        R.turned("star", [(r, -.002), (r * .80, r * .20), (0, r * .34)] if r > .045 else [(r, -.002), (0, r * .40)], p, 10 if r > .036 else 6, n, dens=.8, flat=True)
        many += 1
    lines = 0
    for f, runs in FIGURES.items():
        for run in runs.split(","):
            for a, b in zip(run, run[1:]):
                p, q = (np.array(stars.get(f"{f} {k}", (99, 99)), float) for k in (a, b))
                if np.hypot(*(q - p)) > 2 or np.sign(abs(p[0]) - wide) != np.sign(abs(q[0]) - wide) or abs(p[0]) > wide and p[0] * q[0] < 0:
                    continue
                way = (q - p) / np.hypot(*(q - p))
                p, q = p + way * .085, q - way * .085          # the wire stops short of the star
                if not (fits(*p, .01) and fits(*q, .01)) or (q - p) @ way < .04:
                    continue
                g = np.linspace(0, 1, max(2, int(np.hypot(*(q - p)) / .22) + 1))[:, None]
                M, side = p + (q - p) * g, np.array([-way[1], way[0]]) * .0070
                P, N = zip(*[zip(*[spot(*(v + side * s), .0025) for v in M]) for s in (-1, 1)])
                T = np.stack(np.broadcast_arrays(g[:, 0][None] * np.hypot(*(q - p)), np.array([0, .014])[:, None]), -1)
                R.add("star", np.array(P), np.array(N), T, dens=.5)
                lines += 1
    print("stars on the wall", many, "wires", lines)


def table(me, t):
    import skins
    s = skins.Tile(BIG, BIG, 1024, 48)                # five degrees: a stroke for each, a short one for the half, a long one for the fifth, all from one line at the edge
    x, y = s.x / BIG * 5, s.y / BIG
    line = np.zeros_like(x)
    for every, low, w in ((.5, .82, .030), (1, .66, .042), (5, .30, .060)):
        d = np.abs((x / every + .5) % 1 - .5) * every
        line = np.maximum(line, skins.smooth(w, w * .5, d) * (y > low))
    line = np.maximum(line, skins.smooth(.012, .006, np.abs(y - .975)))
    return s, line


BIG = yantra.GREAT
