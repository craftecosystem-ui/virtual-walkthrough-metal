import math
import os
import sys

import numpy as np
from PIL import Image

import ground
import paint
import panels
from base import BAY, BAY2, DOME, HEM, LOW, NIGHT, TIP, WIDE, drop
from lay import GOLD, OLD, Lay
from paint import V, flat, mix, noise, save, slope, smooth
from scipy.ndimage import gaussian_filter

ME = "gold"
FINE = float(os.environ.get("GOLD_COARSE", "1"))
line = lambda *p: np.array(p, float)
PI = math.pi


def ring(x, y, r, n=60):
    t = np.linspace(0, 2 * PI, n + 1)
    return np.stack([x + r * np.sin(t), y + r * np.cos(t)], 1)


def shape(x, y, high, wide, m=1.0, n=60, grow=0.0):
    t = np.linspace(0, 2 * PI, n + 1)
    a, b = drop(np.minimum(t, 2 * PI - t), y, y + high, wide, m)
    return np.stack([x + np.where(t > PI, -1, 1) * a, b], 1)


def rosette(s, x, y, r, n=8, g=.012, turn=0.0):
    for i in range(n):
        a = 2 * PI * i / n + turn
        d = np.array([math.sin(a), math.cos(a)])
        e = np.array([d[1], -d[0]])
        t = np.linspace(0, 2 * PI, 25)
        s.leaf(np.array([x, y]) + d * (r * .62) + (np.cos(t) * r * .36)[:, None] * d + (np.sin(t) * r * math.sin(PI / n) * .60)[:, None] * e, .006, r * .13)
    s.row(ring(x, y, r * 1.12), g * .75, close=True)
    s.grain(x, y, r * .20)
    s.row(ring(x, y, r * .20 + g * .8), g * .55, close=True)


def fine(name, sl, t, k=.6):
    out = paint.ROOMS / ME / f"{name}-normal.png"
    n = np.empty((*sl.shape[:2], 3), np.uint8)
    for i in range(0, len(sl), 512):
        v = np.dstack([-sl[i:i + 512] / k, np.ones(sl[i:i + 512].shape[:2], np.float32)])
        n[i:i + 512] = (v / np.linalg.norm(v, axis=2, keepdims=True) * .5 + .5) * 255 + .5
    im = Image.fromarray(np.ascontiguousarray(n[::-1]))
    im.save(out, compress_level=2)
    m = max(1, math.ceil(max(im.size) / 1024))
    (im.reduce(m) if m > 1 else im).save(paint.BELLS / "skins" / ME / "low" / out.name, compress_level=1)
    t[name]["normalScale"] = k
    paint.keep(ME, t)


def put(name, s, metres, t, **k):
    c, r, m, sl, dirt = s.sheet(**k) if "tone" in k else s.skin(**k)
    save(ME, name, c, r, m, sl, metres, t)
    if name in ("hem", "night", "dome"):
        fine(name, sl, t)
    print(f"  {name}: gold {s.share():.1%} of the picture, {s.grains_n} grains", flush=True)


def hem(t):
    W = 4 * BAY
    s = Lay(W, HEM, .0021 * FINE, seed=3)
    s.wire(line((-.06, .055), (W + .06, .055)), .016, .05)
    s.row(line((0, .108), (W - .04, .108)), .0235, gap=2.1, close=True)
    s.wire(line((-.06, .158), (W + .06, .158)), .010, .03)
    for i in range(8):
        x = (i + .5) * BAY / 8
        s.triangle(x, .180, BAY / 8 * (.88 if i % 2 else .62), .0108 if i % 2 else .0092)
        if i % 2:
            s.grain(x, .180 + BAY / 8 * .88 * .866 + .040, .017)
            s.grain(x, .180 + BAY / 8 * .88 * .866 + .076, .010)
        x += BAY
        for e in (-1, 1):
            s.wire(ground.spiral(x + e * .070, .285, .066, 2.0, e, PI if e > 0 else 0), .0085, .028)
        s.grain(x, .385, .020)
        x += BAY
        for e, l in ((-.5, .24), (0, .40), (.5, .24)):
            s.leaf(ground.turned_(ground.leaf(l, .052), e, (x, .185)), .014, .022)
        s.grain(x, .625, .012)
        x += BAY
        P = line((0, -.17), (.125, 0), (0, .17), (-.125, 0), (0, -.17)) + [x, .355]
        s.row(P, .0088, close=True)
        for h in range(7):
            a = 2 * PI * h / 6
            s.grain(x + (h < 6) * .034 * math.sin(a), .355 + (h < 6) * .034 * math.cos(a), .0155)
    top = HEM - .06
    s.wire(line((-.06, top), (W + .06, top)), .012, .036)
    s.row(line((0, top - .042), (W - .02, top - .042)), .012, close=True)
    for i in range(16):
        x = (i + .5) * BAY / 4
        s.row(shape(x, top - .30, .235, .060), .0072, close=True)
        s.grain(x, top - .235, .021)
    put("hem", s, (W, HEM), t, beat=.0004, ground=.56)


