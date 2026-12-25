import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

import hall
import web

BELL = Path(__file__).resolve().parents[2]
SITE = BELL.parents[1] / "virtual-walkthrough-metal"


def bell(me, shut):
    H = hall.Hall(me, n=96)
    if not shut:
        H.shut = lambda: None
    for k in range(4):
        a, b = math.pi / 2 * k, math.pi / 2 * (k + 1)
        H.wall("wall", "sheet", a, b, H.F.lip, H.F.y1)
        H.cap("cap", "sheet", a, b, H.F.y1, chart="cap", at=(9, 9))
    return check(H)


def net(me, lost=False, crown=True):
    H = hall.Hall(me, n=96)
    if not crown:
        H.shut = lambda: None
    y, a = np.linspace(H.F.lip, H.F.y1, 11), np.linspace(0, 2 * math.pi, 49)
    outlines = []
    for m in range(10):
        for i in range(48):
            if m in (4, 6) and i % 3 == 0:
                P = H.F.grid(a[i:i + 2], y[m:m + 2])[2] - np.array(H.C)
                outlines.append(np.round([P[0, 0], P[0, 1], P[1, 1], P[1, 0]], 3).tolist())
            elif not (lost and (m, i) == (5, 7)):
                H.wall("wall", "sheet", a[i] - .002, a[i + 1] + .002, max(H.F.lip, y[m] - .01), y[m + 1] + .01, na=1, ny=1)
    for k in range(4):
        H.cap("cap", "sheet", math.pi / 2 * k, math.pi / 2 * (k + 1), H.F.y1, chart="cap", at=(9, 9))
    return check(H, openings={"why": "test", "outlines": outlines})


def check(H, **more):
    me = H.me
    H.floor("sheet")
    H.finish([], {}, [("", .01)], [("", .05)], export=True)
    d = web.ROOMS / me
    d.mkdir(parents=True, exist_ok=True)
    for f in ("room.glb", "far.glb"):
        (d / f).write_bytes((web.BELLS / "shapes" / me / "next" / f).read_bytes())
    (d / "room.json").write_text(json.dumps({"id": me, "covers": [me], "skins": {"sheet": {}}, "open": True, **more}), encoding="utf-8")
    said = d / "check.txt"
    said.unlink(missing_ok=True)
    p = subprocess.run(["node", "--max-old-space-size=1200", str(BELL / "room-check.mjs"), str(d)], cwd=SITE, capture_output=True, text=True, encoding="utf-8")
    if not said.exists():
        return "the check broke off: " + (p.stderr.strip().splitlines() or ["no word"])[-1]
    words = [q for q in said.read_text(encoding="utf-8").splitlines() if "shell of" in q or "openings of" in q]
    return " | ".join(words) or "no word on the shell"


wrong = 0
with tempfile.TemporaryDirectory() as t:
    hall.BELLS = web.BELLS = Path(t)
    web.ROOMS = Path(t) / "rooms"
    for me in sys.argv[1:] or ["copper"]:
        a, b = bell(me, True), bell(me, False)
        print(f"{me}\n  shut: {a}\n  open: {b}")
        wrong += "shut in" not in a or "sky is seen" not in b
        a, b, c = net(me), net(me, lost=True), net(me, crown=False)
        print(f"  net, openings named: {a}\n  net, one patch lost: {b}\n  net, crown off: {c}")
        wrong += "shut in" not in a or "are meant to be open" not in a or " 0 of " in a or "sky is seen" not in b or "sky is seen" not in c
sys.exit(1 if wrong else 0)
