import json
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom

sys.path.insert(0, str(Path(__file__).parent))
from png16 import write as png16

Image.MAX_IMAGE_PIXELS = None
HERE = Path(__file__).resolve().parents[1]
SKIN, OUT = HERE / "skins", HERE / "skins/tiles"
K = 1.5
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
near = lambda x, step: (x / step - np.floor(x / step) - .5) * step
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
C = lambda *v: np.array(v, np.float32)
mix = lambda a, b, m: a + (b - a) * m[..., None]


def noise(h, w, beta, seed, lo=1.0, hi=None, stretch=1.0):
    rng = np.random.default_rng(seed)
    fy, fx = np.fft.fftfreq(h)[:, None] * h, np.fft.rfftfreq(w)[None] * w
    f = np.hypot(fy * (w / h if h != w else 1) * stretch, fx)
    s = np.where((f >= lo) & (f <= (hi or w / 2)), 1 / np.maximum(f, 1) ** beta, 0)
    g = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((h, w))) * s, (h, w))
    a, b = np.percentile(g, [1, 99])
    return ((g - a) / (b - a)).astype(np.float32)


def slopes(h, px, py):
    return (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px), (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * py)


def save(name, tile, colour, rough, metal, h, extra=None, relief=1.0, slope=None):
    OUT.mkdir(exist_ok=True)
    H, W = h.shape
    sx, sy = slopes(h.astype(np.float64), tile[0] / W, tile[1] / H)
    s = np.dstack([sx, sy]) * relief + (0 if slope is None else np.dstack(slope))
    s = s / np.maximum(1, np.linalg.norm(s, axis=2, keepdims=True) / K)
    lo, hi = np.percentile(h, [.2, 99.8])
    png16(OUT / f"{name}-slope.png", np.clip(np.dstack([.5 + s[..., 0] / (2 * K), .5 + s[..., 1] / (2 * K), (h - lo) / max(hi - lo, 1e-9)]), 0, 1)[::-1])
    Image.fromarray((np.clip(srgb(colour), 0, 1) * 255 + .5).astype(np.uint8)[::-1]).save(OUT / f"{name}-colour.png", compress_level=1)
    Image.fromarray((np.clip(np.dstack([rough, metal, np.ones_like(rough) if extra is None else extra]), 0, 1) * 255 + .5).astype(np.uint8)[::-1]).save(OUT / f"{name}-shine.png", compress_level=1)
    meta = json.loads((OUT / "tiles.json").read_text()) if (OUT / "tiles.json").exists() else {}
    meta[name] = {"tile": [float(v) for v in tile], "size": [W, H], "slope": K, "deep": float(hi - lo)}
    (OUT / "tiles.json").write_text(json.dumps(meta, indent=1))
    d = np.degrees(np.arctan(np.linalg.norm(s, axis=2)))
    print(name, (W, H), "tile", tile, "slope deg p50 p95 max", np.percentile(d, [50, 95, 100]).round(1), "rough", np.percentile(rough, [5, 50, 95]).round(2), "colour", colour.reshape(-1, 3).mean(0).round(3), flush=True)


def beaten(name, n):
    z = np.load(SKIN / f"{name}.npz")
    h = z["h"]
    k = h.shape[0] // n
    if k > 1:
        h = h.reshape(n, k, n, k).mean((1, 3))
    lo, hi = np.percentile(h, [.2, 99.8])
    return h.astype(np.float32), ((h - lo) / (hi - lo)).astype(np.float32)


def rivets(h, x, y, R, H, seen=None):
    d2 = x * x + y * y
    dome = H * np.maximum(1 - d2 / (R * R), 0) ** .8
    ring = np.exp(-((np.sqrt(d2) - R * 1.12) / (R * .22)) ** 2)
    m = 1.0 if seen is None else seen
    return h + dome * m, ring * m, (d2 < R * R) * m


def plates(X, Y, wide, high, step, R, H, gap, lap, rng, pillow, tilt):
    row = np.floor(Y / high).astype(int)
    U = X + (row % 2) * wide / 2
    col = np.floor(U / wide).astype(int)
    n = int(round(X.max() / wide + .01)) or 1
    u, v = U - (col + .5) * wide, Y - (row + .5) * high
    key = (row % 2) * 7 + (col % n)
    k = np.unique(key)
    ax, ay, az = (dict(zip(k, rng.normal(0, s, len(k)))) for s in (tilt, tilt, lap * .3))
    look = lambda d: np.vectorize(d.get, otypes=[np.float32])(key)
    h = pillow * ((1 - (2 * u / wide) ** 2) + (1 - (2 * v / high) ** 2)) * .5 + look(ax) * u + look(ay) * v
    h += lap * (.5 - u / wide) + lap * (.5 - v / high)
    ex, ey = wide / 2 - np.abs(u), high / 2 - np.abs(v)
    dirt = np.maximum(np.exp(-(ex / .010) ** 2), np.exp(-(ey / .010) ** 2))
    seam = np.maximum(np.exp(-(ex / .0022) ** 2), np.exp(-(ey / .0022) ** 2))
    a = rivets(h, u + wide / 2 - gap, near(Y, step), R, H, ey > step * .4)
    b = rivets(a[0], near(U, step), v + high / 2 - gap, R, H)
    return b[0] - seam * lap * .25, np.maximum(a[1], b[1]), np.maximum(a[2], b[2]), dirt, seam, look(dict(zip(k, rng.random(len(k)))))


def grid(tile, size):
    W, H = size
    return np.meshgrid((np.arange(W) + .5) / W * tile[0], (np.arange(H) + .5) / H * tile[1])


