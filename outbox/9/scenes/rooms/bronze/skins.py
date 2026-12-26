"""Cast bronze, dark brown to black: rubbed on a few ridges, green only where water stood."""
import os

import numpy as np
from scipy.ndimage import zoom

from paint import V, Area, flat, mix, ring, save, smooth, wide

ME = "bronze"
WIDE_, LONG = 3.2, 3.2                                    # metres across and down; the rubbed ridge lies in the middle
GREEN_WIDE, DRIP = 6.4, 2.7                                # the skin with green: metres across, height of the joint in it
SMALL = int(os.environ.get("SMALL", 1))
DARK, BROWN, WARM = V(.075, .047, .031), V(.170, .103, .062), V(.275, .167, .094)
BARE = V(.80, .55, .29)
GREEN, PALE = V(.044, .067, .048), V(.092, .124, .094)


def even(a):
    return np.clip(a * .22 + .5, 0, 1).astype(np.float32)


def cast(h, w, px, seed, lump=.0008):
    """The skin that the mould leaves: the grain of the clay, soft swells, here and there a pit."""
    grain = wide(h, w, px, .02, .0026, .35, seed, wrap=True)
    swell = wide(h, w, px, .60, .045, 1.35, seed + 1, wrap=True)
    pit = smooth(2.7, 3.4, wide(h, w, px, .016, .005, .1, seed + 2, wrap=True))
    return grain * .00026 + swell * lump - pit * .0016, pit, even(grain)


