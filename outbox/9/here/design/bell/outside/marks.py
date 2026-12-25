import math
import sys
from pathlib import Path
import time

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from forms import *

OUTD = HERE / "skins"
SS = 3
pi = math.pi
span = lambda a, b, n: np.linspace(a, b, n)


class Pen:
    def __init__(self, w, h, px):
        self.w, self.h, self.k = w, h, px * SS
        self.size = (int(round(w * px)), int(round(h * px)))
        self.im = Image.new("L", (self.size[0] * SS, self.size[1] * SS))
        self.d = ImageDraw.Draw(self.im)
        self.o = np.eye(3)

    def go(self, P):
        P = np.atleast_2d(np.asarray(P, float))
        q = P @ self.o[:2, :2].T + self.o[:2, 2]
        return np.stack([q[:, 0] * self.k, (self.h - q[:, 1]) * self.k], 1)

    def scale(self):
        return self.k * math.sqrt(abs(np.linalg.det(self.o[:2, :2])))

    def box(self, x, y, s, turn=0.0, flip=1, sy=None):
        c, n = math.cos(turn), math.sin(turn)
        m = np.array([[c * s * flip, -n * (sy or s), 0], [n * s * flip, c * (sy or s), 0], [0, 0, 1]])
        m[:2, 2] = np.array([x, y]) - m[:2, :2] @ np.array([.5, .5])
        self.o = m
        return self

    def home(self):
        self.o = np.eye(3)
        return self

    def fill(self, P, v=255):
        self.d.polygon([tuple(q) for q in self.go(P)], fill=v)

    def disc(self, x, y, r, v=255):
        (a, b), k = self.go([x, y])[0], self.scale() * r
        self.d.ellipse([a - k, b - k, a + k, b + k], fill=v)

    def stroke(self, P, w, v=255, close=False):
        P = np.asarray(P, float)
        if close:
            P = np.vstack([P, P[:1]])
        w = np.broadcast_to(np.asarray(w, float), (len(P),))
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        step = max(1.2 / self.scale(), w.min() * .12)
        n = max(2, int(L[-1] / step) + 1)
        t = span(0, L[-1], n)
        X, Y, R = np.interp(t, L, P[:, 0]), np.interp(t, L, P[:, 1]), np.interp(t, L, w) / 2 * self.scale()
        for (a, b), r in zip(self.go(np.stack([X, Y], 1)), R):
            self.d.ellipse([a - r, b - r, a + r, b + r], fill=v)

    def ring(self, x, y, r, w, v=255, a0=0, a1=2 * pi):
        t = span(a0, a1, 90)
        self.stroke(np.stack([x + r * np.cos(t), y + r * np.sin(t)], 1), w, v)

    def done(self):
        return np.asarray(self.im.resize(self.size, Image.LANCZOS)).astype(np.float32) / 255


def drop(cx, cy, w, h, n=60, sharp=1.35):
    t = span(0, 2 * pi, n)
    return np.stack([cx + w / 2 * np.sin(t) * np.abs(np.sin(t / 2)) ** sharp, cy + h * (.5 - np.cos(t) * -.5) - h * .5 + 0 * t], 1)


def tear(cx, y0, w, h, n=40):
    t = span(0, 1, n)
    f = w / 2 * np.sin(pi * t ** .62) ** .85 * (1 - .18 * t)
    return np.vstack([np.stack([cx - f, y0 + h * t], 1), np.stack([cx + f, y0 + h * t], 1)[::-1]])


def leafy(cx, y0, w, h, n=40):
    t = span(0, 1, n)
    f = w / 2 * np.sin(pi * t ** .72) ** .8
    return np.vstack([np.stack([cx - f, y0 + h * t], 1), np.stack([cx + f, y0 + h * t], 1)[::-1]])


def flame(p):
    t = span(0, 1, 50)
    f = .27 * np.sin(pi * t ** .55) ** .9
    b = .07 * np.sin(t * 5.2)
    p.fill(np.vstack([np.stack([.5 - f + b, .08 + .86 * t], 1), np.stack([.5 + f + b, .08 + .86 * t], 1)[::-1]]))
    f = .12 * np.sin(pi * t ** .55) ** .9
    p.fill(np.vstack([np.stack([.5 - f + b * .5, .16 + .42 * t], 1), np.stack([.5 + f + b * .5, .16 + .42 * t], 1)[::-1]]), 0)


