import json
import struct
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "bell/bells2/make"))
import joints


def read(path):
    b = Path(path).read_bytes()
    n = struct.unpack_from("<I", b, 12)[0]
    g = json.loads(b[20:20 + n])

    def get(i, w):
        a = g["accessors"][i]
        return np.frombuffer(b, joints.KIND[a["componentType"]], a["count"] * w, 28 + n + g["bufferViews"][a["bufferView"]]["byteOffset"]).reshape(-1, w)

    T, names = [], []
    for m in g["meshes"]:
        for p in m["primitives"]:
            I = get(p["indices"], 1).reshape(-1, 3).astype(np.int64)
            T.append(get(p["attributes"]["POSITION"], 3).astype(float)[I])
            s = g["materials"][p["material"]]["name"]
            names += [m["name"] if m["name"] == s else f"{m['name']}/{s}"] * len(I)
    return np.concatenate(T), np.array(names)


def tell(T, names, where, say):
    c = T[where].mean(1)
    r = np.hypot(c[:, 0], c[:, 2])
    for k in sorted(set(names[where])):
        i = names[where] == k
        spots = {}
        for a, b in zip(np.round(r[i], 2), np.round(c[i, 1] - 64.82, 2)):
            spots[(float(a), float(b))] = spots.get((float(a), float(b)), 0) + 1
        print(f"    {say} {k}: (r, y): count", dict(sorted(spots.items(), key=lambda q: -q[1])[:7]))


if __name__ == "__main__":
    joints.broken()
    for f in sys.argv[1:]:
        if f == "detail":
            continue
        T, names = read(f)
        joints.check(T, names, f"{Path(f).parent.name}/{Path(f).name}: ")
        if "detail" in sys.argv:
            long_, high, _, _ = joints.shape(T)
            tell(T, names, joints.corners(T)[0], "corner")
            tell(T, names, np.flatnonzero((high < .0015) & (long_ > .05)), "needle")
            tell(T, names, joints.plane(T, names), "plane")
            print("   ", {k: len(v) for k, v in joints.PAIRS.items()})
