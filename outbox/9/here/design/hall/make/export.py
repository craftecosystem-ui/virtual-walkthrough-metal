import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
HERE = Path(__file__).resolve().parents[1]
OUT = HERE / "page/data"
WANT = sys.argv[1:] or ["shell", "works", "skins", "light"]


def tangents(P, N, T, I):
    a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
    d1, d2 = T[I[:, 1]] - T[I[:, 0]], T[I[:, 2]] - T[I[:, 0]]
    det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
    r = np.where(np.abs(det) > 1e-14, 1 / np.where(det == 0, 1, det), 0)[:, None]
    e1, e2 = b - a, c - a
    u = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) * r
    v = (e2 * d1[:, :1] - e1 * d2[:, :1]) * r
    area = np.linalg.norm(np.cross(e1, e2), axis=1, keepdims=True)
    f = lambda q: q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-20) * area
    U, V = np.zeros_like(P, np.float64), np.zeros_like(P, np.float64)
    for k in range(3):
        np.add.at(U, I[:, k], f(u))
        np.add.at(V, I[:, k], f(v))
    U -= N * np.einsum("ij,ij->i", N, U)[:, None]
    l = np.linalg.norm(U, axis=1, keepdims=True)
    alt = np.cross(N, np.where(np.abs(N[:, 1:2]) < .9, [[0, 1, 0]], [[1, 0, 0]]))
    U = np.where(l > 1e-12, U / np.maximum(l, 1e-20), alt / np.maximum(np.linalg.norm(alt, axis=1, keepdims=True), 1e-9))
    w = np.where(np.einsum("ij,ij->i", np.cross(N, U), V) < 0, -1.0, 1.0)
    return np.concatenate([U, w[:, None]], 1).astype(np.float32)


