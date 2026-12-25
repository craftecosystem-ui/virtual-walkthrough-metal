import json

import numpy as np

import shapes
from base import H, q
from form import BELLS
from paint import V, save
from solid import faces

TONES = (.04, .08, .16, .32, .64, 1.28)
COLOURS = ((.98, .765, .35), (.98, .80, .35), (.98, .84, .35), (.98, .88, .35), (.98, .92, .35), (.96, .585, .1225), (.98, .516, .157), (.98, .594, .157))
fence = shapes.fence


def hang():
    fence()
    t = json.loads((BELLS / "skins/gold/table.json").read_text(encoding="utf-8"))
    m = np.repeat(np.array(TONES) / TONES[-1], 16)[:, None] * np.ones((1, 96))
    a, w, h = np.radians(155), .36, 1.8
    p, r = H.at(a, 5.9, .80), None
    out = H.at(a, 6.9, .80) - p
    side = np.cross([0, 1.0, 0], out)
    for i, c in enumerate(COLOURS):
        save("gold", f"patch{i}", np.zeros((96, 96, 3)), 1.0, 0, np.zeros((96, 96, 2), np.float32), (w, h), t, glow=(m, V(*c) * TONES[-1]), f0=0)
        x = (i - 4) * w
        P = np.array([[p + side * (x + u) + [0, v, 0] for u in (.01, w - .01)] for v in (0, h)])
        q.add("patch", f"patch{i}", P, np.broadcast_to(out, (2, 2, 3)), np.array([[(u, v) for u in (.01, w - .01)] for v in (0, h)]), faces(2, 2))


shapes.fence = hang
