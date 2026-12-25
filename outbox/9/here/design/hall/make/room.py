import json
import struct
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

sys.path.insert(0, str(Path(__file__).resolve().parent))
import beams
import mend
import shapes as S

Image.MAX_IMAGE_PIXELS = None
HERE = Path(__file__).resolve().parents[1]
OUT = HERE.parents[1] / "web/rooms/crown"
UP = 64.82
SHARED = OUT.parent.parent / "skins"
COMMON = ["iron", "verdigris", "copper", "black", "lattice", "bidri", "silver", "gold", "stone", "kerb", "plinth", "clapper", "vault", "door", "sky", "browned", "trellis", "ember", "blued", "tread"]
TILES = json.loads((HERE / "skins/tiles/tiles.json").read_text(encoding="utf-8"))
RIM = {"brass": ((.910, .740, .400), 0), "copper": ((.93, .56, .42), .03), "iron": ((.155, .150, .148), .20), "bronze": ((.56, .39, .22), .10), "silver": ((.955, .938, .895), .02), "gold": ((1.0, .742, .318), 0), "black": ((.34, .235, .145), .09)}
SIDES = {"0l": "north-left", "0r": "north-right", "4l": "south-left", "4r": "south-right"}
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
linear = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)


def hinges():
    out = {}
    for k, name in SIDES.items():
        s, side = 1 if k[0] == "4" else -1, -1 if k[1] == "l" else 1
        out["door-" + name] = {"at": [round(side * -s * .70, 3), UP, round(s * 11.86, 3)], "axis": [0, 1, 0], "degrees": -side * 92, "waits": "last-steps"}
    return out


def approach():
    import steps
    rows = [[round(float(v), 2) for v in steps.place(t, 0, steps.FLOOR[int(np.searchsorted(steps.RISERS, t))] + UP + 1.62)] for t in np.linspace(.04, 1, 17)]
    return {"south": rows, "north": [[-x, y, -z] for x, y, z in rows]}


def home(part):
    if part[:5] == "petal" or part[:3] == "rim":
        return "leaf-" + S.SKINS[int(part[-1])]
    if part[:4] == "door":
        return "door-" + SIDES[part[4:6]]
    return "tray" if part[:4] == "tray" else ""


def apart(name, P, N):
    P = P.copy()
    if name in ("way", "wayrim"):
        P[P[:, 1] > 0, 1] += .005
    elif name == "bar":
        P[:, 1] += .003
    elif name == "collar2":
        P[P[:, 1] > 1.235, 1] += .003
    elif name == "sill":
        P[np.hypot(P[:, 0], P[:, 2]) > 11.8, 1] -= .005
    elif name == "cover":
        r = np.hypot(P[:, 0], P[:, 2])
        k = (np.abs(r[:, None] - [10.55, 10.62, 12.05]).min(1) < 1e-4) & (np.abs(N[:, 1]) < .01) & (np.abs((P * N).sum(1)) < .01)
        P[k] += N[k] * .006
    return P


def read():
    nodes = {}
    for f in sorted((HERE / "shapes/web").glob("*.npz")):
        name = f.stem.split("~")[0]
        if name == "post":
            continue
        z = np.load(f)
        nodes.setdefault(home(name), {}).setdefault(str(z["skin"]), []).append([apart(name, z["P"], z["N"])] + [z[k] for k in "NTLI"])
    return mend.seams({n: {s: join(v) for s, v in sorted(q.items())} for n, q in sorted(nodes.items())})


def join(v):
    at = np.cumsum([0] + [len(x[0]) for x in v[:-1]])
    P, N, T, L = (np.concatenate([x[i] for x in v]).astype(np.float32) for i in range(4))
    I = np.concatenate([x[4] + a for x, a in zip(v, at)]).astype(np.uint32)
    used = np.unique(I)
    to = np.zeros(len(P), np.uint32)
    to[used] = np.arange(len(used))
    P = P[used] + np.float32([0, UP, 0])
    return P, N[used], T[used] * np.float32([1, 1]), L[used], to[I]