def iron():
    tile, size = (2.4, 4.8), (2048, 4096)
    X, Y = grid(tile, size)
    rng = np.random.default_rng(4)
    blow, hn = beaten("forge", 2048)
    blow, hn = np.tile(blow, (2, 1)), np.tile(hn, (2, 1))
    h, ring, head, dirt, seam, tone = plates(X, Y, 1.2, 2.4, .12, .0165, .0105, .046, .0055, rng, .004, .0035)
    n1, n2, n3 = noise(4096, 2048, 1.35, 11, 2), noise(4096, 2048, 1.0, 12, 8), noise(4096, 2048, .55, 13, 40, 500)
    who = np.load(SKIN / "forge.npz")["who"]
    k = who.shape[0] // 2048
    who = np.tile(who[::k, ::k], (2, 1))
    face = gaussian_filter(who, .8, mode="wrap")
    lost = smooth(.955, .985, who * .62 + n2 * .30 + n3 * .22 + n1 * .10)
    lost = np.maximum(lost, smooth(.93, .97, n3 * .55 + n2 * .50))
    flake = smooth(.35, .65, gaussian_filter(lost, .9, mode="wrap"))
    thin = smooth(.30, .70, gaussian_filter((who < .10).astype(np.float32), 1.2, mode="wrap")) * smooth(.35, .6, n1) * (1 - flake)
    h = h + blow * .95 * (1 - head * .9) - (flake * .00040 + thin * .00016)
    rub = smooth(.80, 1.0, hn) * smooth(.35, .75, n2) * (1 - flake)
    scale = mix(mix(C(.078, .080, .087), C(.125, .112, .103), smooth(.35, .75, n1)), C(.088, .104, .138), smooth(.60, .90, n2) * .7)
    scale = scale * (.72 + .56 * face)[..., None]
    colour = mix(scale, C(.128, .118, .112), thin * .8)
    colour = mix(colour, C(.300, .285, .270), flake * .85)
    colour = mix(colour, C(.205, .200, .196), rub * .50 + head * .30)
    rust = np.clip(dirt * .55 * smooth(.35, .8, n2) + ring * .55 * smooth(.3, .7, n1) + smooth(.88, 1.0, n1 * .5 + n2 * .5) * .8, 0, 1)
    colour = mix(colour, C(.105, .052, .026), rust)
    colour = colour * (1 - .65 * np.clip(seam + ring * .7, 0, 1))[..., None]
    rough = .43 + .07 * (n3 - .5) + .10 * (face - .5) - .10 * rub - .06 * flake - .08 * head + .34 * rust + .04 * thin
    save("iron", tile, colour, rough, 1 - rust * .75, gaussian_filter(h, .7, mode="wrap"))


def brass():
    tile, size = (4.8, 4.8), (2048, 2048)
    n1, n2 = noise(2048, 2048, 1.5, 71, 1), noise(2048, 2048, 1.0, 72, 6)
    wave, swell = noise(2048, 2048, 1.6, 73, 5, 26), noise(2048, 2048, 2.0, 74, 2, 9)
    f = lambda a, r: a / np.sqrt(np.mean(np.square(np.dstack(slopes(a.astype(np.float64), 4.8 / 2048, 4.8 / 2048))))) * r
    h = f(gaussian_filter(wave, 5, mode="wrap"), .0016) + f(swell, .0022)
    m = smooth(.62, 1.05, n1 * .62 + n2 * .38)
    colour = mix(C(.910, .748, .405), C(.50, .325, .140), m)
    save("brass", tile, colour, .062 + .15 * m + .02 * (n2 - .5), 1 - .05 * m, h)


def copper():
    tile, size = (2.4, 4.8), (2048, 4096)
    X, Y = grid(tile, size)
    rng = np.random.default_rng(6)
    blow, hn = beaten("beat", 2048)
    blow, hn = np.tile(blow, (2, 1)), np.tile(hn, (2, 1))
    h, ring, head, dirt, seam, tone = plates(X, Y, 2.4, 2.4, .075, .0092, .0048, .026, .0026, rng, .003, .0016)
    n1, n2, n3 = noise(4096, 2048, 1.5, 21, 1), noise(4096, 2048, 1.1, 22, 4), noise(4096, 2048, .6, 23, 30, 400)
    m = smooth(.42, .98, n1 * .62 + n2 * .38 + (hn - .42) * .55 + dirt * .20)
    colour = mix(C(.955, .638, .538), C(.30, .13, .085), m)
    colour = mix(colour, C(.72, .36, .24), smooth(.5, .9, n2) * .35)
    colour = colour * (1 - .75 * np.clip(seam + ring * .55, 0, 1))[..., None]
    rough = .135 + .27 * m + .04 * (n3 - .5) + .10 * np.clip(seam + ring, 0, 1)
    save("copper", tile, colour, rough, 1 - .10 * m, h + blow * (1 - head * .9))


def verdigris():
    tile, size = (2.4, 2.4), (2048, 2048)
    X, Y = grid(tile, size)
    blow, hn = beaten("beat", 2048)
    n1, n2, n3 = noise(2048, 2048, 1.5, 31, 1), noise(2048, 2048, 1.1, 32, 4), noise(2048, 2048, .5, 33, 40, 500)
    run = noise(2048, 2048, 1.0, 34, 6, None, 9.0)
    u = near(X, .6)
    col = np.floor(X / .6).astype(int) % 4
    lift = np.array([.30, 1.45, .85, 2.05])[col]
    v = (Y - lift + 1.2) % 2.4 - 1.2
    e = .3 - np.abs(u)
    side = np.where(u > 0, 1, -1)
    ridge = .021 * (1 - smooth(.0050, .0105, e)) + .0022 * np.exp(-((e - .0165) / .004) ** 2)
    welt = .0052 * smooth(-.016, -.012, v) * (1 - smooth(.002, .006, v)) * smooth(.012, .02, e)
    foot = np.exp(-((e - .013) / .009) ** 2) + .8 * np.exp(-((v + .02) / .010) ** 2) * (e > .015)
    h = ridge + welt + blow * .45 + .0012 * (n1 - .5)
    g = smooth(.44, .70, n1 * .42 + n2 * .22 + run * .40 + foot.clip(0, 1) * .30 - ridge * 14)
    dark = smooth(.30, .80, n2 * .6 + n1 * .4)
    metal = mix(C(.42, .29, .165), C(.125, .080, .048), dark)
    green = mix(mix(C(.060, .175, .130), C(.215, .385, .300), (run * .6 + n3 * .4).clip(0, 1)), C(.33, .47, .38), smooth(.75, 1.0, run) * .6)
    colour = mix(metal, green, g)
    rough = .34 + .22 * dark
    rough = rough + (.84 - rough) * g
    save("verdigris", tile, colour * (1 - .55 * np.exp(-((e - .0115) / .0035) ** 2))[..., None], rough, (1 - .97 * g) * (1 - .2 * dark), gaussian_filter(h, .8, mode="wrap"))