def pack(name, parts):
    blob, meta, at = [], [], 0
    for q in parts:
        m = {k: v for k, v in q.items() if not isinstance(v, np.ndarray)}
        m["at"] = {}
        for k, v in q.items():
            if isinstance(v, np.ndarray):
                b = np.ascontiguousarray(v).tobytes()
                m["at"][k] = [at, int(v.size), str(v.dtype)]
                blob.append(b)
                pad = -len(b) % 4
                blob.append(b"\0" * pad)
                at += len(b) + pad
        meta.append(m)
    (OUT / f"{name}.bin").write_bytes(b"".join(blob))
    (OUT / f"{name}.json").write_text(json.dumps(meta), encoding="utf-8")
    print(name, round(at / 1e6, 1), "MB", sum(m["at"]["I"][1] // 3 for m in meta), "triangles", len(meta), "parts")


def shell():
    sys.path.insert(0, str(HERE / "make"))
    import shapes
    q = shapes.Parts()
    parts = []
    flat = shapes.Parts()
    shapes.petal(flat, "petal4", "silver", np.pi, relief="hunt", cols=90, rows=420)
    shapes.petal(q, "petal4", "silver", np.pi, cols=90, rows=420)
    for f in sorted((HERE / "shapes").glob("*.npz")):
        z = np.load(f)
        P, N, T, I, E = z["P"], z["N"], z["T"], z["I"], z["E"]
        name = f.stem
        if name == "petal4":
            a, b = flat.p[("petal4", "silver")], q.p[("petal4", "silver")]
            s = np.cumsum([0] + [len(x[0]) for x in a[:-1]])
            P, N, T = np.concatenate([x[0] for x in a]), np.concatenate([x[1] for x in b]), np.concatenate([x[2] for x in a])
            I, E = np.concatenate([x[3] + k for x, k in zip(a, s)]), np.concatenate([x[4] for x in a])
        rows = [(name, None)]
        if name == "behind":
            ang = np.degrees(np.arctan2(P[:, 0], -P[:, 2])) % 360
            k = np.minimum((ang[I].mean(1) / 45).astype(int), 7)
            far = np.abs(ang[I].max(1) - ang[I].min(1)) > 180
            k[far] = 7
            rows = [(f"behind{j}", k == j) for j in range(8)]
        if name == "kerb":
            ang = np.degrees(np.arctan2(P[I].mean(1)[:, 0], -P[I].mean(1)[:, 2]))
            k = np.round(ang / 45).astype(int) % 8
            rows = [(f"kerb{j}", k == j) for j in range(8)]
        U = tangents(P.astype(np.float64), N.astype(np.float64), T.astype(np.float64), I)
        for nm, keep in rows:
            J = I if keep is None else I[keep]
            used, inv = np.unique(J, return_inverse=True)
            parts.append({"name": nm, "skin": str(z["skin"]), "low": P[used].min(0).round(4).tolist(), "high": P[used].max(0).round(4).tolist(), "P": P[used].astype(np.float32), "N": N[used].astype(np.float32), "U": U[used], "T": T[used].astype(np.float32), "E": E[used].astype(np.float32), "I": inv.reshape(-1).astype(np.uint32)})
    pack("shell", parts)
    lamps = np.load(HERE / "shapes/lamps.npy")
    (OUT / "lamps.json").write_text(json.dumps(np.round(lamps, 4).tolist()))
    (OUT / "stands.json").write_text((HERE / "make/stands.json").read_text(encoding="utf-8"))
    (OUT / "tips.json").write_text((HERE / "shapes/tips.json").read_text(encoding="utf-8"))


def works():
    st = json.loads((HERE / "make/stands.json").read_text(encoding="utf-8"))
    only = [q[5:] for q in sys.argv if q.startswith("only=")]
    for w in st["works"]:
        k = w["key"]
        if only and k not in only:
            continue
        z = np.load(HERE / "kit" / k / "mesh.npz")
        info = json.loads((HERE / "kit" / k / "info.json").read_text(encoding="utf-8"))
        P, N, T, I, M = z["P"], z["N"], z["T"], z["I"], z["M"]
        parts = []
        T = T.copy()
        T[:, 1] = 1 - T[:, 1]
        U = tangents(P.astype(np.float64), N.astype(np.float64), T.astype(np.float64), I)
        for i, m in enumerate(info["materials"]):
            J = I[M == i]
            if not len(J):
                continue
            used, inv = np.unique(J, return_inverse=True)
            parts.append({"name": f"{k}-{i}", "pics": list(m["pics"]), "metal": m.get("metal", 1), "rough": m.get("rough", 1), "low": P[used].min(0).round(5).tolist(), "high": P[used].max(0).round(5).tolist(), "P": P[used].astype(np.float32), "N": N[used].astype(np.float32), "U": U[used], "T": T[used].astype(np.float32), "I": inv.reshape(-1).astype(np.uint32)})
        pack(f"work-{k}", parts)
        look = st["look"].get(k, {})
        for i, m in enumerate(info["materials"]):
            if "files" in look:
                m = {**m, "pics": {**{x: 0 for x in m["pics"] if x not in ("gloss", "specular")}, **look["files"]}}
            pic = lambda s, mode="RGB": np.asarray(Image.open(HERE / "kit" / k / f"{i}_{look.get('files', {}).get(s, s)}.png").convert(mode))
            lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
            enc = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
            c = lin(pic("colour").astype(np.float32) / 255)
            if "gain" in look or "gamma" in look:
                c = c ** look.get("gamma", 1) * np.array(look.get("gain", (1, 1, 1)), np.float32)
            n = c.shape[0]
            full = lambda v: np.full(c.shape[:2], v, np.float32)
            metal = pic("metal", "L").astype(np.float32) / 255 if "metal" in m["pics"] else full(look.get("metal", .9))
            rough = pic("rough", "L").astype(np.float32) / 255 if "rough" in m["pics"] else full(look.get("rough", .32))
            if "gloss" in m["pics"]:
                rough = 1 - pic("gloss", "L").astype(np.float32) / 255
                c = lin(pic("specular").astype(np.float32) / 255) + c * look.get("diffuse", .35)
                metal = full(look.get("metal", .92))
            if "metalAs" in look:
                metal = full(look["metalAs"])
            if "roughGain" in look:
                rough = rough * look["roughGain"][0] + look["roughGain"][1]
            Image.fromarray((np.clip(enc(c), 0, 1) * 255 + .5).astype(np.uint8)).save(OUT / f"{k}-{i}-colour.png", compress_level=1)
            shade = pic("shade", "L").astype(np.float32) / 255 if "shade" in m["pics"] else full(1.0)
            Image.fromarray((np.clip(np.dstack([rough, metal, shade]), 0, 1) * 255 + .5).astype(np.uint8)).save(OUT / f"{k}-{i}-rms.png", compress_level=1)
            if "relief" in m["pics"]:
                Image.fromarray(pic("relief")).save(OUT / f"{k}-{i}-relief.png", compress_level=1)
        print("  pictures of", k)


def halves(a):
    return .25 * (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2])


def moment(name, sx, sy, h, size=None):
    a = np.dstack([sx, sy, sx * sx + sy * sy, h]).astype(np.float32)
    while size and a.shape[0] > size:
        a = halves(a)
    n, b = a.shape[0], []
    dims = []
    while True:
        dims.append(list(a.shape[:2]))
        b.append(a.astype(np.float16).tobytes())
        if min(a.shape[:2]) == 1:
            break
        a = halves(a)
    (OUT / f"{name}.f16").write_bytes(b"".join(b))
    print(name, n, len(dims), "levels", round(sum(map(len, b)) / 1e6, 1), "MB")
    return {"size": dims}


def skins():
    S = HERE / "skins"
    meta = {}
    for k, size in (("beat", 4096), ("forge", 2048), ("plan", 2048), ("rub", 1024)):
        z = np.load(S / f"{k}.npz")
        lo, hi = np.percentile(z["h"], [0.2, 99.8])
        meta[k] = {**moment(k, z["sx"], z["sy"], (z["h"] - lo) / (hi - lo), size), "tile": float(z["tile"])}
    st = np.load(S / "stain.npy")
    Image.fromarray((np.clip(st, 0, 1) * 255 + .5).astype(np.uint8), "RGBA").save(OUT / "stain.png", compress_level=1)
    for k in ("bidri", "gold"):
        a = np.asarray(Image.open(S / f"{k}.png").convert("RGB"))
        Image.fromarray(a).resize((4096, 4096), Image.LANCZOS).save(OUT / f"{k}.png", compress_level=1)
    z = np.load(S / "hunt.npz")
    h, px = z["h"].astype(np.float32), float(z["px"])
    gy, gx = np.gradient(h, px)
    pic = np.asarray(Image.open(S / "hunt.png").convert("RGB"), np.float32) / 255
    big = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize((4096, 1024), Image.BICUBIC))
    meta["hunt"] = {**moment("hunt", big(gx), big(gy), big(h)), "wide": float(z["wide"]), "tall": float(z["tall"])}
    Image.fromarray((np.dstack([big(pic[..., i]) for i in range(3)]).clip(0, 1) * 255).astype(np.uint8)).save(OUT / "hunt.png", compress_level=1)
    Image.open(S / "sand.png").convert("RGB").save(OUT / "sand.png", compress_level=1)
    (OUT / "skins.json").write_text(json.dumps(meta))


