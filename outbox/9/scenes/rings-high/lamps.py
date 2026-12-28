"""The list of lamps for the packer, after the bake: python lamps.py <room.json of the bake> <list to write> [<number of a lamp>=<how many times its power> ...]
`beams` of a bake holds the lamps that aim at something. The bell-shaped hall lamps stand in `lamps` alone, so no metal shows their gleam, and a work beside them gets no light of its own.
Here each stands in the place the bake gave it, for the shadow maps name a lamp by its number; one the bake does not list follows at the end. Each shines as a wide cone downwards, because its bell shuts off what goes up. The stored light has them already.
The Voice: 274=2.2 275=2.2 285=1.4 286=1.4 518=.4 520=.4 522=.15 523=.15"""
import json
import sys

WARM = (1, .82, .60)  # the colour of every bell_lamp in parts.py and voice.py


def whole(room):
    # + 0.0: no minus nought, the program tells it from nought
    r3 = lambda v: [round(float(x), 3) + 0.0 for x in v]
    hall = [l for l in room["lamps"] if l["kind"] == "lamp"]
    down = [{"at": r3(l["at"]), "to": r3([l["at"][0], l["at"][1] - 1, l["at"][2]]), "power": r3([l["power"] * c for c in WARM]), "cone": 170, "blend": .15} for l in hall]
    got, listed = [], set()
    for b in room["beams"]:
        i = next((i for i, l in enumerate(hall) if b.get("gleam") is False and i not in listed and max(abs(p - q) for p, q in zip(b["at"], l["at"])) < .01), None)
        listed.add(i)
        got.append({k: [c + 0.0 for c in v] if isinstance(v, list) else v for k, v in b.items()} if i is None else down[i])
    return got + [d for i, d in enumerate(down) if i not in listed]


if __name__ == "__main__":
    room = json.load(open(sys.argv[1], encoding="utf-8"))
    got = whole(room)
    for v in sys.argv[3:]:  # a lamp whose work came after the bake and is lit too much or too little
        i, k = v.split("=")
        got[int(i)]["power"] = [round(c * float(k), 3) for c in got[int(i)]["power"]]
    with open(sys.argv[2], "w", encoding="utf-8", newline="\n") as f:
        f.write("[\n" + ",\n".join(json.dumps(b) for b in got) + "\n]\n")
    print(sys.argv[2], len(room["beams"]), "lamps before,", len(got), "now")