class Sheet:
    def __init__(self, tile, px):
        self.tile, self.px = tile, px
        self.W, self.H = int(round(tile[0] / px)), int(round(tile[1] / px))
        self.h = np.zeros((self.H, self.W), np.float32)
        self.cut = np.zeros_like(self.h)
        self.on = np.zeros_like(self.h)

    def window(self, x, y, r):
        i0, i1 = int(np.floor((y - r) / self.px)), int(np.ceil((y + r) / self.px))
        j0, j1 = int(np.floor((x - r) / self.px)), int(np.ceil((x + r) / self.px))
        ii, jj = np.arange(i0, i1 + 1), np.arange(j0, j1 + 1)
        return np.ix_(ii % self.H, jj % self.W), (jj + .5)[None] * self.px - x, (ii + .5)[:, None] * self.px - y

    def put(self, s, q, inside, line=.0016, over=0.0):
        old = self.h[s]
        new = np.where(inside > 0, np.maximum(q, old) if not over else np.where(q + over > old, q, old), old)
        self.h[s] = new
        self.on[s] = np.maximum(self.on[s], smooth(-.0002, .0006, inside))
        self.cut[s] = np.where(inside > .0008, 0, self.cut[s])
        self.cut[s] = np.maximum(self.cut[s], np.exp(-((inside + .0004) / (line * .62)) ** 2))

    def petal(self, x, y, a, long, wide, high, sharp=.62, vein=.35, base=0.0, tip=0.0, over=0.0, shape=None):
        s, dx, dy = self.window(x + np.cos(a) * long / 2, y + np.sin(a) * long / 2, long * .5 + wide + .004)
        dx, dy = dx + np.cos(a) * long / 2, dy + np.sin(a) * long / 2
        u, v = (dx * np.cos(a) + dy * np.sin(a)) / long, -dx * np.sin(a) + dy * np.cos(a)
        t = np.clip(u, 0, 1)
        w = wide * (np.sin(np.pi * t ** sharp) ** .82 * (1 - .12 * t) if shape is None else shape(t))
        slant = np.gradient(w, axis=1) / self.px * np.cos(a) + np.gradient(w, axis=0) / self.px * np.sin(a)
        inside = np.where((u > 0) & (u < 1), (w - np.abs(v)) / np.sqrt(1 + np.minimum(slant ** 2, 9)), -np.hypot(np.abs(v), np.where(u < 0, u, u - 1) * long))
        rho = np.clip(np.abs(v) / np.maximum(w, 1e-5), 0, 1)
        q = base + high * (1 - rho ** 2.6) * (.55 + .45 * np.sin(np.pi * t ** .8)) + tip * t ** 3
        q -= vein * high * np.exp(-(v / (wide * .085)) ** 2) * smooth(.05, .25, t) * (1 - smooth(.70, .92, t))
        self.put(s, q, inside, over=over)

    def dome(self, x, y, r, high, base=0.0, flat=2.0, over=0.0):
        s, dx, dy = self.window(x, y, r + .004)
        d = np.hypot(dx, dy)
        self.put(s, base + high * np.maximum(1 - (d / r) ** flat, 0) ** .6, r - d, over=over)

    def ring(self, x, y, r, wide, high, twist=0, base=0.0):
        s, dx, dy = self.window(x, y, r + wide + .004)
        d = np.hypot(dx, dy) - r
        q = high * np.sqrt(np.maximum(1 - (d / wide) ** 2, 0))
        if twist:
            q = q * (.72 + .28 * np.cos(twist * np.arctan2(dy, dx) + d / wide * 1.5))
        self.put(s, base + q, wide - np.abs(d))

    def stem(self, P, wide, high, taper=.35):
        P = np.asarray(P)
        c, r = P.mean(0), np.abs(P - P.mean(0)).max() + .02
        s, dx, dy = self.window(*c, r)
        gx, gy = dx + c[0], dy + c[1]
        best, at = np.full(np.broadcast(dx, dy).shape, 9.0, np.float32), np.zeros(np.broadcast(dx, dy).shape, np.float32)
        for i in range(len(P) - 1):
            a, b = P[i], P[i + 1]
            d = b - a
            t = np.clip(((gx - a[0]) * d[0] + (gy - a[1]) * d[1]) / max(d @ d, 1e-12), 0, 1)
            q = np.hypot(gx - a[0] - t * d[0], gy - a[1] - t * d[1])
            m = q < best
            best = np.where(m, q, best)
            at = np.where(m, (i + t) / (len(P) - 1), at)
        w = wide * (1 - taper * at)
        self.put(s, high * np.sqrt(np.maximum(1 - (best / w) ** 2, 0)), w - best)


def broad(t):
    return np.interp(t, [0, .10, .25, .42, .58, .72, .83, .91, .96, .985, 1], [.42, .55, .76, .93, 1.0, .96, .80, .54, .29, .13, 0])


def flower(S, x, y, r, n, high, turn=0.0, base=0.0):
    for ring, l in ((0, 1.0), (1, .68)):
        for i in range(n):
            a = turn + (i + .5 * ring) / n * 2 * np.pi
            S.petal(x + np.cos(a) * r * .12, y + np.sin(a) * r * .12, a, r * l * .88, r * l * .62 * np.tan(np.pi / n) * 1.12, high * (.70 + .30 * ring), 0, .30, base + ring * high * .45, high * .22, over=.02, shape=broad)
    S.dome(x, y, r * .25, high * .50, base + high * .75, over=.02)


def lotus_panel(S, cx, cy, wide, tall):
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = cx + sx * (wide / 2 - .056), cy + sy * (tall / 2 - .056)
            a0 = np.arctan2(-sy, -sx)
            for q, l, w in ((-.62, .118, .0230), (.62, .118, .0230), (0, .140, .0290)):
                S.petal(x, y, a0 + q, l, w, .0095, 0, .32, .001 if q else .003, .002, over=.02, shape=broad)
            S.dome(x, y, .024, .009, .006, 2.4, over=.02)
    for i in range(36):
        a = (i + .5) / 36 * 2 * np.pi
        S.petal(cx + np.cos(a) * .2235, cy + np.sin(a) * .2235, a, .036, .0172, .0062, 0, .25, shape=broad)
    S.ring(cx, cy, .2145, .0082, .0090, 60)
    for i in range(16):
        a = (i + .5) / 16 * 2 * np.pi
        S.petal(cx + np.cos(a) * .080, cy + np.sin(a) * .080, a, .122, .0300, .0110, 0, .26, 0, .003, over=.02, shape=broad)
    for i in range(16):
        a = i / 16 * 2 * np.pi
        S.petal(cx + np.cos(a) * .060, cy + np.sin(a) * .060, a, .112, .0258, .0120, 0, .26, .0045, .003, over=.02, shape=broad)
    for i in range(8):
        a = i / 8 * 2 * np.pi
        S.petal(cx + np.cos(a) * .036, cy + np.sin(a) * .036, a, .092, .0405, .0135, 0, .28, .0100, .005, over=.02, shape=broad)
    S.ring(cx, cy, .0485, .0050, .0065, 40, .020)
    S.dome(cx, cy, .0440, .0090, .0200, 3.0, over=.02)
    for i in range(7):
        a, r = i / 6 * 2 * np.pi, 0 if i == 6 else .025
        S.dome(cx + np.cos(a) * r, cy + np.sin(a) * r, .0078, .0036, .0288, over=.02)


