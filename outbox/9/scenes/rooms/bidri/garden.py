"""The drawings of the Bidri Bell: poppies, irises and vines on long stems as on Bidri vessels, chevrons as on the pandan in the middle, lattice and fish scales between the gardens, and on the dome small sprigs under stars."""
import math

import numpy as np

from kit import DISC, LOTUS, Sheet, bez, bud, flower, grape, iris, petal, poppy, spine, tendril, turn, vineleaf
from ribbon import FIELD

TAU = 2 * math.pi
K = np.stack([np.cos(np.linspace(0, TAU, 17)[:-1]), np.sin(np.linspace(0, TAU, 17)[:-1])], 1)


def draw_leaf(s, p, a, L, bend=.9, wide=.24, lobes=5, bite=.30, need=.93, curl=1.0, shrink=3):
    """A leaf as a chisel cuts it: one clean outline that swells softly at every side vein, a midrib and few veins."""
    for _ in range(shrink):
        P, ang, t = spine(p, a, L, bend, 81, curl)
        w = wide * L * np.sin(np.pi * t ** .80) ** .85 * (1 - bite * (.14 + .14 * np.cos(TAU * lobes * t)))
        n = np.stack([-np.sin(ang), np.cos(ang)], 1)
        O = np.concatenate([P + n * w[:, None], (P - n * w[:, None])[::-1][1:-1]])
        if s.free(O[12:-8]) >= need:
            break
        L *= .78
    else:
        return False
    s.poly(O, "s")
    if L > .10:
        s.line(P[6:70], max(.0028, .014 * L))
    if L > .085:
        for j in range(8, 66, 9):
            k = j + 8
            for e in (1, -1):
                m = P[j] + (P[k] - P[j]) * .62 + e * n[k] * w[k] * .30
                s.line(bez(P[j], m, m, P[k] + e * n[k] * w[k] * .70, 8), max(.0012, .0065 * L) * s.nib, "e")
    return True


def calm():
    """The black behind a work: a frame of two thin lines and nothing else."""
    s = Sheet(0, 0, FIELD, 1.44, .00075, 64)
    for y, w in ((.060, .0050), (.138, .0050), (.150, .0018)):
        band(s, (-.1, y), (FIELD + .1, y), w)
    for x, e in ((0, 1), (FIELD, -1)):
        for d, w in ((.010, .0060), (.022, .0018)):
            band(s, (x + e * d, .150), (x + e * d, 1.6), w, True)
    return s


def zigzag(s, y, period, high, w, x0=None, x1=None):
    x0, x1 = s.x0 if x0 is None else x0, s.x0 + s.wide if x1 is None else x1
    n = int(round((x1 - x0) / period))
    x = x0 + np.arange(-2, 2 * n + 3) * (x1 - x0) / (2 * n)
    P = np.stack([x, y + high * (np.arange(len(x)) % 2)], 1)
    up = np.array([0, w / 2])
    s.poly(np.concatenate([P + up, (P - up)[::-1]]), "s", tag=int(s.rng.integers(40, 220)), mark=False)


def chevrons(wide=1.28, high=1.22):
    """Bands of chevrons, broad and hair-fine by turns, as on the pandan; the picture meets itself on all sides."""
    s = Sheet(0, 0, wide, high, .000625, 3)
    step = high / 8
    for i in range(-1, 9):
        y = i * step + .02
        zigzag(s, y, .16, .072, .030)
        zigzag(s, y + .034, .16, .072, .0040)
        zigzag(s, y + .046, .16, .072, .0040)
        for j in range(8):
            s.poly(turn(petal(.036, .0085, LOTUS), 0, ((j + .5) * .16, y + .078)), "s")
            s.poly(turn(petal(.036, .0085, LOTUS), math.pi, (j * .16, y + .070)), "s")
        s.poly(turn(petal(.036, .0085, LOTUS), math.pi, (wide, y + .070)), "s")
    return s


