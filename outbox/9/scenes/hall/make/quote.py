import io
import json
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, median_filter, zoom

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[3]
HERE = ROOT / "design/hall"
sys.path.insert(0, str(Path(__file__).parent))
import kit_read


def unroll(key, y0, y1, wide, tall, count, colour=True, inner=False, flip=1):
    z = np.load(HERE / f"kit/{key}/mesh.npz")
    P, T, I = z["P"].astype(np.float64), z["T"].astype(np.float64), z["I"]
    A, B, C = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
    n = np.cross(B - A, C - A)
    area = np.linalg.norm(n, axis=1) / 2
    band = (np.maximum(np.maximum(A[:, 1], B[:, 1]), C[:, 1]) > y0) & (np.minimum(np.minimum(A[:, 1], B[:, 1]), C[:, 1]) < y1)
    mid = P[(P[:, 1] > y0) & (P[:, 1] < y1)]
    c = np.array([(mid[:, 0].min() + mid[:, 0].max()) / 2, (mid[:, 2].min() + mid[:, 2].max()) / 2])
    m = (A + B + C)[:, [0, 2]] / 3 - c
    out = np.einsum("ij,ij->i", m, n[:, [0, 2]]) * flip > 0
    k = np.flatnonzero(band & (out if not inner else ~out))
    p = area[k] / area[k].sum()
    rng = np.random.default_rng(2)
    pic = np.asarray(Image.open(HERE / f"kit/{key}/0_colour.png").convert("RGB"), np.float32) / 255 if colour else None
    H, W = np.zeros((tall, wide)), np.zeros((tall, wide))
    K = np.zeros((tall, wide, 3)) if colour else None
    for _ in range(count):
        q = rng.choice(k, 4_000_000, p=p)
        u, v = rng.random((2, len(q)))
        f = u + v > 1
        u[f], v[f] = 1 - u[f], 1 - v[f]
        S = A[q] + (B[q] - A[q]) * u[:, None] + (C[q] - A[q]) * v[:, None]
        th = np.arctan2(S[:, 0] - c[0], S[:, 2] - c[1])
        r = np.hypot(S[:, 0] - c[0], S[:, 2] - c[1])
        ix = np.clip(((th + np.pi) / (2 * np.pi) * wide).astype(int), 0, wide - 1)
        iy = ((S[:, 1] - y0) / (y1 - y0) * tall).astype(int)
        g = (iy >= 0) & (iy < tall)
        np.add.at(H, (iy[g], ix[g]), r[g])
        np.add.at(W, (iy[g], ix[g]), 1)
        if colour:
            uv = T[I[q, 0]] + (T[I[q, 1]] - T[I[q, 0]]) * u[:, None] + (T[I[q, 2]] - T[I[q, 0]]) * v[:, None]
            x = np.clip((uv[:, 0] % 1 * pic.shape[1]).astype(int), 0, pic.shape[1] - 1)
            y = np.clip((uv[:, 1] % 1 * pic.shape[0]).astype(int), 0, pic.shape[0] - 1)
            for b in range(3):
                np.add.at(K[..., b], (iy[g], ix[g]), pic[y[g], x[g], b])
    hole = W == 0
    i = distance_transform_edt(hole, return_distances=False, return_indices=True)
    H = np.where(hole, 0, H / np.maximum(W, 1))[tuple(i)]
    if colour:
        K = (K / np.maximum(W, 1)[..., None])[tuple(i)]
    print(key, "centre", c.round(4), "radius", H.min().round(4), H.max().round(4), "empty", round(hole.mean(), 4))
    return H, K