def night(t):
    W = 2 * BAY
    s = Lay(W, NIGHT, .0026 * FINE, seed=7)
    x = BAY * .5
    s.row(shape(x, LOW - .085, TIP - LOW + .26, WIDE + .085), .0200, close=True)
    x = BAY * 1.5
    s.row(shape(x, LOW - .125, TIP - LOW + .40, WIDE + .125), .0160, close=True)
    for i in range(2):
        s.wire(line((i * BAY + .115, -.03), (i * BAY + .115, NIGHT + .03)), .0065, .02)
        s.wire(line((i * BAY + BAY - .115, -.03), (i * BAY + BAY - .115, NIGHT + .03)), .0065, .02)
    ends = {0: (6.95, 5.95, 6.45, 5.65, 7.35), 1: (6.40, 7.45, 6.15, 6.95, 5.85)}
    for b in (0, 1):
        for i in range(5):
            x = (b + (i + 1) / 6) * BAY
            y = ends[b][i] + .35
            k = 1.15 if i % 2 == 0 else .9
            s.row(line((x, NIGHT + .02), (x, y + .43 * k)), (.0290, .0135), gap=2.7)
            s.row(shape(x, y, .40 * k, .105 * k), .0115, close=True)
            s.grain(x, y + .115 * k, .046 * k)
            s.grain(x, y - .044, .019)
    tone = np.zeros_like(s.h)
    shine = np.zeros_like(s.h)
    u = (np.arange(s.w) + .5)[None] * s.px % BAY
    edge = np.repeat((np.minimum(u, BAY - u) < .115).astype(np.float32), s.hh, 0)
    tone += .20 * edge
    shine += edge
    punch = edge.copy()
    v = (np.arange(s.hh) + .5)[:, None] * s.py
    tone += -.34 * smooth(5.2, 9.5, v)
    for b in (0, 1):
        for i in range(5):
            k = 1.15 if i % 2 == 0 else .9
            p = s.inside(shape((b + (i + 1) / 6) * BAY, ends[b][i] + .35, .40 * k, .105 * k))
            tone += .30 * p
            shine += .5 * p
            punch = np.maximum(punch, p)
    put("night", s, (W, NIGHT), t, tone=tone, shine=shine, punch=punch, blows=1.25, depth_of_gold=.8)


def dome(t):
    W = 2 * BAY2
    s = Lay(W, DOME, .0016 * FINE, seed=9)
    for b in (0, 1):
        for i in range(5):
            x = (b + (i + 1) / 6) * BAY2
            s.row(line((x, -.01), (x, DOME)), (.0120, .0190), gap=2.5)
        for e in (.052, BAY2 - .052):
            s.wire(line((b * BAY2 + e, -.03), (b * BAY2 + e, DOME + .03)), .004, .012)
    put("dome", s, (W, DOME), t, tone=-.36, pitch=.011, depth=.0005, blows=1.25, depth_of_gold=.8)


def rope(t):
    W, H = .48, .24
    n, m = int(512 / FINE), int(256 / FINE)
    x, y = np.meshgrid((np.arange(n) + .5) / n, (np.arange(m) + .5) / m)
    f = (x * 8 + y * 4) % 1
    d = np.abs(f - .5) * 2
    h = np.sqrt(np.maximum(1 - d ** 2, 0)) * .011
    a = noise(m, n, W / n, W, W / 12, 1.0, 4)
    fine = noise(m, n, W / n, W / 8, W / 90, .7, 6)
    dirt = np.clip(smooth(.72, .98, d) * .9 + .22 * smooth(.2, 2, a), 0, .92)
    save(ME, "rope", mix(GOLD * .95, OLD, dirt), .27 + .24 * dirt + .02 * fine, 1, slope(h + fine * .00005, W / n, True), (W, H), t)


