"""Pictures of Sky, reckoned from numbers alone: iron with etched bands, and olivine one looks into."""
import math

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

from ring import PICS, TAU, smooth

V = lambda *c: np.array(c, np.float32)
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
mix = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]
CELL, ACROSS, REACH = .9, 4, .43        # the sheet of crystals: sixteen of .9 m, each a disc of .43 of its square


class Tile:
    def __init__(self, wide, high, n, seed=0):
        self.w, self.h, self.W, self.H, self.seed = wide, high, n, int(round(n * high / wide / 16)) * 16, seed
        self.px, self.py = wide / self.W, high / self.H
        self.x, self.y = np.meshgrid((np.arange(self.W, dtype=np.float32) + .5) * self.px, (np.arange(self.H, dtype=np.float32) + .5) * self.py)

    def noise(self, size, seed=0, rough=2):
        """Clouds of about `size` metres, 0 to 1, without a seam."""
        rng = np.random.default_rng(self.seed * 1000 + seed)
        a = np.zeros((self.H, self.W), np.float32)
        for k in range(rough):
            s = size / 2 ** k / 2.5
            few = max(1, int(s / self.px / 4))      # broad clouds are reckoned small and drawn large
            h, w = self.H // few, self.W // few
            b = gaussian_filter(rng.standard_normal((h, w)).astype(np.float32), max(.5, s / self.px / few), mode="wrap")
            if few > 1:
                b = np.asarray(Image.fromarray(np.pad(b, 4, mode="wrap")).resize(((w + 8) * few, (h + 8) * few), Image.BICUBIC))[4 * few:, 4 * few:]
                b = np.pad(b, ((0, max(0, self.H - b.shape[0])), (0, max(0, self.W - b.shape[1]))), mode="edge")[:self.H, :self.W]
            a += b / b.std() * .6 ** k
        a = (a - a.mean()) / a.std()
        return np.clip(.5 + a * .22, 0, 1)