def water(p):
    p.fill(tear(.5, .1, .58, .82))
    p.stroke([[.36, .36], [.38, .28], [.45, .21]], .05, 0)


def crucible(p):
    p.fill([[.16, .60], [.84, .60], [.72, .12], [.62, .06], [.38, .06], [.28, .12]])
    p.stroke([[.10, .63], [.90, .63]], .11)
    p.stroke([[.27, .43], [.73, .43]], .045, 0)
    p.fill(tear(.5, .70, .13, .24)); p.fill(tear(.30, .72, .09, .16)); p.fill(tear(.70, .72, .09, .16))


def hammer(p):
    p.stroke([[.22, .10], [.62, .72]], .10)
    p.fill([[.36, .86], [.52, .96], [.90, .72], [.92, .60], [.76, .50], [.66, .56]])


def tongs(p):
    t = span(0, 1, 30)
    for s in (-1, 1):
        p.stroke(np.stack([.5 + s * (.26 - .62 * t + .30 * np.sin(pi * t) * t), .06 + .88 * t], 1), .085)
    p.disc(.5, .46, .085); p.disc(.5, .46, .035, 0)


def anvil(p):
    p.fill([[.04, .70], [.22, .78], [.94, .78], [.94, .62], [.70, .56], [.62, .38], [.78, .20], [.82, .10], [.18, .10], [.22, .20], [.38, .38], [.32, .54], [.14, .60]])


def coil(p):
    t = span(0, 5.2 * pi, 200)
    r = .05 + .37 * t / t[-1]
    p.stroke(np.stack([.5 + r * np.cos(t), .5 + r * np.sin(t)], 1), .075)


def sun(p):
    p.ring(.5, .5, .20, .075); p.disc(.5, .5, .075)
    for i in range(12):
        a = i * pi / 6
        c, s = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
        p.fill([.5 + c * .28 + s * .06, .5 + c * (.47 if i % 2 else .43), .5 + c * .28 - s * .06])


def moon(p):
    p.disc(.46, .5, .42); p.disc(.62, .56, .34, 0)


def star(p):
    a = np.arange(16) * pi / 8 + pi / 2
    r = np.where(np.arange(16) % 2, .20, .47)
    p.fill(np.stack([.5 + r * np.cos(a), .5 + r * np.sin(a)], 1)); p.disc(.5, .5, .09, 0)


def bell(p):
    y = span(0, 1, 30)
    f = .18 + .06 * (1 - y) + .20 * (1 - y) ** 3.2
    f = np.where(y > .86, f * np.sqrt(np.maximum(1 - ((y - .86) / .14) ** 2, 0)), f)
    p.fill(np.vstack([np.stack([.5 - f, .22 + .56 * y], 1), np.stack([.5 + f, .22 + .56 * y], 1)[::-1]]))
    p.stroke([[.10, .21], [.90, .21]], .06); p.disc(.5, .11, .065); p.ring(.5, .86, .07, .045)
    p.stroke([[.27, .36], [.73, .36]], .035, 0)


def lampsign(p):
    t = span(pi, 2 * pi, 30)
    p.fill(np.stack([.5 + .40 * np.cos(t), .42 + .22 * np.sin(t)], 1)); p.stroke([[.08, .43], [.92, .43]], .06)
    p.fill([[.42, .22], [.58, .22], [.68, .06], [.32, .06]]); p.fill(tear(.5, .50, .22, .44))


def pot(p):
    t = span(0, 1, 40)
    f = np.interp(t, [0, .06, .16, .36, .56, .70, .78, .86, .93, 1], [.14, .16, .28, .38, .36, .22, .13, .14, .22, .23])
    p.fill(np.vstack([np.stack([.5 - f, .07 + .86 * t], 1), np.stack([.5 + f, .07 + .86 * t], 1)[::-1]]))
    p.stroke([[.16, .46], [.84, .46]], .035, 0); p.stroke([[.15, .38], [.85, .38]], .035, 0)


