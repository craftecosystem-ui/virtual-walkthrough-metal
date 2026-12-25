import json
import math
import sys

import numpy as np
from PIL import Image

from form import BELLS, ROOMS
from joints import read
from paint import table

SKY = np.array([1.0, .0, .9])


def uv(path):
    import struct
    b = path.read_bytes()
    n = struct.unpack_from("<I", b, 12)[0]
    g, at, out = json.loads(b[20:20 + n]), 28 + n, []
    get = lambda i, w: np.frombuffer(b, {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[g["accessors"][i]["componentType"]], g["accessors"][i]["count"] * w, at + g["bufferViews"][g["accessors"][i]["bufferView"]]["byteOffset"]).reshape(-1, w)
    for m in g["meshes"]:
        p = m["primitives"][0]
        I = get(p["indices"], 1).reshape(-1, 3).astype(int)
        out.append((m["name"], *(get(p["attributes"][k], w)[I].astype(np.float32) for k, w in (("POSITION", 3), ("NORMAL", 3), ("TEXCOORD_0", 2)))))
    return out


def works(info):
    for w in info["works"]:
        d = BELLS / "works" / w["id"]
        a = math.radians(w["turn"])
        R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
        for i, q in enumerate(json.loads((d / "info.json").read_text())):
            P, N, T = (np.fromfile(d / f"{i}.{x}", np.float32).reshape(-1, c) for x, c in (("P", 3), ("N", 3), ("T", 2)))
            I = np.fromfile(d / f"{i}.I", np.uint32).astype(int).reshape(-1, 3)
            yield d / q["colour"], (P @ R.T + [w["x"], w["y"], w["z"]])[I], (N @ R.T)[I], T[I]


def draw(me, shot, w=960, h=540):
    info = json.loads((BELLS / "shapes" / me / "info.json").read_text())
    t = table(me)
    c = np.array([info["centre"][0], 0, info["centre"][1]])
    a = math.radians(shot["from"][0])
    e = c + [shot["from"][1] * math.sin(a), shot.get("high", 1.62), -shot["from"][1] * math.cos(a)]
    a, b = math.radians(shot["az"]), math.radians(shot["pitch"])
    f = np.array([math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)])
    r = np.array([math.cos(a), 0, math.sin(a)])
    M, k = np.stack([r, np.cross(r, f), f]), w / 2 / math.tan(math.radians(shot["fov"]) / 2)
    Z, C = np.full((h, w), 1e9, np.float32), np.tile(SKY, (h, w, 1)).astype(np.float32)
    lamp = np.array(info["big"][0]["at"]) if info["big"] else c + [0, 8, 0]
    small = [(np.array(l["at"]), l["power"] / 65, np.array(l["colour"])) for l in info["lights"] if l["name"] == "work" and np.linalg.norm(np.array(l["at"]) - e) < shot.get("lamps", 0)]
    group = [(ROOMS / me / t[n]["colour"], t[n], P, N, T) for n, P, N, T in uv(BELLS / "shapes" / me / "next/room.glb") if n in t]
    group += [(p, None, P, N, T) for p, P, N, T in works(info)]
    for path, q, P, N, T in group:
        im = Image.open(path)
        im = im.convert("RGBA")
        im.thumbnail((1024, 1024))
        pic = (np.asarray(im, np.float32) / 255) ** 2.2
        ph, pw = pic.shape[:2]
        tan = None
        if q and q["normalScale"] > .1:
            g = Image.open(ROOMS / me / q["normal"]).convert("RGB").resize((pw, ph), Image.BILINEAR)
            g = np.asarray(g, np.float32) / 127.5 - 1
            tan = g[..., :2] / np.maximum(g[..., 2:], .05) * q["normalScale"]
        V = (P - e) @ M.T
        for tri in range(0, len(V), 40000):
            v, nn, tt, pp = V[tri:tri + 40000], N[tri:tri + 40000], T[tri:tri + 40000], P[tri:tri + 40000]
            face = np.einsum("ij,ij->i", np.cross(pp[:, 1] - pp[:, 0], pp[:, 2] - pp[:, 0]), pp[:, 0] - e) < 0
            for i in np.flatnonzero(face & (v[..., 2].max(1) > .05)):
                poly = [np.r_[v[i, j], nn[i, j], tt[i, j]] for j in range(3)]
                if v[i, :, 2].min() < .05:
                    out = []
                    for A, B in zip(poly, poly[1:] + poly[:1]):
                        if A[2] >= .05:
                            out.append(A)
                        if (A[2] >= .05) != (B[2] >= .05):
                            out.append(A + (B - A) * (.05 - A[2]) / (B[2] - A[2]))
                    poly = out
                for j in range(1, len(poly) - 1):
                    q3 = np.stack([poly[0], poly[j], poly[j + 1]])
                    x, y, z = w / 2 + k * q3[:, 0] / q3[:, 2], h / 2 - k * q3[:, 1] / q3[:, 2], 1 / q3[:, 2]
                    x0, x1, y0, y1 = max(0, math.ceil(x.min() - .5)), min(w - 1, math.floor(x.max() - .5)), max(0, math.ceil(y.min() - .5)), min(h - 1, math.floor(y.max() - .5))
                    if x1 < x0 or y1 < y0:
                        continue
                    d = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
                    if abs(d) < 1e-9:
                        continue
                    X, Y = np.arange(x0, x1 + 1)[None] + .5, np.arange(y0, y1 + 1)[:, None] + .5
                    b1 = ((X - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (Y - y[0])) / d
                    b2 = ((x[1] - x[0]) * (Y - y[0]) - (X - x[0]) * (y[1] - y[0])) / d
                    b0 = 1 - b1 - b2
                    s = b0 * z[0] + b1 * z[1] + b2 * z[2]
                    m = (b0 >= -1e-6) & (b1 >= -1e-6) & (b2 >= -1e-6) & (1 / np.maximum(s, 1e-9) < Z[y0:y1 + 1, x0:x1 + 1])
                    if not m.any():
                        continue
                    wt = np.stack([b0 * z[0], b1 * z[1], b2 * z[2]], -1)[m] / s[m][:, None]
                    at = wt @ q3
                    uvw = at[:, 6:] / (q["metres"] if q else 1)
                    vv = (1 - uvw[:, 1] % 1) if q else uvw[:, 1] % 1
                    iy, ix = np.minimum((vv * ph).astype(int), ph - 1), np.minimum((uvw[:, 0] % 1 * pw).astype(int), pw - 1)
                    col = pic[iy, ix]
                    n = at[:, 3:6]
                    if tan is not None:
                        side = np.cross([0, 1.0, 0], n)
                        L = np.linalg.norm(side, axis=1, keepdims=True)
                        side = np.where(L > .05, side / np.maximum(L, 1e-6), [1.0, 0, 0])
                        n = n - side * tan[iy, ix][:, :1] - np.cross(n, side) * tan[iy, ix][:, 1:]
                    n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
                    p = at[:, :3] @ M + e
                    l = lamp - p
                    l /= np.linalg.norm(l, axis=1, keepdims=True)
                    eye = e - p
                    eye /= np.linalg.norm(eye, axis=1, keepdims=True)
                    hv = l + eye
                    hv /= np.maximum(np.linalg.norm(hv, axis=1, keepdims=True), 1e-9)
                    lit = .35 + .55 * np.clip((n * l).sum(1), 0, 1) + .25 * np.clip(-n[:, 1], 0, 1) + 1.1 * np.clip((n * hv).sum(1), 0, 1) ** 24
                    lit = lit[:, None] * (.30 if small else 1.0) * np.ones(3)
                    for o, force, tint in small:
                        l = o - p
                        r2 = (l * l).sum(1)
                        l /= np.sqrt(r2)[:, None]
                        hv = l + eye
                        hv /= np.maximum(np.linalg.norm(hv, axis=1, keepdims=True), 1e-9)
                        lit = lit + ((.85 * np.clip((n * l).sum(1), 0, 1) + 1.4 * np.clip((n * hv).sum(1), 0, 1) ** 24 * ((n * l).sum(1) > 0)) * force / np.maximum(r2, .01))[:, None] * tint
                    rgb = col[:, :3] * lit * 1.5
                    if q and "glow" in q:
                        rgb = np.ones_like(rgb) * [1, .85, .6]
                    ok = col[:, 3] > .5 if q and "cut" in q else np.ones(len(col), bool)
                    jj, ii = np.nonzero(m)
                    jj, ii = jj[ok] + y0, ii[ok] + x0
                    C[jj, ii], Z[jj, ii] = rgb[ok], 1 / s[m][ok]
    out = BELLS / "see" / f"look-{shot['name']}.png"
    Image.fromarray((np.clip(C, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(out)
    print(out, f"{(Z > 1e8).mean():.1%} open")


if __name__ == "__main__":
    job = json.loads((BELLS / "jobs" / sys.argv[1]).read_text(encoding="utf-8"))
    for q in job["shots"]:
        if len(sys.argv) < 3 or q["name"] in sys.argv[2:]:
            draw(job["bell"], q)
