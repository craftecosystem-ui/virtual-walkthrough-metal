"""Small vocabulary of shapes for a round room. Local frame of a place: x to the right, y up, z towards the middle of the room, seen by somebody who looks outwards."""
import math

import numpy as np

import layout  # noqa: F401  (puts the shared tools on the path)
from solid import Parts, faces, soft, tube, turned

unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
Y0 = layout.F


turned_ = turned
LEVEL = ("castiron", "handiron", "castplate", "blackiron", "ironpipe", "copper", "silver", "steel", "worn", "rolled")


def bands(ring, most=2.3):
    """Rings of these lengths, parted so that within a part the longest is at most `most` times the shortest: places of the borders."""
    cut, lo, hi = [0], ring[0], ring[0]
    for i in range(1, len(ring)):
        a, b = min(lo, ring[i]), max(hi, ring[i])
        if b > most * max(a, 1e-9) and i - cut[-1] >= 1 and i < len(ring) - 1 and cut[-1] != i - 1:
            cut.append(i - 1)
            a, b = min(ring[i - 1], ring[i]), max(ring[i - 1], ring[i])
        lo, hi = a, b
    return cut + [len(ring) - 1]


def pulled(P, T, I, most=2.0):
    """Which share of a piece's surface carries its picture pulled long or out of scale, as the room check counts it."""
    V, U = P[I].astype(float), T[I].astype(float)
    a, b = V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]
    c, d = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]
    s = np.linalg.norm(np.cross(a, b), axis=1)
    k = c[:, 0] * d[:, 1] - d[:, 0] * c[:, 1]
    ok = np.abs(k) > 1e-12
    k = np.where(ok, k, 1)[:, None]
    x, y = (a * d[:, 1:] - b * c[:, 1:]) / k, (b * c[:, :1] - a * d[:, :1]) / k
    g, h = (x * x).sum(1) + (y * y).sum(1), (x * x).sum(1) - (y * y).sum(1)
    r = np.sqrt(h * h + 4 * (x * y).sum(1) ** 2)
    hi, lo = np.sqrt((g + r) / 2), np.sqrt(np.maximum((g - r) / 2, 1e-12))
    m = np.sqrt(hi * lo)
    bad = ~ok | (hi / lo > most) | (m > 1.55) | (m < .64)
    return float((s * bad).sum() / max(s.sum(), 1e-12))


