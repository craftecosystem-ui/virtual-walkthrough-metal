"""Joins the files of the crown hall and writes room.json."""
import importlib.util
import json
import shutil
from pathlib import Path

import web
import numpy as np

from form import BELLS
from lotus import FLOOR, WALL_AT

HERE = Path(__file__).resolve().parent
ME = HERE.name
_s = importlib.util.spec_from_file_location("shared_finish", HERE.parent / "tools/finish.py")
_m = importlib.util.module_from_spec(_s)
_s.loader.exec_module(_m)

if __name__ == "__main__":
    ready, out = BELLS / "shapes" / ME, web.ROOMS / ME
    out.mkdir(parents=True, exist_ok=True)
    for f in [*(ready / "next").glob("*.glb"), *(ready / "next").glob("*.npy")]:
        shutil.copyfile(f, out / f.name)
    info = json.loads((ready / "info.json").read_text(encoding="utf-8"))
    table = json.loads((BELLS / "skins" / ME / "table.json").read_text(encoding="utf-8"))
    hull = {"axis": [0, 0], "profile": [[WALL_AT, FLOOR], [WALL_AT, round(FLOOR + 1.05, 3)], [30.0, round(FLOOR + 5.6, 3)]]}
    stands = {f"{ME}-{k}": {"top": round(v, 3)} for k, v in info["tops"].items()}
    names = {str(v) for v in np.load(ready / "room.web")["names"]}
    flames = [{"at": [round(float(v), 3) for v in p], "size": .04, "power": .5, "kind": "flame"} for p in info["lamps"]]
    web.room(ME, {k: v for k, v in table.items() if k in names}, info["captures"], hull, flames, stands=stands, beams=_m.beams(info["lights"]), open=True, moves=info["moves"], polished={"skins": ["floor", "trayband"], "y": FLOOR})
    print("room.json", len(names), "skins,", len(info["lights"]), "lamps,", len(stands), "stands")
