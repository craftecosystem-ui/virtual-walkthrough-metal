"""Hollow vessels on the walls of the Market in a finished bake.

    python mouths.py <bake.zip> <new.zip>

In the bake the mouths of the pots end in a flat cone just behind the lip, which the eye takes for one that points at the visitor. Here everything behind the throat is made
anew: the metal goes on into the belly and ends at its bottom. The bowls that stand one in the other get their depth as well. The new faces take their light from quiet places
of the light picture that are as dark as the inside of a vessel, so light.npy stays as it is. And the middle of every bottom looks straight along the axis: before, each side
kept its own slope there and the middle shone like a point. Only room.glb changes.
"""
import hashlib
import io
import sys
import zipfile
from pathlib import Path

import numpy as np
from scipy.ndimage import maximum_filter, minimum_filter, uniform_filter

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "rooms/tools"))
import facets  # noqa: E402
from outlines import FLOOR, VESSELS, vessels  # noqa: E402

unit = facets.unit
LASTING = (*VESSELS, "market-madder", "market-indigo", "market-turmeric", "market-wash", "market-drawers")
LUM = np.array([.2126, .7152, .0722])
# height over widest radius -> how many radii that is, how high the lip lies, the throat, and the new inside behind it (radius, height)
# (the wall itself lies at height 0: a bottom behind it would not be seen)
POT = (.97, 1.06, (.50, .92), [(.50, .92), (.76, .42), (.46, .11), (0, .09)])
LYING = (.98, .82, (.46, .66), [(.46, .66), (.48, .50), (.62, .12), (.46, -.20), (0, -.26)])
WALL, BOTTOM = .10, .26  # the light inside, against that of the lip


def axis(P, N):
    o = P.mean(0)
    p = P - o
    s = np.abs(p).max()
    x = np.linalg.svd(np.concatenate([np.cross(p / s, N), N], 1))[2][-1]
    w = np.linalg.norm(x[:3])
    return x[:3] / w, o + np.cross(x[:3], x[3:]) / w ** 2 * s


class Quiet:
    """Places of the light picture, five points wide, that are even in themselves, by how bright they are: taken from what no graft lights again."""
    def __init__(self, light, meshes):
        self.E = np.asarray(light, np.float32) @ LUM.astype(np.float32)
        S = len(self.E)
        E = self.E
        even = (maximum_filter(E, 5) - minimum_filter(E, 5)) < .3 * np.maximum(uniform_filter(E, 5), 1e-4)
        own = np.zeros((S, S), bool)
        for name, A, I in meshes:
            if name in LASTING:
                q = A["TEXCOORD_1"].astype(float)[I].mean(1) * S
                own[np.clip(q[:, 1].astype(int), 0, S - 1), np.clip(q[:, 0].astype(int), 0, S - 1)] = True
        y, x = np.nonzero(own & even & (E > 1e-4))
        k = np.argsort(E[y, x])
        self.y, self.x, self.e, self.S = y[k], x[k], E[y, x][k], S

    def of(self, L):
        q = np.clip((L * self.S).astype(int), 0, self.S - 1)
        return float(np.median(self.E[q[:, 1], q[:, 0]]))

    def place(self, e):
        k = min(int(np.searchsorted(self.e, e)), len(self.e) - 1)
        return np.array([self.x[k] + .5, self.y[k] + .5]) / self.S