def leaf(p):
    t = span(0, 1, 50)
    f = .40 * np.sin(pi * np.minimum(1, t * 1.02) ** .60) ** .85 * (1 - t) ** .35
    p.fill(np.vstack([np.stack([.5 - f, .90 - .84 * t], 1), np.stack([.5 + f, .90 - .84 * t], 1)[::-1]]))
    p.stroke([[.5, .86], [.5, .16]], .04, 0)
    for k in (.68, .52, .38):
        for s in (-1, 1):
            p.stroke([[.5, k], [.5 + s * .22, k + .10]], .028, 0)


def lotus(p):
    for a, w, h in ((-1.15, .20, .46), (1.15, .20, .46), (-.60, .24, .60), (.60, .24, .60), (0, .27, .74)):
        q = leafy(0, 0, w, h)
        c, s = math.cos(a), math.sin(a)
        q = np.stack([.5 + q[:, 0] * c + q[:, 1] * s, .16 - q[:, 0] * s + q[:, 1] * c], 1)
        p.stroke(q, .035, 0, True); p.fill(q)
    p.stroke([[.24, .11], [.76, .11]], .07)


def wave(p):
    x = span(.05, .95, 60)
    for y in (.22, .5, .78):
        p.stroke(np.stack([x, y + .085 * np.sin((x - .05) * 4 * pi / .9)], 1), .085)


def coin(p):
    p.ring(.5, .5, .40, .085); p.fill([[.38, .38], [.62, .38], [.62, .62], [.38, .62]])
    for i in range(8):
        p.disc(.5 + .255 * math.cos(i * pi / 4 + pi / 8), .5 + .255 * math.sin(i * pi / 4 + pi / 8), .032)


def scales(p):
    p.stroke([[.5, .08], [.5, .92]], .06); p.stroke([[.12, .80], [.88, .80]], .06); p.stroke([[.34, .08], [.66, .08]], .07)
    for x in (.18, .82):
        p.stroke([[x, .80], [x - .13, .46]], .025); p.stroke([[x, .80], [x + .13, .46]], .025)
        t = span(pi, 2 * pi, 20)
        p.fill(np.stack([x + .16 * np.cos(t), .46 + .13 * np.sin(t)], 1))


def shield(p):
    p.ring(.5, .5, .40, .075); p.disc(.5, .5, .10)
    for i in range(4):
        p.disc(.5 + .22 * math.cos(i * pi / 2 + pi / 4), .5 + .22 * math.sin(i * pi / 2 + pi / 4), .065)


def spear(p):
    p.fill([[.5, .97], [.66, .66], [.5, .50], [.34, .66]]); p.stroke([[.5, .55], [.5, .05]], .07); p.stroke([[.36, .44], [.64, .44]], .06)


def blade(p):
    t = span(0, 1, 40)
    a = np.stack([.30 + .42 * t ** 1.5, .30 + .66 * t], 1)
    b = np.stack([.42 + .30 * t ** 2.2, .26 + .70 * t], 1)
    p.fill(np.vstack([a, b[::-1]])); p.stroke([[.20, .34], [.54, .20]], .06); p.stroke([[.34, .24], [.26, .06]], .08)


def beads(p):
    t = span(pi * 1.02, pi * 1.98, 9)
    for i, a in enumerate(t):
        p.disc(.5 + .40 * math.cos(a), .84 + .50 * math.sin(a), .058 if i != 4 else .08)
    p.fill(tear(.5, .02, .17, .24)[:, :] * [1, 1])


def bangle(p):
    p.ring(.5, .5, .34, .10)
    for i in range(10):
        p.disc(.5 + .43 * math.cos(i * pi / 5), .5 + .43 * math.sin(i * pi / 5), .045)


def mirror(p):
    p.ring(.5, .64, .24, .07); p.disc(.5, .64, .13); p.stroke([[.5, .38], [.5, .08]], .08); p.disc(.5, .08, .065)


def horn(p):
    t = span(0, 1, 60)
    p.stroke(np.stack([.14 + .72 * t, .5 + .30 * np.sin(2 * pi * t * .92 + .2)], 1), .05 + .16 * t ** 2)


