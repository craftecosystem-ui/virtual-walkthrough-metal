import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

Image.MAX_IMAGE_PIXELS = None
HERE = Path(__file__).resolve().parents[1]
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
enc = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)


def fit(key, tone, keep=.45, near=.06, light=.35, vivid=1.5, deep=1.15, shine=(.66, 0)):
    d = HERE / "kit" / key
    z = np.load(d / "mesh.npz")
    P, N, T, I = z["P"].astype(np.float64), z["N"].astype(np.float64), z["T"].astype(np.float64), z["I"]
    pic = np.asarray(Image.open(d / "0_colour.png").convert("RGB"))
    H, W = pic.shape[:2]
    table = lin(np.arange(256) / 255.0)
    rng = np.random.default_rng(4)
    b = rng.dirichlet([1.2, 1.2, 1.2], 10)
    acc, tot = np.zeros((len(P), 3)), np.zeros(len(P))
    area = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1)
    for w in b:
        t = np.einsum("k,ikj->ij", w, T[I])
        x, y = np.clip((t[:, 0] % 1 * W).astype(int), 0, W - 1), np.clip((t[:, 1] % 1 * H).astype(int), 0, H - 1)
        c = np.log(np.maximum(table[pic[y, x]], 2e-3))
        for k in range(3):
            np.add.at(acc, I[:, k], c * (area * w[k])[:, None])
            np.add.at(tot, I[:, k], area * w[k])
    used = tot > 0
    C = acc[used] / tot[used][:, None]
    p, n, wt = P[used], N[used], tot[used]
    mid, size = (p.max(0) + p.min(0)) / 2, (p.max(0) - p.min(0)).max() / 2
    q = (p - mid) / size
    x, y, z_ = n.T
    sh = np.stack([np.ones(len(n)), x, y, z_, x * y, y * z_, x * z_, x * x - y * y, 3 * z_ * z_ - 1], 1)
    F = np.concatenate([sh, q, q[:, :1] * q[:, 1:2], q ** 2, *(sh[:, 1:4] * q[:, k:k + 1] for k in range(3))], 1)
    r = np.sqrt(wt)[:, None]
    m = np.ones(len(p))
    for _ in range(6):
        k = np.linalg.lstsq(F * r * m[:, None], C * r * m[:, None], rcond=None)[0]
        e = C - F @ k
        s = np.median(np.abs(e), 0) * 1.48
        m = np.clip(2.0 / np.maximum(np.abs(e / s).max(1), 1e-6), 0, 1) ** .5
    base = np.average(C, axis=0, weights=wt)
    low = F @ k
    print(key, "spread of the log colour before", C.std(0).round(3), "after the light is taken out", e.std(0).round(3))
    g = np.concatenate([p / near, n / .45], 1)
    cell = np.unique(np.floor(g / .5).astype(int), axis=0, return_inverse=True)[1].reshape(-1)
    cnt = np.bincount(cell, wt)
    cg = np.stack([np.bincount(cell, wt * g[:, j]) / cnt for j in range(6)], 1)
    ce = np.stack([np.bincount(cell, wt * e[:, j]) / cnt for j in range(3)], 1)
    tr = cKDTree(cg)
    dist, idx = tr.query(g, k=24)
    w = np.exp(-.5 * dist ** 2) * cnt[idx]
    soft = np.einsum("ij,ijk->ik", w, ce[idx]) / np.maximum(w.sum(1), 1e-30)[:, None]
    grey = soft @ np.array([.2126, .7152, .0722])
    soft = (soft - grey[:, None]) * (1 - keep) + grey[:, None] * (1 - light)
    out = np.log(np.array(tone)) - low - soft
    full = np.zeros((len(P), 3)); full[used] = out
    n0 = 2048
    lay = np.zeros((n0, n0, 3), np.float32); has = np.zeros((n0, n0), bool)
    uv = np.stack([T[I][..., 0] % 1 * n0, T[I][..., 1] % 1 * n0], -1)
    lo, hi = np.floor(uv.min(1)).astype(int), np.ceil(uv.max(1)).astype(int)
    span = hi - lo
    d1, d2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
    det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]
    ok = np.abs(det) > 1e-9
    V = full[I]
    for i in range(int(span[:, 0].max()) + 1):
        for j in range(int(span[:, 1].max()) + 1):
            s = ok & (span[:, 0] >= i) & (span[:, 1] >= j)
            if not s.any():
                continue
            c = lo[s] + [i, j] + .5 - uv[s, 0]
            a = (c[:, 0] * d2[s, 1] - c[:, 1] * d2[s, 0]) / det[s]
            bb = (d1[s, 0] * c[:, 1] - d1[s, 1] * c[:, 0]) / det[s]
            t = (a >= -.02) & (bb >= -.02) & (a + bb <= 1.02)
            if t.any():
                v = V[s][t]
                yy, xx = np.clip(lo[s][t][:, 1] + j, 0, n0 - 1), np.clip(lo[s][t][:, 0] + i, 0, n0 - 1)
                lay[yy, xx] = v[:, 0] * (1 - a[t] - bb[t])[:, None] + v[:, 1] * a[t][:, None] + v[:, 2] * bb[t][:, None]
                has[yy, xx] = True
    k = distance_transform_edt(~has, return_distances=False, return_indices=True)
    lay = lay[k[0], k[1]]
    print("covered", has.mean().round(3))
    dev = np.empty((H, W, 3), np.float32)
    for c in range(3):
        f = np.asarray(Image.fromarray(lay[..., c]).resize((W, H), Image.BILINEAR))
        dev[..., c] = np.log(np.maximum(table[pic[..., c]], 1.5e-3)) + f - math.log(tone[c])
    grey = dev @ np.array([.2126, .7152, .0722], np.float32)
    big = np.asarray(Image.fromarray(has).resize((W, H)))
    k = distance_transform_edt(~big, return_distances=False, return_indices=True)
    out = np.empty_like(pic)
    for c in range(3):
        q = dev[..., c] - grey
        if c == 2:
            q = np.where(q > 0, q * .3, q)
        v = np.exp(np.clip(grey * deep + q * vivid, -2.6, 1.7)) * tone[c]
        out[..., c] = np.clip(enc(np.clip(v, 0, 1)) * 255 + .5, 0, 255).astype(np.uint8)[k[0], k[1]]
    del dev, grey
    Image.fromarray(out).save(d / "0_even.png", compress_level=2)
    r = np.asarray(Image.open(d / "0_rough.png").convert("L"))[k[0], k[1]].astype(np.float32) / 255
    Image.fromarray((np.clip(r * shine[0] + shine[1], 0, 1) * 255 + .5).astype(np.uint8)).save(d / "0_shine.png", compress_level=2)
    print("shine p5/50/95", np.percentile(r[big] * shine[0] + shine[1], [5, 50, 95]).round(3))
    q = out[(np.linspace(0, H - 1, 1500)).astype(int)][:, (np.linspace(0, W - 1, 1500)).astype(int)]
    inside = np.asarray(Image.fromarray(has).resize((W, H)))[(np.linspace(0, H - 1, 1500)).astype(int)][:, (np.linspace(0, W - 1, 1500)).astype(int)]
    print("even colour p5/50/95", np.percentile(q[inside], [5, 50, 95], axis=0).tolist())


if __name__ == "__main__":
    job = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
    fit(sys.argv[1], **job)
