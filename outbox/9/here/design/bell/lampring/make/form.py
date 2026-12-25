import json
import math
from pathlib import Path

import numpy as np

BELLS = Path(__file__).resolve().parents[1]
BELL = BELLS.parent
COMMON = BELL / "bells2/skins/common"
ROOMS = BELLS / "trial/rooms"
PLAN = json.loads((BELL / "plan.json").read_text(encoding="utf-8"))
ME = "lamp"
TAU = 2 * math.pi
rad, deg = math.radians, math.degrees
FLOOR = PLAN["floors"]["lamp"]
VOID = {v["id"]: v for v in PLAN["voids"] if v["level"] == "lamp"}
COVERS = ["lamp-hall-north", "lamp-hall-south", "lamp-east", "lamp-west"]
STANDS = {s["id"]: s for s in PLAN["stands"] if s["level"] == "lamp"}
SPOT = lambda n: f"lamp-west-{n}" if n <= 11 else f"lamp-east-{n - 11}" if n <= 22 else f"lamp-west-{n - 11}" if n <= 28 else f"lamp-east-{n - 17}" if n <= 34 else "lamp-herald-south" if n == 35 else "lamp-herald-north"
WORKS = {w["spot"]: w for w in json.loads((BELL / "works.json").read_text(encoding="utf-8"))["works"] if w["room"] == "lamp"}
az = lambda p: deg(math.atan2(p[0], -p[1])) % 360
at = lambda r, a, y=0.0: np.array([r * math.sin(rad(a)), FLOOR + y, -r * math.cos(rad(a))])

INNER = [az((STANDS[f"lamp-east-{k}"]["x"], STANDS[f"lamp-east-{k}"]["z"])) for k in range(1, 12)]
PITCH = (INNER[-1] - INNER[0]) / 10
SIDE = INNER[0] - PITCH / 2
_h = np.array(VOID["lamp-hall-north"]["poly"])
HALL = float(np.degrees(np.abs(np.arctan2(_h[:, 0], -_h[:, 1]))).max())
R_HALL = float(np.hypot(*_h.T).max())
R_OUT = float(np.hypot(*np.array(VOID["lamp-east"]["poly"]).T).max())
R_LAND = float(np.hypot(*np.array(VOID["lamp-north"]["poly"]).T).min())
_d = [d for d in PLAN["doors"] if d["level"] == "lamp" and d["a"] == "lamp-hall-north"]
DOOR_SIDE = next(d for d in _d if d["b"] == "lamp-east")
DOOR_R = math.hypot(*DOOR_SIDE["p"])
DOOR_W = DOOR_SIDE["w"]
ROOF = np.array(PLAN["lampRoof"])
roof = lambda r: np.interp(r, ROOF[:, 0], ROOF[:, 1])

R0, FACE = PLAN["shaft"]["r"], PLAN["shaft"]["r"] + .12
GATE_HALF = rad(8.5) * FACE
BACK = 11.25

R_PIER, R_NICHE, R_UPPER = 12.50, 11.46, 11.52
LEDGE = 3.50
GUTTER = (20.98, 21.24)
SEG = (180 - 2 * SIDE) / 4
SEG_LONG = rad(SEG) * R_OUT
WALL_HIGH = 3.10
EAST, WEST = (3, 0, 1, 2), (0, 3, 2, 1)


def ogee(w, spring, apex, tip=.32, n=120):
    f = np.linspace(0, np.pi / 2, n)
    h = apex - spring
    return np.stack([w / 2 * np.cos(f), spring + h * (1 - tip) * np.sin(f) + h * tip * (f / (np.pi / 2)) ** 5], 1)


if __name__ == "__main__":
    print("bays", np.round(INNER, 2), "pitch", PITCH, "side", SIDE, "hall", HALL, R_HALL, "out", R_OUT, "landing", R_LAND, "door", DOOR_R, DOOR_W, "segment", SEG, SEG_LONG, "roof at wall", roof(R_OUT), roof(R_HALL), roof(R_PIER))
