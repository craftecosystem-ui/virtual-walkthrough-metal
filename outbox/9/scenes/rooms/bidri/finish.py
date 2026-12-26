import importlib.util
import json
from pathlib import Path

from form import BELLS, ROOMS, __file__ as form_at


def main():
    at = importlib.util.spec_from_file_location("bell_finish", Path(form_at).with_name("finish.py"))
    tool = importlib.util.module_from_spec(at)
    at.loader.exec_module(tool)
    tool.main("bidri")
    info = json.loads((BELLS / "shapes/bidri/info.json").read_text(encoding="utf-8"))
    p = ROOMS / "bidri/room.json"
    q = json.loads(p.read_text(encoding="utf-8"))
    for w in info["works"]:
        s = q["stands"][f"bidri-{w['spot']}"]
        for k in ("scale", "pose", "shift"):
            s.pop(k, None)
        s["large" if w.get("large") else "small"] = {"file": w["id"], "at": [round(w[k], 4) for k in "xyz"], "turn": round(w["turn"], 2), **({"scale": w["scale"]} if w.get("large") else {})}
    q["apart"] = True
    q["polished"] = {"skins": ["floor"], "y": 0}
    p.write_text(json.dumps(q, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
