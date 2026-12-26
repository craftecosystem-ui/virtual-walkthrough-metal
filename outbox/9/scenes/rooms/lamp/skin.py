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


BRASS, POLISH, HOLLOW = V(.560, .350, .125), V(.720, .475, .190), V(.120, .062, .024)
BLACK, GREEN, DEEP, BROWN = V(.012, .008, .006), V(.052, .150, .122), V(.026, .084, .070), V(.130, .086, .052)


def satin(t):
    """Cast brass, turned and rubbed: swells too long to be seen as spots, and the fine lines of the cloth."""
    return (.0016 * (gaussian_filter(t.noise(1.3, 1, 1, 1), .10 / t.px, mode="wrap") - .5) + t.rub(2, "x", .00002)).astype(np.float32)


def vessel(q):
    """Inside of the vessel: one even brass, darker towards the oil, one level line where the oil once stood. The spouts are polished by the hands that filled them."""
    for name, base, foot, rough in (("l-bowl", BRASS, 1.25, .30), ("l-spout", POLISH, .75, .26)):
        t = Tile(3.8, 3.8, .0019, 71)
        soft = t.noise(1.6, 2, 1, 1) - .5
        up = smooth(.0, foot, t.y) * smooth(3.8, 3.6, t.y)
        c = mix(np.broadcast_to(HOLLOW, (t.H, t.W, 3)), base, .10 + .90 * up)
        r = rough + .05 * (1 - up) + .02 * soft
        d = t.y - .34
        c = mix(c, BLACK, .55 * smooth(.006, -.006, d) + .30 * np.exp(-(d / .005) ** 2))
        save("lamp", name, t, c * (1 + .05 * soft)[..., None], np.clip(r, .24, .37), np.ones_like(r), satin(t), q)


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
            d = np.abs(x) / (.30 + .42 * np.clip(y, 0, 1) ** .7) + .30 * (t.noise(.45, 2) - .5) + .10 * (t.noise(.03, 3) - .5)
            on = smooth(1.35, .50, d)
            c, r = mix(c, V(.006, .005, .005), on * .985), r + (.80 - r) * on  # as a metal, or it is grey under the lamps
        save("lamp", name, t, c, r, np.ones_like(r), satin(t), q)


def outside(q, name, seed, share, dim):
    """Old bronze in two calm fields, brown and green, as large as doors; the edge between them soft, the green dull like stone."""
    t = Tile(6.0, 6.0, .003, seed)
    big = gaussian_filter(t.noise(3.2, 1, 1.0, 1), .10 / t.px, mode="wrap")
    big = (big - big.mean()) / big.std()
    mid, fine = t.noise(.9, 2, 1, 1) - .5, t.noise(.03, 3) - .5
    edge = float(np.quantile(big, 1 - share))
    g = smooth(edge - .28, edge + .28, big + .25 * mid)
    c = mix(np.broadcast_to(BROWN, (t.H, t.W, 3)), DEEP + (GREEN - DEEP) * smooth(edge, edge + 1.6, big)[..., None], g)
    save("lamp", name, t, c * (dim * (1 + .10 * fine + .12 * mid))[..., None], .40 + .22 * g + .05 * fine, .88 - .78 * g, (.0010 * (t.noise(.8, 5, 1, 1) - .5) + .00012 * fine * g).astype(np.float32), q)


def blows(t, size, deep, seed):
    """Small shallow blows in rows, as a smith sets them round a dish."""
    ny = 2 * round(t.h / size / .866 / 2)
    nx = round(t.w / size)
    rng = np.random.default_rng(seed)
    i, j = np.meshgrid(np.arange(nx), np.arange(ny))
    c = np.stack([(i + .5 * (j % 2) + .25 + rng.normal(0, .055, i.shape)) * t.w / nx, (j + .5 + rng.normal(0, .055, i.shape)) * t.h / ny], -1).reshape(-1, 2) % [t.w, t.h]
    d, k = cKDTree(c, boxsize=[t.w, t.h]).query(np.stack([t.x.ravel(), t.y.ravel()], 1), k=1, workers=1)
    h = deep * (d / (size * .55)) ** 2 * rng.uniform(.8, 1.2, len(c))[k]
    return gaussian_filter(h.reshape(t.H, t.W).astype(np.float32), size * .07 / t.px, mode="wrap")


