"""The skins of the three rings. python skins.py house [name ...]; SMALL=1 draws them at half size."""
import json
import math
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates

from lib import COAL, HERE, LIME, LOW, OUT, TAU, relief
import base
from relief import FLAME, PETAL, Sheet, dome, leaf, roll, smooth, tone
import coat
from coat import Cloth, V, coat as metal, four, mix, ramp, save, sheet

FINE = 2.0 if os.environ.get("SMALL") == "1" else 1.0
SETS = {}


def skin(where):
    def f(g):
        SETS.setdefault(where, {})[f"{where}-{g.__name__.split('_', 1)[1]}"] = g
        return g
    return f


four = lambda v: max(16, 16 * int(round(v / 16)))  # both sides of every picture are multiples of 16, or it cannot be packed


def keep(name, pics, metres, **more):
    me = name.split("-")[0]
    f = OUT / "skins" / me / "table.json"
    f.parent.mkdir(parents=True, exist_ok=True)
    t = json.loads(f.read_text()) if f.exists() else {}
    if "glow" in more:  # drawn at exposure 0, as the lamps of the rings
        more["glow"] = (more["glow"][0], tuple(1.41 * v for v in more["glow"][1]))
    save(OUT / "rooms" / me, name, pics, metres, t, **more)
    f.write_text(json.dumps(t, indent=1), encoding="utf-8")


def cloth(w, h, px, seed, wrap=(True, True)):
    px *= FINE
    return Cloth(four(w / px), four(h / px), w, h, wrap=wrap, seed=seed)


def plane(C, y0=0.0):
    return np.meshgrid((np.arange(C.W) + .5) / C.W * C.w - C.w / 2, y0 + (np.arange(C.H) + .5) / C.H * C.h)


def worn(C, H, k1=70, k2=10):
    a, b = H - C.blur(H, .008), H - C.blur(H, .045)
    return np.clip(.5 + k1 * a + k2 * b, 0, 1)


def patina(C, pics, H=None, much=.55, green=(.085, .235, .190), pale=(.20, .37, .30), low=1.0, seed=0, keepers=None):
    """Green that grows in the hollows and where no hand comes; raised edges stay metal."""
    c, q, m, s, hollow = pics
    big, mid, fine = C.read("stain", 2.9, (0, 1), (.11, .3 + seed * .13)), C.read("stain", .83, (0, 1), (.4, .7)), C.read("stain", .21, (0, 1), (.2, .1))
    w = np.full(q.shape, .5, np.float32) if H is None else worn(C, H)
    g = big[..., 0] * .45 + mid[..., 1] * .35 + fine[..., 0] * .20
    k = ramp(g - (w - .5) * 1.6 * low, 1 - much - .16, 1 - much + .12)
    if keepers is not None:
        k = k * (1 - keepers)
    tint = mix(ramp(fine[..., 1] * .6 + mid[..., 0] * .4, .35, .85), V(*green), V(*pale))
    c = mix(k * .93, c, tint)
    q = q + (.62 + .16 * fine[..., 1] - q) * k
    grain = C.grad(gaussian_filter(fine[..., 1] * k, 1.0) * .0011)
    return c.astype(np.float32), np.clip(q, .05, 1), np.clip(m * (1 - .92 * k), 0, 1), s + grain, hollow


def earth(C, dark, mid_, pale, rough, wave=.006, seed=0):
    big, mid, fine, tiny = C.read("stain", 2.4, (0, 1, 2), (.3 + seed * .1, .1)), C.read("stain", .8, (0, 1, 2), (.7, .2)), C.read("stain", .24, (0, 1), (.1, .6)), C.read("stain", .08, (0, 1), (.4, .4))
    t = big[..., 0] * .45 + mid[..., 1] * .33 + fine[..., 0] * .16 + tiny[..., 1] * .06
    c = np.where((t < .5)[..., None], mix(np.clip(t * 2, 0, 1), V(*dark), V(*mid_)), mix(np.clip(t * 2 - 1, 0, 1), V(*mid_), V(*pale)))
    H = big[..., 2] * wave + mid[..., 0] * wave * .35 + fine[..., 1] * .0012 + tiny[..., 0] * .0005
    q = rough[0] + (rough[1] - rough[0]) * (mid[..., 2] * .6 + fine[..., 1] * .4)
    return c.astype(np.float32), q.astype(np.float32), H.astype(np.float32), (big, mid, fine, tiny)


# House

def strokes(shape, px, long, wide, turn, seed):
    """Fine straight marks of a tool in one direction, without a seam: noise drawn out by a slanted filter."""
    fy, fx = np.meshgrid(np.fft.fftfreq(shape[0], px), np.fft.rfftfreq(shape[1], px), indexing="ij")
    c, s = math.cos(turn), math.sin(turn)
    keep_ = np.exp(-2 * math.pi ** 2 * (((fx * c + fy * s) * long) ** 2 + ((fy * c - fx * s) * wide) ** 2))
    q = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(seed).standard_normal(shape).astype(np.float32)) * keep_, shape)
    return (q / q.std()).astype(np.float32)


def hairs(C, n, seed):
    """A few hair cracks: thin wandering lines over the edge of the picture and on at its other side."""
    rng, q = np.random.default_rng(seed), np.zeros((C.H, C.W), np.float32)
    px = C.w / C.W
    for _ in range(n):
        p, a = rng.uniform(0, C.w, 2), rng.uniform(0, TAU)
        long = rng.uniform(.35, .95)
        for k in range(int(long / px * 1.4)):
            a += rng.normal(0, .055)
            p = p + np.array([math.cos(a), math.sin(a)]) * px * .7
            i, j = int(p[1] / px) % C.H, int(p[0] / px) % C.W
            q[i, j] = max(q[i, j], min(1, 5 * min(k * px * .7, long - k * px * .7) / long))
    return np.clip(gaussian_filter(q, .8, mode="wrap") * 2.4, 0, 1)


def limed(C, pale, seed):
    """Polished lime: wide soft clouds of nearly one ochre, the marks of the trowel, a few hair cracks. No blotch and no hard edge anywhere."""
    def cloud(r, ch, move):
        q = C.blur(C.read("stain", 3.2, (ch,), move)[..., 0], r)
        return (q - q.mean()) / q.std()
    big, warm, mid = cloud(.26, 0, (.1, .3)), cloud(.34, 1, (.6, .2)), cloud(.09, 2, (.3, .7))
    grain = C.read("stain", .16, (0,), (.2, .4))[..., 0] - .5
    where = [cloud(.11, k % 3, (.17 * k, .29 * k)) for k in range(3)]
    # the trowel goes in short sweeps, now this way, now that: small patches of six directions, none of them ruled
    where += [cloud(.075, k % 3, (.41 + .23 * k, .13 * k)) for k in range(3)]
    top = np.exp(np.stack(where) * 2.6)
    top /= top.sum(0)
    marks = sum(t * (.7 * strokes(big.shape, C.px, .028, .0042, g, seed + k) + .3 * strokes(big.shape, C.px, .040, .0020, g + .12, seed + 20 + k)) for k, (t, g) in enumerate(zip(top, (.32, -.75, 1.35, -.20, .85, -1.25))))
    base = V(.400, .325, .235) if pale else V(.390, .272, .158)
    close, sand = cloud(.030, 0, (.7, .4)), np.random.default_rng(seed + 40).random(big.shape).astype(np.float32)
    burnt = ramp(cloud(.055, 1, (.25, .55)) + .5 * marks, .5, 2.0)  # where the trowel pressed longest: darker, closed, shining
    wide = cloud(.62, 2, (.5, .1))  # where the smoke of years gathered at all: a few broad places, the rest stays quiet
    big = big * (.20 + .36 * ramp(wide, .1, 1.8)) + .30 * wide
    c = base * (1 + .100 * big + .026 * mid + .045 * close + .034 * marks + .050 * grain - .055 * burnt)[..., None]
    pit = gaussian_filter((sand > .9994).astype(np.float32), .9, mode="wrap") * 5 * ramp(-mid, -.3, 1.4)
    lump = gaussian_filter((sand < .00010).astype(np.float32), 1.7, mode="wrap") * 9 + gaussian_filter((sand > .5).astype(np.float32) * (sand < .5007), .7, mode="wrap") * 2  # grains of unburnt lime, few of them large
    c = mix(np.clip(lump, 0, 1) * .26, c, V(.66, .60, .49)) * (1 - .45 * np.clip(pit, 0, 1))[..., None]
    c = c * (1 + warm[..., None] * V(.010, 0, -.022))
    crack = hairs(C, 9, seed + 9)
    c = c * (1 - .26 * crack)[..., None]
    H = marks * .000060 + mid * .0008 + close * .00028 + grain * .00022 - crack * .0005 - np.clip(pit, 0, 1) * .0006
    q = np.clip(.47 + .035 * mid + .04 * marks + .07 * grain - .17 * burnt + .2 * np.clip(pit, 0, 1), .22, .75)  # polished: a soft sheen
    return c.astype(np.float32), q.astype(np.float32), H.astype(np.float32)


def dirtied(C, pics, foot=False, soot=False, y0=0.0):
    """Wear at the wall's foot and smoke over the hearth, in place: the picture is hung with its middle over the hearth and its lower edge on the floor."""
    c, q, H = pics
    X, Y = plane(C)
    Y = np.where(Y < .30, Y + LIME, Y) if soot else Y
    n = C.blur(C.read("stain", 1.6, (0,), (.5, .5))[..., 0], .05)
    n = (n - n.mean()) / n.std()
    if foot:
        k = np.exp(-np.maximum(Y - .42, 0) / .13) * np.clip(.62 + .16 * n, 0, 1)
        c, q = mix(k * .62, c, V(.215, .150, .095)), q + .16 * k
    if soot:
        wide = .50 + .22 * np.clip(Y - 1.9, 0, 2)
        k = np.exp(-(np.abs(X + .05 * n) / wide) ** 2.4) * smooth(1.55, 3.05, Y + .10 * n) * smooth(1.58, 1.25, np.abs(X))
        c, q = mix(np.clip(k * .80, 0, .84), c, V(.052, .040, .032)), q + .28 * k
    return c.astype(np.float32), q.astype(np.float32), H


def washed(C, wall):
    """What is left of a coat of lime wash laid on with a broad brush years ago: pale strokes, thin, rubbed through in soft places down to the ochre."""
    c, q, H = wall
    def cloud(r, ch, move):
        k = C.blur(C.read("stain", 3.2, (ch,), move)[..., 0], r)
        return (k - k.mean()) / k.std()
    brush = .6 * strokes(q.shape, C.px, .26, .0035, 1.42, 501) + .4 * strokes(q.shape, C.px, .16, .0060, 1.75, 502)
    left = ramp(cloud(.20, 1, (.8, .4)) + .45 * cloud(.055, 0, (.2, .9)) + .28 * brush, -.9, 1.5)
    thick = .34 * left * (.80 + .20 * np.clip(brush * .5 + .5, 0, 1))
    c = mix(thick, c, V(.66, .545, .375))
    return c.astype(np.float32), np.clip(q + .16 * left, 0, .8).astype(np.float32), (H + .00018 * thick * (1 + .4 * brush)).astype(np.float32)


@skin("house")
def house_lime(name):
    """Ochre lime, polished with the trowel."""
    C = cloth(LIME, LIME, .0016, 3)
    c, q, H = washed(C, limed(C, False, 31))
    keep(name, (c, q, None, C.grad(H), None), (LIME, LIME))


@skin("house")
def house_limefoot(name):
    """The lowest metre of the same wall, worn where backs and hands touch it."""
    C = cloth(LIME, LIME, .0016, 3)
    c, q, H = dirtied(C, washed(C, limed(C, False, 31)), foot=True)
    n = 16 * math.ceil(C.H * LOW / LIME / 16)
    keep(name, (c[:n], q[:n], None, C.grad(H)[:n], None), (LIME, n / C.H * LIME))


@skin("house")
def house_limesoot(name):
    """The same wall over a hearth, smoked."""
    C = cloth(LIME, LIME, .0016, 3)
    c, q, H = dirtied(C, washed(C, limed(C, False, 31)), soot=True)
    keep(name, (c, q, None, C.grad(H), None), (LIME, LIME))


@skin("house")
def house_limehall(name):
    """The lime of the gate halls, half a step paler and greyer."""
    C = cloth(LIME, LIME, .0016, 3)
    c, q, H = limed(C, True, 47)
    keep(name, (c, q, None, C.grad(H), None), (LIME, LIME))


@skin("house")
def house_roof(name):
    """The same lime under the ceiling, darker, warmed by the smoke of years: soft clouds, no stains."""
    C = cloth(LIME, LIME, .0024, 5)
    c, q, H = limed(C, False, 63)
    keep(name, ((c * V(.74, .60, .47)).astype(np.float32), np.clip(q + .22, 0, 1), None, C.grad(H), None), (LIME, LIME))


@skin("house")
def house_roofhall(name):
    """The ceiling of the halls, pale like their walls."""
    C = cloth(LIME, LIME, .0024, 5)
    c, q, H = limed(C, True, 79)
    keep(name, ((c * V(.94, .92, .90)).astype(np.float32), np.clip(q + .18, 0, 1), None, C.grad(H), None), (LIME, LIME))


@skin("house")
def house_floor(name):
    """Red oxide laid by hand and rubbed until it shines, darker where one walks, with the hair cracks such a floor has."""
    C = cloth(2.4, 2.4, .0015, 7)
    c, q, H, (big, mid, fine, tiny) = earth(C, (.150, .0330, .0210), (.205, .0480, .0300), (.265, .0700, .0430), (.12, .28), wave=.0012, seed=2)
    sr, _ = C.slope("rub", .5, .03)
    crack = ramp(np.abs(big[..., 0] - mid[..., 0] * .3 - .35), .0025, 0) * ramp(mid[..., 1], .6, .85)
    keep(name, (c * (1 - .5 * crack)[..., None], np.clip(q + crack * .4, 0, 1), None, C.grad(H - crack * .0006) * .5 + sr, np.ones_like(q)), (2.4, 2.4))


