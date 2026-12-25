import json
import math
import sys
import time

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter

import paint
from form import BELLS, Form
from paint import Area, V, mix, save, smooth
from thread_wall import CELL, FIGURES, LACE, Draw, between, cell, dancer, pattern, ring, spiral, spl, zig
from yarn import Yarn

ME = "thread"
WARM, DEEP = V(.86, .635, .345), V(.105, .056, .026)
rng = lambda k: np.random.default_rng(7000 + k)


def cast(Y, size=.006, wear=.5, age=.4, rough=(.27, .60), tone=.10, k=0, bright=WARM, dark=DEEP, sigma=.6, clear=None):
    A = Area(Y.w, Y.h, Y.px, 0, 0, py=Y.py)
    h = Y.hollow(size)
    big, mid = A.stain(Y.W if Y.wrap[0] else 2.3, 0, (.13 + k * .37, .41)), A.stain((Y.W if Y.wrap[0] else 1.6) / 4, 0, (.53, .07 + k * .21))
    low, crest = smooth(.02, .42, h), smooth(.02, .36, -h)
    hue = np.sin(Y.I * 12.9898 + 4.1) * 43758.5453
    hue = hue - np.floor(hue)
    old = smooth(.35, .95, big[..., 1] * .6 + mid[..., 0] * .4) * age
    dirt = np.clip(.92 * low + .55 * old * (1 - .6 * crest * wear) + .10 * (1 - crest) + .85 * ((Y.I < 0) & (Y.Z > -.9)), 0, 1)
    c = mix(bright, dark, dirt) * (1 - tone + 2 * tone * hue)[..., None]
    c = c * (1 + .16 * wear * crest * (1 - old))[..., None]
    r = rough[0] + (rough[1] - rough[0]) * np.clip(dirt + .25 * (mid[..., 1] - .5), 0, 1) - .05 * wear * crest
    return np.minimum(c, .98), np.clip(r, .12, .9), Y.slope(sigma)


def burrs(Y, n, k, r=(.0011, .0026)):
    q = rng(k)
    for _ in range(n):
        x, y = q.uniform(0, Y.W) + Y.x0, q.uniform(0, Y.H) + Y.y0
        i, j = min(Y.h - 1, int((y - Y.y0) / Y.py)), min(Y.w - 1, int((x - Y.x0) / Y.px))
        if Y.Z[i, j] > -.9:
            s = q.uniform(*r)
            Y.lay(np.array([(x, y), (x + q.normal(0, s), y + q.normal(0, s))]), s * .8, float(Y.Z[i, j]) - s * .45)


def thumbs(Y, n, k, size=(.017, .012), deep=.0022):
    q = rng(k)
    for _ in range(n):
        s = q.uniform(.8, 1.15)
        Y.press((q.uniform(0, Y.W) + Y.x0, q.uniform(0, Y.H) + Y.y0), q.uniform(0, math.pi), size[0] * s, size[1] * s, deep * q.uniform(.7, 1.2))


def wave(q, length, amp, waves=3):
    a = q.normal(0, 1, waves) / np.arange(1, waves + 1)
    f = q.uniform(0, 2 * np.pi, waves)
    return lambda t: amp * sum(a[i] * np.sin(2 * np.pi * (i + 1) * t / length + f[i]) for i in range(waves))


def wound(table):
    W, H = .56, .28
    Y = Yarn(W, H, 1536, 768, wrap=(True, True))
    q = rng(1)
    n = 76
    t = np.linspace(0, H, 90)
    for i in range(n):
        x = (i + .5) * W / n
        w = wave(q, H, .0007)
        Y.lay(np.stack([x + w(t), t], 1), .0041 * q.uniform(.90, 1.12), q.normal(0, .0004))
    thumbs(Y, 3, 2)
    burrs(Y, 34, 3)
    c, r, s = cast(Y, .0034, k=1)
    save(ME, "wound", c, r, 1, s, (W, H), table)