def plain(t):
    n, W = int(1024 / FINE), 1.0
    a, b = noise(n, n, W / n, W, W / 8, 1.0, 11), noise(n, n, W / n, W / 6, W / 60, .8, 12)
    rub = gaussian_filter(np.random.default_rng(3).standard_normal((n, n)), (.7, 18), mode="wrap")
    dirt = np.clip(.40 * smooth(.3, 2.2, a) + .16 * smooth(0, 2.4, b), 0, .8)
    for name, shine in (("gold", .25), ("drops", .30)):
        save(ME, name, mix(GOLD * .96, OLD, dirt), shine + .20 * dirt + .02 * b, 1, slope((b * .00007 + rub * .00012) * (1 if name == "gold" else .25), W / n, True), (W, W), t)
    s = Lay(.24, .24, .24 / 512 * FINE, (True, True), 13)
    for j in range(8):
        for i in range(8):
            s.grain((i + (.5 if j % 2 else 0)) * .03, (j + .5) * .03, .0142 * (1 + s.rng.normal(0, .03)))
    c, r, m, sl, _ = s.skin(dark=((.16, .07, .02), (.24, .11, .035)), cloud=.24, beat=0)
    save(ME, "grains", c, np.clip(r, .27, .6), 1, sl, (.24, .24), t)
    n, W = int(1024 / FINE), 2.0
    a, b = noise(n, n, W / n, W, W / 10, 1.0, 21), noise(n, n, W / n, W / 8, W / 120, .8, 22)
    save(ME, "dark", mix(V(.020, .0125, .0110), V(.052, .030, .025), np.clip(.45 + .3 * a, 0, 1)), .52 + .05 * b + .04 * a, 0, slope(gaussian_filter(b, 1.5, mode="wrap") * .0002, W / n, True), (W, W), t)


def cloth(t):
    W = 1.2
    n = int(2048 / FINE)
    px = W / n
    x, y = np.meshgrid((np.arange(n) + .5) * px, (np.arange(n) + .5) * px)
    warp, weft = np.sin(2 * PI * x / W * 300), np.sin(2 * PI * y / W * 240)
    weave = np.maximum(warp, weft * .9)
    s = Lay(W, W, px, (True, True), 15)
    for j in range(4):
        for i in range(4):
            u, v = (i + (.5 if j % 2 else 0) + .25) * W / 4, (j + .5) * W / 4 - .07
            s.leaf(shape(u, v, .125, .036, 1.0, 40), 1, .004)
            for e in (-1, 1):
                k = np.linspace(0, 1, 14)
                s.wire(np.stack([u + e * (.052 * np.sin(k * PI * .8)), v + .01 + .105 * k], 1), .0032)
            s.grain(u, v - .014, .006)
    fig = gaussian_filter(s.on, .8, mode="wrap")
    a, b = noise(n, n, px, W, W / 6, 1.0, 31), noise(n, n, px, W / 12, W / 200, .6, 32)
    red = mix(V(.060, .0036, .0060), V(.125, .0070, .0105), np.clip(.45 + .22 * a + .10 * b + .10 * weave, 0, 1))
    red = red * (1 - .45 * fig)[..., None]
    fold = noise(n, n, px, W, W / 5, 1.6, 33) * .0042
    save(ME, "velvet", (red * .52)[::2, ::2], (.90 - .12 * fig + .03 * b)[::2, ::2], 0, slope((fold + fig * .0006)[::2, ::2], px * 2, True), (W, W), t, f0=.012)
    save(ME, "cloth", red, .74 - .24 * fig + .04 * b, 0, slope(fold + weave * .00010 + fig * .0006, px, True), (W, W), t)


def openwork(t):
    W, h = .90, 1.20
    s = Lay(W, h, .0011 * FINE, (False, False), 23)
    k = lambda P: np.asarray(P, float) + [.45, .03]
    a = np.linspace(0, 2 * PI, 90)
    half = lambda y: float(np.interp(y, *(lambda w, v: (v[::-1], w[::-1]))(*drop(np.linspace(0, PI, 300), 0, 1.14, .41))))
    for m, r in ((.965, .020), (.885, .0085)):
        w, v = drop(np.minimum(a, 2 * PI - a), 0, 1.14, .41)
        s.wire(k(np.stack([np.where(a > PI, -1, 1) * w * m, .34 + (v - .34) * m], 1)), r, .03)
    s.wire(k(line((0, .06), (0, 1.02))), .0095, .03)
    for y in (.15, .30, .46, .62, .77):
        r = (half(y) * .86 - .02) * .46
        for e in (-1, 1):
            s.wire(k(np.concatenate([line((0, y - r * 1.1)), ground.spiral(e * (r + .012), y, r, 2.0, e, PI if e > 0 else 0, 50)])), .0088, .028)
            s.grain(*k([[e * (r + .012), y]])[0], .017)
            s.leaf(k(ground.turned_(ground.leaf(r * .95, r * .22), e * .9, (e * .008, y + r * .55))), .006, .012)
    s.grain(.45, .95, .022)
    c, r, m, sl, _ = s.sheet(tone=0.0, cloud=.6, pitch=.012, depth=.0003)
    save(ME, "openwork", c, r, 1, sl, (W, h), t, cut=s.on)
    print(f"  openwork: gold {s.share():.1%}", flush=True)


