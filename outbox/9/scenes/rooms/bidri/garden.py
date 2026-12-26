"""The drawings of the Bidri Bell: poppies, irises and vines on long stems as on Bidri vessels, chevrons as on the pandan in the middle, and on the dome the same garden turning into stars."""
import math

import numpy as np

from kit import DISC, LOTUS, Sheet, bez, bud, draw_leaf, flower, grape, iris, petal, poppy, tendril, turn, vineleaf

TAU = 2 * math.pi
K = np.stack([np.cos(np.linspace(0, TAU, 17)[:-1]), np.sin(np.linspace(0, TAU, 17)[:-1])], 1)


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


def bed(k, wide, high):
    """The back of the stroke: a low border of chevrons and above it single plants with quiet black between them."""
    s = Sheet(0, 0, wide, high, .00075, 20 + k)
    s.nib = .8
    rng = np.random.default_rng(70 + k)
    for y, w in ((.060, .0050), (.138, .0050), (.150, .0018)):
        s.poly(np.array([(-.1, y - w / 2), (wide + .1, y - w / 2), (wide + .1, y + w / 2), (-.1, y + w / 2)]), "s", tag=90)
    zigzag(s, .078, wide / 36, .040, .0105)
    zigzag(s, .091, wide / 36, .034, .0022)
    kinds = (["poppy", "bud", "iris", "vine", "poppy", "rose", "iris", "bud", "vine"], ["iris", "poppy", "bud", "rose", "poppy", "vine", "bud", "iris", "poppy"])[k]
    tall = (.76, .47, .84, .68, .56, .80, .52, .66, .82)
    n = len(kinds)
    for i, q in enumerate(kinds):
        x = (i + .5) * wide / n + rng.uniform(-.035, .035)
        plant(s, x, .152, tall[(i * 4 + 3 * k) % n], q, (.155, .145, .165)[i % 3], rng, rng.uniform(-.07, .07), 5)
    for i in range(400):
        x, y = rng.uniform(.03, wide - .03), rng.uniform(.18, .93)
        if y > .30 + .55 * rng.random():
            continue
        r = float(rng.choice([.021, .015, .011]))
        if s.free(K * r * 1.7 + (x, y)) < .999:
            continue
        if r > .012:
            small(s, x, y, r, rng)
        else:
            s.poly(K * r * .32 + (x, y), "s")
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
    """One of eight sides: tall plants from the rim up, thinner and thinner, and between and above them flowers that turn into stars."""
    s = Sheet(-wide / 2, 0, wide, high, wide / 2048, 40 + k)
    s.nib = 2.2
    rng = np.random.default_rng(500 + k)
    v = np.linspace(-.2, high + .2, 90)
    for e in (-1, 1):
        s.mark(np.concatenate([np.stack([e * half(v), v], 1), [[e * wide, high + .2], [e * wide, -.2]]]))
    for y, w in ((.10, .016), (.36, .016)):
        s.poly(np.array([(-half(y), y - w / 2), (half(y), y - w / 2), (half(y), y + w / 2), (-half(y), y + w / 2)]), "s", tag=90)
    zigzag(s, .15, wide / 26, .145, .036, -wide / 2, wide / 2)
    n = 11
    order = rng.permutation(n)
    kinds = ["poppy", "iris", "vine", "poppy", "bud", "rose", "iris", "poppy", "vine", "bud", "iris"]
    for i in range(n):
        x = -wide / 2 + (i + .5) * wide / n + rng.uniform(-.08, .08)
        t = order[i] / (n - 1)
        big = .30 + .20 * (1 - abs(t - .5))
        plant(s, x, .40, .75 + 2.6 * t ** 1.3, kinds[(i + 3 * k) % n], big, rng, rng.uniform(-.25, .25), 5)
    m = 0
    for i in range(9000):
        y = .55 + (high - .9) * rng.random() ** 1.25
        x = rng.uniform(-1, 1) * float(half(y))
        f = min(1, max(0, (y - 1.2) / 4.2))
        if rng.random() > np.interp(y, [.5, 2.5, 5, high], [.75, .55, .22, .10]):
            continue
        r = float(np.clip(np.exp(rng.normal(math.log(np.interp(y, [.5, 3, 7, high], [.085, .075, .045, .030])), .42)), .014, .17))
        if s.free(K * r * 1.9 + (x, y)) < .999:
            continue
        if r > .045:
            flower(s, (x, y), r, 8, f, rot=math.pi / 2 + rng.uniform(-.1, .1), heartmetal="s", veins=False)
        else:
            s.poly(DISC[::2] * r * .40 + (x, y), "s")
        s.mark(K * r * 1.5 + (x, y))
        m += 1
    return s