def whole(P, N, I):
    n = np.linalg.norm(N, axis=1, keepdims=True)
    bad = ~(n[:, 0] > .5)
    if bad.any():
        I = I.reshape(-1, 3)
        t = P[I].astype(np.float64)
        f = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
        s = np.zeros(P.shape)
        for k in range(3):
            np.add.at(s, I[:, k], f)
        N = np.where(bad[:, None], s + [0, 1e-12, 0], N)
        n = np.linalg.norm(N, axis=1, keepdims=True)
        print("normals mended", int(bad.sum()))
    return (N / n).astype(np.float32)


def fires(lamps, out):
    q = np.asarray(lamps, float)
    np.save(out / "flames.npy", np.stack([q[:, 0], q[:, 1] + UP + .017 * q[:, 4], q[:, 2], .040 * q[:, 4]], 1).astype(np.float32))
    return "flames.npy"


def glb(nodes, path):
    blob, views, access, meshes, out, skins = bytearray(), [], [], [], [], []

    def put(a, target, kind, box=False):
        while len(blob) % 4:
            blob.append(0)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, "target": target})
        blob.extend(a.tobytes())
        q = {"bufferView": len(views) - 1, "componentType": {"float32": 5126, "uint32": 5125, "uint16": 5123}[str(a.dtype)], "count": len(a) if a.ndim > 1 else a.size, "type": kind}
        if box:
            q["min"], q["max"] = a.min(0).tolist(), a.max(0).tolist()
        access.append(q)
        return len(access) - 1

    def prim(skin, v):
        P, N, T, L, I = v
        if skin not in skins:
            skins.append(skin)
        I = I.reshape(-1)
        return {"attributes": {"POSITION": put(P, 34962, "VEC3", True), "NORMAL": put(whole(P, N, I), 34962, "VEC3"), "TEXCOORD_0": put(T, 34962, "VEC2"), "TEXCOORD_1": put(L, 34962, "VEC2")}, "indices": put(I.astype(np.uint16) if len(P) < 65535 else I, 34963, "SCALAR"), "material": skins.index(skin)}

    for name, q in nodes.items():
        if name:
            meshes.append({"name": name, "primitives": [prim(s, v) for s, v in q.items()]})
            out.append({"name": name, "mesh": len(meshes) - 1})
        else:
            for s, v in q.items():
                meshes.append({"name": s, "primitives": [prim(s, v)]})
                out.append({"name": s, "mesh": len(meshes) - 1})
    g = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": list(range(len(out)))}], "nodes": out, "meshes": meshes, "materials": [{"name": s, "pbrMetallicRoughness": {}} for s in skins], "buffers": [{"byteLength": len(blob)}], "bufferViews": views, "accessors": access}
    head = json.dumps(g, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    blob += b"\0" * (-len(blob) % 4)
    path.write_bytes(struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(head) + 8 + len(blob)) + struct.pack("<I4s", len(head), b"JSON") + head + struct.pack("<I4s", len(blob), b"BIN\0") + bytes(blob))
    return skins


def grey(a, path):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(path, compress_level=4)