@skin("house")
def house_floorband(name):
    """A border in the red floor, lines of lime laid into the red and rubbed with it: lozenges between two bands, a dot in each."""
    w, h = 1.2, .30
    C = cloth(w, h, .0012, 7)
    X, Y = plane(C)
    c, q, H, (big, mid, fine, tiny) = earth(C, (.150, .0330, .0210), (.205, .0480, .0300), (.265, .0700, .0430), (.12, .28), wave=0, seed=2)
    u, v = ((X / .30 + .5) % 1 - .5) * .30, Y - h / 2
    line = lambda d, wide: smooth(wide, wide * .45, np.abs(d))
    loz = np.abs(u) / .140 + np.abs(v) / .098
    m = np.maximum.reduce([line(v - .122, .0095), line(v + .122, .0095), line((loz - 1) * .080, .0085), line((loz - .60) * .080, .0060), smooth(.021, .015, np.hypot(u, v)), smooth(.014, .009, np.hypot(np.abs(u) - .150, np.abs(v) - .066))])
    m = (m * (.72 + .28 * ramp(mid[..., 0], .25, .6))).astype(np.float32)  # walked away here and there
    c = mix(m * .62, c, V(.50, .33, .19))
    keep(name, (c.astype(np.float32), np.clip(q + .10 * m, 0, 1).astype(np.float32), None, C.grad((H - m * .0009).astype(np.float32)) * .8, np.ones_like(q)), (w, h))


@skin("house")
def house_cast(name):
    """Cast brass handled for years: one colour, one roughness, no picture of dirt."""
    n = 16
    keep(name, (np.full((n, n, 3), V(.60, .385, .125), np.float32), np.full((n, n), .30, np.float32), np.ones((n, n), np.float32), np.zeros((n, n, 2), np.float32), np.ones((n, n), np.float32)), (.4, .4))


BRASS = (.60, .385, .125)  # of `cast`; whatever is cast begins and ends in it, so no seam shows


def chased(C, H, dirt, rub, rough=.30):
    """Cast brass with a pattern cut into it: brown and a little green where no cloth reaches, bright where hands rub."""
    deep = np.clip(C.blur(H, .0022) - H, 0, None) / .00045
    k = np.clip(deep * .8 + dirt, 0, 1)
    fine = C.read("stain", .11, (0, 1), (.3, .6))
    c = np.broadcast_to(V(*BRASS), (*H.shape, 3)).astype(np.float32)
    c = mix(rub * .55, c, V(.78, .54, .22))
    c = mix(k * .86, c, mix(ramp(fine[..., 0], .45, .8), V(.085, .046, .020), V(.070, .080, .050)))
    q = np.clip(rough + .30 * k - .08 * rub + .05 * (fine[..., 1] - .5), .16, .8)
    return c.astype(np.float32), q.astype(np.float32), np.clip(1 - .45 * k, 0, 1).astype(np.float32), C.grad(H.astype(np.float32)), np.clip(1 - .75 * k, 0, 1).astype(np.float32)


@skin("house")
def house_elephant(name):
    """What is chased into the elephant, seen from its side: the cloth on its back with border, net and fringe, the band on its brow, eye, wrinkles of the trunk, nails. The ear lies beside it."""
    tall = .205
    w, h = 2.0 * tall, 1.25 * tall
    C = cloth(w, h, .0004, 33, wrap=(False, False))
    x, y = (np.arange(C.W) + .5) / C.W * 2.0, (np.arange(C.H) + .5) / C.H * 1.25
    x = np.where(x > 1.40, x - 2.0, x)  # the picture goes on at its other side: -.60 to 1.40
    y = np.where(y > 1.18, y - 1.25, y)
    X, Y = np.meshgrid(x, y)
    H, dirt, rub = np.zeros(X.shape), np.zeros(X.shape), np.zeros(X.shape)
    line = lambda d, r=.0055: np.exp(-(d / r) ** 2)
    bead = lambda a, d, p, r: np.sqrt(np.clip(1 - (((a / p + .5) % 1 - .5) * p / r) ** 2 - (d / r) ** 2, 0, 1))
    # the cloth
    ex, ey = np.abs(X + .06) - .215, .47 - Y
    e = np.maximum(ex, ey)  # below 0 on the cloth
    on = ramp(e, .006, -.004)
    along = np.where(ex > ey, Y, X)
    H += .0011 * on
    H += .0009 * bead(along, e + .024, .026, .0125) - .0006 * (line(e + .043) + line(e + .078))
    H += .0007 * bead(along, e + .060, .044, .0150)
    inner = ramp(e, -.086, -.094)
    u, v = (X + .06) / .088, (Y - .47) / .088
    net = np.minimum(np.abs((u + v + .5) % 1 - .5), np.abs((u - v + .5) % 1 - .5))
    H -= .0006 * line(net, .050) * inner
    fu, fv = (u + v) % 1 - .5, (u - v) % 1 - .5
    r, t = np.hypot(fu, fv), np.arctan2(fv, fu)
    H += .0008 * inner * ramp(r, .27 + .07 * np.cos(6 * t), .22 + .07 * np.cos(6 * t)) - .0008 * inner * line(r - .09, .03)
    fr = (Y > .405) & (Y < .47) & (np.abs(X + .06) < .222)  # its fringe
    H += fr * .0008 * np.abs(np.cos((X + .06) / .017 * np.pi)) ** .6
    # brow band and the net on the head
    b = X - .415 + .34 * (Y - .70)
    hd = (Y > .60) & (Y < .95) & (X > .30)
    H += hd * (.0010 * ramp(np.abs(b), .024, .019) + .0007 * bead(Y, b, .030, .012))
    b2 = Y - .745 - .10 * np.sin((X - .42) * 12)
    H += ((X > .43) & (X < .62)) * .0007 * bead(X, b2, .024, .0105)
    # the eye under a heavy lid
    ex_, ey_ = (X - .492) * .95 + (Y - .690) * .3, (Y - .690) * .95 - (X - .492) * .3
    H += .0012 * line(np.hypot(ex_ / 1.7, ey_) - .019, .0055) + .0010 * np.sqrt(np.clip(1 - (np.hypot(ex_, ey_) / .013) ** 2, 0, 1)) - .0009 * line(np.hypot(ex_ / 1.6, ey_) - .030, .006)
    # the trunk: rings that come closer towards its tip
    tr = (Y > .165) & (Y < .56) & (X > .53) & (X < .70)
    H -= tr * .00055 * line(((Y + .012 * np.sin((X - .60) * 18)) / .026 + .5) % 1 - .5, .17) * ramp(Y, .56, .50)
    H -= ((X > .69) & (X < .84) & (Y < .34)) * .0005 * line((np.arctan2(Y - .24, X - .70) / .30 + .5) % 1 - .5, .16)
    # nails
    for cx in (-.318, .212):
        for i in range(-2, 3):
            H += .0011 * np.sqrt(np.clip(1 - ((X - cx - .010 - i * .038) / .017) ** 2 - ((Y - .020) / .030) ** 2, 0, 1))
        H -= .0005 * line((np.abs(Y - .30 - .02 * np.cos((X - cx) * 20)) - .012), .005) * (np.abs(X - cx) < .10)
    # the ear, 1.8 to the right of the picture's middle: veins that run out from its root
    E = (X > .97) & (X < 1.30)
    ax, ay = X - .9 - .345, Y - .70
    an, ar = np.arctan2(ay, -ax), np.hypot(ax, ay)
    H -= E * .0007 * line(((an + .10 * np.sin(ar * 11)) / .34 + .5) % 1 - .5, .10) * ramp(ar, .05, .10)
    big = C.read("stain", .16, (0, 1), (.2, .7))
    H = gaussian_filter(H, .8) + .00010 * C.read("stain", .05, (0,), (.4, .2))[..., 0]
    rub = ramp(H - C.blur(H.astype(np.float32), .004), .0001, .0006) * .7 + .3 * ramp(big[..., 1], .5, .8)
    keep(name, chased(C, H.astype(np.float32), .22 * ramp(big[..., 0], .5, .85), rub), (w, h))


@skin("house")
def house_peacock(name):
    """What is chased into the peacock, seen from its side: scales on neck and breast, long feathers on the wing, eyes along the train."""
    tall = .205
    w, h = 2.0 * tall, 1.25 * tall
    C = cloth(w, h, .0004, 38, wrap=(False, False))
    x, y = (np.arange(C.W) + .5) / C.W * 2.0, (np.arange(C.H) + .5) / C.H * 1.25
    x = np.where(x > .95, x - 2.0, x)
    y = np.where(y > 1.21, y - 1.25, y)
    X, Y = np.meshgrid(x, y)
    line = lambda d, r=.0055: np.exp(-(d / r) ** 2)
    H = np.zeros(X.shape)
    # scales, each over the next one below
    def scales(u, v, p, on):
        row = np.floor(v / p)
        a, b = (u / p + .5 * (row % 2)) % 1 - .5, (v / p) % 1
        return on * (.0009 * np.sqrt(np.clip(1 - (a / .52) ** 2 - ((1 - b) * .62) ** 2, 0, 1)) - .0005 * line(np.abs(a) * .9 - .47 * np.sqrt(np.clip(b, 0, 1)), .05))
    breast = ((X > .02) & (Y > .40) & (Y < .96)) * ramp(X - .12 + .30 * (Y - .60), -.04, .04)
    H += scales(X * .9 + Y * .25, Y - X * .25, .046, breast)
    collar = Y - .94 + .30 * (X - .30)
    H += ((X > .18) & (X < .42)) * .0010 * ramp(np.abs(collar), .016, .010)
    # the wing
    q = (Y - .52) * .97 - (X + .02) * .26
    f = (X * .97 + (Y - .52) * .26)
    wing = ramp(np.abs(q), .092, .084) * ramp(f, .19, .15) * ramp(f, -.32, -.28)
    short = ramp(f, .015, .025)
    H += wing * short * scales(q, -f, .036, 1.0) + wing * (1 - short) * .0008 * np.abs(np.cos(q / .028 * np.pi)) ** .5 - .0006 * line(np.abs(q) - .088, .005) * (f > -.30) * (f < .17)
    # the train
    dx, dy = -.878, -.478
    s, v = (X + .16) * dx + (Y - .50) * dy, -(X + .16) * dy + (Y - .50) * dx
    train = ramp(s, .06, .10)
    p = .098
    row = np.floor(s / p)
    a, b = ((v / (p * .92) + .5 * (row % 2)) % 1 - .5) * p * .92, ((s / p) % 1 - .5) * p
    rr = np.hypot(a, b * .86)
    H += train * (.0011 * ramp(rr, .040, .036) - .0010 * ramp(rr, .029, .026) + .0012 * np.sqrt(np.clip(1 - (rr / .018) ** 2, 0, 1)))
    H -= train * .0004 * line(((a * .8 + np.abs(b) * .5) / .0125 + .5) % 1 - .5, .18) * ramp(rr, .041, .046)
    # the eye
    r_ = np.hypot(X - .352, Y - 1.040)
    H += .0010 * np.sqrt(np.clip(1 - (r_ / .011) ** 2, 0, 1)) + .0009 * line(r_ - .021, .005)
    big = C.read("stain", .16, (0, 1), (.2, .7))
    H = gaussian_filter(H, .8) + .00010 * C.read("stain", .05, (0,), (.4, .2))[..., 0]
    rub = ramp(H - C.blur(H.astype(np.float32), .004), .0001, .0006) * .7 + .3 * ramp(big[..., 1], .5, .8)
    keep(name, chased(C, H.astype(np.float32), .22 * ramp(big[..., 0], .5, .85), rub), (w, h))


@skin("house")
def house_box(name):
    """The side of the betel box, chased: a row of petals between two rows of beads, a scroll above; brown in the lines."""
    w, h = .604, .100
    C = cloth(w, h, .0005, 37)
    X, Y = plane(C)
    H = np.zeros(X.shape)
    line = lambda d, r=.0006: np.exp(-(d / r) ** 2)
    n = 24
    u = (X / w * n % 1 - .5) * w / n
    for y in (.010, .058):
        b = (X / w * 120 % 1 - .5) * w / 120
        H += .0009 * np.sqrt(np.clip(1 - (b ** 2 + (Y - y) ** 2) / .0022 ** 2, 0, 1)) - .0005 * (line(Y - y - .0042) + line(Y - y + .0042))
    k = np.clip((Y - .016) / .036, 0, 1)
    wide = .0115 * np.sqrt(np.clip(np.sin(np.pi * k ** .75), 0, 1))
    leaf_ = (Y > .016) & (Y < .052)
    H += leaf_ * (.0008 * smooth(0, .003, wide - np.abs(u)) - .0006 * line(u, .0007) * (k < .8) - .0006 * line(wide * .62 - np.abs(u)))
    H -= .0006 * line(Y - .078 - .007 * np.sin(X / w * 16 * TAU), .0008) * ((Y > .066) & (Y < .092))
    a, b = (X / w * 16 % 1 - .5) * w / 16, Y - .078
    H += .0007 * np.exp(-((np.hypot(np.abs(a) - w / 64, b) - .0032) / .0011) ** 2) * ((Y > .066) & (Y < .092))
    big = C.read("stain", .30, (0, 1), (.4, .7))
    H = gaussian_filter(H, .7, mode="wrap").astype(np.float32)
    rub = ramp(H - C.blur(H, .003), .00005, .0004) * .7 + .3 * ramp(big[..., 1], .5, .8)
    keep(name, chased(C, H, .20 * ramp(big[..., 0], .5, .85), rub), (w, h))


@skin("house")
def house_link(name):
    """A link of the chain, once round: forged from bar, its joint brazed, worn bright where the next link hangs, dull between."""
    w, h = .088, .42
    C = cloth(w, h, .0004, 35)
    X, Y = plane(C)
    s = Y / h
    end = np.exp(-((((s - .25) * 2) % 1 - .5) * 0 + np.minimum(np.abs((s * 2 - .5) % 1), 1 - np.abs((s * 2 - .5) % 1))) ** 2 / .075 ** 2)
    fine = C.read("stain", .10, (0, 1), (.3, .3))
    rng = np.random.default_rng(35)
    H = np.zeros(X.shape, np.float32)
    for _ in range(420):  # small blows of the forge, drawn out
        a, b, r = rng.uniform(-w / 2, w / 2), rng.uniform(0, h), rng.uniform(.0035, .0075)
        dx, dy = (X - a + w / 2) % w - w / 2, (Y - b + h / 2) % h - h / 2
        H -= .00016 * np.exp(-(dx / r) ** 2 - (dy / (r * 1.5)) ** 2)
    joint = np.abs(Y - .005 - .0025 * np.sin(X / w * TAU))
    H += .0004 * np.exp(-(joint / .0024) ** 2) - .0003 * np.exp(-((joint - .0045) / .0010) ** 2)
    dirt = np.clip(.42 * (1 - end) * (.5 + fine[..., 0]) + .7 * np.exp(-((joint - .0040) / .0016) ** 2) + .55 * np.exp(-((end - .42) / .15) ** 2) * fine[..., 1], 0, 1)
    keep(name, chased(C, H, dirt, np.clip(end * (.6 + .9 * fine[..., 0]), 0, 1), .33), (w, h))


