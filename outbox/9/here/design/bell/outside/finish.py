import json
import math
import struct
import sys
from pathlib import Path
import time
import zlib
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from scipy.ndimage import minimum_filter, uniform_filter
from PIL import Image
from scipy.fft import irfft2, next_fast_len, rfft2
from scipy.ndimage import gaussian_filter, map_coordinates, zoom

sys.path.insert(0, str(Path(__file__).resolve().parent))
from forms import HERE, SPHERE, rad

LUT = np.fromfile(HERE.parents[1] / "hall/page/data/lut.f16", np.float16).reshape(48, 48, 48, 4)[..., :3].astype(np.float32)
LO, HI = -12.0, 9.0
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def read_exr(path, want=None, hands=12):
    b = open(path, "rb").read()
    assert b[:4] == b"\x76\x2f\x31\x01"
    many = bool(struct.unpack_from("<I", b, 4)[0] & 0x1000)
    i, heads = 8, []
    while True:
        head = {}
        while b[i]:
            j = b.index(0, i); name = b[i:j].decode(); i = j + 1
            j = b.index(0, i); kind = b[i:j].decode(); i = j + 1
            n = struct.unpack_from("<i", b, i)[0]; i += 4
            head[name] = (kind, b[i:i + n]); i += n
        i += 1
        if head:
            heads.append(head)
        if not many or not head:
            break
    size, kinds = {0: 4, 1: 2, 2: 4}, {0: "<u4", 1: "<f2", 2: "<f4"}
    out, todo = {}, []
    for head in heads:
        ch, q, j = [], head["channels"][1], 0
        while q[j]:
            k = q.index(0, j); ch.append((q[j:k].decode(), struct.unpack_from("<i", q, k + 1)[0])); j = k + 17
        x0, y0, x1, y1 = struct.unpack("<4i", head["dataWindow"][1])
        w, h = x1 - x0 + 1, y1 - y0 + 1
        comp = head["compression"][1][0]
        rows = {0: 1, 2: 1, 3: 16}[comp]
        blocks = math.ceil(h / rows)
        at = struct.unpack_from(f"<{blocks}Q", b, i); i += 8 * blocks
        line = sum(size[t] for _, t in ch) * w
        part = head["name"][1].decode() if many else ""
        named = [(n if part and n.startswith(part.split(".")[0]) else f"{part}.{n}" if part else n, t) for n, t in ch]
        for n, _ in named:
            if want and not want(n):
                continue
            out[n] = np.empty((h, w), np.float32)
        todo += [(o + (4 if many else 0), rows, h, y0, w, comp, line, named) for o in at]

    def one(a):
        o, rows, h, y0, w, comp, line, ch = a
        y, n = struct.unpack_from("<2i", b, o)
        d = b[o + 8:o + 8 + n]
        m = min(rows, h - (y - y0))
        if comp and n < line * m:
            v = np.frombuffer(zlib.decompress(d), np.uint8).astype(np.int64)
            v[1:] -= 128
            v = (np.cumsum(v) & 255).astype(np.uint8)
            half = (len(v) + 1) // 2
            r = np.empty(len(v), np.uint8); r[::2], r[1::2] = v[:half], v[half:]
            d = r.tobytes()
        p = 0
        for k in range(m):
            for name, t in ch:
                if name in out:
                    out[name][y - y0 + k] = np.frombuffer(d, kinds[t], w, p)
                p += size[t] * w
    if hands < 2:
        for a in todo:
            one(a)
    else:
        with ThreadPoolExecutor(hands) as e:
            list(e.map(one, todo))
    return out


def layers(path):
    d = read_exr(path)
    c = next(np.stack([d[k[:-1] + c] for c in "RGB"], -1) for k in d if k.endswith("Combined.R"))
    z = next(d[k] for k in d if "Depth" in k)
    return c, z


