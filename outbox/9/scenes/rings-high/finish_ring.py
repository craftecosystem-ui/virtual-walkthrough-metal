"""Stored light and panoramas join the shapes and pictures in the room's folder."""
import json
import shutil
from pathlib import Path

import numpy as np

from calm import calm
from ring import PICS, WORK


def finish(me):
    out = PICS(me)
    for f in (Path(WORK) / "shapes" / me / "next").glob("*.npy"):
        if f.name == "light.npy":
            np.save(out / f.name, calm(np.load(f), np.load(Path(WORK) / "shapes" / me / "room.web")))
        else:
            shutil.copyfile(f, out / f.name)
    q = json.loads((out / "room.json").read_text(encoding="utf-8"))
    print(me, "handed over:", len(q["skins"]), "skins,", len(q["stands"]), "stands,", len(q["lamps"]), "lamps,", len(q["beams"]), "beams,", sorted(p.name for p in out.glob("*.npy")))
