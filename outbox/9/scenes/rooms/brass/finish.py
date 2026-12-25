import importlib.util
import json
from pathlib import Path

import form

spec = importlib.util.spec_from_file_location("bell_finish", Path(form.__file__).parent / "finish.py")
bell = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bell)
bell.main("brass", "lampglow and channel are plain glowing colours without a pattern, so their coordinates may be pulled long", "inlay is pulled long only on the two sloping sides that run down into the floor, 5 mm high")

# the views once more with the middle list, for a camera that draws it beyond eight metres
import count

room, job = form.ROOMS / "brass", json.loads((Path(__file__).parent / "job.json").read_text(encoding="utf-8"))
if (room / "middle.glb").exists():
    meshes = count.read(room / "middle.glb")
    centre = json.loads((form.BELLS / "shapes/brass/info.json").read_text(encoding="utf-8"))["centre"]
    for v in job["shots"]:
        n, d, k = count.view(meshes, centre, v)
        print(f"middle list, view {v['name']}: {n:,} triangles, {d} draws, {k / max(1, n):.0%} smaller than 4 points")