def film(a):
    v = np.clip((np.log2(np.maximum(a, 2.0 ** LO)) - LO) / (HI - LO) * 47, 0, 47)
    sh = v.shape[:2]
    q = [v[..., 2].ravel(), v[..., 1].ravel(), v[..., 0].ravel()]
    n = sh[0] * sh[1]
    out = np.empty((n, 3), np.float32)

    def part(s):
        for c in range(3):
            out[s, c] = map_coordinates(LUT[..., c], [x[s] for x in q], order=1, mode="nearest")
    with ThreadPoolExecutor(12) as e:
        list(e.map(part, [slice(i, min(n, i + 200000)) for i in range(0, n, 200000)]))
    return out.reshape(*sh, 3)


def bloom(a, tune):
    h, w = a.shape[:2]
    k = w / 2560
    pad = int(260 * k)
    H, W = next_fast_len(h + 2 * pad), next_fast_len(w + 2 * pad)
    y, x = np.fft.fftfreq(H) * H, np.fft.fftfreq(W) * W
    r = np.hypot(y[:, None], x[None]) / k
    psf = np.zeros((H, W), np.float32)
    for s, g in tune:
        q = 1 / (1 + (r / s) ** 2) ** 1.6
        psf += g * q / q.sum()
    F = rfft2(psf, workers=-1)
    out = np.empty_like(a)
    for c in range(3):
        p = np.pad(np.minimum(a[..., c], 60), ((pad, H - h - pad), (pad, W - w - pad)), mode="edge")
        out[..., c] = irfft2(rfft2(p, workers=-1) * F, (H, W), workers=-1)[pad:pad + h, pad:pad + w]
    return np.maximum(out, 0)


def rays(q, h, w, box=None):
    W, H = q["size"]
    x0, x1, y0, y1 = box or (0, 1, 0, 1)
    f = W / 2 / math.tan(rad(q["wide"]) / 2)
    X = (np.arange(w) + .5 + round(x0 * W) - W / 2) / f
    Y = -(np.arange(h) + .5 + round(y0 * H) - H / 2) / f
    p, t = rad(q["pitch"]), rad(q.get("turn", 0))
    d = np.array([math.sin(t) * math.cos(p), math.sin(p), -math.cos(t) * math.cos(p)])
    r = np.array([math.cos(t), 0, math.sin(t)])
    u = np.cross(r, d)
    v = d[None, None] + X[None, :, None] * r + Y[:, None, None] * u
    n = np.linalg.norm(v, axis=-1)
    return (v / n[..., None]).astype(np.float32), n.astype(np.float32), (d, r, u, f)


def stars(q, h, w, box, mask, sky, count=5200, gain=1.0):
    g = np.random.default_rng(41)
    v = g.normal(size=(count, 3)); v /= np.linalg.norm(v, axis=1, keepdims=True)
    m = 6.3 + np.log10(np.maximum(g.random(count), 1e-6)) / .51
    lum = 10 ** (-.4 * (m - 2.2))
    tint = np.stack([1 + .22 * g.normal(size=count), np.ones(count), 1 + .30 * g.normal(size=count)], 1).clip(.6, 1.6)
    d, r, u, f = rays(q, 1, 1)[2]
    W, H = q["size"]
    x0, x1, y0, y1 = box or (0, 1, 0, 1)
    z = v @ d
    ok = (z > .2) & (v[:, 1] > .08)
    v, z, lum, tint = v[ok], z[ok], lum[ok], tint[ok]
    X = W / 2 + f * (v @ r) / z - round(x0 * W) - .5
    Y = H / 2 - f * (v @ u) / z - round(y0 * H) - .5
    ok = (X > 2) & (X < w - 3) & (Y > 2) & (Y < h - 3)
    X, Y, lum, tint, v = X[ok], Y[ok], lum[ok], tint[ok], v[ok]
    out = np.zeros((h, w, 3), np.float32)
    up = smooth(.10, .55, v[:, 1])
    s = .52 * w / 2560 * ((x1 - x0) ** -1) + .18
    for dx in range(-2, 4):
        for dy in range(-2, 4):
            i, j = np.floor(Y).astype(int) + dy, np.floor(X).astype(int) + dx
            k = np.exp(-((i - Y) ** 2 + (j - X) ** 2) / (2 * s * s)) / (2 * math.pi * s * s)
            np.add.at(out, (i, j), (k * lum * up * gain)[:, None] * tint)
    return out * mask[..., None]