def comet(p):
    a = np.arange(10) * pi / 5
    r = np.where(np.arange(10) % 2, .09, .22)
    p.fill(np.stack([.72 + r * np.cos(a), .72 + r * np.sin(a)], 1))
    for d in (-.16, 0, .16):
        p.stroke([[.58 + d * .5, .58 - d * .5], [.14 + d, .14 - d * .7 + .04]], [.07, .02])


def weight(p):
    p.fill([[.26, .56], [.74, .56], [.88, .08], [.12, .08]]); p.ring(.5, .70, .14, .075); p.disc(.5, .30, .085, 0)


def ladle(p):
    p.disc(.34, .24, .20); p.disc(.34, .29, .11, 0); p.stroke([[.44, .38], [.72, .88], [.82, .90]], .07)


SIGNS = dict(flame=flame, water=water, crucible=crucible, hammer=hammer, tongs=tongs, anvil=anvil, coil=coil, sun=sun, moon=moon, star=star, bell=bell, lamp=lampsign, pot=pot, leaf=leaf, lotus=lotus, wave=wave, coin=coin, scales=scales, shield=shield, spear=spear, blade=blade, beads=beads, bangle=bangle, mirror=mirror, horn=horn, comet=comet, weight=weight, ladle=ladle)
RINGSET = {"house": ["pot", "lamp", "leaf", "ladle", "pot", "flame", "leaf", "water"], "market": ["coin", "scales", "weight", "coin", "bangle", "scales", "coin", "anvil"], "field": ["spear", "shield", "blade", "star", "spear", "shield", "horn", "star"], "voice": ["bell", "wave", "horn", "coin", "bell", "wave", "leaf", "coil"], "body": ["beads", "bangle", "mirror", "water", "beads", "coil", "bangle", "lotus"], "sky": ["sun", "star", "moon", "comet", "sun", "star", "wave", "moon"], "lamp": ["flame", "lotus", "lamp", "star", "flame", "bell", "lamp", "leaf"]}


def save(name, *bands):
    a = np.stack([np.clip(b, 0, 1) for b in bands], -1)
    Image.fromarray((a * 255 + .5).astype(np.uint8)).save(OUTD / f"{name}.png", compress_level=3)
    print(name, a.shape, a.reshape(-1, a.shape[-1]).mean(0).round(3), flush=True)


def relief(m, px, wide):
    d = distance_transform_edt(np.pad(m, ((8, 8), (0, 0)), mode="edge") > .5)[8:-8] / px
    h = np.clip(d / wide, 0, 1)
    return gaussian_filter(np.sqrt(np.maximum(1 - (1 - h) ** 2, 0)), .8, mode="wrap")


def strip(name, signs, cell, high, px, size):
    p = Pen(cell * len(signs), high, px)
    for i, s in enumerate(signs):
        SIGNS[s](p.box((i + .5) * cell, high / 2, size))
        p.home()
        for y in (.18, .5, .82):
            p.disc(i * cell, high * y, .055 * high if y == .5 else .035 * high)
            if i == 0:
                p.disc(cell * len(signs), high * y, .055 * high if y == .5 else .035 * high)
    m = p.done()
    save(name, m, relief(m, px, .12 * size), gaussian_filter(m, px * .10, mode="wrap"))