def pictures(skin, seen):
    if skin == "sky":
        for k, v in (("colour", (0, 0, 0)), ("rough", (255, 255, 255)), ("normal", (128, 128, 255))):
            Image.new("RGB", (8, 8), v).convert("L" if k == "rough" else "RGB").save(OUT / f"sky-{k}.png")
        return {"metres": [1, 1], "colour": "sky-colour.png", "rough": "sky-rough.png", "normal": "sky-normal.png", "normalScale": 1, "metal": 0, "glow": [round(18 * v, 3) for v in (.008, .018, .045)]}
    if skin == "ember":
        for k, v in (("colour", (0, 0, 0)), ("rough", (255, 255, 255)), ("normal", (128, 128, 255))):
            Image.new("RGB", (8, 8), v).convert("L" if k == "rough" else "RGB").save(OUT / f"ember-{k}.png")
        return {"metres": [1, 1], "colour": "ember-colour.png", "rough": "ember-rough.png", "normal": "ember-normal.png", "normalScale": 1, "metal": 0, "glow": [5.0, 3.1, 1.5]}
    table = HERE / "skins/table"
    if skin == "sand" and (table / "skin.json").exists():
        q = json.loads((table / "skin.json").read_text(encoding="utf-8"))
        for v in q.values():
            if isinstance(v, str):
                (OUT / v).write_bytes((table / v).read_bytes())
        return q
    if skin == "argent":
        Image.open(HERE / "skins/tiles/argent-colour.png").save(OUT / "argent-colour.png", compress_level=4)
        return {**pictures("gilt", seen), "colour": "argent-colour.png"}
    rim = skin.startswith("rim-")
    base = "rim" if rim else skin
    q = TILES[base]
    d = HERE / "skins/tiles"
    out = {"metres": q["tile"]}
    shine = np.asarray(Image.open(d / f"{base}-shine.png"), np.float32) / 255
    if base not in seen:
        seen[base] = {}
        slope = np.asarray(read16(d / f"{base}-slope.png"), np.float32)
        s = (slope[..., :2] - .5) * 2 * q["slope"]
        k = float(np.clip(np.percentile(np.abs(s), 99.9) / .9, .004, 1))
        n = np.dstack([-s / k, np.ones(s.shape[:2], np.float32)])
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        Image.fromarray(((n * .5 + .5) * 255 + .5).astype(np.uint8)).save(OUT / f"{base}-normal.png", compress_level=4)
        seen[base] = {"normal": f"{base}-normal.png", "normalScale": round(k, 4)}
        m = shine[..., 1]
        if m.min() > .985:
            seen[base]["metal"] = 1
        elif m.max() < .015:
            seen[base]["metal"] = 0
        else:
            grey(m, OUT / f"{base}-metal.png")
            seen[base]["metal"] = f"{base}-metal.png"
    out |= seen[base]
    if rim:
        tint, more = RIM[skin[4:]]
        c = np.asarray(Image.open(d / "rim-colour.png"), np.float32) / 255
        Image.fromarray((np.clip(srgb(linear(c) * np.float32(tint)), 0, 1) * 255 + .5).astype(np.uint8)).save(OUT / f"{skin}-colour.png", compress_level=4)
        grey(shine[..., 0] + more, OUT / f"{skin}-rough.png")
    else:
        Image.open(d / f"{skin}-colour.png").save(OUT / f"{skin}-colour.png", compress_level=4)
        grey(shine[..., 0], OUT / f"{skin}-rough.png")
    out |= {"colour": f"{skin}-colour.png", "rough": f"{skin}-rough.png"}
    if skin == "lantern":
        grey(1 - shine[..., 2], OUT / "lantern-glow.png")
        out |= {"glow": "lantern-glow.png", "glowColour": [90, 56, 28]}
    return out


def read16(path):
    import zlib
    b = path.read_bytes()
    w, h = struct.unpack(">II", b[16:24])
    at, data = 8, b""
    while at < len(b):
        n = struct.unpack(">I", b[at:at + 4])[0]
        if b[at + 4:at + 8] == b"IDAT":
            data += b[at + 8:at + 8 + n]
        at += 12 + n
    raw = np.frombuffer(zlib.decompress(data), np.uint8).reshape(h, 1 + w * 6)
    row = raw[:, 1:].reshape(h, w, 6).astype(np.int64)
    kinds = raw[:, 0]
    a = np.zeros((h, w, 6), np.uint8)
    if not kinds.any():
        a = row.astype(np.uint8)
    elif set(np.unique(kinds)) <= {0, 2}:
        prev = np.zeros((w, 6), np.int64)
        for y in range(h):
            prev = (row[y] + (prev if kinds[y] == 2 else 0)) & 255
            a[y] = prev
    else:
        raise ValueError("png filter")
    return (a[..., 0::2].astype(np.float32) * 256 + a[..., 1::2]) / 65535


def hull():
    ys = np.array([0, 2.2, 7.6, 17.4, 22.5])
    a = np.linspace(0, 2 * np.pi, 720, endpoint=False)
    leaves = [S.main_leaf(k) for k in range(8)] + [S.back_leaf(k) for k in range(8)]
    rows = []
    for y in ys:
        r = np.full(len(a), float(S.WALL(y)))
        for L in leaves:
            if y > L.top:
                continue
            X = ((a - L.a0 + np.pi) % (2 * np.pi) - np.pi) * float(S.SIDE(y))
            on = np.abs(X) < float(L.w(y))
            if on.any():
                p = L.pos(X[on], np.full(on.sum(), y))
                r[on] = np.minimum(r[on], np.hypot(p[:, 0], p[:, 2]))
        rows.append([round(float(np.mean(r)), 2), round(float(y + UP), 2)])
    rows[0][0] = 10.62
    return rows