def bundle(table):
    W, H = .56, .28
    Y = Yarn(W, H, 1536, 768, wrap=(True, True))
    q = rng(4)
    n = 26
    t = np.linspace(0, W, 160)
    for i in range(n):
        w = wave(q, W, .0010, 5)
        Y.lay(np.stack([t, (i + .5) * H / n + w(t)], 1), .0060 * q.uniform(.92, 1.10), q.normal(0, .0005))
    v = np.linspace(0, H, 90)
    for x in (.075, .355):
        for j in range(5):
            w = wave(q, H, .0006)
            Y.lay(np.stack([x + j * .0093 + w(v), v], 1), .0050 * q.uniform(.94, 1.08), .0046)
    for i in range(0, n, 2):
        Y.lay(np.stack([.235 + .012 * np.sin(np.linspace(0, 2 * np.pi, 40)) * (1 if i % 4 else -1), (i + .5 + np.linspace(-.9, .9, 40)) * H / n], 1), .0034, .0044)
    thumbs(Y, 3, 5)
    burrs(Y, 30, 6)
    c, r, s = cast(Y, .0040, k=2)
    save(ME, "bundle", c, r, 1, s, (W, H), table)


def braid(Y, y0, wide, length, turns, r, side=1, threads=3, base=0.0, k=0):
    q = rng(20 + k)
    t = np.linspace(0, length, 60 * turns + 1)
    p = 2 * np.pi * turns * t / length
    order = np.argsort([0, 1, 2])
    for j in order:
        a = p + 2 * np.pi * j / 3
        y, z = wide * np.sin(a), 1.55 * r * np.sin(2 * a) * side
        dy = np.gradient(y, t)
        n = np.stack([-dy, np.ones_like(dy)], 1) / np.hypot(dy, 1)[:, None]
        for i in range(threads):
            o = (i - (threads - 1) / 2) * r * 1.82
            Y.lay(np.stack([t, y0 + y], 1) + n * o, r * q.uniform(.95, 1.05), base + z)


def plait(table):
    W, H = .48, .24
    Y = Yarn(W, H, 1536, 768, wrap=(True, True))
    t = np.linspace(0, W, 200)
    for b in range(2):
        y0 = (b + .5) * H / 2
        for e in (-1, 1):
            Y.lay(np.stack([t, np.full(200, y0 + e * .0560)], 1), .0056, .000)
        Y.lay(np.stack([t, np.full(200, y0)], 1), .030, -.030)
        braid(Y, y0, .0265, W, 3, .0072, 1 if b else -1, 3, .004, b)
    thumbs(Y, 3, 7, (.016, .012), .0024)
    burrs(Y, 30, 8)
    c, r, s = cast(Y, .0060, k=3)
    save(ME, "plait", c, r, 1, s, (W, H), table)


def coil(table):
    W = H = .32
    Y = Yarn(W, H, 1024, 1024, wrap=(True, True))
    q = rng(9)
    for i in range(2):
        for j in range(2):
            c = ((i + .5) * W / 2, (j + .5) * H / 2)
            Y.lay(spiral(c, .004, .0715, 5.2, q.uniform(0, 6), 1 if (i + j) % 2 else -1, 260), .0067)
    for i in range(2):
        for j in range(2):
            c = (i * W / 2, j * H / 2)
            Y.lay(ring(c, .0215), .0052, -.002)
            Y.ball(c, .0135, .000)
    for i in range(2):
        for j in range(2):
            for e in range(4):
                a = e * np.pi / 2
                Y.ball((i * W / 2 + .0385 * math.cos(a), j * H / 2 + .0385 * math.sin(a)), .0072, -.002)
    Y.Z = np.maximum(Y.Z, -.0085)
    thumbs(Y, 3, 10, (.017, .013), .0026)
    burrs(Y, 22, 11)
    c, r, s = cast(Y, .0052, k=4)
    save(ME, "coil", c, r, 1, s, (W, H), table)


