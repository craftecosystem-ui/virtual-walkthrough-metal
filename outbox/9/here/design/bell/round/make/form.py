"""Sizes of the Round. Places come from ../../plan.json and ROOMS.md; what is this room's own choice stands under OWN."""
import json
import math
from pathlib import Path

import numpy as np
from scipy.interpolate import CubicSpline

BELLS = Path(__file__).resolve().parents[1]
BELL = BELLS.parent
ROOMS = BELLS / "out/rooms"
PLAN = json.loads((BELL / "plan.json").read_text(encoding="utf-8"))
WORKS = {}
ME = "round"
TAU = 2 * math.pi
EYE = PLAN["eye"]

R_WALL = PLAN["lay"]["mouth"]["edge"]
HIGH = next(v for v in PLAN["voids"] if v["id"] == "round")["h"]
DOORS = [d for d in PLAN["doors"] if d["level"] == "mouth" and "round" in (d["a"], d["b"])]
DOOR_W = DOORS[0]["w"]
STANDS = [s for s in PLAN["stands"] if s["room"] == "round"]
GATE_W = PLAN["gong"]["gate"]
GONG = PLAN["gong"]["edge"]
LEAF = 10.8
SILL = (10.16, 11.12, math.radians(8.5), .004)
SLOT = (10.74, 10.86, 2.4, 1.42)
RIM = (7.50, 8.40, 10.503, 10.585)
PIT = 10.80
FIRE_BEAM = {"at": [0, -8.9, 0], "to": [0, 0, 0], "power": [2340, 1120, 410], "size": [15, 15], "spread": 140}

SECTION = [(21.50, 0), (21.44, 1.3), (21.30, 2.6), (20.93, 4.0), (20.20, 5.35), (19.05, 6.68), (17.55, 7.48), (16.00, 7.42), (14.75, 6.68), (13.85, 5.62), (13.20, 4.70), (12.78, 4.20), (12.35, 4.00), (11.90, 4.16), (11.55, 4.66), (11.22, 5.40), (10.86, 6.35), (10.60, 7.10), (10.503, 7.50)]
_q = np.array(SECTION, float)
_t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(_q, axis=0), axis=1))]
_c = CubicSpline(_t, _q, bc_type=((1, (0.0, 1.0)), (1, (0.0, 1.0))))
_p = _c(np.linspace(0, _t[-1], 24001))
_s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(_p, axis=0), axis=1))]
LONG = float(_s[-1])
at_s = lambda s: np.stack([np.interp(s, _s, _p[:, 0]), np.interp(s, _s, _p[:, 1])], -1)
_i = int(np.argmax(np.where(_p[:, 0] > 13, _p[:, 1], 0)))
s_wall = lambda y: float(np.interp(y, _p[:_i, 1], _s[:_i]))
s_r = lambda r: float(np.interp(-r, -_p[_i:, 0], _s[_i:]))
LIPY = float(_p[_i:, 1][(_p[_i:, 0] > 11.5) & (_p[_i:, 0] < 13.5)].min())

S_DOOR = s_wall(4.45)
S_TOP = s_r(17.35)
S_BOW = s_r(13.02)
S_FLARE = s_r(11.78)
AZ = [math.atan2(s["x"], -s["z"]) for s in STANDS]
R_BELLS = 15.35
KERB = (21.13, 21.37, .30)


def tops():
    return json.loads((BELLS / "stands.json").read_text(encoding="utf-8"))


if __name__ == "__main__":
    print("section", round(LONG, 2), "m; crown", _p[_i].round(3), "bow", LIPY)
    for k in ("S_DOOR", "S_TOP", "S_BOW", "S_FLARE"):
        print(k, round(globals()[k], 3), at_s(globals()[k]).round(3))
    print("stands", np.degrees(AZ).round(1), "doors", DOORS)
    for r in (21, 19, 17, 15, 14, 13, 12):
        q = _p[(_p[:, 0] < r - .05) & (np.arange(len(_p)) > _i)]
        k = ((q[:, 1] - EYE) / (r - q[:, 0])).min()
        print(f"from r {r}: sees the far wall of the shaft up to {EYE + k * (r + 10.5):.1f} m")