def lace(t):
    W, h = 6.6, 2.75
    s = Lay(W, h, .0024 * FINE, seed=17)
    n = 12
    for i in range(n):
        x = (i + .5) * W / n
        s.wire(shape(x, .30, 1.75, W / n * .40, .8), .0150, .045)
        s.row(shape(x, .37, 1.52, W / n * .33, .8), .0085, close=True)
        for e in (-1, 1):
            for v, r, d in ((.68, .098, 1), (1.02, .072, -1), (1.30, .048, 1)):
                k = np.linspace(0, 1, 46)
                g = r * (1 - .80 * k)
                s.wire(np.stack([x + e * (.010 + r) + e * g * np.cos(k * 4.4 * PI + PI), v + d * g * np.sin(k * 4.4 * PI + PI)], 1), .0078)
                s.grain(x + e * (.010 + r), v, .014)
        s.wire(line((x, .32), (x, 1.90)), .0085, .025)
        rosette(s, x, .47, .070, 6, .008)
        x = i * W / n
        for v, r in ((1.62, .125), (2.05, .085), (.42, .055), (2.36, .055)):
            s.wire(ring(x, v, r), .0095, .03)
            for k in range(6):
                a = k * PI / 3
                s.wire(line((x, v), (x + r * math.sin(a), v + r * math.cos(a))), .0060)
            s.grain(x, v, .020)
        s.row(line((x, .52), (x, 1.44)), (.014, .008), gap=2.6)
        for v, wide_ in ((2.60, 0),):
            s.grain(x, v, .022)
            s.grain(x + W / n / 2, v, .022)
    for v, r in ((.05, .016), (.215, .012), (2.50, .012), (2.70, .014)):
        s.wire(line((-.06, v), (W + .06, v)), r, r * 3)
    s.row(line((0, .13), (W - .03, .13)), .026, close=True)
    x, y = np.meshgrid((np.arange(s.w) + .5) * s.px, (np.arange(s.hh) + .5) * s.py)
    step = W / n / 14
    row = np.floor(y / (step * .866))
    dx = (x / step + .5 * (row % 2)) % 1 - .5
    dy = (y / (step * .866)) % 1 - .5
    hole = 1 - smooth(.19, .26, np.hypot(dx, dy * .866))
    near = gaussian_filter(s.on, .011 / s.px, mode="wrap")
    hole = hole * (near < .10) * ((y > .27) & (y < 2.44))
    c, r, m, sl, _ = s.sheet(tone=.06, shine=.3, pitch=.012, depth=.0006, cloud=1.0)
    c = mix(c, V(.030, .014, .007), hole)
    m = m * (1 - hole)
    fall = .55 + .45 * np.exp(-((y - .7) / 1.1) ** 2)
    save(ME, "lace", c, r, m, sl, (W, h), t, glow=(np.clip(hole * fall, 0, 1), V(1.0, .48, .14) * .75))
    print(f"  lace: pierced {hole.mean():.1%}")
    print(f"  lace: gold {s.share():.1%}", flush=True)


def stands(t):
    W, h = .36, .48
    px = .00036 * FINE
    for name, kind in (("stand", 0), ("standb", 1), ("standc", 2)):
        s = Lay(W, h, px, (True, True), 40 + kind)
        if kind == 0:
            for j in range(4):
                for i in range(2):
                    x, y = (i + (.5 if j % 2 else 0) + .25) * W / 2, (j + .2) * h / 4
                    s.row(shape(x, y, .085, .025), .0019, close=True)
                    s.grain(x, y + .024, .0066)
                    s.grain(x, y - .008, .0028)
        elif kind == 1:
            for i in range(6):
                x = (i + .5) * W / 6
                s.row(line((x, 0), (x, h - .008)), .0036 if i % 2 else .0022, gap=2.4, close=True)
                s.wire(line((x + W / 12, -.01), (x + W / 12, h + .01)), .0019, .006)
        else:
            for j in range(6):
                y = j * h / 6
                s.wire(line((-.06, y + .010), (W + .06, y + .010)), .0021, .0066)
                for i in range(6):
                    s.triangle((i + .5 * (j % 2) + .25) * W / 6, y + .016, .036, .0019)
        c, r, m, sl, _ = s.skin(cloud=.36, beat=.0002)
        save(ME, name, c, r, m, sl, (W, h), t)
        print(f"  {name}: gold {s.share():.1%}", flush=True)


