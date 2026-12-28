"""The north hall of the House, for its finished bake 6e36c45: a block for the guardian lion, a high stand for the small temple lion and a household's brass on three low steps.

The shapes and lamps are those of rings/north.py, which the next whole bake of the House draws as well. Here they are only handed to graft.py.
"""
from coat import Coat
import north


def group(sizes, vault):
    q = Coat("house", 1.41)
    both, blocked = north.north(q)
    works = [dict(spot=spot, id=w["id"], x=w["x"], y=w["y"] + q.Y, z=w["z"], turn=w["turn"], size=list(sizes.get(w["id"], w["size"])), title="") for spot, w in zip(("herald-north", "herald-north-2"), both)]
    names = ("stands", "steps of the household", "household brass")
    near, middle, far = ([(n, k) for n, k in zip(names, t)] for t in ((.0012, .002, .0006), (.004, .006, .003), (.012, .015, .012)))
    return dict(parts=q.parts, works=works, lights=q.lights, blocked=[{**b, "floor": q.Y} for b in blocked], near=near, middle=middle, far=far,
                dense=[("stands", 90), ("steps", 60), ("household", 110)], skip_far=(), skip_middle=(), fields=4,
                again=dict(skins=("house-floor",), near=[(both[0]["x"], both[0]["z"], 1.6), (both[1]["x"], both[1]["z"], 1.0), (-3.2, -19.0, 2.0)], low=q.Y + .08))