def filigree(name, signs, cell, high, px):
    W = cell * len(signs)
    p, r = Pen(W, high, px), Pen(W, high, px)
    mid = high / 2
    e2 = Pen(W, high, px)
    k = len(signs) // 2
    for y in (.17, .24, high - .24, high - .17):
        e2.stroke([[k * cell + .25, y], [W - .25, y]], .022)
    c0 = (k + (len(signs) - k) / 2) * cell
    for sx in (-1, 1):
        for j in range(3):
            x = c0 + sx * (1.25 + j * 1.15)
            e2.stroke([[x - sx * .42, mid - .34], [x, mid], [x - sx * .42, mid + .34]], .035)
    for i, s in enumerate(signs[:k]):
        cx = (i + .5) * cell
        SIGNS[s](p.box(cx, mid, 1.02)); p.home()
        r.ring(cx, mid, .69, .085); r.ring(cx, mid, .58, .03)
        for a in range(20):
            t = a * pi / 10
            p.disc(cx + .775 * math.cos(t), mid + .775 * math.sin(t), .024)
        x0 = i * cell
        for sx in (-1, 1):
            for sy in (-1, 1):
                t = span(0, 1, 60)
                a = -2.4 * pi * t
                q = .27 * (1 - t) ** .8 + .03
                bx, by = .24, .34
                P = np.stack([x0 + sx * (bx + q * np.sin(a)), mid + sy * (by - q * np.cos(a))], 1)
                for o in (0, W):
                    if x0 == 0 or o == 0:
                        p.stroke(P + [o, 0], .036)
                for k in (.12, .34):
                    j = int(k * 59)
                    d = P[j + 1] - P[j]
                    ang = math.atan2(d[1], d[0]) - pi / 2 + .6 * sx * sy
                    e = leafy(0, 0, .075, .17)
                    c, n = math.cos(ang), math.sin(ang)
                    Q = np.stack([P[j, 0] + e[:, 0] * c - e[:, 1] * n, P[j, 1] + e[:, 0] * n + e[:, 1] * c], 1)
                    p.fill(Q)
                    if x0 == 0:
                        p.fill(Q + [W, 0])
        for o in ((0, W) if i == 0 else (0,)):
            p.fill([[x0 + o, mid - .15], [x0 + o + .07, mid], [x0 + o, mid + .15], [x0 + o - .07, mid]])
    n = int(round(k * cell / .22))
    for j in range(n + 1):
        for y in (.075, high - .075):
            p.disc(j * k * cell / n, y, .030)
    m, e = p.done(), np.maximum(r.done(), .7 * e2.done())
    save(name, m, np.clip(relief(e, px, .05), 0, 1), gaussian_filter(m, px * .045, mode="wrap"))


def creeper(name, wave_l, high, px, waves=4):
    W = wave_l * waves
    p = Pen(W, high, px)
    x = span(-.2 * wave_l, W + .2 * wave_l, 900)
    mid, amp = high / 2, high * .27
    p.stroke(np.stack([x, mid + amp * np.sin(2 * pi * x / wave_l)], 1), high * .055)
    for k in range(-1, waves * 2 + 1):
        cx, up = (k + .5) * wave_l / 2, 1 if k % 2 else -1
        cy = mid + up * high * .035
        t = span(0, 1, 160)
        a = (-pi * .5 - t * 3.3 * pi) if up > 0 else (pi * .5 - t * 3.3 * pi)
        r = high * (.335 * (1 - t) + .085)
        q = np.stack([cx + r * np.cos(a), cy + r * np.sin(a) * .92], 1)
        p.stroke(q, high * (.050 - .018 * t))
        for j, s in ((14, 1), (34, 1), (54, 1), (74, 1), (94, 1)):
            d = q[j + 1] - q[j]
            ang = math.atan2(d[1], d[0]) - pi / 2 + .75
            w, l = high * .085 * (1 - j / 220), high * .17 * (1 - j / 220)
            o = leafy(0, 0, w, l)
            c, n = math.cos(ang), math.sin(ang)
            p.fill(np.stack([q[j, 0] + o[:, 0] * c - o[:, 1] * n, q[j, 1] + o[:, 0] * n + o[:, 1] * c], 1))
        n = 8 if k % 2 else 6
        for i in range(n):
            ang = i * 2 * pi / n
            o = leafy(0, high * .02, high * .075, high * .125)
            c, s = math.cos(ang), math.sin(ang)
            q2 = np.stack([cx + o[:, 0] * c - o[:, 1] * s, cy + o[:, 0] * s + o[:, 1] * c], 1)
            p.stroke(q2, high * .012, 0, True); p.fill(q2)
        p.disc(cx, cy, high * .036, 0); p.disc(cx, cy, high * .024)
        o = leafy(0, 0, high * .10, high * .20)
        for dx, turn in ((-.20, .55), (.20, -.55)):
            bx, by, a2 = cx + dx * wave_l * .92, mid - up * high * .43, turn * up + (0 if up > 0 else pi)
            c, s = math.cos(a2), math.sin(a2)
            p.fill(np.stack([bx + o[:, 0] * c - o[:, 1] * s, by + (o[:, 0] * s + o[:, 1] * c) * .8], 1))
    m = p.done()
    save(name, m, relief(m, px, .035 * high), gaussian_filter(m, px * .08, mode="wrap"))


