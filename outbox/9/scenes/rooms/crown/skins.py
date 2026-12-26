"""The eight worked metals of the leaves (work.py), their bright edges, and quiet skins for all the rest."""
import numpy as np

import work
from paint import F0, V, Area, flat, mix, save

ME = "crown"
RIM = dict(copper=V(.955, .66, .55), bronze=V(.85, .64, .41), brass=V(.92, .77, .43), thread=V(.65, .55, .35), iron=V(.40, .39, .375), bidri=V(.95, .93, .89), silver=V(.965, .95, .915), gold=V(1, .79, .38))


def draw():
    t = {}
    for f in work.ALL:
        f(t)
    for me in RIM:
        flat(ME, "rim-" + me, RIM[me], t, rough=.36, metal=.45)
    n = 1024
    A = Area(n, n, 2.4 / n)
    m, f = A.stain(2.4, 0, (.4, .1)), A.stain(.3, 0, (.3, .7))
    save(ME, "floor", mix(V(.050, .040, .034), V(.074, .058, .046), m[..., 1]), .11 + .10 * f[..., 0], .5, A.slope("beat", 1.2, .035) + A.slope("rub", .6, .25), (2.4, 2.4), t)
    save(ME, "calyx", mix(V(.27, .165, .090), V(.21, .130, .074), m[..., 1]), .34 + .2 * f[..., 0], 1, A.slope("beat", .6, .30) + A.slope("rub", .6, .8), (2.4, 2.4), t)
    save(ME, "dark", mix(V(.030, .026, .024), V(.052, .042, .036), m[..., 1]), .34 + .14 * f[..., 0], .6, A.slope("rub", .6, 1.0), (2.4, 2.4), t)
    save(ME, "sand", mix(V(.72, .54, .35), V(.58, .42, .26), f[..., 0]), .95, 0, A.slope("rub", .3, 4.0), (2.4, 2.4), t)
    save(ME, "door", mix(V(.62, .42, .20), V(.46, .290, .135), m[..., 1]), .28 + .18 * f[..., 0], 1, A.slope("beat", .6, .34), (2.4, 2.4), t)
    flat(ME, "line", F0["brass"], t, rough=.24, metal=1)
    # what moves is a mesh of its own: the same pictures under its own name
    t |= {"tray": t["sand"], "trayrim": t["line"], "trayband": t["floor"], **{f"door-{a}-{b}": t["door"] for a in ("north", "south") for b in ("left", "right")}}
    # stand-ins of the outside, for the drawings only
    flat(ME, "shell", (.42, .26, .14), t, rough=.42, metal=1)
    flat(ME, "ringgold", (.86, .60, .28), t, rough=.30, metal=1)
    flat(ME, "ringsign", (.16, .090, .045), t, rough=.42, metal=1)
