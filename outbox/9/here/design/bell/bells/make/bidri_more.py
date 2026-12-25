import json
import math
import sys

import numpy as np
from PIL import Image

from form import Facets
from kit import BELLS, KITE, LOTUS, ROUND, Sheet, bez, draw_leaf, flower, heights, petal, poppy, raster, ribbon, turn

F = Facets("bidri")
OUT = BELLS / "skins/bidri"
K = np.stack([np.cos(np.linspace(0, 2 * np.pi, 33)[:-1]), np.sin(np.linspace(0, 2 * np.pi, 33)[:-1])], 1)
circle = lambda r, n=361: r * np.stack([np.sin(np.linspace(0, 2 * np.pi, n)), np.cos(np.linspace(0, 2 * np.pi, n))], 1)
ray = lambda a: np.array([math.sin(a), math.cos(a)])


def star_lamp(A, B, c, R):
    A.poly(K * (R * 1.16) + c, "k")
    A.line(circle(R, 65) + c, R * .13, "s", tag=170)
    A.line(circle(R * .82, 65) + c, R * .035, "b", tag=170)
    q = np.array([((R * .66 if i % 2 == 0 else R * .27) * math.sin(i * math.pi / 8), (R * .66 if i % 2 == 0 else R * .27) * math.cos(i * math.pi / 8)) for i in range(16)]) + c
    A.line(np.r_[q, q[:1]], R * .09, "s", tag=200)
    A.poly(q, "k")
    B.poly(q, "s", tag=255)
    for i in range(8):
        d = K[::3] * R * .052 + c + ray((i + .5) * math.pi / 4) * R * .66
        A.poly(d, "k")
        B.poly(d, "s", tag=255)
    A.mark(K * (R * 1.25) + c)


FLOOR = 12.5