def grain(C, seed, along=.30):
    """Teak, its grain along the first direction: broad flames, fine pores."""
    px = C.w / C.W
    rng = np.random.default_rng(seed)
    f = lambda x, y: (lambda g: (g - g.mean()) / g.std())(gaussian_filter(rng.standard_normal((C.H, C.W)).astype(np.float32), (y / px, x / px), mode="wrap"))
    X, Y = plane(C)
    ways = np.sin((Y / .030 + .85 * f(along, .05)) * TAU * (round(C.h / .030) * .030 / C.h))
    pores = ramp(f(.020, .0009), 1.1, 2.4)
    return .5 + .22 * ways + .16 * f(along * .6, .006), pores


def oiled(C, seed, dark, light):
    g, pores = grain(C, seed)
    c = mix(np.clip(g, 0, 1), np.broadcast_to(V(*dark), (C.H, C.W, 3)).astype(np.float32), V(*light))
    return (c * (1 - .55 * pores)[..., None]).astype(np.float32), np.clip(.40 + .22 * pores - .06 * g, .2, .8), pores


@skin("house")
def house_teak(name):
    C = cloth(1.2, .60, .0012, 61)
    c, q, pores = oiled(C, 3, (.062, .024, .011), (.165, .070, .030))
    keep(name, (c, q, None, C.grad(-pores * .0004), np.ones_like(q)), (1.2, .60))


@skin("house")
def house_lacquer(name):
    """The edge of a lacquered board: deep red over black, two yellow lines and a row of leaves; the runs of the turner's stick show."""
    C = cloth(.60, .30, .0007, 63)
    X, Y = plane(C)
    c = np.broadcast_to(V(.150, .0115, .0080), (C.H, C.W, 3)).astype(np.float32).copy()
    big = C.read("stain", .5, (0, 1), (.2, .4))
    c *= (.72 + .5 * big[..., 0])[..., None]
    y = Y % .30
    gold = V(.56, .30, .045)
    for v in (.022, .083, .108, .186):
        c = mix(ramp(np.abs(y - v), .0030, .0020), c, gold)
    c = mix(((y > .108) & (y < .186)).astype(np.float32) * .85, c, V(.014, .010, .009))
    u = (X / .050 % 1 - .5) * .050
    for v, k in ((.052, 1), (.147, -1)):
        a, b = (u * .8 + k * (y - v) * .6) / .008, (-u * .6 * k + (y - v) * .8) / .021
        c = mix(ramp(a * a + b * b, 1.15, .85), c, gold)
    wear = ramp(np.abs(y - .1), .030, .008) * ramp(C.read("stain", .12, (0, 1), (.8, .3))[..., 0], .55, .8) * .7
    c = mix(wear, c, V(.075, .034, .016))
    keep(name, (c.astype(np.float32), np.clip(.20 + .3 * wear + .10 * big[..., 1], 0, 1), None, C.grad(-wear * .0004), np.ones((C.H, C.W), np.float32)), (.60, .30))


@skin("house")
def house_inlay(name):
    """Dark wood with brass wire hammered into it: lines and lozenges."""
    C = cloth(.60, .30, .0007, 65)
    X, Y = plane(C)
    c, q, pores = oiled(C, 5, (.022, .011, .007), (.060, .028, .014))
    y = Y % .30
    m = np.zeros(X.shape, np.float32)
    for v in (.012, .088, .102, .190):
        m = np.maximum(m, ramp(np.abs(y - v), .0022, .0014))
    u = np.abs((X / .060 % 1 - .5) * .060)
    for v, h in ((.050, .030), (.146, .036)):
        g = np.abs(u / .028 + np.abs(y - v) / h - 1)
        m = np.maximum(m, ramp(g, .060, .035))
        m = np.maximum(m, ramp(np.hypot(u, y - v), .0085, .0075))
        w = np.abs((X / .060 % 1) - .5) * .060 - .030
        m = np.maximum(m, ramp(np.hypot(w, np.abs(y - v) - h * .72), .0046, .0036))
    # two hundred years of use: wire that has sprung out and left its groove, brown in the grain, the rim rubbed round and pale
    bits, soft = C.read("stain", .15, (0, 1), (.8, .3)), C.read("stain", .30, (0, 1), (.1, .6))
    lost = m * ramp(gaussian_filter(np.random.default_rng(9).standard_normal(m.shape).astype(np.float32), .007 / C.px, mode="wrap") / (.0007 / .007 * .2821), 1.55, 1.75)
    m = m - lost
    rim = np.exp(-((y - .098) / .012) ** 2) * (.35 + .65 * ramp(bits[..., 0], .3, .6))
    c = mix(rim * .75, c, V(.150, .078, .038))
    nick = ramp(C.read("stain", .06, (0,), (.4, .4))[..., 0], .70, .80) * np.exp(-((y - .098) / .016) ** 2)
    c = mix(m, c, mix(np.clip(rim + .5 * soft[..., 0], 0, 1), V(.40, .235, .080), V(.70, .47, .18)))
    c = mix(lost, c, V(.010, .007, .005)) * (1 - .35 * nick)[..., None]
    flat = 1 - np.exp(-((y - .098) / .007) ** 2)  # on the round of the edge everything is worn level
    H = m * .00010 * flat - lost * flat * .00022 - pores * .00015 - nick * .00006
    keep(name, (c.astype(np.float32), np.clip((q - .10 * rim) * (1 - m) + (.26 + .14 * soft[..., 1]) * m + .3 * lost, .30, .9), m, C.grad(gaussian_filter(H, .6, mode="wrap").astype(np.float32)), (1 - .6 * lost).astype(np.float32)), (.60, .30))


def woven(name, colour, line, seed):
    """Hand-woven cotton: threads that differ a little, a thin stripe now and then."""
    C = cloth(.48, .48, .0008, seed)
    X, Y = plane(C)
    rng = np.random.default_rng(seed)
    t = np.sin(TAU * X / .0060) * np.sin(TAU * Y / .0060)
    row = gaussian_filter1d(rng.standard_normal(C.W), 2.5, mode="wrap")[None] + gaussian_filter1d(rng.standard_normal(C.H), 2.5, mode="wrap")[:, None]
    big = C.read("stain", .24, (0, 1), (.2, .5))
    c = V(*colour) * (1 + .16 * row / row.std() + .22 * t + .25 * (big[..., 0] - .5))[..., None]
    y = Y % .24
    s = np.maximum(ramp(np.abs(y - .056), .0036, .0024), ramp(np.abs(y - .068), .0020, .0012))
    c = mix(s * .55, np.clip(c, 0, 1).astype(np.float32), V(*line))
    keep(name, (c.astype(np.float32), np.full(X.shape, .93, np.float32), None, C.grad((t * .00022 + row * .00006).astype(np.float32)), np.ones(X.shape, np.float32)), (.48, .48))


DYES = {"indigo": ((.014, .021, .052), (.042, .058, .105), (.34, .27, .17)), "madder": ((.082, .011, .009), (.150, .040, .028), (.40, .25, .10)), "ochre": ((.170, .083, .019), (.260, .155, .058), (.12, .020, .014)), "leaf": ((.013, .032, .019), (.038, .070, .040), (.40, .27, .10)), "check": ((.060, .012, .011), (.120, .038, .030), (.30, .17, .05))}  # cloth, where it is rubbed pale, its stripes


def loom(U, V_, px, seed):
    """Plain weave of handspun cotton, 2.2 mm from thread to thread: height, and how each thread took the dye."""
    p, rng = .0022, np.random.default_rng(seed)
    def threads(X, n=700):
        k = np.floor(X / p).astype(int) % n
        thick, dye = rng.uniform(.75, 1.15, n), rng.normal(0, 1, n)
        slub = (rng.random(n) > .965) * rng.uniform(.3, .7, n)
        return (thick + slub)[k], (gaussian_filter1d(dye, .8) * 1.4 + slub * 1.5)[k], k
    a, da, i = threads(U + .0004 * np.sin(V_ * 90 + 1))
    b, db, j = threads(V_ + .0005 * np.sin(U * 70))
    fu, fv = (U / p) % 1 - .5, (V_ / p) % 1 - .5
    over = ((i + j) % 2) * 2 - 1
    ha, hb = a * np.sqrt(np.clip(1 - (fu / .52) ** 2, 0, 1)) * (1 + .55 * over * np.cos(fv * np.pi)), b * np.sqrt(np.clip(1 - (fv / .52) ** 2, 0, 1)) * (1 - .55 * over * np.cos(fu * np.pi))
    top = ha > hb
    return (np.maximum(ha, hb) * .00023).astype(np.float32), np.where(top, da, db).astype(np.float32), top


def cushioned(name, form):
    """One form of cushion in its three colours; the folds are the same, so they share relief, roughness and hollows."""
    import sewn
    W, D = sewn.cloth(form)
    W0, D0, _ = sewn.FORMS[form]  # where the ties sit, counted from the middle: there the cloth lies level
    px = (.00055 if form != "pad" else .00080) * FINE
    C = Cloth(four(W / px), four(D / px), W, D, wrap=(False, False), seed=90)
    U, V_ = np.meshgrid((np.arange(C.W) + .5) / C.W * W, (np.arange(C.H) + .5) / C.H * D)
    slope, hollow, ridge = sewn.relief(form, C.W, C.H)
    h, dye, _ = loom(U, V_, C.px, 91)
    big, mid = C.read("stain", .9, (0, 1), (.2, .5)), C.read("stain", .22, (0, 1), (.6, .1))
    edge = np.minimum(np.minimum(U, W - U), np.minimum(V_, D - V_))
    # the seam: a line of stitches 5 mm from the edge, 6 mm long, and the cloth drawn in under them
    run = np.where(np.minimum(U, W - U) < np.minimum(V_, D - V_), V_, U)
    stitch = np.exp(-((edge - .0052) / .0008) ** 2) * ramp(np.abs((run / .0062) % 1 - .5), .40, .30)
    h = h + .0005 * stitch - .0004 * np.exp(-((edge - .0052) / .0022) ** 2)
    knot = np.zeros(U.shape, np.float32)
    if form == "pad":
        for i in range(5):
            for e in (-1, 1):
                for s in (-1, 1):
                    x, z = W / 2 + s * (.17 + i * .32), D / 2 + s * e * .20
                    r, a = np.hypot(U - x, V_ - z), np.arctan2(V_ - z, U - x)
                    knot = np.maximum(knot, ramp(r, .0125 + .003 * np.sin(a * 9), .0085 + .003 * np.sin(a * 9)) * (.75 + .25 * np.cos(a * 22)))
        h = h + knot * .0012
    s = C.grad(h) + slope
    rub = np.clip(ridge * .55 + .45 * np.exp(-(edge / .006) ** 2) + .30 * ramp(big[..., 0], .5, .8) + .16 * (mid[..., 1] - .5), 0, 1)
    q = np.clip(.88 + .06 * hollow - .05 * rub, 0, 1).astype(np.float32)
    hollow = hollow * ramp(edge, .003, .014)  # the seam lies open to the light
    s = s * (.35 + .65 * ramp(edge, .002, .012))[..., None]
    dark = np.clip(1 - .62 * hollow - .10 * (h < .00012), 0, 1).astype(np.float32)
    first = None
    for dyed, (deep, worn_, line) in DYES.items():
        c = mix(rub * .50, V(*deep) * (1 + .13 * dye + .12 * (big[..., 1] - .5))[..., None], V(*worn_))
        across, w = (U, W) if form != "pad" else (V_, D)
        e = np.minimum(across, w - across) - (.060 if form != "small" else .045)
        bands = np.maximum(ramp(np.abs(e), .0046, .0040), np.maximum(ramp(np.abs(e - .012), .0024, .0018), ramp(np.abs(e - .019), .0013, .0008)))
        if dyed == "check":  # squares woven in: dark threads both ways, no border and no pale line
            m = lambda q: np.abs((q / .034) % 1 - .5) * .034
            dark_ = np.clip(ramp(m(U), .0090, .0080) * .5 + ramp(m(V_), .0090, .0080) * .5, 0, 1)
            c = mix(dark_ * .90, c, V(.012, .013, .024) * (1 + .13 * dye)[..., None])
            bands = 0 * bands
        if dyed == "leaf":  # small flowers printed in rows by hand, never quite in line
            p = .058
            row = np.floor(V_ / p)
            col_ = np.floor(U / p + .5 * (row % 2))
            jit = lambda k: np.sin(row * 12.9898 * k + col_ * 78.233) * .0022
            fu, fv = (U / p + .5 * (row % 2)) % 1 - .5, (V_ / p) % 1 - .5
            fu, fv = fu * p + jit(1), fv * p + jit(1.7)
            rr, an = np.hypot(fu, fv), np.arctan2(fv, fu)
            flower = np.maximum(ramp(rr, .0088 + .0034 * np.cos(5 * an + 1.5), .0076 + .0034 * np.cos(5 * an + 1.5)) - ramp(rr, .0030, .0024), ramp(np.hypot(fu - .013, fv + .013), .0026, .0018))
            bands = np.maximum(bands, np.clip(flower, 0, 1) * ramp(e, .022, .026) * (.62 + .25 * mid[..., 0]))
        c = mix(bands * .80, c, V(*line) * (1 + .13 * dye)[..., None])
        c = mix(np.maximum(stitch, knot) * .9, c, V(.46, .37, .24))
        c = np.clip(c * (1 - .30 * hollow)[..., None], .002, 1).astype(np.float32)
        me = f"{name}-{dyed}"
        keep(me, (c, q, None, s, dark), (W, D))
        f = OUT / "skins" / "house" / "table.json"
        t = json.loads(f.read_text())
        if first:
            for k in ("rough", "normal", "hollow"):
                (OUT / "rooms" / "house" / t[me][k]).unlink()
                t[me][k] = t[first][k]
            f.write_text(json.dumps(t, indent=1), encoding="utf-8")
        first = first or me


