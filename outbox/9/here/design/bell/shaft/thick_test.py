import sys
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

import shaft_skins as K
from weigh import peak

THICK, REACH = K.THICK, K.REACH
for name in sys.argv[1:]:
    d = K.SKINS / name
    im = Image.open(d / f"{name}-deep.png").convert("L")
    import json
    w, h = json.loads((d / "skin.json").read_text())["metres"]
    n = (min(im.width, 900), min(im.height, 900))
    px = w / im.width
    a = (np.asarray(im.crop((0, 0, *n)), np.float32) / 255 - .5) * 2 * REACH
    im.close()
    at = lambda p: map_coordinates(a, [p[:, 1] / px - .5, p[:, 0] / px - .5], order=1, mode="nearest")
    rng = np.random.default_rng(4)
    p = rng.uniform(.12, min(n) * px - .12, (40000, 2))
    p = p[at(p) < -.001]
    for deg in (15, 35, 55, 70):
        t = rng.uniform(0, 2 * np.pi, len(p))
        way, run = np.stack([np.cos(t), np.sin(t)], 1), np.tan(np.radians(deg))
        end = THICK * run
        true = np.full(len(p), np.inf)
        for s in np.arange(0, end, .0004):
            true[np.isinf(true) & (at(p + way * s) > -.0007)] = s
        s, got, live = np.zeros(len(p)), np.full(len(p), np.inf), np.ones(len(p), bool)
        for _ in range(9):
            q = -at(p + way * s[:, None])
            k = live & (q < .0007)
            got[k] = s[k]
            live &= ~k
            s = np.where(live, s + np.maximum(q, .0009), s)
            live &= s <= end
        got[live] = s[live]
        same = np.isfinite(true) == np.isfinite(got)
        both = np.isfinite(true) & np.isfinite(got)
        print(f"{name} {deg} deg: side seen {np.isfinite(true).mean():.0%}, wrong answer {1 - same.mean():.2%}, unfinished {live.mean():.2%}, depth off 95th {np.percentile(abs(true - got)[both], 95) / run * 1000 if both.any() else 0:.1f} mm")
print("memory", peak())
