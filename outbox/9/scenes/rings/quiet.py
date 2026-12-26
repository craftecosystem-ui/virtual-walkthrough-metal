"""Weaker lamps over two pale works of the Market, for the list the page lights its works by (`rooms/market/beams.json`).

    python quiet.py <room.json of the bake>      writes rooms/market/beams.json

The room's own light is baked and stays. A drawing shows the change when the room's job says "quiet": true; the room is then a little darker there than its bake.
"""
import json
import sys
from pathlib import Path

# place of the lamp, metres, and what is left of it
QUIET = [([16.55, 18.42, -1.2], .2), ([16.95, 18.38, 1.45], .2), ([17.2, 19.42, .12], .4), ([17.0, 19.35, 0], .1), ([16.8, 19.35, 0], .1),
         ([-16.55, 18.42, -1.2], .6), ([-16.95, 18.38, 1.45], .6), ([-17.2, 19.42, -.12], .7), ([-17.0, 19.35, 0], .55), ([-16.8, 19.35, 0], .55)]


def quiet(lamps):
    """Every place of the list has exactly one lamp; its power is lowered."""
    for at, k in QUIET:
        near = [q for q in lamps if max(abs(a - b) for a, b in zip(q["at"], at)) < .02]
        assert len(near) == 1, (at, len(near))
        p = near[0]["power"]
        near[0]["power"] = [round(v * k, 2) for v in p] if isinstance(p, list) else round(p * k, 2)
    return lamps


if __name__ == "__main__":
    lamps = quiet(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))["beams"])
    (Path(__file__).parent / "../rooms/market/beams.json").write_text("[\n" + ",\n".join(json.dumps(q) for q in lamps) + "\n]\n", encoding="utf-8", newline="\n")