for _form in ("small", "mid", "long", "pad"):
    SETS["house"][f"house-{_form}"] = lambda name, form=_form: cushioned(name, form)


def rolled(name):
    """The cover of a bolster: twice drawn together with a cord, pleats at both ends, long soft folds between."""
    import sewn
    w, h = .66, .94
    px = .00060 * FINE
    C = Cloth(four(w / px), four(h / px), w, h, wrap=(True, False), seed=92)
    U, V_ = np.meshgrid((np.arange(C.W) + .5) / C.W * w, (np.arange(C.H) + .5) / C.H * h)
    e = np.minimum(V_, h - V_)
    end = (V_ > h / 2) * 3
    lean = U + .10 * np.sin(V_ * 5)
    pleat = sewn.noise(U + .02 * np.sin(e * 25 + end), .021, 5, w) * (V_ < h / 2) + sewn.noise(U + .015 * np.sin(e * 22), .023, 6, w) * (V_ >= h / 2)
    H = .0040 * pleat * np.exp(-(np.maximum(e - .085, 0) / .055) ** 1.2) + .0022 * sewn.noise(lean, .11, 7, w) * ramp(e, .10, .24)
    H = gaussian_filter(H, .0015 / C.px, mode="wrap")
    H = H - .004 * np.exp(-((e - .150) / .004) ** 2)
    cord = ramp(np.abs(e - .150), .0036, .0028)
    d = gaussian_filter(H, .006 / C.px) - H
    hollow, ridge = np.clip(d / .0016, 0, 1), np.clip(-d / .0014, 0, 1)
    t, dye, _ = loom(U, V_, C.px, 93)
    H = (H + t * (1 - cord) + cord * (.003 + .0008 * np.cos((U + (V_) * 1.0) / .0066 * TAU))).astype(np.float32)
    first = None
    for dyed, (deep, worn_, line) in DYES.items():
        c = mix(ridge * .42, V(*deep) * (1 + .13 * dye)[..., None], V(*worn_))
        bands = np.maximum(ramp(np.abs(e - .255), .0050, .0044), ramp(np.abs(e - .270), .0020, .0014))
        c = mix(np.maximum(bands * .8, cord * .9), c, V(*line) * (1 + .10 * dye)[..., None])
        me = f"{name}-{dyed}"
        keep(me, (np.clip(c * (1 - .30 * hollow)[..., None], .002, 1).astype(np.float32), np.full(U.shape, .88, np.float32), None, C.grad(H), np.clip(1 - .6 * hollow, 0, 1).astype(np.float32)), (w, h))
        f = OUT / "skins" / "house" / "table.json"
        tab = json.loads(f.read_text())
        if first:
            for k in ("rough", "normal", "hollow"):
                (OUT / "rooms" / "house" / tab[me][k]).unlink()
                tab[me][k] = tab[first][k]
            f.write_text(json.dumps(tab, indent=1), encoding="utf-8")
        first = first or me


SETS["house"]["house-roll"] = rolled


@skin("house")
def house_indigo(name):
    woven(name, (.016, .024, .060), (.30, .24, .15), 71)


@skin("house")
def house_madder(name):
    woven(name, (.115, .016, .014), (.34, .20, .07), 73)


@skin("house")
def house_ochre(name):
    woven(name, (.250, .125, .026), (.10, .018, .014), 75)


def fans(X, Y, p, w, h):
    """Overlapping fans, each row over the one above it. Gives height, distance from the rim, angle and the fan's own number."""
    H = np.zeros(X.shape, np.float32)
    E, A, N = np.full(X.shape, 9.0, np.float32), np.zeros(X.shape, np.float32), np.zeros(X.shape, np.float32)
    got = np.zeros(X.shape, bool)
    r, rows, cols = p * .545, int(round(h / (p / 2))), int(round(w / p))
    for j in range(-2, rows + 2):
        u = X / p + .5 * (j % 2)
        i = np.floor(u)
        u = (u - i - .5) * p
        v = Y - j * p / 2
        rho = np.hypot(u, v)
        on = (rho < r) & (v > -.02 * p) & ~got
        num = ((i.astype(int) % cols) * 7 + (j % rows) * 13) % 97
        H = np.where(on, rho / r, H)
        E, A, N = np.where(on, r - rho, E), np.where(on, np.arctan2(u, v), A), np.where(on, num, N)
        got |= on
    return H, E, A, N


@skin("house")
def house_scale(name):
    """The fans of the shaft's own panel as beaten scales: bronze gone green, rims rubbed to brass."""
    w = 1.44
    C = cloth(w, w, .0014, 9)
    X, Y = plane(C)
    H, E, A, N = fans(X, Y, .36, w, w)
    rib = np.abs(((A / math.radians(22) + .5) % 1) - .5) * math.radians(22) * (.196 - E)
    Z = .011 * H ** 1.6 + .0042 * smooth(0, .010, E) * smooth(.030, .016, E) - .0030 * np.exp(-((E - .036) / .003) ** 2)
    Z = Z - .0036 * np.exp(-(rib / .0032) ** 2) * smooth(.050, .062, E) * smooth(.186, .15, E)
    Z = Z * smooth(0, .003, E) + .0016 * np.sin(N * 2.4)
    Z = gaussian_filter(Z, .7).astype(np.float32)
    rim = smooth(.034, .026, E) * smooth(-.001, .004, E)
    a = metal(C, "brass", Z, np.clip(worn(C, Z) + .22 * rim, 0, 1))
    tilt = np.stack([np.sin(N * 3.1), np.cos(N * 5.3)], -1) * .045
    a = (a[0], a[1], a[2], a[3] + tilt, a[4])
    keep(name, patina(C, a, Z, .70 + .0, keepers=rim * .86, green=(.055, .175, .145), pale=(.13, .30, .245)), (w, w))


@skin("house")
def house_bronze(name):
    """Dark hammered bronze with green in the hollows."""
    C = cloth(1.6, 1.6, .0016, 11)
    c, q, m, s, o = metal(C, "post")
    a = (c * V(1.05, .78, .56)).astype(np.float32), q, m, s, o
    keep(name, patina(C, a, None, .28, seed=2), (1.6, 1.6))


@skin("house")
def house_pot(name):
    """The skin of a cooking pot: brass beaten in rings, dull, its green rubbed off by hands."""
    C = cloth(1.2, .60, .0010, 13)
    X, Y = plane(C)
    # blow beside blow, by hand: the rows wander, a blow falls short or strikes twice, and between them stand low ridges
    from scipy.spatial import cKDTree
    rng = np.random.default_rng(13)
    at = [(i * 1.2 / 80 + rng.normal(0, .0034) + (j % 2) * .0075, j * .60 / 45 + .0022 * math.sin(i * .5 + j) + rng.normal(0, .0026)) for j in range(45) for i in range(80) if rng.random() > .06]
    at = np.array(at) % [1.2, .60]
    hard = rng.uniform(.55, 1.25, len(at))
    all_ = np.concatenate([at + [a * 1.2, b * .60] for a in (-1, 0, 1) for b in (-1, 0, 1)])
    d, i = cKDTree(all_).query(np.stack([(X.ravel() + .6), Y.ravel()], 1), k=2)
    bowl_ = lambda k: (d[:, k] / .0085) ** 2 * .00030 * hard[i[:, k] % len(at)] - .00032 * hard[i[:, k] % len(at)]
    a_, b_ = bowl_(0), bowl_(1)
    H = (-np.logaddexp(-a_ / .00004, -b_ / .00004) * .00004).reshape(X.shape)
    H = gaussian_filter(H, .0011 / C.px, mode="wrap") + .0010 * C.read("stain", .6, (0,), (.3, .1))[..., 0]
    H = H.astype(np.float32)
    # brass that has stood by a fire for years: deep brown gold, darker in the hollows of the blows, a little green low down in them
    big, fine = C.read("stain", 1.2, (0, 1), (.3, .6)), C.read("stain", .15, (0, 1), (.7, .2))
    k = worn(C, H)
    t = np.clip(.50 * k + .30 * big[..., 0] + .20 * fine[..., 0], 0, 1)
    c = mix(ramp(t, .22, .80), V(.115, .062, .024), V(.400, .245, .085))
    green = ramp((1 - k) * .6 + big[..., 1] * .4, .62, .85) * .35
    c = mix(green, c, V(.070, .095, .062))
    q = np.clip(.44 - .16 * t + .10 * (fine[..., 1] - .5) + .30 * green, .2, .8)
    keep(name, (c.astype(np.float32), q.astype(np.float32), np.clip(1 - .7 * green, 0, 1).astype(np.float32), C.grad(H), np.clip(.55 + .6 * k, 0, 1).astype(np.float32)), (1.2, .60))


@skin("house")
def house_stand(name):
    """Old copper of the kitchen: brown with age, rubbed to rose where hands take hold."""
    C = cloth(1.2, .60, .0012, 14)
    X, Y = plane(C)
    p, q = .030, .026
    row = np.floor(Y / q)
    u = ((X / p + .5 * (row % 2)) % 1 - .5) * p
    v = ((Y / q) % 1 - .5) * q
    H = (-.0008 * np.exp(-(u ** 2 + v ** 2) / .0095 ** 2)).astype(np.float32)
    big, mid, fine = C.read("stain", 1.2, (0, 1), (.4, .7)), C.read("stain", .6, (0, 1), (.2, .5)), C.read("stain", .2, (0, 1), (.6, .1))
    t = big[..., 0] * .4 + mid[..., 1] * .35 + fine[..., 0] * .25
    c = mix(ramp(t, .2, .8), V(.130, .055, .034), V(.38, .170, .100))
    rub = ramp(mid[..., 0] * .5 + fine[..., 1] * .5, .60, .85) * .55
    c = mix(rub, c, V(.60, .31, .20))
    _, _, m, s, o = metal(C, "brass", H)
    keep(name, (c.astype(np.float32), np.clip(.46 - .16 * rub + .14 * mid[..., 1], 0, 1).astype(np.float32), np.clip(m * .96, 0, 1), s, o), (1.2, .60))


@skin("house")
def house_mould(name):
    """A moulding with beads and a cord."""
    w, h = .64, .32
    C = cloth(w, h, .0010, 15)
    X, Y = plane(C)
    y = Y % .08
    H = np.zeros(X.shape, np.float32)
    u = ((X / .032) % 1 - .5) * .032
    H = np.where((y > .004) & (y < .032), .009 * np.sqrt(np.maximum(0, 1 - (u ** 2 + (y - .018) ** 2) / .0128 ** 2)), H)
    k = np.abs(y - .056)
    H = np.where(k < .018, .009 * np.sqrt(np.maximum(0, 1 - (k / .018) ** 2)) + .0020 * np.cos(TAU * (X / .032 + (y - .056) / .030)) * (k < .015), H)
    a = metal(C, "gold", H.astype(np.float32), worn(C, H))
    keep(name, patina(C, a, H, .36, seed=7), (w, h))


@skin("house")
def house_strip(name):
    C = cloth(.8, .4, .0016, 17)
    a = metal(C, "brass", None, np.full((C.H, C.W), .72, np.float32))
    keep(name, a, (.8, .4))


@skin("house")
def house_shell(name):
    """The hollow of a niche: gilt bronze, polished by nobody, brown at the edges."""
    C = cloth(1.6, 1.6, .0020, 19)
    c, q, m, s, o = patina(C, metal(C, "sun"), None, .20, seed=9)
    keep(name, ((c * V(.36, .32, .28)).astype(np.float32), np.clip(q + .30, .52, 1), m, s + C.slope("beat", 2.4, .35)[0], o), (1.6, 1.6))


@skin("house")
def house_hearth(name):
    """Iron plate behind a fire: soot, scale, a little rust."""
    C = cloth(1.6, 1.6, .0020, 21)
    c, q, m, s, hollow = metal(C, "iron")
    big, mid, fine = C.read("stain", 1.6, (0, 1), (.2, .5)), C.read("stain", .5, (0, 1), (.1, .3)), C.read("stain", .16, (0, 1), (.8, .3))
    soot = .62 + .33 * ramp(big[..., 0] * .5 + mid[..., 1] * .5, .1, .9)
    c = mix(soot * .97, c * .4, V(.012, .009, .007))
    rust = ramp(mid[..., 0] * .4 + fine[..., 0] * .6, .45, .95) * .45
    c = mix(rust, c, V(.075, .032, .017))
    keep(name, (c.astype(np.float32), np.clip(q + .35 * soot + .3 * rust, 0, .95), np.clip(m * (1 - soot) * (1 - rust) * .5, 0, 1), s, hollow), (1.6, 1.6))


RED = (.80, .096, .016)  # charcoal at 800 to 900 degrees


@skin("house")
def house_ember(name):
    """The bed under the charcoal: small coals and ash, a deep red between them in places."""
    from scipy.spatial import cKDTree
    w = .8
    C = cloth(w, w, .0010, 23)
    X, Y = plane(C)
    rng = np.random.default_rng(6)
    n = 900
    c = rng.uniform(0, w, (n, 2))
    tree = cKDTree(np.concatenate([c + [i * w, j * w] for i in (-1, 0, 1) for j in (-1, 0, 1)]))
    d, i = tree.query(np.stack([X.ravel() + w / 2, Y.ravel()], 1), k=2)
    gap = ((d[:, 1] - d[:, 0]) / 2).reshape(X.shape)
    who = rng.random(n)[i[:, 0] % n].reshape(X.shape)
    fine = C.read("stain", .12, (0, 1), (.3, .3))
    H = (.010 * np.sqrt(np.clip(gap / .012, 0, 1)) + .006 * who + .002 * fine[..., 0]).astype(np.float32)
    heat = C.blur(C.read("stain", .8, (0,), (.6, .2))[..., 0], .05)
    heat = ramp((heat - heat.mean()) / heat.std(), -.6, 1.6)
    ash = ramp(who * .6 + fine[..., 0] * .4, .45, .75) * (1 - heat)
    col = mix(ash * .75, V(.016, .014, .013), V(.150, .140, .130))
    some = ramp(C.read("stain", .16, (0,), (.7, .1))[..., 0], .42, .70)  # the glow lies in patches of the gaps, never as a net
    hot = np.exp(-(gap / .0055) ** 1.4) * some * (.20 + .80 * heat) + heat ** 2 * (who > .72) * .34 * fine[..., 1] + heat ** 2 * (who > .95) * .75
    keep(name, (col.astype(np.float32), np.full(X.shape, .92, np.float32), None, C.grad(gaussian_filter(H, 1.2, mode="wrap")), None), (w, w), glow=(np.clip(gaussian_filter(hot, .0012 / C.px, mode="wrap"), 0, 1).astype(np.float32), RED))


