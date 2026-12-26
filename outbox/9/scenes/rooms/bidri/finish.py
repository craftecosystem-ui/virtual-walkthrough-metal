import importlib.util
import json
import math
from pathlib import Path

from form import BELLS, ROOMS, __file__ as form_at
from shapes import LIVE

OPEN = ()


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
    tool.main("bidri")
    info = json.loads((BELLS / "shapes/bidri/info.json").read_text(encoding="utf-8"))
    lights = info["lights"]
    p = ROOMS / "bidri/room.json"
    q = json.loads(p.read_text(encoding="utf-8"))
    assert len(lights) == len(q["beams"])
    q["beams"] = [{**b, **m} for b, l, m in zip(q["beams"], lights, named(lights)) if l["name"] in LIVE]
    for w in info["works"]:
        s = q["stands"][f"bidri-{w['spot']}"]
        for k in ("scale", "pose", "shift"):
            s.pop(k, None)
        s["large" if w.get("large") else "small"] = {"file": w["id"], "at": [round(w[k], 4) for k in "xyz"], "turn": round(w["turn"], 2), **({"scale": w["scale"]} if w.get("large") else {})}
    p.write_text(json.dumps(q, indent=1), encoding="utf-8")
    print("lamps named", len(q["beams"]), "of", len(lights), "; the others only in the light picture")


if __name__ == "__main__":
    main()
