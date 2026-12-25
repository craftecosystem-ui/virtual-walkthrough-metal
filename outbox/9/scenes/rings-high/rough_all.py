import json, sys
import rough
from ring import OUT
me = sys.argv[1]
for q in json.loads((OUT / me / "room.json").read_text())["shots"]:
    if len(sys.argv) < 3 or q["name"] in sys.argv[2].split(","):
        rough.draw(me, q["name"], q["eye"], q["at"], q["fov"], (960, 540))
