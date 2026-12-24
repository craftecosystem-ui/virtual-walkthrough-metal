import json
import math
import os
import subprocess
import sys
import tempfile
from pathlib import Path

os.environ["METAL_OUT"] = tempfile.mkdtemp()
from form import ROOMS, TOOLS
from hall import Hall


def bell(me, shut):
    H = Hall(me, n=96)
    if not shut:
        H.shut = lambda: None
    for k in range(4):
        H.wall("wall", "sheet", math.pi / 2 * k, math.pi / 2 * (k + 1), H.F.lip, H.F.y1)
        H.cap("cap", "sheet", math.pi / 2 * k, math.pi / 2 * (k + 1), H.F.y1, chart="cap", at=(9, 9))
    H.floor("sheet")
    H.finish([], {}, [("", .01)], [("", .05)], export=True)
    d = ROOMS / me
    d.mkdir(parents=True, exist_ok=True)
    (d / "room.glb").write_bytes((ROOMS.parent / "shapes" / me / "next/room.glb").read_bytes())
    (d / "room.json").write_text(json.dumps({"id": me, "covers": [me], "skins": {"sheet": {}}, "open": True}))
    subprocess.run(["node", str(TOOLS.parents[2] / "design/room-check.mjs"), str(d)], cwd=TOOLS, capture_output=True)
    return next((q for q in (d / "check.txt").read_text(encoding="utf-8").splitlines() if "shell of" in q), "no word on the shell")


wrong = 0
for me in sys.argv[1:] or ["copper"]:
    a, b = bell(me, True), bell(me, False)
    print(f"{me}\n  shut: {a}\n  open: {b}")
    wrong += "shut in" not in a or "sky is seen" not in b
sys.exit(1 if wrong else 0)
