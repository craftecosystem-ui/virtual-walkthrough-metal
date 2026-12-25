"""Which parts of the level change with distance. Each has its own meshes, named `skin@part`, in room.glb (near), middle.glb and far.glb; the engine shows those of one file at a time. steps.json lists the parts, steps.js chooses, `most` counts what is drawn at worst."""
import json

import numpy as np

from layout import *

NAME = {"mumbling hammer": "mumbling", "Lancashire hearth": "hearth", "steam hammer": "steam", "blowing engine": "engine", "rolling mill": "mill", "heavy rolling mill": "heavymill", "shear": "shear"}
GROUPS = {"e1": (5, 30), "e2": (30, 60), "e3": (60, 90), "e4": (90, 118), "e5": (118, 147), "e6": (147, 175), "w1": (185, 230), "w2": (230, 270), "w3": (270, 310), "w4": (310, 355)}
R0, R1 = 11.0, 21.9
WHOLE = ("wall", "pier", "root", "pithearth", "slit", "fire", "embers", "taphole", "machine", "lod", "only", "coalsbed", "tree", "mould", "seam", "greatbell", "bellmould", "ladle", "column")
NEAR, HALF, BACK = 6.0, 20.0, 2.6


def part(q, still):
    """Loose things go to the group of their quarter, by the middle of each piece."""
    for (name, skin), ps in list(q.p.items()):
        if "@" in skin or name.startswith(still + WHOLE):
            continue
        ms = q.m[(name, skin)]
        stay = []
        for x, m in zip(ps, ms):
            lo, hi = x[0].min(0), x[0].max(0)
            az, wide = bearing((lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2) % 360, max(hi[0] - lo[0], hi[2] - lo[2])
            g = next((g for g, (a, b) in GROUPS.items() if a <= az < b), None)
            if g is None or wide > 6 or math.hypot(lo[0] + hi[0], lo[2] + hi[2]) / 2 < R0 - .8 or m["only"]:
                stay.append((x, m))
                continue
            q.p.setdefault((name, f"{skin}@{g}"), []).append(x)
            q.m.setdefault((name, f"{skin}@{g}"), []).append(m)
        if stay:
            q.p[(name, skin)], q.m[(name, skin)] = [s[0] for s in stay], [s[1] for s in stay]
        else:
            del q.p[(name, skin)], q.m[(name, skin)]
    out = [dict(part=NAME[m["id"]], at=[round(m["x"], 3), F + 1.2, round(m["z"], 3)], near=NEAR, middle=HALF) for m in MACHINES if m["id"] in NAME]
    out += [dict(part=f"t{j + 1}", at=[round(t["r"] * math.sin(math.radians(t["az"])), 3), F + 3.5, round(-t["r"] * math.cos(math.radians(t["az"])), 3)], near=6.5, middle=13.5) for j, t in enumerate(TREES + GREAT)]
    out.append(dict(part="bell", at=[BELLAT["r"], F + 2, 0], near=6.5, middle=14.0))
    return out + [dict(part=g, sector=[a, b, R0, R1], near=BACK, middle=99) for g, (a, b) in GROUPS.items()]


def fuse(f):
    """For the bake and the pictures one mesh for each skin: the parts matter only to the engine. It bakes in half the time, and glass that casts no shadow keeps its name."""
    z = np.load(f)
    groups = {}
    for n in (str(v) for v in z["names"]):
        groups.setdefault(n.split("@")[0], []).append(n)
    new = {}
    for k, ns in groups.items():
        at = np.cumsum([0] + [len(z[f"{n}/P"]) for n in ns])
        for a in "PNTL":
            new[f"{k}/{a}"] = np.concatenate([z[f"{n}/{a}"] for n in ns])
        new[f"{k}/I"] = np.concatenate([z[f"{n}/I"] + i for n, i in zip(ns, at)])
    z.close()
    with open(f, "wb") as h:
        np.savez(h, names=list(groups), **new)
    print("for the bake:", len(groups), "meshes")


def away(s, e):
    """How far a place on the floor is from a part."""
    if "at" in s:
        return math.hypot(e[0] - s["at"][0], e[2] - s["at"][2])
    a, b, r0, r1 = s["sector"]
    g, r = np.meshgrid(np.radians(np.arange(a, b + 1, 1.0)), np.linspace(r0, r1, 12))
    return float(np.hypot(r * np.sin(g) - e[0], -r * np.cos(g) - e[2]).min())


def most(folder, steps):
    """Stands on the walk every ten degrees, on three rings, looking in twelve directions, 90 degrees wide. A mesh counts whole when any of its box is in the picture, as an engine draws it; walls hide nothing."""
    from count import read
    files = {k: [(n, P[I], (P.min(0) + P.max(0)) / 2, (P.max(0) - P.min(0)) / 2) for n, P, I in read(folder / f"{k}.glb")] for k in ("room", "middle", "far")}
    by = {s["part"]: s for s in steps}
    group = lambda n: n.split("@")[1] if "@" in n and n.split("@")[1] in by else None
    worst, tops = {"drawn": (0,), "meshes": (0,)}, []
    for az in range(0, 360, 10):
        for r in (12.2, 14.6, 17.4):
            e = np.array([r * math.sin(math.radians(az)), F + 1.62, -r * math.cos(math.radians(az))])
            use = {}
            for p, s in by.items():
                d = away(s, e)
                use[p] = "room" if d < s["near"] else "middle" if d < s["middle"] else "far"
            show = [m for k, ms in files.items() for m in ms if use.get(group(m[0]), "room") == k]
            whole = sum(len(m[1]) for m in show)
            tops.append(whole)
            for t in range(0, 360, 30):
                z = np.array([math.sin(math.radians(t)), 0, -math.cos(math.radians(t))])
                x = np.array([-z[2], 0, z[0]])
                planes = np.array([z, z + x, z - x, z * .5625 + [0, 1, 0], z * .5625 - [0, 1, 0]])
                seen = [m for m in show if ((planes @ (m[2] - e)) + np.abs(planes) @ m[3] > 0).all()]
                drawn = sum(len(m[1]) for m in seen)
                at = (az, r, t)
                if drawn > worst["drawn"][0]:
                    worst["drawn"], crowd = (drawn, *at), (seen, e, planes)
                worst["meshes"] = max(worst["meshes"], (len(seen), *at))
    seen, e, planes = crowd
    worst["of these in the picture"] = (sum(int((~((m[1] - e) @ planes.T < 0).all(1).any(1)).sum()) for m in seen), *worst["drawn"][1:])
    lines = [f"steps by distance, {len(tops)} stands: all meshes together at most {max(tops):,} faces, {sum(sorted(tops)) // len(tops):,} on average"]
    return lines + [f"most {k}: {v[0]:,} standing at {v[1]}° r {v[2]} looking to {v[3]}°" for k, v in worst.items()]



def lit(folder, steps, light):
    """The baked light each step of a part reads, face by face and weighed by area: the three must be alike, or a machine would change its brightness as one comes nearer."""
    import struct
    out = []
    a = light.astype(np.float32)[..., :3].mean(-1)
    got = {}
    for f in ("room", "middle", "far"):
        b = (folder / f"{f}.glb").read_bytes()
        n = struct.unpack("<I", b[12:16])[0]
        g, blob = json.loads(b[20:20 + n]), b[28 + n:]

        def get(i):
            q = g["accessors"][i]
            t, w = {5123: "<u2", 5125: "<u4", 5126: "<f4"}[q["componentType"]], {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[q["type"]]
            return np.frombuffer(blob, t, q["count"] * w, g["bufferViews"][q["bufferView"]]["byteOffset"]).reshape(-1, w)
        for m in g["meshes"]:
            if "@" not in m["name"]:
                continue
            p = m["primitives"][0]
            P, L, I = get(p["attributes"]["POSITION"]), get(p["attributes"]["TEXCOORD_1"]), get(p["indices"]).reshape(-1, 3).astype(int)
            area = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1)
            uv = np.clip((L[I].mean(1) * a.shape[0]).astype(int), 0, a.shape[0] - 1)
            for k, row in enumerate((uv[:, 1], a.shape[0] - 1 - uv[:, 1])):
                q = got.setdefault((m["name"].split("@")[1], k), {}).setdefault(f, [0, 0])
                q[0] += float((a[row, uv[:, 0]] * area).sum())
                q[1] += float(area.sum())
    # the picture may be stored from above or from below: the right way up is the one with less black under the near faces
    k = max((0, 1), key=lambda k: sum(v["room"][0] for (_, j), v in got.items() if j == k))
    for s in steps:
        v = got[(s["part"], k)]
        out.append(f"light of {s['part']}: " + ", ".join(f"{f} {v[f][0] / max(v[f][1], 1e-9):.3f}" for f in ("room", "middle", "far") if f in v))
    return out


if __name__ == "__main__":
    from form import BELLS
    print("\n".join(most(BELLS / "shapes" / "fire" / "next", json.loads((BELLS / "shapes" / "fire" / "info.json").read_text(encoding="utf-8"))["steps"])))
