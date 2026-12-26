"""Few skins: eight metals for the leaves, their bright edges, and four quiet ones for all the rest."""
import json
from pathlib import Path

import numpy as np

from form import BELLS
from paint import F0, V, Area, flat, mix, save, smooth

ME = "crown"
TILE = 2.1
# bright metal, its old skin, roughness bright and old, where the old skin begins, how strongly it is beaten
METAL = dict(
    copper=(V(.90, .50, .36), V(.36, .135, .070), .24, .42, (.40, .74), .34),
    bronze=(V(.74, .50, .28), V(.27, .150, .070), .24, .44, (.38, .74), .22),
    brass=(V(.88, .68, .34), V(.42, .270, .100), .20, .38, (.46, .82), .28),
    thread=(V(.93, .74, .40), V(.62, .420, .180), .26, .38, (.44, .84), .10),
    iron=(V(.20, .185, .175), V(.060, .042, .034), .34, .56, (.34, .70), .40),
    bidri=(V(.050, .048, .052), V(.020, .019, .021), .26, .42, (.36, .74), .08),
    silver=(V(.86, .85, .82), V(.34, .315, .280), .20, .36, (.48, .84), .24),
    gold=(V(.98, .74, .33), V(.66, .420, .140), .20, .32, (.50, .88), .18))
RIM = dict(copper=V(.955, .66, .55), bronze=V(.85, .64, .41), brass=V(.92, .77, .43), thread=V(.97, .82, .52), iron=V(.60, .58, .56), bidri=V(.95, .93, .89), silver=V(.965, .95, .915), gold=V(1, .79, .38))


def leaf(me, t, n=1536):
    A = Area(n, n, TILE / n)
    new, old, r0, r1, at, beat = METAL[me]
    m = A.stain(TILE, 0, (.17 * len(me), .31))
    f = A.stain(TILE / 5, 0, (.5, .1))
    w = np.clip(smooth(*at, m[..., 1]) * .85 + .22 * (f[..., 0] - .5), 0, 1)
    save(ME, me, mix(new, old, w), r0 + (r1 - r0) * w, 1 if me != "bidri" else .55, A.slope("beat", TILE / 2, beat) + A.slope("rub", TILE / 3, .7), (TILE, TILE), t)


def draw():
    t = {}
    for me in METAL:
        leaf(me, t)
        flat(ME, "rim-" + me, RIM[me], t, rough=.20, metal=1)
    n = 1024
    A = Area(n, n, 2.4 / n)
    m, f = A.stain(2.4, 0, (.4, .1)), A.stain(.3, 0, (.3, .7))
    save(ME, "floor", mix(V(.040, .034, .031), V(.075, .058, .046), m[..., 1]), .30 + .22 * f[..., 0], .75, A.slope("beat", 1.2, .10) + A.slope("rub", .6, .8), (2.4, 2.4), t)
    save(ME, "calyx", mix(V(.30, .19, .105), V(.105, .072, .046), smooth(.3, .75, m[..., 1])), .34 + .2 * f[..., 0], 1, A.slope("beat", .6, .30) + A.slope("rub", .6, .8), (2.4, 2.4), t)
    save(ME, "dark", mix(V(.030, .026, .024), V(.052, .042, .036), m[..., 1]), .34 + .14 * f[..., 0], .6, A.slope("rub", .6, 1.0), (2.4, 2.4), t)
    save(ME, "sand", mix(V(.50, .36, .23), V(.38, .26, .16), f[..., 0]), .95, 0, A.slope("rub", .3, 4.0), (2.4, 2.4), t)
    save(ME, "door", mix(V(.62, .42, .20), V(.25, .150, .070), smooth(.3, .8, m[..., 1])), .28 + .18 * f[..., 0], 1, A.slope("beat", .6, .34), (2.4, 2.4), t)
    flat(ME, "line", F0["brass"], t, rough=.24, metal=1)
    # stand-ins of the outside, for the drawings only
    flat(ME, "shell", (.42, .26, .14), t, rough=.42, metal=1)
    flat(ME, "ringgold", (.86, .60, .28), t, rough=.30, metal=1)
    flat(ME, "ringsign", (.16, .090, .045), t, rough=.42, metal=1)
