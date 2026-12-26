"""Few skins: eight metals for the leaves, their bright edges, and four quiet ones for all the rest."""
import numpy as np

from paint import F0, V, Area, flat, mix, save

ME = "crown"
TILE = 2.1
# bright metal, its old skin, roughness bright and old, share of the old skin, how strongly it is beaten. An old skin throws the evening back; bare metal would only mirror the blue above
METAL = dict(
    copper=(V(.93, .55, .40), V(.62, .250, .130), .34, .50, .55, .34),
    bronze=(V(.78, .52, .29), V(.36, .185, .078), .34, .50, .62, .22),
    brass=(V(.91, .72, .34), V(.70, .455, .125), .30, .46, .50, .28),
    thread=(V(.96, .80, .50), V(.84, .620, .310), .34, .46, .50, .10),
    iron=(V(.30, .28, .265), V(.085, .062, .052), .40, .58, .80, .40),
    bidri=(V(.060, .056, .062), V(.026, .024, .028), .28, .42, .80, .08),
    silver=(V(.95, .94, .91), V(.62, .590, .545), .28, .44, .48, .24),
    gold=(V(1.0, .78, .37), V(.88, .590, .210), .28, .42, .46, .18))
RIM = dict(copper=V(.955, .66, .55), bronze=V(.85, .64, .41), brass=V(.92, .77, .43), thread=V(.97, .82, .52), iron=V(.60, .58, .56), bidri=V(.95, .93, .89), silver=V(.965, .95, .915), gold=V(1, .79, .38))


def leaf(me, t, n=1536):
    A = Area(n, n, TILE / n)
    new, old, r0, r1, much, beat = METAL[me]
    m = A.stain(TILE, 0, (.17 * len(me), .31))[..., 1]
    m = (m - m.mean()) / max(m.std(), 1e-6)
    w = np.clip(much + .035 * np.clip(m, -2, 2), 0, 1)
    save(ME, me, mix(new, old, w), r0 + (r1 - r0) * w, 1 - .95 * w, A.slope("beat", TILE / 2, beat) + A.slope("rub", TILE / 3, .7), (TILE, TILE), t)


def draw():
    t = {}
    for me in METAL:
        leaf(me, t)
        flat(ME, "rim-" + me, RIM[me], t, rough=.36, metal=.45)
    n = 1024
    A = Area(n, n, 2.4 / n)
    m, f = A.stain(2.4, 0, (.4, .1)), A.stain(.3, 0, (.3, .7))
    save(ME, "floor", mix(V(.105, .082, .066), V(.140, .108, .084), m[..., 1]), .30 + .22 * f[..., 0], .75, A.slope("beat", 1.2, .10) + A.slope("rub", .6, .8), (2.4, 2.4), t)
    save(ME, "calyx", mix(V(.27, .165, .090), V(.21, .130, .074), m[..., 1]), .34 + .2 * f[..., 0], 1, A.slope("beat", .6, .30) + A.slope("rub", .6, .8), (2.4, 2.4), t)
    save(ME, "dark", mix(V(.030, .026, .024), V(.052, .042, .036), m[..., 1]), .34 + .14 * f[..., 0], .6, A.slope("rub", .6, 1.0), (2.4, 2.4), t)
    save(ME, "sand", mix(V(.50, .36, .23), V(.38, .26, .16), f[..., 0]), .95, 0, A.slope("rub", .3, 4.0), (2.4, 2.4), t)
    save(ME, "door", mix(V(.62, .42, .20), V(.46, .290, .135), m[..., 1]), .28 + .18 * f[..., 0], 1, A.slope("beat", .6, .34), (2.4, 2.4), t)
    flat(ME, "line", F0["brass"], t, rough=.24, metal=1)
    # what moves is a mesh of its own: the same pictures under its own name
    t |= {"tray": t["sand"], "trayrim": t["line"], **{f"door-{a}-{b}": t["door"] for a in ("north", "south") for b in ("left", "right")}}
    # stand-ins of the outside, for the drawings only
    flat(ME, "shell", (.42, .26, .14), t, rough=.42, metal=1)
    flat(ME, "ringgold", (.86, .60, .28), t, rough=.30, metal=1)
    flat(ME, "ringsign", (.16, .090, .045), t, rough=.42, metal=1)
