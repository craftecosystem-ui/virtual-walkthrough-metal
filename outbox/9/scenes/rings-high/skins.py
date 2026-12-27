"""Pictures of the galleries' metals, reckoned from numbers alone: hammer, lathe, chisel, rubbing, tarnish. Everything repeats without a seam.
python skins.py voice [finest size, usual 2048]"""
import json
import math
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree

from ring import OUT, PICS, TAU, smooth

V = lambda *c: np.array(c, np.float32)
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
mix = lambda a, b, t: a + (b - a) * (np.asarray(t)[..., None])
# base, tarnish and dirt as the shaft's storeys have them (scenes/shaft/coat.py)
LOOK = {"iron": ((.34, .345, .36), (.12, .115, .115), (.014, .013, .013)), "steel": ((.330, .350, .430), (.165, .180, .235), (.014, .015, .020)), "pale": ((.370, .345, .335), (.200, .185, .178), (.012, .011, .011)), "dim": ((.60, .50, .39), (.22, .175, .130), (.014, .012, .010)), "blue": ((.032, .068, .215), (.013, .027, .095), (.004, .005, .010)), "green": ((.022, .115, .090), (.010, .045, .038), (.004, .006, .006)), "black": ((.030, .026, .032), (.010, .009, .012), (.004, .004, .005)), "wine": ((.170, .022, .040), (.070, .011, .019), (.006, .004, .005)), "cup": ((.72, .455, .365), (.215, .120, .092), (.022, .014, .012)), "cast": ((.80, .715, .610), (.36, .295, .235), (.030, .024, .020)), "gold": ((1.0, .775, .380), (.52, .345, .135), (.026, .018, .014)), "dusk": ((.034, .098, .098), (.018, .056, .064), (.006, .010, .011)), "night bronze": ((.215, .140, .098), (.105, .068, .050), (.012, .008, .007)), "patina": ((.250, .300, .235), (.110, .165, .130), (.020, .024, .018)), "bronze": ((.46, .315, .205), (.150, .098, .064), (.014, .010, .008)), "vault": ((.66, .43, .31), (.22, .125, .080), (.020, .012, .009)),
        "brass": ((.910, .740, .440), (.50, .35, .16), (.045, .028, .016)), "gong": ((.560, .325, .180), (.210, .115, .062), (.040, .028, .020)), "copper": ((.955, .638, .538), (.33, .13, .08), (.026, .015, .012)),
        "silver": ((.930, .890, .820), (.40, .33, .25), (.026, .022, .020)), "night": ((.165, .245, .460), (.060, .085, .170), (.008, .010, .018)), "slate": ((.150, .162, .215), (.070, .075, .105), (.007, .007, .010)), "floor": ((.27, .195, .145), (.115, .080, .060), (.010, .008, .007))}
TOP = 2048


