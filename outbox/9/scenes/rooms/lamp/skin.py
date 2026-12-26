"""Pictures of this room's metals: one old brass lamp, oil-dark low down, green and streaked outside, black behind the flames, rubbed clean behind the two goals."""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "rings-high"))
import skins
from ring import OUT, smooth
from skins import Tile, V, flat, hammered, mix, petals, save


def beaten(t, great=.21, small=.040, deep=.0028, fine=.00035):
    """Great soft blows that raised the vessel, and the small hammer that closed its skin."""
    a, ridge = t.beat(great, 0, deep)
    b, r2 = t.beat(small, 1, fine)
    return gaussian_filter(a, great * .10 / t.px, mode="wrap") + b, ridge, r2


def runs(t, seed, wide=.05, long=14):
    return t.noise(wide, seed, long)


BRASS, BROWN, BLACK, GREEN, PALE = V(.50, .285, .112), V(.120, .064, .028), V(.016, .011, .008), V(.034, .105, .088), V(.085, .190, .155)


def bowl(q):
    """Inside of the vessel: worn brass above, brown in clouds, one tide line of oil over the other low down."""
    t = Tile(3.2, 3.2, .0016, 71)
    h, ridge, r2 = beaten(t)
    big, mid, fine, run = t.noise(1.1, 1), t.noise(.30, 2), t.noise(.03, 3), runs(t, 4)
    old = smooth(.30, .72, .45 * big + .30 * mid + .25 * run)
    c = mix(np.broadcast_to(BRASS, (t.H, t.W, 3)), BROWN, .30 + .68 * old)
    high = smooth(.16, .02, ridge) * smooth(.62, .25, old) * .7
    c = mix(c, BRASS * 1.1, high * .18)
    r = .31 + .16 * old + .08 * (fine - .5)
    m = np.ones_like(r)
    g = smooth(.60, .86, run) * smooth(.42, .70, mid) * smooth(.9, 1.5, t.y)
    c, r, m = mix(c, GREEN * .6, g * .5), r + .16 * g, m - .4 * g
    wave = lambda s, k: k * (t.noise(.8, s) - .5) + .02 * (t.noise(.12, s + 9) - .5)
    for y, k, s in ((.62, .10, 21), (.43, .08, 22), (.27, .06, 23), (.15, .04, 24)):  # where the oil once stood
        d = t.y - y - wave(s, k)
        c = mix(c, BLACK, .34 * smooth(.004, -.010, d) * (.7 + .5 * mid))
        edge = np.exp(-(d / .006) ** 2)
        c, r = mix(c, BLACK, .60 * edge), r - .05 * smooth(.004, -.01, d)
        h = h + .00025 * edge
    low = smooth(.40, .02, t.y)
    c, r = mix(c, BLACK, .80 * low), r + (.24 - r) * .7 * low
    save("lamp", "l-bowl", t, c, r, m, h + t.rub(), q)


def bed(q):
    t = Tile(1.6, 1.6, .0013, 72)
    h, ridge, _ = beaten(t, .12, .035, .0014, .0003)
    mid, run = t.noise(.35, 2), t.noise(.08, 4)
    c = mix(np.broadcast_to(BROWN, (t.H, t.W, 3)), BLACK, smooth(.25, .75, mid) * .9)
    save("lamp", "l-bed", t, c, .30 + .22 * run, np.ones_like(h), h, q)


def back(q):
    """The wall behind a work. Soot: a plume that a flame has drawn. Clean: rubbed by many hands, and nothing but clean."""
    for name, clean in (("l-soot", False), ("l-clean", True)):
        t = Tile(2.4, 1.6, .0012, 73 + clean)
        h, ridge, _ = beaten(t, .17, .036, .0022, .00025)
        mid, fine, big = t.noise(.28, 2), t.noise(.03, 3), t.noise(.7, 5)
        x, y = (t.x - 1.2) / 1.2, t.y / 1.6
        old = .30 + .65 * smooth(.30, .75, .6 * big + .4 * mid)
        c = mix(np.broadcast_to(BRASS, (t.H, t.W, 3)), BROWN, old)
        r = .34 + .14 * old
        if clean:
            d = np.hypot(x / .62, (y - .42) / .56) + .22 * (mid - .5) + .05 * (fine - .5)
            on = smooth(1.05, .62, d)
            c = mix(c, V(.60, .370, .150) * (1 - .10 * mid)[..., None], on)
            r, h = r + (.27 + .05 * mid - r) * on, h * (1 - .45 * on)
            c = mix(c, BLACK, .45 * smooth(1.0, 1.7, d))
            m = np.ones_like(r)
        else:
            w = .30 + .42 * np.clip(y, 0, 1) ** .7  # widens as it climbs
            d = np.abs(x) / w + .55 * (mid - .5) + .14 * (fine - .5)
            on = smooth(1.35, .55, d)
            c = mix(c, V(.006, .005, .005), on * .985)
            r, m = r + (.80 - r) * on, np.ones_like(r)  # as a metal, or it is grey under the lamps
        save("lamp", name, t, c, r, m, h, q)