def knot(table):
    W, H = .64, .32
    Y = Yarn(W, H, 2048, 1024)
    q = rng(12)
    for i in range(2):
        c = (.16 + .32 * i, .16)
        w = wave(q, 1, .0012, 5)
        P = spiral(c, .004, .152, 7.6, 1.0 + i, 1 if i else -1, 700)
        d = P - c
        L = np.maximum(np.linalg.norm(d, axis=1), 1e-6)
        P = P + d / L[:, None] * w(np.linspace(0, 1, 700))[:, None]
        Y.lay(P, .0098 * (1 + .05 * np.sin(np.linspace(0, 40, 700))))
    Y.Z = np.maximum(Y.Z, -.004)
    for i in range(2):
        c = np.array([.16 + .32 * i, .16])
        Y.press(c + [.004, -.003], .9 + i, .030, .022, .0062)
        for a in (.6 + i, 2.9 + i, 4.7 + i):
            Y.press(c + .095 * np.array([math.cos(a), math.sin(a)]), a + 1.3, .024, .017, .0036)
    burrs(Y, 24, 13)
    c, r, s = cast(Y, .0066, k=5, sigma=.7)
    save(ME, "knot", c, r, 1, s, (W, H), table)


def spread(Y, *arrays):
    on = Y.Z > -.9
    d, (i, j) = distance_transform_edt(~on, return_indices=True)
    e = distance_transform_edt(on)
    cut = np.clip((e - d) * .25 + .5, 0, 1)
    return [a[i, j] for a in arrays], cut


def open_(cells, across, name, metres, table, size, k):
    parts = []
    for n, Y in cells:
        burrs(Y, 50, 40 + n, (.0022, .0042))
        c, r, s = cast(Y, size, k=k + n, age=.5, sigma=.7)
        (c, r, s), cut = spread(Y, c, r, s)
        parts.append((c.astype(np.float32), r.astype(np.float32), s.astype(np.float32), cut.astype(np.float32)))
    rows = [parts[i:i + across] for i in range(0, len(parts), across)][::-1]
    join = lambda i: np.concatenate([np.concatenate([p[i] for p in r], 1) for r in rows])
    save(ME, name, join(0), join(1), 1, join(2), metres, table, cut=join(3))


def figures(table):
    open_(((k, cell(k, 1024, 1216)) for k in range(8)), 4, "figures", (4 * CELL[0], 2 * CELL[1]), table, .011, 6)


def lace(table):
    open_(((k, pattern(k, 512, 608)) for k in range(8)), 4, "lace", (4 * LACE[0], 2 * LACE[1]), table, .011, 14)


class Slim:
    def __init__(self, yarn, k):
        self.y, self.k = yarn, k

    def lay(self, P, r, z=0.0):
        self.y.lay(P, r * self.k, z * self.k)

    def ball(self, c, r, z=0.0):
        self.y.ball(c, r * self.k, z * self.k)


def band(table):
    W, H = 1.55, 1.30
    Y = Yarn(W, H, 2048, 1718, wrap=(True, False))
    B, M, T = .0125, .0092, .0070
    t = np.linspace(0, W, 200)
    flat = lambda y, r: Y.lay(np.stack([t, np.full(200, y)], 1), r)
    flat(.440, .010), flat(.012, .010)
    for i in range(10):
        x, e = (i + .5) * W / 10, 1 if i % 2 else -1
        Y.lay(spiral((x, .325), .006, .062, 3.0, -math.pi / 2, e), M)
        Y.lay(spiral((x, .165), .006, .046, 2.4, math.pi / 2, -e), M)
        Y.lay([(x, .262), (x, .212)], M), Y.lay([(x, .390), (x, .440)], M), Y.lay([(x, .118), (x, .012)], M)
        Y.ball((x, .070), .019)
        u = i * W / 10
        Y.lay(spl((u, .440), (u - .030, .330), (u + .030, .220), (u - .030, .110), (u, .012), n=60), T)
        Y.ball((u + .026, .345), .0125), Y.ball((u - .026, .110), .0125), Y.ball((u - .024, .215), .0125)
    flat(.512, .013), flat(1.288, .013)
    flat(.600, .010), flat(1.200, .010)
    n = 14
    for y0, y1 in ((.512, .600), (1.200, 1.288)):
        P = [((i / 2) * W / n, y0 + .010 if i % 2 else y1 - .010) for i in range(2 * n + 1)]
        Y.lay(spl(*P, n=420), T)
        for i in range(n):
            Y.ball((i * W / n, (y0 + y1) / 2 - .012), .0095)
    for i in range(2):
        x0 = (i + .5) * W / 2
        d = Draw(Slim(Y, .80), 1 if i else -1, .475 if i else .50, (x0 + (.066 if i else .005), .823))
        (FIGURES[3] if i else FIGURES[7])(d)
    for i in range(2):
        x = i * W / 2
        Y.lay([(x, .600), (x, 1.200)], B)
        for e in (1, -1):
            for y, r in ((.700, .060), (.840, .052), (.965, .058), (1.095, .050)):
                Y.lay(spiral((x + e * (r + .016), y), .006, r, 2.6, math.pi if e > 0 else 0, e), M)
    for x in (.18, .60, .955, 1.375):
        Y.lay(spiral((x, .640), .005, .026, 1.8, -math.pi / 2, 1), T)
    print('band tied', Y.tie(T))
    burrs(Y, 160, 15, (.0014, .003))
    c, r, s = cast(Y, .007, k=8, sigma=.7)
    (c, r, s), cut = spread(Y, c, r, s)
    save(ME, "band", c, r, 1, s, (W, H), table, cut=cut)


