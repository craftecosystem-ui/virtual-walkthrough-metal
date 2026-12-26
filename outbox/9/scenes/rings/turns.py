"""How every work of the three rings is turned, from the drawing itself, for rooms that are baked already: python turns.py. Writes scenes/rooms/<room>/stands.json; every later room.json names it by itself."""
import json

import field
import house
import market
from lib import SCENES, stands

for R, lay in ((house.House, ("swings", "stands")), (market.Market, ("stands_",)), (field.Field, ("lay",))):
    r = R()
    for f in lay:
        getattr(r, f)()
    got = r.turned_to()
    (SCENES / "rooms" / r.me / "stands.json").write_text(json.dumps(got, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(r.me, len(got), "of", len(stands(r.me)), "; none for", [q["id"] for q in stands(r.me) if q["id"] not in got])
