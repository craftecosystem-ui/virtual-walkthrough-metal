"""Quick look at the shapes without Blender: points strewn over the faces, a depth picture, plain shading. For the maker's eye only."""
import math

import numpy as np
from PIL import Image

TONE = {"brick": (.46, .22, .14), "brickb": (.42, .21, .14), "sootbrick": (.20, .13, .10), "firebrick": (.62, .42, .28), "plate": (.20, .20, .21), "castplate": (.17, .17, .18), "sand": (.50, .40, .27), "blackiron": (.12, .12, .13), "ironweb": (.14, .14, .15), "flange": (.15, .15, .16), "handiron": (.35, .34, .34), "molten": (3, 1.5, .5), "incandescent": (3, 1.7, .7), "ember": (1.6, .55, .15), "charcoal": (.05, .05, .05), "loam": (.42, .30, .20), "slag": (.14, .14, .16), "slagged": (.25, .17, .14), "skylight": (1.3, 1.8, 2.6), "ironpipe": (.24, .16, .12), "wood": (.34, .21, .12), "darkwood": (.18, .11, .07), "leather": (.26, .13, .07), "copper": (.75, .36, .22), "brass": (.72, .52, .22), "steel": (.62, .62, .62), "wax": (.55, .30, .10), "black": (.05, .05, .055), "silver": (.85, .85, .82), "water": (.06, .10, .12), "clay": (.52, .32, .20), "lampglass": (3, 2.3, 1.3), "cloth": (.42, .36, .27), "bronze": (.5, .36, .18)}


def look(parts, eye, at, out, fov=90, size=(1100, 620), only=lambda n, s: True, k=1.8, flat=.35):
    w, h = size
    eye, at = np.array(eye, float), np.array(at, float)
    f = at - eye
    f /= np.linalg.norm(f)
    r = np.cross(f, [0, 1, 0])
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    F = w / 2 / math.tan(math.radians(fov / 2))
    rng = np.random.default_rng(0)
    img, dep = np.zeros((h * w, 3), np.float32), np.full(h * w, np.inf)
    bag = {}
    for (name, skin), ps in parts.p.items():
        if only(name, skin):
            bag.setdefault(skin, []).extend(ps)
    for skin, ps in bag.items():
        at_ = np.cumsum([0] + [len(x[0]) for x in ps[:-1]])
        ps = [(np.concatenate([x[0] for x in ps]), np.concatenate([x[1] for x in ps]), None, np.concatenate([x[3] + a for x, a in zip(ps, at_)]))]
        c = np.array(TONE.get(skin, (1, 0, 1)), np.float32)
        for P, N, T, I in ps:
            Q, M = P[I].astype(np.float64), N[I].astype(np.float64)
            done = []
            for step in range(16):
                X = Q - eye
                z = X @ f
                near = z.max(1) > .05
                zz = np.maximum(z, .05)
                sx, sy = np.abs(X @ r).min(1) * F, np.abs(X @ u).min(1) * F
                px, py = X @ r, X @ u
                far = z.max(1)
                out_ = (px.min(1) * F > far * w / 2) | (px.max(1) * F < -far * w / 2) | (py.min(1) * F > far * h / 2) | (py.max(1) * F < -far * h / 2)
                keep = near & ~out_
                Q, M, z = Q[keep], M[keep], z[keep]
                if not len(Q):
                    break
                e = np.stack([np.linalg.norm(Q[:, 1] - Q[:, 0], axis=1), np.linalg.norm(Q[:, 2] - Q[:, 1], axis=1), np.linalg.norm(Q[:, 0] - Q[:, 2], axis=1)], 1)
                d = np.maximum(np.linalg.norm(Q - eye, axis=2).min(1) - (e.max(1) * .5), .25)
                big = e.max(1) * F / d > 60
                if step == 15:
                    big[:] = False
                done.append((Q[~big], M[~big]))
                Q, M, e = Q[big], M[big], e[big]
                if not len(Q):
                    break
                t = e.argmax(1)
                q_ = np.arange(len(Q))
                i0, i1, i2 = t, (t + 1) % 3, (t + 2) % 3
                mid, mm = (Q[q_, i0] + Q[q_, i1]) / 2, (M[q_, i0] + M[q_, i1]) / 2
                Q = np.concatenate([np.stack([Q[q_, i0], mid, Q[q_, i2]], 1), np.stack([mid, Q[q_, i1], Q[q_, i2]], 1)])
                M = np.concatenate([np.stack([M[q_, i0], mm, M[q_, i2]], 1), np.stack([mm, M[q_, i1], M[q_, i2]], 1)])
            if not done:
                continue
            Q, M = np.concatenate([v[0] for v in done]), np.concatenate([v[1] for v in done])
            if not len(Q):
                continue
            area = np.linalg.norm(np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]), axis=1) / 2
            d = np.maximum(np.linalg.norm(Q - eye, axis=2).min(1), .25)
            n = np.minimum(np.ceil(area * (F / d) ** 2 * k), 6000).astype(int) + 1
            i = np.repeat(np.arange(len(Q)), n)
            for a in range(0, len(i), 3000000):
                j = i[a:a + 3000000]
                b = rng.random((len(j), 2))
                m = b.sum(1) > 1
                b[m] = 1 - b[m]
                b = np.column_stack([1 - b.sum(1), b])
                X = np.einsum("ij,ijk->ik", b, Q[j]) - eye
                zz = X @ f
                ok = zz > .05
                X, zz, b, j = X[ok], zz[ok], b[ok], j[ok]
                x, y = (w / 2 + X @ r / zz * F).astype(int), (h / 2 - X @ u / zz * F).astype(int)
                ok = (x >= 0) & (x < w) & (y >= 0) & (y < h)
                if not ok.any():
                    continue
                x, y, zz, b, j, X = x[ok], y[ok], zz[ok], b[ok], j[ok], X[ok]
                nn = np.einsum("ij,ijk->ik", b, M[j])
                v = -np.einsum("ij,ij->i", nn, X) / np.linalg.norm(X, axis=1)
                side = .35 + .45 * np.clip(v, 0, 1) + .25 * np.clip(-nn[:, 1], 0, 1) + .2 * np.clip(nn[:, 0], 0, 1)
                col = c * side[:, None]
                col[v < -.02] = (.9, 0, .9)
                p = y * w + x
                o = np.lexsort((zz, p))
                p, zz, col = p[o], zz[o], col[o]
                first = np.r_[True, p[1:] != p[:-1]]
                p, zz, col = p[first], zz[first], col[first]
                win = zz < dep[p]
                dep[p[win]], img[p[win]] = zz[win], col[win]
    a = img.reshape(h, w, 3) / (img.reshape(h, w, 3) * .25 + .75)
    Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.0) * 255).astype(np.uint8)).save(out, quality=86)
