"""Stored light and panoramas join the shapes and pictures in the room's folder."""
import json
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ring import PICS, WORK

out = PICS("sky")
for f in (Path(WORK) / "shapes/sky/next").glob("*.npy"):
    shutil.copyfile(f, out / f.name)
q = json.loads((out / "room.json").read_text(encoding="utf-8"))
print("sky handed over:", len(q["skins"]), "skins,", len(q["beams"]), "beams,", sorted(p.name for p in out.glob("*.npy")))
