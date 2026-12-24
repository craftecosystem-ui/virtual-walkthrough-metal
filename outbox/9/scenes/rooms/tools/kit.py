import json
import math
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

BELLS = Path(__file__).resolve().parents[1]
SKETCH = BELLS.parents[2] / "tools/sketch"
Image.MAX_IMAGE_PIXELS = None


def bez(p0, p1, p2, p3, n=14):
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2, p3 = (np.array(q, float) for q in (p0, p1, p2, p3))
    return (1 - t) ** 3 * p0 + 3 * t * (1 - t) ** 2 * p1 + 3 * t * t * (1 - t) * p2 + t ** 3 * p3


def turn(P, a, c=(0, 0)):
    ca, sa = math.cos(a), math.sin(a)
    P = np.asarray(P, float)
    return np.stack([P[..., 0] * ca - P[..., 1] * sa + c[0], P[..., 0] * sa + P[..., 1] * ca + c[1]], -1)


HEART = ((0, 0), (-.55, .18), (-1.12, .55), (-.64, .86), (-.36, 1.07), (-.12, 1.03), (0, .93))
ROUND = ((0, 0), (-.62, .14), (-1.10, .52), (-.80, .80), (-.52, 1.00), (-.20, 1.02), (0, 1.0))
LOTUS = ((0, 0), (-.55, .10), (-1.02, .34), (-.88, .58), (-.72, .80), (-.16, .88), (0, 1.0))
KITE = ((0, 0), (-.33, .10), (-.67, .20), (-1.0, .30), (-.67, .533), (-.33, .767), (0, 1.0))


def blend(a, b, t):
    return tuple(tuple((1 - t) * u + t * v for u, v in zip(p, q)) for p, q in zip(a, b))


def petal(L, W, form, r0=0.0, n=10):
    q = [(x * W, r0 + y * L) for x, y in form]
    left = np.concatenate([bez(q[0], q[1], q[2], q[3], n), bez(q[3], q[4], q[5], q[6], n)[1:]])
    right = left[::-1] * [-1, 1]
    return np.concatenate([left, right[1:-1]])


