import importlib.util
import json

from form import BELLS, ROOMS, __file__ as form_at
from pathlib import Path

LIVE = ("work", "wash", "figure", "tree", "rim", "trunk", "fill", "fork", "ember", "pool")  # the slits in the floor and the light in the crown lie only in the light picture


def main():
    at = importlib.util.spec_from_file_location("bell_finish", Path(form_at).with_name("finish.py"))
    tool = importlib.util.module_from_spec(at)
    at.loader.exec_module(tool)
    tool.main("iron")
    info = json.loads((BELLS / "shapes/iron/info.json").read_text(encoding="utf-8"))
    lights = info["lights"]
    p = ROOMS / "iron/room.json"
    q = json.loads(p.read_text(encoding="utf-8"))
    assert len(lights) == len(q["beams"])
    q["beams"] = [b for b, l in zip(q["beams"], lights) if l["name"] in LIVE]
    for w in info["works"]:                               # each work in its true size, and its enlargement where it has one
        s = q["stands"][f"iron-{w['spot'] % 100}"]
        if w["spot"] > 100:                               # the second work of the same stand
            s = s.setdefault("second", {})
        for k in ("scale", "pose", "shift"):
            s.pop(k, None)
        more = {"at": [round(w[k], 4) for k in "xyz"], "turn": round(w["turn"], 2), "pose": w.get("pose"), "shift": w.get("shift")}
        s["large" if w.get("large") else "small"] = {"file": w["id"], **more, **({"scale": w["scale"]} if w.get("large") else {})}
    for k in [k for k in q["stands"] if int(k.split("-")[1]) > 100]:
        del q["stands"][k]
    for s in q["stands"].values():
        s.update({k: s["small"][k] for k in ("pose", "shift") if s.get("small", {}).get(k)})
    # hammer and hardy share one stand: the room they take, across, upward and forward, round the place of the stand in the way of its works. Data only, the stand is open and has no panes.
    q["stands"]["iron-10"].update(case=[.42, .28, .42], open=True)
    p.write_text(json.dumps(q, indent=1), encoding="utf-8")
    print("live lamps", len(q["beams"]), "of", len(lights), "; seen in the panoramas", sum(bool(l.get("seen")) for l in lights), "; the others only in the light picture")


if __name__ == "__main__":
    main()
