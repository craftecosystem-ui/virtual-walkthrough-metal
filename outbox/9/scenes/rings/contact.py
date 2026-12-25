"""All skins of a room on one sheet: python contact.py market"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw

from lib import HERE, OUT

me = sys.argv[1]
fs = sorted((OUT / "rooms" / me).glob("*-colour.png"))
fs = fs[:16]
W = Image.new("RGB", (4 * 400, -(-len(fs) // 4) * 420), "white")
for i, p in enumerate(fs):
    im = Image.open(p).convert("RGB")
    im.thumbnail((396, 396))
    W.paste(im, (i % 4 * 400, i // 4 * 420))
    ImageDraw.Draw(W).text((i % 4 * 400 + 4, i // 4 * 420 + 400), p.name, fill="black")
W.save(HERE / "renders" / f"skins-{me}.jpg", quality=88)
