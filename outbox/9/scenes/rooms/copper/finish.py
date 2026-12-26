import importlib.util
import json

from form import BELLS, ROOMS, __file__ as form_at
from pathlib import Path

LIVE = ("work", "side", "sheet", "steps", "crown", "under", "ember", "inside", "making")


def main():
    at = importlib.util.spec_from_file_location("bell_finish", Path(form_at).with_name("finish.py"))
    tool = importlib.util.module_from_spec(at)
    at.loader.exec_module(tool)
    tool.main("copper")
    info = json.loads((BELLS / "shapes/copper/info.json").read_text(encoding="utf-8"))
    lights = info["lights"]
    p = ROOMS / "copper/room.json"
    q = json.loads(p.read_text(encoding="utf-8"))
    assert len(lights) == len(q["beams"])
    q["beams"] = [b for b, l in zip(q["beams"], lights) if l["name"] in LIVE]
    for w in info["works"]:                               # each work in its true size, and its enlargement where it has one
        s = q["stands"][f"copper-{w['spot']}"]
        for k in ("scale", "pose", "shift"):
            s.pop(k, None)
        more = {"at": [round(w[k], 4) for k in "xyz"], "turn": round(w["turn"], 2), "pose": w.get("pose"), "shift": w.get("shift")}
        s["large" if w.get("large") else "small"] = {"file": w["id"], **more, **({"scale": w["scale"]} if w.get("large") else {})}
    for s in q["stands"].values():
        s.update({k: s["small"][k] for k in ("pose", "shift") if s.get("small", {}).get(k)})
    p.write_text(json.dumps(q, indent=1), encoding="utf-8")
    print("live lamps", len(q["beams"]), "of", len(lights), "; seen in the panoramas", sum(bool(l.get("seen")) for l in lights), "; the others only in the light picture")


if __name__ == "__main__":
    main()
