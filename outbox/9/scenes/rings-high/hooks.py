"""Moves the two hooks of a leaning work in a finished bake along its leaf, without a new bake: only their corners change, all else goes over byte for byte.

python hooks.py <bake.zip> <new.zip> [stand=share of the height ...]
  stand=share    how high the edge of the work lies above its lowest point where the hooks are, as in LEAN of body.py

62b95f1a, the mirror from Asciano: its handle is slim and passes between hooks set at its lowest point. They belong under its disc."""
import hashlib
import json
import math
import struct
import sys
import zipfile

import numpy as np

from body import LEAN


def moved(b, room, asked, say):
    n = struct.unpack("<I", b[12:16])[0]
    g, out = json.loads(b[20:20 + n]), bytearray(b)
    for stand, share in asked.items():
        w, h, d = next(q[4] for q in LEAN if q[0] == stand)
        s = room["stands"][stand]["small"]
        pose, a = np.array(s["pose"], float), math.radians(s["turn"])
        T = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
        # the pose sets the work, standing upright and looking along z, back on its leaf
        side, rise, face = (T @ v for v in pose.T)
        foot, count = np.array(s["at"], float) + [0, room["hull"]["profile"][0][1], 0], 0  # places are told from the floor
        for m in g["meshes"]:
            p = m["primitives"][0]
            q = g["accessors"][p["attributes"]["POSITION"]]
            v = g["bufferViews"][q["bufferView"]]
            at = 28 + n + v.get("byteOffset", 0) + q.get("byteOffset", 0)
            if "tin" not in g["materials"][p["material"]]["name"]:
                continue
            P = np.frombuffer(out, "<f4", q["count"] * 3, at).reshape(-1, 3).copy()
            o = (P - foot) @ np.stack([side, rise, face], 1)
            hit = (np.abs(np.abs(o[:, 0]) - .28 * w) < .004) & (o[:, 1] > -.006) & (o[:, 1] < .020) & (np.abs(o[:, 2]) < .016)
            if not hit.any():
                continue
            if say:
                print(m["name"], int(hit.sum()), "corners from", o[hit].min(0).round(4), "to", o[hit].max(0).round(4))
            P[hit] += (rise * share * h).astype(np.float32)
            out[at:at + P.nbytes] = P.astype("<f4").tobytes()
            if "min" in q:  # the box of the mesh is told in the head; it must still hold every corner
                assert (P.min(0) >= np.array(q["min"]) - 1e-5).all() and (P.max(0) <= np.array(q["max"]) + 1e-5).all()
            count += int(hit.sum())
        print(stand, count, "corners moved by", round(share * h, 4), "m")
    return bytes(out)


if __name__ == "__main__":
    old, new = zipfile.ZipFile(sys.argv[1]), sys.argv[2]
    asked = {k: float(v) for k, v in (a.split("=") for a in sys.argv[3:])} or {"body-west-20": next(q[7] for q in LEAN if q[0] == "body-west-20")}
    room = json.loads(old.read(next(k for k in old.namelist() if k.split("/")[-1] == "room.json")))
    with zipfile.ZipFile(new, "w") as z:
        for i in old.infolist():
            b = old.read(i)
            z.writestr(i, moved(b, room, asked, True) if i.filename.split("/")[-1] in ("room.glb", "middle.glb", "far.glb") else b)
    d = hashlib.sha256(open(new, "rb").read()).hexdigest()
    open(new + ".sha256", "w", newline="\n").write(f"{d}  {new.replace(chr(92), '/').split('/')[-1]}\n")
    print(d)
