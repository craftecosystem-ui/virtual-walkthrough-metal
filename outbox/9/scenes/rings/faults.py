"""Joints, needles and faces in one plane, told by the parts they belong to: python faults.py house. One quarter of the ring and the north hall, or all of it: python faults.py house x 40 whole"""
import sys
from collections import Counter

import numpy as np

import lib

sys.path.insert(0, str(lib.HERE.parent / "rooms" / "tools"))
import count
import rooms

me = sys.argv[1]
WHOLE = sys.argv[-1] == "whole"
got = []


def add(self, skin, M, name, dens=1.0, chart=None, L=None):
    for m in M if isinstance(M, list) else [M]:
        P, N, T, I = rooms.right(*m)
        got.append((name, np.asarray(P, float), np.asarray(I)))


lib.Ring.add = add
lib.Ring.finish = lambda self, *a, **k: None
__import__(me).build()
names = sorted({g[0] for g in got})
keep, who = [], []
for n, P, I in got:
    c = P[I].mean(1)
    ok = (c[:, 0] > -4.2) & (c[:, 2] < .5) | WHOLE
    if ok.any():
        keep.append((n, P, I[ok]))
        who += [names.index(n)] * int(ok.sum())
P, I, _ = count.join(keep)
w = np.array(who)
say = lambda t, q: print(t, len(q), *(f"\n   {n:4d}  {k}" for k, n in Counter(q).most_common(int(sys.argv[3]) if len(sys.argv) > 3 else 14)))
print(me, len(I), "triangles looked at")
say("T-joints", [f"{names[a]}  {np.round(p, 1).tolist()}" if len(sys.argv) > 2 else names[a] for a, p in count.joints(P, I, w)])
f = getattr(count.needles(P, I), "__iter__", None) and np.asarray(count.needles(P, I))
f = np.flatnonzero(f) if f.dtype == bool else f.ravel().astype(int)
say("needles", [names[w[i]] for i in f])
seen, q = set(), []
for a, b, p in count.plane(P, I):
    if (min(a, b), max(a, b)) not in seen:
        seen.add((min(a, b), max(a, b)))
        q.append(" + ".join(sorted((names[w[a]], names[w[b]]))) + (f"  {np.round(p, 1).tolist()}" if len(sys.argv) > 2 else ""))
say("one plane", q)
