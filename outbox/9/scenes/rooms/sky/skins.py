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


def save(me, name, t, c, r, m, h, table, glow=None, lean=(0, 0), **more):
    out = PICS(me)
    out.mkdir(parents=True, exist_ok=True)
    g = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)[::-1])
    g(srgb(c)).save(out / f"{name}-colour.png", compress_level=4)
    g(r).save(out / f"{name}-rough.png", compress_level=4)
    dy, dx = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2 / t.py, (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 / t.px
    dy, dx = dy + lean[1], dx + lean[0]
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


WAYS = [math.radians(14 + 60 * k) for k in range(3)]     # a cut along a face of the octahedron: three families of plates at sixty degrees


def etched(me, name, table, tone=1.0, seed=3, wide=3.2, n=2048, big=1.0, dull=0.0, metal=1.0, calm=1.0, bars=None, rusty=1.0, paint=None):
    """The bands that acid brings out in iron that cooled slowly: long plates in three directions, finer ones between them, thin bright skins along their edges.
    The face is polished flat. Nothing stands out: each plate leans by a hair and shines at its own angle."""
    paint = calm if paint is None else paint         # how far the bands differ in colour; with little of it they show only where light grazes them
    t = Tile(wide, wide, n, seed)
    rng = np.random.default_rng(seed)
    z = t.x.shape
    own, ridge, way = np.full(z, -1.0, np.float32), np.full(z, 9.0, np.float32), np.zeros(z, np.float32)
    lx, ly = np.zeros(z, np.float32), np.zeros(z, np.float32)
    area = 1 if bars else (wide / big) ** 2 / 10.24
    laid = []
    for order, (many, l0, l1, w0, w1) in enumerate(bars or ((96, .22, .72, .017, .038), (360, .10, .34, .009, .018), (1300, .04, .15, .004, .009))):
        for i in range(int(many * area)):
            laid.append((order, i % 3, rng.uniform(0, wide), rng.uniform(0, wide), rng.uniform(l0, l1) * big, rng.uniform(w0, w1) * big, rng.uniform(0, 1), rng.normal(0, .020 * calm, 2)))
    for _, k, x, y, half, thick, shade, tip in laid:
        a, b = math.cos(WAYS[k]), math.sin(WAYS[k])
        half = min(half, wide * .49)
        rx, ry = half * abs(a) + thick * abs(b) + .01, half * abs(b) + thick * abs(a) + .01
        c = np.arange(math.floor((x - rx) / t.px), math.ceil((x + rx) / t.px))
        q = np.arange(math.floor((y - ry) / t.py), math.ceil((y + ry) / t.py))
        c, q = c[:t.W], q[:t.H]
        dx, dy = np.meshgrid((c + .5) * t.px - x, (q + .5) * t.py - y)
        at = np.ix_(q % t.H, c % t.W)
        u, v = dx * a + dy * b, -dx * b + dy * a
        v = v + .0012 * big * np.sin(u * 17 / big + x * 9)
        d = np.minimum(thick * (1 - .22 * (u / half) ** 2) - np.abs(v), (half - np.abs(u)) * .5)
        free = own[at] < 0                          # what lies there already stays: later plates stop at it
        on = (d > 0) & free
        own[at] = np.where(on, shade, own[at])
        way[at] = np.where(on, k, way[at])
        lx[at], ly[at] = np.where(on, tip[0], lx[at]), np.where(on, tip[1], ly[at])
        ridge[at] = np.where((d > -.003 * big) & free, np.minimum(ridge[at], np.abs(d)), ridge[at])
    plate = own >= 0
    fine, mid, broad = t.noise(.006 * big, 1), t.noise(.09 * big, 2), t.noise(.9 * big, 3)
    edge = np.exp(-(ridge / max(.0009 * big, .8 * t.px)) ** 2)
    lit = 1 + paint * (np.choose(way.astype(int), [.96, .86, 1.05]) - 1)
    c = V(.360, .352, .342) * (np.where(plate, lit * (.98 + .16 * paint * (own - .5)), 1 - .24 * paint) * (.93 + .14 * mid))[..., None]
    c = mix(c, V(.56, .53, .48), .30 * edge * min(1, paint * 1.6))
    rust = smooth(.66, .95, .6 * broad + .4 * mid) * (.3 + .7 * (1 - plate)) * rusty
    c = mix(c, V(.20, .125, .075), .22 * rust) * tone
    r = np.where(plate, .32 + calm * (np.choose(way.astype(int), [-.02, .09, -.07]) + .07 * (own - .5)), .32 + .15 * calm) + .05 * (fine - .5) + .14 * rust - .03 * edge + dull
    h = .00010 * big * (fine - .5) + .0011 * big * (mid - .5)
    soft = lambda a: gaussian_filter(a, .8, mode="wrap")
    save(me, name, t, c, np.clip(soft(r.astype(np.float32)), .16, .8), metal * np.clip(1 - .45 * rust, 0, 1), soft(h.astype(np.float32)), table, lean=(soft(lx), soft(ly)))


LIT = 10        # of the sixteen crystals, those with light behind them; the rest hold a little of it at one edge


def olivine(me, table, tints, n=2048, seed=11):
    """Sixteen crystals, as one sees into them against the light, which comes from +x: a back of broken faces, cracks that run away from the eye as curved veils, dark grains, brown along the edge."""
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
            s, dark = (slice(j * m, j * m + m), slice(i * m, i * m + m)), j * ACROSS + i >= LIT
            wx, wy, rp, gr, cl, du = (a[s] for a in (*warp, ripple, grain, cloud, dust))
            X, Y = x + .10 * wx, y + .10 * wy
            rho = np.hypot(x, y)
            # two layers of broken faces, one behind the other, so that the eye goes in by steps
            light, brown = np.ones_like(x), .25 * (1 - cl)
            for depth, (few, many, low) in enumerate(((2, 4, .72), (3, 6, .78))):
                k = rng.integers(few, many)
                p = np.stack([rng.uniform(-.95, .95, k), rng.uniform(-.95, .95, k)], 1)
                w = .05 * (1 + depth)
                d, q = cKDTree(p).query(np.stack([(x + w * wx).ravel(), (y + w * wy).ravel()], 1), k=2)
                face, gap = q[:, 0].reshape(x.shape), (d[:, 1] - d[:, 0]).reshape(x.shape).astype(np.float32)
                lean = rng.uniform(-1, 1, (k, 2)).astype(np.float32)
                light *= rng.uniform(low, 1.0, k).astype(np.float32)[face] * (1 + .42 * (x * lean[face, 0] + y * lean[face, 1]))
                light *= 1 - (.05 + .05 * depth) * np.exp(-(gap / (.05 + .04 * depth)) ** 2)
            light *= .60 + .80 * cl
            flash = np.zeros_like(x)
            for _ in range(rng.integers(3, 6)):      # a crack: a broken plane that goes down into the stone; one sees its near edge as a hair and its face as a veil
                a, off, bow, wd = rng.uniform(0, TAU), rng.uniform(-.75, .75), rng.uniform(-.55, .55), rng.uniform(.10, .42)
                u, v = X * math.cos(a) + Y * math.sin(a), -X * math.sin(a) + Y * math.cos(a)
                f = v - off - bow * u * u + .05 * np.sin(u * rng.uniform(3, 7) + rng.uniform(0, 6))
                e0 = rng.uniform(-1.1, .3)
                run = smooth(e0, e0 + .2, u) * smooth(e0 + rng.uniform(.6, 1.9), e0 + .5, u)
                into = np.clip(f / wd, 0, 1)
                veil = (f > 0) * (1 - into) ** 1.7 * run
                shell = .5 + .5 * np.sin(np.hypot(u - e0, f * 2.2) * rng.uniform(26, 44) + 5 * rp)
                hair = np.exp(-(f / .0045) ** 2) * run
                if rng.random() < .45:               # it turns the light away
                    light *= 1 - veil * (.42 + .20 * shell) - .30 * hair
                    brown = brown + .30 * veil
                else:                                # it catches it
                    flash = np.maximum(flash, veil * (.35 + .65 * shell * (1 - into)) + .5 * hair)
            for _ in range(rng.integers(1, 6)):      # grains shut in, soft where they lie deep
                a, b, z = rng.uniform(-.8, .8), rng.uniform(-.8, .8), rng.uniform(.010, .030)
                light = light * (1 - .5 * smooth(z * 1.9, z * .4, np.hypot(X - a, (Y - b) * rng.uniform(.7, 1.6)) + .05 * (rp - .5)))
            light = light * (1 - .14 * smooth(.76, .94, du) - .10 * (gr - .5))
            side = x + .22 * wx + .10 * (cl - .5)
            rim = smooth(1.04, .62, rho + .20 * (cl - .5))
            if dark:
                light = light * smooth(.25, 1.0, side) ** 1.6 * smooth(1.05, .93, rho) * 1.25 + light * .055 * smooth(1.0, .5, rho)
                flash = flash * smooth(.1, .9, side) * .35
            else:
                light = light * (.10 + .75 * smooth(-1.0, .9, side) ** 1.6 + .30 * np.exp(-(((x - .40) / .36) ** 2 + (y / .52) ** 2)) + .75 * np.exp(-(((x - .46) / .17) ** 2 + ((y + .12 * wy) / .27) ** 2))) * (.06 + .94 * rim) ** 1.3
                flash = flash * (.25 + .75 * smooth(-.8, .5, side)) * rim * .55
            light = light + flash * (.25 + .75 * light)
            brown = np.clip(brown + .75 * (1 - rim) * (not dark), 0, 1)
            G[s] = light
            C[s] = mix(np.broadcast_to(V(.105, .085, .016) if not dark else V(.040, .044, .014), (*x.shape, 3)), V(.060, .026, .007), brown) * (.6 + .7 * np.clip(light, 0, 1))[..., None]
            R[s] = .09 + .08 * cl + .06 * smooth(.6, .9, gr) * smooth(.4, .8, rp)
            H[s] = .0014 * (cl - .5) + .0002 * (rp - .5)
    G = G / np.percentile(G, 99.8)
    save(me, "olivine", t, C, np.clip(R, .07, .7), np.zeros_like(R), gaussian_filter(H, .7), table, glow=np.clip(G, 0, 1), f0=.06)
    q = table.pop("olivine")
    for name, colour in tints.items():
        table[name] = {**q, "glowColour": list(colour)}


def lit(me, name, table, colour, power):
    """A line that shines evenly."""
    t = Tile(.1, .1, 16)
    a = np.ones_like(t.x)
    save(me, name, t, V(.3, .3, .3) * a[..., None], .6 * a, 0 * a, 0 * a, table, glow=a, glowColour=[power * c for c in colour])


def plain(me, name, table, colour, rough=.34, wide=1.6, n=1024, seed=21, worn=.4, metal=1.0, cloud=.56, grain=1.0):
    """grain: how deep the small unevenness is; a thing the size of a hand needs less than a wall."""
    t = Tile(wide, wide, n, seed)
    a, b, f = t.noise(.5, 1, 3), t.noise(.06, 2), t.noise(.004, 3)
    c = V(*colour) * (1 + cloud * (.6 * a + .4 * b - .5))[..., None]
    save(me, name, t, c, np.clip(rough + .16 * (a - .5) * worn * 2 + .10 * grain * (f - .5), .1, .8), np.full_like(a, metal), grain * (.0010 * a + .0004 * b + .00006 * f), table)
