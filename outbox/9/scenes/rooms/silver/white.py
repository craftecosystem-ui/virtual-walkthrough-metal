"""Does the silver stay white? python white.py <picture>[@x0,y0,x1,y1] [...]   A part of the picture (shares of width and
height, from the top left; without it all above the lip) read as linear light: red against blue."""
import sys

import numpy as np
from PIL import Image


def judge(a, box=(0, 0, 1, .55)):
    a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    h, w = a.shape[:2]
    a = a[int(box[1] * h):int(box[3] * h), int(box[0] * w):int(box[2] * w)].reshape(-1, 3)
    g = a.mean(1)
    lit = a[(g > np.percentile(g, 60)) & (g < .95)]
    warm = np.log2((lit[:, 0] + .002) / (lit[:, 2] + .002))
    m, brown = float(np.median(warm)), float((warm > .45).mean())
    return m, brown, -.60 < m < .18 and brown < .15, float(np.percentile(g, 10))


if __name__ == "__main__":
    grey = np.random.default_rng(1).uniform(.2, .8, (90, 90, 1)) * np.ones(3)
    assert judge(grey)[2] and not judge(grey * [1, .8, .6])[2], "the test itself is broken"
    ok = True
    for q in sys.argv[1:]:
        f, _, box = q.partition("@")
        m, brown, good, dark = judge(np.asarray(Image.open(f).convert("RGB"), np.float64) / 255, *([[float(v) for v in box.split(",")]] if box else []))
        ok &= good
        print(q, f"red over blue {m:+.2f} stops, brown {brown:.0%}, darkest tenth {dark:.4f}", "white" if good else "NOT WHITE")
    sys.exit(not ok)
