"""Cast bronze, dark brown to black: rubbed on a few ridges, green only where water stood."""
import os

import numpy as np

from paint import V, Area, flat, mix, ring, save, smooth, wide

ME = "bronze"
WIDE_, LONG = 3.2, 3.2                                    # metres across and down; the rubbed ridge lies in the middle
SMALL = int(os.environ.get("SMALL", 1))
DARK, BROWN, WARM = V(.075, .047, .031), V(.170, .103, .062), V(.275, .167, .094)
BARE, GREEN, PALE = V(.80, .55, .29), V(.050, .125, .095), V(.150, .260, .205)


def even(a):
    return np.clip(a * .22 + .5, 0, 1).astype(np.float32)


def cast(h, w, px, seed):
    """The skin that the mould leaves: grain of the clay, small pits, and the strokes of the file over it."""
    grain = wide(h, w, px, .05, .0032, .55, seed, wrap=True)
    lump = wide(h, w, px, .60, .05, 1.2, seed + 1, wrap=True)
    pit = smooth(1.75, 2.6, wide(h, w, px, .02, .006, .2, seed + 2, wrap=True)) * smooth(-.2, 1.0, wide(h, w, px, .8, .1, 1, seed + 3, wrap=True))
    return grain * .00036 + lump * .0011 - pit * .0022, pit


def cloth(t, name, seed, rub, tone):
    w = 2048 // SMALL
    px = WIDE_ / w
    h = round(LONG / px)
    x = ((np.arange(w) + .5) / w)[None].astype(np.float32)
    high, pit = cast(h, w, px, seed)
    big, mid = even(wide(h, w, px, 2.4, .25, 1.2, seed + 5, wrap=True)), even(wide(h, w, px, .5, .03, 1.1, seed + 6, wrap=True))
    off = np.abs(x - .5) * WIDE_                            # metres from the ridge
    ridge_ = 1 - np.clip(off / 1.2, 0, 1) if rub else .5
    c = mix(DARK * tone, BROWN * tone, smooth(.12, .95, .62 * big + .38 * mid + .22 * (ridge_ - .5)))
    c = mix(c, WARM * tone, smooth(.62, .95, mid) * smooth(.35, .9, ridge_) * .55)
    worn = np.exp(-(off / (.10 + .12 * big)) ** 2) * smooth(.15, .75, mid + .35 * big) * rub if rub else smooth(.74, .98, mid) * .12
    c = mix(c, BARE, worn * (.55 + .45 * mid))
    lines = wide(h, w, px, .5, .004, .1, seed + 8, wrap=True) if SMALL > 9 else np.repeat(wide(8, w, px, .05, .0028, .1, seed + 8, wrap=True)[:1], h, 0)
    high = high + lines * .00016 * worn
    A = Area(w, h, px)
    save(ME, name, c, np.clip(.47 - .20 * worn + .14 * (mid - .5) + .12 * pit, .2, .9), np.clip(.92 + .08 * worn - .3 * pit, 0, 1), A.relief(high, True), (WIDE_, LONG), t)


def sheet(t, name, seed, tone, tile=2.4, n=2048, worn=.0, green=.35, rough=.46):
    n //= SMALL
    px = tile / n
    high, pit = cast(n, n, px, seed)
    big, mid = even(wide(n, n, px, tile / 1.5, .25, 1.2, seed + 5, wrap=True)), even(wide(n, n, px, .5, .03, 1.1, seed + 6, wrap=True))
    c = mix(DARK * tone, BROWN * tone, .2 + .6 * smooth(.05, .98, .55 * big + .45 * mid))
    b = smooth(.60, .92, mid) * worn
    c = mix(c, BARE, b)
    wet = smooth(.66, .86, .6 * big + .4 * mid) * green
    c = mix(c, GREEN, wet)
    save(ME, name, c, np.clip(rough - .18 * b + .14 * (mid - .5) + .2 * wet + .1 * pit, .2, .9), np.clip(.92 - .75 * wet - .3 * pit, 0, 1), Area(n, n, px).relief(high, True), (tile, tile), t)


def floor(t, tile=4.0, n=3072):
    n //= SMALL
    px = tile / n
    big, mid = even(wide(n, n, px, 2.6, .3, 1.2, 81, wrap=True)), even(wide(n, n, px, .4, .02, 1.0, 82, wrap=True))
    fine = wide(n, n, px, .03, .004, .5, 83, wrap=True)
    c = mix(V(.040, .033, .029), V(.064, .051, .043), .6 * big + .4 * mid)
    save(ME, "floor", c, .30 + .10 * mid, 0, Area(n, n, px).relief(fine * .00006, True), (tile, tile), t, f0=.05)


def fence(t, w=512, h=1024):
    """The panel of the rail: plain cast bars that lean like the folds."""
    w, h = w // SMALL, h // SMALL
    px = .40 / w
    X, Y = Area(w, h, px).uv()
    d = np.abs(np.mod(X + .10 * np.sin(np.pi * Y / .8) , .10) - .05) - .009
    m = Area(w, h, px).stain(.4, 0, (.1, .6))
    save(ME, "fence", mix(BROWN, WARM, m[..., 1]), .42, 1, np.stack(np.gradient(np.clip(-d, 0, .006), px)[::-1], -1) * .5, (.40, .80), t, cut=smooth(0, .0012, -d))


def paint():
    t = {}
    for k, tone in enumerate((1.0, .80)):
        cloth(t, f"cloth{k}", 100 + 20 * k, 0, tone)
    cloth(t, "clothr", 200, .85, 1.12)
    sheet(t, "drawn", 300, 1.15, 1.6, 2048, .10, .25)
    sheet(t, "wall", 320, .72, 3.2, 2048, 0, .22, .56)
    sheet(t, "base", 340, 1.05, 1.2, 1024, .10, 0, .50)
    sheet(t, "patch", 360, 1.75, .8, 1024, .18, .1, .40)
    sheet(t, "seam", 380, 1.45, .6, 512, .30, .30, .48)
    ring(ME, t, "hem", (.050, .032, .020), (.024, .015, .010), .8, 512, (.60, .75))
    sheet(t, "lip", 440, 1.7, .8, 1024, .55, .15, .42)
    sheet(t, "verd", 420, .8, .8, 512, 0, 1.6, .62)
    ring(ME, t, "edge", (.86, .60, .33), (.20, .105, .050), .8, 1024 // SMALL, (.26, .42), (.38, .80))
    ring(ME, t, "line", (.90, .66, .38), (.52, .33, .17), .8, 512, (.24, .36))
    ring(ME, t, "ring", (.34, .20, .10), (.075, .042, .024), .8, 512, (.34, .48))
    flat(ME, "iron", (.018, .014, .012), t, rough=.55, metal=.6)
    flat(ME, "lampglow", (1, .8, .6), t, glow=(6, 4.6, 3.1))
    floor(t)
    fence(t)