def light():
    meta = {}
    for f in sorted((HERE / "bake").glob("*.npy")):
        a = np.load(f)
        b = np.dstack([a, np.ones(a.shape[:2], a.dtype)]).astype(np.float16)
        (OUT / f"light-{f.stem}.f16").write_bytes(b.tobytes())
        meta[f.stem] = [a.shape[1], a.shape[0], 9 if f.stem == "tray" else 22]
    (OUT / "light.json").write_text(json.dumps(meta))
    print("light", meta)


def raw():
    R = OUT / "raw"
    R.mkdir(exist_ok=True)
    todo = []
    only = [q[5:] for q in sys.argv if q.startswith("only=")]
    for f in sorted((HERE / "caps").glob("*.npz")):
        if only and not any(f.stem.startswith(q) for q in only):
            continue
        z = np.load(f)
        a, d = z["rgb"], z["far"]
        h, w = a.shape[:2]
        np.dstack([a, np.ones((h, w), np.float16)]).astype(np.float16).tofile(R / f"{f.stem}.f16")
        np.dstack([d, d, d, d]).astype(np.float16).tofile(R / f"{f.stem}.far.f16")
        todo.append({"name": f.stem, "w": w, "h": h, "size": 1024 if w == 4096 else 512 if w == 2048 else 256, "farSize": 1024 if d.shape[1] == 4096 else 512 if w == 4096 else 256, "farW": d.shape[1], "at": z["at"].round(4).tolist()})
    (R / "list.json").write_text(json.dumps(todo))
    print("raw", len(todo))