def stand(table):
    W, H, w, h = .40, .56, 960, 1344
    dull = dict(bright=V(.70, .47, .235), dark=V(.070, .038, .019), age=.55, wear=.45)
    Y = Yarn(W, H, w, h, wrap=(True, True))
    t = np.linspace(0, W, 120)
    q = rng(16)
    y = .0045
    while y < H - .002:
        k = int(y / .14)
        f = y - k * .14
        if .052 < f < .100:
            y = k * .14 + .1002
            continue
        Y.lay(np.stack([t, y + wave(q, W, .0006)(t)], 1), .0050 * q.uniform(.93, 1.08))
        y += .0088
    for k in range(4):
        y0 = k * .14 + .076
        if k % 2:
            braid(Y, y0, .0135, W, 5, .0044, 1, 2, .001, 5 + k)
        else:
            for i in range(8):
                Y.lay(spiral(((i + .5) * W / 8, y0), .003, .0205, 2.6, 0, 1 if i % 2 else -1), .0040)
            for i in range(8):
                Y.ball((i * W / 8, y0 + .015), .0050), Y.ball((i * W / 8, y0 - .015), .0050)
    Y.Z = np.maximum(Y.Z, -.0050)
    thumbs(Y, 3, 17, (.015, .011), .0018)
    burrs(Y, 24, 18, (.0009, .002))
    c, r, s = cast(Y, .0036, k=9, **dull)
    save(ME, "stand", c, r, 1, s, (W, H), table)

    Y = Yarn(W, H, w, h, wrap=(True, True))
    for j in range(4):
        y = j * .14
        for e in (0, .0085):
            Y.lay(np.stack([t, np.full(120, y + e)], 1), .0044)
        for i in range(4):
            x = (i + .5 * (j % 2)) * W / 4
            Y.lay(spiral((x + .05, y + .0745), .004, .0480, 4.6, 1.0, 1 if (i + j) % 2 else -1, 240), .0049)
            P = [(x + .0 + .004 * math.sin(v * 9), y + .022 + v * .105) for v in np.linspace(0, 1, 40)]
            Y.lay(np.array(P), .0036), Y.ball((x, y + .0745), .0085, .001)
            for a in np.linspace(0, 2 * np.pi, 13)[:-1] + .26:
                p = (x + .05 + .0555 * math.cos(a) * .86, y + .0745 + .0555 * math.sin(a))
                if abs(p[0] - x) > .010 and abs(p[0] - x - .1) > .010:
                    Y.ball(p, .0034)
    Y.Z = np.maximum(Y.Z, -.0046)
    thumbs(Y, 3, 19, (.015, .011), .0018)
    burrs(Y, 24, 20, (.0009, .002))
    c, r, s = cast(Y, .0038, k=10, **dull)
    save(ME, "standb", c, r, 1, s, (W, H), table)

    Y = Yarn(H, W, h, w, wrap=(True, True))
    t = np.linspace(0, H, 200)
    for b in range(4):
        y0 = (b + .5) * W / 4
        Y.lay(np.stack([t, np.full(200, y0)], 1), .022, -.022)
        braid(Y, y0, .0205, H, 5, .0058, 1 if b % 2 else -1, 3, .003, 30 + b)
        for e in (-.043, .043):
            Y.lay(np.stack([t, np.full(200, y0 + e)], 1), .0052, .0005)
    thumbs(Y, 2, 21, (.015, .011), .0018)
    burrs(Y, 24, 22, (.0009, .002))
    c, r, s = cast(Y, .0046, k=11, **dull)
    turn = lambda a: np.swapaxes(a, 0, 1)
    save(ME, "standc", turn(c), turn(r), 1, np.stack([turn(s[..., 1]), turn(s[..., 0])], -1), (W, H), table)


