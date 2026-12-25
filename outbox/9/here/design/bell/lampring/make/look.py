"""Pictures of the room by its own flames, on the processor: look.py <shot> ...   A shot stands in shots.json."""
import json
import math
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, median_filter

import prepare
from form import *
from paint import table

TMP = BELLS / "reckon"
MODS = BELLS.parents[2] / "virtual-walkthrough-metal/node_modules"
TINT = np.array([1.0, .62, .30], np.float32)
LUM = np.array([.2126, .7152, .0722], np.float32)
EXPO = 8.2


def node(*a):
    subprocess.run(["node", str(Path(__file__).with_name("look.mjs")), str(MODS), str(TMP), *a], check=True)


def scene():
    """every triangle in the order of prepare.py, with its texture coordinates and skin"""
    N, T, which, src = [], [], [], []
    t = table(ME)
    for k, P, n, uv, _ in prepare.glb(BELLS / "shapes" / ME / "next/room.glb"):
        N.append(n); T.append(uv); which.append(np.full(len(P), len(src))); src.append((k, t.get(k)))
    for w, pic, P, n, uv in prepare.works():
        N.append(n); T.append(uv); which.append(np.full(len(P), len(src))); src.append((f"work-{w['spot']}", pic))
    P = np.fromfile(TMP / "tri.f32", np.float32).reshape(-1, 3, 3)
    return P, np.concatenate(N), np.concatenate(T), np.concatenate(which), src


def radiance():
    """mean light of each face times how white it is, for what is seen in a mirror"""
    face, d = np.fromfile(TMP / "face.i32", np.int32), np.fromfile(TMP / "direct.f32", np.float32)
    b = np.fromfile(TMP / "bounce.f32", np.float32)
    white = np.fromfile(TMP / "white.f32", np.float32)
    n = len(white)
    c = np.maximum(np.bincount(face, minlength=n), 1)
    B = (np.bincount(face, b, n) / c).astype(np.float32)
    (np.minimum(np.bincount(face, d, n) / c + B, 4) * white).astype(np.float32).tofile(TMP / "radiance.f32")
    return B


def picture(path, mode="RGB", most=2048):
    im = Image.open(path).convert(mode)
    if max(im.size) > most:
        im = im.reduce(math.ceil(max(im.size) / most))
    return levels(np.asarray(im, np.float32) / 255)


