"""The skin of the gong's post, ready to use: hammered bronze, painted alone.

    METAL_OUT=<folder> python fire/postskin.py      (from scenes/rooms, with tools/ on PYTHONPATH)

Writes postbronze-colour.png, -rough.png, -normal.png, -metal.png into <folder>/rooms/fire and, beside them, post.json:
the numbers of the skin, the sizes of the hoops, and the lamps that make the foot orange. The post itself belongs to the maker of the shaft."""
import inspect
import json

import numpy as np

import skins
from build import pit_lamp
from paint import ROOMS


def main():
    t = {}
    line = next(s for s in inspect.getsource(skins.all_skins).splitlines() if '"postbronze"' in s)
    exec(line.strip(), {**vars(skins), "t": t})
    lights = []
    pit_lamp(lights)
    plain = lambda v: np.round(np.asarray(v, float), 3).tolist()
    foot = [{k: plain(v) if k in ("at", "to", "colour", "size", "power") else v for k, v in l.items() if k != "name"} for l in lights if l["name"] == "rim" and not l.get("dark")]
    q = dict(skin=t["postbronze"], radius=1.5, faces_round=64,
             picture="across = way round the post, exactly 4 tiles (2.356 m each instead of 2.4), so that there is no seam; up = metres of height, 2.4 m a tile",
             hoops=dict(first=.5, every=1.6, tall=.16, out=.025, rivets=36, rivet=.028, heights="above the floor of the Fire, y -9"),
             foot=foot, foot_note="mirrored by the bronze: deep orange at the foot, gone within about 4 m",
             hidden="the lamp over the embers must light the post but not be mirrored in it (dark), and must not be in its beams")
    (ROOMS / skins.ME / "post.json").write_text(json.dumps(q, indent=1), encoding="utf-8")
    print("post.json", len(foot), "lamps at the foot", t["postbronze"])


if __name__ == "__main__":
    main()