def old(table):
    from PIL import Image
    room, low = paint.ROOMS / ME, BELLS / "skins" / ME / "low"
    for k in ("wound", "bundle", "figures", "lace"):
        a = np.asarray(Image.open(room / f"{k}-colour.png")).astype(np.float32) / 255
        c = np.where(a[..., :3] <= .04045, a[..., :3] / 12.92, ((a[..., :3] + .055) / 1.055) ** 2.4)
        grey = c @ np.array([.2126, .7152, .0722], np.float32)
        crest = smooth(.18, .50, grey)[..., None]
        c = (c * .45 + grey[..., None] * V(1.12, .98, .80) * .55) * (.20 + .16 * crest)
        c = np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
        out = np.dstack([c, a[..., 3:]]) if a.shape[2] == 4 else c
        im = Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8))
        im.save(room / f"{k}old-colour.png", compress_level=2)
        n = max(1, math.ceil(max(im.size) / 2048))
        (im.reduce(n) if n > 1 else im).save(low / f"{k}old-colour.png", compress_level=1)
        table[k + "old"] = table[k] | {"colour": f"{k}old-colour.png"}


def wax(table):
    W = .30
    Y = Yarn(W, W, 1024, 1024, wrap=(True, True), base=0.0)
    q = rng(77)
    thumbs(Y, 34, 78, (.0135, .0095), .0009)
    for i in range(26):
        x, y, a = q.uniform(0, W), q.uniform(0, W), q.normal(.25, .16)
        t = np.linspace(0, q.uniform(.03, .10), 30)
        Y.lay(np.stack([x + t * math.cos(a), y + t * math.sin(a) + .004 * np.sin(t * 40)], 1), .0011, -.00085)
    A = Area(1024, 1024, W / 1024)
    m, f = A.stain(W, 0, (.21, .37)), A.stain(W / 3, 0, (.6, .15))
    h = Y.hollow(.004)
    c = mix(V(.036, .0235, .0165), V(.021, .0145, .0115), m[..., 1]) * (1 + .35 * smooth(.0, .4, -h))[..., None]
    save(ME, "wax", c, .44 + .16 * f[..., 0] - .06 * smooth(0, .4, -h), 0, Y.slope(1.0), (W, W), table)


def plain(table):
    n, tile = 1024, 2.4
    A = Area(n, n, tile / n)
    m, f = A.stain(tile / 2, 0, (.4, .1)), A.stain(tile / 6, 0, (.3, .7))
    save(ME, "black", mix(V(.085, .050, .026), V(.20, .125, .062), m[..., 1]), .40 + .16 * f[..., 0], 1, A.slope("beat", tile / 2, .16), (tile, tile), table)
    n, tile = 512, 1.3
    A = Area(n, n, tile / n)
    m = A.stain(tile, 0)
    save(ME, "polish", mix(V(.080, .042, .020), V(.16, .088, .042), m[..., 1]), .16 + .12 * m[..., 0], 1, A.slope("beat", tile / 2, .10), (tile, tile), table)
    paint.ring(ME, table, metal="brass", old=(.36, .215, .095), rough=(.17, .44))
    paint.pearl(ME, table)


if __name__ == "__main__":
    (BELLS / "skins" / ME).mkdir(parents=True, exist_ok=True)
    f = BELLS / "skins" / ME / "table.json"
    t = time.time()
    for w in sys.argv[1:] or ["wound", "bundle", "plait", "coil", "knot", "figures", "lace", "band", "stand", "plain", "old", "wax"]:
        table = json.loads(f.read_text()) if f.exists() else {}
        globals()[w](table)
        f.write_text(json.dumps(table, indent=1))
        print(w, round(time.time() - t, 1), "s", flush=True)
