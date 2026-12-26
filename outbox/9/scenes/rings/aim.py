"""The strength of the lamps over the Field's stands, for the list the page lights its works by (`rooms/field/beams.json`).

    python aim.py <room.json of the bake>      writes rooms/field/beams.json

The room's own light is baked and stays. A work in the page is lit by its own two lamps, not by the broad ones of the room, so each pair is set by the shape of its work:
what lies flat turns its face to the lamps and needs little; what stands upright needs two to three times as much; bare smooth metal mirrors the room, and stronger lamps only give it harder glints.
Not named: the pair stays as baked. Under three stands the ring of light is narrower, so that less of it falls past the table.
"""
import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).parent
# stand of the Field: what its two lamps give, against the bake
TIMES = {
    "east-1": 2.48, "east-2": 16.9, "east-4": 2.37, "east-5": 4.32, "east-6": 24.59, "east-8": 2.63, "east-9": 2.42, "east-11": 1.5, "east-12": 2.46, "east-13": 1.57, "east-15": 1.3, "east-16": 2.17, "east-17": 0.7, "east-18": 2.69, "east-19": 2.22, "east-20": 2.41, "east-21": 2.49, "east-22": 2.85, "east-23": 1.87,
    "west-1": 1.61, "west-2": 3.02, "west-3": 2.63, "west-4": 0.6, "west-5": 2.4, "west-6": 3.51, "west-7": 0.73, "west-8": 0.69, "west-9": 1.71, "west-10": 2.32, "west-11": 1.82, "west-12": 0.7, "west-13": 1.84, "west-14": 2.44, "west-15": 1.64, "west-16": 1.61, "west-17": 1.43, "west-18": 2.39, "west-20": 2.37, "west-21": 0.71, "west-22": 0.88,
    "herald-south": 1.46,
}
NARROW = {"west-3": 14, "west-4": 14, "herald-south": 14}  # degrees, 17 in the bake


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


if __name__ == "__main__":
    places = {s["id"]: (s["x"], s["z"]) for s in json.loads((HERE / "../../design/plan.json").read_text(encoding="utf-8"))["stands"]}
    lamps = aim(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))["beams"], places)
    (HERE / "../rooms/field/beams.json").write_text("[\n" + ",\n".join(json.dumps(q) for q in lamps) + "\n]\n", encoding="utf-8", newline="\n")
