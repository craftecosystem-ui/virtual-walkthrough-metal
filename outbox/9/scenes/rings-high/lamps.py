"""The list of lamps for the packer, after the bake: python lamps.py <room.json of the bake> <list to write> [<number of a lamp>=<how many times its power> ...]
`beams` of a bake holds the lamps that aim at something. The bell-shaped hall lamps stand in `lamps` alone, so no metal shows their gleam, and a work beside them gets no light of its own.
Here they follow at the end of the list, so that the numbers of the others stay: each as a wide cone downwards, because its bell shuts off what goes up. The stored light has them already.
The Voice: 268=2.2 269=2.2 279=1.4 280=1.4 502=.4 504=.4 506=.15 507=.15"""
import json
import sys

WARM = (1, .82, .60)  # the colour of every bell_lamp in parts.py and voice.py


def whole(room):
    # + 0.0: no minus nought, the program tells it from nought
    r3 = lambda v: [round(float(x), 3) + 0.0 for x in v]
    hall = [l for l in room["lamps"] if l["kind"] == "lamp"]
    named = [b for b in room["beams"] if b.get("gleam") is not False or not any(max(abs(p - q) for p, q in zip(b["at"], l["at"])) < .01 for l in hall)]  # a newer bake lists them itself, but without gleam
    named = [{k: [c + 0.0 for c in v] if isinstance(v, list) else v for k, v in b.items()} for b in named]
    return named + [{"at": r3(l["at"]), "to": r3([l["at"][0], l["at"][1] - 1, l["at"][2]]), "power": r3([l["power"] * c for c in WARM]), "cone": 170, "blend": .15} for l in hall]


if __name__ == "__main__":
    room = json.load(open(sys.argv[1], encoding="utf-8"))
    got = whole(room)
    for v in sys.argv[3:]:  # a lamp whose work came after the bake and is lit too much or too little
        i, k = v.split("=")
        got[int(i)]["power"] = [round(c * float(k), 3) for c in got[int(i)]["power"]]
    with open(sys.argv[2], "w", encoding="utf-8", newline="\n") as f:
        f.write("[\n" + ",\n".join(json.dumps(b) for b in got) + "\n]\n")
    print(sys.argv[2], len(room["beams"]), "lamps before,", len(got), "now")