def floor():
    px = FLOOR / 4096
    s, B = Sheet(-12.5, -12.5, 25.0, 25.0, px, 5), Sheet(-12.5, -12.5, 25.0, 25.0, px, 6)
    rng = np.random.default_rng(9)
    octo = lambda r: np.array([r * ray(math.radians(F.az) + k * math.pi / 4) for k in range(9)])
    for r, w in ((11.55, .030), (11.42, .012), (10.55, .012), (10.42, .030)):
        s.line(octo(r), w, "s", mark=True)
    turns = rng.uniform(0, 6, 64)
    for k in range(8):
        a, b = octo(10.985)[k], octo(10.985)[k + 1]
        d = (b - a) / np.linalg.norm(b - a)
        nn = np.array([-d[1], d[0]])
        L = np.linalg.norm(b - a) - .55
        a = a + d * .275
        n = 9
        x = np.linspace(0, L, 500)
        wave = lambda q: .17 * np.sin(q / L * n * 2 * np.pi)
        s.poly(ribbon(a + d * x[:, None] + nn * wave(x)[:, None], .026, .026), "s")
        for i in range(2 * n):
            c = (i + .5) * L / n / 2
            up = 1 if i % 2 else -1
            p = a + d * c + nn * up * .05
            s.poly(K * .205 + p, "k")
            flower(s, p, .19, n=8, m=.1 if i % 4 < 2 else .42, rot=turns[i] - math.radians(k * 45), rows=2, heart=.6, veins=False)
            q = c + L / n / 4
            t = math.atan2(.17 * n * 2 * np.pi / L * math.cos(q / L * n * 2 * np.pi), 1) + math.atan2(d[1], d[0])
            for e in (1, -1):
                draw_leaf(s, a + d * q + nn * float(wave(q)), t + e * .85, .23, -e * .8, .27, 3, need=.80)
                draw_leaf(s, a + d * q + nn * float(wave(q)), t + math.pi - e * .85, .20, e * .8, .27, 3, need=.80)
        s.poly(K * .16 + octo(10.985)[k], "s")
        s.poly(K * .11 + octo(10.985)[k], "k")
        s.poly(K * .07 + octo(10.985)[k], "b")
    a0 = math.radians(F.az)
    long = 8.36
    for i in range(32):
        a = a0 + (i + .5) * math.pi / 16
        s.line([ray(a) * 1.5, ray(a) * 8.0], .011, "s")
        s.poly(K[::2] * .045 + ray(a) * 8.12, "s")
    for n, off, L, w, at in ((8, .5, 6.4, .74, 3.1), (8, 0, long, 1.42, 3.6)):
        for i in range(n):
            a = a0 + (i + off) * 2 * math.pi / n
            u, v = ray(a), np.array([math.cos(a), -math.sin(a)])
            b0 = 1.0
            side = lambda d: w / 2 * ((d - b0) / (at - b0) if d < at else (L - d) / (L - at))
            tip, base, l, r = u * L, u * b0, u * at - v * w / 2, u * at + v * w / 2
            s.poly([tip + u * .12, l - v * .034, base, r + v * .034], "k")
            cuts = [b0 + .02]
            while cuts[-1] < L - .25:
                d = cuts[-1]
                cuts.append(at if d < at - .2 and d + .46 > at - .2 else d + .46)
            cuts[-1] = L
            g = .0045
            for d0, d1 in zip(cuts[:-1], cuts[1:]):
                q = [u * (d0 + g) - v * g, u * (d1 - g) - v * g, u * (d1 - g) - v * max(g, side(d1) - g), u * (d0 + g) - v * max(g, side(d0) - g)]
                s.poly(q, "s")
                for d, e in ((d0 + .035, .3), (d0 + .035, .75), (d1 - .035, .3), (d1 - .035, .75)):
                    if side(d) > .12:
                        s.poly(K[::4] * .005 + u * d - v * side(d) * e, "k")
            s.line([base + v * .012, r - v * .014, tip + v * .006], .026, "s", tag=120)
            s.line([base + v * .010, tip + v * .008], .016, "s", tag=140)
            d = 1.75
            while d < L - .5:
                k = side(d) - .05
                if k > .03:
                    z = min(.21, .34 * k + .055)
                    q = u * d + v * (side(d) * .5 + .006)
                    if k > .16:
                        flower(s, q, min(.115, k * .33), 8, .1, rot=a, rows=2, heart=.6, veins=False)
                        for e in (-1, 1):
                            draw_leaf(s, q + u * e * min(.12, k * .36), math.atan2(u[1], u[0]) + (0 if e > 0 else math.pi) + e * .5, z * .95, -e * 1.0, .28, 3, need=-1)
                    else:
                        s.poly(turn(petal(z, min(.045, k * .36), LOTUS), -a, q - u * z / 2), "s")
                    d += z * 2.1 if k > .16 else z * 1.35
                else:
                    d += .1
            if off:
                for d, R in ((2.55, .165), (3.35, .20), (4.15, .165), (4.90, .115), (5.55, .070)):
                    star_lamp(s, B, u * d, R)
    for r, w in ((8.52, .014), (8.48, .006), (8.96, .024), (2.28, .012), (1.9, .02)):
        s.line(circle(r), w, "s")
    s.mark(np.r_[circle(9.0), circle(8.45)[::-1]])
    for i in range(48):
        a = a0 + (i + .5) * math.pi / 24
        star_lamp(s, B, ray(a) * 8.74, .135)
        m = a0 + i * math.pi / 24
        c, d = ray(m) * 8.74, np.array([math.cos(m), -math.sin(m)])
        flower(s, c, .10, 8, .1, rot=-m, rows=2, heart=.6, veins=False)
        for e in (-1, 1):
            for g in (-1, 1):
                draw_leaf(s, c + d * e * .115, math.atan2(*(d * e)[::-1]) + g * .42, .25, -g * .8, .26, 3, need=-1)
    for k in range(8):
        for e in (-1, 1):
            star_lamp(s, B, ray(a0 + (k + .5) * math.pi / 4 + e * math.radians(15.8)) * 9.56, .16)
    n = 0
    for _ in range(2600):
        p = rng.uniform(.10, 9.95, 2)
        r = float(np.hypot(*p))
        size = min(float(np.exp(rng.normal(-3.75, .55))), .10)
        i, j = int((p[1] + 12.5) / s.cell), int((p[0] + 12.5) / s.cell)
        k = int(size / s.cell) + 5
        if r < 2.4 or r > 9.95 or min(p) < size + .03 or np.asarray(s.occ.crop((j - k, i - k, j + k, i + k))).any():
            continue
        n += 1
        if size > .04:
            flower(s, p, size, 8, 1.0, rot=rng.uniform(0, 1))
        else:
            s.poly(K[::4] * size * .42 + p, "s")
            s.mark(K[::4] * size * 1.3 + p)
    w = (0, 0, FLOOR, FLOOR)
    (OUT / "floor.svg").write_text(s.svg(w), encoding="utf-8")
    (OUT / "floorglow.svg").write_text(B.svg(w), encoding="utf-8")
    return ("floor", (4096, 4096), px), ("floorglow", (4096, 4096), px)


