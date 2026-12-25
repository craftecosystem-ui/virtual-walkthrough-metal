import json, sys
from pathlib import Path
import numpy as np
H = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(H / "make"))
import steps as S
out, light, room = sys.argv[1:4]
shots = [{"name": "mid", "eye": [24.8, 62.12, 0.0], "at": [21.5, 63.62, 9.6], "fov": 56}]
for k in (1, 9, 17, 25, 33, 41, 48):
    t = float(S.RISERS[k] - .004)
    for way, n in ((1, "up"), (-1, "down")):
        e = S.place(t, 0, S.FLOOR[k] + 1.62 + S.UP)
        g = S.place(t + way * .06, 0, S.FLOOR[k] + 1.62 + S.UP + way * (.75 if way > 0 else 1.6))
        shots.append({"name": f"{n}{k:02d}", "eye": e.tolist(), "at": g.tolist(), "fov": 60})
for n, e, g in (("landing", (.0, 1.62, 14.9), (.0, 1.3, 11.8)), ("landing-back", (0, 1.62, 14.9), (4.5, .4, 14.6)), ("foot", None, None)):
    if e is None:
        e, g = S.place(.022, 0, S.FLOOR[0] + 1.62), S.place(.08, 0, S.FLOOR[0] + 1.9)
    shots.append({"name": n, "eye": [e[0], e[1] + S.UP, e[2]], "at": [g[0], g[1] + S.UP, g[2]], "fov": 60})
json.dump({"room": room, "light": light, "out": "../" + out, "size": [320, 180], "rays": 8, "shots": [{**s, "eye": [float(v) for v in s["eye"]], "at": [float(v) for v in s["at"]]} for s in shots]}, open(out + "/views.json", "w"))
