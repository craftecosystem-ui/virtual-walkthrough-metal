"""Works proposed for the stands, from the catalogue: python proposals.py  ->  proposals.md and works.json. The keeper of the works decides.

A line of WANT is one stand: the work's number and its true width, height and depth in centimetres as it would stand or lie.
Where the source gives fewer measures, the missing ones are marked ~ and are only judged by eye. A + puts small things together on one stand.
"""
import json
import re

from lib import HERE, stands

READ = "2026-12-25"
WANT = {
    "house": """
5fdcdf1d 15 10.5 15 + c68c6a92
521be39e 43 25.5 43
33e751c2 ~14 14.5 68.5
75eaa126 47 27 47
eab2fdae 28.8 25.6 28.8
2d47c429 44 ~8 81
5347af67 ~18 17 ~18
dc05db12 35 37 35
zen1766926 ~24 33 ~20
d501c3ff 27 8 ~40
a66727c1 20.5 14 20.5
0ae67606 23 14 23
e91ef068 21 13.8 21
228ad237 22 15 ~22
eb7a757d 36 45.5 36
8dd94f39 15.4 10.6 15.4
7538d3df 14.5 17.5 14.5
922dbb78 40 46 ~14
fa99528d 43 80 ~16
4300e320 12.5 ~10 17
79558351 39 46 16
a24bcb6b 48 65 48
c9244485 14.3 12.5 ~8
dc37e952 8.25 9.7 ~8.25
f9d8dcff 8.4 23 8.4
991c65a1 14 23 14
0a76838f ~12 16 ~12
30ac56b5 ~13 17.5 ~11
5802382f 32 4 32
741303dd 23.2 ~8 23.2
ff2a57c5 5.9 13 5.9
24943783 3.5 ~3 30.5""",
    "market": """
c695cd4d ~7 10 ~11
ed831937 16 1.3 ~2 + cdb70a7b 7.5 ~2 7.5
f35af8dc 5.2 1 ~1 + 8b342c6a 5.2 1 ~1
52029dd7 1.644 ~.3 1.644 + 080bb9dc 1.774 ~.3 1.774
6526d00a 1.42 ~.2 1.42
9fc93473 2.66 ~.4 2.66 + 38bde23c 2.62 ~.4 2.62 + 6c7a54bf 2.61 ~.4 2.61
e99f78a9 2.208 ~.3 2.208 + d9cda5e3 1.786 ~.4 1.786
8887c793 1.61 ~.2 1.61 + 28bed12e 1.53 ~.2 1.53 + 15355f83 1.71 ~.2 1.71
b571a7de 2.1 ~.2 2.1
246c197f ~15 24.1 ~12
cde7d7de 20 44 23
eb4366bd ~6 9.5 ~6
bd1e9053 14 23 6
98a093f6 27 23 3.5
756916ba ~8 12 ~4
ad7f2fab ~8 9.5 ~3
bdbad12e 5 9 ~3
2d57be8a ~8 10.8 ~4
11e31180 ~3 ~3 15.6 + 6270cfa5 2.99 .67 5.36 + 0a2f978c 3.37 ~.8 5.3
pit-1987 3 ~.8 3.5
5edea20c 2.65 3.5 2.65
9de10f1e 1.399 ~.2 1.399 + b94f6374 2.6 ~.2 2.6 + 553e3206 4.12 ~.2 4.12 + e01b90e2 3.5 ~.3 3.5""",
    "field": """
7ef62203 ~18 118 ~5
f29de046 ~6 46.36 ~3
e22ad4e9 78 ~18 ~4
42c25921 25.4 ~3 ~14 + f2df9cdd 19 ~3 ~12
f1bcc72b 24 28 26.5
bc942052 ~20 100.1 ~5
1aef1f1a ~14 100.87 ~12
b6a87326 ~22 119.08 ~12
4c7b26c8 ~10 91.5 ~9
50c746ca 12.8 42.5 .53
b5ed913d 14.79 5.17 5.28
d4317629 8 ~8 ~.6
9ee22268 3.9 80 ~2
9b282063 5.2 86 ~2
5ac9bfc3 3.9 53.7 ~2
2792acba 9.4 91.7 ~3
80f66f2d ~9 91 ~3
a991ac44 6.2 35 ~3
b8724346 4.9 20.1 ~3
7e52d0f8 5 26.6 .5
5691af09 ~6 29.6 ~2.5
f35a5e11 3.4 31 2.2
654ef520 20 ~8 20
c54b007b 65 65 ~5
58b2ee67 21 20 28.2
c4bd0761 33.5 34 23
c1d459a7 21.5 26.5 ~28
ad883c25 ~22 24 ~30
2a38228e 20.5 34 48.5
fe4dcf84 ~18 21.5 ~26
3056e857 35 42.3 ~18""",
}
# what the source itself says, where the catalogue is short of it
NOTE = {
    "ed831937": "worn by women of the Banjara people, Hampi, Karnataka", "cdb70a7b": "worn by women of the Banjara people, Hampi, Karnataka",
    "f35af8dc": "worn by women of the Banjara people, Hampi, Karnataka", "8b342c6a": "worn by women of the Banjara people, Hampi, Karnataka",
    "c695cd4d": "a zebu; height only 'approx.' at the source", "9fc93473": "Shiva (Oesho) on the reverse: hand height, never low", "38bde23c": "the goddess Nana on the reverse: hand height, never low",
    "15355f83": "Zeus on the reverse", "50c746ca": "the source says it was never usable as a weapon", "eb4366bd": "the head of Herakles", "c54b007b": "the source gives 65 cm across; the 0.5 mm of the catalogue is the thickness of the metal",
    "5fdcdf1d": "one work in two parts, box and lid", "24943783": "a shepherd's knife, once Jan Krzeptowski Sabala's",
}
LEFT = """The catalogue holds more things from India and its neighbours which cannot be hung yet, because their pages give no size: the Jaipur mohur coin die `27e6eca9`, the betel nut cutter from Gujarat `3b312864`, the brass singardan box `1fc19c7f`, the hand bell `0e38f4e9`, the spearhead `1afd3db8`, two singing bowls `52228c0d` `80f09dd8`, the Thai pewter vase `878c1334` and the musket plate of the Rooswijk `412fccc9`. Their scanners would have to be asked.

Left out: the socketed axe `f05d6840` (its page says non-commercial, the catalogue says CC BY 4.0), the Luristan dagger `556ea7ee` (its page names two different regions), the candleholder `8dfd561d` (the catalogue has two different lengths for it; the museum's own scan `4300e320` stands instead), the hanging cauldron `si-48cbf5` (its page could not be opened)."""