def plant(s, x, y0, high, kind, size, rng, lean=0.0, leaves=4):
    """One plant from the ground up: its flower is drawn first, so that nothing lies over it."""
    top = np.array([x + lean, y0 + high])
    P = bez((x, y0), (x + lean * .1 + .02 * high, y0 + high * .35), (x + lean * .7 - .05 * high, y0 + high * .7), top, 60)
    a = math.atan2(*(P[-1] - P[-6])[::-1])
    if kind == "poppy":
        poppy(s, P[-1] - .1 * (P[-1] - P[-5]), a, size, n=5, open_=1.12, cupmetal="s")
    elif kind == "iris":
        iris(s, P[-1], a, size * 1.18)
    elif kind == "vine":
        grape(s, P[-1], a - math.pi * .82, size * 1.05)
    elif kind == "rose":
        flower(s, P[-1] + (0, size * .4), size * .62, n=8, heart=.7, rows=2, rot=rng.uniform(0, 1), heartmetal="s")
    else:
        bud(s, P[-1], a, size, need=0)
    w = .0075 * (size / .15) ** .7
    s.strand(P, w, w * .62)
    for i, t in enumerate(np.linspace(.10, .74, leaves)):
        j = int(t * 59)
        d = P[min(59, j + 1)] - P[j]
        g = math.atan2(d[1], d[0])
        e = 1 if i % 2 else -1
        L = size * (1.75 - 1.25 * t) * rng.uniform(.9, 1.12)
        if kind == "vine" and i % 2:
            q = P[j] + size * .45 * np.array([math.cos(g + e * .9), math.sin(g + e * .9)])
            if vineleaf(s, q, g + e * .9, L * .55, need=.8):
                s.strand(bez(P[j], P[j] + (q - P[j]) * .4 + (0, .01), q, q, 10), w * .5, w * .4)
        elif kind == "iris" and i == 0:
            for f, k in ((.12, 1.15), (-.16, .95)):
                B = turn(petal(high * .62 * k, size * .085, LOTUS), -f * 1.1, (x + f * .06, y0))
                s.poly(B, "s")
                s.line(B[2:len(B) // 2 - 1] * .5 + B[::-1][2:len(B) // 2 - 1] * .5, .0012 * s.nib, "e")
        else:
            draw_leaf(s, P[j], g + e * .62, L, -e * rng.uniform(.7, 1.1), .20, 5, .30, need=.86, shrink=4)
    return P


def small(s, x, y, r, rng):
    """A small open flower of the ground, five petals and a heart."""
    a = rng.uniform(0, 1.2)
    for i in range(5):
        s.poly(turn(petal(r * .80, r * .40, LOTUS, r * .24), a + i * TAU / 5, (x, y)), "s")
    s.poly(K * r * .15 + (x, y), "s")


def heads(s, x, y0, high, lean, size, rng, more):
    """Side stems with buds, drawn before the plant they belong to."""
    top = np.array([x + lean, y0 + high])
    P = bez((x, y0), (x + lean * .1 + .02 * high, y0 + high * .35), (x + lean * .7 - .05 * high, y0 + high * .7), top, 60)
    for i in range(more):
        j, e = int(rng.uniform(20, 38)), (-1) ** i * (1 if lean < 0 else -1)
        tip = P[j] + (e * rng.uniform(.07, .12), high * rng.uniform(.16, .26))
        if s.free(K * size * .5 + tip) < .97:
            continue
        S = bez(P[j], P[j] + (e * .015, high * .10), tip - (e * .01, high * .10), tip, 24)
        bud(s, tip, math.atan2(*(S[-1] - S[-4])[::-1]), size * rng.uniform(.55, .8), need=0)
        w = .0055 * (size / .15) ** .7
        s.strand(S, w, w * .7)


# kind, place, height, size, lean, side buds
BEDS = [
    [("poppy", .20, .80, .185, .05, 1), ("bud", .43, .40, .115, -.05, 0), ("poppy", .63, .58, .140, .07, 2), ("poppy", 1.00, .90, .200, -.08, 1), ("bud", 1.20, .52, .130, .06, 1), ("poppy", 1.43, .36, .115, -.03, 0), ("poppy", 1.72, .72, .165, .10, 2), ("bud", 1.98, .84, .140, -.03, 1), ("poppy", 2.20, .46, .130, .05, 0), ("poppy", 2.55, .86, .190, -.11, 1), ("bud", 2.80, .55, .125, .04, 1)],
    [("iris", .20, .62, .150, -.03, 0), ("iris", .42, .90, .180, .05, 1), ("rose", .72, .42, .110, .04, 0), ("iris", 1.02, .74, .165, -.09, 1), ("iris", 1.20, .47, .120, .05, 0), ("bud", 1.50, .88, .135, .07, 2), ("iris", 1.80, .60, .150, -.02, 0), ("rose", 2.08, .82, .150, -.06, 1), ("iris", 2.32, .44, .115, .03, 0), ("iris", 2.60, .92, .185, -.04, 1), ("iris", 2.84, .66, .140, .03, 0)],
    [("vine", .24, .78, .175, .07, 0), ("rose", .56, .55, .130, -.04, 1), ("vine", .86, .44, .120, .06, 0), ("rose", 1.15, .88, .175, .06, 2), ("vine", 1.52, .84, .190, -.09, 0), ("poppy", 1.76, .40, .115, .04, 0), ("vine", 2.05, .62, .150, .08, 0), ("rose", 2.34, .74, .150, -.05, 1), ("vine", 2.72, .90, .185, -.06, 0), ("bud", 2.90, .38, .100, .02, 0)],
    [("poppy", .22, .48, .130, -.03, 0), ("iris", .40, .86, .165, .03, 0), ("vine", .72, .64, .150, .06, 0), ("poppy", 1.06, .92, .195, .04, 1), ("rose", 1.32, .50, .120, .05, 1), ("iris", 1.55, .70, .150, -.04, 0), ("bud", 1.80, .44, .120, .05, 1), ("poppy", 2.10, .78, .175, -.06, 2), ("vine", 2.44, .90, .180, .05, 0), ("iris", 2.68, .52, .130, -.02, 0), ("poppy", 2.88, .70, .140, -.02, 0)],
]


def band(s, a, b, w, x=False):
    """A straight line of silver across the picture, or up when `x`."""
    P = np.array([(a[0], a[1] - w / 2), (b[0], b[1] - w / 2), (b[0], b[1] + w / 2), (a[0], a[1] + w / 2)]) if not x else np.array([(a[0] - w / 2, a[1]), (a[0] + w / 2, a[1]), (b[0] + w / 2, b[1]), (b[0] - w / 2, b[1])])
    s.poly(P, "s", tag=int(s.rng.integers(60, 200)))


def waves(s, y, period, high, w):
    n = int(round(s.wide / period))
    x = np.linspace(-.05, s.wide + .05, 900)
    v = y + high / 2 * np.sin(x / (s.wide / n) * TAU)
    s.poly(np.concatenate([np.stack([x, v + w / 2], 1), np.stack([x, v - w / 2], 1)[::-1]]), "s", mark=False)


def bed(k, wide, high, holes=()):
    """One garden on the back of the stroke: its own border below, a frame at both ends, and plants that differ in height, lean and size."""
    s = Sheet(0, 0, wide, high, .00075, 20 + k)
    s.nib = 1.25
    rng = np.random.default_rng(70 + k)
    for y, w in ((.060, .0050), (.138, .0050), (.150, .0018)):
        band(s, (-.1, y), (wide + .1, y), w)
    if k % 2:
        waves(s, .099, .128, .036, .0085)
        waves(s, .099, .128, -.036, .0022)
        for i in range(int(round(wide / .064))):
            s.poly(K * .0055 + ((i + .25) * .064, .099), "s")
    else:
        zigzag(s, .078, wide / 36, .040, .0105)
        zigzag(s, .091, wide / 36, .034, .0022)
    for x, e in ((0, 1), (wide, -1)):
        for d, w in ((.012, .0060), (.062, .0045), (.071, .0016)):
            band(s, (x + e * d, .150), (x + e * d, high + .1), w, True)
        for i in range(24):
            s.poly(turn(petal(.040, .0085, LOTUS), 0, (x + e * .037, .180 + i * .052)), "s")
    for a, b in holes:
        s.mark(np.array([(a, .15), (b, .15), (b, high), (a, high)]))
    for q, x, tall, size, lean, more in BEDS[k]:
        if any(a - size * .8 < v < b + size * .8 for a, b in holes for v in (x, x + lean * .6, x + lean)):
            continue
        heads(s, x, .152, tall, lean, size, rng, more)
        plant(s, x, .152, tall, q, size, rng, lean, int(rng.integers(4, 7)))
    for i in range(700):
        x, y = rng.uniform(.10, wide - .10), rng.uniform(.18, 1.05)
        if y > .24 + .70 * rng.random() ** 1.6:
            continue
        r = float(rng.choice([.024, .016, .011, .009]))
        if s.free(K * r * 1.9 + (x, y)) < .999:
            continue
        if r > .012:
            small(s, x, y, r, rng)
        else:
            s.poly(K * r * .32 + (x, y), "s")
        s.mark(K * r * 2.3 + (x, y))
    return s


def lattice(wide=1.536, high=1.44):
    s = Sheet(0, 0, wide, high, .00075, 62)
    s.nib = 1.25
    rng = np.random.default_rng(12)
    a, b = wide / 8, high / 5
    for i in range(-1, 10):
        for j in range(-1, 12):
            c = np.array([(i + .5 * (j % 2)) * a, j * b / 2])
            D = np.array([(0, b / 2), (a / 2, 0), (0, -b / 2), (-a / 2, 0)])
            for k, w in ((.985, "s"), (.900, "k"), (.860, "s"), (.840, "k")):
                s.poly(D * k + c, w, mark=False)
            z = float(np.random.default_rng((i % 8) * 97 + (j % 10) * 13).uniform(-.22, .22))
            if (i + j // 2) % 2:
                poppy(s, c - (0, b * .13), math.pi / 2 + z, b * .235, n=5, cupmetal="s", mark=False)
            else:
                flower(s, c, a * .20, 8, .5, rot=z, heart=.6, heartmetal="s", mark=False)
            for e in (-1, 1):
                s.poly(K * .0042 + c + (e * a * .37, 0), "s", mark=False)
    return s


def scales(wide=1.536, high=1.44):
    """Fish scales, row upon row, each a piece of its own with a small leaf in it."""
    s = Sheet(0, 0, wide, high, .00075, 63)
    s.nib = 1.25
    a, b = wide / 16, high / 32
    g = np.linspace(0, TAU, 49)[:-1]
    D = np.stack([np.cos(g), np.sin(g)], 1)
    R = .49 * a
    for j in range(35, -4, -1):
        for i in range(-1, 18):
            s.poly(D * R * 1.05 + ((i + .5 * (j % 2)) * a, j * b), "k", mark=False)
        for i in range(-1, 18):
            c = np.array([(i + .5 * (j % 2)) * a, j * b])
            tag = int(np.random.default_rng((i % 16) * 131 + (j % 32) * 17).integers(8, 248))
            s.poly(D * R + c, "s", tag=tag, mark=False)
            s.poly(D * R * .78 + c, "k", mark=False)
            for t in (-.75, 0, .75):
                s.poly(turn(petal(R * .58, R * .17, LOTUS, R * .08), t, c + (0, R * .10)), "s", tag=(tag * 3 + int(60 * (t + 1))) % 240 + 8, mark=False)
    return s


def walk(wide, make):
    """The drawing that runs through all steps of the making: one vine with poppies along the strip, as broad as the strip itself. `make(u)` is the height of the strip there; heights are counted down from its upper edge."""
    high = 1.22
    s = Sheet(0, 0, wide, high, .0007, 11)
    s.nib = .8
    rng = np.random.default_rng(5)
    H = lambda u: float(make(u))
    for off, w in ((.050, .0050), (.066, .0018)):
        u = np.linspace(1.15, wide + .05, 300)
        y = high - off
        s.poly(np.concatenate([np.stack([u, 0 * u + y + w / 2], 1), np.stack([u, 0 * u + y - w / 2], 1)[::-1]]), "s", tag=90)
    mid = lambda u: high - .06 - (H(u) - .06) * (.5 - .19 * math.sin((u - 1.2) * TAU / 1.36))
    u = np.linspace(1.22, wide + .05, 420)
    V = np.array([(v, mid(v)) for v in u])
    heads, side, v = [], 1, 1.55
    while v < wide - .12:
        h = H(v)
        p = np.array([v, mid(v)])
        e = -1 if p[1] > high - h / 2 else 1
        size = .27 * min(1, h / 1.05) ** 1.1
        kind = ("poppy", "iris", "poppy", "grape", "poppy")[len(heads) % 5]
        heads.append((p, e, size, kind))
        v += .34 + .30 * h / 1.1
    w = lambda a: .0105 * min(1, H(a) / .95)
    ww = np.array([w(a) for a in u])[:, None]
    d = np.gradient(V, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    nn = np.stack([-d[:, 1], d[:, 0]], 1)
    s.mode = "wire"
    s.poly(np.concatenate([V + nn * ww / 2, (V - nn * ww / 2)[::-1]]), "s", tag=130)
    s.mode = "sheet"
    for p, e, size, kind in heads:
        # the side stem leaves the vine along its own way and turns to the free side
        j = int(np.searchsorted(u, p[0] - .55 * size))
        root, along = V[j], d[j]
        tip = p + (size * .28, e * size * .34)
        S = bez(root, root + along * size * .42, tip - (size * .10, e * size * .30), tip, 24)
        s.strand(S, w(p[0]) * .8, w(p[0]) * .6)
        a = math.atan2(*(S[-1] - S[-4])[::-1])
        if kind == "poppy":
            poppy(s, tip, a, size, n=5, cupmetal="s")
        elif kind == "iris":
            iris(s, tip, a, size * 1.12)
        else:
            grape(s, tip, a, size * 1.15)
    for i in range(8, len(u) - 6, 9):
        e = 1 if (i // 9) % 2 else -1
        g = math.atan2(d[i, 1], d[i, 0])
        L = .25 * min(1, H(u[i]) / 1.05) ** 1.1 * rng.uniform(.75, 1.1)
        if (i // 9) % 4 == 3:
            tendril(s, V[i], g + e * .5, L * 1.4, e, float(ww[i, 0]) * .5)
        else:
            draw_leaf(s, V[i], g + e * .75, L, -e * rng.uniform(.6, 1.1), .24, 5, .32, need=.90, shrink=5)
    for i in range(1600):
        x = rng.uniform(1.3, wide - .02)
        y = high - rng.uniform(.10, max(.11, H(x) - .06))
        r = .017 * min(1, H(x) / .95)
        if s.free(K * r * 1.75 + (x, y)) > .999:
            small(s, x, y, r, rng) if rng.random() < .5 else s.poly(K * r * .34 + (x, y), "s")
            s.mark(K * r * 2.2 + (x, y))
    return s


def dome(k, wide, high, half):
    """One of eight sides: a hem of small sprigs at the rim, then only stars, smaller and rarer towards the top."""
    s = Sheet(-wide / 2, 0, wide, high, wide / 2048, 40 + k)
    s.nib = 1.6
    rng = np.random.default_rng(500 + k)
    band(s, (-half(0), .10), (half(0), .10), .012)
    for i in range(34):
        x = -wide / 2 + (i + .5) * wide / 34 + rng.uniform(-.05, .05)
        plant(s, x, .16, rng.uniform(.16, .46), ("bud", "poppy", "bud", "iris")[int(rng.integers(4))], rng.uniform(.060, .090), rng, rng.uniform(-.07, .07), 3)
    for i in range(5200):
        y = .35 + (high - .6) * rng.random() ** 1.5
        x = rng.uniform(-1, 1) * (float(half(y)) - .05)
        if rng.random() > np.interp(y, [.4, 2, 5, high], [.80, .55, .32, .16]):
            continue
        r = float(np.clip(np.exp(rng.normal(math.log(np.interp(y, [.4, 3, high], [.032, .025, .018])), .40)), .011, .055))
        if s.free(K * r * 3.2 + (x, y)) < .999:
            continue
        if r > .030:
            small(s, x, y, r, rng)
        else:
            s.poly(DISC[::2] * r * .45 + (x, y), "s")
        s.mark(K * r * 3.0 + (x, y))
    return s
