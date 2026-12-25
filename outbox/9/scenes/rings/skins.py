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


def keep(name, pics, metres, **more):
    me = name.split("-")[0]
    f = OUT / "skins" / me / "table.json"
    f.parent.mkdir(parents=True, exist_ok=True)
    t = json.loads(f.read_text()) if f.exists() else {}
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
    where = [cloud(.16, k % 3, (.17 * k, .29 * k)) for k in range(3)]
    top = np.exp(np.stack(where) * 2.2)
    top /= top.sum(0)
    marks = sum(t * strokes(big.shape, C.px, .11, .0017, g, seed + k) for k, (t, g) in enumerate(zip(top, (.32, -.55, 1.15))))
    base = V(.545, .445, .315) if pale else V(.505, .333, .155)
    c = base * (1 + .068 * big + .030 * mid + .026 * marks + .035 * grain)[..., None]
    c = c * (1 + warm[..., None] * V(.010, 0, -.022))
    crack = hairs(C, 4, seed + 9)
    c = c * (1 - .26 * crack)[..., None]
    H = marks * .000090 + mid * .0006 + grain * .00012 - crack * .0004
    q = np.clip(.37 + .035 * mid + .035 * marks + .05 * grain, .24, .60)  # polished: a soft sheen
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


@skin("house")
def house_lime(name):
    """Ochre lime, polished with the trowel."""
    C = cloth(LIME, LIME, .0016, 3)
    c, q, H = limed(C, False, 31)
    keep(name, (c, q, None, C.grad(H), None), (LIME, LIME))


@skin("house")
def house_limefoot(name):
    """The lowest metre of the same wall, worn where backs and hands touch it."""
    C = cloth(LIME, LIME, .0016, 3)
    c, q, H = dirtied(C, limed(C, False, 31), foot=True)
    n = int(round(C.H * LOW / LIME))
    keep(name, (c[:n], q[:n], None, C.grad(H)[:n], None), (LIME, n / C.H * LIME))


@skin("house")
def house_limesoot(name):
    """The same wall over a hearth, smoked."""
    C = cloth(LIME, LIME, .0016, 3)
    c, q, H = dirtied(C, limed(C, False, 31), soot=True)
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
    c, q, H, (big, mid, fine, tiny) = earth(C, (.120, .0140, .0095), (.165, .0205, .0130), (.215, .0320, .0190), (.10, .24), wave=.0012, seed=2)
    sr, _ = C.slope("rub", .5, .03)
    crack = ramp(np.abs(big[..., 0] - mid[..., 0] * .3 - .35), .0025, 0) * ramp(mid[..., 1], .6, .85)
    keep(name, (c * (1 - .5 * crack)[..., None], np.clip(q + crack * .4, 0, 1), None, C.grad(H - crack * .0006) * .5 + sr, np.ones_like(q)), (2.4, 2.4))


@skin("house")
def house_cast(name):
    """Cast brass handled for years: one colour, one roughness, no picture of dirt."""
    n = 16
    keep(name, (np.full((n, n, 3), V(.60, .385, .125), np.float32), np.full((n, n), .30, np.float32), np.ones((n, n), np.float32), np.zeros((n, n, 2), np.float32), np.ones((n, n), np.float32)), (.4, .4))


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
    c = mix(m, c, V(.66, .43, .15))
    keep(name, (c.astype(np.float32), np.clip(q * (1 - m) + .28 * m, 0, 1), m, C.grad(m * .0004 - pores * .0003), np.ones_like(m)), (.60, .30))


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
    C = cloth(1.2, .60, .0012, 13)
    X, Y = plane(C)
    H = (.00022 * np.cos(Y / .030 * TAU) + .0014 * np.exp(-((((Y / .30) % 1) - .5) * .30 / .004) ** 2)).astype(np.float32)
    p, q = .036, .030
    row = np.floor(Y / q)
    u = ((X / p + .5 * (row % 2)) % 1 - .5) * p
    v = ((Y / q) % 1 - .5) * q
    H -= (.0011 * np.exp(-(u ** 2 + v ** 2) / .011 ** 2)).astype(np.float32)
    a = metal(C, "brass", H)
    c, q, m, s, o = patina(C, a, None, .34, seed=5, green=(.075, .19, .14))
    keep(name, ((c * V(.60, .54, .50)).astype(np.float32), np.clip(q + .10, 0, 1), m, s, o), (1.2, .60))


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
    ash = top * ramp(mid[..., 0] * .55 + fine[..., 1] * .45, .34, .66) * (1 - .5 * crack)
    col = mix(ash * .80, V(.0165, .0160, .0165) * (1 + .22 * np.clip(grain, -2, 2))[..., None], V(.270, .258, .245))
    heat = C.read("stain", .64, (2,), (.2, .8))[..., 0]
    heat = ramp((heat - heat.mean()) / heat.std(), .1, 1.6)
    hot = under ** 1.6 * heat * (.30 + .70 * crack + .40 * fine[..., 0])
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
    c = mix(np.clip(1 - rub, 0, 1) * deep, V(.40, .41, .43), blue)
    dust = ramp(mid[..., 0] * .5 + fine[..., 1] * .5, .62, .95) * .35
    return mix(dust, c, V(.09, .075, .06)).astype(np.float32), np.clip(.20 + .20 * mid[..., 1] + .35 * dust, 0, 1), np.clip(m * (1 - dust), .2, 1), s, hollow


