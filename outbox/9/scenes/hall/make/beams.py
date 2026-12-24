import json
import math
from pathlib import Path

import numpy as np

WARM = (1, .90, .78)


def spot(at, src, E, wide, colour=WARM, soft=.035, name="spot"):
    at, src = np.array(at, float), np.array(src, float)
    far = float(np.linalg.norm(at - src))
    watt = E * far ** 2 * 4 * math.pi
    return {"at": src.tolist(), "to": at.tolist(), "power": [watt * v for v in colour], "cone": math.degrees(2 * math.atan(wide / far)), "blend": .55, "soft": soft, "name": name}


def crown(stands, tips, warm=WARM):
    out = []
    for i, q in enumerate(stands["works"]):
        c, light = np.array([q["x"], q["y"] + q.get("mid", .25), q["z"]]), q.get("light", warm)
        if "tips" in q:
            out += [spot(c, tips[k], E, .72 if i == 0 else q["wide"], light) for k, E in q["tips"]]
            continue
        a = math.atan2(q["x"], -q["z"])
        out.append(spot(c, [1.10 * math.sin(a), 5.50, -1.10 * math.cos(a)], q.get("E", 9), q["wide"], light))
        side = [(abs((math.atan2(v[0], -v[2]) - a - math.radians(75) + math.pi) % (2 * math.pi) - math.pi), k) for k, v in enumerate(tips)]
        out.append(spot(c, tips[min(side)[1]], q.get("E", 9) * .6, q["wide"], light))
    return out + [spot(q["at"], q["from"], q["E"], q["wide"], q.get("light", warm), .05, "wash") for q in stands.get("wash", [])]


def tips_of(folder):
    return [np.array(v) for _, v in sorted(json.loads((Path(folder) / "tips.json").read_text(encoding="utf-8")).items())]


def plain(rows, up=0.0):
    r = lambda v, n=3: [round(float(x), n) for x in v]
    lift = lambda p: [p[0], p[1] + up, p[2]]
    keep = ("size", "spread", "cone", "blend", "axis")
    return [{"at": r(lift(q["at"])), "to": r(lift(q["to"])), "power": r(q["power"], 2), **{k: (r(q[k]) if isinstance(q[k], (list, tuple)) else round(float(q[k]), 2)) for k in keep if k in q}} for q in rows]