@skin("house")
def house_coal(name):
    """Charcoal, laid once round a lump: up the picture from its left flank over the top (ash), the right flank and the underside (glow in places). A picture is one turn high."""
    w, h = 1.28, COAL
    C = cloth(w, h, .0010, 29)
    X, Y = plane(C)
    t = Y / h  # .25 is the top, .75 the underside
    grain = strokes(X.shape, C.px, .035, .0011, 0, 5)
    fine = C.read("stain", .10, (0, 1), (.1, .3))
    mid = C.read("stain", .32, (0, 1), (.5, .1))
    # cracks across the grain, as charcoal has them
    across = strokes(X.shape, C.px, .012, .0016, math.pi / 2, 8)
    crack = ramp(across, 1.7, 2.5) * ramp(mid[..., 1], .35, .6)
    H = grain * .00035 + mid[..., 0] * .003 - crack * .0014 + fine[..., 0] * .0008
    top = np.clip(np.cos((t - .25) * TAU), 0, 1) ** .7
    under = np.clip(-np.cos((t - .25) * TAU), 0, 1)
    ash = np.clip(np.cos((t - .25) * TAU) * .8 + .35, 0, 1) ** .7 * ramp(mid[..., 0] * .35 + fine[..., 1] * .65, .30, .62) * (1 - .5 * crack)
    col = mix(ash * .80, V(.0165, .0160, .0165) * (1 + .22 * np.clip(grain, -2, 2))[..., None], V(.270, .258, .245))
    heat = C.read("stain", .64, (2,), (.2, .8))[..., 0]
    heat = ramp((heat - heat.mean()) / heat.std(), .1, 1.6)
    split = np.maximum(ramp(across, 1.25, 2.0), ramp(grain, 1.7, 2.6) * .8)
    low = np.clip(.30 + .70 * -np.cos((t - .25) * TAU), 0, 1)  # none on the back of the lump
    hot = gaussian_filter(split, 1.1, mode="wrap") * low * (.25 + .75 * heat) * 1.3 + .10 * under ** 3 * heat
    keep(name, (col.astype(np.float32), np.clip(.80 + .14 * ash - .10 * (1 - ash) * fine[..., 0], 0, 1).astype(np.float32), None, C.grad(gaussian_filter(H, .8, mode="wrap")), None), (w, h), glow=(np.clip(hot, 0, 1).astype(np.float32), RED))


@skin("house")
def house_lattice(name):
    """The screens of the shaft, seen from the house: the same fans, pierced, and the dusk of the shaft behind them."""
    p = .30
    w, h = 4 * p, 4 * p
    C = cloth(w, h, .0013, 25)
    X, Y = plane(C)
    _, E, A, N = fans(X, Y, p, w, h)
    rho = p * .545 - E
    q = np.round(A / math.radians(25)) * math.radians(25)
    e = np.abs(A - q) * rho
    t = (rho / (p * .5) - .40) / .46
    hole = (t > 0) & (t < 1) & (e < p * .5 * .150 * np.maximum(np.sin(np.pi * np.clip(t, 0, 1)), 0) ** .55 * (.55 + .6 * np.clip(t, 0, 1))) & (np.abs(q) < math.radians(90))
    from scipy.ndimage import distance_transform_edt
    px = C.px
    d = np.where(hole, -distance_transform_edt(hole), distance_transform_edt(~hole)) * px
    Z = np.where(d > 0, dome(d, .012, .008) + .004 * smooth(.02, 0, E), -.02).astype(np.float32)
    a = metal(C, "brass", np.maximum(Z, 0).astype(np.float32), np.clip(worn(C, np.maximum(Z, 0)) + .12 * smooth(.02, 0, E), 0, 1))
    c, r, m, s, o = patina(C, a, np.maximum(Z, 0), .42, seed=11)
    k = ramp(-d, -.0006, .0012)
    c = mix(k, c, V(.012, .016, .022))
    g = k * (.55 + .45 * ramp(-d, 0, .012))
    keep(name, (c.astype(np.float32), np.clip(r + k * .6, 0, .95), m * (1 - k), s, o), (w, h), glow=(g.astype(np.float32), (.115, .155, .225)))


# Market

def blued(C, H=None, W=None, seed=0, deep=1.0):
    """Steel heated until it turns blue: violet and straw where the heat stopped short, grey where hands rub."""
    c, q, m, s, hollow = metal(C, "iron", H, W)
    big, mid, fine = C.read("stain", 2.2, (0, 1), (.1 + seed * .07, .6)), C.read("stain", .7, (0, 1), (.3, .2 + seed * .11)), C.read("stain", .2, (0, 1), (.7, .4))
    t = big[..., 0] * .6 + mid[..., 1] * .4
    blue = mix(ramp(t, .12, .90), V(.062, .092, .150), V(.170, .235, .335))
    blue = mix(ramp(big[..., 1], .35, .9) * .5, blue, V(.150, .160, .180))
    blue = mix(ramp(t, .72, .92) * .6, blue, V(.200, .130, .175))
    blue = mix(ramp(t, .90, 1.02) * .7, blue, V(.20, .135, .070))
    w = np.full(q.shape, .5, np.float32) if W is None else W
    rub = np.clip(ramp(w, .66, .88) + ramp(fine[..., 0] * .5 + mid[..., 0] * .5, .80, .95) * .5, 0, 1)
    c = mix(np.clip(1 - rub, 0, 1) * deep, V(.21, .215, .23), blue)
    dust = ramp(mid[..., 0] * .5 + fine[..., 1] * .5, .62, .95) * .35
    return mix(dust, c, V(.09, .075, .06)).astype(np.float32), np.clip(.20 + .20 * mid[..., 1] + .35 * dust, 0, 1), np.clip(m * (1 - dust), .2, 1), s, hollow


@skin("market")
def market_cream(name):
    """Earth plaster browned by lamps and smoke, flaking a little, darker where shoulders pass."""
    C = cloth(2.4, 2.4, .0015, 51)
    c, q, H, (big, mid, fine, tiny) = earth(C, (.030, .026, .024), (.056, .049, .044), (.088, .076, .067), (.66, .90), wave=.004, seed=6)
    flake = ramp(mid[..., 0] * .30 + fine[..., 1] * .25 + big[..., 1] * .45, .700, .722)
    c = mix(flake * .6, c, V(.105, .088, .074))
    brush = C.read("stain", .5, (0,), (.2, .9))[..., 0]
    H = H - flake * .0009 + brush * .0006
    keep(name, (c.astype(np.float32), q, None, C.grad(H), np.ones_like(q)), (2.4, 2.4))


@skin("market")
def market_wash(name):
    """Indigo wash over brown plaster: many coats, uneven, rubbed through where things lean."""
    C = cloth(2.4, 2.4, .0015, 52)
    c, q, H, (big, mid, fine, tiny) = earth(C, (.017, .024, .050), (.034, .049, .098), (.056, .080, .140), (.66, .90), wave=.004, seed=16)
    flake = ramp(mid[..., 0] * .30 + fine[..., 1] * .25 + big[..., 1] * .45, .620, .660)
    c = mix(flake * .85, c, V(.110, .072, .046))
    brush = C.read("stain", .5, (0,), (.2, .9))[..., 0]
    c = c * (.86 + .28 * brush)[..., None]
    H = H - flake * .0009 + brush * .0006
    keep(name, (c.astype(np.float32), q, None, C.grad(H), np.ones_like(q)), (2.4, 2.4))


@skin("market")
def market_blue(name):
    """Posts, beams and frames: blackened iron, waxed and even; quiet beside the wares."""
    C = cloth(1.6, 1.6, .0016, 53)
    fine = C.read("stain", .4, (0, 1), (.3, .6))
    c = V(.030, .026, .023) * (.90 + .20 * fine[..., 0])[..., None]
    n = np.ones(fine.shape[:2], np.float32)
    keep(name, (c.astype(np.float32), np.clip(.44 + .08 * fine[..., 1], 0, 1).astype(np.float32), n * .55, C.slope("beat", 1.6, .16)[0], n), (1.6, 1.6))


def ware(name, colour, seed):
    """Metal turned and scoured in circles about its middle: the marks of the cloth run round, a ring here and there, a little tarnish towards the edge."""
    w = 1.0
    C = cloth(w, w, .0016, seed)
    X, Y = plane(C)
    Y = Y - Y.mean()
    r = np.hypot(X, Y)
    rng = np.random.default_rng(seed)
    m = 900
    line_ = gaussian_filter1d(rng.standard_normal(m), .8, mode="wrap")
    line_ = line_ / line_.std()
    f_ = np.interp(r, np.linspace(0, .75, m), line_).astype(np.float32)
    H = (.000012 * f_).astype(np.float32)
    for q in (.045, .125, .131):  # rings cut on the lathe
        H = H - .0007 * np.exp(-((r - q) / .0022) ** 2).astype(np.float32)
    mid = C.read("stain", .5, (0, 1), (.2, .7))
    c = V(*colour) * (.93 + .012 * f_ + .16 * (mid[..., 0] - .5))[..., None] * (1 - .22 * smooth(.14, .26, r))[..., None]
    n = np.ones(X.shape, np.float32)
    keep(name, (np.clip(c, 0, .95).astype(np.float32), np.clip(.27 + .012 * f_ + .10 * (mid[..., 1] - .5), .12, .6).astype(np.float32), n * .90, C.grad(H), n), (w, w))


@skin("market")
def market_lota(name):
    """Brass of the wares."""
    ware(name, (.86, .63, .27), 151)


@skin("market")
def market_tamba(name):
    """Copper of the wares."""
    ware(name, (.84, .42, .26), 152)


@skin("market")
def market_thali(name):
    """Steel of the wares, brushed in circles."""
    ware(name, (.60, .59, .56), 153)


@skin("market")
def market_steel(name):
    """Bare steel, filed and oiled, the marks of the file running one way."""
    C = cloth(1.2, 1.2, .0014, 55)
    c, q, m, s, hollow = metal(C, "steel")
    s = s * .5 + C.slope("rub", .5, .08)[0]
    c = (c * .34 + c.mean((0, 1)) * .26).astype(np.float32)  # quiet: a frame is not to be busier than what stands before it
    keep(name, (c, np.clip(q * .4 + float(q.mean()) * .55, .1, 1).astype(np.float32), np.full(q.shape, float(np.mean(m)), np.float32), s, hollow), (1.2, 1.2))


@skin("market")
def market_brass(name):
    C = cloth(1.0, 1.0, .0014, 57)
    c, q, m, s, o = metal(C, "polish")
    t = C.read("stain", 1.0, (0,), (.4, .2))[..., 0]
    keep(name, ((c * mix(t, V(.62, .56, .44), V(.92, .86, .72))).astype(np.float32), np.clip(q + .12 * (1 - t), 0, 1), m, s, o), (1.0, 1.0))


@skin("market")
def market_copper(name):
    """Copper, scoured, browner where the hand does not reach."""
    C = cloth(1.0, 1.0, .0014, 56)
    c, q, m, s, o = metal(C, "polish")
    t = C.read("stain", 1.0, (0,), (.1, .6))[..., 0]
    g = c.mean(2, keepdims=True) / max(float(c.mean()), 1e-6)
    keep(name, ((g * mix(t, V(.44, .185, .105), V(.84, .43, .28))).clip(0, .95).astype(np.float32), np.clip(q + .10 * (1 - t), 0, 1), m, s, o), (1.0, 1.0))


@skin("market")
def market_wares(name):
    """The deeper vessels of a wall of wares, as a relief: bottoms and mouths, rim to rim, two layers, dark between them."""
    w, h = 2.0, 1.732
    C = cloth(w, h, .0022, 77)
    X, Y = plane(C)
    rng = np.random.default_rng(77)
    F = V(.80, .60, .27), V(.72, .34, .20), V(.52, .50, .46)
    H, col, dark = np.zeros(X.shape), np.zeros(X.shape + (3,)) + V(.012, .009, .007), np.zeros(X.shape)
    for layer, (n, m, up) in enumerate(((10, 10, 0), (8, 8, .05))):
        for j in range(m):
            for i in range(n):
                if layer and rng.random() < .30:
                    continue
                x, y = (i + .5 * (j % 2) + rng.uniform(-.10, .10)) * w / n, (j + .5 * layer + rng.uniform(-.08, .08)) * h / m
                R = w / n / 2 * rng.uniform(.90, 1.12)
                dx, dy = (X - X.min() - x + w / 2) % w - w / 2, (Y - Y.min() - y + h / 2) % h - h / 2
                r = np.hypot(dx, dy) / R
                kind = int(rng.integers(0, 3))
                z = .55 * np.sqrt(np.maximum(0, 1 - r ** 2)) if kind == 0 else (.18 - .10 * smooth(.92, .84, r) + .03 * smooth(.40, .37, r)) if kind == 1 else np.where(r > .62, .5 * np.sqrt(np.maximum(0, 1 - r ** 2)), .40 - .5 * (1 - r))
                z = up + z * R + .03
                on = (r < 1) & (z > H)
                k = int(rng.choice(3, p=(.48, .32, .20)))
                tone_ = F[k] * rng.uniform(.62, 1.05)
                H = np.where(on, z, H)
                shade = (.25 + .75 * smooth(1.0, .86, r)) * (np.where(r < .60, .12 + .5 * r, 1) if kind == 2 else 1)
                col = np.where(on[..., None], tone_ * shade[..., None], col)
                dark = np.where(on, shade, dark)
    fine = C.read("stain", .5, (0, 1), (.3, .3))
    col = col * (.80 + .35 * fine[..., 0])[..., None]
    H = gaussian_filter(H, .9, mode="wrap").astype(np.float32)
    keep(name, (np.clip(col, 0, .95).astype(np.float32), np.clip(.24 + .16 * fine[..., 1] + .4 * (1 - dark), 0, 1).astype(np.float32), (.92 * smooth(.05, .3, dark)).astype(np.float32), C.grad(H) * .8, (.25 + .75 * dark).astype(np.float32)), (w, h))


