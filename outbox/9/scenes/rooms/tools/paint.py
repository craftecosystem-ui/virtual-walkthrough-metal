import json
import math

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

from form import BELLS, ROOMS
from tiles import common

Image.MAX_IMAGE_PIXELS = None
F0 = {"copper": (.955, .638, .538), "brass": (.910, .760, .425), "bronze": (.850, .640, .410), "bell": (.840, .700, .490), "silver": (.965, .950, .915), "gold": (1.0, .782, .370), "iron": (.530, .515, .496)}
K = {"beat": .5, "forge": .5, "plan": .5, "rub": .05}
V = lambda *c: np.array(c, np.float32)
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
RAW = {}


def mix(a, b, t):
    t = np.asarray(t, np.float32)
    return a + (b - a) * (t[..., None] if t.ndim >= 2 and (np.ndim(a) != t.ndim or np.ndim(b) != t.ndim) else t)


def raw(name, shrink):
    if (name, shrink) not in RAW:
        common()
        a = np.asarray(Image.open(BELLS / f"skins/common/{name}.png"), np.float32)[::-1] / 255
        n = a.shape[0] // shrink
        RAW[(name, shrink)] = a.reshape(n, shrink, n, shrink, 3).mean((1, 3))
    return RAW[(name, shrink)]


def noise(h, w, px, long, short, beta=1.0, seed=1):
    rng = np.random.default_rng(seed)
    f = np.hypot(np.fft.fftfreq(h, px)[:, None], np.fft.rfftfreq(w, px)[None])
    s = np.zeros_like(f)
    i = (f >= 1 / long) & (f <= 1 / short)
    s[i] = (f[i] * long) ** -beta
    g = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((h, w))) * s, (h, w)).astype(np.float32)
    return (g - g.mean()) / max(g.std(), 1e-9)


def wide(h, w, px, long, short, beta=1.0, seed=1, wrap=False):
    k = max(1, int(short / px / 3))
    a = noise(math.ceil(h / k) + (0 if wrap else 4), math.ceil(w / k) + (0 if wrap else 4), px * k, long, short, beta, seed)
    if k == 1:
        return a[:h, :w]
    y, x = (np.arange(h) + .5) / k - .5, (np.arange(w) + .5) / k - .5
    out = np.empty((h, w), np.float32)
    for i in range(0, h, 512):
        Y, X = np.meshgrid(y[i:i + 512], x, indexing="ij")
        out[i:i + 512] = map_coordinates(a, [Y, X], order=1, mode="grid-wrap" if wrap else "nearest")
    return out


class Field:
    def __init__(self, h, w, px, long, short, beta=1.0, seed=1, wrap=False):
        self.w, self.wrap = w, wrap
        self.k = max(1, int(short / px / 3))
        pad = 0 if wrap else 4
        self.a = noise(math.ceil(h / self.k) + pad, math.ceil(w / self.k) + pad, px * self.k, long, short, beta, seed)

    def __call__(self, i, j):
        if self.k == 1 and i >= 0 and j <= self.a.shape[0]:
            return self.a[i:j, :self.w]
        Y, X = np.meshgrid((np.arange(i, j) + .5) / self.k - .5, (np.arange(self.w) + .5) / self.k - .5, indexing="ij")
        return map_coordinates(self.a, [Y, X], order=1, mode="grid-wrap" if self.wrap else "nearest").astype(np.float32)


class Area:
    def __init__(self, wide, high, px, u0=0.0, v0=0.0, scale=1.0):
        self.w, self.h, self.px, self.u0, self.v0, self.k = wide, high, px, u0, v0, scale

    def uv(self, a=0, b=None):
        x = self.u0 + (np.arange(self.w, dtype=np.float32) + .5) * self.px
        y = self.v0 + (np.arange(a, self.h if b is None else b, dtype=np.float32) + .5) * self.px
        return np.meshgrid(x * self.k, y * self.k)

    def read(self, name, size, turn=0.0, move=(0, 0), channels=(0, 1, 2)):
        n = 2048 if name in ("beat", "plan") else 1024
        shrink = 1
        while size / (n / shrink) < self.px * .75 and shrink < 64:
            shrink *= 2
        q = raw(name, shrink)
        out = np.empty((self.h, self.w, len(channels)), np.float32)
        c, s = math.cos(turn), math.sin(turn)
        for a in range(0, self.h, 512):
            b = min(self.h, a + 512)
            x, y = self.uv(a, b)
            X, Y = (x * c - y * s) / size + move[0], (x * s + y * c) / size + move[1]
            at = [(Y % 1) * q.shape[0] - .5, (X % 1) * q.shape[1] - .5]
            for i, k in enumerate(channels):
                out[a:b, :, i] = map_coordinates(q[..., k], at, order=1, mode="grid-wrap")
        return out

    def stain(self, size, turn=0.0, move=(0, 0), channels=(0, 1)):
        return self.read("stain", size, turn, move, channels)

    def slope(self, name, size, amp=1.0, turn=0.0, move=(0, 0)):
        q = (self.read(name, size, turn, move, (0, 1)) - .5) * 2 * K[name] * amp
        c, s = math.cos(turn), math.sin(turn)
        return np.stack([q[..., 0] * c + q[..., 1] * s, q[..., 1] * c - q[..., 0] * s], -1)

    def relief(self, h, wrap=False):
        return slope(h, self.px, wrap)


