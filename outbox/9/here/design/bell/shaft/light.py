import json
import sys
from pathlib import Path

import forms

HERE = Path(__file__).resolve().parent
F = forms.F
BLUE = [.55, .75, 1.0]
RING = ["bud", "side*", "endwall", "landing", "floor7", "bridge", "outer", "ledge", "lamp", "chain", "standlamp", "rack.flames", "stand.flames", "lamp.flames", "ledge.flames", "outer.flames"]
POWER = {"rack": .016, "stand": .3, "lamp": 1.7, "ledge": 1.0, "outer": .35}
ORDER = ["house", "market", "field", "voice", "body", "sky", "lamp"]


def job(id_, small=False):
    y = F[id_]
    top = id_ == "lamp"
    web = [{"room": "gong", "y": y}] + [{"room": f"shaft-{k}"} for k in ORDER if F[k] >= y or ORDER.index(k) == ORDER.index(id_) - 1]
    q = {"parts": RING if id_ in ("lamp", "sky", "body") else [], "between": [y - .5, 64.0 if id_ in ("sky", "body") else y + 8.5], "power": POWER, "web": web, "exposure": .9 if top else 1.15, "noise": .015, "clamp": 6, "white": [.95, 1.0, 1.12],
         "areas": [{"r": 3.7, "wide": 4.55, "at": [0, 64.9, 0], "radiance": 1.1, "seen": .22, "sky": [.13, .30, 1.0], "colour": BLUE}],
         "collars": [{"r": 4.55, "y": [63.84, 65.0], "colour": [.20, .125, .05], "rough": .5}],
         "dusk": [{"n": 28, "turn": 75, "r": 3.4, "y": 64.7, "to": 61.9, "E": 1.1, "wide": 6.0, "size": 1.4, "blend": 1.0, "colour": [.34, .55, 1.0]}] if top else []}
    if not top:
        over = F[ORDER[ORDER.index(id_) + 1]] + 1.2
        q["areas"].append({"r": 4.3, "at": [0, over, 0], "radiance": .42, "colour": BLUE})
        q["dusk"] = [{"n": 28, "turn": 75, "r": 3.4, "y": over - .1, "to": y + .55 * (over - 1.2 - y), "E": .35 if id_ == "field" else .55, "wide": 6.0, "size": 1.4, "blend": 1.0, "colour": [.34, .55, 1.0]}]
    eye = [-4.9, y + 1.62, 5.3]
    q["shots"] = [{"name": f"s-{id_}-a", "eye": eye, "at": [.9, y + 2.6, -10.5], "fov": 74, "samples": 64 if small else 128, "size": [1280, 720]},
                  {"name": f"s-{id_}-b", "eye": [4.2, y + 1.62, 7.4], "at": [1.4, y + 9.0, -4.0], "fov": 80, "samples": 64 if small else 128, "size": [1280, 720]}]
    if not small:
        rooms = [{"room": f"shaft-{id_}", "size": 2048, "samples": 256}] + ([{"room": "gong", "size": 2048, "samples": 256}] if top else [])
        q["bake"] = rooms
        q["beams"] = [{"room": f"shaft-{id_}"}] + ([{"room": "gong", "y": y}] if top else [])
        q["captures"] = [{"room": r, "file": "cap-1.npy", "at": [0, y + 1.75, 7.2], "wide": 4096, "samples": 128} for r in [f"shaft-{id_}"]]
    f = HERE / "jobs" / f"{'try' if small else 'light'}-{id_}.json"
    f.write_text(json.dumps(q, indent=1), encoding="utf-8")
    print(f.relative_to(HERE).as_posix())


def cut(id_, what):
    q = json.loads((HERE / "jobs" / f"light-{id_}.json").read_text(encoding="utf-8"))
    keep = {"bake": ("bake", "beams"), "capture": ("captures",), "light": ("bake", "beams", "captures"), "look": ("shots",)}[what]
    for k in ("bake", "beams", "captures", "shots"):
        if k not in keep:
            q[k] = []
    (HERE / "jobs" / f"{what}-{id_}.json").write_text(json.dumps(q, indent=1), encoding="utf-8")


if __name__ == "__main__":
    if sys.argv[1:2] == ["cut"]:
        cut(*sys.argv[2:4])
        sys.exit()
    small = "try" in sys.argv
    for k in [a for a in sys.argv[1:] if a in ORDER] or ORDER:
        job(k, small)
