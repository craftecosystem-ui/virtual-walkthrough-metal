"""python hand.py: three lists for the engine, reckoned without shapes and without a bake.
beams.json   every lamp without a body, as `beams` in room.json: the first list of a bake left out those of kind "wash"
             The four of kind "lamp" in the halls are not written here: put them in from room.json at their own numbers, since shadow maps name a lamp by its number
flames.json  every flame: foot, height, how it leans and bends, and the colours of its three parts
stands.json  every stand with the place and the turn of its work (written by ring.py)"""
import json

import lamp

r = lambda v, k=4: [round(float(x), k) + 0.0 for x in v]
made = []
draw = lamp.flame


def flame(R, p, high, lean, bend, n):
    made.append((R.pre + str(id(R)), p, high, lean, bend))
    return draw(R, p, high, lean, bend, n)


lamp.flame = flame
lamp.Room.add = lamp.Room.surface = lambda *a, **k: None
R = lamp.room()
R.places()
beams = [{"at": r(l["at"], 3), "to": r(l["to"], 3), "power": r([l["power"] * c for c in l["colour"]], 3), "size": r(l["size"], 3), "spread": round(l["spread"], 2)} for l in R.lamps if l["kind"] != "lamp"]
west = {q[0] for q in made} - {R.pre + str(id(R))}
flames = []
for who, p, high, lean, bend in made:
    f = -1 if who in west else 1  # the west half is the east half seen in a mirror
    flames.append({"at": r([f * p[0], p[1], p[2]]), "high": round(float(high), 4), "lean": r([f * lean[0], lean[1]]), "bend": r([f * bend[0], bend[1]])})
say = {"skins": ["l-fire", "l-flame", "l-tip"], "parts": {"l-fire": [0, .36, [3.0, 2.2, .50]], "l-flame": [.36, .60, [3.4, 1.98, .19]], "l-tip": [.60, 1, [2.8, 1.05, .035]]}}
rows = lambda q: ",\n".join("  " + json.dumps(v) for v in q)
for name, text in (("beams", "[\n" + rows(beams) + "\n]\n"), ("flames", json.dumps(say)[:-1] + ', "flames": [\n' + rows(flames) + "\n]}\n")):
    with open(f"{name}.json", "w", encoding="utf-8", newline="\n") as o:
        o.write(text)
print(len(beams), "lamps,", len(flames), "flames,", len(west), "half turned")
