"""An uneven field in the room itself, for metal, clay and wood in their true shape."""
import math

import numpy as np

from shape import unit


def lumps(P, seed, sizes=((.16, 1.0), (.070, .55), (.032, .30))):
    """A soft uneven field in the room itself, about -1 to 1: waves of these lengths in all directions."""
    rng = np.random.default_rng(seed)
    out, all_ = 0.0, 0.0
    for long, much in sizes:
        d = unit(rng.standard_normal((7, 3)))
        out = out + much * np.sin(P @ d.T * (2 * math.pi / long * rng.uniform(.7, 1.3, 7)) + rng.uniform(0, 6.28, 7)).sum(-1) / 2.6
        all_ += much
    return out / all_