def verdigris(h, w, px, x, y, seed):
    """Calm fields of green: closed in the hollow (x = 0), thinning out in streaks, and running down from the joint above."""
    off = np.minimum(x, 1 - x) * w * px                   # metres from the hollow
    line = lambda s: even(wide(h, 8, px, 3.2, .9, 1.9, s, wrap=True)[:, :1])
    reach = .50 + .60 * smooth(.05, .95, np.where(x < .5, line(seed), line(seed + 7)))
    soft_ = even(wide(h, w, px, .30, .02, 1.2, seed + 1, wrap=True))
    streak = even(zoom(wide(h // 8, w, px, .16, .010, .9, seed + 5, wrap=True), (8, 1), order=1, mode="grid-wrap", grid_mode=True)[:h])
    film = .42 * smooth(2.9, .7, off / reach + .5 * (soft_ - .5) + .35 * (streak - .5))    # and a thin film far beyond, so that no bare metal ends hard at it
    field = smooth(1.30, .10, off / reach + (.75 * (streak - .5) + .25 * (soft_ - .5)) * smooth(.1, .6, off / reach))
    below = np.mod(DRIP - y, LONG)                        # metres under the joint
    sway = (np.arange(w)[None] + (wide(h, w, px, 1.2, .25, 1.6, seed + 4, wrap=True) * .035 / px).astype(int)) % w
    way = even(wide(8, w, px, .9, .07, 1.0, seed + 2, wrap=True)[0])[sway]                # broad soft tongues that waver, no lines
    long = np.repeat(even(wide(8, w, px, .8, .05, 1.0, seed + 3, wrap=True)[1:2]), h, 0)
    run = smooth(.46, .92, way + .16 * (soft_ - .5)) * smooth(1.0, .0, below / (.25 + 1.5 * long ** 1.5)) * smooth(0, .03, below) * smooth(1.9, .9, off)
    return np.clip(np.maximum(np.maximum(field, .85 * run), film), 0, 1), soft_


def cloth(t, name, seed, tone, rub=0, green=False):
    across = GREEN_WIDE if green else WIDE_
    w = (3200 if green else 2048) // SMALL
    px = across / w
    h = round(LONG / px)
    x = ((np.arange(w) + .5) / w)[None].astype(np.float32)
    y = ((np.arange(h) + .5) * px)[:, None].astype(np.float32)
    high, pit, grain = cast(h, w, px, seed)
    big = even(wide(h, w, px, 2.4, .45, 1.8, seed + 5, wrap=True))
    c = mix(DARK * tone, BROWN * tone, .30 + .55 * smooth(.05, .95, big) + .10 * (grain - .5))
    worn = np.float32(0)
    if rub:                                               # long soft wear along the ridge, no edge to it
        off = np.abs(x - .5) * across
        lines = np.repeat(wide(8, w, px, .05, .0028, .1, seed + 8, wrap=True)[:1], h, 0)
        worn = (.62 * np.exp(-(off / (.07 + .09 * big)) ** 2) + .38 * np.exp(-(off / (.22 + .30 * big)) ** 2)) * (.35 + .65 * smooth(.1, .8, big)) * rub * (.90 + .20 * (grain - .5))
        c = mix(c, mix(WARM, BARE, smooth(.15, .85, worn)), smooth(0, .55, worn))
        high = high + lines * .00012 * worn
    wet = np.float32(0)
    if green:
        wet, soft_ = verdigris(h, w, px, x, y, seed + 30)
        c = mix(c, mix(GREEN, PALE, .25 + .55 * soft_), wet * .86)
        high = high + wet * (.0004 + .00025 * grain)
        print(name, "green on", round(float(np.mean(wet > .5)) * 100, 1), "% of the skin")
    A = Area(w, h, px)
    save(ME, name, c, np.clip(.38 - .13 * worn + .05 * (grain - .5) + .06 * (big - .5) + .27 * wet + .10 * pit, .2, .9), np.clip(.94 + .06 * worn - .84 * wet - .3 * pit, 0, 1), A.relief(high, True), (across, LONG), t)


def sheet(t, name, seed, tone, tile=2.4, n=2048, worn=.0, green=.0, rough=.46, lump=.0011, saw=0.0, cloud=1.0, fine=1.0):
    n //= SMALL
    px = tile / n
    high, pit, grain = cast(n, n, px, seed, lump)
    big = even(wide(n, n, px, tile / 1.5 * fine, tile / 6 * fine, 1.8, seed + 5, wrap=True))
    c = mix(DARK * tone, BROWN * tone, .575 + .55 * cloud * (smooth(.05, .95, big) - .5) + .10 * (grain - .5))
    b = np.clip(worn * (.75 + .5 * (big - .5)), 0, 1)
    c = mix(c, BARE, b)
    wet = smooth(.55, .95, big) * green
    c = mix(c, GREEN, wet)
    if saw:
        high = high * .4 + np.repeat(wide(n, 8, px, .03, .0022, .1, seed + 9, wrap=True)[:, :1], n, 1) * saw
    save(ME, name, c, np.clip(rough - .15 * b + .05 * (grain - .5) + .06 * (big - .5) + .2 * wet + .1 * pit, .2, .9), np.clip(.94 - .8 * wet - .3 * pit, 0, 1), Area(n, n, px).relief(high, True), (tile, tile), t)


def floor(t, tile=4.0, n=3072):
    n //= SMALL
    px = tile / n
    big, mid = even(wide(n, n, px, 2.6, .3, 1.2, 81, wrap=True)), even(wide(n, n, px, .4, .02, 1.0, 82, wrap=True))
    fine = wide(n, n, px, .03, .004, .5, 83, wrap=True)
    c = mix(V(.016, .015, .015), V(.034, .030, .028), .8 * smooth(.1, .9, big) + .2 * mid)
    save(ME, "floor", c, .12 + .07 * mid, 0, Area(n, n, px).relief(fine * .000015, True), (tile, tile), t, f0=.05)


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
    cloth(t, "cloth0", 100, 1.0)
    cloth(t, "cloth1", 120, .84)
    cloth(t, "clothn", 120, .84)                          # the calm field behind the Nataraja, by itself: his shadow is measured on it
    cloth(t, "clothr", 200, 1.05, rub=.40)
    cloth(t, "clothv", 240, .94, green=True)
    sheet(t, "wall", 320, .72, 3.2, 2048, rough=.56, lump=.0005, cloud=.28, fine=.3)
    sheet(t, "base", 340, .95, 1.2, 1024, rough=.46)
    sheet(t, "riser", 300, .80, 1.2, 1024, rough=.58, lump=.0022)
    sheet(t, "sawn", 310, 1.0, .8, 1024, worn=.05, rough=.48, lump=.0002, saw=.00007)
    sheet(t, "band", 315, 1.5, 1.2, 1024, worn=.62, rough=.40, lump=.0004)
    sheet(t, "seam", 380, .85, .6, 512, worn=.04, rough=.46)
    sheet(t, "lip", 440, 1.7, .8, 1024, worn=.38, rough=.42)
    sheet(t, "verd", 420, .8, .8, 512, green=1.3, rough=.62)
    ring(ME, t, "hem", (.050, .032, .020), (.024, .015, .010), .8, 512, (.60, .75))
    ring(ME, t, "edge", (.86, .60, .33), (.20, .105, .050), .8, 1024 // SMALL, (.26, .42), (.38, .80))
    ring(ME, t, "line", (.90, .66, .38), (.52, .33, .17), .8, 512, (.24, .36))
    ring(ME, t, "ring", (.34, .20, .10), (.075, .042, .024), .8, 512, (.34, .48))
    flat(ME, "iron", (.018, .014, .012), t, rough=.55, metal=.6)
    flat(ME, "lampglow", (1, .8, .6), t, glow=(4, 3.1, 2.1))
    floor(t)
    fence(t)
