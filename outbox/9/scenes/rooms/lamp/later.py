"""python later.py: the lamps of the works that were not in the bake, by stand, written as `beams` in room.json are. They fall on the work alone and need no new bake.
Their strength is reckoned, not yet held against the works' own files. The works in the halls have none here: their niches already have a live lamp."""
import json

import lamp

r3 = lambda v: [round(float(x), 3) + 0.0 for x in v]
beams = lambda R: [{"at": r3(l["at"]), "to": r3(l["to"]), "power": r3([l["power"] * c for c in l["colour"]]), "size": r3(l["size"]), "spread": round(l["spread"], 2)} for l in R.lamps if l["kind"] == "beam"]
ready = set(lamp.READY)
now = {json.dumps(b) for b in beams(lamp.room())}
lamp.READY = {w[0] for s in lamp.WORKS.values() for w in s.values()} | {w[0] for w in lamp.HALLS.values()}
R = lamp.room()
out = {g["stand"]: {"work": g["work"], "beams": []} for g in R.guests if g["work"] not in ready}
for b in beams(R):
    if json.dumps(b) not in now:
        near = min(R.guests, key=lambda g: (g["at"][0] - b["to"][0]) ** 2 + (g["at"][2] - b["to"][2]) ** 2)
        out[near["stand"]]["beams"].append(b)
out = {k: v for k, v in out.items() if v["beams"]}
with open("beams-later.json", "w", encoding="utf-8", newline="\n") as f:
    f.write("{\n" + ",\n".join(f" {json.dumps(k)}: {json.dumps(v)}" for k, v in sorted(out.items())) + "\n}\n")
print(len(out), "stands", sum(len(v["beams"]) for v in out.values()), "lamps", len(now), "now")
