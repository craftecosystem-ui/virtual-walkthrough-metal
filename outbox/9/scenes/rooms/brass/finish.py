import importlib.util
import json

from form import BELLS, ROOMS, __file__ as form_at
from pathlib import Path


def main():
    at = importlib.util.spec_from_file_location("bell_finish", Path(form_at).with_name("finish.py"))
    tool = importlib.util.module_from_spec(at)
    at.loader.exec_module(tool)
    tool.main("brass")
    info = json.loads((BELLS / "shapes/brass/info.json").read_text(encoding="utf-8"))
    p = ROOMS / "brass/room.json"
    q = json.loads(p.read_text(encoding="utf-8"))
    for w in info["works"]:
        s = q["stands"][f"brass-{w['spot']}"]
        for k in ("scale", "pose", "shift"):
            s.pop(k, None)
        more = {"at": [round(w[k], 4) for k in "xyz"], "turn": round(w["turn"], 2), "pose": w.get("pose"), "shift": w.get("shift")}
        s["large" if w.get("large") else "small"] = {"file": w["id"], **more, **({"scale": w["scale"]} if w.get("large") else {})}
    for s in q["stands"].values():
        s.update({k: s["small"][k] for k in ("pose", "shift") if s.get("small", {}).get(k)})
    q["polished"] = {"skins": ["floor"], "y": 0}
    p.write_text(json.dumps(q, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
