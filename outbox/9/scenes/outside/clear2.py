import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from clear import *
H, F_ = ORBITS[0], ORBITS[2]
for eye in ((-6.5, 1.62, 150), (-5.5, 1.62, 153), (-4, 1.62, 154.6), (-6.8, 1.62, 146), (-3, 1.62, 150)):
    print("eye", eye)
    for o in (H, F_):
        tilts = np.arange(-60, 61, 2)
        f = np.array([covered(eye, o, a) for a in tilts])
        print("  ", o["id"], " ".join(f"{a}:{v:.2f}" for a, v in zip(tilts, f) if v < .12))