def volute(S, x, y, r, side, start, turns, wide, leaves, lift=1.0):
    n = 72
    s = np.linspace(0, 1, n)
    ph = start + side * turns * 2 * np.pi * s
    q = r * (1 - .60 * s ** 1.15)
    P = np.stack([x + q * np.cos(ph), y + q * np.sin(ph)], 1)
    S.stem(P, wide, .0088 * lift, .30)
    out = []
    for i, t in enumerate(np.linspace(.05, .66, leaves)):
        j = int(t * (n - 1))
        d = np.arctan2(*(P[min(j + 1, n - 1)] - P[j - 1])[::-1])
        k = 1 - .35 * t
        out.append((P[j], d - side * .72, .066 * k * r / .15, .0185 * k * r / .15))
        if i % 2:
            out.append((P[j], d + side * .62, .043 * k * r / .15, .0130 * k * r / .15))
    return P, out


def creeper_panel(S, cx, cy, wide, tall):
    b = cy - tall / 2 + .042
    S.stem([(cx, b + .115), (cx, b + .56)], .0100, .0105, .35)
    leaves = []
    for y0, r, start in ((.205, .134, -.62), (.470, .118, -.62)):
        for side in (1, -1):
            x = cx + side * (r + .016)
            a = np.pi - start if side > 0 else start
            _, q = volute(S, x, b + y0, r, side if side > 0 else side, np.pi + .62 if side > 0 else -.62, 1.22, .0082, 8)
            leaves += q
            leaves.append((None, x, b + y0, r * .47))
    for q in leaves:
        if q[0] is not None:
            S.petal(q[0][0], q[0][1], q[1], q[2], q[3], .0078, 0, .42, .001, .001, over=.0002, shape=broad)
    for q in leaves:
        if q[0] is None:
            flower(S, q[1], q[2], q[3], 8, .0130)
    for side in (1, -1):
        for y0, a, l in ((.337, .30, .070), (.350, .95, .060), (.612, .55, .060)):
            S.petal(cx + side * .012, b + y0, a if side > 0 else np.pi - a, l, .0165, .0080, 0, .40, .001, .001, over=.0004, shape=broad)
    for a, l in ((-.66, .078), (.66, .078), (-.33, .092), (.33, .092), (0, .104)):
        S.petal(cx, b + .520, np.pi / 2 + a, l, .0235, .0110, 0, .30, .004 if a else .008, .004, over=.02, shape=broad)
    S.ring(cx, b + .518, .012, .008, .012)
    s, dx, dy = S.window(cx, b + .060, .085)
    v = dy + .060
    t = np.clip((v - .012) / .090, 0, 1)
    w = .026 + .044 * np.sin(np.pi * (.10 + .74 * t))
    S.put(s, .0190 * np.sqrt(np.maximum(1 - (dx / w) ** 2, 0)) * (1 - .22 * (np.cos(dx / w * 16) > .8)), np.minimum(w - np.abs(dx), np.minimum(v - .012, .102 - v)), over=.02)
    for a, l in ((-.95, .066), (.95, .066), (-.48, .070), (.48, .070), (0, .060)):
        S.petal(cx, b + .104, np.pi / 2 + a, l, .0180, .0100, 0, .30, .004, .003, over=.02, shape=broad)
    S.stem([(cx - .044, b + .105), (cx + .044, b + .105)], .0060, .0200, 0)
    S.stem([(cx - .038, b + .011), (cx + .038, b + .011)], .0070, .0140, 0)


def frame(S, wide, tall):
    X, Y = np.meshgrid((np.arange(S.W) + .5) * S.px, (np.arange(S.H) + .5) * S.px)
    dx, dy = np.abs(near(X + wide / 2, wide)), np.abs(near(Y + tall / 2, tall))
    d = np.minimum(dx, dy)
    along = np.where(dx < dy, Y, X)
    step = np.where(dx < dy, tall / 51, wide / 45)
    bar = .0125 * np.sqrt(np.maximum(1 - (d / .0125) ** 2, 0))
    s = near(along, step)
    bead = .0066 * np.sqrt(np.maximum(1 - (s ** 2 + (d - .0245) ** 2) / .0066 ** 2, 0))
    fil = .0050 * np.sqrt(np.maximum(1 - ((d - .0385) / .0042) ** 2, 0))
    h = np.maximum(np.maximum(bar, bead), fil)
    inside = np.maximum(np.maximum(.0125 - d, .0066 - np.hypot(s, d - .0245)), .0042 - np.abs(d - .0385))
    S.put(np.ix_(np.arange(S.H), np.arange(S.W)), h, inside)
    for i in range(2):
        for j in range(2):
            x, y = i * wide, j * tall
            S.dome(x, y, .047, .011, .004, 6.0, over=.02)
            for k in range(12):
                a = (k + .5) / 12 * 2 * np.pi
                S.petal(x + np.cos(a) * .016, y + np.sin(a) * .016, a, .030, .0078, .0060, .72, .25, .0135, .001, over=.004)
            S.dome(x, y, .0165, .0085, .0155, 2.2, over=.01)


