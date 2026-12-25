import sys
from collections import Counter

import numpy as np

import joints as J
from form import BELLS

T, names = J.read(BELLS / "shapes" / sys.argv[1] / "next" / f"{sys.argv[2]}.glb")
c, _ = J.corners(T)
for i in c:
    print("corner", names[i], T[i].round(3).tolist())
long_, high, _, _ = J.shape(T)
for i in np.flatnonzero((high < .0015) & (long_ > .05)):
    print("needle", names[i], T[i].round(4).tolist())
bad = J.plane(T, names)
_, _, N, area = J.shape(T)
for j in bad:
    near = [i for i in np.flatnonzero((np.abs(T.mean(1) - T[j].mean(0)).max(1) < .4) & (N @ N[j] > .999)) if i != j]
    gap = sorted((abs(float((T[i].mean(0) - T[j, 0]) @ N[j])), str(names[i])) for i in near)[:1]
    print("plane", names[j], T[j].mean(0).round(2).tolist(), "area cm2", round(area[j] * 1e4, 1), "up", N[j].round(2).tolist(), gap)
for k, v in sorted(J.PAIRS.items(), key=lambda q: -len(q[1])):
    print(k, len(v), np.round(v[:4], 2).tolist())
