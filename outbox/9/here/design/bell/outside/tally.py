import json, struct, sys
from collections import Counter
from pathlib import Path
d = Path(__file__).resolve().parents[3] / "web/rooms/outside"
for f in sys.argv[1:] or ["room", "far"]:
    b = (d / f"{f}.glb").read_bytes()
    n = struct.unpack("<I", b[12:16])[0]
    g = json.loads(b[20:20 + n])
    c = Counter()
    for m in g["meshes"]:
        for p in m["primitives"]:
            c[(m["name"].split("@")[-1].rstrip("0123456789-"), g["materials"][p["material"]]["name"][8:])] += g["accessors"][p["indices"]]["count"] // 3
    print(f, sum(c.values()))
    print("  ".join(f"{a}/{s} {v}" for (a, s), v in c.most_common(46)))
