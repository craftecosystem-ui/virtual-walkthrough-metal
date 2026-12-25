import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import png16

S = Path(__file__).resolve().parents[1] / "skins"
K = 0.5
for k in sys.argv[1:] or ("beat", "forge", "plan", "rub"):
    if k == "stain":
        png16.write(S / "stain.png", np.load(S / "stain.npy")[..., :3])
        continue
    z = np.load(S / f"{k}.npz")
    h = z["h"]
    lo, hi = np.percentile(h, [0.2, 99.8])
    a = K if k != "rub" else 0.05
    png16.write(S / f"{k}.png", np.dstack([z["sx"] / (2 * a) + .5, z["sy"] / (2 * a) + .5, (h - lo) / (hi - lo)])[::-1])
    print(k, "slope range", a, "height mm", round(float(hi - lo) * 1000, 3))
