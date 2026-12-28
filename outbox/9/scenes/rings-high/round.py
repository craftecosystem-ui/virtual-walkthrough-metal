"""Rounds the drums and dishes of a finished Voice that one stands before: python round.py <bake.zip> <new.zip> [facets.py's own options]
The places are taken from voice.py itself, the halving does rooms/tools/facets.py. Its curve follows the normals, and the softened normals at the ends of a long
straight shaft would draw a drum in like a waist (35 mm); so here the new corners lie on the circle about the drum's own axis, and no edge that runs up the shaft is touched."""
import sys
from pathlib import Path

import numpy as np

import ring
import voice

sys.path.append(str(Path(__file__).resolve().parents[1] / "rooms" / "tools"))
import facets

FLOOR, found = 29.8, {}
whole, curve = ring.Room.turned, facets.edges


def turned(self, skin, prof, at=(0, 0, 0), n=24, axis=(0, 1, 0), *a, **k):
    q = np.asarray(prof, float)
    if sys._getframe(1).f_code.co_name in ("drum", "reed") and skin in ("v-felt", "v-bronze") and abs(axis[1]) > .99 and q[:, 0].max() > .09 and at[1] + q[:, 1].max() < FLOOR + 1.6:
        spot = (float(at[0]) * self.hand, float(at[2]))
        key = tuple(np.round(spot, 3))
        found[key] = (*spot, max(found.get(key, (0, 0, 0))[2], float(q[:, 0].max())))
    return whole(self, skin, prof, at, n, axis, *a, **k)


def edges(P, N, I, *more):
    of, mid, bend, beside, apart, many = curve(P, N, I, *more)
    r = facets.weld(P)
    at = np.zeros((r.max() + 1, 3))
    at[r] = P
    S = r[np.stack([I, np.roll(I, -1, 1)], 2).reshape(-1, 2)]
    a, b = np.unique(np.sort(S, 1), axis=0).T
    mid, bend, beside = (at[a] + at[b]) / 2, np.zeros(len(a)), np.zeros(len(a))
    for x, z, wide in found.values():
        d = at[:, [0, 2]] - [x, z]
        far = np.hypot(*d.T)
        t = np.stack([-d[:, 1], 0 * far, d[:, 0]], 1) / np.maximum(far, 1e-9)[:, None]
        off = np.zeros(len(at))
        np.maximum.at(off, r, abs((N * t[r]).sum(1)))                  # turned about this axis: no normal looks aside
        ok = (far > .01) & (far < wide + .012) & (off < .12)
        g = np.arctan2(d[:, 1], d[:, 0])
        e = np.flatnonzero(ok[a] & ok[b])
        turn = (g[b[e]] - g[a[e]] + np.pi) % (2 * np.pi) - np.pi
        k = (abs(turn) > .01) & (abs(turn) < .6)                    # more is no side of a drum but something that crosses it
        e, turn = e[k], turn[k]
        m, h = g[a[e]] + turn / 2, (far[a[e]] + far[b[e]]) / 2
        mid[e] = np.stack([x + h * np.cos(m), mid[e][:, 1], z + h * np.sin(m)], 1)
        bend[e], beside[e] = np.degrees(abs(turn)), h * (1 - np.cos(turn / 2))
    return of, mid, bend, beside, apart, many


if __name__ == "__main__":
    ring.Room.turned = turned
    voice.room()
    print(len(found), "drums and dishes")
    facets.edges = edges
    near = [v for x, z, w in found.values() for v in ("--near", f"{x},{z},{w + .012:.3f}")]
    sys.argv[1:] = [*sys.argv[1:3], "--mesh", "v-bronze[.@]*,v-felt[.@]*,v-brass[.@]*,v-pale[.@]*,v-gold[.@]*", *near, *sys.argv[3:]]
    facets.main()
