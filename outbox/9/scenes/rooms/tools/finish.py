import json
import shutil
import sys

import numpy as np

import web
from form import BELLS, Form


def beams(lights):
    out = []
    for q in lights:
        r = lambda v, k=3: [round(float(x), k) for x in v]
        b = {"at": r(q["at"]), "to": r(q.get("to") or [q["at"][0], q["at"][1] - 1, q["at"][2]]), "power": [round(q["power"] * c, 2) for c in q["colour"]]}
        if q["kind"] == "SPOT":
            b |= {"cone": q["wide"], "blend": q.get("blend", .5)}
        elif q["kind"] == "POINT":
            b |= {"cone": 360, "blend": 0}
        else:
            s = q["size"]
            b |= {"size": r(s if hasattr(s, "__len__") else [s, s]), "spread": q.get("spread", 180)}
        out.append(b)
    return out


def main(me, *notes, openings=None):
    ready = BELLS / "shapes" / me / "next"
    (web.ROOMS / me).mkdir(parents=True, exist_ok=True)
    for f in [*ready.glob("*.glb"), *ready.glob("*.npy")]:
        shutil.copyfile(f, web.ROOMS / me / f.name)
    F = Form(me)
    info = json.loads((BELLS / "shapes" / me / "info.json").read_text(encoding="utf-8"))
    table = json.loads((BELLS / "skins" / me / "table.json").read_text(encoding="utf-8"))
    mean = float(np.interp(np.linspace(0, 2 * np.pi, 3600, endpoint=False), np.r_[F.ang, 2 * np.pi], np.r_[F.fac, F.fac[0]]).mean())
    top = F.lip + F.high
    ys = [F.lip, F.lip + F.high * .42, F.lip + F.high * .74, top - .5]
    prof = [[round(F.floor_r * mean, 2), 0]] + [[round(max(.6, float(np.interp(y, F.y, F.rin)) * mean), 2), round(y, 2)] for y in ys]
    r = lambda v, k=3: [round(float(q), k) for q in v]
    c = r(F.c, 4)
    lamps = [{"at": r(q["at"]), "size": q["size"], "kind": "lantern"} for q in info["big"]] + [{"at": r(p), "size": .04, "power": .5, "kind": "flame"} for p in info["lamps"]]
    caps = info.get("captures", [{"file": "cap-1.npy", "at": [c[0], 3.0, c[1]]}])
    names = set(str(v) for v in np.load(BELLS / "shapes" / me / "room.web")["names"])
    more = {"stands": {f"{me}-{k}": {"top": round(v, 3)} for k, v in info["tops"].items()}, "beams": beams(info["lights"]), "open": True}
    for w in info.get("works", []):
        more["stands"].setdefault(f"{me}-{w['spot']}", {}).update({k: w[k] for k in ("scale", "pose", "shift") if k in w})
    if info.get("moves"):
        more["moves"] = info["moves"]
    for k in ("blocked", "planted"):
        if info.get(k):
            more[k] = info[k]
    if openings or info.get("openings"):
        more["openings"] = openings or info["openings"]
    if notes:
        more["known"] = list(notes)
    if info.get("motion"):
        (web.ROOMS / me / "motion.json").write_text(json.dumps(info["motion"], indent=1), encoding="utf-8")
    web.room(me, {k: v for k, v in table.items() if k in names}, caps, {"axis": c, "profile": prof}, lamps, **more)
    print("room.json", prof, len(lamps), "lamps", len(more["beams"]), "beams", len(more["stands"]), "stands", sorted(names - set(table)), "without pictures")


if __name__ == "__main__":
    main(*sys.argv[1:])
