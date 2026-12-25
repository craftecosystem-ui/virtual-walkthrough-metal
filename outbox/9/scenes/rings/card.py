"""Writes rooms/<room>/card.md from the logs of a run on GitHub: python card.py renders/run4 house [folder of the pictures, if from another round] [a note on them]"""
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
WORDS = json.loads((HERE / "cards.json").read_text(encoding="utf-8"))


def dark(f):
    """How bright the darkest tenth of a picture is at most, 0 to 255."""
    a = np.asarray(Image.open(f).convert("L"))
    return int(np.percentile(a, 10)), int(np.median(a)), round(float((a > 250).mean() * 100), 1)


run, me = Path(sys.argv[1]), sys.argv[2]
d = run / "checks" / me
check, count, build = ((d / f"{n}.txt").read_text(encoding="utf-8", errors="replace") for n in ("check", "count", "build"))
w = WORDS[me]
mb = re.search(r"([\d.]+) MB", build)
pics = sorted(Path(sys.argv[3] if len(sys.argv) > 3 else run).glob(f"pictures-{me}-*/{me}/*.png"))
grab = lambda p, t=count: (re.search(p, t) or [None, "not found"])[1]
out = [f"# Card, {me.title()}", "", *w["words"], ""]
out += ["## Counted by the machines", "",
        f"- Triangles: {grab(r'triangles: ([\d,]+)', check)} in the whole ring and both halls; {grab(r'far.glb: ([\d,]+)', check)} in the copy for far away.",
        *[f"- View {a}: {b}" for a, b in re.findall(r"view (\w+): (.*?)(?: \(walls.*)?$", count, re.M)],
        f"- Materials: {grab(r'triangles: [\d,]+ in (\d+)', check)}, one picture set each. Shape: {mb[1] if mb else '?'} MB before packing.",
        f"- T-joints: {grab(r'T-joints: (.*)')}", f"- Needles: {grab(r'needle faces: (.*)')}", f"- Faces in one plane: {grab(r'in one plane, closer than 5 mm: (.*)')}",
        "- `room-check.mjs`:", "", "```", check.strip(), "```", "",
        "## Pictures looked at", "", *([sys.argv[4], ""] if len(sys.argv) > 4 else []), "| Picture | Darkest tenth, up to (0 to 255) | Middle value | Burnt out, % |", "| --- | --- | --- | --- |"]
for p in pics:
    a, b, c = dark(p)
    out.append(f"| {p.stem} | {a} | {b} | {c} |")
out += ["", "Time on the Radeon: not timed yet.", "", "## The three weakest things left", "", *[f"{i + 1}. {t}" for i, t in enumerate(w["weak"])], ""]
f = HERE.parent / "rooms" / me / "card.md"
f.write_text("\n".join(out), encoding="utf-8")
print(f)
