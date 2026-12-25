"""A look at the Round on the processor, neighbours in place: shape, skins, relief and a rough reckoning of every lamp without shadows.
It is no proof of light. Open sky is pink. eye.py <shot> [<shot> ...] [w=960] [bare]"""
import json
import math
import struct
import sys
import time

import numpy as np
from PIL import Image

import form as R

Image.MAX_IMAGE_PIXELS = None
WEB = R.BELL.parents[1] / "web"
KIND = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}
PINK = np.array([1.0, .0, .9], np.float32)


def meshes(path):
    b = path.read_bytes()
    n = struct.unpack_from("<I", b, 12)[0]
    g, at = json.loads(b[20:20 + n]), 28 + n
    get = lambda i, w: np.frombuffer(b, KIND[g["accessors"][i]["componentType"]], g["accessors"][i]["count"] * w, at + g["bufferViews"][g["accessors"][i]["bufferView"]]["byteOffset"]).reshape(-1, w)
    for m in g["meshes"]:
        p = m["primitives"][0]
        I = get(p["indices"], 1).reshape(-1, 3).astype(np.int64)
        yield g["materials"][p["material"]]["name"], *(get(p["attributes"][k], w)[I] for k, w in (("POSITION", 3), ("NORMAL", 3), ("TEXCOORD_0", 2)))


def skin_of(folder, name):
    t = json.loads((folder / "room.json").read_text(encoding="utf-8"))["skins"].get(name) or {}
    d = folder
    if not t:
        d = WEB / "skins" / name
        f = d / "skin.json"
        t = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {"metres": [1, 1], "colour": "colour.png", "normal": "normal.png", "rough": "rough.png", "metal": "metal.png"}
    return d, t


CACHE = {}


def pic(d, t, k, fine):
    v = t.get(k)
    if not isinstance(v, str):
        return None if v is None else float(v)
    key = (str(d / v), fine)
    if key not in CACHE:
        im = Image.open(d / v)
        im = im.convert("RGBA" if k == "colour" else "RGB" if k == "normal" else "L")
        s = max(im.size) // fine
        if s > 1:
            im = im.reduce(s)
        CACHE[key] = np.asarray(im)
    return CACHE[key]


