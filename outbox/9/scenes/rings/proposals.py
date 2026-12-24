"""Works proposed for the stands, from the catalogue: python proposals.py  ->  proposals.md. The keeper of the works decides."""
import json
import re

from lib import HERE, PLAN, stands

WANT = {
    "house": "521be39e 75eaa126 eab2fdae 5347af67 33e751c2 2d47c429 d501c3ff a66727c1 0ae67606 e91ef068 228ad237 eb7a757d 8dd94f39 922dbb78 fa99528d 8dfd561d 79558351 a24bcb6b c9244485",
    "market": "eb4366bd cde7d7de ad7f2fab bd1e9053 756916ba bdbad12e 98a093f6 11e31180 2d57be8a pit-1987 6270cfa5 0a2f978c 5edea20c e01b90e2 9de10f1e b94f6374 553e3206",
    "field": "7ef62203 9ee22268 9b282063 5ac9bfc3 2792acba 80f66f2d a991ac44 b8724346 7e52d0f8 5691af09 f35a5e11 654ef520 c54b007b 58b2ee67 c4bd0761 c1d459a7 ad883c25 2a38228e fe4dcf84 3056e857",
}
c = json.load(open(HERE.parents[1] / "catalogue" / "catalogue.json", encoding="utf-8"))
c = c if isinstance(c, list) else c.get("entries", c.get("works"))
used = (HERE.parents[1] / "design" / "works.md").read_text(encoding="utf-8")
out = ["# Works proposed for the three rings", "", "All from `catalogue/catalogue.json`; none stands in `design/works.md` yet. Title, date, place and size are the catalogue's words. Nothing was downloaded.", ""]
for room, ids in WANT.items():
    out += [f"## {room.title()} ({len(stands(room))} stands)", "", "| Work | Date | Place | Size | Licence | Page |", "| --- | --- | --- | --- | --- | --- |"]
    n = 0
    for i in ids.split():
        e = next((e for e in c if i in e["id"]), None)
        if e is None:
            print("not in the catalogue", i)
            continue
        lic = e.get("licence", "")
        if i in used or not re.search(r"CC0|CC BY 4\.0", lic):
            print("left out", i, e["title"][:40], lic)
            continue
        n += 1
        out.append("| " + " | ".join(str(e.get(k) or "not given").replace("|", "/").replace("\n", " ") for k in ("title", "date", "place", "size", "licence", "link")) + " |")
    out += ["", f"{n} proposed; {len(stands(room)) - n} stands still want a work.", ""]
    print(room, n)
(HERE / "proposals.md").write_text("\n".join(out), encoding="utf-8")