def true(q, but=("flames", "licks", "melt", "molten", "tapmelt", "pour", "pouredge", "claywarm", "clayrim", "filed", "seatcut", "hotbell0", "hotbell1", "hotbell2", "hotbell3", "hotbell4", "hotbell5", "bellring"), only=None):
    """Grids that swell and taper (stems, cups, bells, hoops) get their picture in true metres: parted into bands of like width, each laid flat. Shape, normals and the way the picture runs stay; the pieces remain grids, so that they can be made lighter for the distance."""
    told = 0
    for key, ps in q.p.items():
        if key[1].split("@")[0] in but:
            continue
        out, ms = [], []
        for (P, N, T, I), m in zip(ps, q.m[key]):
            if m["grid"] is None or m["only"] == "fine" or m["L"] is not None or len(I) < 6 or pulled(P, T, I) < .04:
                out.append((P, N, T, I))
                ms.append(m)
                continue
            r, c = m["grid"]
            best = None
            for turn in (False, True):
                g = lambda v: v.reshape(r, c, -1).transpose(1, 0, 2) if turn else v.reshape(r, c, -1)
                p, n, t = g(P).astype(float), g(N), g(T)
                step = np.linalg.norm(np.diff(p, axis=1), axis=2)
                ring = step.sum(1)
                way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=2).mean(1))]
                part = np.concatenate([np.zeros((1, 1)), np.cumsum(step.sum(0) / max(step.sum(), 1e-9))[None]], 1)[0]
                side = 0 if np.abs(np.diff(t[..., 0], axis=1)).sum() >= np.abs(np.diff(t[..., 1], axis=1)).sum() else 1
                new, cut = [], bands(ring)
                for a, b in zip(cut[:-1], cut[1:]):
                    q_, w = ring[a:b + 1], way[a:b + 1]
                    big = q_[q_ > .25 * q_.max()]
                    mid = math.sqrt(big.min() * big.max())
                    k = np.clip(np.sqrt(mid / np.maximum(q_, 1e-9)), .7, 1.5)
                    v = way[a] + np.r_[0, np.cumsum(np.diff(w) * (k[1:] + k[:-1]) / 2)]
                    t2 = np.zeros((b - a + 1, p.shape[1], 2))
                    t2[..., side], t2[..., 1 - side] = part[None] * mid, v[:, None]
                    t2 += t[a, 0]
                    f = faces(b - a + 1, p.shape[1])
                    e = p[a:b + 1].reshape(-1, 3)
                    z = np.cross(e[f[:, 1]] - e[f[:, 0]], e[f[:, 2]] - e[f[:, 0]])
                    nn = n[a:b + 1].reshape(-1, 3)
                    keep = np.linalg.norm(z, axis=1) > 1e-10
                    f, z = f[keep], z[keep]
                    f = np.where((np.einsum("ij,ij->i", z, nn[f].mean(1)) < 0)[:, None], f[:, ::-1], f)
                    if len(f):
                        new.append(((e.astype(np.float32), nn, t2.reshape(-1, 2).astype(np.float32), f), dict(m, grid=(b - a + 1, p.shape[1]))))
                s = sum(pulled(*x[0][::2], x[0][3]) * len(x[0][3]) for x in new) / max(1, sum(len(x[0][3]) for x in new))
                if best is None or s < best[0]:
                    best = (s, new)
            if best[0] < pulled(P, T, I):
                told += 1
                out += [x[0] for x in best[1]]
                ms += [x[1] for x in best[1]]
            else:
                out.append((P, N, T, I))
                ms.append(m)
        q.p[key], q.m[key] = out, ms
    print("laid true", told, "pieces")


def ease(q, but=("flames", "licks", "melt"), most=1.85, small=("bellows", "machinefit", "drum", "lathe", "benchlamp")):
    """No face carries its picture pulled long or out of scale: the pull of such a face is drawn in, its direction and its middle stay. Only for pieces that are no grids and for the `small` ones, which then stay whole in every step; their place in the picture of the light stays as it was."""
    told = 0
    for key, ps in q.p.items():
        if key[1].split("@")[0] in but:
            continue
        for i, ((P, N, T, I), m) in enumerate(zip(ps, q.m[key])):
            if m["grid"] is not None and not key[0].startswith(small) or m["only"] == "fine" or not len(I):
                continue
            V, U = P[I].astype(float), T[I].astype(float)
            e1, e2 = V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]
            x = unit(e1)
            n = np.cross(e1, e2)
            y = unit(np.cross(n, x))
            E = np.stack([np.stack([(e1 * x).sum(1), (e2 * x).sum(1)], -1), np.stack([(e1 * y).sum(1), (e2 * y).sum(1)], -1)], 1)
            D = np.stack([U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]], -1)
            fine = np.linalg.norm(n, axis=1) > 2e-9
            J = np.zeros_like(D)
            J[fine] = D[fine] @ np.linalg.inv(E[fine])
            A, s, B = np.linalg.svd(J)
            mid = np.sqrt(np.maximum(s[:, 0] * s[:, 1], 1e-12))
            bad = fine & ((s[:, 0] > most * s[:, 1]) | (mid > 1.5) | (mid < .66))
            if not bad.any():
                continue
            told += bad.sum()
            m["grid"] = None
            c = np.clip(np.where(s[:, 1] > .05, mid, 1), .8, 1.25)
            k = math.sqrt(most) * .97
            S = np.stack([np.clip(s[:, 0], c / k, c * k), np.clip(s[:, 1], c / k, c * k)], -1)
            K = (A * S[:, None]) @ B
            W = np.stack([np.zeros((len(I), 2)), (K @ E)[..., 0], (K @ E)[..., 1]], 1)
            W += (U.mean(1) - W.mean(1))[:, None]
            j = I[bad].reshape(-1)
            new = I.copy()
            new[bad] = len(P) + np.arange(len(j)).reshape(-1, 3)
            L = m["L"] if m["L"] is not None else T
            m["L"] = np.concatenate([L, L[j]])
            ps[i] = (np.concatenate([P, P[j]]), np.concatenate([N, N[j]]), np.concatenate([T, W[bad].reshape(-1, 2).astype(np.float32)]), new)
    print("eased", int(told), "faces")


