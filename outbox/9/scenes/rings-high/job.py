"""Writes rooms/<room>/job.json from the views of the room: python job.py voice door,gong samples=32 bake=1024 [light=21] [fine=128] [exposure=.5]
With judge=1 the views are drawn small by the lamps alone and judged for light and dark (tools/look.py). A bake is judged too, in its finished pictures."""
import importlib
import json
import sys

from ring import HERE

me, names, more = sys.argv[1], sys.argv[2], dict(v.split("=") for v in sys.argv[3:])
M = importlib.import_module(me)
v3 = lambda v: [round(float(x), 3) for x in v]
q = {"room": me, "web": True, "samples": int(more.get("samples", 32)), "seconds": int(more.get("seconds", 240)), "exposure": float(more.get("exposure", 0)), "sunPower": 0, "sky": .6, "look": "AgX - Medium High Contrast", "vignette": .1}
if "bake" in more:
    q |= {"bake": {"samples": int(more.get("light", 21)), "size": int(more["bake"]), **({"fine": int(more["fine"])} if "fine" in more else {})}, "captures": [{**c, "samples": 12, "wide": 2048} for c in M.CAPTURES]}
JUDGED = ("door", "middle")  # tools/look.py knows these two by their bare names
q["shots"] = [{"name": k if k in JUDGED else f"{me}-{k}", "eye": v3(e), "at": v3(a), "fov": f} for k, (e, a, f) in M.SHOTS.items() if names == "all" or k in names.split(",")]
if "judge" in more or "bake" in more:
    if "bake" not in more:
        q["judge"] = True
    for s in q["shots"]:
        if s["name"] not in JUDGED:
            s["judge"] = "middle"
(HERE.parent / "rooms" / me / "job.json").write_text(json.dumps(q, indent=1) + "\n", encoding="utf-8")
print(me, len(q["shots"]), "views")
