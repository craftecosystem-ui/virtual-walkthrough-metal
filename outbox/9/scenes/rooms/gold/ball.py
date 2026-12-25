import json

import numpy as np

import shapes
from base import F, q
from form import BELLS
from paint import flat
from parts import turned

fence = shapes.fence


def hang():
    fence()
    flat("gold", "ball", (.80, .80, .80), json.loads((BELLS / "skins/gold/table.json").read_text(encoding="utf-8")), rough=.6)
    s = next(s for s in F.stands if s["id"] == "gold-10")
    t = np.linspace(-np.pi / 2, np.pi / 2, 25)
    turned(q, "ball", "ball", np.stack([.13 * np.cos(t), .13 + .13 * np.sin(t)], 1), (s["x"], 1.10, s["z"]), 48)


shapes.fence = hang