def both(p, w, f):
    for s in (0, 1):
        f(lambda x: x if s == 0 else w - x)


def tile(name, w, H, px, draw):
    hole, high, lay = (Pen(w, H, px) for _ in range(3))
    draw(hole, high, lay, w, H)
    a, b, c = hole.done(), high.done(), lay.done()
    r = relief(b, px, .10) - .0
    save("bell-" + name, a, np.clip(.45 * (b > .02) * r + .55 * b * r, 0, 1), c)


def dots(p, x0, x1, y, r, n):
    for x in (np.arange(n) + .5) / n * (x1 - x0) + x0:
        p.disc(x, y, r)


def band(p, w, y, t, v=255):
    p.fill([[0, y - t / 2], [w, y - t / 2], [w, y + t / 2], [0, y + t / 2]], v)


def copper(o, h, i, w, H):
    band(h, w, .35, .5); band(h, w, 1.55, .14); dots(o, 0, w, .98, .16, 6); band(h, w, H * .80, .16); band(h, w, H * .86, .10)
    n = 2
    for k in range(5):
        y = 2.0 + k * 1.75
        for j in range(-1, n + 1):
            cx = (j + .5 + .5 * (k % 2)) * w / n
            for q, r0 in ((9, 1.04), (6, .66)):
                for a in span(.12 * pi, .88 * pi, q):
                    o.disc(cx + r0 * math.cos(a), y + r0 * math.sin(a) * 1.18, .072 if q == 9 else .085)
            o.fill(tear(cx, y + .02, .30, .52))
            h.ring(cx, y, 1.24, .06, 255, 0, pi)
    dots(o, 0, w, H * .83, .07, 14)


def bronze(o, h, i, w, H):
    for j in range(3):
        cx = (j + .5) * w / 3
        q = leafy(cx, -.35, w / 3 * 1.02, 2.5); h.stroke(q, .07, 150, True); h.fill(leafy(cx, -.2, w / 3 * .62, 1.9))
    band(h, w, 2.45, .20); band(h, w, 3.0, .10); dots(h, 0, w, 2.73, .09, 14)
    c = leafy(w / 2, 3.5, 1.55, 4.7); h.stroke(c, .22, 255, True); h.stroke(leafy(w / 2, 3.2, 2.1, 5.3), .10, 200, True)
    q = Pen(w, H, 40)
    for k in range(9):
        for j in range(-3, 4):
            x, y = w / 2 + (j + .5 * (k % 2)) * .36, 3.95 + k * .47
            half = 1.55 / 2 * math.sin(pi * min(1, max(0, (y - 3.5) / 4.7)) ** .72) ** .8 - .30
            if abs(x - w / 2) < half:
                o.fill([[x, y - .19], [x + .135, y], [x, y + .19], [x - .135, y]])
    for x in (0, w):
        SIGNS["lotus"](h.box(x, 5.2, 1.5)); h.home(); SIGNS["star"](h.box(x, 7.4, 1.0)); h.home()
        SIGNS["flame"](o.box(x, 6.45, .52)); o.home()
    band(h, w, 8.9, .18); band(h, w, 9.9, .18); dots(o, 0, w, 9.4, .10, 9)
    for j in range(4):
        h.fill(leafy((j + .5) * w / 4, 10.2, w / 4 * .86, 1.9))
    band(h, w, H * .84, .14)


