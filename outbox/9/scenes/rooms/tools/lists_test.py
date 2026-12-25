import os
import tempfile
from pathlib import Path

import numpy as np

with tempfile.TemporaryDirectory() as t:
    os.environ["METAL_OUT"] = t
    import web
    from count import read
    from form import BELLS
    from solid import Parts, faces

    q = Parts()
    for k, (name, only) in enumerate((("wall", None), ("heads", None), ("lining", "near"), ("outer", "far"), ("dots", "middle"), ("headsflat", "middle"), ("probe", "fine"))):
        x, z = np.meshgrid([0.0, 1.0], [0.0, 1.0], indexing="ij")
        P = np.stack([x + 2 * k, 0 * x, z], -1)
        N = np.zeros_like(P)
        N[..., 1] = 1
        q.add(name, name, P, N, np.stack([x, z], -1), faces(2, 2), only=only)
    rules = [("wall", .002)]
    web.export("copper", q, rules, rules, [], size=256, skip_far=("heads",), middle=rules, skip_middle=("heads",))
    at = BELLS / "shapes/copper/next"
    if Path(t).resolve() not in at.resolve().parents:
        raise SystemExit(f"the test writes outside its own folder: {at}")
    got = {w: {round(float(P[:, 0].min()) / 2) for _, P, _ in read(at / f"{w}.glb")} for w in ("room", "middle", "far")}
    want = {"room": {0, 1, 2}, "middle": {0, 2, 4, 5}, "far": {0, 3}}
    if got != want:
        raise SystemExit(f"the lists by distance are wrong: {got}, wanted {want}")
print("lists by distance: near, middle and far hold what they should")
