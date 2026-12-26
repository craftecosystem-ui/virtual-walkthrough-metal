"""The shared finish for bells, with what this room says about lines its check may still show."""
import importlib.util
import inspect
import json
from pathlib import Path

import base
import form

spec = importlib.util.spec_from_file_location("finish_bell", Path(form.__file__).with_name("finish.py"))
bell = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bell)
# the four slits by their true outline, for the check of the shell, as soon as the shared finish takes them
slits = json.loads((form.BELLS / "shapes" / "silver-low" / "slits.json").read_text())
more = {"openings": slits} if "openings" in inspect.signature(bell.main).parameters else {}
bell.main(
    "silver",
    'Skin "lampglow" has one colour, so its coordinates do not matter.',
    **more,
)

# lamps the engine lights itself; the others only make the light picture
LIVE = ("work", "side", "moon", "full", "crown", "path")
info = json.loads((form.BELLS / "shapes" / "silver" / "info.json").read_text(encoding="utf-8"))
p = form.ROOMS / "silver" / "room.json"
q = json.loads(p.read_text(encoding="utf-8"))
assert len(info["lights"]) == len(q["beams"])
q["beams"] = [{**b, **({"gleam": False} if l.get("dark") else {})} for b, l in zip(q["beams"], info["lights"]) if l["name"] in LIVE]
for w in info["works"]:                                   # each work in its true size, and its enlargement where it has one
    s = q["stands"][f"silver-{w['spot']}"]
    for k in ("scale", "pose", "shift"):
        s.pop(k, None)
    more = {"at": [round(w[k], 4) for k in "xyz"], "turn": round(w["turn"], 2)}
    s["large" if w.get("large") else "small"] = {"file": w["id"], **more, **({"scale": w["scale"]} if w.get("large") else {})}
for n, w in base.SOON.items():                            # a place that waits for its work: where it will stand, and which
    if n not in [v["spot"] for v in info["works"]]:
        q["stands"][f"silver-{n}"]["place"] = {"file": w["id"], "at": [round(float(v), 4) for v in base.SPOTS[n]], "turn": round(-base.BLIND[base.GUESTS[n][1]][1], 2)}
p.write_text(json.dumps(q, indent=1), encoding="utf-8")
print("live lamps", len(q["beams"]), "of", len(info["lights"]))
