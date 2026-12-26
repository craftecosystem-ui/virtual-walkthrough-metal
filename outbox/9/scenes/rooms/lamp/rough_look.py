"""Pictures of the bare shapes, without Blender: python rough_look.py door,sword"""
import json
import sys

import lamp
import rough

rough.TONE = {"fire": (1, .8, .3), "spout": (.75, .5, .25), "bowl": (.55, .38, .22), "bed": (.3, .2, .12), "clean": (.9, .7, .4), "soot": (.08, .07, .07), "rim": (.95, .75, .42), "wall": (.12, .24, .21), "niche": (.35, .26, .2), "inner": (.14, .17, .17), "vault": (.16, .17, .18), "floor": (.06, .06, .07), "line": (1, .8, .4), "dark": (.12, .1, .1), "top": (.2, .2, .2)}
for q in json.loads((lamp.OUT / "lamp" / "room.json").read_text())["shots"]:
    if len(sys.argv) < 2 or q["name"] in sys.argv[1].split(","):
        rough.draw("lamp", q["name"], q["eye"], q["at"], q["fov"], (960, 540))