def slope(h, px, wrap=False):
    h = np.asarray(h, np.float32)
    out = np.empty((*h.shape, 2), np.float32)
    out[:, 1:-1, 0] = (h[:, 2:] - h[:, :-2]) / (2 * px)
    out[1:-1, :, 1] = (h[2:] - h[:-2]) / (2 * px)
    if wrap:
        out[:, 0, 0], out[:, -1, 0] = (h[:, 1] - h[:, -1]) / (2 * px), (h[:, 0] - h[:, -2]) / (2 * px)
        out[0, :, 1], out[-1, :, 1] = (h[1] - h[-1]) / (2 * px), (h[0] - h[-2]) / (2 * px)
    else:
        out[:, 0, 0], out[:, -1, 0] = out[:, 1, 0], out[:, -2, 0]
        out[0, :, 1], out[-1, :, 1] = out[1, :, 1], out[-2, :, 1]
    return out


def table(me):
    f = BELLS / "skins" / me / "table.json"
    return json.loads(f.read_text()) if f.exists() else {}


def keep(me, t):
    f = BELLS / "skins" / me / "table.json"
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(t, indent=1))


def whole(im, step=16):
    """The picture with sides that are multiples of 16, rounded up: the museum loads it in steps, and its half and quarter must divide by four. It still covers the same metres, and its edges still meet."""
    w, h = im.size
    to = tuple(-(-v // step) * step for v in (w, h))
    if to == (w, h):
        return im
    a = np.asarray(im)
    p = min(8, w, h)
    a = np.pad(a, ((p, p), (p, p)) + ((0, 0),) * (a.ndim - 2), mode="wrap")
    return Image.fromarray(a).resize(to, Image.BICUBIC, box=(p, p, p + w, p + h))


def save(me, name, colour, rough, metal, sl, metres, t, glow=None, cut=None, hollow=None, **more):
    out = ROOMS / me
    out.mkdir(parents=True, exist_ok=True)
    h, w = sl.shape[:2]
    full = lambda a: np.broadcast_to(np.asarray(a, np.float32), (h, w))
    c = np.empty((h, w, 3 if cut is None else 4), np.uint8)
    colour = np.broadcast_to(colour, (h, w, 3))
    for i in range(0, h, 512):
        c[i:i + 512, :, :3] = np.clip(srgb(colour[i:i + 512]), 0, 1) * 255 + .5
    if cut is not None:
        c[..., 3] = np.clip(cut, 0, 1) * 255 + .5
    whole(Image.fromarray(np.ascontiguousarray(c[::-1]))).save(out / f"{name}-colour.png", compress_level=2)
    grey = lambda a: whole(Image.fromarray(np.ascontiguousarray((np.clip(full(a), 0, 1) * 255 + .5).astype(np.uint8)[::-1])))
    grey(rough).save(out / f"{name}-rough.png", compress_level=2)
    k = float(np.clip(np.percentile(np.abs(sl[::3, ::3]), 99.9) / .9, .004, 1.6))
    n = np.empty((h, w, 3), np.uint8)
    for i in range(0, h, 512):
        q = np.dstack([-sl[i:i + 512] / k, np.ones(sl[i:i + 512].shape[:2], np.float32)])
        q /= np.linalg.norm(q, axis=2, keepdims=True)
        n[i:i + 512] = (q * .5 + .5) * 255 + .5
    whole(Image.fromarray(np.ascontiguousarray(n[::-1]))).save(out / f"{name}-normal.png", compress_level=2)
    metres = metres if hasattr(metres, "__len__") else (metres, metres)
    q = {"metres": [round(float(m), 5) for m in metres], "colour": f"{name}-colour.png", "rough": f"{name}-rough.png", "normal": f"{name}-normal.png", "normalScale": round(k, 4)}
    for what, v in (("metal", metal), ("hollow", hollow)):
        if v is None:
            continue
        if np.ndim(v) == 0:
            q[what] = v
        else:
            grey(v).save(out / f"{name}-{what}.png", compress_level=2)
            q[what] = f"{name}-{what}.png"
    if glow is not None:
        grey(glow[0]).save(out / f"{name}-glow.png", compress_level=2)
        q |= {"glow": f"{name}-glow.png", "glowColour": [round(float(v), 3) for v in glow[1]]}
    if cut is not None:
        q["cut"] = .5
    low = BELLS / "skins" / me / "low"
    low.mkdir(parents=True, exist_ok=True)
    for f in [v for v in q.values() if isinstance(v, str)]:
        im = Image.open(out / f)
        m = max(1, math.ceil(max(im.size) / 1024))
        (im.reduce(m) if m > 1 else im).save(low / f, compress_level=1)
    t[name] = q | more
    keep(me, t)
    print(f"{name:12s} {w} x {h} metres {q['metres']} relief {q['normalScale']} rough", np.percentile(full(rough)[::7, ::7], [5, 50, 95]).round(3), flush=True)


def flat(me, name, colour, t, glow=None, rough=.5, metal=0, **more):
    n = 8
    save(me, name, np.broadcast_to(V(*colour), (n, n, 3)), rough, metal, np.zeros((n, n, 2), np.float32), (1, 1), t, glow=None if glow is None else (np.ones((n, n)), V(*glow)), **more)


def see(me, name, width=1400, window=None, light=(-.45, .55, .70)):
    d = ROOMS / me
    c = Image.open(d / f"{name}-colour.png").convert("RGB")
    n = Image.open(d / f"{name}-normal.png")
    r = Image.open(d / f"{name}-rough.png")
    if window:
        W, H = c.size
        b = (int(window[0] * W), int(window[1] * H), int(window[2] * W), int(window[3] * H))
        c, n, r = c.crop(b), n.crop(b), r.crop(b)
    k = min(1, width / c.width)
    s = (max(1, int(c.width * k)), max(1, int(c.height * k)))
    c, n, r = (np.asarray(q.resize(s, Image.LANCZOS), np.float32) / 255 for q in (c, n, r))
    t = table(me)[name]
    v = np.dstack([(n[..., :2] * 2 - 1) / np.maximum(n[..., 2:] * 2 - 1, .05) * t["normalScale"], np.ones(n.shape[:2])])
    v /= np.linalg.norm(v, axis=2, keepdims=True)
    L = np.array(light) / np.linalg.norm(light)
    h = L + [0, 0, 1]
    h /= np.linalg.norm(h)
    lin = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    a = np.maximum(r, .08) ** 2
    nh = np.clip(v @ h, 0, 1)
    D = a * a / (np.pi * (nh * nh * (a * a - 1) + 1) ** 2)
    out = lin * (.25 + .55 * np.clip(v @ L, 0, 1)[..., None] + np.minimum(D, 12)[..., None] * .16)
    return Image.fromarray((np.clip(srgb(out), 0, 1) * 255).astype(np.uint8))


def black(me, t, name="black", tile=2.4, n=1024, a=(.010, .0097, .011), b=(.028, .026, .026)):
    A = Area(n, n, tile / n)
    m, f = A.stain(tile / 2, 0, (.4, .1)), A.stain(tile / 8, 0, (.3, .7))
    save(me, name, mix(V(*a), V(*b), m[..., 1]), .30 + .16 * f[..., 0], .25 * m[..., 0], A.slope("beat", tile / 2, .16) + A.slope("rub", tile / 4, 1.0), (tile, tile), t)


def ring(me, t, name="ring", metal="silver", old=(.46, .42, .37), tile=1.0, n=1024, rough=(.16, .36), wear=(.42, .95)):
    A = Area(n, n, tile / n)
    m = smooth(*wear, A.stain(tile, 0, (.2, .3))[..., 1])
    save(me, name, mix(V(*(F0[metal] if isinstance(metal, str) else metal)), V(*old), m), rough[0] + (rough[1] - rough[0]) * m, 1, A.slope("rub", tile / 2, 1.0), (tile, tile), t)


def soft(a, s):
    return gaussian_filter(a, s, mode="wrap")


def proof():
    x, y = np.meshgrid(np.arange(100), np.arange(40))
    a = (127 + 100 * np.sin(2 * np.pi * x / 100) * np.cos(2 * np.pi * y / 40)).astype(np.uint8)
    for q in (a, np.dstack([a] * 3), np.dstack([a] * 4)):
        b = np.asarray(whole(Image.fromarray(q)))
        assert b.shape[:2] == (48, 112) and b.shape[2:] == q.shape[2:]
        assert np.abs(b[:, 0].astype(int) - b[:, -1]).max() < 12 and abs(float(b.mean()) - float(q.mean())) < .5
    even = Image.fromarray(np.zeros((32, 48), np.uint8))
    assert whole(even) is even
    print("paint.py: sides in steps of 16, good")


if __name__ == "__main__":
    proof()
