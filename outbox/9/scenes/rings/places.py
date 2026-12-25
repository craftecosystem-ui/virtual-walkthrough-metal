"""Hands the places of the works on the swings to the plan: python places.py (after house.py has built). Rewrites the block HOUSE in design/plan.mjs; `node export.mjs` there writes plan.json."""
import json
import re

import house
from lib import DESIGN, HERE

sizes = json.loads((HERE / "works.json").read_text(encoding="utf-8"))["house"]
H = house.House()
H.finish = lambda *a, **k: None
H.build()
at = {s["id"]: s for s in house.stands("house")}
rows = {"east": [], "west": []}
for side, out in rows.items():
    for n in range(1, 22):
        s = at[f"house-{side}-{n}"]
        w = sizes[s["id"]][0]
        out.append([round(s["x"], 3), round(s["z"], 3), round(max(w[0], w[2], .16) / 2, 3), H.swing_of[s["id"]]])
f = DESIGN / "plan.mjs"
b = f.read_bytes()
end = b"\r\n" if b"\r\n" in b else b"\n"
t = b.decode("utf-8").replace("\r\n", "\n")
js = "const HOUSE = " + json.dumps(rows, separators=(",", ":")) + "\n"
t = re.sub(r"const HOUSE = .*\n", lambda m: js, t)
f.write_bytes(t.encode("utf-8").replace(b"\n", end))
print(sum(len(v) for v in rows.values()), "places")