def rosette():
    px, W = 1.36 / 1024, 1.36
    s = Sheet(-W / 2, -W / 2, W, W, px, 15)
    s.cell = .002
    for r, w in ((.632, .020), (.592, .007), (.330, .010)):
        s.line(circle(r, 121), w, "s", tag=170)
    for i in range(24):
        a = i * math.pi / 12
        s.poly(turn(petal(.215, .072, LOTUS), -a, ray(a) * .358), "s")
        s.poly(turn(petal(.125, .030, LOTUS), -a, ray(a) * .385), "k")
        s.poly(turn(petal(.095, .017, LOTUS), -a, ray(a) * .398), "b", mark=False)
        s.poly(K[::3] * .0085 + ray(a + math.pi / 24) * .560, "s")
    (OUT / "rosette.svg").write_text(s.svg(), encoding="utf-8")
    return "rosette", s.size(), px


def jali():
    px = .0015
    P = .40
    s = Sheet(0, 0, P * 4, .80, px, 6)
    for i in range(-1, 6):
        for j in range(-1, 4):
            c = np.array([(i + .5) * P, (j + .5) * P])
            for t in (0, math.pi / 4):
                q = np.array([c + P * .5 * np.array([math.cos(t + k * math.pi / 2), math.sin(t + k * math.pi / 2)]) for k in range(5)])
                s.line(q, .021, "s", tag=255)
            s.line(circle(.052, 25) + c, .017, "s", tag=255)
            for k in range(8):
                a = k * math.pi / 4
                s.line([c + .052 * ray(a), c + .150 * ray(a)], .012, "s", tag=255)
    (OUT / "jali.svg").write_text(s.svg(), encoding="utf-8")
    return "jali", s.size(), px


