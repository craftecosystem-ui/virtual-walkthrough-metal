"""What is drawn from the heaviest stand: python budget.py house. The nearer part of the ring in full, the rest as its far copy (far.glb)."""
import math
import sys

import numpy as np

import lib

sys.path.insert(0, str(lib.HERE.parent / "rooms" / "tools"))
import count

me = sys.argv[1]
d = lib.OUT / "rooms" / me
full, far = count.read(d / "room.glb"), count.read(d / "far.glb")
Y = lib.PLAN["floors"][me] + 1.62
angle = lambda P, I: np.arctan2(P[I].mean(1)[:, 0], -P[I].mean(1)[:, 2])
A, B = [angle(P, I) for _, P, I in full], [angle(P, I) for _, P, I in far]
turn = lambda a, b: np.abs((a - b + np.pi) % (2 * np.pi) - np.pi)
eyes = [(s["id"], s["x"] * k, s["z"] * k, 15.6) for s in lib.stands(me) for k in [15.6 / math.hypot(s["x"], s["z"])]] + [("north hall", 0, -16.5, 0), ("south hall", 0, 16.5, 0)]
for half in (90, 50):
    best = (0,)
    near_ = 0
    for name, x, z, _ in eyes[::2]:
        a = math.atan2(x, -z)
        keep = [(n, P, I[turn(w, a) <= math.radians(half)]) for (n, P, I), w in zip(full, A)] + [(n, P, I[turn(w, a) > math.radians(half)]) for (n, P, I), w in zip(far, B)]
        near_ = max(near_, sum(len(m[2]) for m in keep[:len(full)]))
        for yaw in range(0, 360, 30):
            b = math.radians(yaw)
            n = count.view(keep, None, {"eye": [x, Y, z], "at": [x + math.sin(b), Y, z - math.cos(b)], "fov": 90})[0]
            best = max(best, (n, name, yaw))
    print(f"{me}: full within {half} degrees to each side ({near_:,} triangles), far copy beyond: at most {best[0]:,} drawn, from {best[1]} looking {best[2]} degrees")
