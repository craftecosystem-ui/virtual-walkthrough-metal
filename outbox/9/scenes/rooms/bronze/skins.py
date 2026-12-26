"""Cast bronze, dark brown to black: rubbed on a few ridges, green only where water stood."""
import os

import numpy as np

from paint import V, Area, flat, mix, ring, save, smooth, wide

ME = "bronze"
FOLD, LONG = 1.6, 4.8                                     # one fold across, one picture down
SMALL = int(os.environ.get("SMALL", 1))
DARK, BROWN, WARM = V(.040, .024, .015), V(.115, .064, .034), V(.215, .118, .056)
BARE, GREEN, PALE = V(.80, .55, .29), V(.050, .125, .095), V(.150, .260, .205)


def even(a):
    return np.clip(a * .22 + .5, 0, 1).astype(np.float32)


def cast(h, w, px, seed):
    """The skin that the mould leaves: grain of the clay, small pits, and the strokes of the file over it."""
    grain = wide(h, w, px, .05, .0032, .55, seed, wrap=True)
    lump = wide(h, w, px, .60, .05, 1.2, seed + 1, wrap=True)
    pit = smooth(1.75, 2.6, wide(h, w, px, .02, .006, .2, seed + 2, wrap=True)) * smooth(-.2, 1.0, wide(h, w, px, .8, .1, 1, seed + 3, wrap=True))
    return grain * .00042 + lump * .0030 - pit * .0022, pit


def cloth(t, name, seed, rub, tone):
    w = 1792 // SMALL
    px = FOLD / w
    h = round(LONG / px)
    x = ((np.arange(w) + .5) / w)[None].astype(np.float32)
    high, pit = cast(h, w, px, seed)
    big, mid = even(wide(h, w, px, 2.4, .25, 1.2, seed + 5, wrap=True)), even(wide(h, w, px, .5, .03, 1.1, seed + 6, wrap=True))
    ridge_ = 1 - np.abs(2 * x - 1)                         # 0 in the hollow, 1 on the ridge
    c = mix(DARK * tone, BROWN * tone, smooth(.25, .85, .55 * big + .45 * mid + .22 * (ridge_ - .5)))
    c = mix(c, WARM * tone, smooth(.62, .95, mid) * smooth(.35, .9, ridge_) * .55)
    worn = smooth(.80, .97, ridge_ + .20 * (mid - .5) + .10 * (big - .5)) * rub
    c = mix(c, BARE, worn * (.55 + .45 * mid))
    wet = smooth(.24, .05, ridge_ + .30 * (big - .42)) * smooth(.45, .72, .5 * big + .5 * mid)
    c = mix(c, mix(GREEN, PALE, smooth(.5, .9, mid) * .6), wet * .85)
    lines = wide(h, w, px, .5, .004, .1, seed + 8, wrap=True) if SMALL > 9 else np.repeat(wide(8, w, px, .05, .0028, .1, seed + 8, wrap=True)[:1], h, 0)
    high = high + lines * .00016 * worn
    A = Area(w, h, px)
    save(ME, name, c, np.clip(.47 - .20 * worn + .14 * (mid - .5) + .28 * wet + .12 * pit, .2, .9), np.clip(.92 + .08 * worn - .80 * wet - .3 * pit, 0, 1), A.relief(high, True), (FOLD, LONG), t, hollow=.45 + .55 * smooth(0, .30, ridge_ + 0 * mid))


def sheet(t, name, seed, tone, tile=2.4, n=2048, worn=.0, green=.35, rough=.46):
    n //= SMALL
    px = tile / n
    high, pit = cast(n, n, px, seed)
    big, mid = even(wide(n, n, px, tile / 1.5, .25, 1.2, seed + 5, wrap=True)), even(wide(n, n, px, .5, .03, 1.1, seed + 6, wrap=True))
    c = mix(DARK * tone, BROWN * tone, smooth(.25, .85, .55 * big + .45 * mid))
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
    c = mix(V(.017, .014, .013), V(.034, .027, .023), .6 * big + .4 * mid)
    save(ME, "floor", c, .25 + .10 * mid, 0, Area(n, n, px).relief(fine * .00006, True), (tile, tile), t, f0=.05)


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
    for k, (rub, tone) in enumerate(((.10, 1.0), (.22, .82), (.12, 1.22))):
        cloth(t, f"cloth{k}", 100 + 20 * k, rub, tone)
    cloth(t, "clothr", 200, .85, 1.12)
    sheet(t, "drawn", 300, 1.15, 1.6, 2048, .10, .25)
    sheet(t, "wall", 320, .62, 3.2, 2048, 0, .22, .56)
    sheet(t, "base", 340, 1.05, 1.2, 1024, .16, 0, .38)
    sheet(t, "patch", 360, 1.75, .8, 1024, .18, .1, .40)
    sheet(t, "seam", 380, 1.45, .6, 512, .30, .30, .48)
    sheet(t, "hem", 400, .75, .8, 512, .06, .4, .52)
    ring(ME, t, "edge", (.86, .60, .33), (.20, .105, .050), .8, 1024 // SMALL, (.26, .42), (.38, .80))
    ring(ME, t, "line", (.90, .66, .38), (.52, .33, .17), .8, 512, (.24, .36))
    ring(ME, t, "ring", (.34, .20, .10), (.075, .042, .024), .8, 512, (.34, .48))
    flat(ME, "iron", (.018, .014, .012), t, rough=.55, metal=.6)
    flat(ME, "lampglow", (1, .8, .6), t, glow=(6, 4.6, 3.1))
    floor(t)
    fence(t)