def turned(s, name, skin, prof, at=(0, 0, 0), n=48, outward=True, **k):
    """A turned part whose sharp corners stay sharp: the profile is parted wherever it bends by more than 40 degrees."""
    q = np.asarray(prof, float)
    d = np.diff(q, axis=0)
    e = d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    cut = [0, *[i + 1 for i in range(len(e) - 1) if e[i] @ e[i + 1] < math.cos(math.radians(40))], len(q) - 1]
    whole = d[:, 1].sum() < -1e-6
    for i, j in zip(cut[:-1], cut[1:]):
        part = q[i:j + 1]
        t = Parts()
        t.only = s.only
        turned_(t, name, skin, part, at, n, outward=(((part[-1, 1] - part[0, 1]) < -1e-6) == whole) == outward, **k)
        level = skin.split("@")[0] in LEVEL and abs(part[-1, 1] - part[0, 1]) < .4 * abs(part[-1, 0] - part[0, 0])  # a face more flat than upright: its picture lies on it like on a table; skins with seams or grain keep theirs running round
        for w, ps in t.p.items():
            s.p.setdefault(w, []).extend((P, N, P[:, [0, 2]] - np.asarray(at, np.float32)[[0, 2]] if level else T, I) for P, N, T, I in ps)
            s.m.setdefault(w, []).extend(t.m[w])


def polar(az, r, y=0.0):
    a = np.radians(az)
    r, y = np.asarray(r, float), np.asarray(y, float)
    return np.stack(np.broadcast_arrays(r * np.sin(a), y + Y0, -r * np.cos(a)), -1)


def place(q, sub, az, r, turn=0.0, y=0.0, x=0.0, z=0.0):
    """Puts the parts of a local frame into the room."""
    a, t = math.radians(az), math.radians(turn)
    right, out = np.array([math.cos(a), 0, math.sin(a)]), np.array([math.sin(a), 0, -math.cos(a)])
    R = np.stack([right, [0, 1, 0], -out], 1) @ np.array([[math.cos(t), 0, math.sin(t)], [0, 1, 0], [-math.sin(t), 0, math.cos(t)]])
    c = out * r + right * x - out * z + np.array([0, Y0 + y, 0])
    for k, ps in sub.p.items():
        q.p.setdefault(k, []).extend((P @ R.T.astype(np.float32) + c.astype(np.float32), N @ R.T.astype(np.float32), T, I) for P, N, T, I in ps)
        q.m.setdefault(k, []).extend(sub.m[k])
    return lambda p: (R @ np.asarray(p, float) + c)


def grid(q, name, skin, P, N, T, **k):
    q.add(name, skin, P, N, T, faces(*np.shape(P)[:2]), **k)