def main():
    t = time.time()
    OUT.mkdir(parents=True, exist_ok=True)
    nodes = read()
    skins = glb(nodes, OUT / "room.glb")
    n = {k or "still": sum(len(v[4]) for v in q.values()) for k, q in nodes.items()}
    print("room.glb", round((OUT / "room.glb").stat().st_size / 1e6, 2), "MB,", sum(n.values()), "triangles", n)
    if "shape" not in sys.argv:
        seen = {}
        table = {s: pictures(s, seen) for s in sorted({*skins, *COMMON})}
        for s in COMMON:
            q, to = table[s], SHARED / s
            to.mkdir(parents=True, exist_ok=True)
            for v in {v for v in q.values() if isinstance(v, str)}:
                (OUT / v).replace(to / v)
            (to / "skin.json").write_text(json.dumps(q, indent=1), encoding="utf-8")
            if s in skins:
                table[s] = {}
            else:
                del table[s]
        (OUT / "skins.json").write_text(json.dumps(table, indent=1), encoding="utf-8")
        print(len(table), "skins", round(time.time() - t, 1), "s")
    table = json.loads((OUT / "skins.json").read_text(encoding="utf-8"))
    foot = {}
    for k, s in enumerate(S.SKINS):
        L = S.main_leaf(k)
        p, u = L.pos(np.zeros(1), np.zeros(1))[0], np.array([np.cos(L.a0), 0, np.sin(L.a0)])
        foot["leaf-" + s] = {"at": [round(float(v), 4) for v in p + [0, UP, 0]], "axis": [round(float(v), 5) for v in u], "degrees": -3.2}
    foot.update(hinges())
    lamps = np.load(HERE / "shapes/web/lamps.npy")
    room = {
        "id": "crown", "covers": ["crown"], "skins": table,
        "captures": [{"file": f.name, "at": at} for f, at in zip(sorted(OUT.glob("cap-*.npy")), json.loads((HERE / "room/caps.json").read_text()))] if (HERE / "room/caps.json").exists() else [],
        "hull": {"axis": [0, 0], "profile": hull()},
        "lamps": [{"at": [round(float(x), 3), round(float(y + UP + .036 * k), 3), round(float(z), 3)], "size": round(float(.040 * k), 3), "power": round(float(f), 2)} for x, y, z, _, k, f, _ in lamps],
        "stands": {"crown-" + w["key"]: {"top": round(w["y"], 4), "turn": w["turn"]} for w in json.loads((HERE / "make/stands.json").read_text(encoding="utf-8"))["works"]},
        "flames": fires(lamps, OUT),
        "beams": beams.plain(beams.crown(json.loads((HERE / "make/stands.json").read_text(encoding="utf-8")), beams.tips_of(HERE / "shapes/web")), UP),
        "door": [[0, UP + 1.62, 14.8], [0, UP + 1.62, -14.8]],
        "approach": approach(),
        "ways": {name: [[x, UP + 1.62, round(s * z, 2)] for z in (14.8, 14.2, 13.6, 13.0, 12.4) for x in (-.4, 0, .4)] for name, s in (("south", 1), ("north", -1))},
        "moves": {"tray": "gong", **foot},
        "known": ["The floor is 0.13 m higher between r 10.22 and 10.55: this is the kerb with the ring of lamps. The walk ends at r 10.1.", "Black places are not seen in the room: the check leaves out all moving parts and so looks through the leaves at the wall behind them and through the table of sand into the well. With these parts in place no look in 22,680 meets a black place, with the leaves open one does. The side of the well is seen only while the gong is away.", "The stored light holds the shadow of the dancer on the sand, because the dancer never moves. The capture is taken without any work."],
    }
    (OUT / "room.json").write_text(json.dumps(room, indent=1), encoding="utf-8")
    print("hull", room["hull"]["profile"], "captures", room["captures"], "lamps", len(room["lamps"]))


if __name__ == "__main__":
    main()
