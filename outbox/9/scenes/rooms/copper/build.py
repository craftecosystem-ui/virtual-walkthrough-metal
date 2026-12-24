import math

import numpy as np

from form import WORKS
from hall import Hall
from paint import V, Area, F0, black, flat, mix, ring, save, smooth
from parts import TAU, cup, high, soft, stand, turned, works

H = Hall("copper", cap=6.5, n=180)
F, O, q, C = H.F, H.O, H.q, H.C


def skins():
    t = {}
    n, tile = 2048, 2.4
    A = Area(n, n, tile / n)
    m, fine = A.stain(tile, 0, (.2, .1)), A.stain(tile / 3, 0, (.5, .3))
    red = V(*F0["copper"])
    colour = mix(red * .80, red * V(.52, .36, .34), smooth(.35, .85, m[..., 1]))
    save("copper", "sheet", colour, .24 + .16 * m[..., 0] + .05 * fine[..., 0], 1, A.slope("beat", tile, 1.0) + A.slope("rub", tile / 3, .6), (tile, tile), t)
    black("copper", t, "floor")
    ring("copper", t, "ring", "copper", (.30, .16, .11))
    ring("copper", t, "stand", "copper", (.10, .055, .04), rough=(.30, .46))
    flat("copper", "lampglow", (1, .7, .4), t, glow=(12, 8, 4.4))


def shapes():
    for k in range(4):
        a = TAU / 4 * k
        H.wall("wall", "sheet", a, a + TAU / 4, F.lip, F.y1, 26, 44, chart=f"wall{k}")
    for k in range(2):
        H.cap("cap", "sheet", math.pi * k, math.pi * (k + 1), F.y1, 48, 34, chart="cap", at=(8, 8))
    H.lip("sheet", "ring")
    H.floor("floor", 9)
    tops = {}
    for s in F.stands:
        spot = int(s["id"].split("-")[-1])
        w = WORKS["copper"].get(spot)
        h = high(w) if w else 1.05
        R = .42 if spot == 1 else min(.43, max(.205, .5 * math.hypot(w["width"], w["depth"]) * 1.08 + .05)) if w else .26
        to = math.atan2(s["x"] - C[0], -(s["z"] - C[2])) if spot > 1 else 0
        stand(q, s["x"], s["z"], R, h, spot % 3, None, (), to, "stand", "ring", "stand", 48)
        tops[spot] = h
    for i in range(24):
        a = (i + .5) * TAU / 24
        p = H.at(a, 10.3)
        H.flames.append(cup(q, p[0], .003, p[2], "ring", 1.2))
        o = H.at(a, 10.9)
        H.light("wash", "AREA", H.at(a, 10.55, .03), 60, (1, .84, .66), size=(2.4, .10), to=o + [0, 4, 0], spread=130)
    H.light("lantern", "POINT", (C[0], 8.4, C[2]), 700, (1, .87, .70), size=.4, dark=True)
    near = [("wall", .012), ("cap", .012), ("floor", .002), ("stands", .0016), ("lip", .003), ("outer", .02), ("cups", .0022)]
    far = [("wall", .06), ("cap", .06), ("outer", .03), ("stands", .010), ("lip", .01)]
    dense = [("floor", 40), ("stands", 40), ("wall", 21), ("cap", 16), ("cups", 26), ("outer", 7)]
    H.finish(works(F, tops), dict(tops=tops), near, far, dense, skip=("cups",), export=True)


if __name__ == "__main__":
    skins()
    shapes()
