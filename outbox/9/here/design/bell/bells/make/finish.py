import json
import shutil
import sys

import numpy as np

import web
from form import BELLS, Form

KNOWN = {}


def main(me, notes=()):
    ready = BELLS / "shapes" / me / "next"
    old = [f for f in ("light.npy", "cap-1.npy") if (ready / f).exists() and (ready / f).stat().st_mtime < (ready / "room.glb").stat().st_mtime]
    if old:
        sys.exit(f"nothing moved, older than the shapes, bake again: {', '.join(old)}")
    for f in ("room.glb", "far.glb", "light.npy", "cap-1.npy"):
        if (ready / f).exists():
            shutil.copyfile(ready / f, web.ROOMS / me / f)
    F = Form(me)
    info = json.loads((BELLS / "shapes" / me / "info.json").read_text(encoding="utf-8"))
    table = json.loads((BELLS / "skins" / me / "table.json").read_text(encoding="utf-8"))
    mean = float(np.interp(np.linspace(0, 2 * np.pi, 3600, endpoint=False), np.r_[F.ang, 2 * np.pi], np.r_[F.fac, F.fac[0]]).mean())
    top = F.lip + F.high
    ys = [F.lip, F.lip + F.high * .42, F.lip + F.high * .74, top - .5]
    prof = [[round(F.floor_r * mean, 2), 0]] + [[round(max(.6, float(np.interp(y, F.y, F.rin)) * mean), 2), round(y, 2)] for y in ys]
    c = [round(float(v), 4) for v in F.c]
    r = lambda v, k=3: [round(float(q), k) for q in v]
    lamps = [{"at": r((c[0], info["lantern"], c[1])), "size": info.get("lanternSize", 1.15), "kind": "lantern"}] if info["lantern"] is not None else []
    small = len(info["lamps"]) - info.get("big", 0)
    lamps += [{"at": r(p), "size": .04 if i < small else .06, "power": .5 if i < small else 2, "kind": "flame"} for i, p in enumerate(info["lamps"])]
    caps = [{"file": q["file"], "at": r(q["at"])} for q in info.get("captures", [{"file": "cap-1.npy", "at": [c[0], 3.0, c[1]]}])]
    names = set(str(v) for v in np.load(BELLS / "shapes" / me / "room.web")["names"])
    beams = json.loads((ready / "beams.json").read_text(encoding="utf-8")) if (ready / "beams.json").exists() else []
    high = {f"{me}-{s['spot']}": {"top": round(float(s["y"]), 4)} for s in info["spots"]}
    for w in info["works"]:
        if "turn" in w:
            high[f"{me}-{w['spot']}"]["turn"] = round(w["turn"], 2)
        if "tilt" in w:
            high[f"{me}-{w['spot']}"]["tilt"] = w["tilt"]
    web.room(me, {k: v for k, v in table.items() if k in names}, caps, {"axis": c, "profile": prof}, lamps, stands=high, beams=beams, open=True, **({"openings": info["openings"]} if "openings" in info else {}), **({"known": list(notes)} if notes else {}))
    print("room.json", prof, len(lamps), "lamps", len(beams), "beams", sorted(names - set(table)), "without pictures")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
