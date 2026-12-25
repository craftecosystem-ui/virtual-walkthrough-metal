import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE / "make"))
from measure import RINGS, Leg

WORDS = {
    "fire": ("Iron, poured", "Low flat arch, 2.51 m, in cast lengths: sharp flanges bolted back to back", "Sand grain, flash seams of the mould, tongues of metal that ran down the wall and froze there"),
    "mouth": ("Copper, hammered and riveted", "Round vault, 2.76 m; brass straps", "Hammer marks in two sizes, double rows of rivets, brown and a little green in the laps"),
    "house": ("Tinned sheet, folded, painted red", "A pleated sheet round the whole way: folds 15 cm deep every 60 cm, no ribs", "Paint worn to the tin on every crease and at the height of the hand; riveted seams"),
    "market": ("Hoop iron, strapped and nailed", "A lean-to: T-irons spring from the outer wall and are nailed high on a smooth inner wall, 2.95 m", "Woven straps with a nail at each crossing, a row of stamped coins"),
    "field": ("Steel plates, lapped like armour", "Pointed vault, 2.98 m; every plate laps over the next", "Scales with ridge and rivet, five rows with brass edges"),
    "voice": ("Brass, spun", "A low flat ceiling, 2.42 m, opened by a row of bells one walks under, from 0.70 m deep at the foot to 1.25 m at the top; every second one is lit from its clapper", "Strings of brass and iron in courses of five along the climb, over bronze bridges, before a dark ground; three of them stand free and end at wrest pins"),
    "body": ("Silver over black, chased and beaded", "A string of hollow beads, 2.50 m at the throats, swelling by 20 cm all round between them", "Pearls, rosettes, punched ground; plain beaten sheet above and below"),
    "sky": ("Blued steel, pierced", "A slot: shoulders draw in above the head to 72 cm and rise to 5.0 m, low again at both doors", "Temper colours, star holes that glow, thicker towards the crown"),
}
EXTRA = {
    "mouth": "Panes of honey-coloured glass in a wheel of brass and iron; no view is meant.",
    "house": "Panes of honey-coloured glass near the foot; no view is meant.",
    "field": "Landing: a niche one steps into, open to the hollow of the great bell, over the crowns of the eight bells. Needs the opening in the outer room's wall.",
    "voice": "Landing: a niche one steps into, open to the hollow of the great bell, level with its strings of small bells. Needs the opening in the outer room's wall.",
    "body": "Looks back: half way up, a disc of polished speculum metal on the outer wall.", "market": "Landing: open door to the span over the bells.",
    "sky": "Holds the landing of the Lamps at its top as well.",
}
WEAK = json.loads((HERE / "make/weak.json").read_text(encoding="utf-8")) if (HERE / "make/weak.json").exists() else {}


def card(me):
    ring, _, side = me.split("-")
    g = Leg(ring, side)
    d = HERE / "trial/rooms" / me
    say = json.loads((HERE / "shapes" / me / "say.json").read_text())
    ch = (HERE / "shapes" / me / "check.txt").read_text(encoding="utf-8").strip().split("\n")
    rc = d / "check.txt"
    rc = [q for q in rc.read_text(encoding="utf-8").split("\n") if q.startswith("- ")] if rc.exists() else ["not run"]
    a, b, c = WORDS[ring]
    grab = lambda k: next((q.strip() for q in ch if q.strip().startswith(k)), "not run")
    pics = sorted(p.name for p in (HERE / "see").glob(f"look-{me}-*.png"))
    skins = json.loads((d / "room.json").read_text())["skins"]
    mb = sum(f.stat().st_size for s in skins for f in (HERE / "trial/skins" / s).glob("*.png")) / 1e6
    r = say["room"]
    rows = [
        ("Metal", a), ("Shape", b), ("Maker's trace", c),
        ("Steps", f"{g.n} risers of {g.rise * 1000:.0f} mm, going {g.going:.2f} m, three paces of {(2 * g.rise + g.going) / 3:.2f} m; from {g.y0} to {g.y1} m"),
        ("Up or down", "West, the way up: smooth drawn rail, single great ribs" if side == "west" else "East, the way down: twisted rail, great ribs in pairs, walls with bands and wear of their own, every second window, lamps in another step"),
        ("Hand", f"One bronze wire on both sides, {dict(zip(RINGS, (60, 55, 50, 45, 40, 35, 30, 24)))[ring]} mm thick, axis 0.92 m above the slope"),
        ("Special", EXTRA.get(ring, "None: a plain way.")),
        ("Triangles", f"{r['triangles']:,} near; {say['far']['triangles']:,} far"),
        ("Draws, skins", f"{r['meshes']} meshes in four lengths; {say['skins']} skins, all of the one material (colour, rough, relief, metal, glow)"),
        ("Megabytes", f"shape {r['MB']} near, {say['far']['MB']} far; skins {mb:.0f} as PNG sources, shared ones counted. After packing: not known"),
        ("Lamps", f"{say['lamps']} with bodies, {say['beams']} beams, {say['windows']} windows in the flight"),
        ("Stored light", f"{say['cm a point in the vault']} cm a point in the vault at 2,048; not baked"),
        ("Mirrors", "No real mirror. One panorama from the middle, turned with the place; not taken"),
        ("Seen from", "Its own landing, the flight that arrives there, the ring's hall through the door, the flight that leaves at its top"),
        ("`check.py`", ch[0].split(": ", 1)[1]), ("Walk", grab("walk:")), ("Looks", grab("looks:")),
        ("Joints, near", "; ".join(q.strip().split("  ")[0] for q in ch[1:4])), 
        ("`room-check-next.mjs`", " / ".join(q[2:] for q in rc) or "holds"),
        ("Darkest tenth", "; ".join(json.loads((HERE / "shapes" / me / "dark.json").read_text())["rows"]) + ". Reckoned from the lamps by `make/dark.py`, not baked" if (HERE / "shapes" / me / "dark.json").exists() else "not run"), ("Time on the Radeon", "Not timed yet"),
        ("Pictures looked at", (", ".join(pics) or "none") + ". Drawn by `look.py` on the processor: shape and pattern only, no true light or mirroring"),
    ]
    text = f"# {me}\n\nWritten by `make/cards.py`. Counted by programs unless it says seen.\n\n| | |\n|---|---|\n" + "\n".join(f"| {k} | {v} |" for k, v in rows) + "\n\n## The weakest things left\n\n" + "\n".join(f"{i + 1}. {q}" for i, q in enumerate(WEAK.get(ring, []) + WEAK.get("all", []))) + "\n"
    (d / "card.md").write_text(text, encoding="utf-8")


for p in sorted((HERE / "trial/rooms").iterdir()):
    card(p.name)
    print(p.name)