c = json.load(open(HERE.parents[1] / "catalogue" / "catalogue.json", encoding="utf-8"))
c = c if isinstance(c, list) else c.get("entries", c.get("works"))
used = (HERE.parents[1] / "design" / "works.md").read_text(encoding="utf-8")


def find(i):
    e = next((e for e in c if e["id"].startswith(i) or i in e["id"]), None)
    if e is None or i in used or not re.search(r"CC0|CC BY 4\.0", e.get("licence", "")):
        raise SystemExit(f"{i} is not in the catalogue, stands elsewhere or is not open")
    return e


if __name__ == "__main__":
    out = ["# Works proposed for the three rings", "", f"All from `catalogue/catalogue.json`; none stands in `design/works.md`. Each work's own record was read at its source on {READ}: it can be had, its licence is CC0 or CC BY 4.0, and its size stands there or on the museum's own page. Nothing was downloaded.", "", LEFT, ""]
    plain = {}
    for room in WANT:
        rows = [[(q.split()[0], q.split()[1:]) for q in line.split(" + ")] for line in WANT[room].strip().splitlines()]
        at = stands(room)
        if len(rows) > len(at):
            raise SystemExit(f"{room}: more works than stands")
        out += [f"## {room.title()} ({len(at)} stands)", "", "| Stand | Work | Date | Place | Size | Licence | Page |", "| --- | --- | --- | --- | --- | --- | --- |"]
        big = sorted(range(len(rows)), key=lambda k: -max([float(v.strip("~")) for _, m in rows[k] for v in m]))
        wide = sorted(range(len(at)), key=lambda k: (-at[k]["r"], int((re.findall(r"\d+$", at[k]["id"]) or [0])[0]), at[k]["id"]))
        spot, plain[room] = dict(zip(big, wide)), {}
        for k in sorted(spot, key=lambda k: spot[k]):
            s, box = at[spot[k]], []
            for i, m in rows[k]:
                e = find(i)
                note = NOTE.get(i)
                out.append("| " + " | ".join([s["id"], *(str(e.get(q) or "not given").replace("|", "/").replace("\n", " ") + (f" ({note})" if q == "title" and note else "") for q in ("title", "date", "place", "size", "licence", "link"))]) + " |")
                if m:
                    box.append([round(float(v.strip("~")) / 100, 4) for v in m])
            plain[room][s["id"]] = box
        out += ["", f"{sum(len(r) for r in rows)} works on {len(rows)} stands; {len(at) - len(rows)} stands still want a work.", ""]
        print(room, sum(len(r) for r in rows), "works", len(rows), "stands of", len(at))
    (HERE / "proposals.md").write_text("\n".join(out), encoding="utf-8")
    (HERE / "works.json").write_text(json.dumps(plain, indent=1), encoding="utf-8")
