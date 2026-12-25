import json
import re
import struct
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
WEB = HERE / "../../../web"
OUT = HERE / "renders"
ORDER = ["mouth", "house", "market", "field", "voice", "body", "sky", "lamp"]
SAY = {
    "gong": ("Gilded and green bronze deck with waves of old colour; a black bronze side with silver and gold inlay; the table is polished dark metal with a sand figure on it.",
             "A round walking ring, r 4.55 to 9.6 m, round a table of r 4.4 m; rail at most 1.05 m high; two gates.",
             "Hammer marks and turned rings on the deck, worn paths, inlay with its own reflection, bevelled rim.",
             ["No picture of the gong by itself, from one metre: every picture so far shows it from the shaft.",
              "The table reads as polished stone from 6 m; that it is sand lying on metal shows only near by.",
              "One list of faces for every distance. The gong is always near when one stands on it, but from the upper rings it is not."]),
    "mouth": ("The post's own black bronze with gold niches.", "Only the post from the fire's floor to 7.89 m and the two leaves of the gate.", "Riveted plates, soot over the lamps, worn edges of the niches.",
              ["Never seen in a picture.", "Its light cannot be baked before the Round stands.", "The rim that closes the gap to the Round's ceiling (y 7.60 to 8.00) is the Round's part and is not built yet."]),
    "house": ("Green bronze lattice.", "Pots and ladles in the lattice, arches like an oven's mouth, ochre ground behind.", "Hammered plates, rivets, patina in the hollows, soot in the niches.",
              ["The new drawing was judged only as a flat sheet, not in the room.", "The lattice is much more open than before (59 % against 31 %): more light comes through, and the ground behind shows more.",
               "The door is the same in every storey; only the window above it speaks."]),
    "market": ("Blued steel lattice.", "Scales and pierced coins, gabled arches, cream ground behind.", "File marks, blue heat colours, punch marks on the coins, bright worn edges.",
               ["The new drawing was judged only as a flat sheet, not in the room.", "The lit cream ground was brightest at one height and made a white stripe through every bay; not seen again since.",
                "Thin cords of the scales may shimmer from afar; not looked at in the browser."]),
    "field": ("Tinned, silver-white lattice.", "Blades and mail in two tiers, pointed arches, red ground behind.", "Wiped tin, scratches, bare copper at the edges.",
              ["The new drawing was judged only as a flat sheet, not in the room.", "The rings of the mail are small and may shimmer from afar; not looked at in the browser.",
               "The only pictures, of 24 December, show the older cool light and the old shape."]),
    "voice": ("Bidri: black metal with silver.", "Waves in the lattice, bells on the band, waving arches, gold ground behind.", "Inlaid silver lines, file marks, dark patina.",
              ["The gold ground was louder than the bidri in the last picture; the new lattice does not change that.",
               "The upper lattice is the old one, so only the lower tier tells the new story.", "The new drawing was judged only as a flat sheet, not in the room."]),
    "body": ("Red copper lattice.", "Strings of beads in the lattice and round the arches, teal ground behind.", "Raised points, hammer marks, dark red patina.",
             ["The lattice is far more open than before (70 % against 30 %): whether the teal ground now shows or outshines the copper is not seen yet.", "The new drawing was judged only as a flat sheet, not in the room.",
              "The gate of the lamp storey above is a black hole until the ring of lamps is built."]),
    "sky": ("Night silver lattice.", "Orbits, dials and moons in the lattice, round arches, blue ground behind.", "Chased crescents, tarnish in the hollows.",
            ["The darkest storey: 9 of 255 in the view across on 24 December. Its lamps were raised; reckoned by hand 16 to 20, not proven by a picture.",
             "The upper lattice is the old one. Silver on blue is close to one tone there.", "On the boss the chased petals run behind the thin crescents and disturb them."]),
    "lamp": ("Every bay another metal: green, silver, red copper, blued, bidri.", "Mixed lattices under a gilded lotus lid with the round opening to the crown.", "Hammered petals, worn gilding, niches with soot.",
             ["The gate opens to a stand-in: the ring of lamps is not built, and looks along the joints end there in the open.",
              "The joint between the lid and the crown's kerb needs a look by both sides: some looks meet the crown's faces from behind, and 0.69 of 28 m overlap by only 1 cm.",
              "The petals of the lid are pressed as a picture and flat at their edges when seen from below."]),
}