def brass(o, h, i, w, H):
    h.stroke(leafy(w / 2, 1.0, w * .80, H * .74), .12, 255, True); h.stroke(leafy(w / 2, 1.7, w * .52, H * .62), .07, 220, True)
    o.fill(leafy(w / 2, 2.3, .62, H * .50)); h.stroke(leafy(w / 2, 2.1, .95, H * .54), .10, 255, True)
    for k in range(15):
        y = 1.9 + k * .62
        f = w * .33 * math.sin(pi * min(1, max(0, (y - 1.3) / (H * .70))) ** .72) ** .8
        if f > .7:
            for s in (-1, 1):
                o.disc(w / 2 + s * f, y, .075)
    band(h, w, .4, .5); dots(o, 0, w, .98, .09, 10); band(h, w, H * .82, .16); band(h, w, H * .88, .10)
    for x in (0, w):
        o.fill(tear(x, H * .60, .34, 1.1)); o.fill(tear(x, H * .50, .22, .7))


def thread(o, h, i, w, H):
    y0, y1 = 1.5, H * .80
    o.fill([[0, y0], [w, y0], [w, y1], [0, y1]])
    n = 5
    for s in (-1, 1):
        for j in range(-26, 34):
            x = j * w / n
            q = [[x, y0 - .5], [x + s * (y1 - y0 + 1) * .62, y1 + .5]]
            o.stroke(q, .17, 0); h.stroke(q, .15)
    for y in np.arange(y0 + 1.95, y1 - .6, 2.5):
        band(o, w, y, .46, 0)
        for d in (-.13, .13):
            x = span(-.2, w + .2, 200)
            h.stroke(np.stack([x, y + d * np.cos(x * 2 * pi * 6 / w)], 1), .10)
    for y in (.3, .62, .94, 1.26, H * .83, H * .86, H * .89, H * .92):
        band(h, w, y, .16)
    dots(o, 0, w, 1.10, .05, 20)


def iron(o, h, i, w, H):
    for x in (0, w):
        h.fill([[x - .32, 0], [x + .32, 0], [x + .32, H], [x - .32, H]], 170)
    for y in (.45, 3.9, 7.5, H * .76):
        band(h, w, y, .66, 170); dots(h, 0, w, y, .11, 9)
    for y0, y1 in ((1.15, 3.2), (4.6, 6.8), (8.2, H * .76 - .7)):
        for j in range(5):
            x = .75 + (j + .5) * (w - 1.5) / 5
            o.stroke([[x, y0 + .15], [x, y1 - .15]], .20)
        for x in (0, w):
            for y in np.arange(y0, y1 + .1, .52):
                h.disc(x, y, .11)
    band(h, w, H * .88, .5, 170)


def bidri(o, h, i, w, H):
    for y, t in ((.3, .30), (1.35, .12), (H * .72, .14), (H * .80, .24)):
        band(i, w, y, t)
    dots(i, 0, w, .82, .15, 9); dots(o, 0, w, .82, .06, 9)
    i.stroke(leafy(w / 2, 1.2, w * .96, H * .60), .10, 255, True)
    i.stroke([[w / 2, 1.7], [w / 2, H * .52]], .07)
    for k, y in enumerate((2.5, 3.8, 5.1, 6.3)):
        for s in (-1, 1):
            r = (1.05, 1.25, 1.05, .7)[k]
            t = span(0, 1, 30)
            q = np.stack([w / 2 + s * r * t, y - .5 + .9 * t ** 1.6], 1)
            i.stroke(q, .055)
            for b in range(5):
                a = b * 2 * pi / 5 + .3
                i.disc(q[-1, 0] + .17 * math.cos(a), q[-1, 1] + .17 * math.sin(a), .115)
            o.disc(q[-1, 0], q[-1, 1], .062)
            for tt in (.35, .7):
                j = int(tt * 29)
                e = leafy(0, 0, .22, .55)
                a = -s * .9
                c, n = math.cos(a), math.sin(a)
                i.fill(np.stack([q[j, 0] + e[:, 0] * c - e[:, 1] * n, q[j, 1] + e[:, 0] * n + e[:, 1] * c], 1))
    SIGNS["lotus"](i.box(w / 2, H * .55, 1.5)); i.home()
    for x in (0, w):
        SIGNS["star"](o.box(x, H * .50, .62)); o.home(); SIGNS["star"](o.box(x, H * .62, .42)); o.home(); i.ring(x, H * .50, .46, .05); i.ring(x, H * .62, .33, .04)
        SIGNS["star"](o.box(x, 2.0, .40)); o.home()


