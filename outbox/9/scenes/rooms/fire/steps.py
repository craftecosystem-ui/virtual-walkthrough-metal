"""Which parts of the level change with distance. Each has its own meshes, named `skin@part`, in room.glb (near), middle.glb and far.glb; the engine shows those of one file at a time. steps.json lists the parts, steps.js chooses, `most` counts what is drawn at worst."""
import json

import numpy as np

from layout import *
from shape import unit

NAME = {"mumbling hammer": "mumbling", "Lancashire hearth": "hearth", "steam hammer": "steam", "blowing engine": "engine", "rolling mill": "mill", "heavy rolling mill": "heavymill", "shear": "shear"}
GROUPS = {"e1": (5, 30), "e2": (30, 60), "e3": (60, 90), "e4": (90, 118), "e5": (118, 147), "e6": (147, 175), "w1": (185, 230), "w2": (230, 270), "w3": (270, 310), "w4": (310, 355)}
R0, R1 = 11.0, 21.9
WHOLE = ("wall", "pier", "root", "pithearth", "slit", "fire", "embers", "taphole", "machine", "lod", "only", "coalsbed", "tree", "mould", "seam", "greatbell", "bellmould", "ladle", "column")
NEAR, HALF, BACK = 6.0, 20.0, 2.6
GRIDS = 12  # the gratings change in twelve pieces


def cut(q, names):
    """What runs round the whole pit in one piece, the bars of the gratings, is cut by quarters, so that only the near ones are drawn in full. The light picture keeps one place for the whole."""
    for (name, skin), ps in list(q.p.items()):
        if name not in names or "@" in skin:
            continue
        P2, M2 = [], []
        for i, (x, m) in enumerate(zip(ps, q.m[(name, skin)])):
            P, I = x[0], x[-1]
            c = P[I].mean(1)
            az = np.degrees(np.arctan2(c[:, 0], -c[:, 2])) % 360
            of = np.full(len(I), -1)
            for k in range(GRIDS):
                a, b = 360 / GRIDS * k, 360 / GRIDS * (k + 1)
                of[(az >= a) & (az < b)] = k
            for k in np.unique(of):
                J = I[of == k]
                use, new = np.unique(J, return_inverse=True)
                y = [v[use] if isinstance(v, np.ndarray) and len(v) == len(P) and v is not I else v for v in x[:-1]] + [new.reshape(-1, 3).astype(I.dtype)]
                P2.append(type(x)(y))
                M2.append({**m, "L": (m["L"] if m["L"] is not None else x[2])[use], "chart": m["chart"] or f"cut|{name}|{skin}|{i}"})
        q.p[(name, skin)], q.m[(name, skin)] = P2, M2


