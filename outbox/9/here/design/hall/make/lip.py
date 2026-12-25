from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation

HERE = Path(__file__).resolve().parents[1]
light, lit = np.load(HERE / "room/light.npy"), np.load(HERE / "room-lip/light-new.npy", mmap_mode="r")
n = light.shape[0]
im = Image.new("1", (n, n))
pen = ImageDraw.Draw(im)
for f in ("lip", "wayrim", "way"):
    z = np.load(HERE / f"shapes/web/{f}.npz")
    for t in z["I"]:
        if z["P"][t][:, 1].min() < -.02:
            pen.polygon([(float(u) * n - .5, float(v) * n - .5) for u, v in z["L"][t]], fill=1, outline=1)
on = binary_dilation(np.asarray(im), iterations=2)
print("share of the light picture", round(float(on.mean()), 5), "mean before", light[on].astype(np.float32).mean().round(4), "after", np.asarray(lit)[on].astype(np.float32).mean().round(4))
light[on] = np.asarray(lit)[on]
np.save(HERE / "room/light.npy", light)
