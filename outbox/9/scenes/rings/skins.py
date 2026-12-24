"""The skins of the three rings. python skins.py house [name ...]; SMALL=1 draws them at half size."""
import json
import math
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

from lib import HERE, OUT, TAU, relief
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

@skin("house")
def house_lime(name):
    """Ochre lime, laid by hand: the sweep of four fingers, fan by fan, half worn away."""
    C = cloth(2.4, 2.4, .0015, 3)
    c, q, H, (big, mid, fine, tiny) = earth(C, (.30, .150, .050), (.47, .262, .098), (.62, .385, .165), (.62, .88), seed=1)
    X, Y = plane(C)
    p = .40
    S = np.zeros_like(H)
    got = np.zeros(H.shape, bool)
    for j in range(0, 14):
        y0 = j * p / 2
        for _ in (0,):
            u = ((X / p + .5 * (j % 2)) % 1 - .5) * p
            v = (Y - y0 + 1.2) % 2.4 - 1.2
            rho = np.hypot(u, v)
            on = (rho < p * .56) & (v > -p * .02) & ~got
            S = np.where(on, np.cos(rho / .0225 * TAU) * smooth(.05, .09, rho) * smooth(p * .56, p * .50, rho), S)
            got |= on
    left = ramp(mid[..., 0] * .5 + big[..., 1] * .5, .32, .62)
    H = H + gaussian_filter(S, 1.2) * .00085 * left
    c = c * (1 - .10 * (S < -.3) * left)[..., None]
    crack = ramp(np.abs(big[..., 1] - .5), .006, 0) * ramp(mid[..., 1], .45, .75)
    H = H - crack * .0012
    c = c * (1 - .55 * crack)[..., None]
    keep(name, (c, q, None, C.grad(H), np.ones_like(q)), (2.4, 2.4))


@skin("house")
def house_roof(name):
    """The same lime under the ceiling, smoked by the lamps, without the fingers."""
    C = cloth(2.4, 2.4, .0024, 5)
    c, q, H, (big, mid, fine, tiny) = earth(C, (.20, .095, .034), (.37, .195, .073), (.50, .29, .12), (.70, .92), seed=4)
    soot = ramp(big[..., 1] * .6 + mid[..., 0] * .4, .52, .95) * .55
    c = mix(soot, c, V(.055, .033, .020))
    keep(name, (c.astype(np.float32), q, None, C.grad(H), np.ones_like(q)), (2.4, 2.4))


@skin("house")
def house_floor(name):
    """Beaten earth, oiled and rubbed until it shines, darker where one walks."""
    C = cloth(2.4, 2.4, .0015, 7)
    c, q, H, (big, mid, fine, tiny) = earth(C, (.085, .034, .018), (.165, .066, .032), (.25, .115, .056), (.20, .46), wave=.0035, seed=2)
    sr, _ = C.slope("rub", .5, .06)
    sb, h = C.slope("beat", 2.4, .035)
    spot = ramp(tiny[..., 0] * .5 + fine[..., 1] * .5, .74, .90)
    c = mix(spot * .5, c, V(.36, .20, .10))
    crack = ramp(np.abs(big[..., 0] - mid[..., 0] * .3 - .35), .004, 0) * ramp(mid[..., 1], .5, .8)
    keep(name, (c * (1 - .6 * crack)[..., None], np.clip(q + crack * .4, 0, 1), None, C.grad(H - crack * .001) * .7 + sr + sb, np.ones_like(q)), (2.4, 2.4))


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
    a = metal(C, "post")
    keep(name, patina(C, a, None, .34, seed=2), (1.6, 1.6))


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
    keep(name, patina(C, a, None, .30, seed=5, green=(.075, .19, .14)), (1.2, .60))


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
    keep(name, patina(C, metal(C, "sun"), None, .16, seed=9), (1.6, 1.6))


@skin("house")
def house_hearth(name):
    """Iron plate behind a fire: soot, scale, a little rust."""
    C = cloth(1.6, 1.6, .0020, 21)
    c, q, m, s, hollow = metal(C, "iron")
    big, mid, fine = C.read("stain", 1.6, (0, 1), (.2, .5)), C.read("stain", .5, (0, 1), (.1, .3)), C.read("stain", .16, (0, 1), (.8, .3))
    soot = ramp(big[..., 0] * .5 + mid[..., 1] * .5, .25, .65)
    c = mix(soot * .92, c, V(.012, .010, .009))
    rust = ramp(mid[..., 0] * .6 + fine[..., 0] * .4, .60, .85) * .7
    c = mix(rust, c, V(.13, .043, .017))
    keep(name, (c.astype(np.float32), np.clip(q + .35 * soot + .3 * rust, 0, .95), np.clip(m * (1 - soot * .85) * (1 - rust), 0, 1), s, hollow), (1.6, 1.6))


@skin("house")
def house_ember(name):
    """Charcoal, grey on top, glowing in the gaps."""
    w = .8
    C = cloth(w, w, .0012, 23)
    X, Y = plane(C)
    rng = np.random.default_rng(6)
    n = 260
    c = rng.uniform(0, w, (n, 2))
    from scipy.spatial import cKDTree
    tree = cKDTree(np.concatenate([c + [i * w, j * w] for i in (-1, 0, 1) for j in (-1, 0, 1)]))
    d, i = tree.query(np.stack([X.ravel() + w / 2, Y.ravel()], 1), k=2)
    gap = ((d[:, 1] - d[:, 0]) / 2).reshape(X.shape)
    who = rng.random(n)[i[:, 0] % n].reshape(X.shape)
    H = (.022 * np.sqrt(np.clip(gap / .022, 0, 1)) + .010 * who).astype(np.float32)
    fine = C.read("stain", .2, (0, 1), (.3, .3))
    ash = ramp(H + fine[..., 0] * .012, .020, .036)
    col = mix(ash, V(.020, .016, .014), V(.30, .27, .245))
    hot = np.clip(smooth(.012, .001, gap) + .55 * (who > .62) * smooth(.018, .004, gap) + .10 * fine[..., 1], 0, 1)
    keep(name, (col.astype(np.float32), np.full(X.shape, .92, np.float32), None, C.grad(gaussian_filter(H, 1.5)), np.ones(X.shape, np.float32)), (w, w), glow=(hot.astype(np.float32), (14.0, 3.6, .52)))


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
    keep(name, (c.astype(np.float32), np.clip(r + k * .6, 0, .95), m * (1 - k), s, o), (w, h), glow=(g.astype(np.float32), (.075, .150, .290)))


def draw(where, names=()):
    base.make()
    for n, f in SETS[where].items():
        if not names or any(q in n for q in names):
            f(n)


if __name__ == "__main__":
    draw(sys.argv[1], sys.argv[2:])