def finish(job, name, tune=None):
    q = next(s for s in job["shots"] if s["name"] == name)
    t = {**dict(exposure=1.4, mist=1.0, bloom=[(2.2, .10), (9, .055), (42, .040), (170, .030)], stars=.030, vignette=.30, warm=1.0), **job.get("finish", {}), **q.get("finish", {}), **(tune or {})}
    a, z = layers(HERE / "renders" / f"{name}.exr")
    h, w = a.shape[:2]
    box = q.get("border")
    box = (box[0], box[1], box[2], box[3]) if box else None
    v, n, _ = rays(q, h, w, box)
    far = z > 1e8
    near = uniform_filter((~far).astype(np.float32), 7)
    hole = far & (near > np.where(v[..., 1] < -.004, .06, .30))
    if hole.any():
        z = np.where(hole, minimum_filter(z, 7), z)
        far = z > 1e8
    dist = np.where(far, 1e5, z * (n if t.get("planar", 1) else 1))
    e = np.array(q["eye"], float)
    y0, y1 = e[1], e[1] + v[..., 1] * dist
    base, tall, thick = t.get("mistBase", -22.0), t.get("mistTall", 24.0), t.get("mistThick", .0016) * t["mist"]
    f = lambda y: np.exp(-np.clip((y - base) / tall, -1.2, 40))
    dy = np.where(np.abs(y1 - y0) < 1e-2, 1e-2, y1 - y0)
    tau = thick * tall * np.abs(f(y0) - f(y1)) / np.abs(dy) * np.minimum(dist, 6000) + t.get("air", .00022) * np.minimum(dist, 2500)
    tau = np.where(far, 0, tau)
    k = 1 - np.exp(-tau)
    s = rad(t.get("sun", 292))
    side = smooth(-.6, 1.0, v[..., 0] * math.sin(s) - v[..., 2] * math.cos(s))[..., None]
    fog = np.array(t.get("fogEast", (.105, .118, .178)), np.float32) * (1 - side) + np.array(t.get("fogWest", (.50, .285, .185)), np.float32) * side
    a = a * (1 - k[..., None]) + fog * k[..., None]
    if t.get("haze", .7):
        e_ = np.degrees(np.arcsin(np.clip(v[..., 1], -1, 1)))
        q_ = t.get("haze", .7) * np.exp(-(np.abs(e_ + .15) / t.get("hazeTall", 1.0)) ** 1.4) * far
        near_ = np.array(t.get("hazeEast", (.150, .135, .170)), np.float32) * (1 - side) + np.array(t.get("hazeWest", (.80, .38, .17)), np.float32) * side
        a = a * (1 - q_[..., None]) + near_ * q_[..., None]
    if t["stars"]:
        a = a + stars(q, h, w, box, far.astype(np.float32), None, gain=t["stars"])
    a = np.nan_to_num(np.maximum(a, 0))
    b = bloom(a, t["bloom"])
    g = sum(x[1] for x in t["bloom"])
    a = a * (1 - g) + b
    X, Y = (np.arange(w) + .5) / w * 2 - 1, (np.arange(h) + .5) / h * 2 - 1
    if not box:
        r = np.hypot(X[None] * .92, Y[:, None] * .75)
        a = a * (1 - t["vignette"] * smooth(.45, 1.35, r))[..., None]
    o = film(a * 2.0 ** t["exposure"])
    if t.get("vivid", 1.0) != 1:
        l = (o @ np.array([.2126, .7152, .0722], np.float32))[..., None]
        o = l + (o - l) * t["vivid"]
    o = o + (np.random.default_rng(1).random(o.shape, np.float32) - .5) / 255
    Image.fromarray((np.clip(o, 0, 1) * 255 + .5).astype(np.uint8)).save(HERE / "renders" / f"{name}.png", compress_level=3)
    return a


if __name__ == "__main__":
    job = json.loads(open(sys.argv[1], encoding="utf-8").read())
    names = sys.argv[2:] or [s["name"] for s in job["shots"]]
    for nm in names:
        t0 = time.time()
        a = finish(job, nm)
        print(nm, a.shape, "linear p5 p50 p95 p99.9", np.percentile(a.mean(-1), [5, 50, 95, 99.9]).round(3), round(time.time() - t0, 1), "s")
