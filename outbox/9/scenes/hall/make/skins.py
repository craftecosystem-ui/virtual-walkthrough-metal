import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, zoom

Image.MAX_IMAGE_PIXELS = None
HERE = Path(__file__).resolve().parents[1]
OUT = HERE / "skins"


def save16(name, *bands):
    a = np.stack([np.clip(b, 0, 1) for b in bands], -1)
    np.save(OUT / f"{name}.npy", a.astype(np.float32))
    print(name, a.shape, "mean", a.reshape(-1, a.shape[-1]).mean(0).round(4), "std", a.reshape(-1, a.shape[-1]).std(0).round(4))


def slopes(h, px):
    return (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px), (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)


def noise(n, beta, seed, lo=1, hi=None):
    rng = np.random.default_rng(seed)
    f = np.hypot(np.fft.fftfreq(n)[:, None] * n, np.fft.rfftfreq(n)[None] * n)
    s = np.where((f >= lo) & (f <= (hi or n / 2)), 1 / np.maximum(f, 1) ** beta, 0)
    g = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((n, n))) * s, (n, n))
    return (g - g.mean()) / g.std()


def beat(name, tile, n, gap, face, face_spread, tilt, uneven, soft, seed, stray=0.26, flat=0.0):
    rng = np.random.default_rng(seed)
    px = tile / n
    rows, cols = int(round(tile / (gap * 0.87))) // 2 * 2, int(round(tile / gap))
    r, c = np.divmod(np.arange(rows * cols), cols)
    X = (c + 0.5 * (r % 2) + 0.25) / cols * tile + rng.normal(0, gap * stray, len(r))
    Y = (r + 0.5) / rows * tile + rng.normal(0, gap * stray, len(r))
    h = np.full((n, n), 1.0, np.float32)
    who = np.zeros((n, n), np.float32)
    deep = gap * gap / (8 * face)
    m = int(np.ceil(gap * 1.9 / px))
    for x, y in zip(X, Y):
        R = face * np.exp(rng.normal(0, face_spread))
        i0, j0 = int(np.floor(y / px)), int(np.floor(x / px))
        ii, jj = np.arange(i0 - m, i0 + m + 1), np.arange(j0 - m, j0 + m + 1)
        dy, dx = (ii + 0.5) * px - y, (jj + 0.5) * px - x
        e, th = np.exp(rng.normal(0, 0.12)), rng.uniform(0, np.pi)
        u = dx[None] * np.cos(th) + dy[:, None] * np.sin(th)
        v = -dx[None] * np.sin(th) + dy[:, None] * np.cos(th)
        tx, ty = rng.normal(0, tilt, 2)
        new = rng.normal(0, uneven) * deep + ((u * e) ** 2 + (v / e) ** 2) / (2 * R) + tx * dx[None] + ty * dy[:, None]
        s = np.ix_(ii % n, jj % n)
        old = h[s]
        w = new < old
        h[s] = np.where(w, new, old)
        old = who[s]
        who[s] = np.where(w, rng.random(), old)
    h = gaussian_filter(h, soft / px, mode="wrap")
    if flat:
        top = np.percentile(h, 100 * (1 - flat))
        h = top - np.log1p(np.exp((top - h) / (deep * 0.05))) * deep * 0.05
    h -= gaussian_filter(h, gap * 6 / px, mode="wrap")
    sx, sy = slopes(h, px)
    np.savez(OUT / f"{name}.npz", h=h.astype(np.float32), sx=sx.astype(np.float32), sy=sy.astype(np.float32), who=who.astype(np.float32), tile=tile)
    sl = np.degrees(np.hypot(sx, sy))
    print(name, "blows", len(X), "px mm", round(px * 1000, 3), "depth mm p1..p99", (np.percentile(h, [1, 99]) * 1000).round(3), "slope deg median, p95, max", np.percentile(sl, [50, 95, 100]).round(2))


def rub(name, tile, n, seed, count, length, depth, along=None):
    rng = np.random.default_rng(seed)
    px = tile / n
    h = np.zeros((n, n), np.float32)
    for _ in range(count):
        L = length * np.exp(rng.normal(0, 0.8))
        th = rng.uniform(0, np.pi) if along is None else rng.normal(along, 0.07)
        x0, y0 = rng.uniform(0, tile, 2)
        bend = rng.normal(0, 0.6) / max(L, 1e-4)
        k = max(8, int(L / px * 1.4))
        t = np.linspace(-0.5, 0.5, k)
        a = th + bend * t * L
        x = x0 + np.cumsum(np.cos(a)) * L / k
        y = y0 + np.cumsum(np.sin(a)) * L / k
        d = depth * np.exp(rng.normal(0, 0.7)) * np.sin(np.pi * (t + 0.5)) ** 0.5
        j, i = x / px, y / px
        j0, i0 = np.floor(j).astype(int), np.floor(i).astype(int)
        fj, fi = j - j0, i - i0
        for di in (0, 1):
            for dj in (0, 1):
                w = (fi if di else 1 - fi) * (fj if dj else 1 - fj)
                np.minimum.at(h, ((i0 + di) % n, (j0 + dj) % n), (-d * w).astype(np.float32))
    h = gaussian_filter(h, 0.6, mode="wrap")
    sx, sy = slopes(h, px)
    np.savez(OUT / f"{name}.npz", h=h, sx=sx.astype(np.float32), sy=sy.astype(np.float32), tile=tile)
    print(name, "slope deg p50 p95", np.percentile(np.degrees(np.hypot(sx, sy)), [50, 95]).round(2))


def stain(name, n, seed):
    a = noise(n, 1.5, seed, 2)
    b = noise(n, 1.1, seed + 1, 4)
    c = noise(n, 1.9, seed + 2, 1)
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    k = n / 40
    warp = map_coordinates(b, [(yy + a * k) % n, (xx + c * k) % n], order=1, mode="wrap")
    spots = noise(n, 0.35, seed + 3, n / 60, n / 8)
    f = lambda q: (q - np.percentile(q, 1)) / (np.percentile(q, 99) - np.percentile(q, 1))
    save16(name, f(a), f(warp), f(c), f(spots))


if __name__ == "__main__":
    want = sys.argv[1:]
    t = time.time()
    if "beat" in want:
        beat("beat", 2.4, 4096, 0.026, 0.17, 0.22, 0.008, 0.45, 0.0006, 3)
        print(round(time.time() - t, 1), "s")
    if "forge" in want:
        beat("forge", 2.4, 2048, 0.052, 0.30, 0.35, 0.02, 0.8, 0.0022, 5, 0.34)
        print(round(time.time() - t, 1), "s")
    if "plan" in want:
        beat("plan", 6.0, 4096, 0.085, 0.95, 0.25, 0.006, 0.5, 0.0025, 7)
        print(round(time.time() - t, 1), "s")
    if "rub" in want:
        rub("rub", 0.5, 2048, 11, 9000, 0.05, 0.0000022)
        print(round(time.time() - t, 1), "s")
    if "stain" in want:
        stain("stain", 2048, 21)
        print(round(time.time() - t, 1), "s")
