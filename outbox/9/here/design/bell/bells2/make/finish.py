import json
import shutil
import sys

import numpy as np

import web
from form import BELLS, Form


def beams(lights, job):
    out = []
    r = lambda v, k=3: [round(float(x), k) for x in v]
    for q in lights:
        k = job.get("light", {}).get(q["name"], 1)
        if q.get("dark") or q.get("seen") or q["kind"] == "POINT" or not k:
            continue
        b = {"at": r(q["at"]), "to": r(q.get("to") or [q["at"][0], q["at"][1] - 1, q["at"][2]]), "power": [round(q["power"] * k * c, 3) for c in job.get("lightColour", {}).get(q["name"], q["colour"])]}
        if q["kind"] == "SPOT":
            b |= {"cone": q["wide"], "blend": q.get("blend", .5)}
        else:
            s = q.get("size", .05)
            b |= {"size": r(s if hasattr(s, "__len__") else [s, s]), "spread": q.get("spread", 180)}
        out.append(b)
    return out


def main(me, *notes):
    here = BELLS / "shapes" / me
    ready = here / "next"
    trial = "--trial" in notes
    notes = [n for n in notes if n != "--trial"]
    job = json.loads((BELLS / "jobs" / f"bake-{me}.json").read_text(encoding="utf-8"))
    files = [ready / f for f in ["room.glb", "far.glb"] + ([] if trial else ["light.npy"] + [q["file"] for q in job["captures"]])]
    lost = [f.name for f in files if not f.exists()]
    if lost:
        sys.exit(f"nothing moved, still missing: {', '.join(lost)}")
    if not trial and min(f.stat().st_mtime for f in files[2:]) < files[0].stat().st_mtime:
        sys.exit("nothing moved: light or panorama is older than the shapes, bake again")
    F = Form(me)
    info = json.loads((here / "info.json").read_text(encoding="utf-8"))
    table = json.loads((BELLS / "skins" / me / "table.json").read_text(encoding="utf-8"))
    names = set(str(v) for v in np.load(here / "room.web")["names"])
    bare = sorted(n for n in names - set(table) if not (web.ROOMS.parent / "skins" / n).exists())
    if bare:
        sys.exit(f"nothing moved, skins without pictures: {', '.join(bare)}")
    if trial:
        web.ROOMS = BELLS / "trial/rooms"
        (web.ROOMS / me).mkdir(parents=True, exist_ok=True)
        for k in names & set(table):
            for v in table[k].values():
                if isinstance(v, str):
                    (web.ROOMS / me / v).touch()
    for f in files:
        shutil.copyfile(f, web.ROOMS / me / f.name)
    mean = float(np.interp(np.linspace(0, 2 * np.pi, 3600, endpoint=False), np.r_[F.ang, 2 * np.pi], np.r_[F.fac, F.fac[0]]).mean())
    top = F.lip + F.high
    ys = [F.lip, F.lip + F.high * .42, F.lip + F.high * .74, top - .5]
    prof = [[round(F.floor_r * mean, 2), 0]] + [[round(max(.6, float(np.interp(y, F.y, F.rin)) * mean), 2), round(y, 2)] for y in ys]
    r = lambda v, k=3: [round(float(q), k) for q in v]
    c = r(F.c, 4)
    lamps = [{"at": r(q["at"]), "size": q["size"], "kind": "lantern"} for q in info["big"]] + [{"at": r(p), "size": .04, "power": .5, "kind": "flame"} for p in info["lamps"]]
    caps = [{"file": q["file"], "at": r(q["at"])} for q in job["captures"]]
    stands = {f"{me}-{k}": {"top": round(v, 4)} for k, v in info["tops"].items()}
    stands |= {f"{me}-{w['spot']}": {"top": round(w["y"], 4), "turn": round(w["turn"], 2)} for w in info["works"]}
    more = {"stands": stands, "beams": beams(info["lights"], job), "open": True}
    if info.get("moves"):
        more["moves"] = info["moves"]
    if notes:
        more["known"] = list(notes)
    skins = {k: table.get(k, {}) for k in sorted(names)}
    web.room(me, skins, caps, {"axis": c, "profile": prof}, lamps, **more)
    print("room.json", prof, len(lamps), "lamps", len(more["beams"]), "beams", len(stands), "stands")


if __name__ == "__main__":
    main(*sys.argv[1:])