def levels(pic):
    """the picture at half, a quarter ... of its size, as a card keeps it"""
    o = [pic]
    while min(o[-1].shape[:2]) > 8:
        p = o[-1][:o[-1].shape[0] // 2 * 2, :o[-1].shape[1] // 2 * 2]
        o.append((p[::2, ::2] + p[1::2, ::2] + p[::2, 1::2] + p[1::2, 1::2]) / 4)
    return o


def sample(mips, u, v, texels=None):
    """texels: how many of the finest points lie under one point of the screen"""
    if texels is None:
        return one(mips[0], u, v)
    k = np.clip(np.floor(np.log2(np.maximum(texels, 1)) + .5), 0, len(mips) - 1).astype(int)
    o = None
    for i in np.unique(k):
        m = k == i
        z = one(mips[i], u[m], v[m])
        o = np.zeros((len(u), z.shape[1]), np.float32) if o is None else o
        o[m] = z
    return o


def one(pic, u, v):
    h, w = pic.shape[:2]
    x, y = (u % 1) * w - .5, (v % 1) * h - .5
    i, j = np.floor(y).astype(int), np.floor(x).astype(int)
    fy, fx = (y - i)[:, None], (x - j)[:, None]
    g = lambda a, b: pic[a % h, b % w].reshape(len(u), -1)
    return (g(i, j) * (1 - fx) + g(i, j + 1) * fx) * (1 - fy) + (g(i + 1, j) * (1 - fx) + g(i + 1, j + 1) * fx) * fy


def draw(S, B, shot, name, w=960, h=540, pics={}):
    P, N, T, which, src = S
    a, b = math.radians(shot["az"]), math.radians(shot.get("pitch", 0))
    e = at(shot["from"][1], shot["from"][0], shot.get("high", 1.62)) if "eye" not in shot else np.array(shot["eye"], float)
    f = np.array([math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)])
    r = np.array([math.cos(a), 0, math.sin(a)])
    u, k = np.cross(r, f), w / 2 / math.tan(math.radians(shot.get("fov", 75)) / 2)
    (TMP / f"{name}.json").write_text(json.dumps(dict(eye=list(map(float, e)), right=r.tolist(), up=u.tolist(), front=f.tolist(), w=w, h=h, k=k)))
    node("see", name)
    hit = np.fromfile(TMP / f"{name}.hit", np.float32).reshape(-1, 5)
    ok = hit[:, 0] >= 0
    F, X = hit[ok, 0].astype(int), hit[ok, 1:4].astype(np.float64)
    A, e1, e2 = P[F, 0], P[F, 1] - P[F, 0], P[F, 2] - P[F, 0]
    d11, d12, d22 = (e1 * e1).sum(1), (e1 * e2).sum(1), (e2 * e2).sum(1)
    q = X - A
    p1, p2 = (q * e1).sum(1), (q * e2).sum(1)
    D = np.maximum(d11 * d22 - d12 * d12, 1e-18)
    s, t = np.clip((d22 * p1 - d12 * p2) / D, 0, 1)[:, None], np.clip((d11 * p2 - d12 * p1) / D, 0, 1)[:, None]
    unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
    G = unit(N[F, 0] + (N[F, 1] - N[F, 0]) * s + (N[F, 2] - N[F, 0]) * t)
    uv = T[F, 0] + (T[F, 1] - T[F, 0]) * s + (T[F, 2] - T[F, 0]) * t
    lean = np.clip(np.abs(((e - X) * G).sum(1)) / np.linalg.norm(e - X, axis=1), .06, 1)
    foot = hit[ok, 4] / k / np.sqrt(lean)
    n, base = G.copy(), np.zeros((len(F), 3), np.float32)
    rough, metal = np.full(len(F), .5, np.float32), np.ones(len(F), np.float32)
    t1, t2 = T[F, 1] - T[F, 0], T[F, 2] - T[F, 0]
    det = t1[:, 0] * t2[:, 1] - t2[:, 0] * t1[:, 1]
    det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]
    tu, tv = unit((e1 * t2[:, 1:] - e2 * t1[:, 1:]) / det), unit((e2 * t1[:, :1] - e1 * t2[:, :1]) / det)
    for g in np.unique(which[F]):
        m = which[F] == g
        label, skin = src[g]
        if isinstance(skin, dict):
            at_ = lambda c, mode="RGB": pics.setdefault((label, c), picture(ROOMS / ME / skin[c], mode))
            x, y = uv[m, 0] / skin["metres"][0], 1 - uv[m, 1] / skin["metres"][1]
            far = foot[m] / skin["metres"][0] * at_("colour")[0].shape[1]
            base[m] = sample(at_("colour"), x, y, far) ** 2.2
            rough[m] = sample(at_("rough", "L"), x, y, far)[:, 0]
            metal[m] = sample(at_("metal", "L"), x, y, far)[:, 0] if "metal" in skin else 0
            z = (sample(at_("normal"), x, y, far) * 2 - 1)[:, :2] * skin.get("normalScale", 1)
            n[m] = unit(G[m] + tu[m] * z[:, :1] + tv[m] * z[:, 1:])
        else:
            q = json.loads((skin.parent / "info.json").read_text())[int(skin.name.split("-")[0])]
            get = lambda c: sample(pics.setdefault(skin.parent / q[c], picture(skin.parent / q[c])), uv[m, 0], uv[m, 1])
            base[m] = get("colour") ** 2.2
            z = get("skin") if q["skin"] else np.ones((m.sum(), 3), np.float32)
            rough[m], metal[m] = z[:, 1] * q["rough"], z[:, 2] * q["metal"]
            if q["relief"]:
                z = get("relief")[:, :2] * 2 - 1
                n[m] = unit(G[m] + tu[m] * z[:, :1] + tv[m] * z[:, 1:] * (1 if q["green"] == "down" else -1))
    v = unit(e - X)
    low = (n * v).sum(1, keepdims=True)
    n = unit(np.where(low < .03, n + v * (.03 - low), n))
    np.c_[X, G, n, v, rough].astype(np.float32).tofile(TMP / f"{name}.ask")
    node("shine", name)
    E, high, mirror, clear = np.fromfile(TMP / f"{name}.shine", np.float32).reshape(-1, 4).T
    calm, label = np.zeros((h, w), np.float32), np.full(w * h, -1)
    label[ok] = which[F]
    calm.ravel()[ok], label = clear, label.reshape(h, w)
    for g in np.unique(which[F]):
        y_, x_ = np.nonzero(label == g)
        box = np.s_[max(0, y_.min() - 6):y_.max() + 7, max(0, x_.min() - 6):x_.max() + 7]
        m = label[box] == g
        soft_ = gaussian_filter(calm[box] * m, 1.7) / np.maximum(gaussian_filter(m.astype(np.float32), 1.7), 1e-3)
        calm[box] = np.where(m, soft_, calm[box])
    clear = calm.ravel()[ok]
    E, high = E * clear, high * clear
    flat = np.zeros(w * h, np.float32)
    flat[ok] = mirror
    mirror = np.where(rough > .3, np.minimum(mirror, 2.5 * median_filter(flat.reshape(h, w), 5).ravel()[ok] + .01), mirror)
    full = np.zeros(w * h, np.float32)
    full[ok] = B[F]
    soft = gaussian_filter(full.reshape(h, w), 5).ravel()[ok]
    full[ok] = E
    E = median_filter(full.reshape(h, w), 3).ravel()[ok] + soft
    M = metal[:, None]
    F0 = base * M + .04 * (1 - M)
    fr = F0 + (np.maximum(1 - rough[:, None], F0) - F0) * (1 - np.clip((n * v).sum(1, keepdims=True), 0, 1)) ** 5
    C = base * (1 - M) * E[:, None] + fr * (mirror + high)[:, None]
    img = np.zeros((w * h, 3), np.float32)
    img[ok] = C * TINT
    img = img.reshape(h, w, 3)
    deep = np.where(ok, hit[:, 4], 1e9).reshape(h, w)
    names = np.full(w * h, -1)
    names[ok] = which[F]
    lum = (img @ LUM).copy()
    for x, y, z, tall_ in np.fromfile(TMP / "flames.f32", np.float32).reshape(-1, 4):
        c = np.array([x, y + tall_ * .5, z]) - e
        d = c @ f
        if d < .08:
            continue
        px, py, hh = w / 2 + k * (c @ r) / d, h / 2 - k * (c @ u) / d, max(k * tall_ / 2 / d, .8)
        if not (-9 < px < w + 9 and -9 < py < h + 9):
            continue
        rad = int(hh * 3) + 2
        y0, y1, x0, x1 = max(0, int(py) - rad), min(h, int(py) + rad), max(0, int(px) - rad), min(w, int(px) + rad)
        if y1 <= y0 or x1 <= x0:
            continue
        Y, X_ = np.mgrid[y0:y1, x0:x1] + .5
        g = (py - Y) / hh
        half = hh * .30 * np.sqrt(np.clip(1 - g * g, 0, 1)) * np.clip(1.05 - .75 * g, .1, 1.6)
        body = np.clip((half - np.abs(X_ - px)) / max(1, hh * .1) + .5, 0, 1) * (np.abs(g) < 1)
        see = deep[y0:y1, x0:x1] > d - .03
        img[y0:y1, x0:x1] += (see * (body * 3 + .05 * np.exp(-((X_ - px) ** 2 + (Y - py) ** 2) / (hh * 1.3) ** 2)))[..., None] * np.array([1, .70, .30])
    c = img * EXPO
    c = c / (1 + c.max(-1, keepdims=True))
    shown = np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
    return (np.clip(shown, 0, 1) * 255).astype(np.uint8), lum, names.reshape(h, w), (~ok).mean(), src


