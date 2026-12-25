import inspect
import math
import sys
from pathlib import Path

import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import see
from PIL import Image

look, BOX = see.look, see.HERE / "shapes/packed"
SHARP = 8
KEPT = {}


def levels(name):
    if name not in KEPT:
        n = len(list(BOX.glob(f"{name}-colour-*.png")))
        full = []
        for k in range(n):
            c = (np.asarray(Image.open(BOX / f"{name}-colour-{k}.png").convert("RGB"), np.float32) / 255) ** 2.2
            g = np.asarray(Image.open(BOX / f"{name}-normal-{k}.png").convert("RGB"), np.float32) / 127.5 - 1
            full.append(np.concatenate([c, g[..., :2]], -1))
        KEPT[name] = full
    return KEPT[name]


def tap(all_, k, u, v):
    a = all_[k]
    h, w = a.shape[:2]
    x, y = u * w - .5, (1 - v) * h - .5
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    f, g = (x - i)[:, None], (y - j)[:, None]
    return (a[j % h, i % w] * (1 - f) + a[j % h, (i + 1) % w] * f) * (1 - g) + (a[(j + 1) % h, i % w] * (1 - f) + a[(j + 1) % h, (i + 1) % w] * f) * g


def sample(name, uvw, s, x, y, z, T, d):
    all_ = levels(name)
    h, w = all_[0].shape[:2]
    bx = np.array([y[1] - y[2], y[2] - y[0], y[0] - y[1]]) / d
    by = np.array([x[2] - x[1], x[0] - x[2], x[1] - x[0]]) / d
    q = z[:, None] * T
    ux = (bx @ q - uvw * (bx @ z)) / s[:, None] * [w, h]
    uy = (by @ q - uvw * (by @ z)) / s[:, None] * [w, h]
    a, b = np.linalg.norm(ux, axis=1), np.linalg.norm(uy, axis=1)
    long_, short = np.maximum(a, b), np.maximum(np.minimum(a, b), 1e-6)
    n = np.clip(np.ceil(long_ / short), 1, SHARP)
    lod = np.clip(np.log2(np.maximum(long_ / n, 1e-6)), 0, len(all_) - 1)
    way = np.where((a >= b)[:, None], ux, uy) / [w, h]
    out = np.zeros((len(uvw), 5))
    for m in range(SHARP):
        on = n > m
        at = uvw + way * ((m + .5) / n - .5)[:, None]
        k0 = np.floor(lod).astype(int)
        f = (lod - k0)[:, None]
        for k in np.unique(k0[on]):
            e = on & (k0 == k)
            v = tap(all_, k, at[e, 0], at[e, 1]) * (1 - f[e])
            if k + 1 < len(all_):
                v = v + tap(all_, k + 1, at[e, 0], at[e, 1]) * f[e]
            out[e] += v / n[e, None]
    xy = out[:, 3:]
    return np.c_[out[:, :3], np.ones(len(out))], xy / np.sqrt(np.maximum(1 - (xy ** 2).sum(1, keepdims=True), .01))


src = inspect.getsource(look.draw)
for a, b in (("                    col = pic[iy, ix]\n", """                    here = packed.get(path.parent.name)
                    if here:
                        col, lean = sample(here, uvw, s[m], x, y, z, q3[:, 6:] / q["metres"], d)
                        lean = lean * q["normalScale"]
                    else:
                        col, lean = pic[iy, ix], None if tan is None else tan[iy, ix]
"""), ("n = n - side * tan[iy, ix][:, :1] - np.cross(n, side) * tan[iy, ix][:, 1:]", "n = n - side * lean[:, :1] - np.cross(n, side) * lean[:, 1:]")):
    assert src.count(a) == 1, a
    src = src.replace(a, b)

if __name__ == "__main__":
    skin, me, *shots = sys.argv[1:]
    look.packed, look.sample = {skin: skin}, sample
    exec(src, look.__dict__)
    steps = look.uv

    def whole(path):
        for n, P, N, T in see.plain(see.HERE / "trial/rooms" / path.parts[-3] / path.name):
            if (n.rsplit(".", 1)[0] if n[-2:-1] == "." else n) == skin:
                yield n, P, N, T
        for part in steps(path):
            if part[0].split("~")[0].rsplit(".", 1)[0] != skin:
                yield part

    look.uv = whole
    for a in shots:
        name, _, t = a.partition("@")
        old = see.HERE / "see" / f"look-{me}-{name}.png"
        keep = old.read_bytes() if old.exists() else None
        see.shot(me, name, float(t) if t else None)
        old.replace(old.with_name(f"look-{me}-{name}-packed.png"))
        if keep:
            old.write_bytes(keep)