def save(me, name, t, c, r, m, h, table, glow=None, **more):
    out = PICS(me)
    out.mkdir(parents=True, exist_ok=True)
    g = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)[::-1])
    g(srgb(c)).save(out / f"{name}-colour.png", compress_level=4)
    g(r).save(out / f"{name}-rough.png", compress_level=4)
    dy, dx = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2 / t.py, (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 / t.px
    k = float(np.clip(np.percentile(np.abs(np.stack([dx, dy]))[:, ::3, ::3], 99.8) / .9, .004, 1.6))
    n = np.dstack([-dx / k, -dy / k, np.ones_like(dx)])
    g(n / np.linalg.norm(n, axis=2, keepdims=True) * .5 + .5).save(out / f"{name}-normal.png", compress_level=4)
    q = {"metres": [round(t.w, 5), round(t.h, 5)], "colour": f"{name}-colour.png", "rough": f"{name}-rough.png", "normal": f"{name}-normal.png", "normalScale": round(k, 4)}
    if np.ptp(m) < .02:
        q["metal"] = round(float(np.mean(m)), 2)
    else:
        g(m).save(out / f"{name}-metal.png", compress_level=4)
        q["metal"] = f"{name}-metal.png"
    if glow is not None:
        g(glow).save(out / f"{name}-glow.png", compress_level=4)
        q["glow"] = f"{name}-glow.png"
    table[name] = q | more
    print(name, f"{t.W} x {t.H}", q["metres"], "relief", q["normalScale"], flush=True)


def etched(me, name, table, tone=1.0, seed=3, wide=3.2, n=2048, dark=0.0):
    """The bands that acid brings out in iron that cooled slowly: long plates in few directions, thin bright skins between them, fine grain in the gaps."""
    t = Tile(wide, wide, n, seed)
    rng = np.random.default_rng(seed)
    own, ridge = np.full(t.x.shape, -1.0, np.float32), np.full(t.x.shape, 9.0, np.float32)
    way = np.zeros(t.x.shape, np.float32)
    # directions that close on themselves over the tile
    ways = [(1, 0), (1, 2), (2, -3), (1, -1)]
    bars = []
    for k in range(4):
        for size, many in ((1.0, 90), (.55, 330), (.28, 900)):        # the long plates first, shorter ones fill what they leave
            for _ in range(int(many * (1, 1.1, 1, .45)[k])):
                bars.append((size + rng.uniform(-.12, .12), k, rng.uniform(0, wide), rng.uniform(0, wide), size * rng.uniform(.12, .50), (.35 + .65 * size) * rng.uniform(.010, .022), rng.uniform(0, 1)))
    bars.sort(key=lambda q: -q[0])
    for _, k, x, y, half, thick, shade in bars:
        a, b = np.array(ways[k], float) / math.hypot(*ways[k])
        rx, ry = half * abs(a) + thick * abs(b) + .01, half * abs(b) + thick * abs(a) + .01
        c = np.arange(math.floor((x - rx) / t.px), math.ceil((x + rx) / t.px))
        q = np.arange(math.floor((y - ry) / t.py), math.ceil((y + ry) / t.py))
        dx, dy = np.meshgrid((c + .5) * t.px - x, (q + .5) * t.py - y)
        at = np.ix_(q % t.H, c % t.W)
        u, v = dx * a + dy * b, -dx * b + dy * a
        v = v + .0016 * np.sin(u * 23 + x * 9)
        d = np.minimum(thick * (1 - .35 * (u / half) ** 2) - np.abs(v), (half - np.abs(u)) * .55)
        free = own[at] < 0                          # what lies there already stays: later plates stop at it
        on = (d > 0) & free
        own[at] = np.where(on, shade, own[at])
        way[at] = np.where(on, k, way[at])
        ridge[at] = np.where((d > -.004) & free, np.minimum(ridge[at], np.abs(d)), ridge[at])
    plate = own >= 0
    fine, mid, big = t.noise(.006, 1), t.noise(.09, 2), t.noise(.9, 3)
    skin = np.exp(-(ridge / .0013) ** 2)
    lit = np.choose(way.astype(int), [.94, .80, 1.08, .87])
    c = V(.36, .335, .305) * (np.where(plate, lit * (.86 + .22 * own), .66) * (.90 + .20 * mid))[..., None]
    c = mix(c, V(.60, .56, .50), .42 * skin)
    rust = smooth(.62, .92, .6 * big + .4 * mid) * (.35 + .65 * (1 - plate))
    c = mix(c, V(.20, .115, .060), .55 * rust) * tone
    c = c * (1 - dark * smooth(.3, .8, big))[..., None]
    r = np.where(plate, .30 + .10 * (way == 1) - .05 * (way == 2) + .06 * (own - .5), .50) + .10 * (fine - .5) + .16 * rust - .06 * skin
    h = np.where(plate, 0, -.0007) + .0006 * skin + .00016 * (fine - .5) + .0011 * (mid - .5) + np.where(plate, .0003 * own, 0)
    h = gaussian_filter(h.astype(np.float32), .7, mode="wrap")
    save(me, name, t, c, np.clip(r, .16, .8), np.clip(1 - .45 * rust, 0, 1), h, table)


def olivine(me, table, tints, n=2048, seed=11):
    """Sixteen crystals, as one sees into them against the light: a back of broken faces, cracks that run away from the eye as curved veils, dark grains, brown along the edge."""
    t = Tile(CELL * ACROSS, CELL * ACROSS, n, seed)
    m = n // ACROSS
    G, C, R, H = (np.zeros((n, n, *k), np.float32) for k in ((), (3,), (), ()))
    rng = np.random.default_rng(seed)
    warp = [2 * t.noise(.30, 20 + k, 3) - 1 for k in range(2)]
    ripple, grain, cloud, dust = t.noise(.05, 30, 2), t.noise(.012, 31), t.noise(.34, 32, 3), t.noise(.005, 33, 1)
    y, x = np.meshgrid(*[(np.arange(m, dtype=np.float32) + .5) / m * 2 - 1] * 2, indexing="ij")
    x, y = x / (2 * REACH), y / (2 * REACH)          # the disc of the crystal has radius 1
    for j in range(ACROSS):
        for i in range(ACROSS):
            s = (slice(j * m, j * m + m), slice(i * m, i * m + m))
            wx, wy, rp, gr, cl, du = (a[s] for a in (*warp, ripple, grain, cloud, dust))
            X, Y = x + .10 * wx, y + .10 * wy
            rho = np.hypot(x, y)
            # the back: some faces that lean against each other, each sends its own light
            k = rng.integers(6, 11)
            p = np.stack([rng.uniform(-.9, .9, k), rng.uniform(-.9, .9, k)], 1)
            d, q = cKDTree(p).query(np.stack([(x + .035 * wx).ravel(), (y + .035 * wy).ravel()], 1), k=2)
            face, gap = q[:, 0].reshape(x.shape), (d[:, 1] - d[:, 0]).reshape(x.shape).astype(np.float32)
            lean = rng.uniform(-1, 1, (k, 2)).astype(np.float32)
            back = rng.uniform(.34, 1.0, k).astype(np.float32)[face] * (1 + .34 * (x * lean[face, 0] + y * lean[face, 1]))
            deep = rng.uniform(.5, 1.0, k).astype(np.float32)[face]
            light = back * (1 - .28 * np.exp(-(gap / .028) ** 2)) * (.70 + .60 * cl)
            brown = .25 * deep + .25 * (1 - cl)
            groove = np.zeros_like(x)
            for _ in range(rng.integers(6, 10)):      # cracks: a line at the front, behind it the broken face going down to one side
                a, off, bow, wd = rng.uniform(0, TAU), rng.uniform(-.75, .75), rng.uniform(-.55, .55), rng.uniform(.16, .62)
                u, v = X * math.cos(a) + Y * math.sin(a), -X * math.sin(a) + Y * math.cos(a)
                f = v - off - bow * u * u + .05 * np.sin(u * rng.uniform(3, 7) + rng.uniform(0, 6))
                e0 = rng.uniform(-1.1, .3)
                run = smooth(e0, e0 + .12, u) * smooth(e0 + rng.uniform(.6, 1.9), e0 + .5, u)
                into = np.clip(f / wd, 0, 1)
                veil = (f > 0) * (1 - into) ** 1.4 * run
                shell = .5 + .5 * np.sin(np.hypot(u - e0, f * 2.2) * rng.uniform(26, 44) + 5 * rp)
                if rng.random() < .5:
                    light = light * (1 - veil * (.34 + .22 * shell))                                  # it turns the light away
                else:
                    light = light + veil * (.20 + .34 * shell * (1 - into)) * (.5 + .5 * back)      # it catches it
                line = np.exp(-(f / .0075) ** 2) * run
                light = light * (1 - .55 * line) + .30 * line * np.exp(-((f - .010) / .006) ** 2)
                brown = brown + .55 * line + .28 * veil * (1 - into)
                groove = np.maximum(groove, line)
            for _ in range(rng.integers(1, 6)):      # grains shut in, soft where they lie deep
                a, b, z = rng.uniform(-.8, .8), rng.uniform(-.8, .8), rng.uniform(.010, .030)
                light = light * (1 - .5 * smooth(z * 1.9, z * .4, np.hypot(X - a, (Y - b) * rng.uniform(.7, 1.6)) + .05 * (rp - .5)))
            light = light * (1 - .22 * smooth(.72, .92, du) - .15 * (gr - .5))
            rim = smooth(1.06, .74, rho + .16 * (cl - .5))
            light = light * (.16 + .84 * rim)
            brown = np.clip(brown + .55 * (1 - rim), 0, 1)
            G[s] = light
            C[s] = mix(mix(np.broadcast_to(V(.30, .235, .045), (*x.shape, 3)), V(.135, .060, .016), brown), V(.52, .47, .22), np.clip(.35 * (light - .8), 0, .5)) * np.clip(.45 + .55 * light, .25, 1.2)[..., None]
            R[s] = .10 + .10 * cl + .25 * groove + .10 * smooth(.6, .9, gr) * smooth(.4, .8, rp)
            H[s] = -.0010 * groove + .0016 * (cl - .5) + .00035 * (rp - .5)
    G = G / np.percentile(G, 99.7)
    save(me, "olivine", t, C, np.clip(R, .07, .7), np.zeros_like(R), gaussian_filter(H, .7), table, glow=np.clip(G, 0, 1) ** 1.25, f0=.06)
    q = table.pop("olivine")
    for name, colour in tints.items():
        table[name] = {**q, "glowColour": list(colour)}


def plain(me, name, table, colour, rough=.34, wide=1.6, n=1024, seed=21, worn=.4):
    t = Tile(wide, wide, n, seed)
    a, b, f = t.noise(.5, 1, 3), t.noise(.06, 2), t.noise(.004, 3)
    c = V(*colour) * (.72 + .56 * (.6 * a + .4 * b))[..., None]
    save(me, name, t, c, np.clip(rough + .16 * (a - .5) * worn * 2 + .10 * (f - .5), .1, .8), np.ones_like(a), .0010 * a + .0004 * b + .00006 * f, table)
