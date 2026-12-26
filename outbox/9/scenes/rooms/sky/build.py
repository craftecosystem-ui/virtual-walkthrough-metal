"""Sky. For now one piece of its east wall, to prove the stone and the iron: `python build.py`."""
import json
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import skins
from ring import Room, pt, unit
from slab import slab

# what comes through the stone: colour and strength of the light behind it
TINTS = {"honey": (1.75, .86, .13), "straw": (1.60, 1.02, .24), "moss": (.50, .40, .070), "amber": (.62, .235, .028), "deep": (.115, .074, .014), "night": (.040, .034, .010)}
ME, FLOOR, WALL, HIGH = "sky", 46.40, 23.4, 4.2
A0, WIDE = 73.0, 8.6


def choose(q):
    """Light stands behind the slab in drifts: about a third of the stones is lit, the others keep it to themselves."""
    s, y = q["at"]
    drift = .5 + .30 * math.sin(s * .95 + .6) * math.cos(y * .8 - 1.1) + .20 * math.sin(s * 2.3 + y * 1.9)
    v = .62 * drift + .38 * q["dice"][0]
    a = q["dice"][1]
    if v > .64:
        return "honey" if a < .62 else "straw"
    if v > .53:
        return "amber" if a < .55 else "moss"
    return "deep" if a < .6 else "night"


def world(p, n):
    """From the slab's own measures (along, up, out) into the plan's."""
    a = A0 + np.degrees(p[:, 0] / WALL)
    out = pt(1, a, 0)
    side = pt(1, a + 90, 0)
    return pt(WALL - p[:, 2], a, FLOOR + p[:, 1]), n[:, :1] * side + n[:, 1:2] * [0, 1, 0] - n[:, 2:] * out


def wall(R):
    (P, N, I), stones = slab(WIDE, HIGH, seed=5)
    p, n = world(P, N)
    R.add("iron", p, n, P[:, :2], I, L=P[:, :2], dens=1.0)
    count = {}
    for q in stones:
        k = choose(q)
        count[k] = count.get(k, 0) + 1
        p, n = world(q["P"], q["N"])
        R.add(k, p, n, q["T"], q["I"], L=q["P"][:, :2], dens=.8)
    print(len(stones), "crystals", count)


def shell(R):
    """What stands round the piece only for the trial: floor, roof and three quiet sides."""
    a1 = A0 + math.degrees(WIDE / WALL)
    a, r = np.linspace(A0, a1, 13), np.linspace(14.5, WALL, 9)
    A, Q = np.meshgrid(a, r)
    flat = np.stack([np.radians(A) * Q, Q], -1)
    R.add("floor", pt(Q, A, FLOOR), np.broadcast_to([0., 1, 0], (*A.shape, 3)), flat)
    R.add("dark", pt(Q, A, FLOOR + HIGH), np.broadcast_to([0., -1, 0], (*A.shape, 3)), flat)
    A, Y = np.meshgrid(a, np.linspace(0, HIGH, 5))
    R.add("dark", pt(14.5, A, FLOOR + Y), pt(1, A, 0), np.stack([np.radians(A) * 14.5, Y], -1))
    for e, s in ((A0, 1), (a1, -1)):
        Q, Y = np.meshgrid(r, np.linspace(0, HIGH, 5))
        R.add("dark", pt(Q, e, FLOOR + Y), np.broadcast_to(s * pt(1, e + 90, 0), (*Q.shape, 3)), np.stack([Q, Y], -1))


def light(R):
    mid = A0 + math.degrees(WIDE / WALL) / 2
    at = lambda r, a, y: [float(v) for v in pt(r, a, FLOOR + y)]
    warm, cool = [1, .80, .58], [.86, .92, 1]
    R.lamps += [
        dict(kind="beam", name="sheet", at=at(16.2, mid - 5, 3.9), to=at(23.4, mid - 1, 1.6), power=70, colour=warm, size=[4.2, .7], spread=150),
        dict(kind="beam", name="sheet", at=at(17.2, mid + 8, 3.7), to=at(23.4, mid + 3, 2.0), power=34, colour=cool, size=[2.4, .5], spread=150),
        dict(kind="beam", name="rake", at=at(22.75, mid, 4.05), to=at(23.3, mid, 1.2), power=46, colour=warm, size=[7.6, .08], spread=120)]


if __name__ == "__main__":
    table = {}
    skins.olivine(ME, table, TINTS)
    skins.etched(ME, "iron", table)
    skins.plain(ME, "floor", table, (.105, .098, .092), rough=.24)
    skins.plain(ME, "dark", table, (.150, .138, .128), rough=.46, seed=22)
    R = Room(ME)
    wall(R)
    shell(R)
    light(R)
    R.export(table, 1024)