def outside(q, name, wide, high, seed, green, deep, dark):
    """Metal that has stood in rain: green in streaks, brown between, all of it falling into dark."""
    t = Tile(wide, high, .0016, seed)
    h, ridge, _ = beaten(t, .19, .045, .0026, .0003)
    big, mid, fine = t.noise(1.2, 1), t.noise(.26, 2), t.noise(.025, 3)
    run, thin = runs(t, 4, .10, 12), runs(t, 5, .022, 26)
    c = mix(np.broadcast_to(BROWN * .8, (t.H, t.W, 3)), BLACK, smooth(.25, .75, .5 * big + .5 * mid) * dark)
    cloud = t.noise(.55, 7, 1.6)
    g = smooth(.42, .78, .24 * run + .30 * big + .20 * mid + .26 * cloud) * green
    c = mix(c, GREEN, g)
    p = smooth(.62, .86, .6 * thin + .4 * cloud) * smooth(.40, .75, .5 * run + .5 * mid) * green
    c = mix(c, PALE, p * .45)
    c = mix(c, BLACK, .55 * smooth(.60, .86, .55 * runs(t, 6, .07, 14) + .45 * t.noise(.4, 8)))
    r = .42 + .26 * np.maximum(g, p) + .10 * (fine - .5)
    save("lamp", name, t, c * deep, r, .8 - .66 * np.maximum(g, p), h + .0002 * fine * g, q)


def oil(q):
    """The floor: oil that stands still. Cast plates lie under it and are only guessed at; no puddles, so that it also looks right without a mirror."""
    t = Tile(3.2, 3.2, .0016, 77)
    big, mid = t.noise(1.3, 1), t.noise(.30, 2)
    c = mix(np.broadcast_to(V(.085, .050, .027), (t.H, t.W, 3)), V(.036, .022, .014), smooth(.3, .7, .6 * big + .4 * mid))
    r = .15 + .10 * smooth(.35, .75, big) + .03 * (mid - .5)
    h = .0005 * (t.noise(.9, 5) - .5) + .00012 * (t.noise(.25, 6) - .5)
    save("lamp", "l-floor", t, c, r, np.full_like(r, .6), h, q, f0=.05)


def paint():
    q = {}
    skins.LOOK |= {"lamp-rim": ((.80, .56, .28), (.30, .165, .075), (.030, .018, .011)), "lamp-dark": ((.105, .070, .048), (.045, .031, .023), (.010, .008, .007)), "lamp-night": ((.250, .160, .092), (.100, .062, .038), (.024, .016, .011)), "lamp-niche": ((.360, .205, .105), (.170, .092, .048), (.020, .013, .009))}
    bowl(q), bed(q), back(q), oil(q)
    outside(q, "l-wall", 3.2, 3.2, 74, .95, 1.5, .5)
    outside(q, "l-inner", 3.2, 3.2, 75, .42, 1.6, .5)
    hammered("lamp", "l-rim", "lamp-rim", q, 1.0, .032, .00050, px=.0009, seed=76, old=(.36, .95), rough=(.24, .38, .5))
    hammered("lamp", "l-niche", "lamp-niche", q, 2.4, .070, .0009, seed=78, old=(.25, .9), rough=(.36, .48, .6), wide=.0020)
    hammered("lamp", "l-vault", "lamp-night", q, 3.2, .200, .0042, px=.0016, seed=79, old=(.15, 1.15), rough=(.34, .46, .56), wide=.0050)
    for name, look, size in (("l-dark", "lamp-dark", .024), ("l-top", "lamp-dark", .020), ("l-stand", "lamp-dark", .024), ("l-bronze", "lamp-niche", .026)):
        hammered("lamp", name, look, q, .9, size, .00030, px=.0009, seed=80, old=(.3, .95), rough=(.30, .42, .52))
    q["l-vault"]["metal"], q["l-niche"]["metal"] = .8, .85  # dull skins that hold light
    for name in ("l-brass", "l-line"):
        hammered("lamp", name, "lamp-rim", q, .6, .020, .00005, px=.0010, seed=81, old=(.3, .9), rough=(.24, .36, .48))
    petals("lamp", "l-petals", q)
    flat("lamp", "l-lit", q, (.10, .052, .024), .60, 1, (.03, .016, .006))
    flat("lamp", "l-glow", q, (.9, .8, .7), .4, 0, (30, 20.5, 11.5))
    (OUT / "lamp").mkdir(parents=True, exist_ok=True)
    (OUT / "lamp" / "table.json").write_text(json.dumps(q, indent=1), encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        skins.TOP = int(sys.argv[1])
    paint()
