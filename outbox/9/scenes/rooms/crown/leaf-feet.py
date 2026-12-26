"""The feet of the leaves and the height of their backs, for the maker of the outside: writes leaf-feet.json."""
import json
from pathlib import Path

import numpy as np

from lotus import LEAVES, Leaf

EDGE, FLOOR_END = 12.66, 65.72
RADII = [12.66, 13.0, 13.4, 14.0, 15.0, 16.2, 18.0, 20.0, 24.0]
out = {}
for me in LEAVES:
    f = Leaf(me, rows=1400)
    P = f.place(np.linspace(-1, 1, 201), -.05, 0).reshape(-1, 3)
    r, d = np.hypot(P[:, 0], P[:, 2]), (np.degrees(np.arctan2(P[:, 0], -P[:, 2])) - f.az + 180) % 360 - 180
    k = np.abs(P[:, 1] - FLOOR_END) < .012
    rows = [[q, *(round(float(v), 2) for v in (P[m, 1].min(), P[m, 1].max(), d[m].min(), d[m].max()))] for q in RADII for m in [np.abs(r - q) < .02]]
    i = int(P[:, 1].argmax())
    out[me] = {"azimuth": f.az, "foot": {"height": FLOOR_END, "radius": [round(float(r[k].min()), 2), round(float(r[k].max()), 2)], "degrees": [round(float(d[k].min()), 1), round(float(d[k].max()), 1)]}, "tip": {"radius": round(float(r[i]), 1), "height": round(float(P[i, 1]), 1)}, "back": rows}
told = {"what": "backs of the eight leaves, metres above the museum's zero; degrees from the leaf's own azimuth, clockwise from above", "floor ends at": {"radius": EDGE, "height": FLOOR_END}, "columns of back": ["radius", "lowest", "highest", "degrees from", "degrees to"], "leaves": out}
Path(__file__).with_name("leaf-feet.json").write_text(json.dumps(told, indent=1) + "\n", encoding="utf-8", newline="\n")
for me, q in out.items():
    print(f"| {me} | {q['azimuth']} | {q['foot']['radius'][0]} to {q['foot']['radius'][1]} | {q['foot']['degrees'][0]} to {q['foot']['degrees'][1]} | {q['back'][2][1]} | {q['back'][5][1]} | {q['back'][7][1]} | {q['tip']['radius']} / {q['tip']['height']} |")