def lantern():
    px = .0015
    W, H = 7.2, 3.3
    A, B = Sheet(0, 0, W, H, px, 7), Sheet(0, 0, W, H, px, 8)
    P = W / 8
    from scipy.interpolate import PchipInterpolator
    wide = PchipInterpolator([0, .5, 1.1, 1.65, 2.2, 2.8, 3.3], [.40, .62, .92, 1.0, .92, .66, .42])

    def cut(q, w=.014, tag=200):
        A.line(q[list(range(len(q))) + [0]], w * 2, "s", tag=tag)
        A.poly(q, "k")
        B.poly(q, "s", tag=255)

    def star(c, r, w=.013, sq=1.0):
        q = []
        for i in range(16):
            a = i * math.pi / 8
            q.append((c[0] + (r if i % 2 == 0 else r * .50) * math.sin(a) * sq, c[1] + (r if i % 2 == 0 else r * .50) * math.cos(a)))
        cut(np.array(q), w)

    for i in range(-1, 9):
        x0 = (i + .5) * P
        for y, r in ((1.65, .195), (1.16, .098), (2.14, .098), (.80, .072), (2.50, .072), (.52, .050), (2.78, .050), (.30, .034), (3.00, .034)):
            star((x0, y), r, .013 if r > .06 else .009)
        for y, xs, r in ((1.65, (.315,), .060), (1.40, (.215,), .052), (1.90, (.215,), .052), (1.12, (.205,), .048), (2.18, (.205,), .048), (.92, (.165,), .036), (2.38, (.165,), .036), (.66, (.125,), .030), (2.64, (.125,), .030)):
            for x in xs:
                for e in (-1, 1):
                    star((x0 + e * x * float(wide(y)) ** .4, y), r, .008)
        for y in (1.40, 1.90, 1.27, 2.03):
            for e in (-1, 1):
                up = 1 if y > 1.65 else -1
                cut(turn(petal(.115, .024, LOTUS), -e * .55 * up + (0 if up > 0 else math.pi), (x0 + e * (.045 if abs(y - 1.65) > .3 else .335), y - up * .03)), .006, 170)
        s = np.linspace(.06, 3.24, 80)
        for e in (-1, 1):
            A.line(np.stack([x0 + e * (P / 2 - .028) * np.ones(80), s], 1), .012, "s", tag=220)
        for y in np.arange(.10, 3.25, .062):
            A.poly(K[::3] * .010 + (x0 + P / 2, y), "s", tag=230)
    (OUT / "lantern.svg").write_text(A.svg(), encoding="utf-8")
    (OUT / "holes.svg").write_text(B.svg(), encoding="utf-8")
    return ("lantern", A.size(), px), ("holes", B.size(), px)


def diaper():
    px = .0004
    P, H = .20, .28
    s = Sheet(0, 0, P * 2, H * 2, px, 12)
    s.cell = .001
    for i in range(-1, 4):
        for j in range(-1, 6):
            c = np.array([(i + (.5 if j % 2 else 0)) * P, j * H / 2])
            t = np.linspace(0, 1, 40)
            for e in (-1, 1):
                x = c[0] + e * P / 2 * (.5 - .5 * np.cos(np.pi * t))
                s.line(np.stack([x, c[1] - H / 2 + t * H / 2 + H / 2 * 0], 1), .0042, "s", tag=200)
            for e in (-1, 1):
                x = c[0] + e * P / 2 * (.5 + .5 * np.cos(np.pi * t))
                s.line(np.stack([x, c[1] + t * H / 2], 1), .0042, "s", tag=200)
    for i in range(-1, 4):
        for j in range(-1, 6):
            c = np.array([(i + (.5 if j % 2 else 0)) * P, j * H / 2])
            f = c + (0, .020)
            s.line(bez(c - (0, .085), c - (.006, .05), c + (.004, -.02), f), .0046, "s")
            for e in (-1, 1):
                for y, L, a in ((-.070, .052, .75), (-.045, .040, .95)):
                    draw_leaf(s, c + (0, y), math.pi / 2 - e * a, L, e * .7, .30, 3, need=-1)
            flower(s, f, .040, n=8 if (i + j) % 2 else 6, m=.1 if (i + j) % 2 else .42, rot=.2, rows=2, heart=.7, veins=False)
            s.poly(K[::3] * .006 + c + (0, .092), "b")
    (OUT / "diaper.svg").write_text(s.svg(), encoding="utf-8")
    return "diaper", s.size(), px


