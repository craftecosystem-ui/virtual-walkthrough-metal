import json, sys
import numpy as np
import count
T, names = count.read(sys.argv[1]); c = T.mean(1)
n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); area = np.linalg.norm(n, axis=1) / 2; n /= np.maximum(2 * area, 1e-15)[:, None]
f = 540 / np.tan(np.radians(29))
print("view: faces in the picture turned to the eye, of them under 4 and under 12 points (1,080 lines), hidden ones counted too")
for s in json.load(open(sys.argv[2])):
    e = np.array(s["eye"]); z = np.array(s["at"]) - e; z /= np.linalg.norm(z); x = np.cross(z, [0, 1, 0]); x /= np.linalg.norm(x); y = np.cross(x, z)
    d = c - e; l = np.linalg.norm(d, axis=1); w = d @ z
    on = (w > .05) & (np.abs(d @ x) * f < 960 * w) & (np.abs(d @ y) * f < 540 * w); face = -(d * n).sum(1) / l
    see = on & (face > 0); px = area * face * f * f / l ** 2
    k = {q: int((see & (names == q) & (px < 4)).sum()) for q in set(names)}
    print(f"{s['name']:14s} {on.sum():6d} {see.sum():6d}  {(px[see] < 4).sum():6d}  {(px[see] < 12).sum():6d}  mostly", sorted(k.items(), key=lambda q: -q[1])[:4])