class Sheet:
    mode = "sheet"
    nib = 1.0
    right = False

    def __init__(self, x0, y0, wide, high, px, seed=1):
        self.x0, self.y0, self.wide, self.high, self.px = x0, y0, wide, high, px
        self.items, self.rng = [], np.random.default_rng(seed)
        self.cell = .01
        self.occ = Image.new("L", (int(wide / self.cell) + 1, int(high / self.cell) + 1), 0)
        self.pen = ImageDraw.Draw(self.occ)

    def size(self):
        return int(round(self.wide / self.px)), int(round(self.high / self.px))

    def cells(self, P):
        return np.stack([(P[:, 0] - self.x0) / self.cell, (P[:, 1] - self.y0) / self.cell], 1)

    def mark(self, P, grow=0):
        q = [tuple(v) for v in self.cells(np.asarray(P))]
        self.pen.polygon(q, fill=255)
        if grow:
            self.pen.line(q + q[:1], fill=255, width=max(1, int(grow / self.cell)))

    def poly(self, P, kind="s", tag=None, mark=True, grow=0):
        P = np.asarray(P, float)
        self.items.append(("p", P, kind, int(self.rng.integers(8, 248)) if tag is None else tag, 0, self.mode))
        if mark and kind not in "ke":
            self.mark(P, grow)

    def line(self, P, w, kind="k", tag=None, mark=False):
        P = np.asarray(P, float)
        self.items.append(("l", P, kind, int(self.rng.integers(8, 248)) if tag is None else tag, w, "wire" if self.mode == "sheet" else self.mode))
        if mark:
            self.pen.line([tuple(v) for v in self.cells(P)], fill=255, width=max(1, int(w / self.cell)))

    def strand(self, P, w0, w1, power=1.0, kind="s", mark=True):
        old, self.mode = self.mode, "wire"
        self.poly(ribbon(P, w0, w1, power), kind, mark=mark)
        self.mode = old

    def free(self, P):
        P = np.asarray(P)
        if self.right and P[:, 0].min() < .004:
            return 0.0
        q = self.cells(P)
        lo, hi = np.floor(q.min(0)).astype(int) - 1, np.ceil(q.max(0)).astype(int) + 2
        W, H = self.occ.size
        if lo[0] < 0 or lo[1] < 0 or hi[0] >= W or hi[1] >= H:
            return 0.0
        im = Image.new("L", (int(hi[0] - lo[0]), int(hi[1] - lo[1])), 0)
        ImageDraw.Draw(im).polygon([tuple(v - lo) for v in q], fill=1)
        a = np.asarray(im) > 0
        b = np.asarray(self.occ.crop((int(lo[0]), int(lo[1]), int(hi[0]), int(hi[1])))) > 0
        return 1 - (a & b).sum() / max(1, a.sum())

    def mirror(self, keep=0):
        for kind, P, k, tag, w, mode in list(self.items[keep:]):
            self.items.append((kind, (P * [-1, 1])[::-1] if kind == "p" else P * [-1, 1], k, tag, w, mode))
            if k not in "ke":
                if kind == "p":
                    self.mark(P * [-1, 1])
                else:
                    self.pen.line([tuple(v) for v in self.cells(P * [-1, 1])], fill=255, width=max(1, int(w / self.cell)))

    def svg(self, window=None, wide=None, kinds=False):
        W, H = self.size()
        a, b, w, h = (0, 0, W, H) if window is None else ((window[0] - self.x0) / self.px, H - (window[1] + window[3] - self.y0) / self.px, window[2] / self.px, window[3] / self.px)
        k = 1 if wide is None else wide / w
        out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{round(w * k)}" height="{round(h * k)}" viewBox="{a:.3f} {b:.3f} {w:.3f} {h:.3f}"><rect x="{a:.2f}" y="{b:.2f}" width="{w:.2f}" height="{h:.2f}" fill="#000"/>']
        for kind, P, k, tag, w, mode in self.items:
            if k == "e" and not kinds:
                continue
            q = np.stack([(P[:, 0] - self.x0) / self.px, H - (P[:, 1] - self.y0) / self.px], 1)
            d = "M" + "L".join(f"{x:.2f} {y:.2f}" for x, y in q)
            c = {"s": f"rgb(255,0,{tag})", "b": f"rgb(0,255,{tag})", "k": "#000", "e": "#00f"}[k] if not kinds else {"k": "#000", "e": "#00f"}.get(k) or {"sheet": "#000", "wire": "#f00", "ground": "#0f0"}[mode]
            out.append(f'<path d="{d}Z" fill="{c}"/>' if kind == "p" else f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w / self.px:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
        return "\n".join(out + ["</svg>"])


def raster(jobs):
    import os
    f = BELLS / f"make/jobs-{os.getpid()}.json"
    f.write_text(json.dumps(jobs), encoding="utf-8")
    (SKETCH / "bells-raster.mjs").write_text(
        "import fs from 'node:fs'\nimport sharp from 'sharp'\nsharp.cache(false)\n"
        "for (const [a, b] of JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))) { const q = sharp(a, { limitInputPixels: false, unlimited: true }).removeAlpha().raw(); const { data, info } = await q.toBuffer({ resolveWithObject: true }); fs.writeFileSync(b, data); console.log(b.split(/[\\\\/]/).pop(), info.width, info.height, info.channels) }\n", encoding="utf-8")
    subprocess.run(["node", "bells-raster.mjs", str(f)], cwd=SKETCH, check=True)
    f.unlink()


def fine(s, L, W, r0, a, c, base, n=5):
    w = max(.0011, min(.0030, .0052 * L)) * s.nib
    inner = petal(L * .84, W * .80, base, r0 + L * .06)
    P = turn(inner, a, c)
    s.line(P, w, "e")
    for i in range(n):
        q = -1 + 2 * (i + .5) / n
        v = bez((q * W * .12, r0 + L * .10), (q * W * .50, r0 + L * .34), (q * W * .88, r0 + L * .56), (q * W * .82, r0 + L * (.86 - .16 * abs(q))), 9)
        s.line(turn(v, a, c), w * .8, "e")
    if L > .13:
        for i in range(2 * n + 1):
            q = -1 + 2 * i / (2 * n)
            p = np.array([[q * W * .92, r0 + L * (.90 - .30 * q * q)]])
            s.poly(turn(DISC * w * 1.25 + p, a, c), "e")


DISC = np.stack([np.cos(np.linspace(0, 2 * np.pi, 9)[:-1]), np.sin(np.linspace(0, 2 * np.pi, 9)[:-1])], 1)
RING = np.stack([np.cos(np.linspace(0, 2 * np.pi, 28)), np.sin(np.linspace(0, 2 * np.pi, 28))], 1)


def flower(s, c, R, n=8, m=0.0, rot=0.0, rows=2, heart=0.0, fat=1.0, veins=True, heartmetal="b", mark=True):
    gap = max(.0045, .018 * R)
    form = blend(blend(ROUND, HEART, heart), LOTUS, min(1, m * 2)) if m < .5 else blend(LOTUS, KITE, (m - .5) * 2)
    if m > .85:
        k = 8
        for j in range(2):
            for i in range(k // 2):
                a = rot + (i * 2 + j) * math.pi / k * 2
                L = R * (1.0 if j == 0 else .62)
                P = petal(L, R * .155, blend(LOTUS, KITE, (m - .5) * 2), 0)
                s.poly(turn(P, a, c), "s", mark=mark)
                if R > .06:
                    s.line(turn(np.array([(0, L * .16), (0, L * .82)]), a, c), max(.0012, .009 * R), "e")
        if R > .1:
            s.poly(RING * R * .15 + c, "k")
            s.poly(RING * R * .10 + c, heartmetal, mark=False)
        return
    ring = [(.34, 1.0, 0.0), (.13, .66, .5)][:rows] if rows < 3 else [(.52, 1.0, 0.0), (.30, .74, .5), (.12, .48, 0.0)]
    for r0, r1, off in ring:
        L = (r1 - r0) * R
        W = r1 * R * math.sin(math.pi / n) * 1.02 * fat * (1 - .25 * m)
        for i in range(n):
            a = rot + (i + off) * 2 * math.pi / n
            P = petal(L, W, form, r0 * R)
            big = petal(L + gap, W + gap, form, r0 * R - gap * .5)
            s.poly(turn(big, a, c), "k")
            s.poly(turn(P, a, c), "s", mark=mark)
            if veins and R > .16:
                w = max(.0035, .0075 * R)
                for q in ((0,) if n > 9 or R < .3 else (-.34, 0, .34)):
                    v = bez((q * W * .25, r0 * R + .06 * L), (q * W * .7, r0 * R + .3 * L), (q * W * 1.1, r0 * R + .5 * L), (q * W * 1.15, r0 * R + (.74 - .12 * abs(q)) * L), 8)
                    s.line(turn(v, a, c), w)
            if R > .085:
                fine(s, L, W, r0 * R, a, c, form, 5 if n < 10 else 3)
    inner = ring[-1][0] * R
    s.poly(RING * (inner + gap * 1.6) + c, "k")
    s.mark(RING * ring[0][1] * R * .8 + c)
    s.poly(RING * inner * .82 + c, heartmetal, mark=False)
    if R > .10:
        d = max(9, n)
        for i in range(d):
            a = rot + i * 2 * math.pi / d
            s.poly(RING[::3] * inner * .16 + np.array(c) + inner * .55 * np.array([math.cos(a), math.sin(a)]), "k" if R > .22 else "e")
        s.poly(RING[::2] * inner * .22 + c, "k" if R > .22 else "e")


def curl(P, k):
    r, a = P[:, 1], k * np.abs(P[:, 1]) ** 1.0
    y = np.where(np.abs(a) > 1e-6, np.sin(a) / np.where(np.abs(a) > 1e-6, k, 1), r)
    x = np.where(np.abs(a) > 1e-6, (1 - np.cos(a)) / np.where(np.abs(a) > 1e-6, k, 1), 0)
    return np.stack([x + P[:, 0] * np.cos(a), y - P[:, 0] * np.sin(a)], 1)


def blade(s, p, a, L, W, bend, base, form=ROUND, r0=0.0, kind="s", mark=True, lines=3, tilt=0.0):
    g = max(.0045, .020 * L)
    Q = lambda P: turn(turn(curl(P, bend / max(L, 1e-6)), tilt), a - math.pi / 2, p)
    s.poly(Q(petal(L + g, W + g, form, r0 - g * .5)), "k")
    O = Q(petal(L, W, form, r0))
    s.poly(O, kind, mark=mark)
    if L > .08:
        w = max(.0011, min(.0028, .0055 * L)) * s.nib
        s.line(Q(petal(L * .82, W * .78, form, r0 + L * .07)), w, "e")
        for i in range(lines):
            q = 0 if lines == 1 else -1 + 2 * i / (lines - 1)
            v = bez((q * W * .15, r0 + L * .08), (q * W * .45, r0 + L * .32), (q * W * .75, r0 + L * .55), (q * W * .70, r0 + L * (.88 - .12 * abs(q))), 9)
            s.line(Q(v), max(.0028, .0085 * L) if q == 0 and L > .16 else w, "k" if q == 0 and L > .16 else "e")
    return O


def iris(s, p, a, L, need=.0, mark=True):
    whole = turn(np.array([(-.10, -.10), (-.55, .10), (-.52, .40), (-.26, .55), (-.18, 1.0), (.18, 1.0), (.26, .55), (.52, .40), (.55, .10), (.10, -.10)]) * L, a - math.pi / 2, p)
    if need and s.free(whole) < need:
        return False
    for e in (-1, 1):
        blade(s, turn(np.array([(0, L * .34)]), a - math.pi / 2, p)[0], a, L * .56, L * .150, e * 1.25, None, HEART, 0, mark=mark, lines=5, tilt=-e * 1.05)
    for e in (-1, 1):
        blade(s, turn(np.array([(0, L * .32)]), a - math.pi / 2, p)[0], a, L * .60, L * .125, -e * .55, None, ROUND, 0, mark=mark, lines=3, tilt=-e * .42)
    blade(s, turn(np.array([(0, L * .30)]), a - math.pi / 2, p)[0], a, L * .70, L * .165, 0, None, HEART, 0, mark=mark, lines=5)
    blade(s, turn(np.array([(0, L * .47)]), a - math.pi / 2, p)[0], a + math.pi, L * .46, L * .150, 0, None, HEART, 0, mark=mark, lines=5)
    q = turn(petal(L * .20, L * .026, LOTUS, 0), math.pi, (0, L * .43))
    s.poly(turn(q, a - math.pi / 2, p), "b", mark=False)
    return True


def vineleaf(s, p, a, L, need=.90, shrink=4, mark=True):
    th = np.array([-2.95, -2.45, -2.02, -1.55, -1.02, -.52, 0, .52, 1.02, 1.55, 2.02, 2.45, 2.95])
    r = np.array([.05, .36, .55, .34, .84, .44, 1.0, .44, .84, .34, .55, .36, .05])
    from scipy.interpolate import PchipInterpolator
    t = np.linspace(-2.95, 2.95, 121)
    k = PchipInterpolator(th, r)(t) * (1 + .075 * (np.abs(((t * 4.6) % 1) - .5) * 2 - .5))
    for _ in range(shrink):
        O = np.stack([np.cos(a + t) * k * L, np.sin(a + t) * k * L], 1) + p
        if s.free(O) >= need:
            break
        L *= .80
    else:
        return False
    s.poly(O, "s", mark=mark)
    for g, q in ((0, .90), (1.02, .72), (-1.02, .72), (2.02, .44), (-2.02, .44)):
        d, n = np.array([math.cos(a + g), math.sin(a + g)]), np.array([-math.sin(a + g), math.cos(a + g)])
        s.line(np.array([p, p + d * q * L]), max(.0030, .016 * L))
        for h in (.34, .55, .74):
            for e in (-1, 1):
                if L * q > .10:
                    s.line(np.array([p + d * q * L * h, p + d * q * L * (h + .14) + n * e * L * .13 * q]), max(.0014, .006 * L) * s.nib, "e")
    return True


def grape(s, p, a, L, need=.0, mark=True):
    whole = turn(petal(L * 1.02, L * .44, ROUND, 0), a - math.pi / 2, p)
    if need and s.free(whole) < need:
        return False
    rows = (3, 4, 5, 4, 3, 2, 1)
    r = L * .80 / (len(rows) * 1.62)
    at = lambda x, y: turn(np.array([(x, y)]), a - math.pi / 2, p)[0]
    s.poly(turn(petal(L * .98, L * .40, ROUND, L * .08), a - math.pi / 2, p), "k")
    s.mark(whole)
    for j, n in reversed(list(enumerate(rows))):
        for i in range(n):
            c = at((i - (n - 1) / 2) * r * 1.92, L * .20 + j * r * 1.62)
            s.poly(RING[::2] * r * 1.10 + c, "k")
            s.poly(RING[::2] * r * .93 + c, "s", mark=mark)
            u = np.linspace(.2, 1.5, 7)
            s.line(np.stack([np.cos(u), np.sin(u)], 1) * r * .62 + c, max(.0012, r * .09) * s.nib, "e")
            s.poly(DISC * r * .13 + c - np.array([r * .25, r * .2]), "e")
    for e in (-1, 1):
        blade(s, at(0, L * .02), a, L * .30, L * .085, e * .5, None, LOTUS, 0, lines=1, tilt=-e * .95)
    return True


def tendril(s, p, a, L, side=1, w=.010):
    t = np.linspace(0, 1, 60)
    g = a + side * (.4 * t + 7.5 * t ** 2.2)
    d = np.stack([np.cos(g), np.sin(g)], 1) * (L / 59) * (1.35 - t)[:, None]
    P = p + np.cumsum(d, 0)
    if s.free(ribbon(P, .02, .02)) < .72:
        return False
    s.poly(ribbon(P, w, w * .45), "s")
    return True


def spine(p, a, L, bend, n=20, curl=1.0):
    t = np.linspace(0, 1, n)
    ang = a + bend * t ** curl
    d = np.stack([np.cos(ang), np.sin(ang)], 1) * (L / (n - 1))
    P = np.array(p, float) + np.concatenate([[[0, 0]], np.cumsum((d[1:] + d[:-1]) / 2, 0)])
    return P, ang, t


def leaf(p, a, L, bend=.9, wide=.24, lobes=5, bite=.34, curl=1.0):
    P, ang, t = spine(p, a, L, bend, 41, curl)
    f = (lobes * t) % 1.0
    saw = np.where(t > .96, 0, f ** 1.3)
    w = wide * L * np.sin(np.pi * t ** .80) ** .85 * (1 - bite + bite * saw + bite * .35)
    n = np.stack([-np.sin(ang), np.cos(ang)], 1)
    return np.concatenate([P + n * w[:, None], (P - n * w[:, None])[::-1][1:-1]]), P, n, w, t


def draw_leaf(s, p, a, L, bend=.9, wide=.24, lobes=5, bite=.34, need=.93, kind="s", curl=1.0, shrink=3):
    for k in range(shrink):
        O, P, n, w, t = leaf(p, a, L, bend, wide, lobes, bite, curl)
        if s.free(O[6:-4]) >= need:
            break
        L *= .78
    else:
        return False
    s.poly(O, kind)
    if L > .10:
        s.line(P[3:35], max(.0035, .018 * L))
    if L > .085:
        big = L > .34
        for i in range(1, lobes * (1 if big else 2)):
            j = min(38, int(i / lobes / (1 if big else 2) * 40) - 3)
            if j < 2:
                continue
            for side in (1, -1):
                q = min(40, j + 4)
                s.line(np.stack([P[j], P[q] + side * n[q] * w[q] * .62]), max(.0030, .010 * L) if big else max(.0012, .008 * L) * s.nib, "k" if big else "e")
        if big:
            for j in range(5, 35, 2):
                for side in (1, -1):
                    s.line(np.stack([P[j] + side * n[j] * w[j] * .16, P[min(40, j + 3)] + side * n[min(40, j + 3)] * w[min(40, j + 3)] * .80]), max(.0011, .0032 * L) * s.nib, "e")
    return True


def ribbon(P, w0, w1, power=1.0):
    P = np.asarray(P, float)
    d = np.gradient(P, axis=0)
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    n = np.stack([-d[:, 1], d[:, 0]], 1)
    w = (w0 + (w1 - w0) * np.linspace(0, 1, len(P)) ** power)[:, None] / 2
    return np.concatenate([P + n * w, (P - n * w)[::-1]])


def bud(s, p, a, L, need=.9, mark=True):
    parts = [petal(L, L * .20, LOTUS, L * .16), turn(petal(L * .86, L * .16, LOTUS, L * .10), .42), turn(petal(L * .86, L * .16, LOTUS, L * .10), -.42)]
    cup = petal(L * .30, L * .17, ROUND, 0)
    whole = turn(petal(L * 1.18, L * .52, ROUND, 0), a - math.pi / 2, p)
    if s.free(whole) < need:
        return False
    g = max(.006, .03 * L)
    for q in (parts[1], parts[2], parts[0]):
        s.line(turn(q, a - math.pi / 2, p)[list(range(len(q))) + [0]], g * 2)
        s.poly(turn(q, a - math.pi / 2, p), "s", mark=mark)
    s.line(turn(cup, a - math.pi / 2, p)[list(range(len(cup))) + [0]], g * 2)
    s.poly(turn(cup, a - math.pi / 2, p), "b", mark=mark)
    return True


def poppy(s, p, a, L, need=.0, n=5, open_=1.12, mark=True, cupmetal=None):
    g = np.linspace(-open_ - .28, open_ + .28, 15)
    whole = turn(np.concatenate([[[0, 0]], np.stack([np.sin(g), np.cos(g)], 1) * L * 1.10]), a - math.pi / 2, p)
    if need and s.free(whole) < need:
        return False
    g = max(.0045, .020 * L)
    order = sorted(range(n), key=lambda i: -abs(i - (n - 1) / 2))
    for i in order:
        q = (i - (n - 1) / 2) / ((n - 1) / 2)
        l, W, form = L * (1 - .10 * abs(q)), L * .30, blend(ROUND, HEART, .8)
        P = turn(petal(l, W, form, L * .12), -q * open_)
        O = turn(P, a - math.pi / 2, p)
        s.line(O[list(range(len(O))) + [0]], g * 2)
        s.poly(O, "s", mark=mark)
        place = lambda v: turn(turn(v, -q * open_), a - math.pi / 2, p)
        for e in (-.45, 0, .45):
            v = bez((e * L * .05, L * .20), (e * L * .14, L * .42), (e * L * .24, L * .60), (e * L * .27, L * (.80 - .10 * abs(e))), 7)
            s.line(place(v), max(.0030, .0085 * L))
        if L > .12:
            w = max(.0011, min(.0028, .0040 * L)) * s.nib
            s.line(place(petal(l * .86, W * .84, form, L * .15)), w, "e")
            for e in np.linspace(-.8, .8, 9):
                v = bez((e * L * .05, L * .24), (e * L * .15, L * .46), (e * L * .25, L * .66), (e * L * .27, L * (.97 - .20 * e * e)), 7)
                s.line(place(v), w * .8, "e")
    cup = petal(L * .34, L * .20, ROUND, 0)
    O = turn(cup, a - math.pi / 2, p)
    s.line(O[list(range(len(O))) + [0]], g * 2)
    s.poly(O, cupmetal or ("b" if L > .40 else "s"), mark=mark)
    for e in (-.5, 0, .5):
        s.line(turn(np.array([(e * L * .05, L * .03), (e * L * .17, L * .20), (e * L * .10, L * .30)]), a - math.pi / 2, p), max(.0012, .006 * L) * s.nib, "e")
    return True


def dots(s, c, r, n=3, d=2.2, rot=0.0, kind="s"):
    k = np.stack([np.cos(np.linspace(0, 2 * np.pi, 13)[:-1]), np.sin(np.linspace(0, 2 * np.pi, 13)[:-1])], 1)
    if n == 1:
        s.poly(k * r + c, kind)
        return
    for i in range(n):
        a = rot + i * 2 * math.pi / n
        s.poly(k * r + np.array(c) + d * r * .62 * np.array([math.cos(a), math.sin(a)]), kind)


def clear(s, box=None):
    a = np.asarray(s.occ) > 0
    if box:
        x0, x1, y0, y1 = box
        b = np.ones_like(a)
        i = slice(max(0, int((y0 - s.y0) / s.cell)), int((y1 - s.y0) / s.cell)), slice(max(0, int((x0 - s.x0) / s.cell)), int((x1 - s.x0) / s.cell))
        b[i] = a[i]
        a = b
    return distance_transform_edt(~a) * s.cell


def heights(rgb, px, bevel=.0055):
    on = (rgb[..., 0].astype(np.uint16) + rgb[..., 1]) >= 128
    d = distance_transform_edt(on) * px
    h = np.clip(d / bevel, 0, 1)
    return np.sin(h * np.pi / 2)