def fresh():
    """no picture from an older shape: script, export and triangles have to follow each other in time"""
    age = [f.stat().st_mtime for f in (*(Path(__file__).with_name(n) for n in ("ring.py", "place.py")), BELLS / "shapes" / ME / "next/room.glb", TMP / "tri.f32", TMP / "bounce.f32")]
    if max(age[:2]) > age[2]:
        sys.exit("ring.py or place.py is newer than room.glb: check.sh first")
    if not age[2] < age[3] < age[4]:
        sys.exit("the reckoned light belongs to an older shape: reckon.sh first")
    print("shape of", time.strftime("%d %b %H:%M:%S", time.localtime(age[2])))


def main():
    fresh()
    shots = json.loads(Path(__file__).with_name("shots.json").read_text(encoding="utf-8"))
    S, B = scene(), radiance()
    for name in sys.argv[1:] or shots:
        im, lum, _, gap, _ = draw(S, B, shots[name], name)
        Image.fromarray(im).save(BELLS / "see" / f"{name}.png")
        g = im.astype(float) @ LUM
        print(f"{name}: open {gap:.1%}, shown darkest tenth under {np.percentile(g, 10):.0f} of 255, middle {np.median(g):.0f}, brightest tenth over {np.percentile(g, 90):.0f}, sinks to black (under 8) {(g < 8).mean():.1%}", flush=True)


if __name__ == "__main__":
    main()
