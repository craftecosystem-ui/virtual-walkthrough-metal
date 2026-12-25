import json, sys
import numpy as np
D = json.load(open(sys.argv[1]))
if D:
    mean = D[0][-1]
    Z = {}
    for l, p, cm, far, name, u, v, eye, _ in D:
        Z.setdefault(name, []).append((l / mean, *p, far, *eye, u, v))
    print("rows", len(D), "mean light", round(mean, 3), "columns: under 1/60, under 1/15, r, y above floor, middle distance, example")
    floor = float(sys.argv[2])
    for k, v in sorted(Z.items(), key=lambda q: -sum(x[0] < 1 / 60 for x in q[1])):
        a = np.array(v); b = a[a[:, 0] < 1 / 60]
        if not len(b): b = a
        r = np.hypot(b[:, 1], b[:, 3])
        print(f"{k:28s} {int((a[:,0]<1/60).sum()):4d} {len(a):5d}  r {np.percentile(r,5):.2f}..{np.percentile(r,95):.2f}  y {np.percentile(b[:,2]-floor,5):.2f}..{np.percentile(b[:,2]-floor,95):.2f}  {np.median(b[:,4]):.1f} m  {b[len(b)//2,1:4].round(2).tolist()}")