def vault(q):
    t = Tile(2.8, 2.8, .0014, 79)
    h = blows(t, .062, .0016, 5)
    c = np.broadcast_to(V(.150, .098, .056), (t.H, t.W, 3)) * (1 + .10 * (t.noise(1.2, 2, 1, 1) - .5) - .12 * smooth(.0008, .0018, h))[..., None]
    save("lamp", "l-vault", t, c, .33 + .04 * (t.noise(.5, 3, 1, 1) - .5), np.ones_like(h), h, q)


def oil(q):
    """The floor: oil that stands still. No puddles, so that it also looks right without a mirror."""
    t = Tile(3.2, 3.2, .0016, 77)
    big = t.noise(1.3, 1, 1, 1)
    c = mix(np.broadcast_to(V(.070, .041, .022), (t.H, t.W, 3)), V(.040, .024, .014), smooth(.3, .7, big))
    h = .0005 * (t.noise(.9, 5) - .5) + .00012 * (t.noise(.25, 6) - .5)
    save("lamp", "l-floor", t, c, .16 + .05 * smooth(.35, .75, big), np.full_like(big, .6), h, q, f0=.05)


def fire(q):
    """A flame from its wick up: dim, bright, and thin at the tip."""
    t = Tile(.14, .14, .14 / 64)
    save("lamp", "l-fire", t, np.broadcast_to(V(.9, .5, .2), (t.H, t.W, 3)), .6 + 0 * t.x, 0 * t.x, 0 * t.x, q, (11, 5.0, 1.35))
    v = t.y / .14
    g = np.interp(v, [0, .08, .25, .55, .85, 1], [.05, .30, 1, .80, .34, .16])
    Image.fromarray((g * 255 + .5).astype(np.uint8)[::-1]).save(PICS("lamp") / "l-fire-glow.png")


def paint():
    q = {}
    skins.LOOK |= {"lamp-line": ((.880, .640, .330), (.560, .360, .160), (.050, .032, .018)), "lamp-rim": ((.80, .56, .28), (.30, .165, .075), (.030, .018, .011)), "lamp-dark": ((.105, .070, .048), (.045, .031, .023), (.010, .008, .007)), "lamp-night": ((.250, .160, .092), (.100, .062, .038), (.024, .016, .011)), "lamp-niche": ((.360, .205, .105), (.170, .092, .048), (.020, .013, .009))}
    vessel(q), bed(q), back(q), oil(q), vault(q), fire(q)
    outside(q, "l-wall", 74, .86, 1.15)
    outside(q, "l-inner", 75, .74, 1.1)
    hammered("lamp", "l-rim", "lamp-rim", q, 1.0, .032, .00012, px=.0009, seed=76, old=(.62, 1.3), rough=(.24, .34, .45))
    hammered("lamp", "l-niche", "lamp-niche", q, 2.4, .055, .0007, seed=78, old=(.45, 1.3), rough=(.32, .42, .5))
    for name, look, size in (("l-dark", "lamp-dark", .024), ("l-top", "lamp-dark", .020), ("l-stand", "lamp-dark", .024), ("l-bronze", "lamp-niche", .026)):
        hammered("lamp", name, look, q, .9, size, .00030, px=.0009, seed=80, old=(.3, .95), rough=(.30, .42, .52))
    hammered("lamp", "l-niche2", "lamp-line", q, 2.4, .055, .0007, seed=78, old=(.6, 1.4), rough=(.30, .36, .45))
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
