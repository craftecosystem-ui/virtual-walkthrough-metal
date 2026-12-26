"""Takes the records of a room's archive of works over into design/works.json: python take.py <voice-2.zip> [works that stay out]
A record goes in when it names its holder and its stand; one that is there already is replaced. The models themselves stay outside the repository."""
import json
import sys
import zipfile
from pathlib import Path

MOVED = {"88d8a0c1": "east-12", "zen18949287": "east-2", "zen18949274": "east-3", "zen18949204": "east-4", "zen4560326": "east-5", "f35af8dc": "east-6", "zen18947577": "east-7", "zen18946766": "east-8", "zen18946798": "east-9", "zen18948056": "east-10", "zen18946607": "west-13", "tro-TS2049": "east-13", "tro-TS3539_A_1": "east-14", "tro-TS1123": "east-15", "tro-TS956": "east-16", "tro-TS1122": "east-17", "tro-TS748": "east-18", "tro-TS5253_A": "east-19", "tro-TS2134": "east-20", "tro-TS1126a": "east-21", "tro-TS1130": "east-22"}  # works that got another stand after their archive was packed
LIST = Path(__file__).resolve().parents[2] / "design" / "works.json"


def record(w, mark):
    s = w["size_m"]
    f = w["files"]
    steps = {k: {"file": f"web/pieces/{Path(f[k]['file']).name}", "triangles": f[k]["triangles"], "bytes": f[k]["bytes"]} for k in ("far", "near", "full") if k in f}
    where, stand = w["stand"].split("-", 1)
    stand = MOVED.get(w["id"], stand)
    return {
        "id": w["id"], "model": w["page"].rstrip("/").rsplit("/", 1)[-1].rsplit("-", 1)[-1], "title": w["title"], "titleAsGiven": None, "room": where, "spot": stand, "where": "as placed",
        "height": round(s["height_y"], 4), "width": round(s["width_x"], 4), "depth": round(s["depth_z"], 4), "sizeAsStated": w["size_stated"], "sizeFrom": w["size_from"], "sizeNote": w.get("size_note"),
        "sacred": w["sacred"], "game": w.get("game"), "weapon": False, "rest": w["rests"], "hold": w.get("hold"), "below": w["below_m"], "enlarged": w["enlarged"].get("times") if isinstance(w.get("enlarged"), dict) else None,
        "licence": w["licence"], "licenceLink": w["licence_link"], "licenceRead": w["licence_read"]["where"], "author": w["model_by"], "holder": w["holder"], "number": w["number"],
        "link": w["page"], "record": w["museum_page"], "date": w["date"], "place": w["place"], "material": w["material"], "unknown": [k for k in ("date", "place", "material") if not w[k]],
        "note": w.get("front_note"), "faults": w["faults"] or w.get("surface_note"), "mark": mark, "source": None, "onDisk": True, "sourceTriangles": f.get("full", f["near"])["triangles"], "files": steps,
        "made": {"turn": w["turn"], "scale": 1, "estimated": None, "normals": None, "notes": w["changes"]},
    }


def main(archive, *without):
    with zipfile.ZipFile(archive) as z:
        got = json.loads(z.read("sources.json"))
    d = json.loads(LIST.read_text(encoding="utf-8"))
    marks = {q["id"] if q["id"].startswith("zen") else q["id"][:8]: q.get("mark") for q in json.loads((LIST.parents[1] / "catalogue" / "catalogue.json").read_text(encoding="utf-8"))}
    new = [record(w, marks.get(w["id"])) for w in got["works"] if w["id"] not in without and w["holder"] and w.get("stand") and w["files"]]
    names = {q["id"] for q in new}
    twice = [q["id"] for q in d["works"] if q["id"] in names and q["room"] != got["hall"]]
    if twice:
        raise SystemExit(f"already in another room: {twice}")
    d["works"] = [q for q in d["works"] if q["id"] not in names] + new
    LIST.write_bytes((json.dumps(d, ensure_ascii=False, indent=1) + "\n").replace("\n", "\r\n" if b"\r\n" in LIST.read_bytes()[:400] else "\n").encode("utf-8"))
    for q in new:
        print(q["room"], q["spot"], q["id"], q["title"][:50], (q["width"], q["height"], q["depth"]), q["holder"][:50])


if __name__ == "__main__":
    main(*sys.argv[1:])