def finer(a, key, linear):
    """The finer levels of a picture, each the mean of four points of the one before; colour is averaged as light, as the packer does."""
    key = (*key, "levels")
    if key not in CACHE:
        out = [a]
        while min(out[-1].shape[:2]) >= 8 and len(out) < 8:
            b = out[-1][:out[-1].shape[0] // 2 * 2, :out[-1].shape[1] // 2 * 2].astype(np.float32)
            b = b ** 2 if linear else b
            b = (b[::2, ::2] + b[1::2, ::2] + b[::2, 1::2] + b[1::2, 1::2]) / 4
            out.append(((np.sqrt(b) if linear else b) + .5).astype(np.uint8))
        CACHE[key] = out
    return CACHE[key]


SHOTS = {
    "south": dict(eye=(0, 1.62, 21.6), at=(0, 3.0, 0), fov=84),
    "north": dict(eye=(0, 1.62, -21.6), at=(0, 3.0, 0), fov=84),
    "south-in": dict(eye=(0, 1.62, 19.0), at=(-9, 2.9, 12), fov=84),
    "bow": dict(eye=(1.2, 1.62, 14.6), at=(-1.0, 4.6, 4.0), fov=84),
    "parapet": dict(eye=(-8.05, 1.62, 8.05), at=(1.5, 6.5, -2.5), fov=92),
    "up": dict(eye=(0, 1.62, 11.25), at=(0, 16.0, 6.2), fov=100, roll=0),
    "up-gong": dict(eye=(0, 1.62, 7.2), at=(0, 30, 2.0), fov=104),
    "gate": dict(eye=(1.9, 1.62, 14.0), at=(0, .55, 10.8), fov=70),
    "wall": dict(eye=(14.5, 1.62, -9.0), at=(21.0, 3.0, -9.6), fov=84),
    "back": dict(eye=(0, 1.62, 11.6), at=(3.2, 3.6, 21.5), fov=90),
    "flare": dict(eye=(0, 1.62, 12.0), at=(-3.2, 7.0, 10.3), fov=80),
    "wall-near": dict(eye=(18.9, 1.62, -8.6), at=(20.6, 1.75, -9.4), fov=70),
    "rest": dict(eye=(7.6, 1.62, 13.2), at=(8.6, 1.15, 14.9), fov=60),
    "floor": dict(eye=(-9.6, 1.62, 11.3), at=(-8.2, 0, 13.2), fov=60),
}
_a = R.AZ[1]
SHOTS |= {"near-gong": dict(eye=(19.2, 1.62, -.4), at=(21.3, 2.1, .3), fov=62), "near-stand": dict(eye=(15.6, 1.62, .9), at=(17.2, .5, 0), fov=62),
          "bells": dict(eye=(-3.0, 1.62, 18.6), at=(-5.0, 6.0, 14.2), fov=70), "lip": dict(eye=(9.4, 1.62, 9.4), at=(8.6, 5.0, 8.6), fov=80)}
for i, a in enumerate(R.AZ):
    P = lambda r, w, y=1.62: (r * math.sin(w), y, -r * math.cos(w))
    SHOTS[f"stand-{i + 1}"] = dict(eye=P(14.6, a - .10), at=P(18.5, a + .02, 2.35), fov=84)
    SHOTS[f"stand-{i + 1}-out"] = dict(eye=P(19.4, a + .16), at=P(15.0, a - .10, 3.0), fov=84)


def draw(name, w=960, bare=False):
    t0 = time.time()
    shot = SHOTS[name]
    h = w * 9 // 16
    e = np.array(shot["eye"], float)
    f = np.array(shot["at"], float) - e
    f /= np.linalg.norm(f)
    r = np.cross(f, [0, 1, 0])
    r /= np.linalg.norm(r)
    M, k = np.stack([r, np.cross(r, f), f]), w / 2 / math.tan(math.radians(shot["fov"]) / 2)
    Z = np.full((h, w), 1e9, np.float32)
    G = np.zeros((h, w, 8), np.float32)
    S = np.full((h, w), -1, np.int16)
    skins = []
    rooms = [(R.ROOMS / "round", R.ROOMS / "round/room.glb")]
    if not bare:
        for q in ["gong", "shaft-mouth", *(f"shaft-{s}" for s in ("house", "market", "field", "voice", "body", "sky", "lamp"))]:
            rooms.append((WEB / "rooms" / q, R.BELLS / "near" / f"{q}.glb"))
    for folder, path in rooms:
        for skin, P, N, T in meshes(path):
            d, t = skin_of(folder, skin)
            m = np.array(t.get("metres", [1, 1]), float) * np.ones(2)
            cut = pic(d, t, "colour", 1024)[..., 3] if "cut" in t else None
            sid = len(skins)
            skins.append((d, t, m))
            V = ((P - e) @ M.T).astype(np.float64)
            side = np.einsum("ij,ij->i", np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), P[:, 0] - e) < 0
            z0 = V[..., 2]
            seen = side & (z0.max(1) > .05) & ~((V[..., 0] * k > z0 * w / 2).all(1) | (-V[..., 0] * k > z0 * w / 2).all(1) | (V[..., 1] * k > z0 * h / 2).all(1) | (-V[..., 1] * k > z0 * h / 2).all(1))
            for i in np.flatnonzero(seen):
                poly = [np.r_[V[i, j], N[i, j], T[i, j]] for j in range(3)]
                if V[i, :, 2].min() < .05:
                    out = []
                    for A, B in zip(poly, poly[1:] + poly[:1]):
                        if A[2] >= .05:
                            out.append(A)
                        if (A[2] >= .05) != (B[2] >= .05):
                            out.append(A + (B - A) * (.05 - A[2]) / (B[2] - A[2]))
                    poly = out
                ar = np.linalg.norm(np.cross(P[i, 1] - P[i, 0], P[i, 2] - P[i, 0]))
                for j in range(1, len(poly) - 1):
                    q3 = np.stack([poly[0], poly[j], poly[j + 1]])
                    x, y, z = w / 2 + k * q3[:, 0] / q3[:, 2], h / 2 - k * q3[:, 1] / q3[:, 2], 1 / q3[:, 2]
                    x0, x1, y0, y1 = max(0, math.ceil(x.min() - .5)), min(w - 1, math.floor(x.max() - .5)), max(0, math.ceil(y.min() - .5)), min(h - 1, math.floor(y.max() - .5))
                    if x1 < x0 or y1 < y0:
                        continue
                    dd = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
                    if abs(dd) < 1e-9:
                        continue
                    X, Y = np.arange(x0, x1 + 1)[None] + .5, np.arange(y0, y1 + 1)[:, None] + .5
                    b1 = ((X - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (Y - y[0])) / dd
                    b2 = ((x[1] - x[0]) * (Y - y[0]) - (X - x[0]) * (y[1] - y[0])) / dd
                    b0 = 1 - b1 - b2
                    s = b0 * z[0] + b1 * z[1] + b2 * z[2]
                    mm = (b0 >= -1e-6) & (b1 >= -1e-6) & (b2 >= -1e-6)
                    mm &= 1 / np.maximum(s, 1e-9) < Z[y0:y1 + 1, x0:x1 + 1]
                    if not mm.any():
                        continue
                    wt = np.stack([b0 * z[0], b1 * z[1], b2 * z[2]], -1)[mm] / s[mm][:, None]
                    at = wt @ q3[:, 3:]
                    jj, ii = np.nonzero(mm)
                    zz = 1 / s[mm]
                    if cut is not None:
                        uv = at[:, 3:5] / m
                        ok = cut[np.minimum(((1 - uv[:, 1] % 1) * cut.shape[0]).astype(int), cut.shape[0] - 1), np.minimum((uv[:, 0] % 1 * cut.shape[1]).astype(int), cut.shape[1] - 1)] > 127
                        at, jj, ii, zz = at[ok], jj[ok], ii[ok], zz[ok]
                    jj, ii = jj + y0, ii + x0
                    G[jj, ii, :5], Z[jj, ii], S[jj, ii] = at, zz, sid
    C = np.tile(PINK, (h, w, 1))
    yy, xx = np.mgrid[0:h, 0:w]
    d_ = np.stack([(xx + .5 - w / 2) / k, (h / 2 - yy - .5) / k, np.ones((h, w))], -1) @ M
    s_ = (-9 - e[1]) / np.minimum(d_[..., 1], -1e-4)
    hr_ = np.hypot(e[0] + d_[..., 0] * s_, e[2] + d_[..., 2] * s_)
    if not bare:
        C[(d_[..., 1] < 0) & (hr_ < 22)] = [.42, .13, .05]
    jj, ii = np.nonzero(S >= 0)
    z = Z[jj, ii]
    ray = np.stack([(ii + .5 - w / 2) / k, (h / 2 - jj - .5) / k, np.ones(len(ii))], -1)
    p = ((ray * z[:, None]) @ M + e).astype(np.float32)
    g = G[jj, ii]
    sid = S[jj, ii]
    col, rough, metal, glow = np.zeros((len(ii), 3), np.float32), np.full(len(ii), .5, np.float32), np.ones(len(ii), np.float32), np.zeros((len(ii), 3), np.float32)
    n = g[:, :3] / np.maximum(np.linalg.norm(g[:, :3], axis=1, keepdims=True), 1e-9)
    for q, (d, t, m) in enumerate(skins):
        o = np.flatnonzero(sid == q)
        if not len(o):
            continue
        U = G[..., 3:5] / m.astype(np.float32)
        y_, x_ = jj[o], ii[o]
        go = []
        for ay, ax in ((0, 1), (1, 0)):
            y1, x1, y2, x2 = np.minimum(y_ + ay, h - 1), np.minimum(x_ + ax, w - 1), np.maximum(y_ - ay, 0), np.maximum(x_ - ax, 0)
            a1, a2 = U[y1, x1] - U[y_, x_], U[y_, x_] - U[y2, x2]
            a1[S[y1, x1] != q] = 1e6
            a2[S[y2, x2] != q] = 1e6
            a = np.where((np.abs(a1).sum(1) <= np.abs(a2).sum(1))[:, None], a1, a2)
            a[np.abs(a).sum(1) > 1e5] = 0
            go.append(a)
        long_ = [np.linalg.norm(a * m, axis=1) for a in go]
        way = np.where((long_[0] >= long_[1])[:, None], go[0], go[1])
        wide_ = np.maximum(np.minimum(*long_), np.maximum(*long_) / 8) / m[0]
        wide_ = np.where(wide_ > 0, wide_, z[o] / k / m[0])
        step = np.percentile(wide_, 5)
        fine = int(np.clip(2 ** round(math.log2(max(1 / max(step, 1e-6), 64)) + .5), 128, 4096))
        uv = g[o, 3:5] / m

        def look(a, name=None):
            all_ = finer(a, (str(d), t[name or key], fine), name == "colour")
            lev = np.clip(np.round(np.log2(np.maximum(wide_ * a.shape[1], 1))), 0, len(all_) - 1).astype(int)
            sum_ = np.zeros((len(uv), *a.shape[2:]), np.float32)
            for l_ in np.unique(lev):
                e_, b = np.flatnonzero(lev == l_), all_[l_]
                H, W = b.shape[:2]
                for s_ in (np.arange(8) + .5) / 8 - .5:
                    x = uv[e_] + way[e_] * s_
                    v = b[np.minimum(((1 - x[:, 1] % 1) * H).astype(int), H - 1), np.minimum((x[:, 0] % 1 * W).astype(int), W - 1)].astype(np.float32) / 255
                    sum_[e_] += v ** 2.2 if name == "colour" else v
            return sum_ / 8
        a = pic(d, t, "colour", fine)
        col[o] = look(a, "colour")[:, :3]
        for key, box in (("rough", rough), ("metal", metal)):
            a = pic(d, t, key, fine)
            if a is not None:
                box[o] = look(a) if hasattr(a, "shape") else a
        a = pic(d, t, "normal", fine)
        if a is not None:
            v = look(a, "normal") * 2 - 1
            tan = v[:, :2] / np.maximum(v[:, 2:], .05) * t.get("normalScale", 1)
            nn = n[o]
            s = np.cross([0, 1.0, 0], nn)
            L = np.linalg.norm(s, axis=1, keepdims=True)
            rad = np.stack([-p[o, 2], 0 * p[o, 0], p[o, 0]], 1)
            rad /= np.maximum(np.linalg.norm(rad, axis=1, keepdims=True), 1e-6)
            s = np.where(L > .12, s / np.maximum(L, 1e-6), rad)
            nn = nn + s * tan[:, :1] + np.cross(nn, s) * tan[:, 1:]
            n[o] = nn / np.linalg.norm(nn, axis=1, keepdims=True)
        if "glow" in t:
            glow[o] = look(pic(d, t, "glow", fine), "glow")[:, None] * np.array(t["glowColour"], np.float32)
        if sum(x.nbytes for v in CACHE.values() for x in (v if isinstance(v, list) else [v])) > 3e8:
            CACHE.clear()
    eye = e - p
    eye /= np.linalg.norm(eye, axis=1, keepdims=True)
    F0 = .04 * (1 - metal[:, None]) + col * metal[:, None]
    al = np.maximum(rough, .12) ** 2
    out = np.zeros_like(col)
    info = json.loads((R.BELLS / "shapes/round/info.json").read_text())
    rp, y = np.hypot(p[:, 0], p[:, 2]), p[:, 1]
    refl = 2 * (n * eye).sum(1, keepdims=True) * n - eye
    fres = F0 + (1 - F0) * ((1 - np.clip((n * eye).sum(1), 0, 1)) ** 5 * (1 - rough) ** 2)[:, None]
    nv = np.clip((n * eye).sum(1), .05, 1)

    def lamp(q, watt, to=None, wide=None, blend=.5, flat_=None, size=.05):
        l = np.array(q, np.float32) - p
        d2 = (l * l).sum(1)
        dist = np.sqrt(d2)
        l /= dist[:, None]
        e_ = 1 / np.maximum(d2, .02)
        if to is not None:
            x = np.array(to, float) - q
            x /= np.linalg.norm(x)
            c = -(l @ x)
            if wide:
                hw = math.radians(wide / 2)
                e_ = e_ * np.clip((c - math.cos(hw)) / max((1 - math.cos(hw)) * blend, 1e-3), 0, 1) / (4 * math.pi)
            else:
                e_ = e_ * np.clip(c, 0, 1) / math.pi
        else:
            e_ = e_ / (4 * math.pi)
        nl = np.clip((n * l).sum(1), 0, 1)
        hv = l + eye
        hv /= np.maximum(np.linalg.norm(hv, axis=1, keepdims=True), 1e-9)
        nh = np.clip((n * hv).sum(1), 0, 1)
        a = np.minimum(al + size / np.maximum(dist, .1) * .5, 1)
        D = a * a / (math.pi * (nh * nh * (a * a - 1) + 1) ** 2)
        kk = (rough + 1) ** 2 / 8
        vis = 1 / (4 * (nl * (1 - kk) + kk) * (nv * (1 - kk) + kk))
        E = (e_ * nl)[:, None] * np.array(watt, np.float32)
        nonlocal out
        out = out + E * (col * (1 - metal)[:, None] / math.pi + fres * np.minimum(D * vis, 40)[:, None])

    room_ = np.isin(sid, np.arange(12))
    for q in info["lights"]:
        c = np.array(q["colour"]) * q["power"]
        if q["kind"] == "SPOT":
            lamp(q["at"], c, q["to"], q["wide"], q["blend"], size=q["size"])
        elif q["name"] == "seam":
            x_, y_, z_ = q["at"]
            lamp((x_, y_, z_), c, [x_, 5, z_], size=.4)
        elif q["name"] == "cool":
            lamp(q["at"], c, q["to"], size=4)
    for x, y_, z_, s in info["flames"]:
        lamp((x, y_, z_), np.array([1, .52, .18]) * 9)
    for a in np.arange(12) * math.tau / 12:
        lamp((10.45 * math.sin(a), -.6, -10.45 * math.cos(a)), np.array([1, .42, .12]) * 60, (10.45 * math.sin(a), 5, -10.45 * math.cos(a)), size=2)
    hit = p + refl * np.clip(np.where(refl[:, 1] < -.02, y / np.maximum(-refl[:, 1], .02), 14), 0, 14)[:, None]
    hr = np.hypot(hit[:, 0], hit[:, 2])
    down = np.clip(-refl[:, 1] * 3, 0, 1)
    env = np.stack([np.interp(hr, [0, 10, 11, 14, 19, 21, 23], v) for v in ([.30, .32, .10, .20, .24, .5, .5], [.21, .22, .06, .09, .10, .16, .16], [.13, .14, .04, .05, .05, .05, .05])], -1)
    upenv = np.stack([np.interp(hr, [0, 9, 12, 14, 22], v) for v in ([.60, .55, .22, .05, .05], [.50, .45, .15, .035, .03], [.42, .38, .09, .025, .02])], -1)
    env = env * down[:, None] + upenv * (1 - down[:, None])
    far = (rp < 11.4) & (y > 8.3)
    amb = np.where(far[:, None], [.42, .34, .26], [.055, .040, .032])
    out = out + (1 - metal)[:, None] * col * amb * .9 + fres * env * np.where(far, .9, .75)[:, None] + glow * .5
    out = out + np.where(far[:, None], col * [.17, .13, .10], 0)
    x = out * shot.get("exposure", 1.5)
    x = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1)
    C[jj, ii] = x ** (1 / 2.2)
    f_ = R.BELLS / "see" / f"eye-{name}.png"
    Image.fromarray((np.clip(C, 0, 1) * 255).astype(np.uint8)).save(f_)
    lum = (np.clip(C, 0, 1) @ [.2126, .7152, .0722])[S >= 0]
    print(f_.name, f"{(S < 0).mean():.2%} open; darkest tenth {np.percentile(lum, 10) * 255:.0f}, middle {np.median(lum) * 255:.0f}; {time.time() - t0:.0f} s", flush=True)


if __name__ == "__main__":
    a = sys.argv[1:]
    w = next((int(x[2:]) for x in a if x.startswith("w=")), 960)
    for s in [x for x in a if x in SHOTS]:
        draw(s, w, "bare" in a)