def lines(name):
    f = OUT / f"count-{name}.txt"
    return f.read_text(encoding="utf-8").splitlines()


def glb(path):
    b = path.read_bytes()
    j = json.loads(b[20:20 + struct.unpack_from("<I", b, 12)[0]])
    acc = j["accessors"]
    return sum(len(m["primitives"]) for m in j["meshes"]), sum(acc[p["indices"]]["count"] // 3 for m in j["meshes"] for p in m["primitives"])


def dark(id_):
    out = []
    for v in "ab":
        f = OUT / f"s-{id_}-{v}.png"
        if f.exists():
            out.append(int(np.percentile(np.asarray(Image.open(f).convert("RGB"), float) @ [.2126, .7152, .0722], 10)))
    return out


def card(id_):
    room = "gong" if id_ == "gong" else f"shaft-{id_}"
    here = WEB / "rooms" / room
    q = json.loads((here / "room.json").read_text(encoding="utf-8"))
    metal, shape, trace, weak = SAY[id_]
    draws, near = glb(here / "room.glb")
    far = glb(here / "distant.glb")[1] if (here / "distant.glb").exists() else None
    names = list(q["skins"])
    folders = [here if id_ == "gong" else WEB / "skins" / n for n in names]
    files = [f for n, d in zip(names, folders) for f in d.glob(f"{n}-*.png" if id_ == "gong" else "*.png")]
    skins = sum(f.stat().st_size for f in files) / 1e6
    form = sum(f.stat().st_size for f in here.glob("*.glb")) / 1e6
    thick = 0 if id_ == "gong" else sum("thick" in json.loads((d / "skin.json").read_text(encoding="utf-8")) for d in folders)
    text = lines("shape")
    at = next(i for i, l in enumerate(text) if l.startswith(f"{id_}:"))
    faces, edges = text[at], text[at + 1]
    plane = next(l for l in text[at + 1:] if "same plane" in l)
    needles = re.search(r"needles (\d+)", faces)[1]
    least = re.search(r"least height ([\d.]+)", faces)[1]
    corners = re.search(r"with a corner on them (\d+)", edges)[1]
    level = re.search(r"mm: ([\d.]+) of", plane)[1]
    views = [l.split(": ", 1) for l in lines("view") if l.startswith(f"{id_} ")]
    behind = [l for l in lines("behind") if l.startswith(f"{id_}:")]
    gaps = [l for l in lines("gaps") if l.startswith(f"{id_}:")]
    over = [l for l in lines("overlap") if l.startswith(f"{id_}:")]
    lists = [l for l in lines("lists") if l.startswith(f"{id_} distant")]
    faults = [l[2:] for l in (here / "check.txt").read_text(encoding="utf-8").splitlines() if l.startswith("- ")]
    lit = (OUT / f"lit-{room}.sha").exists()
    d = dark(id_)
    t = [f"# {room}", "", "Written by `design/bell/shaft/cards.py` from the counts in `design/bell/shaft/renders/count-*.txt`. Counted means counted by a program, not seen.", "",
         "| | |", "|---|---|",
         f"| Metal | {metal} |", f"| Shape and ground | {shape} |", f"| Maker's trace | {trace} |",
         "| Works | None. The storeys and the gong carry no work of the collection. The niches hold lamps. |",
         f"| Triangles | {near:,} near" + (f"; {far:,} from 16 m on" if far else "; one list only") + " |",
         f"| Draws, materials | {draws} draws, {len(names)} surfaces" + (f", {thick} of them thick pierced walls" if thick else "") + " |",
         "| Looks into pictures per point | Read from the shader, not measured: 9 to 11 for metal" + ("; thick pierced walls up to 13 more within 5 to 8 m" if thick else "") + " |",
         f"| Weight | shape {form:.1f} MB; surfaces {skins:.0f} MB as PNG sources" + ("" if id_ == "gong" else ", most of them shared between storeys") + ". What loads before and after the door is not known until the packer has run. |",
         "| Mirrors | No real mirror. Reflections come from one stored panorama. |",
         "| Seen from | " + ("Every storey, wherever it stands; from the ring gates when it has stopped there." if id_ == "gong" else "The gong while it stands here or lower; one storey higher, only the strip beside the gong's edge; the ring behind when the gate is open.") + " |",
         "| `room-check.mjs` | " + "; ".join(faults) + ". " + ("" if lit else "The light and the panorama are missing because the old ones no longer fitted the shape. ") + "The plan's name for the room is agreed with the engine. |",
         f"| Joints | Counted: {corners} corners in the middle of an edge" + (f"; {gaps[0].split(': ', 1)[1]}" if gaps else "") + ". " + ("The gong lies in every storey's count; no look finds a slit in it." if id_ == "gong" else "Not counted by itself: the Round, which closes round it, is not built." if id_ == "mouth" else "The looks into the open all end in the lamp storey: at its gate, where the ring of lamps is not built" + (", and at the lid, because the crown is loaded only from the lamp storey." if id_ != "lamp" else ". Those from behind are nearly all faces of the crown.")) + " " + (f"Overlaps of 5 cm where storeys, gates and doors meet: {over[0].split(': ', 1)[1]}." if over else "Overlaps not counted: the neighbour is not built.") + " |",
         f"| Needles | Counted: {needles}; the lowest face is {least} mm high |",
         f"| Same plane | Counted: {level} m² within 4 mm |"]
    if behind:
        b = re.search(r"places, (\d+) at a face", behind[0])[1]
        t.append(f"| Faces from behind | Counted: {b} of 128,000 looks from 64 places at eye height |")
    if lists:
        m = re.search(r"([\d.]+) for 99 of 100, ([\d.]+) at most; from 16 m on ([\d.]+) and ([\d.]+) points; over half a point ([\d.]+) %", lists[0])
        t.append(f"| Error of the far list | Measured: {m[1]} mm for 99 of 100 places, {m[2]} mm at most; at 16 m {m[3]} and {m[4]} points of a 1080-line picture. Over half a point on {m[5]} % of the places |")
    t.append("| Darkest tenth | " + (f"Below {d[0]} of 255 in the view across, {d[1]} in the view up, in the Blender pictures of 24 December (old shape and light). Not measured in the browser |" if d else "Not measured |"))
    t += [f"| Light | {'Baked for this shape' if lit else 'Not baked for this shape'} |", "| Time on the Radeon | Standing: not timed yet. Turning: not timed yet. Walking: not timed yet |",
          "| Pictures looked at | " + ("None. Not looked at" if id_ == "mouth" else "Only in the storeys' pictures of 24 December, before the changes of 25 December. Not looked at since" if id_ == "gong" else f"`s-{id_}-a.png` and `s-{id_}-b.png` of 24 December, before the changes of 25 December. Not looked at since, and never in the browser") + " |", ""]
    if views:
        t += ["## Views", "", "Counted at 1920 x 1080, 60 degrees, with everything loaded that belongs to the stop. \"Runs a point\" is reckoned from the faces for blocks of 2 x 2 points; it is not a time.", "", "| View | Faces sent | In the picture | Seen | Smaller than 16 points | Runs a point |", "|---|---|---|---|---|---|"]
        for name, l in views:
            m = re.search(r"(\d+) faces sent, (\d+) in the picture, (\d+) seen, (\d+) smaller than 16 points on (\d+) % of the picture, runs a point ([\d.]+)", l)
            t.append(f"| {name.split(' ', 1)[1]} | {int(m[1]):,} | {int(m[2]):,} | {int(m[3]):,} | {int(m[4]):,}, on {m[5]} % of the picture | {m[6]} |")
        t.append("")
    t += ["## The three weakest things", ""] + [f"{i}. {w}" for i, w in enumerate(weak, 1)] + [""]
    (here / "card.md").write_text("\n".join(t), encoding="utf-8", newline="\n")
    print(room, near, far, draws, len(names), thick, faults)


for k in ["gong"] + ORDER:
    card(k)
