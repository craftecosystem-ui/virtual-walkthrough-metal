import importlib.util
import json

from form import BELLS, ROOMS, __file__ as form_at
from pathlib import Path

LIVE = ("stand", "work", "jewel", "lampwash")


def main():
    at = importlib.util.spec_from_file_location("bell_finish", Path(form_at).with_name("finish.py"))
    tool = importlib.util.module_from_spec(at)
    at.loader.exec_module(tool)
    tool.main("gold")
    info = json.loads((BELLS / "shapes/gold/info.json").read_text(encoding="utf-8"))
    lights = info["lights"]
    p = ROOMS / "gold/room.json"
    q = json.loads(p.read_text(encoding="utf-8"))
    assert len(lights) == len(q["beams"])
    q["beams"] = [b for b, l in zip(q["beams"], lights) if l["name"] in LIVE]
    for w in info["works"]:
        s = q["stands"][f"gold-{w['spot']}"]
        s.pop("scale", None)
        s["large" if w.get("large") else "small"] = {"at": [round(w[k], 4) for k in "xyz"], **({"scale": w["scale"]} if w.get("large") else {})}
    p.write_text(json.dumps(q, indent=1), encoding="utf-8")
    print("live lamps", len(q["beams"]), "of", len(lights), "; seen in the panoramas", sum(bool(l.get("seen")) for l in lights), "; the others only in the light picture")


if __name__ == "__main__":
    main()