if __name__ == "__main__":
    want = sys.argv[1:]
    if "look" in want:
        H, _ = unroll("7aae42d3", .004, .0745, 2048, 384, 4, False)
        np.save(HERE / "skins/bowl-unrolled.npy", H)
        d = gaussian_filter(H, .6, mode=("nearest", "wrap")) - np.median(H, 1, keepdims=True)
        gy, gx = np.gradient(d, .0745 / 384, .385 / 2048)
        l = np.clip(.5 + (gx * .6 + gy * .6) * .45, 0, 1)
        Image.fromarray((l[::-1] * 255).astype(np.uint8)).resize((2048, 384 * 1)).save(ROOT / "temp/bowl-frieze.png")
        H, K = unroll("6a04aa6f", .045, .235, 3072, 960, 5)
        Image.fromarray((K[::-1] * 255).astype(np.uint8)).save(ROOT / "temp/ewer-frieze.png")
        H, K = unroll("4d4dfba6", .055, .112, 3072, 380, 5)
        Image.fromarray((K[::-1] * 255).astype(np.uint8)).save(ROOT / "temp/wade-frieze.png")
    import png16

    def soft(x, a, b):
        t = np.clip((x - a) / (b - a), 0, 1)
        return t * t * (3 - 2 * t)

    if "silver" in want:
        H = np.load(HERE / "skins/bowl-unrolled.npy")
        H = median_filter(H, 3, mode="wrap")
        base = np.percentile(H, 35, axis=1, keepdims=True)
        d = H - gaussian_filter(base, (3, 0))
        d = np.roll(d, 0, 1)
        d = gaussian_filter(d, 1.1, mode=("nearest", "wrap"))
        x0, x1, y0, y1 = 150, 1385, 34, 366
        mm = .385 / 2048
        grow = 8.6 / ((x1 - x0) * mm)
        e = zoom(np.pad(d, ((8, 8), (0, 0)), "edge")[:, x0 - 20:x1 + 20], 3, order=3)[8 * 3 + y0 * 3:8 * 3 + y1 * 3, 60:-60]
        e = gaussian_filter(e, 2.0) * grow
        px = mm / 3 * grow
        fade = np.minimum(1, np.minimum(np.arange(e.shape[0]), np.arange(e.shape[0])[::-1]) / 24)[:, None]
        side = np.minimum(1, np.minimum(np.arange(e.shape[1]), np.arange(e.shape[1])[::-1]) / 24)[None]
        e = np.tanh(e / .30) * .30 * .62 * fade * side
        gy, gx = np.gradient(e, px)
        np.savez(HERE / "skins/hunt.npz", h=e.astype(np.float32), px=px, wide=e.shape[1] * px, tall=e.shape[0] * px)
        cav = gaussian_filter(e, .030 / px) - e
        wear = e - gaussian_filter(e, .012 / px)
        ground = soft(gaussian_filter(e, .010 / px), .030, .008)
        png16.write(HERE / "skins/hunt.png", np.dstack([soft(cav, .0, .030), soft(wear, .0005, .006), ground])[::-1])
        print("hunt grows", round(grow, 1), "times,", round(e.shape[1] * px, 2), "x", round(e.shape[0] * px, 2), "m, depth m", e.min().round(3), e.max().round(3), "px mm", round(px * 1000, 2), e.shape)
    if "sand" in want:
        from scipy.special import iv, ivp, jv, jvp
        N, R, nu = 4096, 4.42, .34
        yy, xx = np.mgrid[-1:1:N * 1j, -1:1:N * 1j]
        r, a = np.hypot(xx, yy), np.arctan2(xx, -yy)

        def free(n, x):
            J, I, Jp, Ip = jv(n, x), iv(n, x) * np.exp(-x), jvp(n, x), ivp(n, x) * np.exp(-x)
            c = (x * x * J + (1 - nu) * (x * Jp - n * n * J)) / (x * x * I - (1 - nu) * (x * Ip - n * n * I))
            return lambda q: jv(n, x * q) + c * iv(n, x * q) * np.exp(-x)

        w = 0
        for n, x, amp, ph in ((8, 17.07, 1, 0), (4, 18.42, .55, .05), (0, 18.82, .35, 0), (6, 17.89, .035, .3), (2, 18.72, .03, 1.1)):
            f = free(n, x)
            q = np.linspace(0, 1.45, 6000)
            w = w + amp * np.interp(r, q, f(np.minimum(q, 1))) / np.abs(f(np.linspace(.25, .98, 300))).max() * np.cos(n * a + ph)
        gy, gx = np.gradient(w, 2 / N)
        d = np.abs(w) / np.maximum(np.hypot(gx, gy), .3 * np.abs(w).max()) * R
        rng = np.random.default_rng(4)
        def rough(s, seed):
            q = gaussian_filter(np.random.default_rng(seed).standard_normal((N, N)).astype(np.float32), s, mode="wrap")
            return q / q.std()
        wide = .072 * np.exp(.20 * rough(60, 1) + .11 * rough(14, 2))
        k = np.clip(1 - np.sqrt((d / wide) ** 2 + .012), 0, 1)
        h = .034 * (wide / .072) * k ** 1.12 * (1 + .07 * rough(12, 3) + .035 * rough(4, 4))
        thin = np.exp(-(d / .13) ** 1.1)
        px = 2 * R / N
        sy, sx = np.gradient(gaussian_filter(h, .8), px)
        png16.write(HERE / "skins/sand.png", np.dstack([sx / 4 + .5, sy / 4 + .5, soft(h, .0002, .0022) * .75 + .25 * thin])[::-1])
        print("sand px mm", round(px * 1000, 2), "heap mm", round(float(h.max()) * 1000, 1), "covered", (h > .0015).mean().round(3))
    if "gold" in want:
        import types
        z = np.load(HERE / "kit/6a04aa6f/mesh.npz")
        keep = HERE / "kit/6a04aa6f/0_colour.png"
        real = Image.open
        Image.open = lambda p, *a: real(str(p).replace("/kit/", "/kit8k/").replace("\\kit\\", "\\kit8k\\"), *a)
        H, K = unroll("6a04aa6f", .047, .222, 6144, 1792, 16)
        Image.open = real
        w = 6144
        K = K[:, int(.058 * w):int(.733 * w)]
        L = K.mean(2)
        sat = (K.max(2) - K.min(2)) / np.maximum(K.max(2), .02)
        far = gaussian_filter(L, 60)
        rel = L / np.maximum(far, .05)
        silver = soft(gaussian_filter(rel, .8), 1.02, 1.22) * soft(gaussian_filter(sat, 1.2), .36, .24)
        gold = soft(gaussian_filter(rel, .8), .74, .92) * (1 - silver)
        a = np.dstack([gold, silver, 0 * gold])
        tall, wide = a.shape[0], a.shape[1]
        a = np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((4096, round(4096 * tall / wide)), Image.LANCZOS))
        band = a.shape[0] / 4096 * 8.6
        lo, hi = round(a.shape[0] * .272), round(a.shape[0] * .672)
        a = a[lo:hi]
        n = round(10.6 / 8.6 * 4096)
        out = np.zeros((n, 4096, 3), np.uint8)
        y, i = 0, 0
        while y < n:
            b = np.roll(a, -round(4096 / 8.1 * ((i * 3) % 8 + .5 * (i % 2))), 1)
            k = min(len(b), n - y)
            out[y:y + k] = b[:k]
            y += len(b)
            i += 1
        Image.fromarray(out[::-1]).save(HERE / "skins/gold.png", compress_level=1)
        print("gold band m", round((hi - lo) / 4096 * 8.6, 2), out.shape, "gold share", (out[..., 0] / 255).mean().round(3), "silver", (out[..., 1] / 255).mean().round(3))
    if "bidri" in want:
        c = np.asarray(Image.open(HERE / "kit8k/de059263/0_specular.png").convert("RGB"), np.float32) / 255
        c = np.rot90(c[0:6200, 4300:5700]).copy()
        from scipy.ndimage import map_coordinates
        x = np.arange(150, 6030)
        bow = 78 * (1 - ((x - 3090) / 3000.0) ** 2)
        def cut(y0, y1, k):
            yy = np.arange(y0, y1)[:, None] + bow[None] * k
            xx = np.repeat(x[None].astype(float), y1 - y0, 0)
            return np.dstack([map_coordinates(c[..., b], [yy, xx], order=1, mode="nearest") for b in range(3)])
        f, d = cut(300, 1000, 1.0), cut(1030, 1160, .85)
        def masks(q, big):
            L = np.clip(q.mean(2), 0, .75)
            warm = (q[..., 0] - q[..., 2]) / np.maximum(q.max(2), .02)
            warm = gaussian_filter(warm, 1.6)
            l = gaussian_filter(L, 1.1)
            m = gaussian_filter(L, big)
            v = np.sqrt(np.maximum(gaussian_filter((L - m) ** 2, big), 1e-5))
            z = (l - m) / np.maximum(v, .045)
            print("L", np.percentile(L, [5, 25, 50, 75, 95]).round(3), "warm", np.percentile(warm, [5, 25, 50, 75, 95, 99]).round(3), "std", v.mean().round(3))
            s = soft(z, .25, .75) * soft(warm, .34, .22)
            b = soft(warm, .34, .46) * soft(z, -.6, -.1)
            return s, b
        s1, b1 = masks(f, 70)
        s2, b2 = masks(d, 70)
        W = 4096
        def fit(m):
            return np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8)).resize((W, round(m.shape[0] * W / m.shape[1])), Image.LANCZOS))
        A = np.dstack([fit(s1), fit(b1), 0 * fit(s1)])
        per, hh = W // 64, 74
        yy, xx = np.mgrid[0:hh, 0:per].astype(float)
        q = (yy - 6) / (hh - 12)
        w = per * .36 * np.sqrt(np.clip(1 - (2 * np.clip(q, 0, 1) ** .62 - 1) ** 2, 0, 1)) * (1 - np.clip(q, 0, 1) ** 3 * .55)
        d = np.where((q >= 0) & (q <= 1), np.clip(w - np.abs(xx - per / 2 + .5) + .5, 0, 1), 0)
        B = np.tile((np.dstack([0 * d, d, 0 * d]) * 255).astype(np.uint8), (1, 64, 1))
        n = round(10.6 / 8.6 * W)
        out = np.zeros((n, W, 3), np.uint8)
        y, i = 0, 0
        def lay(m, y, shift, flip):
            m = m[:, ::-1] if flip else m
            m = np.roll(m, shift, 1)[::-1]
            k = min(len(m), n - y)
            if k > 0:
                out[y:y + k] = np.maximum(out[y:y + k], m[:k])
            return y + len(m)
        def line(y, h):
            out[y:y + h, :, 0] = 255
            return y + h
        while y < n:
            y = line(y, 9) + 8
            y = lay(B, y, i * 700, False) + 8
            y = line(y, 9) + 14
            y = lay(A, y, i * 1570, i % 2 == 1) + 14
            i += 1
        Image.fromarray(out[::-1]).save(HERE / "skins/bidri.png", compress_level=1)
        print("bidri rows", i, "flower band m", round(len(A) / W * 8.6, 2), "silver", (out[..., 0] / 255).mean().round(3), "brass", (out[..., 1] / 255).mean().round(3))
