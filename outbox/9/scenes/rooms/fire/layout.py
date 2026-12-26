"""Measures of The Fire and The Ironworks. Places come from design/plan.json; here is only what the plan leaves open."""
import json
import math
import os
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
OUTBOX = HERE.parents[2]
sys.path.insert(0, os.environ.get("METAL_TOOLS") or str(HERE.parent / "tools"))
PLAN = json.loads((OUTBOX / "design/plan.json").read_text(encoding="utf-8"))
F = PLAN["floors"]["fire"]
TOP = F + 8.0
INNER, OUTER = 10.9, PLAN["lay"]["fire"]["edge"]
RAMP = PLAN["lay"]["fire"]["ramp"] - 1.4
LEVEL = [q for q in PLAN["stands"] if q["level"] == "fire"]
MACHINES = [q for q in LEVEL if q["room"] == "fire-west" and q["id"] != "fire-engine"]
MAKING = [q for q in LEVEL if q["id"].startswith("making-")]
bearing = lambda x, z: math.degrees(math.atan2(x, -z)) % 360
PLAY = [dict(name=q["name"], az=round(bearing(*q["p"]), 2), r=round(math.hypot(*q["p"]), 3)) for q in PLAN["play"]]
next(q for q in PLAY if q["name"] == "pour").update(az=40.0, r=18.6)  # the game is played at the bell; its furnaces stay at the wall
COLUMNS = (15, 165, 195, 345)  # where the four walls beside the doors stood; now a slim column of cast iron under a girder
COLUMN = 19.9
LANDING = (-1.45, 1.45, 1.85, .50)  # doors to the landings: from, to, where the arch springs, its rise
GATE = PLAN["gong"]["gate"]
GIRDERS = [5 + 10 * k for k in range(36)]
BED = -1.78
LIGHT = 2 ** .6  # the numbers for lamps and glowing skins were found at an exposure of .6; drawing and engine now stand at 0, so all of them are stored this much stronger
WARM = ((35, 6.3, 3.6, .37), (160, 5.6, 4.3, .39), (278, 6.9, 3.2, .36))  # the three hot fields of the melt: where (degrees, metres), how broad, how much
RUN = dict(r=11.46, half=.24, start=330.3, out=17.0, back=20.75)  # the metal comes from the furnace, goes round the whole pit and out to every tree and to the bell
# the casting trees: where the stem stands, which way it is turned, which works it carries
TREES = [dict(az=40.0, r=17.2, turn=308, works=(2, 1, 3)), dict(az=130.0, r=13.5, turn=330, works=(5, 4, 6))]
# the great ones by the machines: their arches (bearing, distance, height of the lamp, whether it meets the next tree, whether a lamp hangs there), and the arm over the machines
GREAT = [dict(az=230.0, r=16.2, ends=((209, 16.6, 4.1, False, True), (250, 16.2, 4.6, True, True)), over=(231.5, 18.3, 3.5)),
         dict(az=270.0, r=16.2, ends=((250, 16.2, 4.6, True, False), (290, 16.2, 4.6, True, True)), over=(270, 18.5, 3.6)),
         dict(az=310.0, r=16.2, ends=((290, 16.2, 4.6, True, False), (331, 16.6, 4.1, False, True)), over=(310, 18.3, 3.5))]
BELLAT = dict(az=90.0, r=13.85)
ARC = dict(r=15.0, a=0.0, b=90.0)  # one more channel: from the pit towards the north door and in a wide bow to the bell
CUTS = sorted([t["az"] for t in TREES + GREAT] + [BELLAT["az"], RUN["start"], ARC["a"]])
LIT = {1: 35, 2: 33, 3: 4, 4: 30, 5: 55, 6: 36}  # watts of the small lamp of each work: in the picture a work is 1.2 to 1.6 times as bright as its own file, never over 1.8
# The horse-drawn fire engine from Lviv, on the floor west of the way in and along it: x, z, turn (90: the side with the maker's plate to the way, the small wheels into the hall), and its box with the pump handles: length, height, width. Work and lamp are built only when ready is True, that is when its file is proven.
ENGINE = dict(ready=False, id="57d0d360", spot="fire-engine", x=-2.1, z=-18.2, turn=90, size=(3.23, 1.566, 1.372))
FURNACE = dict(a=322.6, b=341.0, face=20.8, high=5.7)
SLIT = dict(az=200.0, wide=1.25, y=(4.85, 7.45))
KERB = dict(r0=10.92, r1=11.14, high=.46)
WAY = lambda az: F + 9 * max(0, min(1, ((az % 180) / 180 - 1 / 30) / (28 / 30)))
SKYLIGHTS = (30, 150, 220)
MOUTH = (.82, .74)  # the picture of a fire in its mouth, in metres
LICK = (.90, .36)  # four tongues of flame side by side, in metres