def inside(c, a, e0, e1, R, line, n, light, lip):
    """The hollow behind the throat: band by band, the throat with n corners, the belly with half as many. Each band wears its picture round about, the bottom from above."""
    q = np.array(line, float) * R
    d = np.diff(q, axis=0)
    m = unit(np.stack([d[:, 1], -d[:, 0]], 1))
    m = unit(np.concatenate([m[:1], m[1:] + m[:-1], [[0, 1.0]]]))
    s = np.r_[0, np.cumsum(np.hypot(*d.T))]
    wall, bottom = light.place(lip * WALL), light.place(lip * BOTTOM)
    P, N, T, L, I, k = [], [], [], [], [], 0
    for i in range(len(q) - 1):
        last = i == len(q) - 2
        w = [n if j == 0 else n // 2 for j in (i, i + 1)]
        for j, w_ in zip((i, i + 1), w):
            r, h = q[j]
            b = np.arange(w_ + 1) * 2 * np.pi / w_
            P.append(c + r * (np.cos(b)[:, None] * e0 + np.sin(b)[:, None] * e1) + h * a)
            N.append(m[j, 0] * (np.cos(b)[:, None] * e0 + np.sin(b)[:, None] * e1) + m[j, 1] * a)
            T.append(np.stack([np.cos(b), np.sin(b)], 1) * r + .5 if last else np.stack([b * q[i:i + 2, 0].mean(), np.full(w_ + 1, s[j])], 1))
            L.append(np.repeat((bottom if last else wall)[None], w_ + 1, 0))
        A, B, x = k, k + w[0] + 1, np.arange(w[1])
        if last:
            I.append(np.stack([A + x, A + x + 1, B + x], 1))
        elif w[0] == w[1]:
            I += [np.stack([A + x, A + x + 1, B + x], 1), np.stack([A + x + 1, B + x + 1, B + x], 1)]
        else:
            I += [np.stack([A + 2 * x, A + 2 * x + 1, B + x], 1), np.stack([A + 2 * x + 1, A + 2 * x + 2, B + x + 1], 1), np.stack([A + 2 * x + 1, B + x + 1, B + x], 1)]
        k += w[0] + w[1] + 2
    P, N, I = np.concatenate(P), np.concatenate(N), np.concatenate(I)
    G = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    turn = (G * N[I].sum(1)).sum(1) < 0
    I[turn] = I[turn][:, ::-1]
    return P, N, np.concatenate(T), np.concatenate(L), I


def hollow(name, A, I, light, told):
    P, N = A["POSITION"].astype(float), unit(A["NORMAL"].astype(float))
    v = vessels(P, I)
    keep = np.ones(len(I), bool)
    new = []
    of = v[I[:, 0]]
    for k in range(v.max() + 1):
        q, t = np.flatnonzero(v == k), np.flatnonzero(of == k)
        a, c = axis(P[q], N[q])
        T = P[I[t]]
        G = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]))
        d = T.mean(1) - c
        out = unit(d - (d @ a)[:, None] * a)
        inner = (G * out).sum(1) < -.05
        lane = -unit(P[q].mean(0) * [1, 0, 1])
        d = P[q] - c
        h = d @ a
        r = np.linalg.norm(d - h[:, None] * a, axis=1)
        tall = np.ptp(h) / r.max()
        way = (G[inner] @ a).sum() if tall > 1.5 and inner.any() else lane @ a
        if way < 0:
            a, h = -a, -h
        mid = q[r < .002]
        N[mid] = np.where((N[mid] @ a)[:, None] > 0, a, -a)
        kind = "lying" if tall > 1.5 else "pot" if tall > 1.1 else "nest" if .67 < tall < .73 and inner.any() else "nest within" if .51 < tall < .57 and inner.any() else None
        if kind is None:
            continue
        told[kind] = told.get(kind, 0) + 1
        if kind == "nest":  # the outer bowl: its bottom makes room for the depth of the inner one
            P[mid] -= .20 * r.max() * a
            continue
        if kind == "nest within":
            R = r.max() / .74
            z = h.max() - .70 * R
            ring = (np.abs(r / R - .58) < .025) & (np.abs((h - z) / R - .50) < .03)
            if not ring.any() or not len(mid):
                raise SystemExit(f"{name}: a nest without its rings")
            e = unit(d - (d @ a)[:, None] * a)
            P[q[ring]] = c + e[ring] * R * .61 + a * (z + .36 * R)
            N[q[ring]] = unit(-.72 * e[ring] + .69 * a)
            P[mid] -= .29 * R * a
            continue
        size, lip, (tr, th), line = POT if kind == "pot" else LYING
        R = r.max() / size
        z = h.max() - lip * R
        x, y = r / R, (h - z) / R
        low = (x < tr + .025) & (y < th + .02) & (y > th - .5)
        gone = np.isin(I[t], q[low]).all(1)
        throat = low & (np.abs(x - tr) < .025) & (np.abs(y - th) < .02)
        if not throat.any() or not gone.any():
            raise SystemExit(f"{name}: a {kind} without its throat")
        n = len(np.unique(np.round(P[q[throat]], 4), axis=0))
        keep[t[gone]] = False
        p = P[q[throat][0]] - c
        e0 = unit(p - (p @ a) * a)
        new.append(inside(c + a * z, a, e0, np.cross(a, e0), R, line, n, light, light.of(A["TEXCOORD_1"][q[throat]].astype(float))))
        told["sides"] = told.get("sides", {}) | {n: told.get("sides", {}).get(n, 0) + 1}
    I = I[keep]
    k = len(P)
    X = [P, N, A["TEXCOORD_0"].astype(float), A["TEXCOORD_1"].astype(float)]
    for v_ in new:
        for i in range(4):
            X[i] = np.concatenate([X[i], v_[i]])
        I = np.concatenate([I, v_[4] + k])
        k += len(v_[0])
    used, J = np.unique(I, return_inverse=True)
    return name, {b: X[i][used].astype(np.float32) for i, b in enumerate(("POSITION", "NORMAL", "TEXCOORD_0", "TEXCOORD_1"))}, J.reshape(-1, 3).astype(np.int64)


def main(old, new):
    with zipfile.ZipFile(old) as z:
        files = [(i, z.read(i)) for i in z.infolist()]
    find = lambda s: next(k for k, (i, _) in enumerate(files) if i.filename.endswith(s))
    k = find("/room.glb")
    g, meshes = facets.read(files[k][1])
    light, told = Quiet(np.load(io.BytesIO(files[find("/light.npy")][1])), meshes), {}
    out = [hollow(*m, light, told) if m[0] in VESSELS else m for m in meshes]
    print(told)
    print("room.glb:", sum(len(m[2]) for m in meshes), "triangles before,", sum(len(m[2]) for m in out), "now")
    files[k] = (files[k][0], facets.write(g, out))
    with zipfile.ZipFile(new, "w") as z:
        for i, b in files:
            z.writestr(i, b, i.compress_type)
    print(Path(new).name, hashlib.sha256(Path(new).read_bytes()).hexdigest())


if __name__ == "__main__":
    main(*sys.argv[1:3])
