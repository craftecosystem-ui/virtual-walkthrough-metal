"""Joins the level's files and writes room.json."""
import json
import shutil

import numpy as np

import layout
import motion
import steps
from layout import *
from finish_tools import beams
from form import BELLS
from count import read
import web

ME = "fire"
SHOWN = ("bench", "wall", "probe", "landing", "inner")  # the first two show themselves (`lamps`), the last ones burn inside closed ovens: a beam knows no walls and would shine through the brick
NOTES = [
    "The pit and its mouth are open to the Round above: gaps there are the plan's own.",
    "Eight places of work stand on the floor (plan: play); their benches count as floor of another height.",
    "Eight machines are models of ours, not copies of the scans in the plan; steps.json says how each changes with distance.",
]


def main():
    ready = BELLS / "shapes" / ME / "next"
    to = web.ROOMS / ME
    to.mkdir(parents=True, exist_ok=True)
    for f in [*ready.glob("*.glb"), *ready.glob("*.npy")]:
        shutil.copyfile(f, to / f.name)
    for f in to.glob("probe-*.npy"):
        a = np.load(f).astype(float)
        print(f.name, a.shape, "straight up or down:", a[0].mean(0).round(3), a[-1].mean(0).round(3))
        f.unlink()
    info = json.loads((BELLS / "shapes" / ME / "info.json").read_text(encoding="utf-8"))
    table = json.loads((BELLS / "skins" / ME / "table.json").read_text(encoding="utf-8"))
    job = json.loads((layout.HERE / "job.json").read_text(encoding="utf-8"))
    motion.main(to / "motion.json", info["motion"])
    (to / "steps.json").write_text(json.dumps(info["steps"], indent=1), encoding="utf-8")
    drawn = steps.most(to, info["steps"])
    print("\n".join(drawn))
    most = int(next(v for v in drawn if v.startswith("most drawn")).split()[2].replace(",", ""))
    if most > 150000:
        raise SystemExit(f"{most} faces at once, 150000 are allowed")
    if (to / "light.npy").exists():
        print("\n".join(steps.lit(to, info["steps"], np.load(to / "light.npy"))))
    names = {n for f in ("room", "middle", "far") for n, _, _ in read(to / f"{f}.glb")}
    caps = [{"file": c["file"], "at": c["at"]} for c in job.get("captures", []) if not c["file"].startswith("probe")]
    lamps = [{"at": l["at"], "size": .13, "kind": "lantern"} for l in info["lights"] if l["name"] in ("bench", "wall")]
    # every lamp is named, for the engine gathers all of them into one grid; `dark` marks those whose gleam nobody may see, because what glows there stands in the panoramas
    live = [l for l in info["lights"] if l["name"] not in SHOWN]
    rays = [{**b, "dark": True} if l.get("dark") else b for l, b in zip(live, beams(live))]
    stands = {k: {"top": round(v, 3)} for k, v in info["tops"].items()}
    for w in info["works"]:
        stands[w["spot"]]["large" if w.get("large") else "small"] = {"file": w["id"], "at": [round(w[k], 4) for k in "xyz"], "turn": round(w["turn"], 2), **{k: w[k] for k in ("pose", "scale") if k in w}}
        if not w.get("large") and "pose" in w:
            stands[w["spot"]]["pose"] = w["pose"]
    hull = {"axis": [0, 0], "profile": [[OUTER, F], [OUTER, F + 4.9], [OUTER, F + 7.8], [KERB["r0"], TOP]]}
    web.room(ME, {k: v for k, v in table.items() if k in names}, caps, hull, lamps,
             covers=["fire-hall-north", "fire-hall-south", "fire-east", "fire-west"],
             stands=stands,
             beams=rays, open=True, mirrors=[c["at"] for c in job.get("mirrors", [])], blocked=blocked(), known=NOTES)
    mb = lambda g: round(sum(f.stat().st_size for f in to.glob(g)) / 1e6, 1)
    print("MB: shapes", mb("room.glb"), "far", mb("far.glb"), "skins as PNG", mb("*.png"), "light", mb("light.npy"), "captures", mb("cap-*.npy"))
    print("room.json", len(lamps), "lamps", len(live), "beams", sorted(names - set(table)), "without pictures")


if __name__ == "__main__":
    main()
