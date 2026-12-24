import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

from form import BELLS

HERE = BELLS / "skins/common"
SLOPE = {"beat": .5, "forge": .5, "plan": .5, "rub": .05}


def cloud(n, beta, seed, lo=1, hi=None):
    f = np.hypot(np.fft.fftfreq(n)[:, None] * n, np.fft.rfftfreq(n)[None] * n)
    s = np.where((f >= lo) & (f <= (hi or n / 2)), 1 / np.maximum(f, 1) ** beta, 0)
    g = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(seed).standard_normal((n, n))) * s, (n, n))
    a, b = np.percentile(g, [1, 99])
    return np.clip((g - a) / (b - a), 0, 1).astype(np.float32)


def dents(n, across, metres, round_, seed, loose=.34):
    rng = np.random.default_rng(seed)
    k = np.stack(np.meshgrid(np.arange(across), np.arange(across), indexing="ij"), -1).reshape(-1, 2).astype(float)
    k[:, 1] += .5 * (k[:, 0] % 2)
    k = ((k + .5 + rng.uniform(-loose, loose, k.shape)) / across % 1) * metres
    deep = rng.uniform(.7, 1.3, len(k)) / round_
    lean = rng.normal(0, .012, k.shape)
    x = (np.arange(n) + .5) / n * metres
    Y, X = np.meshgrid(x, x, indexing="ij")
    d, i = cKDTree(k, boxsize=metres).query(np.stack([Y.ravel(), X.ravel()], 1), workers=2)
    c = k[i]
    off = (np.stack([Y.ravel(), X.ravel()], 1) - c + metres / 2) % metres - metres / 2
    s = off * deep[i, None] + lean[i]
    h = .5 * d ** 2 * deep[i] + (off * lean[i]).sum(1)
    b = n / across * .035
    f = lambda a: gaussian_filter(a.reshape(n, n), b, mode="wrap")
    return f(s[:, 1]), f(s[:, 0]), f(h)


def keep(name, sx, sy, h):
    k = SLOPE[name]
    lo, hi = np.percentile(h, [.5, 99.5])
    q = np.stack([sx / (2 * k) + .5, sy / (2 * k) + .5, (h - lo) / (hi - lo)], -1)
    q = np.clip(q * 255 + np.random.default_rng(1).random(q.shape) - .5, 0, 255).round().astype(np.uint8)
    Image.fromarray(q[::-1]).save(HERE / f"{name}.png", compress_level=1)


def common(again=False):
    HERE.mkdir(parents=True, exist_ok=True)
    if (HERE / "stain.png").exists() and not again:
        return
    keep("beat", *dents(2048, 40, 2.4, .36, 3))
    keep("forge", *dents(1024, 14, 2.4, .60, 5, .42))
    keep("plan", *dents(2048, 64, 2.4, .50, 7, .28))
    n = 1024
    rng = np.random.default_rng(9)
    g = gaussian_filter(rng.standard_normal((n, n)), (.7, 26), mode="wrap") + gaussian_filter(rng.standard_normal((n, n)), (22, .7), mode="wrap") * .6
    g /= g.std()
    keep("rub", np.roll(g, 1, 1) * .007 - g * .003, g * .009, g)
    Image.fromarray((np.stack([cloud(n, 1.1, 21), cloud(n, 1.7, 22), cloud(n, 1.4, 23, 2)], -1) * 255).round().astype(np.uint8)).save(HERE / "stain.png")
    print("common tiles in", HERE, flush=True)


if __name__ == "__main__":
    common("again" in sys.argv)
