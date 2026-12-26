import importlib.util
import json
import math

from form import BELLS, ROOMS, __file__ as form_at
from pathlib import Path

LIVE = ("work", "globe", "great", "day", "down", "hoop", "dome", "channel", "field", "lantern", "evening")
OPEN = ("hoop",)


def named(lights):
    """Every lamp whose gleam is seen in the drawing, with its name; `dark`: the lamp itself is hidden, `seen`: it stands in a panorama already, `axis`: the way of the first size of a sheet."""
    out = []
    for q in lights:
        more = {"name": q["name"]}
        if q["name"] not in OPEN:
            more["dark"] = True
        if q.get("dark"):
            more["gleam"] = False
        if q.get("seen"):
            more["seen"] = True
        if q["kind"] == "AREA" and q.get("to"):
            d = [b - a for a, b in zip(q["at"], q["to"])]
            n = math.hypot(d[0], d[2])
            more["axis"] = [round(-d[2] / n, 4), 0.0, round(d[0] / n, 4)] if n > 1e-6 else [1.0, 0.0, 0.0]
        out.append(more)
    return out


def main():
    at = importlib.util.spec_from_file_location("bell_finish", Path(form_at).with_name("finish.py"))
    tool = importlib.util.module_from_spec(at)
    at.loader.exec_module(tool)
    tool.main("brass")
    info = json.loads((BELLS / "shapes/brass/info.json").read_text(encoding="utf-8"))
    lights = info["lights"]
    p = ROOMS / "brass/room.json"
    q = json.loads(p.read_text(encoding="utf-8"))
    assert len(lights) == len(q["beams"])
    q["beams"] = [{**b, **m} for b, l, m in zip(q["beams"], lights, named(lights)) if l["name"] in LIVE]
    for w in info["works"]:
        s = q["stands"][f"brass-{w['spot']}"]
        for k in ("scale", "pose", "shift"):
            s.pop(k, None)
        more = {"at": [round(w[k], 4) for k in "xyz"], "turn": round(w["turn"], 2), "pose": w.get("pose"), "shift": w.get("shift")}
        s["large" if w.get("large") else "small"] = {"file": w["id"], **more, **({"scale": w["scale"]} if w.get("large") else {})}
    for s in q["stands"].values():
        s.update({k: s["small"][k] for k in ("pose", "shift") if s.get("small", {}).get(k)})
    p.write_text(json.dumps(q, indent=1), encoding="utf-8")
    print("lamps named", len(q["beams"]), "of", len(lights), "; seen in the panoramas", sum(bool(l.get("seen")) for l in lights), "; the others only in the light picture")


if __name__ == "__main__":
    main()