def silver():
    tile = (1.4, 1.6)
    S = Sheet(tile, .0005)
    lotus_panel(S, .35, .40, .70, .80)
    lotus_panel(S, 1.05, 1.20, .70, .80)
    creeper_panel(S, 1.05, .40, .70, .80)
    creeper_panel(S, .35, 1.20, .70, .80)
    frame(S, .70, .80)
    rng = np.random.default_rng(8)
    dots = np.zeros_like(S.h)
    n = int(tile[0] * tile[1] / .0036 ** 2)
    dots[rng.integers(0, S.H, n), rng.integers(0, S.W, n)] = 1
    pits = gaussian_filter(dots, 2.2, mode="wrap")
    pits /= np.percentile(pits, 99)
    ground = 1 - smooth(0, .4, S.on)
    h = gaussian_filter(S.h, 1.4, mode="wrap") - S.cut * .0011 - ground * pits.clip(0, 1) * .00075
    h += zoom(beaten("beat", 1024)[0], (S.H / 1024, S.W / 1024), order=1) * .28 * (1 - ground)
    size = (2048, 2048)
    pic = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize(size, Image.LANCZOS))
    h, ground, cut, pits = pic(h), pic(ground), pic(S.cut), pic(pits)
    wide = gaussian_filter(h, 11, mode="wrap")
    n1, n2 = noise(2048, 2048, 1.3, 41, 1), noise(2048, 2048, .8, 42, 12)
    low = np.clip((wide - h) / .0042, 0, 1)
    old = np.clip(low * .75 + cut * .55 + ground * (.66 + .30 * pits.clip(0, 1)) + .16 * (n1 - .5) + .10 * (n2 - .5), 0, 1)
    high = smooth(.0008, .0060, h - wide)
    for name, top, mid, deep in (("silver", C(.955, .938, .895), C(.50, .475, .435), C(.075, .068, .066)), ("gilt", C(1.0, .742, .318), C(.62, .385, .125), C(.125, .058, .022))):
        colour = mix(mix(top, mid, smooth(.10, .55, old)), deep, smooth(.50, 1.0, old))
        colour = colour * (1 + .10 * (n1 - .5) * (1 - high))[..., None]
        rough = .20 + .24 * smooth(.08, .60, old) - .05 * high + .03 * (n2 - .5)
        save(name, tile, colour, rough, 1 - .25 * smooth(.6, 1.0, old), h)


def lotus():
    n, pitch, high = 4, 2 * np.pi * 10.625 / 144, .46
    tile, size = (n * pitch, high), (2048, 512)
    X, Y = grid(tile, size)
    from scipy.interpolate import PchipInterpolator
    g = PchipInterpolator([0, .20, .38, .55, .70, .82, .91, .97, 1], [.82, .95, 1.0, .93, .755, .515, .285, .105, 0])
    v = np.clip((Y - .012) / .43, 0, 1)
    x = near(X, pitch)
    half = .5 * pitch * g(v)
    dg = np.gradient(.5 * pitch * g(np.linspace(0, 1, 800)), .43 / 799)
    c = 1 / np.sqrt(1 + np.interp(v, np.linspace(0, 1, 800), dg) ** 2)
    E = (half - np.abs(x)) * c
    line = lambda at, w: np.exp(-((E - at) / w) ** 2)
    rib = np.exp(-(x / .0065) ** 2) * smooth(.02, .12, v) * (1 - smooth(.80, .95, v))
    fan = sum(np.exp(-((x - s * (.030 + .055 * np.sin(np.pi * np.clip(v * 1.05, 0, 1)) * f)) / .0036) ** 2) * smooth(.08, .22, v) * (1 - smooth(.62, .80, v)) for s in (-1, 1) for f in (.55, 1.25))
    n1, n2, n3 = noise(512, 2048, 1.4, 51, 2), noise(512, 2048, 1.0, 52, 10), noise(512, 2048, .5, 53, 60, 700)
    h = .0032 * smooth(.030, .020, E) - .0022 * line(.022, .0026) - .0016 * line(.034, .0022) + .0040 * rib - .0014 * fan + .0006 * (n1 - .5) + .00022 * (n3 - .5)
    edge = smooth(.014, .009, E)
    old = np.clip(line(.024, .0050) + line(.037, .0045) * .8 + fan * .7 + smooth(.25, 0, v) * .55 + .22 * (n1 - .4) + .15 * (n2 - .5), 0, 1)
    colour = mix(mix(C(.420, .232, .100), C(.275, .150, .068), smooth(.15, .85, n1)), C(.060, .036, .022), old * .85)
    colour = mix(colour, C(.80, .56, .30), np.clip(edge * .95 + rib * .45, 0, 1))
    rough = .50 + .12 * old - .24 * edge - .10 * rib + .05 * (n3 - .5)
    save("lotus", tile, colour, rough, 1 - .15 * old, h)


def rim():
    tile, size = (.46, .40), (1024, 1024)
    X, Y = grid(tile, size)
    roll, strap = .1388, .1268
    h, ring, head = rivets(np.zeros_like(X), near(X, .115), Y - roll - .063, .0135, .0072)
    n1, n2, n3 = noise(1024, 1024, 1.4, 61, 1), noise(1024, 1024, .9, 62, 8), noise(1024, 1024, .4, 63, 60)
    crease = np.exp(-((Y - roll - .002) / .0055) ** 2) + np.exp(-((Y - roll - strap) / .0045) ** 2)
    flat = smooth(.274, .282, Y)
    step = lambda a: np.exp(-((Y - roll - a) / .0016) ** 2)
    h = h - .0011 * (step(.022) + step(.104)) + .0010 * (n1 - .5) * (1 - flat) + .00010 * (n3 - .5)
    old = np.clip(crease * .9 + ring * .8 + (step(.022) + step(.104)) * .7 + .30 * (n1 - .45) + .16 * (n2 - .5), 0, 1) * (1 - flat * .7)
    tint = mix(C(1, 1, 1), C(.34, .29, .25), smooth(.05, .95, old)) * (1 - .55 * np.clip(crease + ring * .5, 0, 1) * (1 - flat))[..., None]
    rough = .165 + .22 * old + .03 * (n2 - .5) - .03 * head
    save("rim", tile, tint, rough, np.ones_like(rough), h)