class Tile:
    def __init__(self, wide, high, px, seed=0):
        """wide, high in metres; px metres a point. Never more than TOP points a side."""
        px = max(px, wide / TOP, high / TOP)
        self.W, self.H = [max(16, int(round(v / px / 16)) * 16) for v in (wide, high)]
        self.w, self.h, self.seed = wide, high, seed
        self.x, self.y = np.meshgrid((np.arange(self.W, dtype=np.float32) + .5) * wide / self.W, (np.arange(self.H, dtype=np.float32) + .5) * high / self.H)
        self.px, self.py = wide / self.W, high / self.H

    def noise(self, size, seed=0, stretch=1.0, rough=2):
        """Clouds of about `size` metres, 0 to 1."""
        rng = np.random.default_rng(self.seed * 1000 + seed)
        a = np.zeros((self.H, self.W), np.float32)
        for k in range(rough):
            s = size / 2 ** k / 2.5
            b = gaussian_filter(rng.standard_normal((self.H, self.W)).astype(np.float32), (max(.5, min(s * stretch / self.py, self.H / 3)), max(.5, min(s / self.px, self.W / 3))), mode="wrap")
            a += b / b.std() * .6 ** k
        a = (a - a.mean()) / a.std()
        return np.clip(.5 + a * .22, 0, 1)

    def beat(self, size, seed=0, deep=.0006, tilt=.4):
        """Blows of the hammer: every blow a shallow bowl that cuts its neighbours; height in metres and the distance to the ridge."""
        rng = np.random.default_rng(self.seed * 1000 + 77 + seed)
        nx, ny = max(2, round(self.w / size)), max(2, round(self.h / size))
        i, j = np.meshgrid(np.arange(nx), np.arange(ny))
        c = np.stack([(i.ravel() + .5 * (j.ravel() % 2) + .25 + rng.uniform(-.34, .34, i.size)) * self.w / nx, (j.ravel() + .5 + rng.uniform(-.34, .34, i.size)) * self.h / ny], 1) % [self.w, self.h]
        d, k = cKDTree(c, boxsize=[self.w, self.h]).query(np.stack([self.x.ravel(), self.y.ravel()], 1), k=2, workers=1)
        amp = rng.uniform(.5, 1.25, i.size)[k[:, 0]]
        lean = rng.uniform(-1, 1, (i.size, 2))[k[:, 0]]
        p = np.stack([self.x.ravel(), self.y.ravel()], 1) - c[k[:, 0]]
        p = (p + np.array([self.w, self.h]) / 2) % [self.w, self.h] - np.array([self.w, self.h]) / 2
        h = deep * ((d[:, 0] / size) ** 2 * 3.2 * amp + tilt * (p * lean).sum(1) / size)
        ridge = (d[:, 1] - d[:, 0]) / size
        return gaussian_filter(h.reshape(self.H, self.W).astype(np.float32), .6, mode="wrap"), ridge.reshape(self.H, self.W).astype(np.float32)

    def rub(self, seed=0, along="x", deep=.00004):
        a = self.noise(.004, 50 + seed, 1, 1)
        s = (.4, .05 / self.px) if along == "x" else (.05 / self.py, .4)
        b = gaussian_filter(a - .5, s, mode="wrap")
        return b / b.std() * deep * .4

    def sd(self, solid):
        """Distance to an edge in metres, plus inside, minus outside, across the seams."""
        m = np.pad(solid, ((self.H // 4,) * 2, (self.W // 4,) * 2), mode="wrap")
        d = distance_transform_edt(m, sampling=(self.py, self.px)) - distance_transform_edt(~m, sampling=(self.py, self.px))
        return d[self.H // 4:-(self.H // 4), self.W // 4:-(self.W // 4)].astype(np.float32)


dome = lambda d, w, h: h * np.sqrt(np.maximum(0, 1 - (1 - np.clip(d / w, 0, 1)) ** 2))


def coat(t, look, h, old=(.42, .95), rough=(.18, .38, .52), cave=None, high=None, seed=0, hot=0.0):
    """Tarnish in clouds, dirt where `cave` says, bright where `high` says that hands and cloths come."""
    base, tarnish, dark = (V(*c) for c in LOOK[look])
    big, mid, fine = t.noise(max(t.w, t.h) * .42, 1 + seed), t.noise(.22, 2 + seed), t.noise(.035, 3 + seed)
    o = smooth(old[0], old[1], .5 * big + .35 * mid + .15 * fine).astype(np.float32)
    if high is not None:
        o = o * (1 - .85 * high)
    c = mix(np.broadcast_to(base, (t.H, t.W, 3)), tarnish, o)
    if hot:
        c = c * (1 + hot * (mid - .5)[..., None] * V(.10, -.18, -.42))
    r = rough[0] + (rough[1] - rough[0]) * o + (fine - .5) * .08
    m = np.ones_like(r)
    if cave is not None:
        k = np.clip(cave * (.65 + .7 * mid), 0, 1)
        c, r, m = mix(c, dark, k), r + (rough[2] - r) * k, 1 - .82 * k
    return c, np.clip(r, .06, .95), m, h


def save(me, name, t, c, r, m, h, table, glow=None, across=1.0, **more):
    out = PICS(me)
    out.mkdir(parents=True, exist_ok=True)
    g = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)[::-1])
    g(srgb(c)).save(out / f"{name}-colour.png", compress_level=4)
    g(r).save(out / f"{name}-rough.png", compress_level=4)
    dy, dx = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2 / t.py, (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 / t.px
    dx = dx * across
    k = float(np.clip(np.percentile(np.abs(np.stack([dx, dy]))[:, ::3, ::3], 99.8) / .9, .004, 1.6))
    n = np.dstack([-dx / k, -dy / k, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    g(n * .5 + .5).save(out / f"{name}-normal.png", compress_level=4)
    q = {"metres": [round(t.w, 5), round(t.h, 5)], "colour": f"{name}-colour.png", "rough": f"{name}-rough.png", "normal": f"{name}-normal.png", "normalScale": round(k, 4)}
    if np.ptp(m) < .02:
        q["metal"] = round(float(m.mean()), 2)
    else:
        g(m).save(out / f"{name}-metal.png", compress_level=4)
        q["metal"] = f"{name}-metal.png"
    if glow:
        q |= {"glowColour": list(glow)}
        g(np.ones((16, 16))).save(out / f"{name}-glow.png")
        q["glow"] = f"{name}-glow.png"
    table[name] = q | more
    print(name, f"{t.W} x {t.H}", q["metres"], "relief", q["normalScale"], flush=True)


def hammered(me, name, look, table, tile=2.4, size=.05, deep=.0006, px=.0012, seed=0, old=(.42, .95), rough=(.18, .38, .52), wide=.0, hot=.0, high=None, metal=1.0):
    t = Tile(tile, tile, px, seed)
    h, ridge = t.beat(size, 0, deep)
    if wide:
        h2, _ = t.beat(size * 5.3, 1, wide)
        h = h + gaussian_filter(h2, size / t.px * .8, mode="wrap")
    polish = smooth(.45, 0, ridge) * .25 + .45 * smooth(.5, .8, t.noise(.10, 31))
    c, r, m, h = coat(t, look, h + t.rub(), old, rough, high=np.clip(polish + (0 if high is None else high), 0, 1), seed=seed, hot=hot)
    save(me, name, t, c, r, m * metal, h, table)


PET = lambda v: np.interp(v, [0, .06, .18, .35, .55, .72, .85, .94, 1], [.55, .74, .90, .99, 1, .86, .58, .26, 0])


def petals(me, name, table, look="gold", ground="bronze", n=10, wide=1.6, high=.42):
    """A band of lotus petals, beaten up from behind, a second row between the first."""
    t = Tile(wide, high, .0009, 5)
    p = wide / n
    v = (t.y - .018) / (high - .036)
    h = np.zeros_like(t.x)
    solid = np.zeros_like(t.x)
    for off, sc, up in ((.5, .97, .006), (0, .82, .012)):
        u = np.abs((t.x / p + off) % 1 - .5) * p
        w = PET(np.clip(v / sc, 0, 1)) * p * .485
        d = np.where((v > 0) & (v < sc), np.minimum(w - u, np.minimum(v, (sc - v) * .8 + .0) * high), -.01)
        z = dome(d, .016, up) - .5 * up * smooth(.014, .042, d) + .55 * up * np.exp(-(u / .0045) ** 2) * (d > .004)
        h = np.where(d > 0, np.maximum(z, h if off else -1), np.where(d > -.004, np.minimum(h, 0), h))
        solid = np.where(d > 0, 1.0, np.where(d > -.004, 0, solid))
    e, _ = t.beat(.018, 0, .00016)
    deep = np.clip(1 - gaussian_filter(h, .004 / t.px, mode="wrap") / .006, 0, 1)
    c, r, m, _ = coat(t, look, h, (.45, .98), (.20, .36, .5), cave=np.clip(.9 * deep * (1 - solid) + .55 * smooth(.0045, .001, h) * solid, 0, 1), high=smooth(.006, .012, h), seed=5)
    g, r2, m2, _ = coat(t, ground, h, seed=6)
    s = gaussian_filter(solid, .6, mode="wrap")
    save(me, name, t, mix(g, V(0, 0, 0), 0 * s) * (1 - s)[..., None] + c * s[..., None], r2 * (1 - s) + r * s, m2 * (1 - s) + m * s, h + e * solid, table)


def waves(me, table):
    """The shaft's own waves (its lattice for this storey), here as gold wire on a dark sheet."""
    p, hh = .72, .56
    t = Tile(2 * p, 2 * hh, .0008, 7)
    d = np.full_like(t.x, 9)
    for j in range(-1, 4):
        for amp, wd in ((.5, .0125), (.30, .0065), (.12, .0065)):
            ph = np.pi * t.x / (p / 2) + np.pi / 2 * (j % 2)
            g, sl = np.sin(ph) * hh * amp, np.cos(ph) * hh * amp * np.pi / (p / 2)
            for s in (-1, 1):
                d = np.minimum(d, np.abs(t.y - j * hh - s * g) / np.sqrt(1 + sl ** 2) - wd)
    dots = np.full_like(t.x, 9)
    for j in range(-1, 4):
        for i in range(-1, 6):
            x = (i - (.5 if j % 2 else 0)) * p / 2
            dots = np.minimum(dots, np.hypot(t.x - x, t.y - j * hh) - .021)
    on = smooth(.0006, -.0006, np.minimum(d, dots))
    e, ridge = t.beat(.024, 0, .00030)
    h = np.maximum(dome(-d, .009, .0060), dome(-dots, .021, .013)) + e * (1 - on)
    c, r, m, _ = coat(t, "gold", h, (.45, 1.0), (.18, .36, .5), high=smooth(.003, .006, h), seed=7)
    near = smooth(.012, 0, np.minimum(d, dots))
    g, r2, m2, _ = coat(t, "dusk", h, (.30, .85), (.26, .42, .55), cave=.75 * near, high=smooth(.10, 0, ridge) * .5, seed=8)
    save(me, "v-wave", t, c * .30 * on[..., None] + g * (1 - on)[..., None], r * on + r2 * (1 - on), m * on + m2 * (1 - on), h, table)


def bossed(me, name, table, look="bronze", stud="gold", p=.30, seed=9):
    """Riveted sheet as beside the shaft's gates: a net of chased lines, a stud at every crossing."""
    t = Tile(4 * p, 4 * p, .0010, seed)
    a, b = (t.x + t.y) / p, (t.x - t.y) / p
    e1, e2 = np.abs((a + .5) % 1 - .5) * p / math.sqrt(2), np.abs((b + .5) % 1 - .5) * p / math.sqrt(2)
    lines = np.minimum(e1, e2)
    r0 = np.hypot(np.abs((a + .5) % 1 - .5), np.abs((b + .5) % 1 - .5)) * p / math.sqrt(2)
    e, ridge = t.beat(.055, 0, .00065)
    st = smooth(.0208, .0196, r0)
    h = e * (1 - st) - .0016 * np.exp(-(lines / .0028) ** 2) * (1 - st) + np.where(r0 < .020, .011 * np.sqrt(np.maximum(0, 1 - (r0 / .020) ** 2)), 0) + .0025 * np.exp(-((r0 - .0265) / .0030) ** 2)
    c, r, m, _ = coat(t, look, h, (.32, .90), (.24, .40, .52), cave=np.clip(.8 * np.exp(-(lines / .005) ** 2) + .8 * np.exp(-((r0 - .022) / .003) ** 2), 0, 1) * (1 - st), high=smooth(.14, 0, ridge) * .6, seed=seed)
    g, r2, m2, _ = coat(t, stud, h, (.5, 1.0), (.18, .34, .5), seed=seed + 1)
    save(me, name, t, c * (1 - st)[..., None] + g * st[..., None], r * (1 - st) + r2 * st, m * (1 - st) + m2 * st, h, table)


def lathed(me, name, table, look="gong", wide=1.0 * TAU / 4, high=1.0, seed=11):
    """Turned bronze: the tool's rings run across v, the hammer that tuned it is still felt under them."""
    t = Tile(wide, high, .0010, seed)
    rng = np.random.default_rng(seed)
    line = gaussian_filter(rng.standard_normal(t.H), 1.0, mode="wrap")
    line = line / line.std()
    band = np.interp(t.y[:, 0], np.linspace(0, high, 25), np.r_[(b := rng.uniform(0, 1, 24)), b[:1]])
    e, ridge = t.beat(.034, 0, .00040)
    h = e * (.55 + .45 * band[:, None]) + (line * .000035)[:, None] * np.ones(t.W)[None]
    c, r, m, _ = coat(t, look, h, (.40, 1.0), (.20, .34, .5), high=np.clip(smooth(.55, .95, band)[:, None] * .6 + smooth(.12, 0, ridge) * .4, 0, 1), seed=seed, hot=.45)
    save(me, name, t, c, r, m, h.astype(np.float32), table)


def disc(me, name, table, size=4.96, seed=17, base=(.76, .48, .245), blow=.20):
    """The face of a great gong, beaten by hand: broad shallow dents in rings about its middle, one ring beside the other. No spots: the light finds the dents by itself."""
    t = Tile(size, size, .0014, seed)
    x, y = (t.x + size / 2) % size - size / 2, (t.y + size / 2) % size - size / 2
    r = np.hypot(x, y)
    rng = np.random.default_rng(seed)
    c = []
    for i in range(3, int(size / 2 / (blow * .82)) + 2):
        q = i * blow * .82
        n = round(TAU * q / blow)
        g = (np.arange(n) + rng.uniform(-.16, .16, n) + .5 * (i % 2)) * TAU / n
        c.append(np.stack([np.sin(g), np.cos(g)], 1) * (q + rng.uniform(-.012, .012, n))[:, None])
    c = np.concatenate(c)
    d, k = cKDTree(c).query(np.stack([x.ravel(), y.ravel()], 1), workers=1)
    deep = rng.uniform(.75, 1.25, len(c))[k]
    h = (.0042 * deep * np.minimum(d / (blow * .6), 1.2) ** 2).reshape(x.shape).astype(np.float32)
    h = gaussian_filter(h, .026 / t.px, mode="wrap") * smooth(.44, .60, r)  # the boss in the middle is ground smooth and polished
    boss = smooth(.62, .56, r)
    tone = 1 + .10 * (t.noise(1.3, 3) - .5)
    save(me, name, t, V(*base)[None, None] * tone[..., None] * (1 + .10 * boss)[..., None], .31 - .15 * boss, np.ones_like(h), h.astype(np.float32), table)


def plates(me, name, table, look="floor", size=1.2, seed=13, rough=(.17, .33, .55), metal=1.0):
    """Floor of cast plates, ground flat; feet have polished it in clouds."""
    t = Tile(2 * size, 2 * size, .0012, seed)
    row = np.floor(t.y / size)
    x = (t.x + size * .5 * (row % 2)) % size
    e = np.minimum(np.minimum(x, size - x), np.minimum(t.y % size, size - t.y % size))
    joint = smooth(.0024, .0012, e)
    rv = np.hypot(np.minimum(x, size - x) - .035, np.minimum(t.y % size, size - t.y % size) - .035)
    nail = smooth(.0095, .0085, rv)
    walk = t.noise(.9, 21)
    e2, ridge = t.beat(.12, 0, .00012)
    h = e2 - .0014 * joint - .0004 * np.exp(-((rv - .0095) / .0012) ** 2) + t.rub(3, "x", .00003)
    tone = np.random.default_rng(seed).uniform(.80, 1.18, (4, 4))[(row.astype(int) % 2), (np.floor((t.x + size * .5 * (row % 2)) / size).astype(int) % 2)]
    c, r, m, _ = coat(t, look, h, (.30, .85), rough, cave=np.clip(joint + .5 * np.exp(-((rv - .0095) / .0016) ** 2), 0, 1), high=smooth(.45, .72, walk) * .7, seed=seed)
    save(me, name, t, c * tone[..., None], r, m * metal, h, table, f0=.05)
    del nail


def drawn(me, name, table, look="brass", seed=15):
    """Sheet rolled into a pipe and drawn: long marks, tarnish running down."""
    t = Tile(.64, 1.6, .0010, seed)
    e, ridge = t.beat(.045, 0, .00022)
    run = t.noise(.05, 4, 14)
    c, r, m, _ = coat(t, look, e, (.45, 1.05), (.17, .36, .5), high=smooth(.6, .85, run) * .6, cave=.35 * smooth(.62, .9, 1 - run), seed=seed, hot=.4)
    save(me, name, t, c, r, m, e + t.rub(1, "y", .00006), table)


def flat(me, name, table, colour, rough, metal, glow=None):
    t = Tile(.5, .5, .5 / 64)
    f = t.noise(.1)
    save(me, name, t, np.broadcast_to(V(*colour), (t.H, t.W, 3)) * (.85 + .3 * f)[..., None], rough + .08 * (f - .5), np.full((t.H, t.W), metal, np.float32), 0 * f, table, glow)


def even(me, name, table, colour, rough, metal=1, glow=None):
    """Polished metal without any picture: one colour, one roughness. The room in the mirror gives it life."""
    t = Tile(.5, .5, .5 / 32)
    one = np.ones((t.H, t.W), np.float32)
    save(me, name, t, np.broadcast_to(V(*colour), (t.H, t.W, 3)), one * rough, one * metal, 0 * one, table, glow)


def scratches(t, n, seed, long=.05):
    """Fine scars of cloth and handling: 0 to 1, thin arcs in every direction, across the seams."""
    rng = np.random.default_rng(seed)
    a = np.zeros((t.H, t.W), np.float32)
    for _ in range(n):
        w, x, y, bend, l = rng.uniform(0, TAU), rng.uniform(0, t.w), rng.uniform(0, t.h), rng.normal(0, 6), rng.uniform(.2, 1) * long
        s = np.linspace(0, l, int(l / t.px * 1.5) + 2)
        g = w + bend * s
        i, j = ((y + np.cumsum(np.sin(g)) * (s[1] - s[0])) / t.py).astype(int) % t.H, ((x + np.cumsum(np.cos(g)) * (s[1] - s[0])) / t.px).astype(int) % t.W
        a[i, j] = np.maximum(a[i, j], rng.uniform(.25, 1) * np.sin(np.linspace(0, math.pi, len(s))))
    return gaussian_filter(a, .5, mode="wrap") * 1.6


def spun(me, name, table, base, rough=.22, wide=.64, high=.64, px=.000625, seed=51, blow=.024, deep=.00011, scars=260, along=False, rings=1.0):
    """Metal spun and planished by hand: rings of the tool across v, shallow marks of a small hammer, fine scars. The colour stays even; only the light moves."""
    t = Tile(wide, high, px, seed)
    rng = np.random.default_rng(seed)
    ring = gaussian_filter(rng.standard_normal(t.H), 1.3, mode="wrap")
    ring = (ring / ring.std()).astype(np.float32)[:, None] * (.35 + 1.3 * t.noise(.16, 5))
    if along:  # a drawn tube: the lines of the die run with it
        ring = gaussian_filter(rng.standard_normal(t.W), 1.0, mode="wrap")
        ring = (ring / ring.std()).astype(np.float32)[None] * (.35 + 1.3 * t.noise(.16, 5))
    ring = ring * rings
    e, _ = t.beat(blow, 0, deep)
    e = gaussian_filter(e, blow * .11 / t.px, mode="wrap")  # a blow has no sharp edge
    s = scratches(t, scars, seed)
    h = e + ring * .0000055 + (t.noise(.15, 7) - .5) * .0009 * min(1, wide / .4) - s * .000006
    r = rough + .030 * np.clip(ring, -1.5, 1.5) / 1.5 + .06 * (t.noise(.12, 9) - .5) + .10 * s
    save(me, name, t, np.broadcast_to(V(*base), (t.H, t.W, 3)) * (1 - .10 * s)[..., None], r, np.ones_like(h), h.astype(np.float32), table)


def sheets(me, name, table, base=(.030, .092, .092), wide=2.4, high=2.4, across=3, seed=1):
    """A wall of patinated bronze sheets: narrow folded seams, every second sheet shifted by half its height, a fine grain of patina. No clouds."""
    t = Tile(wide, high, .0012, seed)
    p = wide / across
    i = np.floor(t.x / p)
    u = np.minimum(t.x % p, p - t.x % p)
    y = (t.y + high / 2 * (i % 2)) % high
    v = np.minimum(y, high - y)
    fold = lambda d, w: smooth(w, w * .55, d)
    e, _ = t.beat(.055, 0, .00013)
    grain = t.noise(.006, 3)
    near = np.exp(-np.minimum(u, v) / .020)
    h = e + .0032 * np.maximum(fold(u, .008), .7 * fold(v, .006)) + (grain - .5) * .00005
    one = np.random.default_rng(seed).uniform(-1, 1, (across, 2))[i.astype(int) % across, (((t.y + high / 2 * (i % 2)) // high) % 2).astype(int)]
    tone = 1 + .16 * (grain - .5) + .05 * one + .25 * fold(u, .008) - .22 * near * (1 - fold(u, .009))
    save(me, name, t, V(*base)[None, None] * tone[..., None], .50 + .10 * (grain - .5) - .10 * fold(u, .008), np.full_like(h, .40), h.astype(np.float32), table)


def leaf(me, name, table, base=(.95, .65, .25), wide=.32, high=.52, seed=61):
    """One leaf fills the picture, its rib on the seam: rib and veins chased from behind, a fine line inside the edge."""
    from leaves import HALF, LONG, WIDE
    t = Tile(wide, high, .0005, seed)
    x = np.minimum(t.x, wide - t.x)
    left = (t.x > wide / 2) * .5
    q = np.array(HALF) * [WIDE / 2, LONG]
    edge = np.interp(t.y, q[:, 1][1:], q[:, 0][1:])
    ridge = lambda d, w: np.exp(-(d / w) ** 2)
    k = .118  # three strong veins to a side: finer ones are lost in the smaller steps of the picture
    d = np.abs((t.y - .02 - .55 * x - 1.3 * x ** 2) / k + left - np.round((t.y - .02 - .55 * x - 1.3 * x ** 2) / k + left)) * k * .87
    on = smooth(.012, .022, edge - x) * (t.y < LONG * .72)
    line = ridge(edge - x - .010, .0011) * (t.y < LONG * .80) * (t.y > .03)
    e, _ = t.beat(.022, 0, .00020)
    e = gaussian_filter(e, .0026 / t.px, mode="wrap")
    s = scratches(t, 60, seed)
    h = .5 * e + .0042 * ridge(x, .0065) * smooth(LONG, LONG * .6, t.y) + .0026 * ridge(d, .0050) * on - .0005 * line
    r = .27 + .06 * (t.noise(.05, 3) - .5) + .12 * line + .08 * s
    save(me, name, t, np.broadcast_to(V(*base), (t.H, t.W, 3)) * (1 - .35 * line)[..., None], r, np.ones_like(h), h.astype(np.float32), table)


GONG = dict(parts=16, r0=.78, r1=2.40, mid=1.55)  # one wedge of the face fills the picture; it goes round `parts` times


def forged(me, name, table, base=(.76, .48, .245), seed=57):
    """The face of a forged gong: small round blows that overlap, in circles about the boss, and the darker ground left between them. u runs round, v outwards."""
    parts, r0, r1 = GONG["parts"], GONG["r0"], GONG["r1"]
    t = Tile(TAU * r1 / parts, r1 - r0, .0010, seed)
    rng = np.random.default_rng(seed)
    r = t.y + r0
    g = t.x / t.w * TAU / parts
    h = np.zeros_like(r)
    q, row = r0 - .03, 0
    while q < r1 + .06:
        size = rng.uniform(.030, .040)  # half the width of a blow in this circle
        n = max(1, round(TAU * q / parts / (size * 1.80)))
        a = (np.arange(n) + .5 * (row % 2) + rng.uniform(-.13, .13, n)) * TAU / parts / n
        near = np.abs(t.y[:, 0] + r0 - q) < size * 1.4
        for w in a:
            deep, s, p = rng.uniform(.0013, .0021), size * rng.uniform(.88, 1.12), q + rng.normal(0, .003)
            d = (g[near] - w + TAU / parts / 2) % (TAU / parts) - TAU / parts / 2
            e = np.hypot(d * r[near], r[near] - p) / s
            h[near] = np.minimum(h[near], -deep * np.maximum(0, 1 - e ** 2))
        q += size * 1.62
        row += 1
    ground = gaussian_filter(smooth(-.00040, -.00002, h), 1.8, mode="wrap")
    h = gaussian_filter(h, 2.2, mode="wrap")
    s = scratches(t, 300, seed)
    c = np.broadcast_to(V(*base), (t.H, t.W, 3)) * (1 - .52 * ground - .06 * s)[..., None]
    save(me, name, t, c, .27 + .16 * ground + .08 * s, np.ones_like(h), (h - s * .000005).astype(np.float32), table, across=r1 / r)
    table[name]["metres"][0] = round(TAU * GONG["mid"] / parts, 5)  # measured at the middle of the face


def garland(me, name, table, wide=.16, high=.08):
    """The engraved band behind the rim of a bell: a running wave with a leaf in every turn, between two beaded lines, cut into pale brass."""
    t = Tile(wide, high, .00025, 21)
    x, y = t.x / wide, (t.y - high / 2) / high
    q = np.sin(TAU * x) * .20
    cut = np.abs(y - q) * high / np.sqrt(1 + (TAU * .20 * high / wide * np.cos(TAU * x)) ** 2) - .0029
    for c, s in ((.25, -1), (.75, 1)):
        u, v = (x - c) * wide, (y - s * .13) * high
        for a in (-.9, 0, .9):
            p, r = u * math.cos(a) - v * s * math.sin(a), u * math.sin(a) + v * s * math.cos(a)
            leaf = np.abs(p) - .0052 * np.sqrt(np.clip(1 - ((r - .008) / .012) ** 2, 0, 1)) + .0002
            cut = np.minimum(cut, np.where(np.abs(r - .008) < .012, np.maximum(leaf, -leaf - .0017), 9))
    for s in (-1, 1):
        cut = np.minimum(cut, np.abs(y - s * .40) * high - .0015)
        b = (x * 20) % 1 - .5
        cut = np.minimum(cut, np.hypot(b * wide / 20, (y - s * .455) * high) - .0021)
    on = smooth(.0003, -.0003, cut).astype(np.float32)
    leaves_ = np.zeros_like(on)
    for c, s in ((.25, -1), (.75, 1)):
        u, v = (x - c) * wide, (y - s * .13) * high
        for a in (-.9, 0, .9):
            p, r = u * math.cos(a) - v * s * math.sin(a), u * math.sin(a) + v * s * math.cos(a)
            leaves_ = np.maximum(leaves_, smooth(.0004, -.0004, np.abs(p) - .0052 * np.sqrt(np.clip(1 - ((r - .008) / .012) ** 2, 0, 1))) * (np.abs(r - .008) < .012))
    ground = smooth(.392, .380, np.abs(y)) * (1 - on) * (1 - leaves_)  # the ground is matted with a small punch, wave and leaves stay bright
    dots, _ = t.beat(.0050, 0, .00020)
    line = gaussian_filter(t.beat(.03, 1, .00010)[0], .0035 / t.px, mode="wrap")
    h = -.0009 * on + ground * (dots - .00022) + line + .0002 * leaves_
    base, dark = V(.64, .48, .24), V(.16, .080, .032)  # hollows are warm: the engine has no light from metal to metal
    c = np.broadcast_to(base, (t.H, t.W, 3)) * (1 - .30 * ground)[..., None]
    save(me, name, t, mix(c, dark, on * .95), .22 + .33 * on + .20 * ground, 1 - .5 * on, h.astype(np.float32), table)


def voice(q):
    me = "voice"
    spun(me, "v-horn", q, (.60, .45, .22), .29, seed=51, blow=.028, deep=.00022)
    spun(me, "v-bell", q, (.50, .28, .165), .30, seed=52, blow=.026, deep=.00024)
    spun(me, "v-tube", q, (.50, .28, .165), .28, wide=.16, seed=53, blow=.020, deep=.00016, scars=70, along=True, rings=.6)
    spun(me, "v-draw", q, (.62, .54, .37), .29, wide=.16, seed=58, blow=.020, deep=.00016, scars=70, along=True, rings=.6)
    spun(me, "v-pale", q, (.62, .54, .37), .29, seed=54, blow=.027, deep=.00022)  # horns stay deeper than the works they hold
    leaf(me, "v-leaf", q)
    even(me, "v-throat", q, (.80, .56, .30), .30)
    even(me, "v-felt", q, (.030, .018, .012), .95, 1)  # as metal, or its sheen is grey under a strong lamp
    garland(me, "v-garland", q)
    sheets(me, "v-wall", q)
    hammered(me, "v-old", "patina", q, .5, .02, .00005, px=.0005, seed=31, old=(.2, .7), rough=(.40, .55, .6))
    hammered(me, "v-gold", "gold", q, 2.4, .062, .0010, seed=1, old=(.44, .98), rough=(.33, .48, .58), wide=.0016, hot=.2)
    hammered(me, "v-vault", "night bronze", q, 2.4, .085, .00045, seed=2, old=(.30, 1.1), rough=(.34, .44, .54))
    hammered(me, "v-bronze", "bronze", q, 1.2, .030, .00030, px=.0010, seed=3, old=(.30, .92), rough=(.21, .38, .5))
    hammered(me, "v-brass", "brass", q, 1.2, .022, .00008, px=.0010, seed=4, old=(.52, 1.1), rough=(.11, .28, .45))
    hammered(me, "v-line", "brass", q, .6, .020, .00005, px=.0010, seed=6, old=(.40, 1.0), rough=(.16, .34, .45))
    hammered(me, "v-stand", "bronze", q, 1.0, .024, .00055, px=.0009, seed=12, old=(.34, 1.0), rough=(.22, .38, .5))
    hammered(me, "v-top", "bronze", q, .8, .05, .00010, px=.0010, seed=14, old=(.2, .8), rough=(.24, .36, .5))
    petals(me, "v-petals", q)
    waves(me, q)
    bossed(me, "v-bossed", q, "dusk")
    lathed(me, "v-gong", q)
    spun(me, "v-cone", q, (.050, .025, .014), .50, seed=56, blow=.030, deep=.00016)  # inside a mouth: deep, so that the work stands before a quiet ground
    even(me, "v-boss", q, (.80, .52, .27), .20)
    forged(me, "v-disc", q)
    plates(me, "v-floor", q)
    drawn(me, "v-pipe", q)
    flat(me, "v-dark", q, (.007, .006, .006), .72, 1)  # as a metal it has no pale sheen at a flat angle
    flat(me, "v-deep", q, (.022, .011, .006), .62, 1)  # the throat: metal gone dark; as no metal it threw a white sheen under the lamp
    flat(me, "v-lit", q, (.10, .052, .024), .60, 1, (.03, .016, .006))  # the inside of a bell lamp: warm, never the brightest thing of a view
    flat(me, "v-trough", q, (.9, .7, .5), .5, 0, (2.4, 1.3, .55))
    flat(me, "v-cool", q, (.5, .6, .8), .3, 0, (.75, 1.25, 2.3))
    flat(me, "v-glow", q, (.9, .8, .7), .4, 0, (30, 20.5, 11.5))


def sky_sheet(me, name, table, deep=None):
    """Iron blued over the fire: straw and violet at the edge of each heat, deep blue where it stayed longest."""
    t = Tile(2.4, 2.4, .0012, 21)
    h, ridge = t.beat(.075, 0, .0011)
    h2, _ = t.beat(.42, 1, .0012)
    heat = .60 * t.noise(1.1, 41) + .40 * t.noise(.16, 42)
    c, r, m, _ = coat(t, "night", h, (.30, .85), (.24, .42, .55), high=.4 * smooth(.55, .85, t.noise(.2, 43)), seed=21)
    c = mix(c, V(.27, .14, .36), .55 * smooth(.60, .74, heat) * (1 - smooth(.74, .86, heat)))
    c = mix(c, V(.42, .27, .11), .45 * smooth(.77, .90, heat))
    m = m * .78  # part of the sheet is dull oxide and holds the light
    if deep is not None:  # the vault is darker and duller than the wall; "dusk" passes from one to the other in the last 1.3 m below its upper edge
        k = np.ones_like(h) if deep == "deep" else smooth(t.h - 1.30, t.h - .05, t.y)
        c, r = c * (1 - .62 * k)[..., None], r + (.66 - r) * .75 * k
        m = m + (1 - m) * k
    save(me, name, t, c, r, m, h + gaussian_filter(h2, 20 * .0012 / t.px, mode="wrap") + t.rub(), table)


def milk(me, name, table, wide=5.1, high=3.4):
    """The milky band: fine points of silver in the dark blue vault, many in the middle, fewer and fewer towards both edges. No cloud is painted: from afar the points alone make the haze."""
    t = Tile(wide, high, .0020, 29)
    h, _ = t.beat(.075, 0, .0011)
    v = (t.y / high - .5) * 2 + .22 * (t.noise(1.7, 3) - .5)
    dust = np.exp(-(v / .36) ** 2) * (.45 + .55 * smooth(.38, .66, t.noise(.60, 4, .5))) * smooth(1.0, .6, np.abs(t.y / high - .5) * 2)
    rng = np.random.default_rng(29)
    u, w = rng.random(t.x.shape), rng.random(t.x.shape).astype(np.float32)
    fine = (u < .060 * dust ** 1.4) * (.18 + .82 * w ** 5)
    large = gaussian_filter((u > 1 - .0010 * dust).astype(np.float32), .8, mode="wrap") * 3.2
    grain = np.clip(fine + large, 0, 1).astype(np.float32)
    c, r, m, _ = coat(t, "night", h, (.30, .85), (.26, .44, .55), seed=21)
    c, r = c * .38, r + (.66 - r) * .75
    c = mix(c, mix(np.broadcast_to(V(.55, .70, 1.0), c.shape), V(1.0, .95, .86), w ** 3), grain)
    save(me, name, t, c, r, m, h, table, (1.9, 2.35, 3.4))  # the points shine a little by themselves
    g = np.clip(grain + .012 * dust, 0, 1)
    Image.fromarray((g * 255 + .5).astype(np.uint8)[::-1]).save(PICS(me) / table[name]["glow"])


def face(me, name, table, size=2.4, seed=37):
    """A moon beaten in silver: flat dark seas, and craters with raised rims. Our own invention, no map of the true moon. Its middle lies on the corner of the picture."""
    t = Tile(size, size, .0012, seed)
    e, _ = t.beat(.035, 0, .00030)
    sea = smooth(.50, .62, t.noise(.62, 2, rough=3))
    h = e - .0060 * sea + .0016 * (t.noise(.10, 3) - .5) * (1 - .7 * sea)
    ring = np.zeros_like(h)
    rng = np.random.default_rng(seed)
    for k in range(150):
        r = .012 + .115 * rng.random() ** 4.5
        x, y = rng.uniform(r * 1.8, size - r * 1.8, 2)
        i, j = slice(int((y - 1.7 * r) / t.py), int((y + 1.7 * r) / t.py) + 1), slice(int((x - 1.7 * r) / t.px), int((x + 1.7 * r) / t.px) + 1)
        q = np.hypot(t.x[i, j] - x, t.y[i, j] - y) / r
        rim = np.exp(-((q - 1) / .16) ** 2)
        h[i, j] += r * (-.11 * smooth(1.0, .55, q) + .060 * rim + .035 * np.exp(-(q / .16) ** 2) * (r > .06))
        ring[i, j] = np.maximum(ring[i, j], rim)
    c, r, m, _ = coat(t, "silver", h, (.42, 1.0), (.22, .38, .5), cave=np.clip(.55 * sea, 0, 1), high=np.clip(.8 * ring, 0, 1), seed=seed)
    save(me, name, t, c, r, m, h.astype(np.float32), table)


def moons(me, name, table):
    """The shaft's own sun, moon and star for this storey, here silver let into the blue."""
    p = .36
    t = Tile(4 * p, 4 * p, .0008, 23)
    u, v = t.x % p - p / 2, t.y % p - p / 2
    odd = (np.floor(t.x / p) + np.floor(t.y / p)) % 2 == 0
    rho, th = np.hypot(u, v), np.arctan2(u, v)
    ray = lambda n, a: np.abs((a / (TAU / n) + .5) % 1 - .5) * 2
    star = (rho < p * (.40 - .235 * ray(12, th) ** .75)) & (rho > p * .115) | (rho < p * .085)
    moon = (rho < p * .33) & (np.hypot(u - p * .10, v - p * .06) > p * .26) | (np.hypot(u - p * .12, v - p * .07) < p * (.085 - .04 * ray(5, np.arctan2(u - p * .12, v - p * .07))))
    uu, vv = (t.x + p / 2) % p - p / 2, (t.y + p / 2) % p - p / 2
    small = np.hypot(uu, vv) < p * (.12 - .062 * ray(8, np.arctan2(uu, vv)) ** .8)
    d = t.sd(np.where(odd, star, moon) | small)
    on = smooth(-.0006, .0006, d)
    e, ridge = t.beat(.035, 0, .00045)
    h = e * (1 - .6 * on) + dome(d, .004, .0022) - .0012 * np.exp(-((d + .002) / .0014) ** 2)
    g, r2, m2, _ = coat(t, "night", h, (.30, .95), (.26, .42, .55), cave=.8 * np.exp(-((d + .002) / .003) ** 2), seed=24)
    c, r, m, _ = coat(t, "silver", h, (.40, .95), (.17, .36, .5), high=smooth(.55, .8, t.noise(.3, 44)) * .8, seed=23)
    warm = smooth(.5, .52, t.noise(.02, 45, rough=1) * 0 + small * 1.0)
    c = mix(c, c * V(1.02, .80, .46), warm)
    save(me, name, t, c * on[..., None] + g * (1 - on)[..., None], r * on + r2 * (1 - on), m * on + m2 * (1 - on), h, table)


def scale(me, name, table):
    """A divided limb: a line for every part, a longer one for every fifth and tenth, a dot at the tens."""
    t = Tile(.60, .15, .0005, 25)
    q = .60 / 40
    k = np.round(t.x / q)
    e = np.abs(t.x - k * q)
    long_ = np.where(k % 10 == 0, .070, np.where(k % 5 == 0, .054, .036))
    y = np.abs(t.y - .075) * -1 + .075  # the same from both edges
    cut = smooth(.0011, .0006, e) * (t.y > .012) * (t.y < .012 + long_) + smooth(.0009, .0004, np.abs(t.y - .014)) + smooth(.0009, .0004, np.abs(t.y - .050)) + smooth(.0032, .0026, np.hypot((t.x + .075) % .15 - .075, t.y - .108)) + smooth(.0009, .0004, np.abs(t.y - .132))
    cut = np.clip(cut, 0, 1)
    f, _ = t.beat(.02, 0, .00005)
    c, r, m, _ = coat(t, "brass", f, (.50, 1.05), (.16, .32, .5), cave=.95 * cut, seed=25)
    save(me, name, t, c, r, m, f + t.rub() - .0007 * cut, table)
    del y


def lapis(me, name, table):
    """Deep blue glass melted on metal, cloudy, with grains of gold."""
    t = Tile(.8, .8, .0009, 27)
    a, b = t.noise(.12, 5), t.noise(.01, 6)
    c = mix(np.broadcast_to(V(.010, .022, .085), (t.H, t.W, 3)), V(.030, .075, .24), smooth(.4, .8, a))
    g = smooth(.80, .84, b)
    c = mix(c, V(*LOOK["gold"][0]), g)
    save(me, name, t, c, .10 + .06 * a, g.astype(np.float32), .0001 * a, table, f0=.05)


def sky(q):
    me = "sky"
    sky_sheet(me, "s-night", q)
    sky_sheet(me, "s-dusk", q, "dusk")
    sky_sheet(me, "s-deep", q, "deep")
    face(me, "s-face", q)
    milk(me, "s-milk", q)
    moons(me, "s-moons", q)
    scale(me, "s-scale", q)
    lapis(me, "s-lapis", q)
    hammered(me, "s-brass", "brass", q, 1.2, .022, .00008, px=.0010, seed=4, old=(.48, 1.05), rough=(.13, .30, .45), hot=.3)
    hammered(me, "s-gold", "gold", q, .6, .015, .00006, px=.0012, seed=31, old=(.5, 1.1), rough=(.14, .3, .45))
    hammered(me, "s-silver", "silver", q, 1.0, .030, .00035, px=.0010, seed=32, old=(.38, .95), rough=(.20, .40, .5))
    hammered(me, "s-bronze", "bronze", q, 1.2, .030, .00030, px=.0010, seed=3, old=(.24, .85), rough=(.23, .40, .5))
    hammered(me, "s-line", "brass", q, .6, .020, .00005, px=.0010, seed=6, old=(.40, 1.0), rough=(.16, .34, .45))
    hammered(me, "s-stand", "bronze", q, 1.0, .024, .00055, px=.0009, seed=12, old=(.24, .9), rough=(.22, .38, .5))
    hammered(me, "s-top", "bronze", q, .8, .05, .00010, px=.0010, seed=14, old=(.2, .8), rough=(.24, .36, .5))
    petals(me, "s-petals", q, "silver", "night")
    bossed(me, "s-bossed", q, "night", "silver", seed=33)
    plates(me, "s-floor", q, "steel", rough=(.22, .37, .56), metal=.78)  # a dull skin that holds light: bare metal is black where there is only night to mirror
    flat(me, "s-lit", q, (1.0, .78, .42), .30, 1, (.9, .55, .22))
    flat(me, "s-trough", q, (.9, .7, .5), .5, 0, (4.0, 2.3, 1.1))
    flat(me, "s-star", q, (.9, .9, .9), .4, 0, (15, 14, 12))
    flat(me, "s-cool", q, (.5, .6, .8), .3, 0, (.55, 1.0, 2.2))
    flat(me, "s-sun", q, (.9, .9, .8), .4, 0, (60, 54, 42))
    flat(me, "s-glow", q, (.9, .8, .7), .4, 0, (22, 16, 9.5))


def rosettes(me, name, table, ground="cup", inlay="gold", p=.30, seed=41):
    """The shaft's own rosette of this storey: sixteen grains round a flower of eight, a cross of four between."""
    t = Tile(4 * p, 4 * p, .0008, seed)
    H, on = np.zeros_like(t.x), np.zeros_like(t.x)
    for off in (0, 1):
        u, v = (t.x / p + .5 * off) % 1 * p - p / 2, (t.y / p + .5 * off) % 1 * p - p / 2
        rho, th = np.hypot(u, v), np.arctan2(u, v)
        if off == 0:
            k = np.round(th / (TAU / 16)) * TAU / 16
            e = p * .047 - np.hypot(rho * np.sin(th - k), rho * np.cos(th - k) - p * .335)
            f = np.minimum(p * (.205 + .028 * np.cos(8 * th)) - rho, rho - p * .095)
            g = p * .075 - rho
            wire = .0032 - np.minimum(np.abs(rho - p * .262), np.abs(rho - p * .408))
            for d, w, h in ((e, .013, .0095), (f, .012, .0060), (g, .02, .012), (wire, .0032, .0032)):
                H, on = np.maximum(H, dome(d, w, h) * (d > 0)), np.maximum(on, smooth(-.0004, .0004, d))
        else:
            d = np.minimum(p * (.115 + .055 * np.cos(4 * th)) - rho, rho - p * .03)
            H, on = np.maximum(H, dome(d, .010, .0050) * (d > 0)), np.maximum(on, smooth(-.0004, .0004, d))
    b, ridge = t.beat(.022, 0, .00030)
    h = H + b * (1 - on)
    near = np.clip(gaussian_filter(on, .006 / t.px, mode="wrap") * 1.8, 0, 1)
    c, r, m, _ = coat(t, inlay, h, (.45, 1.0), (.17, .36, .5), high=smooth(.003, .007, H), seed=seed)
    g, r2, m2, _ = coat(t, ground, h, (.10, .75), (.26, .42, .55), cave=.75 * near, seed=seed + 1)
    if ground in ("blue", "green", "black", "wine"):
        r2, m2 = .16 + .5 * (r2 - .25), 0 * m2
    save(me, name, t, c * on[..., None] + g * (1 - on)[..., None], r * on + r2 * (1 - on), m * on + m2 * (1 - on), h, table)


def grains(me, name, table, ground="cup", inlay="gold", p=.24, seed=43):
    """Granulation: small balls melted on, laid in triangles that stand and hang by turns."""
    t = Tile(4 * p, 4 * p, .0007, seed)
    s = p / 10
    row = np.floor(t.y / s)
    x = t.x - (row % 2) * s / 2
    i = np.round(x / s)
    cx, cy = i * s + (row % 2) * s / 2, (row + .5) * s
    band = np.floor(cy / p)
    q = (cy % p) / p
    q = np.where(band % 2 == 0, q, 1 - q)
    u = np.abs((cx / p + .5 * (band % 2)) % 1 - .5) * 2
    solid = (u < (1 - q) * .86) & (q < .93)
    d = s * .46 - np.hypot(t.x - cx, t.y - cy)
    on = smooth(-.0004, .0004, d) * solid
    H = dome(d, s * .46, s * .40) * (d > 0) * solid
    b, _ = t.beat(.030, 0, .00035)
    near = np.clip(gaussian_filter(solid.astype(np.float32), .004 / t.px, mode="wrap") * 1.3, 0, 1)
    c, r, m, _ = coat(t, inlay, H, (.5, 1.05), (.16, .34, .5), high=smooth(.004, .009, H), seed=seed)
    g, r2, m2, _ = coat(t, ground, H, (.12, .80), (.25, .42, .55), cave=.85 * near, seed=seed + 1)
    if ground in ("blue", "green", "black", "wine"):
        r2, m2 = .16 + .5 * (r2 - .25), 0 * m2
    save(me, name, t, c * on[..., None] + g * (1 - on)[..., None], r * on + r2 * (1 - on), m * on + m2 * (1 - on), H + b * (1 - on), table)


def pearled(me, name, table, seed=45):
    """Pearls on a wire: cream with a cold and a warm sheen, dark in the gaps."""
    t = Tile(.60, .10, .0006, seed)
    p = np.floor(t.x / .05)
    d = .0245 - np.hypot(t.x % .05 - .025, (t.y - .05) * .55)
    h = dome(d, .0245, .020) * (d > 0)
    tone = np.random.default_rng(seed).uniform(0, 1, 12)[p.astype(int) % 12]
    c = mix(V(.86, .72, .56)[None, None] * np.ones((t.H, t.W, 1)), V(.80, .77, .75), tone)
    gap = smooth(.004, -.001, d)
    c = mix(c, V(.05, .035, .02), gap)
    save(me, name, t, c, .14 + .40 * gap, np.zeros_like(h), h, table, f0=.09)


def stone(me, name, table, colour, seed):
    """A cut stone: what one sees through a facet are the facets behind it, small patches with straight edges, most of them deep, a few bright."""
    t = Tile(.4, .4, .0005, seed)
    rng = np.random.default_rng(seed)
    p, k = np.stack([t.x.ravel(), t.y.ravel()], 1), np.zeros(t.x.shape, np.float32)
    for n, part in ((34, .78), (120, .22)):  # large patches and, in them, small ones
        q = rng.uniform(0, .4, (n, 2))
        d, near = cKDTree(q, boxsize=[.4, .4]).query(p % .4, k=2, workers=1)
        tone, lean = rng.random(n) ** 4.2, rng.uniform(-1, 1, (n, 2))
        c = near[:, 0]
        off = (p - q[c] + .2) % .4 - .2
        k += (part * np.clip(tone[c] * (1 + 14 * (off * lean[c]).sum(1)) + .5 * np.exp(-((d[:, 1] - d[:, 0]) / .0011) ** 2) * tone[c], 0, 1)).reshape(k.shape)
    k = gaussian_filter(.03 + 1.05 * k, .7, mode="wrap")
    b = t.noise(.02, 2)
    save(me, name, t, V(*colour)[None, None] * (.012 + .05 * k[..., None]), .03 + .02 * b, np.zeros_like(k), 0 * k, table, tuple(1.35 * v for v in colour), f0=.17)
    Image.fromarray((np.clip(k, 0, 1) * 255).astype(np.uint8)[::-1]).save(PICS(me) / table[name]["glow"])


STONES = {"b-garnet": (1.0, .022, .030), "b-crystal": (.80, .90, 1.0), "b-emerald": (.015, .62, .16), "b-lapis": (.025, .13, 1.0)}


def enamel(me, name, table, look, seed):
    """Dark glass melted on metal: smooth, deep, a little cloudy; the hammer's work swims under it."""
    t = Tile(1.6, 1.6, .0012, seed)
    base, dark, _ = (V(*c) for c in LOOK[look])
    a, b = t.noise(.5, 5), t.noise(.05, 6)
    e, _ = t.beat(.05, 0, .00012)
    c = mix(np.broadcast_to(dark, (t.H, t.W, 3)), base, smooth(.3, .85, .75 * a + .25 * b))
    save(me, name, t, c, .13 + .10 * a, np.zeros_like(a), e, table, f0=.06)


def tinned(me, name, table, thin=.0, rough=.27, wide=.36, high=1.44, px=.0006, seed=81, groove=False):
    """Bronze wire drawn by hand and tinned: marks of the die along it, flats of the hammer, small pits, and where hands and cloths came the tin is thin and the bronze shows warm."""
    t = Tile(wide, high, px, seed)
    rng = np.random.default_rng(seed)
    die = gaussian_filter(rng.standard_normal(t.W), 1.1, mode="wrap")
    die = (die / die.std()).astype(np.float32)[None] * (.25 + 1.3 * t.noise(.12, 5, 5))
    flats, ridge = t.beat(.034, 0, .00034)
    flats = gaussian_filter(flats, .0035 / t.px, mode="wrap")
    # long marks of the draw plate: each its own width, depth and length; and small dents with a raised lip
    drawn = np.zeros((t.H, t.W), np.float32)
    px_, py_ = np.arange(t.W) * t.px, np.arange(t.H) * t.py
    for _ in range(150):
        x0, y0, wide_, long_, deep_ = rng.uniform(0, t.w), rng.uniform(0, t.h), rng.uniform(.00045, .0012), rng.uniform(.12, .95), rng.uniform(.25, 1) ** 1.6
        dx = np.abs((px_ - x0 + t.w / 2) % t.w - t.w / 2)
        dy = np.abs((py_ - y0 + t.h / 2) % t.h - t.h / 2) / (long_ / 2)
        drawn = np.maximum(drawn, (deep_ * np.clip(1 - dy ** 4, 0, 1))[:, None] * np.exp(-(dx / wide_) ** 2)[None])
    dents, lip = np.zeros_like(drawn), np.zeros_like(drawn)
    for _ in range(46):
        x0, y0, size, deep_, flat_ = rng.uniform(0, t.w), rng.uniform(0, t.h), rng.uniform(.0022, .0075), rng.uniform(.4, 1), rng.uniform(.5, 1)
        d2 = ((((t.x - x0 + t.w / 2) % t.w - t.w / 2) / flat_) ** 2 + ((t.y - y0 + t.h / 2) % t.h - t.h / 2) ** 2) / size ** 2
        dents += deep_ * size * np.exp(-d2 * 1.6)
        lip += deep_ * size * np.exp(-(np.sqrt(d2) - 1.35) ** 2 * 9)
    fine = t.noise(.0045, 9)
    pits = .6 * smooth(.90, 1.0, fine) * smooth(.55, .85, t.noise(.07, 10))
    s = scratches(t, 420, seed, .07)
    bare = smooth(.54 - thin, .98 - thin, .62 * t.noise(.16, 11, 3) + .22 * t.noise(.03, 12, 3) + .16 * t.noise(.006, 13, 4))
    dull = smooth(.35, .85, t.noise(.10, 14, 1.8))
    tin, grey, bronze, dark = V(.73, .71, .665), V(.47, .445, .40), V(.62, .375, .195), V(.085, .058, .038)
    c = mix(np.broadcast_to(tin, (t.H, t.W, 3)), grey, .75 * dull * (1 - .5 * bare))
    c = mix(c, bronze, .85 * bare)
    c = mix(c, dark, np.clip(.85 * pits + .05 * smooth(.08, 0, ridge) + .62 * drawn, 0, .9)) * (1 - .08 * s)[..., None]
    if groove:  # where one turn of the spring lies on the next nobody rubs: old dirt, dark and dull
        near = np.clip(smooth(.052, .016, np.abs(t.x - .18)) * (.55 + .9 * t.noise(.05, 21, 2.5)), 0, 1)
        c = mix(c, dark, .88 * near)
    h = flats + die * .000016 - drawn * .00026 - dents * .060 + lip * .012 - pits * .00022 - bare * .00003 - s * .000008 + (t.noise(.10, 7) - .5) * .0011
    r = rough + .15 * dull - .05 * bare + .30 * pits + .08 * s + .030 * np.clip(die, -2, 2) + .16 * drawn + (.30 * near if groove else 0)
    save(me, name, t, c, np.clip(r, .16, .8), 1 - .6 * pits, h.astype(np.float32), table)


def wool(me, name, table, colour=(.0068, .0057, .0047), px=.0005, seed=58, f0=.012):
    """Felt in the leaves behind the small works: grey-brown, of middle tone, with short hairs in every direction."""
    t = Tile(.3, .3, px, seed)
    soft, tuft, hair = t.noise(.05, 1), t.noise(.007, 2, 1.7), scratches(t, 1500, seed, .012)
    c = V(*colour)[None, None] * (1 + .22 * (soft - .5) + .42 * (tuft - .5) + .30 * hair)[..., None]
    save(me, name, t, c, np.full_like(soft, .94), np.zeros_like(soft), (.00030 * tuft + .00012 * hair).astype(np.float32), table, f0=f0)


def polished(me, name, table, wide=2.0, px=.0014, seed=91):
    """The face of a bronze mirror of much tin:  calm and warm, with a few clouds of tarnish creeping in from the rim. Its middle lies at the corner of the tile."""
    t = Tile(wide, wide, px, seed)
    x, y = (t.x + wide / 2) % wide - wide / 2, (t.y + wide / 2) % wide - wide / 2
    r = np.hypot(x, y)
    cloud, fine = t.noise(.22, 1), t.noise(.03, 2)
    bloom = smooth(.80, 1.12, r / .95 + .42 * (cloud - .5) + .14 * (fine - .5)) * smooth(.55, .80, r / .95)
    spot = smooth(.80, .92, t.noise(.012, 5)) * smooth(.45, .9, bloom)
    s = scratches(t, 260, seed, .16)
    c = mix(np.broadcast_to(V(.80, .70, .53), (t.H, t.W, 3)), V(.46, .30, .17), .62 * bloom)
    c = mix(c, V(.16, .20, .14), .75 * spot) * (1 - .05 * s)[..., None]
    save(me, name, t, c, np.clip(.21 + .16 * bloom + .30 * spot + .05 * s, .19, .7), 1 - .8 * spot, (-.000004 * s + .00005 * spot).astype(np.float32), table)


def sky(me, name, table, wide=2.4, px=.0016, seed=87):
    """The ceiling: sheets of dark bronze, planished with a broad flat hammer and softly polished, so that the red of the walls lies in them; laid in lengths with a turned seam."""
    t = Tile(wide, wide, px, seed)
    h, ridge = t.beat(.13, 0, .00042)
    h = gaussian_filter(h, .012 / t.px, mode="wrap")
    cloud, fine = t.noise(.45, 1), t.noise(.03, 2)
    u = np.minimum(t.x % (wide / 3), wide / 3 - t.x % (wide / 3))
    seam, edge = smooth(.011, .007, u), smooth(.0135, .0115, u) * smooth(.009, .0110, u)
    c = V(.205, .150, .120)[None, None] * (1 + .34 * (cloud - .5) + .10 * (fine - .5))[..., None]
    c = mix(c, V(.045, .032, .026), .8 * edge)
    save(me, name, t, c, .27 + .09 * cloud + .03 * (fine - .5) + .2 * edge, np.ones_like(cloud), (h + .0026 * seam).astype(np.float32), table)


def wire(me, name, table, wide=.9, high=1.8, px=.0009, seed=97):
    """Thick bronze wire of the great torc: drawn, so its marks run along it; rubbed bright by many hands, brown where nobody reached."""
    t = Tile(wide, high, px, seed)
    long_ = gaussian_filter(np.random.default_rng(seed).normal(size=(t.H, t.W)).astype(np.float32), (.16 / t.py, .0012 / t.px), mode="wrap")
    long_ = long_ / long_.std()
    cloud, fine = t.noise(.30, 1), t.noise(.035, 2)
    brown = smooth(.42, 1.0, cloud + .30 * (fine - .5) + .05 * long_)
    dint = t.noise(.05, 3)
    c = mix(V(.72, .455, .235)[None, None] * (1 + .10 * (fine - .5) + .035 * long_)[..., None], V(.30, .155, .075), .70 * brown)
    save(me, name, t, c, np.clip(.25 + .20 * brown + .025 * long_, .2, .6), np.ones_like(cloud), (.00007 * dint + .000010 * long_).astype(np.float32), table)


def lac(me, name, table, wide=2.4, high=2.4, px=.0012, seed=83, shade=None, colour=(.300, .040, .030), rough=.46, rise=False):
    """The walls: red lac over cloth, rubbed by hand, in upright lengths with a narrow joint. Calm: the thread of the cloth just shows. `shade(x, y)` darkens it, 0 to 1."""
    t = Tile(wide, high, px, seed)
    p = 2.4 / 3
    u = np.minimum(t.x % p, p - t.x % p)
    joint = smooth(.0040, .0022, u)
    n, m = round(t.w / .012), round(t.h / .012)
    thread = np.sin(TAU * n * t.x / t.w) * np.sin(TAU * m * t.y / t.h)
    soft, rub, grain = t.noise(.55, 1), t.noise(.05, 2, 7), t.noise(.005, 3)
    folds = t.noise(.018, 8, 9) - .5  # the felt under it was laid by hand: long soft waves and tufts, deeper where the lac ran together
    tuft = t.noise(.011, 9, 1.6) - .5
    c = V(*colour)[None, None] * (1 + .34 * folds + .22 * tuft + .10 * (soft - .5) + .10 * (rub - .5) + .07 * (grain - .5) + .045 * thread)[..., None]
    c = mix(c, V(*colour) * .2, .85 * joint)
    if rise:
        c = c * (1.14 - .84 * smooth(.5, 4.6, t.y))[..., None]
    k = np.zeros_like(soft) if shade is None else shade(t.x, t.y).astype(np.float32)
    h = .000085 * thread * (.6 + .8 * rub) + .0006 * (soft - .5) + .0011 * folds + .00045 * tuft - .0016 * joint
    save(me, name, t, c * (1 - .84 * k)[..., None], rough + .10 * (rub - .5) + .06 * (grain - .5) + .12 * k + .2 * joint, np.zeros_like(h), h.astype(np.float32), table, f0=.04)


def wood(me, name, table, wide=.36, high=.72, px=.00036, seed=61):
    """Dark heartwood of a bench that many hands have used: the grain runs along v, narrow year rings brown in brown, short fine pores, a silky shine; oil and wear lie on it in clouds. No metal."""
    t = Tile(wide, high, px, seed)
    drift, slow = t.noise(.14, 1, 7), t.noise(.05, 2, 14)
    ring = lambda n, d: .5 + .5 * np.sin(TAU * (n * t.x / t.w + d * (drift - .5) + .8 * (slow - .5)))
    year = ring(46, 7) ** 2.2  # about eight millimetres from one to the next
    thin = ring(131, 13)
    pore = smooth(.70, .90, t.noise(.0011, 3, 14, 1)) * (.35 + .65 * year)
    cloud, fine, broad = t.noise(.17, 4), t.noise(.0022, 5, 16), t.noise(.10, 6, 4)
    c = mix(V(.128, .060, .029), V(.078, .034, .017), .55 * year + .12 * thin + .22 * broad)
    c = c * (1 + .16 * (fine - .5))[..., None] * (1 - .32 * pore)[..., None] * (.84 + .32 * cloud)[..., None]
    save(me, name, t, c, .38 + .14 * (cloud - .5) + .08 * (fine - .5) + .10 * pore, np.zeros_like(cloud), (-.00004 * pore + .000012 * (year - .5) + .00018 * (cloud - .5)).astype(np.float32), table, f0=.045)


def slabs(me, name, table, size=1.2, seed=55):
    """The floor: dark stone, cut in slabs and polished; fine grain, thin veins, narrow joints. No metal."""
    t = Tile(2 * size, 2 * size, .0012, seed)
    row = np.floor(t.y / size)
    x = (t.x + size * .5 * (row % 2)) % size
    e = np.minimum(np.minimum(x, size - x), np.minimum(t.y % size, size - t.y % size))
    joint = smooth(.0022, .0012, e)
    fine, big, walk = t.noise(.0035, 1), t.noise(.30, 2), t.noise(.8, 3)
    vein = np.exp(-((t.noise(.22, 4) - .5) / .010) ** 2) * smooth(.45, .75, t.noise(.35, 5))
    tone = np.random.default_rng(seed).uniform(.86, 1.14, (4, 4))[(row.astype(int) % 2), (np.floor((t.x + size * .5 * (row % 2)) / size).astype(int) % 2)]
    c = V(.050, .043, .039)[None, None] * (tone * (1 + .55 * (fine - .5) + .30 * (big - .5)))[..., None]
    c = mix(c, V(.12, .105, .092), .16 * vein)
    c = mix(c, V(.012, .010, .009), joint)
    save(me, name, t, c, .185 + .045 * smooth(.35, .75, walk) + .04 * (fine - .5) + .4 * joint, np.zeros_like(fine), (-.0012 * joint + .00002 * (fine - .5) + t.rub(3, "x", .00001)).astype(np.float32), table, f0=.05)


def cord_(me, name, table, wide=.28, high=.14, seed=85):
    """Two strands of wire twisted: u round it, v along."""
    t = Tile(wide, high, .0006, seed)
    w = ((t.x / wide * 2 + t.y / high) % 1) - .5
    h = .014 * np.sqrt(np.clip(1 - (w / .5) ** 2, 0, 1))
    cave = smooth(.34, .49, np.abs(w))
    c, r, m, _ = coat(t, "bronze", h, (.2, .9), (.26, .40, .55), cave=cave, seed=seed)
    save(me, name, t, c, r, m, h.astype(np.float32), table)


def quiet(x, y):
    """A broad dark field without any edge or figure, behind the ornaments."""
    return smooth(1, .25, np.hypot((x - 4.8) / 4.7, (y - 1.5) / 4.4))


def body(q):
    me = "body"
    tinned(me, "b-tin", q, rough=.29)
    tinned(me, "b-coil", q, rough=.29, seed=83, groove=True)
    tinned(me, "b-worn", q, thin=.07, rough=.28, seed=82)
    hammered(me, "b-solder", "steel", q, .3, .012, .0004, px=.0006, seed=86, rough=(.32, .45, .6))
    lac(me, "b-wall", q, high=4.9, px=.0015, rise=True)
    lac(me, "b-shade", q, wide=9.6, high=4.9, px=.0024, shade=quiet, rise=True)
    cord_(me, "b-rope", q)
    sky(me, "b-vault", q)
    hammered(me, "b-stalk", "gold", q, .4, .014, .00005, px=.0008, seed=54, old=(.03, .42), rough=(.42, .52, .6))
    hammered(me, "b-cradle", "bronze", q, .8, .022, .00020, px=.0010, seed=88, old=(.1, .7), rough=(.34, .46, .6))
    even(me, "b-felt", q, (.030, .012, .010), .95, 0)
    wool(me, "b-pale", q)
    wool(me, "b-linen", q, (.100, .083, .064), seed=59, f0=.03)  # only behind the three works that are nearly black
    polished(me, "b-mirror", q)
    wire(me, "b-wire", q)
    hammered(me, "b-gold", "gold", q, .3, .009, .00005, px=.0005, seed=53, old=(.45, 1.0), rough=(.24, .35, .46))
    hammered(me, "b-silver", "silver", q, .3, .009, .00005, px=.0005, seed=57, old=(.5, 1.1), rough=(.22, .36, .48))
    hammered(me, "b-brass", "brass", q, 1.2, .022, .00008, px=.0010, seed=4, old=(.44, 1.0), rough=(.18, .34, .45))
    hammered(me, "b-bronze", "dim", q, 1.2, .030, .00030, px=.0010, seed=3, old=(.24, .85), rough=(.25, .40, .5))
    hammered(me, "b-line", "silver", q, .6, .020, .00005, px=.0010, seed=6, old=(.45, 1.0), rough=(.22, .34, .45))
    hammered(me, "b-stand", "dim", q, 1.0, .024, .00055, px=.0009, seed=12, old=(.24, .9), rough=(.24, .38, .5))
    hammered(me, "b-top", "dim", q, .8, .05, .00010, px=.0010, seed=14, old=(.2, .8), rough=(.26, .36, .5))
    petals(me, "b-petals", q, "silver", "dim")
    slabs(me, "b-floor", q)
    wood(me, "b-wood", q)
    flat(me, "b-lit", q, (1.0, .80, .60), .30, 1, (.9, .62, .38))
    flat(me, "b-glow", q, (.9, .8, .7), .4, 0, (22, 17, 11))


NAMES = {"body": ["b-tin", "b-coil", "b-worn", "b-solder", "b-wall", "b-shade", "b-rope", "b-vault", "b-stalk", "b-cradle", "b-felt", "b-pale", "b-linen", "b-mirror", "b-wire", "b-gold", "b-silver", "b-brass", "b-bronze", "b-line", "b-stand", "b-top", "b-petals", "b-floor", "b-wood", "b-lit", "b-glow"], "sky": ["s-night", "s-dusk", "s-deep", "s-face", "s-milk", "s-star", "s-scale", "s-brass", "s-bronze", "s-lapis", "s-silver", "s-gold", "s-moons", "s-line", "s-floor", "s-petals", "s-trough", "s-bossed", "s-stand", "s-top", "s-lit", "s-glow", "s-cool", "s-sun"], "voice": ["v-horn", "v-bell", "v-tube", "v-draw", "v-cone", "v-boss", "v-pale", "v-leaf", "v-throat", "v-felt", "v-garland", "v-wall", "v-old", "v-gold", "v-bronze", "v-brass", "v-petals", "v-trough", "v-wave", "v-gong", "v-disc", "v-pipe", "v-dark", "v-deep", "v-vault", "v-floor", "v-line", "v-bossed", "v-stand", "v-top", "v-lit", "v-cool", "v-glow"]}


def table(me):
    f = OUT / me / "table.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {n: {} for n in NAMES[me]}


def paint(me):
    q = {}
    globals()[me](q)
    (OUT / me).mkdir(parents=True, exist_ok=True)
    (OUT / me / "table.json").write_text(json.dumps(q, indent=1), encoding="utf-8")


if __name__ == "__main__":
    me = sys.argv[1]
    if len(sys.argv) > 2:
        TOP = int(sys.argv[2])
    q = {}
    globals()[me](q)
    (OUT / me).mkdir(parents=True, exist_ok=True)
    (OUT / me / "table.json").write_text(json.dumps(q, indent=1), encoding="utf-8")