def hull():
    W, H, y0, y1 = 1024, 512, -1.3, 22.5
    R = np.full((H, W), 99.0)
    for f in sorted((HERE / "shapes").glob("*.npz")):
        if not (f.stem.startswith("petal") or f.stem in ("behind", "wall")):
            continue
        z = np.load(f)
        P, I = z["P"].astype(np.float64), z["I"]
        z.close()
        r = np.hypot(P[:, 0], P[:, 2])
        a = np.arctan2(P[:, 0], -P[:, 2])
        tri = np.stack([(a[I] / (2 * np.pi) + .5) * W, (P[I][..., 1] - y0) / (y1 - y0) * H, r[I]], -1)
        x = tri[..., 0]
        far = x.max(1) - x.min(1) > W / 2
        x[far] = np.where(x[far] < W / 2, x[far] + W, x[far])
        tri[..., 0] = x
        lo = np.floor(tri[..., :2].min(1)).astype(int)
        span = np.ceil(tri[..., :2].max(1)).astype(int) - lo
        big = span.max(0)
        d1, d2 = tri[:, 1, :2] - tri[:, 0, :2], tri[:, 2, :2] - tri[:, 0, :2]
        det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]
        ok = np.abs(det) > 1e-9
        for i in range(int(big[0]) + 1):
            for j in range(int(big[1]) + 1):
                q = lo + [i, j] + .5 - tri[:, 0, :2]
                u = np.where(ok, (q[:, 0] * d2[:, 1] - q[:, 1] * d2[:, 0]) / np.where(ok, det, 1), -1)
                v = np.where(ok, (d1[:, 0] * q[:, 1] - d1[:, 1] * q[:, 0]) / np.where(ok, det, 1), -1)
                m = (u >= -1e-3) & (v >= -1e-3) & (u + v <= 1.001) & (lo[:, 1] + j >= 0) & (lo[:, 1] + j < H)
                if m.any():
                    rr = tri[m, 0, 2] + u[m] * (tri[m, 1, 2] - tri[m, 0, 2]) + v[m] * (tri[m, 2, 2] - tri[m, 0, 2])
                    np.minimum.at(R, (lo[m, 1] + j, (lo[m, 0] + i) % W), rr)
    hole = R > 50
    from scipy.ndimage import distance_transform_edt
    k = distance_transform_edt(hole, return_distances=False, return_indices=True)
    R = R[k[0], k[1]]
    R.astype(np.float32).tofile(OUT / "hull.f32")
    (OUT / "hull.json").write_text(json.dumps([W, H]))
    print("hull", R.shape, "empty", hole.mean().round(4), "radius", R.min().round(2), R.max().round(2))


def cookie():
    from scipy.ndimage import gaussian_filter
    a = np.load(HERE / "caps/cookie.npy").astype(np.float32)[1024:]
    a = gaussian_filter(a, 2.2, mode=("nearest", "wrap"))
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)[::-1]).save(OUT / "cookie.png")
    print("cookie", a.shape, a.mean().round(3))


def jobs():
    st = json.loads((HERE / "make/stands.json").read_text(encoding="utf-8"))["works"]
    T = [np.array(v) for _, v in sorted(json.loads((HERE / "shapes/tips.json").read_text(encoding="utf-8")).items())]
    out = []
    for i, w in enumerate(st):
        a = math.atan2(w["x"], -w["z"])
        if "tips" in w:
            s = [T[k] for k, _ in w["tips"]]
        else:
            side = [(abs((math.atan2(v[0], -v[2]) - a - math.radians(75) + math.pi) % (2 * math.pi) - math.pi), k) for k, v in enumerate(T)]
            s = [np.array([.9 * math.sin(a), 5.42, -.9 * math.cos(a)]), T[min(side)[1]]]
        c, q = math.cos(math.radians(w["turn"])), math.sin(math.radians(w["turn"]))
        loc = []
        for v in s:
            d = v - np.array([w["x"], w["y"], w["z"]])
            loc.append([round(float(c * d[0] - q * d[2]), 5), round(float(d[1]), 5), round(float(q * d[0] + c * d[2]), 5)])
        out.append({"key": w["key"], "spots": loc, "size": 2048 if i == 0 else 1024})
    (OUT / "work-jobs.json").write_text(json.dumps(out))
    print("jobs", len(out))


sys.path.insert(0, str(HERE / "make"))
for k in [k for k in WANT if not k.startswith("only=")]:
    {"shell": shell, "works": works, "skins": skins, "light": light, "raw": raw, "jobs": jobs, "hull": hull, "cookie": cookie}[k]()
