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
MACHINES = [q for q in LEVEL if q["room"] == "fire-west"]
MAKING = [q for q in LEVEL if q["room"] == "fire-east"]
bearing = lambda x, z: math.degrees(math.atan2(x, -z)) % 360
PLAY = [dict(name=q["name"], az=round(bearing(*q["p"]), 2), r=round(math.hypot(*q["p"]), 3)) for q in PLAN["play"]]
COLUMNS = (15, 165, 195, 345)  # where the four walls beside the doors stood; now a slim column of cast iron under a girder
COLUMN = 19.9
LANDING = (-1.45, 1.45, 1.85, .50)  # doors to the landings: from, to, where the arch springs, its rise
GATE = PLAN["gong"]["gate"]
GIRDERS = [5 + 10 * k for k in range(36)]
BED = -1.78
WARM = ((35, 6.3, 3.6, .37), (160, 5.6, 4.3, .39), (278, 6.9, 3.2, .36))  # the three hot fields of the melt: where (degrees, metres), how broad, how much
RUN = dict(r=11.42, half=.20, start=330.3, out=17.0, back=20.75)  # the metal comes from the furnace, goes round the whole pit and out to every tree and to the bell
# the casting trees: where the stem stands, which way it is turned, which works it carries
TREES = [dict(az=54.0, r=13.6, turn=224, works=(2, 1, 3)), dict(az=126.0, r=13.6, turn=286, works=(5, 4, 6))]
# the great ones by the machines, with the places their arms reach: bearing, distance, height
GREAT = [dict(az=231.4, r=16.2, arms=((208, 16.9, 3.5), (222, 17.5, 3.75), (241, 17.5, 3.75))), dict(az=270.0, r=16.2, arms=((256, 17.0, 3.6), (263, 17.6, 3.9), (279, 17.3, 3.75))), dict(az=310.0, r=16.2, arms=((296, 17.0, 3.6), (301.5, 17.4, 3.9), (319, 17.3, 3.75)))]
BELLAT = dict(az=90.0, r=14.0)
CUTS = sorted([t["az"] for t in TREES + GREAT] + [BELLAT["az"], RUN["start"]])
LIT = {1: 46, 2: 34, 3: 34}  # watts of the small lamp of each work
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
    "pour": [(-1.7, .3, -1.1, 1.0, 1.2), (-1.9, 1.9, 2.0, 3.3, 3.1)],
    "raise": [(-1.7, -.3, -.4, .6, 1.2), (.1, 1.0, -.35, .35, 1.2), (-2.1, 2.2, 1.9, 3.3, 3.2), (1.1, 2.0, .8, 1.9, .6)],
    "chase": [(-1.2, 1.0, -1.3, .5, 1.7), (2.2, 3.4, 2.1, 3.3, 2.6)],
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
        out.append({"what": "casting tree", "floor": F, "high": 5.0, "poly": [at(-2.2, .70), at(-1.95, -.15), at(-.3, -.3), at(.3, -.3), at(1.95, -.15), at(2.2, .70)]})
    for q, k, high in [(t, .32, 5.7) for t in GREAT] + [(BELLAT, 1.36, 2.4)] + [(dict(az=g, r=COLUMN), .22, 7.2) for g in COLUMNS]:
        a = math.radians(q["az"])
        out.append({"what": "bell" if k > 1 else "stem", "floor": F, "high": high, "poly": [[round(q["r"] * math.sin(a) + k * math.cos(g), 3), round(-q["r"] * math.cos(a) + k * math.sin(g), 3)] for g in np.linspace(0, 2 * math.pi, 9)[:-1]]})
    return out
