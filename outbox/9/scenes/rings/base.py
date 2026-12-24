"""The four pictures every skin is made from (hammer blows, forge blows, rubbing, stains), drawn by the hall's own script."""
import importlib.util
import os

import numpy as np
from PIL import Image

from lib import SCENES

DIR = SCENES / "shaft/skins"
SMALL = os.environ.get("SMALL") == "1"
NEED = {"beat": lambda s, n: s.beat("beat", 2.4, n, 0.026, 0.17, 0.22, 0.008, 0.45, 0.0006, 3), "forge": lambda s, n: s.beat("forge", 2.4, n, 0.052, 0.30, 0.35, 0.02, 0.8, 0.0022, 5, 0.34), "rub": lambda s, n: s.rub("rub", 0.5, n, 11, 9000 if n > 1024 else 3000, 0.05, 0.0000022), "stain": lambda s, n: s.stain("stain", n, 21)}


def make():
    DIR.mkdir(parents=True, exist_ok=True)
    q = importlib.util.spec_from_file_location("hall_skins", SCENES / "hall/make/skins.py")
    s = importlib.util.module_from_spec(q)
    q.loader.exec_module(s)
    s.OUT = DIR
    for name, f in NEED.items():
        if (DIR / f"{name}.png").exists():
            continue
        f(s, 1024 if SMALL else 4096 if name == "beat" else 2048)
        if name == "stain":
            a = np.load(DIR / "stain.npy")[..., :3]
        else:
            z = np.load(DIR / f"{name}.npz")
            lo, hi = np.percentile(z["h"], [.2, 99.8])
            k = .05 if name == "rub" else .5
            a = np.dstack([z["sx"] / (2 * k) + .5, z["sy"] / (2 * k) + .5, (z["h"] - lo) / (hi - lo)])
        Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)[::-1]).save(DIR / f"{name}.png")


if __name__ == "__main__":
    make()