# Where work stands and nobody walks: for each place of work boxes in metres, from its middle: right from, right to, outwards from, outwards to, height
STANDS = {
    "strike": [(-2.1, 2.2, 1.9, 3.3, 3.2), (-.5, .5, -.3, .5, .9), (1.1, 2.2, .5, 1.9, .7)],
    "pour": [(-3.25, -1.45, .45, 2.25, 1.2), (-1.9, 1.9, 2.0, 3.3, 3.1)],
    "raise": [(-1.7, -.3, -.4, .6, 1.2), (.1, 1.0, -.35, .35, 1.2), (-2.1, 2.2, 1.9, 3.3, 3.2), (1.1, 2.0, .8, 1.9, .6)],
    "chase": [(-1.2, 1.0, -1.3, .5, 1.7)],
    "lay the thread": [(-1.6, 1.5, -.6, .6, .8), (2.1, 3.4, -1.75, -.5, 1.3), (-1.2, 1.2, 2.1, 3.3, 1.8)],
    "let in the silver": [(-1.4, 1.0, -1.2, .5, 1.9)],
    "draw the wire": [(-1.9, 1.6, -.5, .5, 1.3), (-1.0, 1.0, 2.0, 3.3, 1.3)],
    "strike the coin": [(-1.8, 1.4, -.7, .6, 1.7), (-.7, .7, 2.2, 3.3, 2.9)],
}
# the same along the outer wall of The Ironworks: name, bearing of the middle, distance from the axis, then the box
ALONG = [("furnace", 332.0, 21.0, (-2.6, 2.6, -.9, .9, 5.7)), ("coal heap", 228.0, 21.0, (-1.2, 1.2, -.5, .9, 1.1)), ("belt pulley", 270.0, 19.6, (-.2, .2, -.3, .2, 1.2))]


def blocked():
    """Outlines on the floor, [x, z], where furniture stands: no way for the visitor. The check of the room and the engine read them."""
    out = []
    for name, az, r, box in [(w["name"], w["az"], w["r"], b) for w in PLAY for b in STANDS[w["name"]]] + ALONG:
        a = math.radians(az)
        x0, x1, z0, z1, high = box
        at = lambda x, z: [round((r + z) * math.sin(a) + x * math.cos(a), 3), round(-(r + z) * math.cos(a) + x * math.sin(a), 3)]
        out.append({"what": name, "floor": F, "high": high, "poly": [at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)]})
    for t in TREES:  # its own frame: to the right, and towards the one who looks at it
        a, b = math.radians(t["az"]), math.radians(t["turn"])
        at = lambda x, z: [round(t["r"] * math.sin(a) + (x * math.cos(b) + z * math.sin(b)) * math.cos(a) - (z * math.cos(b) - x * math.sin(b)) * math.sin(a), 3), round(-t["r"] * math.cos(a) + (x * math.cos(b) + z * math.sin(b)) * math.sin(a) + (z * math.cos(b) - x * math.sin(b)) * math.cos(a), 3)]
        for x, z, turn in ((0, .94, 0), (-1.62, .56, 20), (1.62, .56, -20)):  # one for each mould; the middle one takes the stem with it
            c, e = math.cos(math.radians(turn)), math.sin(math.radians(turn))
            deep = -1.25 if x == 0 else -.52
            out.append({"what": "casting tree", "floor": F, "high": 5.0, "poly": [at(x + u * c + v * e, z - u * e + v * c) for u, v in ((-.50, deep), (.50, deep), (.50, .03), (-.50, .03))]})
    for q, k, high in [(t, .34, 7.0) for t in GREAT] + [(BELLAT, 1.56, 3.0)] + [(dict(az=g, r=COLUMN), .22, 7.2) for g in COLUMNS]:
        a = math.radians(q["az"])
        out.append({"what": "bell" if k > 1 else "stem", "floor": F, "high": high, "poly": [[round(q["r"] * math.sin(a) + k * math.cos(g), 3), round(-q["r"] * math.cos(a) + k * math.sin(g), 3)] for g in np.linspace(0, 2 * math.pi, 9)[:-1]]})
    return out