@skin("market")
def market_tin(name):
    """Fresh tin on kitchen goods, brighter than the steel."""
    C = cloth(1.0, 1.0, .0014, 58)
    c, q, m, s, o = tinned(C, None, np.full((C.H, C.W), .7, np.float32), seed=5)
    c = c * .4 + c.mean((0, 1)) * .6  # one even skin of tin
    q = q * .4 + float(q.mean()) * .6
    keep(name, (np.clip(c * 1.2, 0, .95).astype(np.float32), np.clip(q - .10, .10, 1).astype(np.float32), np.full(q.shape, float(np.mean(m)), np.float32), s * .6 + C.slope("beat", 1.0, .20)[0], o), (1.0, 1.0))


@skin("market")
def market_plate(name):
    """The awnings: sheet steel beaten out by hand, blued, with a seam along one edge."""
    C = cloth(1.2, 1.2, .0015, 59)
    X, Y = plane(C)
    H = (.0022 * np.exp(-(((X / .6 + .5) % 1 - .5) * .6 / .005) ** 2)).astype(np.float32)
    p = blued(C, H, worn(C, H), seed=3)
    sb, _ = C.slope("beat", 2.4, .55)
    keep(name, (np.clip(p[0] * 1.5 + .05, 0, .9), np.clip(p[1] + .08, 0, 1), p[2], p[3] + sb, p[4]), (1.2, 1.2))


@skin("market")
def market_day(name):
    """Daylight behind rubbed glass."""
    C = cloth(1.2, .40, .0040, 61)
    mid = C.read("stain", 1.2, (0,), (.3, .3))[..., 0]
    n = np.ones((C.H, C.W), np.float32)
    keep(name, (np.broadcast_to(V(.10, .12, .15), n.shape + (3,)).astype(np.float32), n * .6, None, np.zeros(n.shape + (2,), np.float32), n), (1.2, .40), glow=((.82 + .18 * mid).astype(np.float32), (.060, .085, .125)))  # dusk


def sunlit(name, colour, stripe, seed):
    """Handwoven cotton with the day behind it: the threads show dark in it, a woven band runs along both edges. Once across is one breadth of cloth."""
    C = cloth(1.92, .96, .0012, seed)
    X, Y = plane(C)
    U = X + .96
    h, dye, _ = loom(U, Y, C.px, seed)
    big, mid = C.read("stain", .96, (0, 1), (.2, .5)), C.read("stain", .24, (0, 1), (.6, .1))
    e = np.minimum(U, 1.92 - U)
    band = np.maximum(ramp(np.abs(e - .13), .050, .047), np.maximum(ramp(np.abs(e - .22), .012, .010), ramp(np.abs(e - .26), .005, .004)))
    c = mix(band, np.broadcast_to(V(*colour), X.shape + (3,)).astype(np.float32), V(*stripe))
    c = c * (1 + .05 * dye + .30 * (big[..., 0] - .5) + .16 * (mid[..., 1] - .5))[..., None]
    through = np.clip(.70 + .12 * (big[..., 1] - .5) + .04 * dye - 200 * (h - h.mean()), .15, 1) * (1 - .35 * band)
    top = max(colour)
    keep(name, (np.clip(c, 0, 1).astype(np.float32), np.full(X.shape, .92, np.float32), None, C.grad(h + .0012 * gaussian_filter(big[..., 0], 6, mode="wrap")), np.ones(X.shape, np.float32)), (1.92, .96), glow=(through.astype(np.float32), tuple(.11 * v / top ** .5 for v in colour)))


for _n, _c, _s, _k in (("turmeric", (.235, .105, .020), (.110, .030, .014), 141), ("madder", (.150, .019, .013), (.200, .110, .040), 142), ("indigo", (.018, .034, .100), (.180, .125, .070), 144)):
    SETS["market"][f"market-{_n}"] = lambda name, c=_c, s=_s, k=_k: sunlit(name, c, s, k)


@skin("market")
def market_slats(name):
    """A rolled shutter: slats 9 cm high, hooked into one another."""
    C = cloth(1.44, .72, .0014, 63)
    X, Y = plane(C)
    v = (Y / .09) % 1
    H = .010 * np.sqrt(np.maximum(0, 1 - ((v - .5) / .5) ** 2)) - .006 * np.exp(-((np.minimum(v, 1 - v)) * .09 / .0035) ** 2)
    H = (H + .0015 * np.sin(np.floor(Y / .09) * 2.3)).astype(np.float32)
    c, q, m, s, o = blued(C, H, worn(C, H), seed=5)
    c = c * (1 - .72 * np.exp(-((np.minimum(v, 1 - v)) * .09 / .0050) ** 2))[..., None]
    keep(name, (np.clip(c * 1.22 + .008, 0, .9).astype(np.float32), np.clip(q + .06, 0, 1), m, s, o), (1.44, .72))


def panels(X, Y, w, h, gap=.012, up=.010):
    """Drawer fronts: each a raised field in a frame. Gives height, edge distance and the number of the field."""
    i, j = np.floor(X / w), np.floor(Y / h)
    x, y = (X / w - i - .5) * w, (Y / h - j - .5) * h
    e = np.minimum(w / 2 - np.abs(x), h / 2 - np.abs(y)) - gap / 2
    H = np.where(e < 0, -.010, up * smooth(0, .003, e) - up * .6 * smooth(.016, .019, e) + up * .7 * smooth(.030, .040, e))
    return H, e, x, y, i, j


@skin("market")
def market_drawers(name):
    """Shallow drawers of blued steel with a brass knob and an empty label holder each. No words on them."""
    w, h = .32, .1355
    C = cloth(4 * w, 6 * h, .0013, 65)
    X, Y = plane(C)
    H, e, x, y, i, j = panels(X, Y, w, h)
    H = H + .0022 * np.sin(i * 2.1 + j * 3.7) * (e > 0)
    r = np.hypot(x, y + .010)
    knob = np.sqrt(np.maximum(0, 1 - (r / .0145) ** 2)) * .020
    lab = np.maximum(np.abs(x) - .036, np.abs(y - .034) - .013)
    ring_ = np.exp(-(lab / .0018) ** 2) * .004
    H = np.maximum(H, .006 + knob * (r < .0145)) * (r < .0145) + (H + ring_) * (r >= .0145)
    H = H.astype(np.float32)
    W = worn(C, H)
    a = blued(C, H, W, seed=7)
    b = metal(C, "polish", H, W)
    k = ((r < .0150) | (np.abs(lab) < .0035)).astype(np.float32)
    paper = (lab < -.003).astype(np.float32) * .9
    c = mix(k, a[0], b[0] * V(.66, .60, .48))
    c = mix(paper, c, V(.30, .25, .18))
    dark = smooth(.001, -.003, e)
    keep(name, ((c * (1 - .9 * dark)[..., None]).astype(np.float32), np.clip(mix(k, a[1], b[1]) + paper * .5, 0, 1), np.clip(a[2] * (1 - paper), 0, 1), a[3], a[4]), (4 * w, 6 * h))


@skin("market")
def market_holes(name):
    """Pigeon holes with rolled and tied packets in some of them, all in shadow at the back."""
    w, h = .24, .20
    C = cloth(6 * w, 6 * h, .0014, 67)
    X, Y = plane(C)
    i, j = np.floor(X / w), np.floor(Y / h)
    x, y = (X / w - i - .5) * w, (Y / h - j - .5) * h
    e = np.minimum(w / 2 - np.abs(x), h / 2 - np.abs(y))
    rim = smooth(.0095, .008, e)
    rng = np.random.default_rng(9)
    pick = rng.random((6, 6))[(j % 6).astype(int), (i % 6).astype(int)]
    col = np.zeros(X.shape + (3,), np.float32) + V(.030, .030, .036)
    fall = smooth(h / 2, -h / 2, y) * .8 + .2
    col = col * (fall * smooth(.008, .05, e))[..., None]
    H = np.zeros(X.shape)
    M = np.zeros(X.shape, np.float32)
    for n, (lo, hi) in enumerate(((.0, .22), (.22, .42), (.42, .60))):
        on = (pick >= lo) & (pick < hi)
        if n == 0:
            for a, b in ((-.062, -.052), (0, -.052), (.062, -.052), (-.031, .001), (.031, .001)):
                r = np.hypot(x - a, y - b)
                k = on & (r < .029)
                H = np.where(k, .02 + .012 * np.sqrt(np.maximum(0, 1 - (r / .030) ** 2)), H)
                ringy = .6 + .4 * np.cos(r / .0045 * TAU)
                col = np.where(k[..., None], (V(.44, .36, .24) * ringy[..., None]) * .8, col)
        elif n == 1:
            k = on & (np.abs(x) < .085) & (y < .012 + .02 * np.sin(i * 3)) & (e > .008)
            t = (y / .022) % 1
            H = np.where(k, .02 + .006 * np.sin(np.pi * t), H)
            col = np.where(k[..., None], (V(.55, .40, .17) * (.55 + .45 * np.sin(np.pi * t))[..., None]), col)
            M = np.where(k, 1, M)
        else:
            k = on & (np.abs(x) < .070) & (y < .040) & (e > .008)
            tie = np.minimum(np.abs(x), np.abs(y + .03)) < .004
            H = np.where(k, .025 + .004 * tie, H)
            col = np.where(k[..., None], np.where(tie[..., None], V(.30, .10, .06), V(.34, .26, .17)), col)
    H = np.where(rim > .5, .030, H).astype(np.float32)
    a = blued(C, H, np.clip(worn(C, H), 0, .8), seed=8)
    c = mix(rim, col, a[0])
    keep(name, (c.astype(np.float32), np.clip(.8 - .5 * rim - .35 * M, .1, 1).astype(np.float32), np.maximum(rim * a[2], M).astype(np.float32), C.grad(gaussian_filter(H, 1.0)) * .6 + a[3] * .2, np.ones(X.shape, np.float32)), (6 * w, 6 * h))


@skin("market")
def market_leaf(name):
    """The leaves of a closed shop: forged straps, rivets, plates lapped over one another."""
    w, h = 1.18, .88
    C = cloth(w, h, .0013, 69)
    X, Y = plane(C)
    x = (X / .295) % 1 - .5
    y = (Y / .44) % 1 - .5
    lap = .004 * ((X / .295) % 1)
    strap = np.abs(y) * .44
    up = np.abs(x) * .295
    H = lap + .009 * smooth(.036, .031, strap) + .0045 * smooth(.022, .018, .1475 - up)
    for dx in (-.105, 0, .105):
        r = np.hypot((((X - dx) / .295) % 1 - .5) * .295, strap)
        H = np.maximum(H, np.where(r < .017, .013 + .011 * np.sqrt(np.maximum(0, 1 - (r / .017) ** 2)), 0))
    r = np.hypot((((X / .295) + .5) % 1 - .5) * .295, ((Y / .11 + .5) % 1 - .5) * .11)
    H = np.maximum(H, np.where(r < .011, .006 + .007 * np.sqrt(np.maximum(0, 1 - (r / .011) ** 2)), 0)).astype(np.float32)
    c, q, m, s, o = blued(C, H, worn(C, H), seed=10)
    # the boards: a dark seam at each, and no two of one tone
    n = (X / .295) % 1
    seam = np.exp(-(np.minimum(n, 1 - n) * .295 / .0055) ** 2) * (strap > .036)
    tone = np.array([1.0, .84, 1.14, .93])[np.floor(X / .295).astype(int) % 4]
    c = np.clip(c * 1.28 + .010, 0, .9) * (tone * (1 - .80 * seam))[..., None]
    keep(name, (c.astype(np.float32), np.clip(q + .08, 0, 1), m, s, o), (w, h))


@skin("market")
def market_lattice(name):
    """The rings and crosses of the shaft's own panel, tinned, and the light of the shaft behind."""
    p = .28
    w = 4 * p
    C = cloth(w, w, .0013, 71)
    X, Y = plane(C)
    R = p / math.sqrt(2)
    u, v = (X / p) % 1 * p - p / 2, (Y / p) % 1 * p - p / 2
    d = np.full(X.shape, -1.0)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            d = np.maximum(d, .014 - np.abs(np.hypot(u - a * p, v - b * p) - R))
    rho = np.hypot(u, v)
    d = np.maximum(d, np.minimum(p * .215 - rho, np.maximum(np.abs(u), np.abs(v)) - p * .060))
    d = np.maximum(d, .007 - np.minimum(np.abs(u), np.abs(v)))
    Z = np.maximum(dome(np.maximum(d, 0), .010, .007), 0).astype(np.float32)
    c, r, m, s, o = metal(C, "pale", Z, worn(C, Z))
    c = c * V(.46, .38, .28)
    k = ramp(-d, -.0004, .0012)
    c = mix(k, c, V(.026, .018, .012))
    keep(name, (c.astype(np.float32), np.clip(r + k * .5, 0, .95), m * (1 - k), s, o), (w, w), glow=((k * (.5 + .5 * ramp(-d, 0, .012))).astype(np.float32), (.052, .029, .012)))


@skin("market")
def market_floor(name):
    """Worn grey paving, no two stones alike, the joints full of dust and filings."""
    w = 2.4
    C = cloth(w, w, .0015, 73)
    X, Y = plane(C)
    rows = 6
    j = np.floor(Y / (w / rows)).astype(int) % rows
    rng = np.random.default_rng(14)
    e, num = np.zeros(X.shape), np.zeros(X.shape)
    for r in range(rows):
        cut = np.sort(((np.arange(4) + rng.uniform(-.27, .27, 4) + .5 * (r % 2)) / 4 * w) % w)
        on = j == r
        x = (X[on] + w / 2) % w
        k = np.searchsorted(cut, x)
        lo, hi = np.where(k == 0, cut[-1] - w, cut[(k - 1) % 4]), np.where(k == 4, cut[0] + w, cut[k % 4])
        y = (Y[on] / (w / rows)) % 1 * (w / rows)
        e[on] = np.minimum(np.minimum(x - lo, hi - x), np.minimum(y, w / rows - y))
        num[on] = r * 4 + k % 4
    c, q, H, (big, mid, fine, tiny) = earth(C, (.021, .018, .016), (.036, .031, .028), (.056, .049, .043), (.16, .38), wave=.003, seed=8)
    t = rng.uniform(.88, 1.10, 24)[num.astype(int)]
    wob = (fine[..., 0] - .5) * .010
    jn = smooth(.009, .004, e + wob)
    H = H + .006 * smooth(.003, .035, e + wob) + rng.uniform(0, .0016, 24)[num.astype(int)]
    # what falls from the file and the lathe gathers in the joints and is trodden in: dust of brass
    dust = np.clip(.5 * jn * smooth(.56, .80, tiny[..., 0] * .4 + fine[..., 1] * .6) + .35 * smooth(.034, .006, e) * smooth(.60, .78, tiny[..., 1]), 0, 1)
    c = mix(jn, c * t[..., None], V(.030, .025, .020))
    c = mix(dust, c, V(.78, .52, .19))
    keep(name, (c.astype(np.float32), np.clip(mix(dust, q + jn * .4, .34), 0, 1).astype(np.float32), (.9 * dust).astype(np.float32), C.grad(gaussian_filter(H, .8)) * .8 + C.slope("rub", .5, .05)[0], np.ones_like(q)), (w, w))