def band(q, name, skin, prof, a0, a1, to, step=2.0, ref=None, v0=0.0, cap=False, **k):
    """A profile of (r, y) carried round the axis from bearing a0 to a1, every part of it flat; `to` is a point (r, y) the faces look at."""
    a = np.linspace(a0, a1, max(2, int(math.ceil((a1 - a0) / step - 1e-6)) + 1))
    v = v0
    for (r0, y0), (r1, y1) in zip(prof[:-1], prof[1:]):
        L = math.hypot(r1 - r0, y1 - y0)
        n = np.array([y1 - y0, r0 - r1]) / L
        if n @ np.array([to[0] - (r0 + r1) / 2, to[1] - (y0 + y1) / 2]) < 0:
            n = -n
        P = np.stack([polar(a, r0, y0), polar(a, r1, y1)])
        s, c = np.sin(np.radians(a)), np.cos(np.radians(a))
        N = np.broadcast_to(np.stack([n[0] * s, np.full(len(a), n[1]), -n[0] * c], -1), P.shape)
        R = ref or max((r0 + r1) / 2, .1)
        T = np.stack([np.repeat((np.radians(a) * R)[None], 2, 0), np.repeat(np.array([[v], [v + L]]), len(a), 1)], -1)
        grid(q, name, skin, P, N, T, **k)
        v += L


def plane(q, name, skin, a, u, v, nu=1, nv=1, uv0=(0, 0), **k):
    """A flat piece from corner a along u and v; it looks along u x v."""
    a, u, v = (np.asarray(x, float) for x in (a, u, v))
    s, t = np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)
    P = a + t[:, None, None] * v + s[None, :, None] * u
    N = np.broadcast_to(unit(np.cross(u, v)), P.shape)
    T = np.stack(np.meshgrid(uv0[0] + s * np.linalg.norm(u), uv0[1] + t * np.linalg.norm(v)), -1)
    grid(q, name, skin, P, N, T, **k)


def block(q, name, skin, x, y, z, b=.008, turn=0.0, at=(0, 0, 0), under=False, uv=None, top=None, taper=0.0):
    """A box with broken edges, no underside unless asked."""
    b = min(b, .45 * abs(x[1] - x[0]), .45 * abs(z[1] - z[0]), .45 * abs(y[1] - y[0]))
    hx, hz, cx, cz = (x[1] - x[0]) / 2, (z[1] - z[0]) / 2, (x[0] + x[1]) / 2, (z[0] + z[1]) / 2
    H = y[1] - y[0]

    def loop(d, e, k):
        w, h = hx * k - d, hz * k - d
        p = [(-w + e, h), (w - e, h), (w, h - e), (w, -h + e), (w - e, -h), (-w + e, -h), (-w, -h + e), (-w, h - e), (-w + e, h)]
        return np.array(p)
    n = np.array([(0, 1), (0, 1), (1, 0), (1, 0), (0, -1), (0, -1), (-1, 0), (-1, 0), (0, 1)], float)
    f = 1 - taper
    rows = [(0, b, 1, 0), (0, b, 1 + (f - 1) * (H - b) / H, H - b), (b, 0, f, H)]
    P = np.stack([np.column_stack([loop(d, e, k)[:, 0], np.full(9, h), loop(d, e, k)[:, 1]]) for d, e, k, h in rows])
    N = np.stack([np.column_stack([n[:, 0], 0 * n[:, 0], n[:, 1]])] * 2 + [np.tile([0., 1, 0], (9, 1))])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(loop(0, b, 1), axis=0), axis=1))]
    u0, v0 = uv if uv else (x[0], y[0])
    T = np.stack([np.repeat((u0 + s)[None], 3, 0), np.repeat(np.array([v0, v0 + H - b, v0 + H + .4 * b])[:, None], 9, 1)], -1)
    if "wood" in skin and H > 2 * max(hx, hz):
        T = T[..., ::-1]
    t = math.radians(turn)
    R = np.array([[math.cos(t), 0, math.sin(t)], [0, 1, 0], [-math.sin(t), 0, math.cos(t)]])
    move = lambda p: p @ R.T + np.array([cx, y[0], cz]) + np.asarray(at, float)
    grid(q, name, skin, move(P), N @ R.T, T)
    w, h = hx * f - b, hz * f - b
    for yy, up in ((H, 1), (0, -1)) if under else ((H, 1),):
        w_, h_ = (w, h) if up > 0 else (hx, hz)
        C = np.array([[(-w_, yy, h_), (w_, yy, h_)], [(-w_, yy, -h_), (w_, yy, -h_)]], float)
        grid(q, name, top or skin, move(C), np.broadcast_to(np.array([0., up, 0]), C.shape), np.stack([C[..., 0] + u0 + hx, -C[..., 2] + v0], -1))


