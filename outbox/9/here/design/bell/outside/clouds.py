import sys
from pathlib import Path
import time

import numpy as np
from scipy.fft import irfftn, rfftn
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
from forms import HERE

smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def cells(P, box, size, seed, k=1):
    g = np.random.default_rng(seed)
    n = [max(1, int(round(b / size))) for b in box]
    c = [b / m for b, m in zip(box, n)]
    q = np.stack(np.meshgrid(*[np.arange(m) for m in n], indexing="ij"), -1).reshape(-1, len(box))
    q = (q + g.random(q.shape)) * c
    d, i = cKDTree(q % np.array(box), boxsize=box).query(P, k=k, workers=-1)
    return (d / size).astype(np.float32), i


def fbm(shape, step, beta, lo, hi, seed):
    g = np.random.default_rng(seed)
    f = [np.fft.fftfreq(n, step) for n in shape[:-1]] + [np.fft.rfftfreq(shape[-1], step)]
    r = np.sqrt(sum(np.square(a) for a in np.meshgrid(*f, indexing="ij", sparse=True)))
    s = np.where((r >= 1 / hi) & (r <= 1 / lo), 1 / np.maximum(r, 1e-9) ** beta, 0)
    v = irfftn(rfftn(g.standard_normal(shape).astype(np.float32), workers=-1) * s, shape, workers=-1)
    return ((v - v.mean()) / v.std()).astype(np.float32)


def domes(X, Z, w, size, rise, seed, spread=.45):
    g = np.random.default_rng(seed)
    n = max(1, int(round(w / size)))
    q = np.stack(np.meshgrid(np.arange(n), np.arange(n), indexing="ij"), -1).reshape(-1, 2)
    q = ((q + g.random(q.shape)) * w / n) % w
    R = size * (.62 + spread * g.random(len(q)) * 1.3)
    A = rise * (.45 + .75 * g.random(len(q)))
    d, i = cKDTree(q, boxsize=[w, w]).query(np.stack([X.ravel(), Z.ravel()], 1), k=6, workers=-1)
    h = (A[i] * np.sqrt(np.maximum(1 - (d / R[i]) ** 2, 0))).max(1)
    return h.reshape(X.shape).astype(np.float32)


def sea(w=512, step=1.0, low=-46.0, top=-2.0, seed=5):
    n, m = int(w / step), int((top - low) / step)
    a = (np.arange(n) + .5) * step
    X, Z = np.meshgrid(a, a, indexing="ij")
    big = fbm((n, n), step, 2.2, 60, 520, seed)
    T = -31.0 + 4.6 * big
    T += domes(X, Z, w, 82, 15.0, seed + 1) * smooth(-1.6, .9, big)
    b = fbm((n, n), step, 1.8, 24, 200, seed + 9)
    T += domes(X, Z, w, 34, 7.6, seed + 2) * smooth(-1.4, 1.2, b)
    T += domes(X, Z, w, 15, 3.7, seed + 3)
    T += domes(X, Z, w, 6.4, 1.35, seed + 4)
    y = low + (np.arange(m) + .5) * step
    P = np.stack(np.meshgrid(a, y, a, indexing="ij"), -1).reshape(-1, 3).astype(np.float32)
    box = [w, 1000.0, w]

    def worley(size, seed):
        g = np.random.default_rng(seed)
        c = [int(round(w / size)), int(np.ceil((top - low) / size)) + 2, int(round(w / size))]
        q = np.stack(np.meshgrid(*[np.arange(k) for k in c], indexing="ij"), -1).reshape(-1, 3)
        q = (q + g.random(q.shape)) * np.array([w / c[0], size, w / c[2]]) + [0, low - size, 0]
        q[:, 1] += 500
        d, _ = cKDTree(q % box, boxsize=box).query(P + np.array([0, 500, 0], np.float32), workers=-1)
        return (d / size).reshape(n, m, n).astype(np.float32)
    e = .62 * worley(9.0, seed + 11) + .38 * worley(4.2, seed + 12)
    soft = fbm((n, m, n), step, 1.7, 3, 40, seed + 13)
    d = T[:, None, :] - y[None, :, None] - 5.2 * (e - .35) + .75 * soft
    D = smooth(0, 2.6, d) * (.45 + .55 * smooth(0, 12, d))
    wisps = np.clip(fbm((n, m, n), step, 2.0, 5, 90, seed + 14) - 1.25, 0, 1) * smooth(8.0, 0, np.abs(-13.0 - y))[None, :, None] * .05
    D = np.maximum(D, wisps)
    D[:, -2:] = 0
    return D


