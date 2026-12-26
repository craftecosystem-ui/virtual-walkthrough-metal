"""Sets the lamps of each work so that it looks like its own file, neither bleached nor sunk.
works-light.json holds for every work the median of its colour (linear light) and how far it is metal; python measure.py <archive address or path ...> reads them anew.
The light that arrives is reckoned as Blender does it, with nothing in the way. Held against drawings: a painted or tarnished piece shows as many times its own colour as light arrives (over pi), a bare metal about half of that, because it shows the room."""
import io
import json
import math
import sys
from pathlib import Path

import numpy as np

LIST = Path(__file__).with_name("works-light.json")


def aim(colour, metal):
    return (1.45 + 3.6 * colour) * (1 - metal) + 3.2 * metal


def arrives(l, p, n):
    at = np.array(l["at"])
    d = np.array(l["to"]) - at
    d /= np.linalg.norm(d)
    v = p - at
    r = np.linalg.norm(v)
    v /= r
    c, h = v @ d, math.radians(min(l["spread"], 179.8)) / 2
    if c <= 0:
        return 0.0
    f = max(math.tan(h) - math.tan(math.acos(min(1.0, c))), 0) / (math.tan(h) - h)
    return l["power"] * float(np.mean(l["colour"])) * f * c * max(-v @ n, .35 if l["spread"] < 70 else 0) / math.pi ** 2 / (r * r + .1 * max(l["size"]) ** 2)


def settle(R, say=False, low=.05, high=5.0, near=.06, seen=None, want=1.4):
    """seen: what a drawing showed, times its file, for works the reckoning does not hit, such as bare metal: {"id" or "id x3": 2.3}; they are led to `want`."""
    known = json.loads(LIST.read_text(encoding="utf-8"))
    G = [g for g in R.guests if g.get("work") in known]
    P = np.array([np.array(g["at"]) + [0, g["size"][1] / 2, 0] for g in G])
    N = []
    for g in G:
        w = math.radians(g.get("turn", 0))
        N.append(np.array([math.sin(w), .3, math.cos(w)]) / math.hypot(1, .3))
    beams = [l for l in R.lamps if l["kind"] == "beam"]
    A = np.array([[arrives(l, p, n) for l in beams] for p, n in zip(P, N)])
    own = []
    for l in beams:  # a lamp belongs to the work it is aimed at
        d = np.linalg.norm(P - np.array(l["to"]), axis=1) - [max(g["size"]) * .6 for g in G]
        i = int(np.argmin(d))
        own.append(i if l["spread"] < 70 and d[i] < near else -1)
    own, k = np.array(own), np.ones(len(beams))
    goal = np.array([aim(*known[g["work"]]) for g in G])
    goal *= [want / (seen or {}).get(f"{g['work']} x{g['scale']:g}" if g.get("scale", 1) > 1 else g["work"], want) for g in G]
    before = A.sum(1)
    with_ = [[i] + [j for j, h in enumerate(G) if h["stand"] == g["stand"] and not (own == j).any()] for i, g in enumerate(G)]  # a small piece without a lamp of its own is lit by its neighbour's
    for _ in range(40):
        for i in range(len(G)):
            m = own == i
            if m.any():
                q = with_[i]
                mine = np.mean([A[j, m].sum() / goal[j] for j in q])
                rest = np.mean([(A[j] @ k - A[j, m] @ k[m]) / goal[j] for j in q])
                k[m] = np.clip((1 - rest) / max(mine, 1e-9), low, high)
    for l, f in zip(beams, k):
        l["power"] = round(float(l["power"] * f), 4)
    if say:
        for i, g in enumerate(G):
            print(f"  {g['stand']:18} {g['work']:12} x{g.get('scale', 1):<4} own {known[g['work']][0]:.3f} metal {known[g['work']][1]:.2f}  aim {goal[i]:.2f}  was {before[i]:.2f}  is {A[i] @ k:.2f}  lamps {int((own == i).sum())}")


def read(where):
    import struct
    import zipfile
    from PIL import Image
    out = {}
    for a in where:
        Z = zipfile.ZipFile(a)
        for n in Z.namelist():
            if not n.endswith(".far.glb"):
                continue
            b = Z.read(n)
            k = struct.unpack("<I", b[12:16])[0]
            g = json.loads(b[20:20 + k])

            def picture(i):
                t = g["textures"][i]
                v = g["bufferViews"][g["images"][t.get("source", t.get("extensions", {}).get("EXT_texture_webp", {}).get("source"))]["bufferView"]]
                o = 20 + k + 8 + v.get("byteOffset", 0)
                return np.asarray(Image.open(io.BytesIO(b[o:o + v["byteLength"]])).convert("RGB")) / 255.0
            C, M = [], []
            for m in g["materials"]:
                p = m["pbrMetallicRoughness"]
                if "baseColorTexture" in p:
                    c = picture(p["baseColorTexture"]["index"])
                    c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).mean(2).ravel()
                    C.append(c[c > .0008])
                    M.append(p.get("metallicFactor", 1) * (float(np.median(picture(p["metallicRoughnessTexture"]["index"])[..., 2])) if "metallicRoughnessTexture" in p else 1))
            if C:
                out[Path(n).name[:-8]] = [round(float(np.median(np.concatenate(C))), 4), round(float(np.mean(M)), 2)]
    return out


if __name__ == "__main__":
    q = json.loads(LIST.read_text(encoding="utf-8")) if LIST.exists() else {}
    q |= read(sys.argv[1:])
    LIST.write_text("{\n" + ",\n".join(f' "{k}": {json.dumps(v)}' for k, v in sorted(q.items())) + "\n}\n", encoding="utf-8")
    print(len(q), "works")