def rod(q, name, skin, a, b, r, n=6, ends=False):
    a, b = np.asarray(a, float), np.asarray(b, float)
    r = r if hasattr(r, "__len__") else (r, r)
    d = unit(b - a)
    tube(q, name, skin, np.stack([a, b]), np.array(r, float), n, up=(0, 1, 0) if abs(d[1]) < .9 else (1, 0, 0))
    if ends:
        for p, s, rr in ((a, -1, r[0]), (b, 1, r[1])):
            disc(q, name, skin, p, d * s, rr, n)


def disc(q, name, skin, c, n, r, k=16, inner=0.0, L=None):
    n = unit(np.asarray(n, float))
    u = unit(np.cross([0, 1, 0] if abs(n[1]) < .9 else [1, 0, 0], n))
    v = np.cross(n, u)
    g = np.linspace(0, 2 * np.pi, k + 1)
    e = np.stack([np.cos(g), np.sin(g)], -1)
    T = np.stack([e * inner, e * r])
    P = np.asarray(c, float) + T[..., :1] * u + T[..., 1:] * v
    grid(q, name, skin, P, np.broadcast_to(n, P.shape), T)


def spun(q, name, skin, prof, at, axis, n=16, **k):
    """A turned part about any axis: profile of (radius, way along the axis)."""
    s = Parts()
    turned(s, name, skin, prof, n=n, **k)
    w = unit(np.asarray(axis, float))
    u = unit(np.cross(w, [0, 0, 1] if abs(w[2]) < .9 else [1, 0, 0]))
    R = np.stack([u, w, np.cross(u, w)], 1).astype(np.float32)
    for w_, ps in s.p.items():
        q.p.setdefault(w_, []).extend((P @ R.T + np.asarray(at, np.float32), N @ R.T, T, I) for P, N, T, I in ps)
        q.m.setdefault(w_, []).extend(s.m[w_])


def hoop(q, name, skin, c, R, r, n=24, m=6, axis=(0, 1, 0), a=(0, 360), flat=1.0):
    w = unit(np.asarray(axis, float))
    u = unit(np.cross(w, [0, 0, 1] if abs(w[2]) < .9 else [1, 0, 0]))
    v = np.cross(w, u)
    g = np.radians(np.linspace(a[0], a[1], n + 1))
    d = np.cos(g)[:, None] * u + np.sin(g)[:, None] * v
    tube(q, name, skin, np.asarray(c, float) + R * d, r, m, up=d, closed=abs(a[1] - a[0]) >= 359.9, flat=flat)


GOLD = (1 + 5 ** .5) / 2
ICO = unit(np.array([(-1, GOLD, 0), (1, GOLD, 0), (-1, -GOLD, 0), (1, -GOLD, 0), (0, -1, GOLD), (0, 1, GOLD), (0, -1, -GOLD), (0, 1, -GOLD), (GOLD, 0, -1), (GOLD, 0, 1), (-GOLD, 0, -1), (-GOLD, 0, 1)], float))
ICO_I = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)])


def ball2(P0=ICO, I0=ICO_I):
    P, I, key = [*P0], [], {}

    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in key:
            key[k] = len(P)
            P.append(unit(P[a] + P[b]))
        return key[k]
    for a, b, c in I0:
        d, e, f = mid(a, b), mid(b, c), mid(c, a)
        I += [(a, d, f), (d, b, e), (f, e, c), (d, e, f)]
    return np.array(P), np.array(I)