def stain(n, reps=1):
    a = np.asarray(Image.open(SKIN / "stain.png").convert("RGB").resize((n // reps, n // reps), Image.BOX), np.float32)[::-1] / 255
    return np.moveaxis(np.tile(a, (reps, reps, 1)), 2, 0)


def field(name, n, size, reps=1):
    z = np.load(SKIN / f"{name}.npz")
    h, hn = beaten(name, n // reps)
    k = size / reps / float(z["tile"])
    return np.tile(h, (reps, reps)) * k, np.tile(hn, (reps, reps))


def swell(n, size, seed, lo, hi, rms):
    a = gaussian_filter(noise(n, n, 1.7, seed, lo, hi), 4, mode="wrap")
    return a / np.sqrt(np.mean(np.square(np.dstack(slopes(a.astype(np.float64), size / n, size / n))))) * rms


def vault():
    X, Y = grid((6.0, 6.0), (2048, 2048))
    blow, hn = beaten("forge", 2048)
    who = np.load(SKIN / "forge.npz")["who"]
    k = who.shape[0] // 2048
    face = gaussian_filter(who[::k, ::k], 1.0, mode="wrap")
    row = np.floor(Y / 1.5)
    dx, dy = np.abs(near(X + .5 * (row % 2) + .5, 1.0)), np.abs(near(Y + .75, 1.5))
    d = np.minimum(dx, dy)
    seam, lap = np.exp(-(d / .0045) ** 2), np.exp(-(d / .028) ** 2)
    n2, n3 = noise(2048, 2048, 1.0, 92, 10), noise(2048, 2048, .5, 93, 60, 600)
    colour = np.broadcast_to(C(.168, .176, .202), (2048, 2048, 3)) * ((.90 + .20 * face) * (1 + .10 * (n2 - .5)) * (1 - .62 * seam) * (1 - .16 * lap))[..., None]
    save("vault", (6.0, 6.0), colour, .345 + .04 * (face - .5) + .05 * (n2 - .5) + .02 * (n3 - .5) + .10 * seam, np.ones_like(d), blow * .95 - seam * .0022)


def black():
    n1, n2, n3 = noise(2048, 2048, 1.5, 81, 1), noise(2048, 2048, 1.0, 82, 7), noise(2048, 2048, .5, 83, 60, 600)
    h, hn = field("plan", 2048, 4.8)
    m = smooth(.10, .95, n1 * .60 + n2 * .40)
    colour = mix(C(.132, .092, .062), C(.066, .049, .038), m)
    colour = mix(colour, C(.23, .150, .085), smooth(.72, 1.0, hn) * .30 * (1 - m))
    save("black", (4.8, 4.8), colour, .285 + .085 * m + .03 * (n3 - .5), 1 - .12 * m, h * .22 + swell(2048, 4.8, 84, 2, 9, .0040))


def blued():
    n1, n2, n3 = noise(2048, 2048, 1.5, 181, 1), noise(2048, 2048, 1.0, 182, 7), noise(2048, 2048, .5, 183, 60, 600)
    h, hn = field("plan", 2048, 4.8)
    m = smooth(.10, .95, n1 * .60 + n2 * .40)
    colour = mix(C(.165, .200, .275), C(.096, .116, .160), m)
    colour = mix(colour, C(.255, .175, .170), smooth(.62, .95, n1 * .45 + n2 * .55) * .55)
    colour = mix(colour, C(.36, .33, .31), smooth(.72, 1.0, hn) * .30 * (1 - m))
    save("blued", (4.8, 4.8), colour, .40 + .08 * m + .03 * (n3 - .5), .72 - .12 * m, h * .22 + swell(2048, 4.8, 184, 2, 9, .0040))


def tread():
    tile, n = (2.8, 2.8), 2048
    X, Y = grid(tile, (n, n))
    n1, n2, n3 = noise(n, n, 1.3, 191, 1), noise(n, n, 1.0, 192, 9), noise(n, n, .5, 193, 60, 500)
    side = np.abs(np.abs(X - 1.4) - .30)
    worn = smooth(.42, .08, side + .16 * (n1 - .5) + .10 * (n2 - .5))
    row = np.floor(Y / .035)
    u, v = near(X + .035 * (row % 2), .070), near(Y, .035)
    way = np.where(row % 2 > 0, 1, -1)
    a, b = (u + way * v) * .7071, (v - way * u) * .7071
    grain = np.clip(1 - np.hypot(a / .017, b / .0045), 0, 1) ** .7
    h = .0011 * gaussian_filter(grain, 1.0, mode="wrap") * (1 - .78 * worn) * (.75 + .5 * n2) + swell(n, 2.8, 194, 2, 12, .0035)
    m = smooth(.05, .95, n1 * .5 + n2 * .5)
    colour = mix(C(.300, .215, .145), C(.185, .130, .088), m)
    colour = mix(colour, C(.430, .345, .250), worn * .75)
    colour = colour * (1 - .35 * smooth(.25, .0, grain) * smooth(.0, .02, grain) * (1 - worn))[..., None]
    save("tread", tile, colour, .46 + .06 * m - .10 * worn + .03 * (n3 - .5), .74 - .10 * m, h)


def kerb():
    n1, n2, n3 = noise(1024, 1024, 1.2, 91, 2), noise(1024, 1024, .9, 92, 10), noise(1024, 1024, .4, 93, 60)
    m = smooth(.10, .95, n1 * .45 + n2 * .40 + n3 * .15)
    pits = smooth(.90, 1.02, n3 * .6 + n2 * .4)
    colour = mix(mix(C(.610, .410, .222), C(.440, .285, .150), m), C(.15, .092, .050), pits)
    save("kerb", (1.8, 1.8), colour, .225 + .085 * m + .20 * pits, np.ones_like(m), .00035 * (n1 - .5) + .00006 * (n3 - .5) - .00012 * pits)


def plinth():
    n1, n2, n3 = noise(1024, 1024, 1.3, 94, 1), noise(1024, 1024, 1.0, 95, 8), noise(1024, 1024, .4, 96, 60)
    m = smooth(.05, .95, n1 * .55 + n2 * .45)
    save("browned", (1.6, 1.6), mix(C(.330, .235, .155), C(.190, .132, .088), m), .36 + .10 * m + .03 * (n3 - .5), .80 - .15 * m, .0005 * (n1 - .5) + .00005 * (n3 - .5))
    save("plinth", (1.6, 1.6), mix(C(.112, .082, .056), C(.054, .042, .032), m), .285 + .09 * m + .03 * (n3 - .5), 1 - .08 * m, .0005 * (n1 - .5) + .00005 * (n3 - .5))


def clapper():
    q = stain(1024, 2)
    n3 = noise(1024, 1024, .5, 97, 30)
    m = smooth(.5, 1.0, q[1])
    save("clapper", (1.8, 1.8), mix(C(.910, .760, .425), C(.20, .12, .06), m), .135 + .24 * m + .03 * (n3 - .5), np.ones_like(m), .0009 * (q[2] - .5))


def lantern():
    tile, size = (.66, 1.56), (1024, 2416)
    X, Y = grid(tile, size)
    x, y = X - .33, Y
    d = np.full(X.shape, 9.0)
    hole = lambda cx, cy, r: np.hypot(x - cx, y - cy) - r

    def drop(cx, cy, a, long, wide):
        u, v = (x - cx) * np.cos(a) + (y - cy) * np.sin(a), -(x - cx) * np.sin(a) + (y - cy) * np.cos(a)
        t = np.clip(u / long, 0, 1)
        w = wide * np.sin(np.pi * t ** .72) ** .8
        return np.where((u > 0) & (u < long), np.abs(v) - w, np.hypot(np.maximum(np.maximum(-u, u - long), 0), v))

    cy = .262
    for i in range(12):
        a = i / 12 * 2 * np.pi
        d = np.minimum(d, drop(.040 * np.cos(a), cy + .040 * np.sin(a), a, .062, .0105))
        a += np.pi / 12
        d = np.minimum(d, drop(.086 * np.cos(a), cy + .086 * np.sin(a), a, .034, .0085))
    for i in range(8):
        a = (i + .5) / 8 * 2 * np.pi
        d = np.minimum(d, hole(.022 * np.cos(a), cy + .022 * np.sin(a), .0050))
    for i in range(28):
        a = i / 28 * 2 * np.pi
        d = np.minimum(d, hole(.139 * np.cos(a), cy + .139 * np.sin(a), .0062))
    for i in range(-9, 10):
        for j in range(16):
            px, py = (i + .5 * (j % 2)) * .032, .046 + j * .0288
            if abs(px) < .272 and np.hypot(px, py - cy) > .162 and py < .47:
                d = np.minimum(d, hole(px, py, .0050 if (i + j) % 3 else .0072))
    for q in (-.165, .165):
        for j, v in enumerate((.60, .705, .81, .915, 1.015, 1.105, 1.19, 1.265)):
            k = 1 - .055 * j
            d = np.minimum(d, drop(q, v - .036 * k, np.pi / 2, .078 * k, .0150 * k))
            for s in (-1, 1):
                d = np.minimum(d, hole(q + s * .044 * k, v - .012, .0062 * k))
                d = np.minimum(d, hole(q + s * .034 * k, v + .040 * k, .0048 * k))
                d = np.minimum(d, hole(q + s * .080 * k, v + .026 * k, .0056 * k))
    solid = smooth(-.0005, .0005, d)
    lip = np.exp(-((d - .0032) / .0022) ** 2)
    edge = np.abs(np.abs(x) - .33)
    post = (y < .505) * np.sqrt(np.maximum(1 - (np.minimum(edge, .030) / .030) ** 2, 0)) * .0065
    bead = (y < .505) * np.where(edge < .012, np.sqrt(np.maximum(1 - (edge / .012) ** 2 - (near(y, .026) / .012) ** 2, 0)), 0) * .0050
    n1, n2 = noise(2416, 1024, 1.3, 12, 3), noise(2416, 1024, .8, 13, 30)
    dirt = np.clip(np.exp(-((edge - .032) / .006) ** 2) * (y < .505) + .55 * np.exp(-np.maximum(d, 0) / .004) + smooth(.70, 1.05, n1 * .7 + n2 * .3) * .7, 0, 1)
    c = mix(C(.930, .735, .385), C(.260, .150, .062), dirt * .75)
    save("lantern", tile, c, .185 + .17 * dirt + .03 * (n2 - .5), np.ones_like(d), .0010 * lip * solid + post + bead + .00020 * n1, solid)


def stone():
    q, f = stain(1024), stain(1024, 4)
    save("stone", (1.7, 1.7), mix(C(.007, .007, .008), C(.024, .023, .022), q[1] * f[0]), .120 + .055 * q[0], np.zeros_like(q[0]), .00012 * (q[0] - .5))


def floor():
    tile, size = (4.0, 5.67), (2048, 2048)
    X, Y = grid(tile, size)
    a, r = X / 4 * np.pi / 8, 4.55 + Y
    n1, n2 = noise(2048, 2048, 1.4, 101, 1), noise(2048, 2048, .9, 102, 14)
    ray = lambda k, off=0.0: np.abs(((a + off) / (2 * np.pi / k) - np.round((a + off) / (2 * np.pi / k))) * 2 * np.pi / k) * r
    on = lambda d, w: 1 - smooth(w - .0011, w + .0011, d)
    inlay = np.maximum(on(ray(16), .0036), np.maximum(on(np.abs(r - 4.86), .0050), on(np.abs(r - 9.72), .0050)))
    joint = np.maximum(on(ray(48, .0654498), .0011), np.maximum(on(np.abs(r - 6.45), .0012), on(np.abs(r - 8.10), .0012))) * (1 - inlay)
    c = mix(C(.007, .007, .008), C(.024, .023, .022), (n1 * n2).clip(0, 1))
    c = mix(mix(c, C(.002, .002, .002), joint), C(.80, .62, .33), inlay)
    rough = .115 + .060 * n1 + .02 * (n2 - .5)
    save("floor", tile, c, rough + (.75 - rough) * joint + (.20 - rough) * inlay, inlay, -.0008 * joint + .0001 * (n1 - .5))


def sand():
    import plate
    n, half = 4096, 4.42
    px = 2 * half / n
    x = ((np.arange(n) + .5) * px - half).astype(np.float32)
    r, a = np.hypot(x[None], x[:, None]), np.arctan2(x[None], x[:, None])
    q, parts = plate.answer(24.42)
    w = np.zeros((n, n), np.float32)
    for k, p, f in parts:
        w += (np.interp(r / plate.R1, q, f) * np.cos(k * (a - np.pi / 8) + p)).astype(np.float32)
    gy, gx = np.gradient(w, px)
    grad = np.hypot(gx, gy)
    d = np.abs(w) / np.maximum(grad, .42 * np.percentile(grad, 60))
    del gx, gy, grad
    n1, n2, n3 = noise(n, n, 1.3, 111, 12), noise(n, n, .9, 112, 60), noise(n, n, .15, 113, 400)
    wide = .047 * np.exp(.42 * (n1 - .5) + .30 * (n2 - .5))
    edge = np.minimum(r - 1.652, 4.383 - r)
    d = np.minimum(d, np.maximum(edge, 0) * 1.6 + .012 + .05 * n1)
    t = np.clip(d / wide, 0, 1.4)
    heap = np.maximum(1 - t ** 2, 0) ** 1.35 * (.0105 * (wide / .047) ** 1.2)
    heap = gaussian_filter(heap, 2.2) * (1 + .16 * (n2 - .5))
    rng = np.random.default_rng(5)
    u = rng.random((n, n), np.float32)
    away = np.maximum(d - wide * .82, 0)
    loose = (u < .55 * np.exp(-away / .011) + .085 * np.exp(-away / .055) + .0035).astype(np.float32)
    film = np.exp(-away / .045) * .55 + .10 * n1
    whole = smooth(.0004, .0016, heap)
    grain = gaussian_filter(rng.standard_normal((n, n), np.float32), .55)
    grain /= grain.std()
    cover = np.maximum(whole, gaussian_filter(loose, .45).clip(0, .62) / .62)
    kind = rng.random((n, n), np.float32)
    pale, deep = C(.780, .585, .345), C(.470, .295, .130)
    c = mix(np.broadcast_to(deep, (n, n, 3)), np.broadcast_to(pale, (n, n, 3)), (.5 + .22 * grain + .30 * (n2 - .5)).clip(0, 1))
    c = mix(c, np.broadcast_to(C(.115, .070, .040), (n, n, 3)), (kind < .055).astype(np.float32) * .85)
    c = mix(c, np.broadcast_to(C(.95, .86, .70), (n, n, 3)), (kind > .965).astype(np.float32) * .8)
    fine = stain(256)
    fine = np.tile(fine[1], (16, 16))
    line = np.interp(r / .0024 % 2048, np.arange(2048), noise(1, 2048, .6, 114, 1)[0]).astype(np.float32)
    wob = r + (n1 - .5) * .020
    bright = smooth(1.98, 2.03, wob) * (1 - smooth(3.98, 4.03, wob))
    old = smooth(.42, 1.15, n1 * .55 + fine * .35 + line * .16)
    metal = mix(mix(C(.120, .082, .056), C(.300, .205, .125), smooth(.30, .90, n2)), mix(C(.900, .690, .425), C(.560, .370, .205), old), bright)
    metal = mix(metal, np.broadcast_to(C(.42, .30, .18), (n, n, 3)), film.clip(0, 1) * .55)
    rough = .34 + (.150 + .07 * line + .06 * old - .34) * bright + .20 * film.clip(0, 1)
    dent = gaussian_filter(rng.standard_normal((n, n), np.float32), .017 / px, mode="wrap")
    dent = np.minimum(dent / dent.std(), .5) * .00040
    h = dent * (1 - whole) + heap + whole * grain * .00034 + (cover - whole).clip(0, 1) * .0011
    save("sand", (2 * half, 2 * half), mix(metal, c, cover), rough + (.90 - rough) * cover, 1 - cover, h)


def inlaid(name, bright):
    a = np.asarray(Image.open(SKIN / f"{name}.png").convert("RGB").resize((4096, 4096), Image.LANCZOS), np.float32)[::-1] / 255
    n1, n2 = noise(4096, 4096, 1.5, 121, 1), noise(4096, 4096, .8, 122, 24)
    on = np.maximum(a[..., 0], a[..., 1])
    metal = mix(np.broadcast_to(C(*bright), (4096, 4096, 3)) * (1 - .22 * smooth(.35, 1.0, n1 * .6 + n2 * .4))[..., None], C(.910, .760, .425), a[..., 1])
    save(name, (8.6, 10.6), mix(np.broadcast_to(C(.022, .021, .022), metal.shape), metal, on), .42 - .25 * on + .06 * (n2 - .5) + .05 * (n1 - .5), on, .00035 * gaussian_filter(on, 1.0) + swell(4096, 8.6, 123, 3, 16, .010), extra=None)


def bidri():
    inlaid("bidri", (.972, .955, .910))


def gold():
    inlaid("gold", (1.0, .766, .336))


def lattice():
    tile, n, cell = (1.2, 1.2), 2048, .30
    X, Y = grid(tile, (n, n))
    x, y = near(X, cell), near(Y, cell)
    star = lambda x, y, r: np.minimum(np.maximum(np.abs(x), np.abs(y)), (np.abs(x) + np.abs(y)) * .70711) - r
    a = np.abs(star(x, y, cell / 2 * .7654))
    b = np.abs(star(x, y, cell / 2 * .34))
    u, v = np.abs(x), np.abs(y)
    spoke = np.minimum(np.where(v < cell * .39, u, 9), np.where(u < cell * .39, v, 9))
    spoke = np.where((np.maximum(u, v) > cell * .165), spoke, 9)
    joint = np.minimum(np.where(v > cell * .37, u, 9), np.where(u > cell * .37, v, 9))
    d = np.minimum(np.minimum(a - .0085, b - .0060), np.minimum(spoke - .0050, joint - .0085))
    corner = np.hypot(cell / 2 - u, cell / 2 - v)
    d = np.minimum(d, np.abs(corner - .021) - .0050)
    e = tile[0] / n
    on = smooth(e, -e, d)
    n1, n2 = noise(n, n, 1.4, 131, 1), noise(n, n, .9, 132, 12)
    h = .010 * np.sqrt(np.clip(1 - (1 - np.clip(-d / .0065, 0, 1)) ** 2, 0, 1)) * on + swell(n, 1.2, 133, 1, 4, .012) * on
    m = smooth(.45, 1.0, n1 * .5 + n2 * .5 + smooth(-.0035, 0, d) * .45)
    colour = mix(np.broadcast_to(C(.010, .007, .005), (n, n, 3)), mix(C(.900, .735, .400), C(.300, .185, .080), m), on)
    ground = mix(C(.120, .090, .064), C(.068, .052, .039), smooth(.2, .9, n1 * .6 + n2 * .4))
    save("trellis", tile, mix(ground, mix(C(.900, .735, .400), C(.300, .185, .080), m), on), (.17 + .18 * m) * on + (.46 + .08 * n2) * (1 - on), on + .55 * (1 - on), gaussian_filter(h, .8, mode="wrap"))
    save("lattice", tile, colour, .17 + .18 * m + (.90 - .30) * (1 - on), on, gaussian_filter(h, .8, mode="wrap"))


if __name__ == "__main__":
    t = time.time()
    for k in sys.argv[1:] or ["black", "blued", "tread", "vault", "kerb", "plinth", "clapper", "lantern", "stone", "floor", "sand", "bidri", "gold", "lattice", "brass", "iron", "copper", "verdigris", "silver", "lotus", "rim"]:
        globals()[k]()
        print(k, round(time.time() - t, 1), "s")