@skin("market")
def market_gutter(name):
    """A strip of steel let into the paving, chequered against slipping, worn bright."""
    C = cloth(.88, .22, .0011, 75)
    X, Y = plane(C)
    a, b = (X + Y) / .044, (X - Y) / .044
    i = np.floor(a).astype(int) + np.floor(b).astype(int)
    u, v = (a % 1 - .5) * .031, (b % 1 - .5) * .031
    k = np.where(i % 2 == 0, np.hypot(u / .012, v / .004), np.hypot(u / .004, v / .012))
    H = (.0022 * smooth(1.1, .7, k) + .003 * smooth(.012, .010, np.minimum(Y, .22 - Y))).astype(np.float32)
    c, q, m, s, o = metal(C, "steel", H, np.clip(worn(C, H) + .1, 0, 1))
    keep(name, (c, q, m, s, o), (.88, .22))


# Field

def tinned(C, H=None, W=None, seed=0):
    """Tin wiped on by hand over hot iron: soft white grey, cloudy, with the drag of the cloth."""
    c, q, m, s, hollow = metal(C, "pale", H, W)
    big, mid, fine = C.read("stain", 2.0, (0, 1), (.5, .1 + seed * .1)), C.read("stain", .6, (0, 1), (.2, .3)), C.read("stain", .18, (0, 1), (.6, .6))
    t = big[..., 0] * .60 + mid[..., 1] * .32 + fine[..., 0] * .08
    tin = mix(ramp(t, .25, .80), V(.50, .505, .505), V(.68, .675, .655))
    spot = ramp(mid[..., 0] * .5 + fine[..., 1] * .5, .74, .92) * .16
    c = mix(spot, tin, V(.17, .155, .145)) * (.82 + .18 * np.clip(c[..., :1] / .9, 0, 1))
    return c.astype(np.float32), np.clip(.29 + .13 * mid[..., 1] + .2 * spot, 0, 1), np.clip(m * (1 - .4 * spot), 0, 1), s, hollow


def lacquer():
    """Red lacquer brushed upright on iron sheet: one even red, fine brush lines, faint cloud, long soft waves in the sheet."""
    C = cloth(2.4, 2.4, .0015, 81)
    X, Y = plane(C)
    rng = np.random.default_rng(81)
    lines = np.zeros(C.W, np.float32)
    for metres, much in ((.0022, .62), (.006, .5), (.018, .32)):
        q = gaussian_filter1d(rng.normal(0, 1, C.W), max(metres / C.px, .8), mode="wrap")
        lines += (q / q.std() * much).astype(np.float32)
    lines = lines[None] * (.75 + .5 * C.read("stain", 2.4, (0,), (.15, .55))[..., 0])
    fine, tiny = C.read("stain", .80, (0, 1), (.3, .5)), C.read("stain", .60, (0, 1), (.1, .8))
    cloud = (fine[..., 0] - .5) * .55 + (tiny[..., 0] - .5) * .45
    c = V(.168, .098, .054) * (1 + .055 * lines + .13 * cloud)[..., None]
    k = TAU / 2.4
    H = (.0042 * np.sin(2 * k * X + .5 * np.sin(k * Y)) + .0022 * np.sin(5 * k * X + 1.3 + .6 * np.sin(k * Y + 2)) + .00004 * lines).astype(np.float32)
    rough = .37 + .030 * lines + .10 * (fine[..., 1] - .5)
    return C, X, Y, c.astype(np.float32), rough, H, fine, tiny


@skin("field")
def field_red(name):
    """The walls of the folds: red lacquer over iron, whole."""
    C, X, Y, c, q, H, fine, tiny = lacquer()
    keep(name, (c, np.clip(q, 0, 1).astype(np.float32), np.zeros(q.shape, np.float32), C.grad(H), np.ones(q.shape, np.float32)), (2.4, 2.4))


@skin("field")
def field_worn(name):
    """The same lacquer where it is touched. Three zones: 0 to 0.8 m the foot of a wall, 0.9 to 1.2 m away from an edge that lies, above 1.3 m away from an edge that stands."""
    C, X, Y, c, q, H, fine, tiny = lacquer()
    y, x = Y, X + 1.2
    d = np.where(y < .85, np.maximum(y - .25, 0) / .30, np.where(y < 1.25, np.maximum(y - .94, 0) / .13, np.maximum(x - .04, 0) / .13))
    spot = C.read("stain", .24, (0, 1), (.7, .2))
    n = fine[..., 1] * .40 + tiny[..., 1] * .25 + spot[..., 0] * .35
    n = (n - n.mean()) / n.std() * .1  # spread the same, whatever the pictures
    far = .30 * np.clip(d, 0, 4) ** .6
    bare = smooth(.0, .05, n - .035 - far)
    thin = smooth(.0, .16, n + .10 - far)
    c = mix(thin * .55, c, V(.075, .044, .026))
    c = mix(bare * .9, c, V(.070, .060, .054))
    H = H - .00025 * gaussian_filter(bare, 1.0)
    q = mix(bare, q + .12 * thin, .40 + .1 * tiny[..., 0])
    keep(name, (c.astype(np.float32), np.clip(q, 0, 1).astype(np.float32), (.8 * bare).astype(np.float32), C.grad(H.astype(np.float32)), np.ones(q.shape, np.float32)), (2.4, 2.4))


@skin("field")
def field_plain(name):
    """The middle folds: large sheets of plain tin."""
    C = cloth(2.4, 2.4, .0016, 83)
    p = tinned(C, seed=1)
    keep(name, (p[0], p[1], p[2], p[3] * .8, p[4]), (2.4, 2.4))


@skin("field")
def field_tin(name):
    C = cloth(1.4, 1.4, .0018, 85)
    keep(name, tinned(C, seed=2), (1.4, 1.4))


@skin("field")
def field_edge(name):
    """Tinned edges, brighter where hands and sleeves pass."""
    C = cloth(.9, .9, .0013, 87)
    c, q, m, s, o = tinned(C, None, np.full((C.H, C.W), .7, np.float32), seed=3)
    keep(name, (np.clip(c * 1.12, 0, .95), np.clip(q - .08, .1, 1), m, s * .6, o), (.9, .9))


@skin("field")
def field_iron(name):
    """Black forged iron, waxed."""
    C = cloth(1.6, 1.6, .0016, 89)
    c, q, m, s, o = metal(C, "iron")
    keep(name, ((c * .16).astype(np.float32), np.clip(q + .10, 0, 1), m * .85, s, o), (1.6, 1.6))


@skin("field")
def field_dull(name):
    """What holds the works: iron with its black scale, unpolished and dry; dark works stand out before it, no lamp gleams in it."""
    C = cloth(.8, .8, .0016, 90)
    c, q, m, s, o = metal(C, "iron")
    keep(name, ((c * .075).astype(np.float32), np.clip(.78 + .3 * (q - q.mean()), .68, .95).astype(np.float32), m * .25, s * .5, o), (.8, .8))


@skin("field")
def field_roof(name):
    """Sheets of steel, lapped, in the last blue the heat gives."""
    C = cloth(2.4, 2.4, .0022, 91)
    X, Y = plane(C)
    lap = (X / 1.2) % 1
    H = (.004 * lap + .0020 * np.exp(-((lap - .5) * 1.2 / .012) ** 2)).astype(np.float32)
    c, q, m, s, o = metal(C, "iron", H)
    tone = C.read("stain", 1.9, (0,), (.4, .4))[..., 0]
    g = c.mean(2, keepdims=True) / max(float(c.mean()), 1e-6)
    c = mix(tone, V(.010, .019, .054), V(.022, .042, .105)) * (.75 + .25 * g)
    keep(name, (c.astype(np.float32), np.clip(q * .6 + .25, 0, .95), m * .35, s, o), (2.4, 2.4))


def heated(name, colour, seed):
    """Polished steel with the colour the heat left on it; paler where it cooled first, a breath of rust at a few spots."""
    C = cloth(1.2, 1.2, .0013, 160 + seed)
    c, q, m, s, o = metal(C, "steel")
    big, mid, fine = C.read("stain", 1.2, (0, 1), (.13 * seed % 1, .3)), C.read("stain", .4, (0, 1), (.3, .17 * seed % 1)), C.read("stain", .15, (0, 1), (.7, .4))
    k = np.clip(1 + .55 * (big[..., 0] - .5) + .35 * (mid[..., 1] - .5), .6, 1.4)[..., None]
    grey = (c.mean(2, keepdims=True) / max(float(c.mean()), 1e-6))
    c = V(*colour) * k * (.80 + .20 * grey)
    rust = ramp(mid[..., 0] * .5 + fine[..., 0] * .5, .74, .92) * .35
    c = mix(rust, c, V(.090, .040, .018))
    sb, _ = C.slope("beat", 1.2, .30)
    keep(name, (np.clip(c, 0, 1).astype(np.float32), np.clip(.30 + .14 * mid[..., 1] + .3 * rust, 0, 1).astype(np.float32), (.45 * (1 - rust)).astype(np.float32), s * .4 + sb, o), (1.2, 1.2))


@skin("field")
def field_temper(name):
    """Polished steel as the heat left it, from straw at the foot through bronze, purple and blue to the last dark blue: clean lines of colour in one picture, 9.6 m high; each plate shows its own piece of it."""
    w, h = 1.2, 9.6
    C = cloth(w, h, .0026, 160)
    X, Y = plane(C)
    y = Y - Y.min()
    big, mid, fine = C.read("stain", 1.2, (0, 1), (.13, .3)), C.read("stain", .6, (0, 1), (.3, .17)), C.read("stain", .15, (0, 1), (.7, .4))
    at = y - .70 + .07 * (big[..., 0] - .5) + .05 * (mid[..., 1] - .5)
    steps = np.array([0, .9, 1.8, 2.7, 3.5, 4.3, 5.4, 6.8, 8.4])
    tone = np.array([(.68, .47, .20), (.62, .36, .115), (.50, .215, .070), (.37, .115, .085), (.225, .085, .170), (.105, .085, .270), (.055, .095, .265), (.038, .070, .180), (.024, .042, .105)])
    k = np.clip(np.interp(at, steps, np.arange(9.0)), 0, 7.999)
    k = np.floor(k) + smooth(.20, .74, k % 1)  # every colour holds a while, then turns within a hand's breadth
    c = np.stack([np.interp(k, np.arange(9.0), tone[:, j]) for j in range(3)], -1)
    c = c * (.97 + .06 * fine[..., 1])[..., None]
    rub, sb = C.slope("rub", .6, .07)[0], C.slope("beat", 1.2, .10)[0]
    q = np.clip(.15 + .04 * mid[..., 0] + .05 * (fine[..., 0] - .5), .11, .5)
    keep(name, (np.clip(c, 0, 1).astype(np.float32), q.astype(np.float32), np.full(X.shape, .90, np.float32), (rub + sb).astype(np.float32), np.ones(X.shape, np.float32)), (w / 1.9, h / 1.9))


FIRE = np.array([(.105, .055, .200), (.300, .075, .120), (.560, .200, .055), (.780, .520, .190)])  # purple, red, bronze, straw: the walls' own colours, from the foot of an ear to its tip


def fired(k):
    k = np.clip(k, 0, 1) * 3
    return np.stack([np.interp(k, np.arange(4.0), FIRE[:, j]) for j in range(3)], -1)


@skin("field")
def field_ear(name):
    """Ears of forged iron, tempered as the walls: grains in two rows, a little open, purple at the foot and straw at the tip."""
    C = cloth(.054, .180, .0006, 171)
    X, Y = plane(C)
    H = (.0016 * np.abs(np.sin(np.pi * X / .018)) * np.abs(np.sin(np.pi * (Y / .015 + .5 * (np.floor(X / .018) % 2)))) ** .7).astype(np.float32)
    k = smooth(.25, 1.0, H / .0016)
    c = fired((Y - .015) / .135) * (.28 + .72 * k)[..., None]
    n = np.ones(X.shape, np.float32)
    keep(name, (c.astype(np.float32), n * .27, n * .9, C.grad(H), n), (.054, .180), glow=(smooth(.90, 1.0, H / .0016).astype(np.float32), (.20, .080, .022)))


@skin("field")
def field_stem(name):
    """Forged iron, dark blue as it left the fire, drawn out under the hammer: smooth, with a gleam."""
    C = cloth(.6, .6, .0012, 176)
    mid, fine = C.read("stain", .3, (0, 1), (.2, .7)), C.read("stain", .1, (0, 1), (.6, .1))
    c = mix(mid[..., 0], np.broadcast_to(V(.022, .028, .056), mid.shape[:2] + (3,)).astype(np.float32), V(.060, .070, .125))
    n = np.ones(mid.shape[:2], np.float32)
    keep(name, (c.astype(np.float32), np.clip(.40 + .12 * fine[..., 1], 0, 1).astype(np.float32), n * .9, C.slope("beat", .6, .10)[0], n), (.6, .6))


@skin("field")
def field_dusk(name):
    """Plaster of the halls: the blue of the plates, dulled."""
    C = cloth(2.4, 2.4, .0020, 173)
    c, q, H, _ = earth(C, (.020, .026, .056), (.040, .050, .098), (.075, .080, .130), (.62, .88), wave=.004, seed=17)
    keep(name, (c.astype(np.float32), q, None, C.grad(H), np.ones_like(q)), (2.4, 2.4))