@skin("market")
def market_cream(name):
    """Cream limewash in many coats, flaking a little, grey where shoulders pass."""
    C = cloth(2.4, 2.4, .0015, 51)
    c, q, H, (big, mid, fine, tiny) = earth(C, (.44, .375, .275), (.60, .53, .41), (.71, .65, .54), (.70, .92), wave=.004, seed=6)
    flake = ramp(mid[..., 0] * .30 + fine[..., 1] * .25 + big[..., 1] * .45, .700, .722)
    c = mix(flake * .75, c, V(.40, .31, .20))
    brush = C.read("stain", .5, (0,), (.2, .9))[..., 0]
    H = H - flake * .0009 + brush * .0006
    keep(name, (c.astype(np.float32), q, None, C.grad(H), np.ones_like(q)), (2.4, 2.4))


@skin("market")
def market_blue(name):
    C = cloth(1.6, 1.6, .0016, 53)
    keep(name, blued(C, seed=1), (1.6, 1.6))


@skin("market")
def market_steel(name):
    """Bare steel, filed and oiled, the marks of the file running one way."""
    C = cloth(1.2, 1.2, .0014, 55)
    c, q, m, s, hollow = metal(C, "steel")
    s = s * .5 + C.slope("rub", .5, .08)[0]
    keep(name, (c, np.clip(q * .9 + .03, .1, 1), m, s, hollow), (1.2, 1.2))


@skin("market")
def market_brass(name):
    C = cloth(1.0, 1.0, .0014, 57)
    c, q, m, s, o = metal(C, "polish")
    t = C.read("stain", 1.0, (0,), (.4, .2))[..., 0]
    keep(name, ((c * mix(t, V(.62, .56, .44), V(.92, .86, .72))).astype(np.float32), np.clip(q + .12 * (1 - t), 0, 1), m, s, o), (1.0, 1.0))


@skin("market")
def market_tin(name):
    """Fresh tin on kitchen goods, brighter than the steel."""
    C = cloth(1.0, 1.0, .0014, 58)
    c, q, m, s, o = tinned(C, None, np.full((C.H, C.W), .7, np.float32), seed=5)
    keep(name, (np.clip(c * 1.2, 0, .95).astype(np.float32), np.clip(q - .08, .10, 1), m, s * .6 + C.slope("beat", 1.0, .20)[0], o), (1.0, 1.0))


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
    keep(name, (np.broadcast_to(V(.60, .68, .75), n.shape + (3,)).astype(np.float32), n * .6, None, np.zeros(n.shape + (2,), np.float32), n), (1.2, .40), glow=((.82 + .18 * mid).astype(np.float32), (1.15, 1.55, 2.0)))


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
    k = ramp(-d, -.0004, .0012)
    c = mix(k, c, V(.014, .018, .026))
    keep(name, (c.astype(np.float32), np.clip(r + k * .5, 0, .95), m * (1 - k), s, o), (w, w), glow=((k * (.5 + .5 * ramp(-d, 0, .012))).astype(np.float32), (.20, .27, .36)))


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
    c, q, H, (big, mid, fine, tiny) = earth(C, (.150, .140, .130), (.250, .235, .215), (.360, .340, .305), (.28, .60), wave=.003, seed=8)
    t = rng.uniform(.72, 1.18, 24)[num.astype(int)]
    wob = (fine[..., 0] - .5) * .010
    jn = smooth(.009, .004, e + wob)
    H = H + .006 * smooth(.003, .035, e + wob) + rng.uniform(0, .0016, 24)[num.astype(int)]
    c = mix(jn, c * t[..., None], V(.060, .052, .045))
    keep(name, (c.astype(np.float32), np.clip(q + jn * .4, 0, 1), None, C.grad(gaussian_filter(H, .8)) * .8 + C.slope("rub", .5, .05)[0], np.ones_like(q)), (w, w))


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
    c = V(.232, .0300, .0168) * (1 + .055 * lines + .13 * cloud)[..., None]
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
    c = mix(thin * .55, c, V(.090, .016, .011))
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
def field_roof(name):
    """Dark iron sheets, lapped, red dust in the laps."""
    C = cloth(2.4, 2.4, .0022, 91)
    X, Y = plane(C)
    lap = (X / 1.2) % 1
    H = (.004 * lap + .0020 * np.exp(-((lap - .5) * 1.2 / .012) ** 2)).astype(np.float32)
    c, q, m, s, o = metal(C, "iron", H)
    red = ramp(C.read("stain", 1.9, (0,), (.4, .4))[..., 0] * .7 + .3 * np.exp(-((np.minimum(lap, 1 - lap)) * 1.2 / .05) ** 2), .42, .80)
    c = mix(red * .75, c * .27, V(.110, .030, .020))
    keep(name, (c.astype(np.float32), np.clip(q + red * .25, 0, .95), m * (1 - red * .8), s, o), (2.4, 2.4))


