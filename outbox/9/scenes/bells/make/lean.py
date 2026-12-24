import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
BELLS = Path(__file__).resolve().parents[1]
HALL = BELLS.parents[1] / "hall/skins"
OUT = BELLS / "skins/common"


def common():
    OUT.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(1)
    for name, size in (("beat", 2048), ("forge", 1024), ("plan", 2048), ("rub", 1024)):
        z = np.load(HALL / f"{name}.npz")
        k = z["sx"].shape[0] // size
        f = lambda a: a.reshape(size, k, size, k).mean((1, 3))
        K = .05 if name == "rub" else .5
        h = f(z["h"])
        lo, hi = np.percentile(h, [.5, 99.5])
        q = np.stack([f(z["sx"]) / (2 * K) + .5, f(z["sy"]) / (2 * K) + .5, (h - lo) / (hi - lo)], -1)
        q = np.clip(q * 255 + rng.random(q.shape) - .5, 0, 255).round().astype(np.uint8)
        Image.fromarray(q[::-1]).save(OUT / f"{name}.png")
        print(name, q.shape)
    a = np.load(HALL / "stain.npy")
    a = a.reshape(1024, 2, 1024, 2, 4).mean((1, 3))
    Image.fromarray((np.clip(a[..., :3], 0, 1) * 255).round().astype(np.uint8)[::-1]).save(OUT / "stain.png")


def half(folder, names, px):
    d = BELLS / "skins" / folder
    (d / "small").mkdir(exist_ok=True)
    for n, (w, h) in names.items():
        Image.open(d / f"{n}.png").resize((w, h), Image.LANCZOS if Image.open(d / f"{n}.png").mode != "RGBA" else Image.BOX).save(d / f"small/{n}.png", compress_level=1)


def works(size):
    for d in sorted((BELLS / "works").iterdir()):
        for f in d.glob("*.png"):
            a = Image.open(f)
            if max(a.size) > size:
                a.convert("RGB").resize((size * a.width // max(a.size), size * a.height // max(a.size)), Image.LANCZOS).save(f)


if __name__ == "__main__":
    what = sys.argv[1]
    if what == "common":
        common()
    elif what == "bidri":
        half("bidri", {**{f"wall{k}": (1920, 3760) for k in range(8)}, "floor": (5000, 5000), "lantern": (2400, 1100), "holes": (2400, 1100)}, 0)
    elif what == "works":
        works(int(sys.argv[2]))