@skin("field")
def field_sheaf(name):
    """Stalks of dark blue iron side by side, a worn line along the back of each; dark between them."""
    w = 1.12
    C = cloth(w, 1.12, .0011, 174)
    X, Y = plane(C)
    n = 80
    fine = C.read("stain", .56, (0, 1), (.2, .7))
    u = X / w * n + 1.1 * np.sin(Y / 1.12 * TAU) * .6 + .8 * (fine[..., 0] - .5)
    i = np.floor(u).astype(int) % n
    v = (u % 1) - .5
    rng = np.random.default_rng(31)
    tone, up_ = rng.uniform(.62, 1.25, n)[i], rng.uniform(-.003, .003, n)[i]
    round_ = np.sqrt(np.maximum(0, 1 - (v / .5) ** 2))
    H = (.0065 * round_ + up_).astype(np.float32)
    k = smooth(.2, .95, (Y % 1.12) / 1.12)
    c = mix(k, np.broadcast_to(V(.020, .026, .052), X.shape + (3,)).astype(np.float32), V(.045, .052, .092)) * (tone * (.25 + .75 * round_) * (.85 + .3 * fine[..., 1]))[..., None]
    c = mix(.75 * smooth(.94, 1.0, round_) * fine[..., 0], c, V(.36, .40, .52))
    keep(name, (np.clip(c, 0, 1).astype(np.float32), np.full(X.shape, .46, np.float32), (.80 * round_).astype(np.float32), C.grad(H), (.4 + .6 * round_).astype(np.float32)), (w, 1.12))


@skin("field")
def field_earth(name):
    """The ground of the grain: black scale from the anvil, raked in furrows."""
    C = cloth(2.4, 2.4, .0026, 175)
    X, Y = plane(C)
    clod = C.read("stain", .4, (0, 1), (.2, .7))
    fine = C.read("stain", .12, (0, 1), (.2, .7))
    f = .5 + .5 * np.sin(TAU * (X + .03 * (clod[..., 0] - .5)) / .15)
    H = (.010 * f + .006 * fine[..., 0]).astype(np.float32)
    c = mix(f * .6 + fine[..., 0] * .4, np.broadcast_to(V(.012, .012, .015), X.shape + (3,)).astype(np.float32), V(.050, .046, .050))
    n = np.ones(X.shape, np.float32)
    keep(name, (c.astype(np.float32), n * .92, None, C.grad(H), n), (2.4, 2.4))


def tuft(name, seed, count, thick, broad, long, grains, foot):
    """Forged stalks with their ears, cut out of one sheet: dark blue stems with a gleam along one edge, the ears tempered from purple to straw."""
    from PIL import Image, ImageDraw
    w, h, px, k = .62, 1.2, .0012, 3
    C = cloth(w, h, px, 172)
    A, G, B, T = (Image.new("L", (C.W * k, C.H * k), 0) for _ in range(4))
    a, g, b, t_ = (ImageDraw.Draw(q) for q in (A, G, B, T))
    rng = np.random.default_rng(seed)
    at = lambda p: [(float(x) * C.W * k / w, float(y) * C.H * k / h) for x, y in p]
    wide = lambda v: max(1, int(round(v / w * C.W * k)))
    edge = broad * 2 + .02
    for i in range(count):
        x0, tall = edge + (w - 2 * edge) * (i + rng.uniform(.25, .75)) / count, rng.uniform(.80, 1.0) * (1.19 - long * 1.52)
        bow = np.clip(rng.normal(0, .05), -(x0 - edge) * .8, (w - edge - x0) * .8)
        t = np.linspace(0, 1, 16)
        L = np.stack([x0 + bow * t ** 2.2, t * tall], 1)
        a.line(at(L), fill=int(rng.uniform(140, 210)), width=wide(thick))
        g.line(at(L + [thick * .30, 0]), fill=255, width=wide(thick * .22))
        if rng.random() < .45:  # a blade of leaf, its back bright
            q, d = L[4 + i % 4], rng.choice([-1, 1]) * rng.uniform(.03, .06)
            if .03 < q[0] + d < w - .03:
                a.polygon(at([q, q + [d * .5, .10], q + [d, .13], q + [d * .55, .085], q + [0, -.012]]), fill=120)
                g.line(at([q, q + [d * .5, .10], q + [d, .13]]), fill=200, width=wide(thick * .18))
        e = np.array([bow * .35 + rng.normal(0, .010), long])
        n = np.array([-e[1], e[0]]) / np.linalg.norm(e)
        d = e / grains
        for j in range(grains):
            lean = broad * (1 - .45 * (j / grains) ** 2)
            for s_ in (-1, 1):
                c = L[-1] + d * (j + .5 * (s_ > 0))
                leaf = at([c, c + d * .5 + n * s_ * lean, c + d * 1.5 + n * s_ * lean * .73, c + d * 1.1])
                b.polygon(leaf, fill=int(118 + 26 * (j % 2) + 10 * s_))
                t_.polygon(leaf, fill=int(30 + 225 * j / max(1, grains - 1)))
                rim = at([c + d * .5 + n * s_ * lean, c + d * 1.5 + n * s_ * lean * .73])
                b.line(rim, fill=255, width=4)
                t_.line(rim, fill=int(30 + 225 * j / max(1, grains - 1)), width=6)
                f = c + d * 1.4 + n * s_ * .005
                b.line(at([f, f + e * .34 + n * s_ * .012]), fill=150, width=2)
                t_.line(at([f, f + e * .34 + n * s_ * .012]), fill=int(30 + 225 * j / max(1, grains - 1)), width=6)
    for i in range(foot):  # the foot of a tuft that stands deep in the field is a closed bundle: no single stalks there to flicker from afar
        x0, tall = .04 + .54 * (i + rng.uniform(.1, .9)) / foot, rng.uniform(.18, .46)
        a.polygon(at([(x0 - .0065, 0), (x0 + .0065, 0), (x0 + .004, tall * .6), (x0 + rng.normal(0, .025), tall), (x0 - .004, tall * .6)]), fill=int(rng.uniform(60, 130)))
    down = lambda q: np.asarray(q.resize((C.W, C.H), Image.LANCZOS), np.float32) / 255
    a, g, b, t_ = (down(q) for q in (A, G, B, T))
    full = np.maximum(a > .16, b > .16).astype(np.float32)
    ear = (b >= a).astype(np.float32) * (b > .1)
    hot = fired(t_ / np.maximum(ear, .5))
    c = np.broadcast_to(V(.030, .038, .074), a.shape + (3,)).astype(np.float32) * (.5 + .7 * a)[..., None]
    c = mix(.85 * smooth(.35, .8, g) * (1 - ear), c, V(.34, .40, .56))
    c = mix(ear, c, hot * (.35 + .75 * b)[..., None])
    gleam = smooth(.35, .8, g) * (1 - ear)
    keep(name, (np.clip(c, 0, 1).astype(np.float32), (.34 - .08 * np.maximum(ear, gleam)).astype(np.float32), (.70 + .20 * ear).astype(np.float32), C.grad((gaussian_filter(np.maximum(a, b), 1) * .0016).astype(np.float32)), np.ones(a.shape, np.float32)), (w, h), cut=full, glow=((ear * smooth(.55, .85, b) * (.35 + .65 * t_)).astype(np.float32), (.30, .120, .034)))  # the low sun behind the field in the thin edges of the ears


@skin("field")
def field_grain(name):
    """A handful of stalks as they stand deep in the field."""
    tuft(name, 5, 13, .0095, .0135, .135, 9, 26)


@skin("field")
def field_bold(name):
    """Four strong stalks as they stand beside the walk, each to be seen by itself."""
    tuft(name, 8, 4, .0170, .0215, .200, 10, 0)


@skin("field")
def field_line(name):
    """A cold line of light behind rubbed glass."""
    C = cloth(.6, 1.2, .0060, 93)
    n = np.ones((C.H, C.W), np.float32)
    mid = C.read("stain", 1.2, (0,), (.3, .7))[..., 0]
    keep(name, (np.broadcast_to(V(.05, .05, .06), n.shape + (3,)).astype(np.float32), n * .6, None, np.zeros(n.shape + (2,), np.float32), n), (.6, 1.2), glow=((.85 + .15 * mid).astype(np.float32), (.070, .042, .022)))


@skin("market")
def market_felt(name):
    """The bed of the cases for coins: dark blue-grey felt, darker than any coin on it."""
    field_felt(name, V(.011, .013, .020), V(.028, .032, .046))


@skin("field")
def field_felt(name, a=V(.040, .030, .022), b=V(.088, .066, .046)):
    """Dark felt, one thickness, under the work."""
    C = cloth(.6, .6, .0010, 95)
    rng = np.random.default_rng(4)
    t = gaussian_filter(rng.standard_normal((C.H, C.W)), (.7, 2.2), mode="wrap") + gaussian_filter(rng.standard_normal((C.H, C.W)), (2.2, .7), mode="wrap")
    t = (t / t.std()).astype(np.float32)
    mid = C.read("stain", .6, (0,), (.1, .1))[..., 0]
    c = mix(np.clip(.5 + t * .16 + (mid - .5) * .5, 0, 1), a, b)
    keep(name, (c.astype(np.float32), np.full(t.shape, .96, np.float32), None, C.grad(t * .00016), np.ones(t.shape, np.float32)), (.6, .6))


@skin("field")
def field_floor(name):
    """Dark plates of forged steel, laid like flags, four to the picture's width; blue-grey scale of the fire on them, worn to a sheen where one walks, a rivet in each corner."""
    C = cloth(2.4, 2.4, .0016, 97)
    X, Y = plane(C)
    big, mid, fine, tiny = C.read("stain", 2.4, (0, 1, 2), (.1, .1)), C.read("stain", .8, (0, 1, 2), (.2, .5)), C.read("stain", .24, (0, 1), (.7, .2)), C.read("stain", .08, (0, 1), (.5, .3))
    a, b = 1.2, .8
    x, y = X + 1.2, Y + 1.2
    j = np.floor(y / b).astype(int) % 3
    x = x + np.array([0, .6, .3])[j]
    i = np.floor(x / a).astype(int) % 2
    u, v = x % a, y % b
    d = np.minimum(np.minimum(u, a - u), np.minimum(v, b - v))
    rng = np.random.default_rng(23)
    tone, warm = rng.uniform(.74, 1.30, (3, 2))[j, i], rng.uniform(0, 1, (3, 2))[j, i]
    rivet = np.hypot(np.minimum(u, a - u) - .055, np.minimum(v, b - v) - .055)
    H = (.0022 * smooth(.002, .010, d) + .0030 * np.sqrt(np.maximum(0, 1 - (rivet / .015) ** 2))).astype(np.float32)
    flake = ramp(big[..., 1] * .5 + mid[..., 1] * .35 + fine[..., 0] * .15, .40, .66)  # where the scale still lies
    H = H + (.00035 * flake).astype(np.float32)
    c = mix(flake, np.broadcast_to(V(.084, .086, .096), X.shape + (3,)).astype(np.float32), V(.050, .056, .078))
    c = mix(ramp(big[..., 0] + .5 * (warm - .5), .50, .95) * .40, c, V(.120, .074, .050))  # straw and brown where the plate was hottest
    c = c * (tone * (.84 + .16 * tiny[..., 0] + .16 * fine[..., 1]))[..., None]
    seam = 1 - smooth(.0015, .0045, d)
    c = mix(np.maximum(seam, .7 * smooth(.0025, 0, np.abs(rivet - .0165))), c, V(.010, .010, .012))
    q = np.clip(.34 + .16 * flake + .10 * (mid[..., 0] - .5) + .4 * seam, .22, .9)
    keep(name, (np.clip(c, 0, 1).astype(np.float32), q.astype(np.float32), (.72 * (1 - .45 * flake) * (1 - seam)).astype(np.float32), C.grad(H) + C.slope("beat", 2.4, .10)[0] + C.slope("rub", .5, .07)[0], (1 - .6 * seam).astype(np.float32)), (2.4, 2.4))


@skin("field")
def field_stars(name):
    """The stars of the shaft's own screens, tinned, let into red."""
    p = .29
    w = 4 * p
    C = cloth(w, w, .0013, 99)
    X, Y = plane(C)
    u, v = (X / p) % 1 * p - p / 2, (Y / p) % 1 * p - p / 2
    a, b = np.abs(u) + np.abs(v), np.maximum(np.abs(u), np.abs(v))
    d = np.maximum(.012 - np.abs(a - p / 2) / math.sqrt(2), .012 - np.abs(b - p / (2 * math.sqrt(2))))
    th, rho = np.arctan2(u, v), np.hypot(u, v)
    k = np.round(th / (TAU / 8)) * TAU / 8
    e = np.abs(np.sin(th - k)) * rho
    d = np.maximum(d, np.minimum(.040 * np.clip(1 - rho / (p * .36), 0, 1) ** .8 + .0040 - e, p * .40 - rho))
    d = np.maximum(d, p * .075 - rho)
    Z = np.where(d > 0, dome(np.maximum(d, 0), .009, .0065), 0) + np.where(rho < .017, .006 * np.sqrt(np.maximum(0, 1 - (rho / .017) ** 2)), 0)
    Z = Z.astype(np.float32)
    c, r, m, s, o = tinned(C, Z, worn(C, Z), seed=4)
    g = ramp(-d, -.0004, .0010)
    t = C.read("stain", .8, (1,), (.2, .4))[..., 0]
    red = mix(t, V(.040, .026, .016), V(.095, .058, .034))
    keep(name, (mix(g, c, red).astype(np.float32), np.clip(r + (.66 - r) * g, 0, 1), m * (1 - g), s, o), (w, w))


def draw(where, names=()):
    base.make()
    for n, f in SETS[where].items():
        if not names or any(q in n for q in names):
            f(n)
    if where == "house":  # the empty swing moves: its parts are meshes of their own that wear the same pictures
        f = OUT / "skins" / where / "table.json"
        t = json.loads(f.read_text())
        t.update({f"house-{k}@swing": t[f"house-{k}"] for k in ("cast", "teak", "mid-madder", "ochre") if f"house-{k}" in t})
        f.write_text(json.dumps(t, indent=1), encoding="utf-8")


if __name__ == "__main__":
    draw(sys.argv[1], sys.argv[2:])
