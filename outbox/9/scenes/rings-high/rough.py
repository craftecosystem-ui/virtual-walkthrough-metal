"""A rough picture without Blender or a graphics card: shapes only, lit from the eye and from one side. For finding faults of shape."""
import math

import numpy as np
from PIL import Image

from ring import OUT

TONE = {"horn": (.95, .80, .48), "bell": (.62, .36, .22), "leaf": (.98, .85, .5), "garland": (.85, .62, .3), "throat": (.7, .45, .22), "felt": (.05, .05, .05), "wall": (.05, .17, .17), "old": (.35, .48, .40), "tin": (.8,.8,.8), "worn": (.85,.75,.6), "solder": (.6,.6,.6), "stalk": (.9,.7,.3), "cradle": (.12,.11,.1), "shade": (.5,.1,.08), "rope": (.6,.6,.6), "dark": (.05, .04, .03), "petals": (.75, .52, .26), "gold": (.95, .70, .32), "line": (.95, .8, .4), "brass": (.95, .82, .45), "bronze": (.34, .24, .17), "bossed": (.40, .27, .18), "floor": (.16, .12, .10), "vault": (.30, .20, .14), "disc": (.8, .5, .3), "wave": (.80, .58, .28), "glow": (1, .95, .8), "lit": (1, .9, .7), "trough": (1, .9, .7), "copper": (.75, .42, .32), "night": (.20, .27, .45), "blue": (.20, .27, .45), "stand": (.3, .22, .17), "gong": (.90, .66, .38), "silver": (.8, .8, .8), "pipe": (.92, .74, .40)}


def clip(q, near=.05):
    out = []
    for t in q:
        p = []
        for i in range(3):
            a, b = t[i], t[(i + 1) % 3]
            if a[2] >= near: p.append(a)
            if (a[2] < near) != (b[2] < near): p.append(a + (b - a) * (near - a[2]) / (b[2] - a[2]))
        out += [[p[0], p[j], p[j + 1]] for j in range(1, len(p) - 1)]
    return np.array(out).reshape(-1, 3, 3)


def draw(me, name, eye, at, fov=80, size=(960, 540)):
    z = np.load(OUT / me / "room.npz")
    W, H = size
    eye, at = np.array(eye, float), np.array(at, float)
    f = at - eye; f /= np.linalg.norm(f)
    r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r)
    u = np.cross(r, f)
    k = W / 2 / math.tan(math.radians(fov / 2))
    side = r * .5 + u * .7 - f * .5
    Q, C = [], []
    for m, s in zip(z["names"], z["skins"]):
        P, N, I = z[f"{m}/P"].astype(float) - eye, z[f"{m}/N"], z[f"{m}/I"]
        q = np.stack([P @ r, P @ u, P @ f], 1)[I]
        tone = np.array(next((v for a, v in TONE.items() if a in str(s)), (.6, .6, .6)))
        n, v = N[I].mean(1), P[I].mean(1)
        lit = .22 + .55 * np.abs(np.einsum("ij,ij->i", n, v)) / (np.linalg.norm(v, axis=1) + 1e-9) + .38 * np.maximum(0, n @ side)
        c = tone[None] * lit[:, None]
        back = np.einsum("ij,ij->i", np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]) * [1, 1, 1], q[:, 0])
        g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
        c[np.einsum("ij,ij->i", g, P[I[:, 0]]) > 0] = (1, 0, 0)
        front = (q[..., 2] >= .05)
        x, y, d = q[..., 0], q[..., 1], np.maximum(q[..., 2], .05)
        seen = front.any(1) & ~((x > d * W / 2 / k).all(1) | (x < -d * W / 2 / k).all(1) | (y > d * H / 2 / k).all(1) | (y < -d * H / 2 / k).all(1))
        whole = seen & front.all(1)
        Q.append(q[whole]); C.append(c[whole])
        for i in np.flatnonzero(seen & ~front.all(1)):
            t = clip(q[i:i + 1]); Q.append(t); C.append(np.repeat(c[i:i + 1], len(t), 0))
    Q, C = np.concatenate(Q), np.concatenate(C)
    X, Y = W / 2 + k * Q[..., 0] / Q[..., 2], H / 2 - k * Q[..., 1] / Q[..., 2]
    x0, x1 = np.clip(np.ceil(X.min(1) - .5), 0, W).astype(int), np.clip(np.floor(X.max(1) - .5), -1, W - 1).astype(int)
    y0, y1 = np.clip(np.ceil(Y.min(1) - .5), 0, H).astype(int), np.clip(np.floor(Y.max(1) - .5), -1, H - 1).astype(int)
    ok = (x1 >= x0) & (y1 >= y0)
    depth, who = np.full(W * H, np.inf), np.full(W * H, -1)
    w, h = x1 - x0 + 1, y1 - y0 + 1
    kx, ky = np.ceil(np.log2(np.maximum(w, 1))).astype(int), np.ceil(np.log2(np.maximum(h, 1))).astype(int)
    for key in np.unique((kx * 20 + ky)[ok]):
        ids = np.flatnonzero(ok & (kx * 20 + ky == key))
        a, b = 2 ** (key // 20), 2 ** (key % 20)
        gx, gy = [v.ravel() for v in np.meshgrid(np.arange(a), np.arange(b))]
        step = max(1, 400000 // len(gx))
        for i in range(0, len(ids), step):
            j = ids[i:i + step, None]
            px, py = x0[j] + gx, y0[j] + gy
            inside = (px <= x1[j]) & (py <= y1[j])
            j = np.broadcast_to(j, px.shape)[inside]; px, py = px[inside], py[inside]
            x, y = px + .5, py + .5
            d = (X[j, 1] - X[j, 0]) * (Y[j, 2] - Y[j, 0]) - (X[j, 2] - X[j, 0]) * (Y[j, 1] - Y[j, 0])
            d = np.where(np.abs(d) < 1e-9, 1e-9, d)
            e0 = ((X[j, 1] - x) * (Y[j, 2] - y) - (X[j, 2] - x) * (Y[j, 1] - y)) / d
            e1 = ((X[j, 2] - x) * (Y[j, 0] - y) - (X[j, 0] - x) * (Y[j, 2] - y)) / d
            e2 = 1 - e0 - e1
            hit = (e0 >= -1e-6) & (e1 >= -1e-6) & (e2 >= -1e-6)
            D = 1 / np.maximum(e0 / Q[j, 0, 2] + e1 / Q[j, 1, 2] + e2 / Q[j, 2, 2], 1e-9)
            p, D, j = (py * W + px)[hit], D[hit], j[hit]
            o = np.lexsort((D, p)); p, D, j = p[o], D[o], j[o]
            first = np.r_[True, p[1:] != p[:-1]] if len(p) else np.zeros(0, bool)
            p, D, j = p[first], D[first], j[first]
            near = D < depth[p]
            depth[p[near]], who[p[near]] = D[near], j[near]
    img = np.where(who[:, None] >= 0, C[np.maximum(who, 0)], (1, 0, 1)).reshape(H, W, 3)
    f_ = OUT / me / f"look-{name}.png"
    Image.fromarray((np.clip(img, 0, 1) ** (1 / 1.6) * 255).astype(np.uint8)).save(f_)
    print(f_, "from behind", round(float((img == (1, 0, 0)).all(-1).mean()), 5), "open", round(float((who < 0).mean()), 5), flush=True)