def part(q, still):
    """Loose things go to the group of their quarter, by the middle of each piece."""
    cut(q, ("grating", "gridfar"))
    for (name, skin), ps in list(q.p.items()):
        if "@" in skin or name.startswith(still + WHOLE):
            continue
        ms = q.m[(name, skin)]
        stay = []
        for x, m in zip(ps, ms):
            lo, hi = x[0].min(0), x[0].max(0)
            az, wide = bearing((lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2) % 360, max(hi[0] - lo[0], hi[2] - lo[2])
            bars = name in ("grating", "gridfar")
            g = f"g{int(az * GRIDS / 360)}" if bars else next((g for g, (a, b) in GROUPS.items() if a <= az < b), None)
            if g is None or not bars and (wide > 6 or math.hypot(lo[0] + hi[0], lo[2] + hi[2]) / 2 < R0 - .8 or m["only"] and name != "slag"):
                stay.append((x, m))
                continue
            q.p.setdefault((name, f"{skin}@{g}"), []).append(x)
            q.m.setdefault((name, f"{skin}@{g}"), []).append(m)
        if stay:
            q.p[(name, skin)], q.m[(name, skin)] = [s[0] for s in stay], [s[1] for s in stay]
        else:
            del q.p[(name, skin)], q.m[(name, skin)]
    out = [dict(part=NAME[m["id"]], at=[round(m["x"], 3), F + 1.2, round(m["z"], 3)], near=NEAR, middle=HALF) for m in MACHINES if m["id"] in NAME]
    out += [dict(part=f"t{j + 1}", at=[round(t["r"] * math.sin(math.radians(t["az"])), 3), F + 3.5, round(-t["r"] * math.cos(math.radians(t["az"])), 3)], near=4.6, middle=13.5) for j, t in enumerate(TREES + GREAT)]
    out += [dict(part=p, at=[BELLAT["r"], F + 2, 0], near=6.5, middle=14.0) for p in ("bell", "ladle", "stream", "cup")]
    out += [dict(part=f"g{k}", sector=[360 / GRIDS * k, 360 / GRIDS * (k + 1), R0, 14.0], near=5.0, middle=99) for k in range(GRIDS)]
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


def ways():
    """A place every half metre along the walk of the plan."""
    out = []
    for line in PLAN["routes"]["fire"]:
        for a, b in zip(line, line[1:]):
            n = max(1, math.ceil(math.dist(a, b) / .5))
            out += [(a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n) for t in range(n)]
    return out


def most(folder, steps, hold=.8, fov=90):
    """Every half metre along the walk, in 24 directions, looking a little down, level and up. A mesh counts whole when any of its box is in the picture, as an engine draws it; walls hide nothing. A step holds on for `hold` metres as one walks away, so both cases are counted."""
    from count import read
    M = [(k, n.split("@")[1] if "@" in n else None, P[I].reshape(-1, 3).min(0), P[I].reshape(-1, 3).max(0), len(I)) for k in ("room", "middle", "far") for n, P, I in read(folder / f"{k}.glb")]
    by = {s["part"]: s for s in steps}
    part = [m[1] if m[1] in by else None for m in M]
    C, H, N = np.array([(m[2] + m[3]) / 2 for m in M]), np.array([(m[3] - m[2]) / 2 for m in M]), np.array([m[4] for m in M])
    has = {p: {M[i][0] for i in range(len(M)) if part[i] == p} for p in by}
    looks = []
    t = math.tan(math.radians(fov) / 2)
    for az in range(0, 360, 15):
        for up in (-10, 0, 15):
            g, h = math.radians(az), math.radians(up)
            z = np.array([math.sin(g) * math.cos(h), math.sin(h), -math.cos(g) * math.cos(h)])
            x = unit(np.cross(z, [0., 1, 0]))
            y = np.cross(x, z)
            looks.append((az, up, np.array([z, z * t + x, z * t - x, z * t * .5625 + y, z * t * .5625 - y])))
    worst, over, views, meshes = (0,), 0, 0, 0
    for x, z in ways():
        e = np.array([x, F + 1.62, z])
        for extra in (0, hold):
            use = {}
            for p, s in by.items():
                d = away(s, e)
                k = "room" if d < s["near"] + extra else "middle" if d < s["middle"] + extra else "far"
                use[p] = k if k in has[p] else "middle" if k == "far" and "middle" in has[p] else "room"
            on = np.array([m[0] == (use[p] if p else "room") for m, p in zip(M, part)])
            for az, up, planes in looks:
                see = on & (((C - e) @ planes.T + H @ np.abs(planes).T) > 0).all(1)
                n, views = int(N[see].sum()), views + 1
                over += n > 150000
                meshes = max(meshes, int(see.sum()))
                if n > worst[0]:
                    worst, crowd = (n, x, z, az, up, extra), see
    tell = {}
    for i in np.flatnonzero(crowd):
        k = f"{part[i] or 'without a step'} {M[i][0]}"
        tell[k] = tell.get(k, 0) + int(N[i])
    return [f"most drawn: {worst[0]:,} at x {worst[1]:.2f}, z {worst[2]:.2f}, looking to {worst[3]}\u00b0, {worst[4]}\u00b0 up, step held on for {worst[5]} m; {over} of {views} views are over 150,000",
            f"most meshes at once: {meshes}", "in that picture: " + ", ".join(f"{k} {v:,}" for k, v in sorted(tell.items(), key=lambda q: -q[1])[:12])]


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
