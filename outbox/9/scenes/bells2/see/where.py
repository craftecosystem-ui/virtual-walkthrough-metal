import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "make"))
from form import *
me = sys.argv[1]
F = Form(me)
print(me, "az", F.az, "entrances", [round(e, 1) for e in F.entrances()], F.doors)
b, r = float(sys.argv[2]), float(sys.argv[3])
e = F.c + r * np.array([math.sin(math.radians(b)), -math.cos(math.radians(b))])
for s in F.stands:
    p = np.array([s["x"], s["z"]])
    d = p - e
    print(s["id"], "bearing", round(F.bearing(p), 1), "local", round((F.bearing(p) - F.az) % 360, 1), "r", round(float(np.hypot(*(p - F.c))), 2), "| from eye az", round(math.degrees(math.atan2(d[0], -d[1])) % 360, 1), "dist", round(float(np.hypot(*d)), 2), WORKS[me].get(int(s["id"].split("-")[-1]), {}).get("title"))
