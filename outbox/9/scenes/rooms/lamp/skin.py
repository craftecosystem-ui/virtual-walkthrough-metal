"""Pictures of this room's metals: one cast brass lamp, satin, darker towards its oil, green outside, black behind the flames, rubbed bright behind the two goals."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "rings-high"))
import skins
from ring import OUT, PICS, smooth
from skins import Tile, V, flat, hammered, mix, petals, save


BRASS, POLISH, HOLLOW = V(.560, .355, .140), V(.710, .490, .225), V(.120, .062, .024)
BLACK, GREEN, DEEP, BROWN = V(.012, .008, .006), V(.052, .150, .122), V(.026, .084, .070), V(.130, .086, .052)


def satin(t):
    """Cast brass, turned and rubbed: swells too long to be seen as spots, and the fine lines of the cloth."""
    return (.0016 * (gaussian_filter(t.noise(1.3, 1, 1, 1), .10 / t.px, mode="wrap") - .5) + t.rub(2, "x", .000045) + .00010 * np.clip(t.noise(.35, 31) - .62, 0, 1)).astype(np.float32)


def vessel(q):
    """Inside of the vessel: planished in broad planes, darker towards the oil, one level line where the oil once stood. The spouts are polished by the hands that filled them."""
    for name, base, foot, rough, size, deep in (("l-bowl", BRASS, 1.25, .30, .27, .0016), ("l-spout", POLISH, .95, .25, .20, .0011)):
        t = Tile(3.8, 3.8, .0019, 71)
        h, who = blows(t, size, deep, 21)
        rng = np.random.default_rng(22)
        own = gaussian_filter(rng.uniform(-1, 1, who.max() + 1)[who].astype(np.float32), .006 / t.px, mode="wrap")
        ridge = h - gaussian_filter(h, size * .22 / t.px, mode="wrap")
        ridge = smooth(.8, 2.8, ridge / ridge.std())
        fine, shine = cloth(t, 4, 1.0)
        soft = t.noise(1.6, 2, 1, 1) - .5
        up = smooth(-.10, foot, t.y) * smooth(3.8, 3.6, t.y)
        c = mix(np.broadcast_to(HOLLOW, (t.H, t.W, 3)), base, .10 + .90 * up)
        c = mix(c, HOLLOW, .07 * ridge + .20 * smooth(.55, .85, t.noise(.5, 9, 1.6)) * (1 - .5 * up))
        r = rough + .06 * (1 - up) + .02 * soft + .010 * own + .015 * ridge + shine
        d = t.y - .34 - .010 * (t.noise(.6, 12) - .5)
        c = mix(c, BLACK, .50 * smooth(.010, -.010, d) + .30 * np.exp(-(d / .006) ** 2))
        save("lamp", name, t, c * (1 + .05 * soft + .018 * own)[..., None], np.clip(r, .18, .50), np.ones_like(r), h + fine, q)


def bed(q):
    t = Tile(1.6, 1.6, .0013, 72)
    save("lamp", "l-bed", t, mix(np.broadcast_to(HOLLOW, (t.H, t.W, 3)), BLACK, .45 + .2 * t.noise(.8, 2, 1, 1)), .30 + 0 * t.x, np.ones_like(t.x), satin(t), q)


def back(q):
    """The wall behind a work. Soot: a plume that a flame has drawn. Clean: rubbed by many hands, and nothing but clean."""
    for name, clean in (("l-soot", False), ("l-clean", True)):
        t = Tile(2.4, 1.6, .0012, 73 + clean)
        x, y = (t.x - 1.2) / 1.2, t.y / 1.6
        c, r = np.broadcast_to(BRASS, (t.H, t.W, 3)), .30 + 0 * x
        if clean:
            c = mix(c, POLISH * 1.08, smooth(1.25, .45, np.hypot(x / .85, (y - .45) / .75)))
            r = r - .04 * smooth(1.25, .45, np.hypot(x / .85, (y - .45) / .75))
        else:
            d = np.abs(x) / (.42 + .55 * np.clip(y, 0, 1) ** .8) + .55 * (t.noise(.40, 3) - .5) + .08 * (t.noise(.03, 3) - .5)
            on = np.exp(-1.6 * np.clip(d, 0, 9) ** 2) * np.interp(y, [0, .12, .35, 1], [.70, .96, .88, .25])  # thick above the flame, thinner and thinner upwards
            c, r = mix(c, V(.022, .013, .008), on), r + .42 * on
        save("lamp", name, t, c, r, np.ones_like(r), satin(t), q)


def outside(q, name, seed, dim):
    """Old bronze gone green, dull like stone: one calm field, deeper and lighter over metres, worn to brown in fine grains and nowhere in spots."""
    t = Tile(6.0, 6.0, .003, seed)
    big, mid, fine, grit = t.noise(3.0, 1, 1, 1), t.noise(.9, 2, 1, 1) - .5, t.noise(.035, 3) - .5, t.noise(.008, 4) - .5
    big = (big - big.min()) / np.ptp(big)
    c = DEEP + (GREEN - DEEP) * np.clip(big * 1.1 + .35 * mid, 0, 1)[..., None]
    worn = smooth(.30, .62, fine + .9 * grit + .5 * mid + .12 * (.5 - big))
    c = mix(c, BROWN, .75 * worn)
    save("lamp", name, t, c * (dim * (1 + .22 * fine + .16 * grit))[..., None], .60 - .16 * worn + .06 * fine, .10 + .6 * worn, (.0010 * (t.noise(.8, 5, 1, 1) - .5) + .00022 * (fine + .5 * grit) * (1 - worn)).astype(np.float32), q)


def niche(q):
    """The niches: the same blows, smaller, on brighter brass."""
    beaten("l-niche", Tile(2.4, 2.4, .0012, 78), V(.250, .150, .072), .12, .0010, 9, .34, q)
    beaten("l-niche2", Tile(2.4, 2.4, .0012, 78), V(.430, .290, .140), .12, .0010, 9, .32, q)


def rims(q):
    """Where hands and cloths have gone round for years: bright, full of fine scratches, dark in the few low places."""
    t = Tile(1.0, 1.0, .0008, 76)
    h, who = blows(t, .07, .00030, 11)
    fine, shine = cloth(t, 5, 1.5)
    dark = smooth(.62, .85, t.noise(.10, 7, 2.5)) * .45
    save("lamp", "l-rim", t, mix(np.broadcast_to(V(.700, .480, .220), (t.H, t.W, 3)), HOLLOW, dark), np.clip(.25 + shine + .12 * dark, .16, .55), np.ones_like(h), h + fine, q)


def blows(t, size, deep, seed, uneven=.42):
    """Blows of the hammer as a hand sets them: broad, shallow, unequal, each cutting into those before it. Height, and the number of the blow at each point."""
    ny, nx = round(t.h / size), round(t.w / size)
    rng = np.random.default_rng(seed)
    i, j = np.meshgrid(np.arange(nx), np.arange(ny))
    c = np.stack([(i + .5 * (j % 2) + .25 + rng.uniform(-uneven, uneven, i.shape)) * t.w / nx, (j + .5 + rng.uniform(-uneven, uneven, i.shape)) * t.h / ny], -1).reshape(-1, 2) % [t.w, t.h]
    d, k = cKDTree(c, boxsize=[t.w, t.h]).query(np.stack([t.x.ravel(), t.y.ravel()], 1), k=7, workers=1)
    low, wide = rng.uniform(-.55, .55, len(c)), rng.uniform(.80, 1.35, len(c))
    h = deep * ((d / (size * .55)) ** 2 / wide[k] ** 2 + low[k])
    m = h.argmin(1)
    who = np.take_along_axis(k, m[:, None], 1)[:, 0].reshape(t.H, t.W)
    return gaussian_filter(h.min(1).reshape(t.H, t.W).astype(np.float32), size * .085 / t.px, mode="wrap"), who


def cloth(t, seed, much=1.0):
    """Fine scratches of polishing, most along the work, some across it: relief and what they do to the shine."""
    a = t.rub(seed, "x", 1.0)
    b = gaussian_filter(t.noise(.004, 60 + seed, 1, 1) - .5, (.5, .02 / t.px), mode="wrap")
    b = np.clip(np.abs(b / b.std()) - 1.7, 0, 1.5)
    where = smooth(.35, .75, t.noise(.30, 61 + seed))
    return (.000035 * a - .00005 * b * where) * much, (.018 * a + .05 * b * where) * much


def beaten(name, t, colour, size, deep, seed, rough, q, dirt=.16, much=.5, tone=.022):
    """A metal under the hammer: planes, a little dirt where they meet, each plane of its own tone."""
    h, who = blows(t, size, deep, seed)
    rng = np.random.default_rng(seed + 1)
    own = gaussian_filter(rng.uniform(-1, 1, who.max() + 1)[who].astype(np.float32), .004 / t.px, mode="wrap")
    ridge = h - gaussian_filter(h, size * .22 / t.px, mode="wrap")
    ridge = smooth(.6, 2.6, ridge / ridge.std())
    fine, shine = cloth(t, 3, much)
    c = colour * (1 + tone * own + .06 * (t.noise(1.1, 2, 1, 1) - .5))[..., None]
    save("lamp", name, t, mix(c, HOLLOW * .7, dirt * ridge), np.clip(rough + .010 * own + .025 * ridge + shine, .2, .6), np.ones_like(h), h + fine, q)


def vault(q):
    beaten("l-vault", Tile(3.2, 3.2, .0016, 79), V(.150, .098, .056), .21, .0012, 5, .34, q)


def oil(q):
    """The floor: oil that stands still. No puddles, so that it also looks right without a mirror."""
    t = Tile(3.2, 3.2, .0016, 77)
    big = t.noise(1.3, 1, 1, 1)
    c = mix(np.broadcast_to(V(.070, .041, .022), (t.H, t.W, 3)), V(.040, .024, .014), smooth(.3, .7, big))
    h = .0005 * (t.noise(.9, 5) - .5) + .00012 * (t.noise(.25, 6) - .5)
    save("lamp", "l-floor", t, c, .16 + .05 * smooth(.35, .75, big), np.full_like(big, .6), h, q, f0=.05)


def fire(q):
    """The three parts of a flame, one over the other, and its blue foot. A part ends as bright as the next begins."""
    for name, colour, glow in (("l-fire", (3.0, 2.2, .50), ([0, .010, .030, .2], [.22, .55, 1, 1])), ("l-flame", (3.4, 1.98, .19), ([0, .155, .2], [1, 1, .62])), ("l-tip", (2.8, 1.05, .035), ([0, .125, .17, .188, .2], [1, .92, .52, .22, .08])), ("l-blue", (.016, .045, .17), ([0, .006, .016, .2], [.15, .5, 1, 1]))):
        t = Tile(.2, .2, .2 / 64)
        save("lamp", name, t, np.broadcast_to(V(.02, .012, .006), (t.H, t.W, 3)), .9 + 0 * t.x, 0 * t.x, 0 * t.x, q, colour)
        g = np.interp(t.y, *glow)
        Image.fromarray((g * 255 + .5).astype(np.uint8)[::-1]).save(PICS("lamp") / f"{name}-glow.png")
    t = Tile(.4, .4, .4 / 256)
    save("lamp", "l-wick", t, np.broadcast_to(V(.010, .008, .007), (t.H, t.W, 3)), .9 + 0 * t.x, 0 * t.x, .0004 * t.noise(.01, 1), q)
    save("lamp", "l-drip", t, V(.030, .017, .009) * (.7 + .6 * t.noise(.02, 2))[..., None], .20 + .25 * t.noise(.03, 3), 0 * t.x, .0005 * t.noise(.015, 1), q)


def paint():
    q = {}
    skins.LOOK |= {"lamp-line": ((.880, .640, .330), (.560, .360, .160), (.050, .032, .018)), "lamp-rim": ((.80, .56, .28), (.30, .165, .075), (.030, .018, .011)), "lamp-dark": ((.105, .070, .048), (.045, .031, .023), (.010, .008, .007)), "lamp-night": ((.250, .160, .092), (.100, .062, .038), (.024, .016, .011)), "lamp-niche": ((.360, .205, .105), (.170, .092, .048), (.020, .013, .009))}
    vessel(q), bed(q), back(q), oil(q), vault(q), fire(q)
    outside(q, "l-wall", 74, 1.15)
    outside(q, "l-inner", 75, 1.1)
    niche(q)
    rims(q)
    for name, look, size in (("l-dark", "lamp-dark", .024), ("l-top", "lamp-dark", .020), ("l-stand", "lamp-niche", .040), ("l-bronze", "lamp-niche", .026)):
        hammered("lamp", name, look, q, .9, size, .00030, px=.0009, seed=80, old=(.3, .95), rough=(.30, .42, .52))
    for name in ("l-brass", "l-line"):
        hammered("lamp", name, "lamp-line", q, .6, .020, .00005, px=.0010, seed=81, old=(.3, .9), rough=(.24, .36, .48))
    petals("lamp", "l-petals", q)
    flat("lamp", "l-lit", q, (.10, .052, .024), .60, 1, (.03, .016, .006))
    flat("lamp", "l-glow", q, (.9, .8, .7), .4, 0, (30, 20.5, 11.5))
    (OUT / "lamp").mkdir(parents=True, exist_ok=True)
    (OUT / "lamp" / "table.json").write_text(json.dumps(q, indent=1), encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        skins.TOP = int(sys.argv[1])
    paint()
