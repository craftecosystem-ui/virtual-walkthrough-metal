"""The leaves of Voice: thin golden leaves of the pipal tree, heart-shaped with a long tip. They hang on four rails that run
in a wave before the outer wall, and one wave runs through them from the gong that is struck.
python leaves.py    prints the numbers the engine needs"""
import math

import numpy as np

from ring import A0, A1

RAILS = 3.62, 3.96, 4.30, 4.64  # metres above the floor, the middle line each leaf hangs from
HIGH, PER = .36, 3  # how far a rail swings up and down; waves from gong to gong
LONG, WIDE, PITCH, OFF = .46, .27, .25, .34  # a leaf; from leaf to leaf along the wall; from the wall to the rail
SPEED, TURNS, FADE, MOST = 7.0, .9, 1.1, 38.0  # metres a second, swings a second, seconds, degrees


# half a leaf: across (parts of half its width) and down (parts of its length); the first and the last point lie on the rib in the middle
HALF = (0, .07), (.30, .0), (.72, .035), (.99, .20), (.87, .42), (.42, .62), (.13, .79), (0, 1.0)


def rail(k, s, gongs):
    """Height of rail k at the way s along the wall: highest over the gongs, so that the wave seems to come out of them."""
    a, b = gongs
    return RAILS[k] + HIGH * np.cos(2 * math.pi * PER * (np.asarray(s, float) - a) / (b - a))


def places(s_of, a_of, gongs, clear=2.85):
    """Way along the wall of every leaf, rail by rail, every second rail shifted by half a step; none behind a gong."""
    s0, s1 = float(s_of(A0)) + .9, float(s_of(A1)) - .9
    n = int((s1 - s0) / PITCH)
    g = [float(s_of(c)) for c in gongs]
    for k in range(len(RAILS)):
        for i in range(n):
            s = s0 + PITCH * (i + .5 * (k % 2))
            if min(abs(s - c) for c in g) > clear:
                yield s, float(rail(k, s, g)), float(a_of(s))


def swing(t, way, length):
    """Degrees a leaf stands out from the wall, `way` metres from the stroke, t seconds after it. It never swings back through the rail."""
    d = t - way / SPEED
    return 0.0 if d <= 0 else MOST * math.exp(-way / (1.6 * length)) * math.exp(-d / FADE) * math.sin(math.pi * TURNS * d) ** 2 * min(1, d / .12) ** .5


if __name__ == "__main__":
    import voice as V
    g = [float(V.s_of(c)) for c in V.SWELL]
    q = list(places(V.s_of, V.a_of, V.SWELL))
    a, b = float(V.s_of(A0)), float(V.s_of(A1))
    print("wall", round(b - a, 1), "m; gongs at", [round(v - a, 1) for v in g], "apart", round(g[1] - g[0], 1), "leaves of one half", len(q), "triangles", 2 * (len(HALF) - 2) * len(q))
    print("from the north gong to the far end", round((b - g[0]) / SPEED, 1), "s, to the other gong", round((g[1] - g[0]) / SPEED, 1), "s; swing there", [round(max(swing(t / 50, w, b - a) for t in range(900)), 1) for w in (2.9, g[1] - g[0], b - g[0])])
