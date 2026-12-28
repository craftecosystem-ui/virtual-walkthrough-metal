"""The coppersmith's stock on two banks of boards, for the finished Copper Bell (bake 6ee3cbb), with places for a shield and an ingot, and a bracket high on the wall for a prayer wheel. The shapes are those of ../copper/group.py."""
import importlib.util
import math
import sys
from pathlib import Path
from types import SimpleNamespace

import numpy as np

from solid import Parts

ROOM = Path(__file__).resolve().parents[1] / "copper"
sys.path.append(str(ROOM))                                # its skins lend a tool to the paint of the boards
spec = importlib.util.spec_from_file_location("copper_group", ROOM / "group.py")
made = importlib.util.module_from_spec(spec)
spec.loader.exec_module(made)
MIDDLE, FIRST = (-14.6185, 0, 35.2922), 13
GAIN = 2 ** .6                                            # the powers were found in the drawing of the whole room, which multiplies them so
WORKS = (("met315119", "wait-W4", (.267, .267, .037)), ("met248493", "wait-W5", (.387, .445, .068)), ("b4528bbe", "high", (.359, .45, .366)))


def lean(back):
    c, s = math.cos(math.radians(back)), math.sin(math.radians(back))
    return [[1, 0, 0], [0, c, s], [0, -s, c]]


def group(sizes, vault):
    q, lights, works = Parts(), [], []
    keep = lambda name, kind, at, power, colour, **k: lights.append(dict(name=name, kind=kind, at=[float(v) for v in at], power=float(power) * GAIN, colour=list(colour), **{n: [float(x) for x in v] if hasattr(v, "__len__") else v for n, v in k.items()}))
    made.GIVEN.update(w for _, w, _ in WORKS)
    blocked = made.add(q, SimpleNamespace(C=MIDDLE, light=keep))
    for n, (id_, place, size) in enumerate(WORKS):
        o, front, back = made.PLACES[place]
        works.append(dict(spot=FIRST + n, id=id_, x=float(o[0]), y=round(float(o[1]), 4), z=float(o[2]), turn=math.degrees(math.atan2(front[0], front[2])), size=sizes.get(id_, size), sacred=place == "high", title="", **({"pose": lean(back)} if back else {})))
    near = [("bank", .0016), ("stock", .0016), ("wait-", .0014)]
    middle = [("bank", .004), ("stock", .005), ("wait-", .004)]
    far = [("bank", .012), ("stock", .014), ("wait-", .012)]
    dense = [("bank", 40), ("stock", 46), ("wait-", 60)]
    return dict(parts=q, works=works, lights=lights, blocked=blocked, near=near, middle=middle, far=far, dense=dense, skip_far=(), skip_middle=(), fields=8,
                again=dict(skins=("floor",), near=[(*np.mean(b["poly"], 0), 2.6) for b in blocked]), skins={"hammered": ("cap-5.npy", made.paint), "board": ("cap-5.npy", lambda t: None)})
