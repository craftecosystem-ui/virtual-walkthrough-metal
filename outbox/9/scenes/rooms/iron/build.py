"""The Iron Bell: skins, then shapes. python build.py [shrink]; layout.py says where everything lies, sheet.py draws the elevation."""
import sys

import numpy as np

import shapes
import skins
from form import BELLS


def clean(work):
    """Triangles of a scan that use one corner twice have no surface, and the drawing breaks on them: they are left out."""
    for f in (BELLS / "works" / work).glob("*.I"):
        I = np.fromfile(f, np.uint32).reshape(-1, 3)
        good = (I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])
        if not good.all():
            I[good].tofile(f)
            print("works:", work, f.name, "without", int((~good).sum()), "triangles that have no surface")


if shapes.MIDDLE == "muse":
    clean("b18ec4cc")
skins.everything(int(sys.argv[1]) if len(sys.argv) > 1 else 1)
shapes.build()
