import json
import math
import re
from pathlib import Path

import numpy as np

BELL = Path("D:/agent/work/metal/design/bell")
HERE = BELL / "outside"
PLAN = json.loads((BELL / "plan.json").read_text(encoding="utf-8"))
TEXT = (BELL / "section.mjs").read_text(encoding="utf-8")


def pchip(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    h, d = np.diff(x), np.diff(y) / np.diff(x)
    m = np.zeros(len(x))
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])

    def end(h0, h1, d0, d1):
        q = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1)
        if q * d0 <= 0:
            return 0.0
        return 3 * d0 if d0 * d1 <= 0 and abs(q) > 3 * abs(d0) else q
    m[0], m[-1] = end(h[0], h[1], d[0], d[1]), end(h[-1], h[-2], d[-1], d[-2])

    def f(q):
        q = np.asarray(q, float)
        i = np.clip(np.searchsorted(x, q, side="right") - 1, 0, len(h) - 1)
        t = (q - x[i]) / h[i]
        return (1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * h[i] * m[i] + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * h[i] * m[i + 1]
    return f


def listed(pattern):
    m = re.search(pattern, TEXT)
    if not m:
        raise SystemExit("section.mjs no longer has " + pattern)
    return json.loads(m.group(1))


DOME = listed(r"DOME = P\.through\((\[\[.*?\]\])\)")
MOULDS = listed(r"for \(const y of (\[36\.5[^\]]*\])\)")
PROFILE = np.array(PLAN["profile"], float)
OUT = pchip(PROFILE[:, 0], PROFILE[:, 1])
BUD = pchip([q[0] for q in DOME], [q[1] for q in DOME])
SPHERE, ORBITS = PLAN["sphere"], PLAN["orbits"]
CENTRE = np.array([0, SPHERE["y"], 0], float)
rad = math.radians


def at(az, r, y=0.0):
    a = np.radians(az)
    return np.stack(np.broadcast_arrays(r * np.sin(a), y, -r * np.cos(a)), -1)


def ring_axes(axis, tilt):
    a = rad(tilt)
    n = np.array([0, math.cos(a), math.sin(a)]) if axis == "east-west" else np.array([math.sin(a), math.cos(a), 0])
    e1 = np.array([1.0, 0, 0]) if axis == "east-west" else np.array([0, 0, 1.0])
    return n, e1, np.cross(n, e1)
