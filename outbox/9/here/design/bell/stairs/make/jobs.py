import json
import math
import sys
from pathlib import Path

import numpy as np

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE / "make"))
from measure import RINGS, Leg

SHOTS = {"land": (-.018, .9, 1, -.03), "foot": (.036, 0, 1, -.05), "mid": (.5, 0, 1, -.07), "down": (.5, .15, -1, -.22), "top": (.95, 0, -1, -.24), "window": (.5, -.9, .5, -.08), "niche": (0, -.9, 0, -.10)}


def shot(g, name):
    t, x, way, dip = SHOTS[name]
    t = .11 if name == "window" and g.ring == "house" else t
    e = g.place(t, x, float(g.tread(t)) + 1.62)
    a = math.radians(g.a0) + math.pi * t
    u, w = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
    d = u if name == "niche" else u * .8 + w * .6 if name == "window" else w * way
    return {"name": f"{g.id}-{name}", "eye": e.round(3).tolist(), "at": (e + d * 3 + [0, 3 * dip, 0]).round(3).tolist(), "fov": 75, "samples": 96, "size": [1280, 720]}


(HERE / "jobs").mkdir(exist_ok=True)
for ring in RINGS:
    for side in ("west", "east"):
        g = Leg(ring, side)
        q = {"room": g.id, "exposure": 1.0, "noise": .02, "clamp": 6}
        names = ["land", "foot", "mid", "down", "top"] + (["window"] if ring in ("mouth", "house") else ["niche"] if ring in ("field", "voice") else [])
        room = json.loads((HERE / "trial/rooms" / g.id / "room.json").read_text(encoding="utf-8"))
        jobs = {"look": {"shots": [shot(g, n) for n in names]}, "short": {"shots": [shot(g, n) for n in ("mid", "down")]},
                "light": {"bake": [{"room": g.id, "size": 2048, "samples": 256}]}, "cap": {"captures": [{"room": g.id, "file": "cap-1.npy", "at": room["captures"][0]["at"], "wide": 2048, "samples": 128}]}}
        jobs["bake"] = jobs["light"] | jobs["cap"]
        for k, v in jobs.items():
            (HERE / "jobs" / f"{k}-{g.id}.json").write_text(json.dumps(q | v, indent=1), encoding="utf-8")
print("jobs written for 16 flights")
