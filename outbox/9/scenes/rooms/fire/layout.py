"""Measures of The Fire and The Ironworks. Places come from design/plan.json; here is only what the plan leaves open."""
import json
import math
import os
import sys
from pathlib import Path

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
WALLS = [(11.0, 13.4), (166.6, 169.0), (191.0, 193.4), (346.6, 349.0)]
DOOR = dict(r=(11.8, 16.2), spring=3.15, rise=1.15)
LANDING = (-1.45, 1.45, 1.85, .50)  # doors to the landings: from, to, where the arch springs, its rise
GATE = PLAN["gong"]["gate"]
GIRDERS = [5 + 10 * k for k in range(36)]
BED = -1.78
RUN = dict(r=11.42, half=.20, start=330.3, end=400.0, out=17.15, back=20.75)
FURNACE = dict(a=322.6, b=341.0, face=20.8, high=5.7)
SLIT = dict(az=200.0, wide=1.25, y=(4.85, 7.45))
KERB = dict(r0=10.92, r1=11.14, high=.46)
WAY = lambda az: F + 9 * max(0, min(1, ((az % 180) / 180 - 1 / 30) / (28 / 30)))
SKYLIGHTS = (30, 150, 220)
