import importlib.util
import json
from pathlib import Path

from form import BELLS, ROOMS, __file__ as form_at


def main():
    at = importlib.util.spec_from_file_location("bell_finish", Path(form_at).with_name("finish.py"))
    tool = importlib.util.module_from_spec(at)
    at.loader.exec_module(tool)
    tool.main("bronze")
    info = json.loads((BELLS / "shapes/bronze/info.json").read_text(encoding="utf-8"))
    p = ROOMS / "bronze/room.json"
    room = json.loads(p.read_text(encoding="utf-8"))
    for w in info["works"]:                               # each work in its true size, and its enlargement where it has one
        s = room["stands"][f"bronze-{w['spot']}"]
        for k in ("scale", "pose", "shift"):
            s.pop(k, None)
        s["large" if w.get("large") else "small"] = {"file": w["id"], "at": [round(w[k], 4) for k in "xyz"], "turn": round(w["turn"], 2), "pose": w.get("pose"), "shift": w.get("shift"), **({"scale": w["scale"]} if w.get("large") else {})}
    for s in room["stands"].values():
        s.update({k: s["small"][k] for k in ("pose", "shift") if s.get("small", {}).get(k)})
    room["polished"] = {"skins": ["floor"], "y": 0}
    p.write_text(json.dumps(room, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
