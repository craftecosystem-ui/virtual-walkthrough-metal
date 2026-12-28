"""The lamps over the stands of Field and House, for the lists the page lights its works by (`rooms/field/beams.json`, `rooms/house/beams.json`).

    python aim.py <room.json of the bake>      writes the list of that room
    python aim.py softer <room> <stand> <times>   the lamps of one stand in the list as it is, after pictures of the page; number and order stay

The room's own light is baked and stays. A work in the page is lit by its own two lamps, not by the broad ones of the room, so each pair is set by the shape of its work:
what lies flat turns its face to the lamps and needs little; what stands upright needs two to three times as much; bare smooth metal mirrors the room, and stronger lamps only give it harder glints.
Not named: the pair stays as baked. Under three stands the ring of light is narrower, so that less of it falls past the table.
The House was baked while four of its places were still empty: their works get the pair the others have, from the same distances (`house.py`), and no light on the cushion changes.
"""
import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).parent
# stand of the Field: what its two lamps give, against the bake
TIMES = {
    "east-1": 2.48, "east-2": 11.49, "east-3": 0.68, "east-4": 2.04, "east-5": 2.94, "east-6": 24.59, "east-7": 0.52, "east-8": 1.83, "east-9": 2.42, "east-11": 1.1, "east-12": 2.46, "east-14": 0.71, "east-15": 1.3, "east-16": 1.51, "east-17": 0.7, "east-18": 2.69, "east-19": 1.54, "east-20": 1.67, "east-21": 2.49, "east-22": 2.32,
    "west-1": 1.61, "west-2": 2.05, "west-3": 2.63, "west-4": 0.4, "west-5": 1.63, "west-6": 2.74, "west-7": 0.69, "west-8": 0.69, "west-9": 1.76, "west-10": 1.61, "west-11": 1.82, "west-12": 0.7, "west-13": 1.84, "west-14": 2.44, "west-16": 1.61, "west-17": 4.0, "west-18": 2.39, "west-19": 0.71, "west-20": 1.64, "west-21": 0.71, "west-22": 0.88, "west-23": 0.71,
    "herald-south": 1.46,
}
NARROW = {"west-3": 14, "west-4": 14, "herald-south": 14}  # degrees, 17 in the bake

# place of the House: how strong, against an ordinary pair; the two bronzes are very dark, the box is matt and stands in the light already
LATE = {"house-east-22": 3.3, "house-east-23": 2.7, "house-east-24": .35, "house-east-18": .8, "house-east-8": 3, "house-east-6": .9}  # new ones last: shadow maps name the lamps by number
THIRD = {"house-east-6", "house-east-8", "house-east-18", "house-east-23", "house-east-24"}  # a faint one from behind besides


def aim(lamps, stands):
    """Every stand that is named has exactly two lamps of its own; order and number of the lamps stay."""
    for s in sorted(TIMES.keys() | NARROW.keys()):
        x, z = stands["field-" + s]
        own = [q for q in lamps if "cone" in q and math.hypot(q["to"][0] - x, q["to"][2] - z) < .05]
        assert len(own) == 2, (s, len(own))
        for q in own:
            q["power"] = [round(v * TIMES.get(s, 1), 2) for v in q["power"]]
            q["cone"] = NARROW.get(s, q["cone"])
    return lamps


def late(places):
    """The lamps of the works that came after the bake of the House."""
    seat = json.loads((HERE / "../rooms/house/stands.json").read_text(encoding="utf-8"))
    size = json.loads((HERE / "house-works.json").read_text(encoding="utf-8"))
    out = []
    for s, times in LATE.items():
        (x, z), a, v = places[s], math.radians(seat[s]["turn"]), size[s]["size"]
        front, side = (math.sin(a), math.cos(a)), (math.cos(a), -math.sin(a))
        to = (x, FLOOR + seat[s]["top"] + v[1] / 2, z)
        for way, off, high, power, warm in ((2.35, -1.25, 3.75, 600 * times, (1, .95, .87)), (1.55, 1.75, 3.6, 215 * times, (1, .88, .72)), (-1.9, .7, 3.6, 130 * min(1, times), (1, .86, .68)))[:3 if s in THIRD else 2]:
            at = (x + front[0] * way + side[0] * off, FLOOR + high, z + front[1] * way + side[1] * off)
            wide = 2 * math.degrees(math.atan(.62 * math.hypot(*v) / math.dist(at, to))) + 1.5
            out.append(dict(at=[round(q, 3) for q in at], to=[round(q, 3) for q in to], power=[round(1.41 * power * q, 2) for q in warm], cone=round(wide, 1), blend=.7))
    return out


FLOOR = 8.6  # of the House, in the heights of the museum


def softer(room, stand, times, places):
    """Judged by the page's own pictures of 2026-12-27: market-east-1 .6, market-east-9 .5, market-east-12 .7, house-east-1 .75."""
    f, (x, z) = HERE / f"../rooms/{room}/beams.json", places[stand]
    lines = f.read_text(encoding="utf-8").splitlines()
    n = 0
    for i, l in enumerate(lines):
        if not l.startswith("{"):
            continue
        q = json.loads(l.rstrip(","))
        if q.get("cone", 360) < 90 and math.hypot(q["to"][0] - x, q["to"][2] - z) < .05:
            q["power"] = [round(v * times, 2) for v in q["power"]]
            lines[i] = json.dumps(q) + ("," if l.endswith(",") else "")
            n += 1
    f.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print(f"{stand}: {n} lamps at {times} times")


if __name__ == "__main__":
    places = {s["id"]: (s["x"], s["z"]) for s in json.loads((HERE / "../../design/plan.json").read_text(encoding="utf-8"))["stands"]}
    if sys.argv[1] == "softer":
        softer(sys.argv[2], sys.argv[3], float(sys.argv[4]), places)
        sys.exit()
    room = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    lamps = {"field": lambda: aim(room["beams"], places), "house": lambda: room["beams"] + late(places)}[room["id"]]()
    (HERE / f"../rooms/{room['id']}/beams.json").write_text("[\n" + ",\n".join(json.dumps(q) for q in lamps) + "\n]\n", encoding="utf-8", newline="\n")