def silver(o, h, i, w, H):
    band(h, w, .35, .44); band(h, w, 1.35, .12); band(h, w, H * .74, .14); band(h, w, H * .82, .22)
    for x, up in ((w * .25, 1), (w * .75, 1)):
        y = span(1.7, H * .70, 200)
        s = np.sin((y - 1.7) * 2 * pi / 3.4)
        h.stroke(np.stack([x + .34 * s, y], 1), .085)
        for k in range(10):
            yy = 2.1 + k * .85
            if yy > H * .66:
                break
            sx = x + .34 * math.sin((yy - 1.7) * 2 * pi / 3.4)
            for s2 in (-1, 1):
                e = leafy(0, 0, .30, .82)
                a = -s2 * .95
                c, n = math.cos(a), math.sin(a)
                q = np.stack([sx + e[:, 0] * c - e[:, 1] * n, yy + e[:, 0] * n + e[:, 1] * c], 1)
                h.fill(q); h.stroke([[sx, yy], [sx + s2 * .55, yy + .40]], .03, 90)
                if k % 2 == (0 if s2 > 0 else 1):
                    o.stroke([[sx + s2 * .16, yy + .12], [sx + s2 * .52, yy + .38]], [.12, .04])
    for x in (0, w / 2, w):
        for y in np.arange(2.2, H * .68, 1.7):
            SIGNS["moon"](o.box(x, y, .46)); o.home()
    dots(o, 0, w, .86, .10, 8)


def gold(o, h, i, w, H):
    band(h, w, .30, .36); dots(h, 0, w, .68, .10, 9); band(h, w, 1.05, .10)
    for k, y in enumerate(np.arange(2.2, H * .72, 1.9)):
        for cx in ((w / 2,) if k % 2 == 0 else (0, w)):
            for n, r, q in ((6, .22, .075), (12, .46, .068), (18, .68, .055)):
                for j in range(n):
                    a = j * 2 * pi / n
                    h.disc(cx + r * math.cos(a), y + r * math.sin(a), q)
            o.disc(cx, y, .10)
            for j in range(6):
                a = (j + .5) * pi / 3
                o.disc(cx + .345 * math.cos(a), y + .345 * math.sin(a), .058)
        for cx in ((0, w) if k % 2 == 0 else (w / 2,)):
            o.fill([[cx, y - .34], [cx + .19, y], [cx, y + .34], [cx - .19, y]])
            h.stroke([[cx, y - .50], [cx + .31, y], [cx, y + .50], [cx - .31, y]], .05, 255, True)
    band(h, w, H * .76, .14); band(h, w, H * .84, .22); dots(o, 0, w, H * .80, .06, 7)


AROUND = {"copper": 16, "bronze": 16, "brass": 12, "thread": 16, "iron": 16, "bidri": 16, "silver": 16, "gold": 24}


def arc_length(b):
    r = np.array(b["radius"])
    return float(np.linalg.norm(np.diff(r, axis=0), axis=1).sum())


if __name__ == "__main__":
    t0 = time.time()
    OUTD.mkdir(exist_ok=True)
    for k, s in RINGSET.items():
        filigree("ring-" + k, s, 2.55, 1.84, 160)
    strip("signs", ["crucible", "flame", "hammer", "bell", "coil", "sun", "tongs", "lotus", "coin", "anvil", "moon", "pot", "scales", "star", "lamp", "horn"], 3.9, 3.9, 64, 3.0)
    creeper("creeper", 6.2, 3.4, 96)
    q = Pen(4.6, 9.6, 150), Pen(4.6, 9.6, 150), Pen(4.6, 9.6, 150)
    bidri(*q, 4.6, 9.6)
    m = np.maximum(q[2].done(), q[0].done())
    save("inlay", m, relief(m, 150, .04), gaussian_filter(m, 5, mode="wrap"))
    for b in PLAN["bells"]:
        w = 2 * pi * PLAN["bells"][0]["radius"][0][1] / AROUND[b["id"]]
        tile(b["id"], w, arc_length(b), 150, globals()[b["id"]])
    print(round(time.time() - t0, 1), "s")
