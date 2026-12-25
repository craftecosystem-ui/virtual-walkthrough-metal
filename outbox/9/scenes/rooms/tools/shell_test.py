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


def bell(me, shut, gap=0.0, torn=False, openings=None):
    H = Hall(me, n=96)
    if not shut:
        H.shut = lambda: None
    for k in range(4):
        g = gap / 11
        H.wall("wall", "sheet", math.pi / 2 * k + g, math.pi / 2 * (k + 1) - g - (.12 if torn and k == 1 else 0), H.F.lip, H.F.y1)
        H.cap("cap", "sheet", math.pi / 2 * k, math.pi / 2 * (k + 1), H.F.y1, chart="cap", at=(9, 9))
    H.floor("sheet")
    H.finish([], {}, [("", .01)], [("", .05)], export=True)
    d = ROOMS / me
    d.mkdir(parents=True, exist_ok=True)
    (d / "room.glb").write_bytes((ROOMS.parent / "shapes" / me / "next/room.glb").read_bytes())
    (d / "room.json").write_text(json.dumps({"id": me, "covers": [me], "skins": {"sheet": {}}, "open": True, **({"openings": openings} if openings else {})}))
    subprocess.run(["node", str(TOOLS.parents[2] / "design/room-check.mjs"), str(d)], cwd=TOOLS, capture_output=True)
    return " | ".join(q for q in (d / "check.txt").read_text(encoding="utf-8").splitlines() if "shell of" in q) or "no word on the shell"


wrong = 0
for me in sys.argv[1:] or ["copper"]:
    a, b = bell(me, True), bell(me, False)
    print(f"{me}\n  shut: {a}\n  open: {b}")
    wrong += "shut in" not in a or "sky is seen" not in b
me = (sys.argv[1:] or ["copper"])[0]
F = Hall(me, n=96).F
slits = lambda *az: [{"az": a, "from": F.lip, "to": F.y1, "half": .45} for a in az]
for what, want, words in (
    ("slits not named", "sky is seen", dict(gap=.2)),
    ("slits named", "shut but for its openings", dict(gap=.2, openings=slits(0, 90, 180, 270))),
    ("slits named, one torn wider", "sky is seen", dict(gap=.2, torn=True, openings=slits(0, 90, 180, 270))),
    ("a slit named where none is", "where it is shut", dict(gap=.2, openings=slits(0, 45, 90, 180, 270))),
):
    a = bell(me, True, **words)
    print(f"{me}, {what}: {a}")
    wrong += want not in a or what == "slits named" and "sky is seen" in a
print("the check of the shell knows holes and openings apart" if not wrong else "THE CHECK OF THE SHELL FAILS")
sys.exit(1 if wrong else 0)