FINE, FINE_I = ball2()
FINEST, FINEST_I = ball2(FINE, FINE_I)


class Heap:
    """Many small lumps as one piece, every face laid flat in metres and on its own patch of the light."""

    def __init__(self, seed=1):
        self.rng, self.out, self.at = np.random.default_rng(seed), [], 0.0

    def lump(self, c, size, rough=.25, fine=False, spin=True, sharp=.5):
        rng = self.rng
        P, I = (FINE, FINE_I) if fine else (ICO, ICO_I)
        P = P * (1 + rng.uniform(-rough, rough, (len(P), 1)))
        if spin:
            P = P @ np.linalg.qr(rng.standard_normal((3, 3)))[0].T
        P = P * np.asarray(size, float) + np.asarray(c, float)
        self.mesh(P, I, sharp)

    def stone(self, c, size, seed, fine=2):
        """A broken lump of slag: one side run smooth, the others broken off along uneven faces."""
        from field import lumps
        rng = self.rng
        P, I = ((ICO, ICO_I), (FINE, FINE_I), (FINEST, FINEST_I))[fine]
        n = unit(rng.standard_normal((9, 3)))
        far = rng.uniform(.62, .95, 9)
        k = 1 / np.maximum((np.maximum(P @ n.T, 1e-6) / far).max(1), 1)  # what stands out over a broken face is gone
        P = P * k[:, None] * (1 + .055 * lumps(P + seed, seed, ((.9, 1.0), (.42, .8), (.22, .5))))[:, None]
        P = P @ np.linalg.qr(rng.standard_normal((3, 3)))[0].T * np.asarray(size, float) + np.asarray(c, float)
        self.mesh(P, I, .22)

    def stick(self, c, d, r, long, n=5, bent=.12):
        """A split stick of charcoal."""
        rng = self.rng
        d = unit(np.asarray(d, float))
        u = unit(np.cross(d, [0, 1, .1]))
        v = np.cross(d, u)
        g = np.linspace(0, 2 * np.pi, n, endpoint=False) + rng.uniform(0, 6)
        ring = lambda k, s: np.asarray(c, float) + d * k + s * r * (1 + rng.uniform(-.25, .25, (n, 1))) * (np.cos(g)[:, None] * u + np.sin(g)[:, None] * v)
        P = np.concatenate([ring(-long / 2, .85), ring(long / 2, .9)])
        I = [(i, (i + 1) % n, n + (i + 1) % n) for i in range(n)] + [(i, n + (i + 1) % n, n + i) for i in range(n)] + [(0, i + 1, i) for i in range(1, n - 1)] + [(n, n + i, n + i + 1) for i in range(1, n - 1)]
        self.mesh(P, np.array(I), .85)

    def mesh(self, P, I, sharp=.5):
        g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
        flip = np.einsum("ij,ij->i", g, P[I].mean(1) - P.mean(0)) < 0
        I = np.where(flip[:, None], I[:, ::-1], I)
        g = np.where(flip[:, None], -g, g)
        n = np.zeros_like(P)
        for k in range(3):
            np.add.at(n, I[:, k], g)
        n, g = unit(n), unit(g)
        Q = P[I]
        N = unit(n[I] * (1 - sharp) + g[:, None] * sharp)
        axis = np.abs(g).argmax(1)
        i, j = np.array([2, 0, 0])[axis], np.array([1, 2, 1])[axis]
        r = np.arange(len(I))
        T = np.stack([Q[r, :, i], Q[r, :, j]], -1)
        side = axis * 2 + (g[r, axis] > 0)
        span = np.ptp(P, axis=0).max() + .01
        L = T - np.stack([P.min(0)[i], P.min(0)[j]], -1)[:, None] + np.stack([side * span + self.at, 0 * side], -1)[:, None]
        self.at += 6 * span
        self.out.append((Q, N, T, L, span))

    def give(self, q, name, skin, wide=None, only=None):
        if not self.out:
            return
        total = sum(6 * s[4] for s in self.out)
        wide = wide or math.sqrt(total * max(s[4] for s in self.out)) * 1.05
        x = y = tall = 0.0
        L = []
        start = 0.0
        for Q, N, T, l, span in self.out:
            w = 6 * span
            if x + w > wide and x:
                x, y, tall = 0.0, y + tall, 0.0
            L.append(l + [x - start, y])
            start += w
            x, tall = x + w, max(tall, span)
        cat = lambda k: np.concatenate([s[k].reshape(-1, s[k].shape[-1]) for s in self.out])
        P = cat(0)
        q.add(name, skin, P, cat(1), cat(2), np.arange(len(P)).reshape(-1, 3), L=np.concatenate([v.reshape(-1, 2) for v in L]), only=only)