def ribs(t):
    W, h = .48, .48
    for name in ("braid", "scroll"):
        s = Lay(W, h, W / 512 * FINE, (True, True), 91)
        k = np.linspace(-.05, 1.05, 90)
        if name == "braid":
            for e in range(4):
                s.wire(np.stack([k * W, h * (e + .5) / 4 + .036 * np.sin(k * 4 * PI)], 1), .019, .034)
                s.wire(np.stack([k * W, h * (e + .5) / 4 - .036 * np.sin(k * 4 * PI)], 1), .019, .034)
                s.row(line((0, h * e / 4), (W, h * e / 4)), .012, close=True)
        else:
            for e in range(4):
                y = h * (e + .5) / 4
                s.wire(line((-.05, h * e / 4), (W + .05, h * e / 4)), .009, .024)
                for i in range(6):
                    s.wire(ground.spiral((i + .5) * W / 6, y, .037, 1.8, 1 if i % 2 else -1, 0, 30), .0062, .02)
                    s.grain((i + .5) * W / 6, y, .010)
        c, r, m, sl, _ = s.sheet(tone=-.45, cloud=.48, pitch=.012, depth=.0003)
        save(ME, name, c, r, 1, sl, (W, h), t)


def floor(t):
    ground.floor(t, FINE)
    ground.isle(t, FINE)


def panel(t):
    fine("panel", panels.paint(t, FINE), t)


def fence(t):
    W, h = .40, .80
    s = Lay(W, h, W / 512 * FINE, (True, True), 61)
    for i in range(2):
        x = (i + .5) * W / 2
        s.wire(shape(x, .12, .56, .074, .8), .0072, .021)
        s.wire(line((x, .66), (x, .82)), .0050)
        s.wire(line((x, -.02), (x, .13)), .0050)
        s.wire(shape(x, .20, .27, .034), .0048)
        s.grain(x, .255, .0150)
        s.wire(line((x - W / 4, -.02), (x - W / 4, h + .02)), .0060, .018)
        for v in (.30,):
            for e in (-1, 1):
                s.wire(line((x + e * .072, v), (x + e * W / 4, v)), .0045)
        s.wire(ring(x, .73, .030), .0042)
    a = noise(s.hh, s.w, s.px, W, W / 8, 1, 62)
    bright = np.zeros_like(s.on)
    y = (np.arange(s.hh) + .5)[:, None] * s.py
    x = (np.arange(s.w) + .5)[None] * s.px
    for i in range(2):
        bright = np.maximum(bright, (np.hypot(x - (i + .5) * W / 2, y - .255) < .0155).astype(np.float32))
    colour = mix(mix(V(.012, .009, .0085), V(.030, .021, .018), np.clip(.5 + .3 * a, 0, 1)), GOLD * .92, bright)
    save(ME, "fence", colour, .34 - .12 * bright, bright, slope(s.h, s.px, True), (W, h), t, cut=s.on)


def lights(t):
    flat(ME, "deep", (.012, .0035, .0035), t, rough=.80)
    flat(ME, "lac", (.20, .0055, .0085), t, rough=.42)
    flat(ME, "wire", (.99, .765, .345), t, rough=.23, metal=1)
    flat(ME, "liner", (.085, .036, .012), t, rough=.62)
    flat(ME, "felt", (.020, .0125, .0095), t, rough=.86)
    s = Lay(1.0, 1.0, FINE / 1024, (True, True), 71)
    c, r, m, sl, _ = s.sheet(tone=0.0, pitch=.012, depth=.0006, cloud=1.0)
    save(ME, "sheet", c, r, m, sl, (1.0, 1.0), t)
    save(ME, "petal", c * V(.245, .197, .075), r + .08, m, sl, (1.0, 1.0), t)
    flat(ME, "pearl", (.86, .74, .58), t, glow=(6.4, 4.9, 3.0), rough=.35)
    flat(ME, "lampglow", (1, .74, .44), t, glow=(12, 8.2, 4.6))
    flat(ME, "channel", (.8, .5, .3), t, glow=(2.6, 1.55, .72))


ALL = dict(hem=hem, night=night, dome=dome, rope=rope, plain=plain, cloth=cloth, openwork=openwork, lace=lace, stands=stands, floor=floor, ribs=ribs, panel=panel, fence=fence, lights=lights)


def main(names=()):
    t = paint.table(ME)
    for k in names or ALL:
        ALL[k](t)


if __name__ == "__main__":
    main(sys.argv[1:])