@skin("field")
def field_line(name):
    """A cold line of light behind rubbed glass."""
    C = cloth(.6, 1.2, .0060, 93)
    n = np.ones((C.H, C.W), np.float32)
    mid = C.read("stain", 1.2, (0,), (.3, .7))[..., 0]
    keep(name, (np.broadcast_to(V(.6, .68, .75), n.shape + (3,)).astype(np.float32), n * .6, None, np.zeros(n.shape + (2,), np.float32), n), (.6, 1.2), glow=((.85 + .15 * mid).astype(np.float32), (1.7, 2.05, 2.5)))


@skin("market")
def market_felt(name):
    """The bed of the cases for coins."""
    field_felt(name)


@skin("field")
def field_felt(name):
    """Undyed felt, one thickness, under the work."""
    C = cloth(.6, .6, .0010, 95)
    rng = np.random.default_rng(4)
    a = gaussian_filter(rng.standard_normal((C.H, C.W)), (.7, 2.2), mode="wrap") + gaussian_filter(rng.standard_normal((C.H, C.W)), (2.2, .7), mode="wrap")
    a = (a / a.std()).astype(np.float32)
    mid = C.read("stain", .6, (0,), (.1, .1))[..., 0]
    c = mix(np.clip(.5 + a * .16 + (mid - .5) * .5, 0, 1), V(.085, .075, .068), V(.175, .158, .140))
    keep(name, (c.astype(np.float32), np.full(a.shape, .96, np.float32), None, C.grad(a * .00016), np.ones(a.shape, np.float32)), (.6, .6))


@skin("field")
def field_floor(name):
    """Black stone, honed, never polished, with fine grey veins."""
    C = cloth(2.4, 2.4, .0016, 97)
    big, mid, fine, tiny = C.read("stain", 2.4, (0, 1, 2), (.1, .1)), C.read("stain", .8, (0, 1, 2), (.2, .5)), C.read("stain", .24, (0, 1), (.7, .2)), C.read("stain", .08, (0, 1), (.5, .3))
    c = mix(big[..., 0] * .5 + fine[..., 1] * .5, V(.042, .038, .038), V(.100, .090, .086))
    vein = ramp(np.abs(big[..., 1] + (mid[..., 0] - .5) * .35 - .52), .012, 0) * ramp(mid[..., 2], .35, .8)
    c = mix(vein * .6, c, V(.20, .185, .175))
    c = mix(ramp(tiny[..., 0], .80, .95) * .35, c, V(.11, .095, .088))
    keep(name, (c.astype(np.float32), np.clip(.26 + .22 * mid[..., 1] + .08 * fine[..., 0], 0, 1), None, C.slope("rub", .5, .07)[0] + C.slope("beat", 2.4, .02)[0], np.ones(vein.shape, np.float32)), (2.4, 2.4))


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
    red = mix(t, V(.085, .012, .009), V(.190, .028, .017))
    keep(name, (mix(g, c, red).astype(np.float32), np.clip(r + (.66 - r) * g, 0, 1), m * (1 - g), s, o), (w, w))


def draw(where, names=()):
    base.make()
    for n, f in SETS[where].items():
        if not names or any(q in n for q in names):
            f(n)
    if where == "house":  # the empty swing moves: its parts are meshes of their own that wear the same pictures
        f = OUT / "skins" / where / "table.json"
        t = json.loads(f.read_text())
        t.update({f"house-{k}@swing": t[f"house-{k}"] for k in ("cast", "teak", "madder", "ochre") if f"house-{k}" in t})
        f.write_text(json.dumps(t, indent=1), encoding="utf-8")


if __name__ == "__main__":
    draw(sys.argv[1], sys.argv[2:])