class Bars:
    """Many straight bars, top and two flanks, as one piece."""

    def __init__(self):
        self.P, self.N, self.T, self.L = [], [], [], []
        self.n = 0

    def bar(self, a, b, wide, deep):
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = unit(b - a)
        s = unit(np.cross([0, 1, 0], d)) * wide / 2
        down = np.array([0, -deep, 0])
        l = np.linalg.norm(b - a)
        u, v = (self.n % 40) * (l + .03), (self.n // 40) * (2 * deep + wide + .03)
        t = 0
        for p, w, h, n in ((s + down, -down, deep, unit(s)), (s, -2 * s, wide, np.array([0., 1, 0])), (-s, down, deep, -unit(s))):
            self.P += [a + p, b + p, b + p + w, a + p, b + p + w, a + p + w]
            self.N += [n] * 6
            e = [(0, t), (l, t), (l, t + h), (0, t), (l, t + h), (0, t + h)]
            self.T += e
            self.L += [(u + x, v + y) for x, y in e]
            t += h
        self.n += 1

    def give(self, q, name, skin, far=None):
        P = np.array(self.P)
        q.add(name, skin, P, np.array(self.N), np.array(self.T), np.arange(len(P)).reshape(-1, 3), L=np.array(self.L), chart=name)
        if far:  # and one flat strip with the bars painted on it, for where a bar is thinner than a point of the screen: a picture averages itself, thin shapes flicker
            self.strip(q, *far, name, 4, "middle")
            self.strip(q, *far, name, 16, "far")

    def strip(self, q, name, skin, chart, every, only):
        top = np.array(self.P).reshape(-1, 18, 3)[:, 6:12]  # the six corners of each bar's upper face: a, b, b', a, b', a'
        a, b = (top[:, 0] + top[:, 5]) / 2, (top[:, 1] + top[:, 2]) / 2
        at = np.array(self.L).reshape(-1, 18, 2)[:, 6:12].mean(1)
        P, T, L = [], [], []
        i = 0
        while i < len(a) - 1:
            way = (a[i + 1] + b[i + 1] - a[i] - b[i]) / 2
            step = np.linalg.norm(way)
            k = i
            while step < .13 and k + 1 < len(a) and k - i < every and np.linalg.norm((a[k + 1] + b[k + 1] - a[k] - b[k]) / 2) < .13:
                k += 1
            if k == i:
                i += 1
                continue
            v = np.linalg.norm(b[i] - a[i])
            P += [a[i], b[i], b[k], a[i], b[k], a[k]]
            T += [(0, 0), (0, v), (k - i, v), (0, 0), (k - i, v), (k - i, 0)]
            L += [at[i], at[i], at[k], at[i], at[k], at[k]]
            i = k
        P, T = np.array(P), np.array(T, float) * [.1, 1]
        q.add(name, skin, P, np.broadcast_to([0., 1, 0], P.shape), T, np.arange(len(P)).reshape(-1, 3), L=np.array(L), chart=chart, only=only)