def tower(n=192, step=1.0, seed=3, lean=.25, tall=1.0):
    a = (np.arange(n) + .5) / n * 2 - 1
    m = int(n * .75 * tall)
    y = (np.arange(m) + .5) / n * 2
    g = np.random.default_rng(seed)
    X, Y, Z = np.meshgrid(a, y, a, indexing="ij", sparse=True)
    F = np.full((n, m, n), -1.0, np.float32)
    balls = [(0, .06, 0, .46)]
    for _ in range(26):
        t = g.random() ** 1.5
        r = (.30 - .16 * t) * (.7 + .6 * g.random())
        s = .50 * (1 - t) ** .8
        th = g.random() * 2 * np.pi
        balls.append((s * np.cos(th) + lean * t, .08 + t * 1.02 * tall, s * .8 * np.sin(th), r))
    for i in range(170):
        bx, by, bz, br = balls[1 + g.integers(26)]
        v = g.normal(size=3); v /= np.linalg.norm(v); v[1] = abs(v[1]) * .9
        balls.append((bx + v[0] * br, by + v[1] * br, bz + v[2] * br, br * (.22 + .30 * g.random())))
    for bx, by, bz, br in balls:
        lo = [np.searchsorted(q, c - br * 1.05) for q, c in ((a, bx), (y, by), (a, bz))]
        hi = [np.searchsorted(q, c + br * 1.05) for q, c in ((a, bx), (y, by), (a, bz))]
        s = tuple(slice(i, j) for i, j in zip(lo, hi))
        if any(i.stop <= i.start for i in s):
            continue
        d = br - np.sqrt((a[s[0]][:, None, None] - bx) ** 2 + (y[s[1]][None, :, None] - by) ** 2 + (a[s[2]][None, None, :] - bz) ** 2)
        F[s] = np.maximum(F[s], d.astype(np.float32))
    P = np.stack(np.meshgrid(a, y, a, indexing="ij"), -1).reshape(-1, 3)
    e = 0
    for size, k, sd in ((.10, .55, 1), (.045, .30, 2), (.022, .15, 3)):
        q = g.random((int(4 * 1.6 * tall / size ** 3 * .9), 3)) * [2.2, 1.7 * tall, 2.2] - [1.1, .1, 1.1]
        d, _ = cKDTree(q).query(P, workers=-1)
        e = e + k * (d / size).reshape(F.shape).astype(np.float32)
    D = smooth(0, .035, F - .060 * (e - .42)) * (.45 + .55 * smooth(0, .14, F))
    D *= smooth(0, .05, y)[None, :, None]
    for ax in range(3):
        D = np.moveaxis(D, ax, 0); D[:1] = 0; D[-1:] = 0; D = np.moveaxis(D, 0, ax)
    return D


def flame(seed, n=56):
    m = int(n * 1.55)
    g = np.random.default_rng(seed)
    a = (np.arange(n) + .5) / n * .8 - .4
    y = (np.arange(m) + .5) / m * 1.24
    X, Y, Z = np.meshgrid(a, y, a, indexing="ij", sparse=True)
    w = [fbm((n, m, n), 1 / n, 1.6, .06, .5, seed * 10 + i) for i in range(3)]
    k = .010 + .050 * np.clip(Y, 0, 1)
    x, z = X + w[0] * k, Z + w[1] * k
    F = np.zeros((n, m, n), np.float32)
    for i in range(6):
        th, r0 = g.random() * 2 * np.pi, .10 * g.random() ** .5
        h = 1.0 if i == 0 else .42 + .48 * g.random()
        bx, bz = r0 * np.cos(th), r0 * np.sin(th)
        ph, am = g.random() * 6.3, .035 + .04 * g.random()
        t = np.clip(Y / h, 0, 1)
        cx, cz = bx * (1 + .6 * t) + am * t * np.sin(5.5 * Y + ph), bz * (1 + .6 * t) + am * t * np.cos(4.7 * Y + ph)
        r = (.105 if i == 0 else .075) * (np.sin(np.pi * np.clip(t * .82 + .18, 0, 1) ** .8) ** .8) * (1 - t) ** .35 + 1e-3
        f = np.clip(1 - np.sqrt((x - cx) ** 2 + (z - cz) ** 2) / r, 0, 1) * (Y < h)
        F = np.maximum(F, f * (1 - .45 * t))
    F *= np.clip(1 + .30 * w[2], .3, 1.5) * smooth(0, .05, Y)
    F = np.clip(F, 0, 1).astype(np.float32)
    F[:1] = F[-1:] = 0; F[:, -1:] = 0; F[..., :1] = F[..., -1:] = 0
    return F


if __name__ == "__main__":
    t = time.time()
    (HERE / "clouds").mkdir(exist_ok=True)
    s = sea()
    print("sea", s.shape, "mean", s.mean().round(3), "covered", (s > .01).mean().round(3), round(time.time() - t, 1), "s", flush=True)
    up = lambda D: np.ascontiguousarray(D.transpose(0, 2, 1)[:, ::-1])
    a, b = tower(), tower(seed=8, lean=-.3, tall=.72)
    print("towers", a.shape, a.mean().round(3), b.mean().round(3), round(time.time() - t, 1), "s", flush=True)
    np.savez(HERE / "clouds/fire.npz", **{f"f{i}": up(flame(30 + i)).astype(np.float16) for i in range(4)}, keys=np.array([f"f{i}" for i in range(4)]), step=.8 / 56, **{f"low-f{i}": [-.4, -.4, 0] for i in range(4)})
    np.savez(HERE / "clouds/dusk.npz", sea=up(s).astype(np.float16), a=up(a).astype(np.float16), b=up(b).astype(np.float16), keys=np.array(["sea", "a", "b"]), step=1.0, **{"low-sea": [-256.0, -256.0, -46.0], "low-a": [-96.0, -96.0, 0], "low-b": [-96.0, -96.0, 0]})