def vines():
    px, W, H = .0004, .20, .56
    s = Sheet(0, 0, .4, H, px, 13)
    s.cell = .001
    for i in range(-1, 3):
        x0 = (i + .5) * W
        e0 = 1 if i % 2 else -1
        y = np.linspace(-.02, H + .02, 200)
        w = lambda v: x0 + e0 * .040 * np.sin(2 * np.pi * v / .28)
        s.poly(ribbon(np.stack([w(y), y], 1), .0062, .0062), "s", tag=200)
        for j in range(-1, 5):
            for h in (0, 1):
                v = j * .28 + .07 + h * .14
                e = e0 * (1 if h == 0 else -1)
                c = np.array([x0 - e * .030, v])
                p = np.array([w(v - .075), v - .075])
                s.poly(ribbon(bez(p, p + (-e * .012, .03), c + (e * .02, -.05), c, 16), .0046, .0034), "s", tag=200)
                flower(s, c, .036, n=8 if h else 5, m=.05, rot=.3 * j, rows=2, heart=.8, veins=False)
                for d, L, a in ((-.045, .050, .8), (.012, .044, 1.0), (.050, .036, .8)):
                    draw_leaf(s, (float(w(v + d)), v + d), math.pi / 2 - e * a, L, e * .8, .30, 3, need=-1)
        s.line([(i * W, 0), (i * W, H)], .0036, "s", tag=180)
        for j in range(20):
            s.poly(K[::3] * .0042 + (i * W + .008, (j + .5) * H / 20), "b")
            s.poly(K[::3] * .0042 + (i * W - .008, (j + .5) * H / 20), "b")
    (OUT / "vines.svg").write_text(s.svg(), encoding="utf-8")
    return "vines", s.size(), px


def sprays():
    px, W, H = .0004, .1333333, .28
    s = Sheet(0, 0, .4, .56, px, 14)
    s.cell = .001
    for i in range(-1, 4):
        for j in range(-1, 3):
            c = np.array([(i + .5) * W, j * H + .02])
            s.poly(ribbon(np.stack([np.full(20, c[0]), np.linspace(c[1], c[1] + .17, 20)], 1), .0060, .0040), "s", tag=200)
            for e in (-1, 1):
                for h, L, a in ((.004, .070, .80), (.038, .056, .92), (.078, .046, .95), (.112, .034, .95)):
                    draw_leaf(s, c + (0, h), math.pi / 2 - e * a, L, e * .9, .27, 4, need=-1)
            poppy(s, c + (0, .160), math.pi / 2, .066, n=5, open_=1.05)
            s.poly(K[::3] * .0075 + c + (0, .244), "b")
            for e in (-1, 1):
                s.poly(turn(petal(.030, .012, LOTUS), e * 1.2, c + (e * .010, .244)), "s")
    for i in range(0, 4):
        s.line([(i * W, 0), (i * W, .56)], .0050, "s", tag=180)
    (OUT / "sprays.svg").write_text(s.svg(), encoding="utf-8")
    return "sprays", s.size(), px


def trim():
    px = .001
    s = Sheet(0, 0, 1.2, .16, px, 11)
    s.line([(0, .012), (1.2, .012)], .010, "s")
    s.line([(0, .148), (1.2, .148)], .010, "s")
    for i in range(12):
        s.poly(turn(petal(.098, .040, LOTUS), 0, ((i + .5) * .1, .030)), "s")
        s.poly(turn(petal(.058, .016, LOTUS), 0, ((i + .5) * .1, .038)), "b", mark=False)
        s.poly(K[::3] * .008 + (i * .1, .110), "s")
    s.poly(K[::3] * .008 + (1.2, .110), "s")
    (OUT / "trim.svg").write_text(s.svg(), encoding="utf-8")
    return "trim", s.size(), px


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    want = sys.argv[1:] or ["floor", "rosette", "jali", "lantern", "diaper", "vines", "sprays", "trim"]
    q = []
    for w in want:
        r = globals()[w]()
        q += list(r) if isinstance(r[0], tuple) else [r]
    raster([[str(OUT / f"{n}.svg"), str(OUT / f"{n}.raw")] for n, _, _ in q])
    for n, (w, h), px in q:
        a = np.fromfile(OUT / f"{n}.raw", np.uint8).reshape(h, w, 3)
        (OUT / f"{n}.raw").unlink()
        if n in ("jali", "holes", "floorglow"):
            Image.fromarray(a[..., 0]).save(OUT / f"{n}.png")
        else:
            Image.fromarray(np.dstack([a, (heights(a, px, .004 if px > .0006 else .0012) * 255).round().astype(np.uint8)]), "RGBA").save(OUT / f"{n}.png", compress_level=1)
        print(n, w, h, "silver", round(float((a[..., 0] > 127).mean()), 3), flush=True)
