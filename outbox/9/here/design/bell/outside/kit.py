import math

import numpy as np

pi = math.pi
span = np.linspace
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


class Shape:
    def __init__(self):
        self.p, self.q, self.t, self.k, self.e, self.h, self.n = [], [], [], [], [], [], 0

    def grid(self, P, U=None, V=None, E=0.0, H=0.0, K=None, wrap=False, flip=False):
        P = np.asarray(P, float)
        nr, nc = P.shape[:2]
        cols = nc if wrap else nc - 1
        r, c = np.meshgrid(np.arange(nr - 1), np.arange(cols), indexing="ij")
        a, b = r * nc + c, r * nc + (c + 1) % nc
        d, e = a + nc, b + nc
        order = (a, b, e, d) if flip else (a, d, e, b)
        self.q.append(np.stack(order, -1).reshape(-1, 4) + self.n)
        full = lambda v: np.broadcast_to(np.asarray(v, float), (nr, nc))
        self.p.append(P.reshape(-1, 3)); self.e.append(full(E).ravel()); self.h.append(full(H).ravel())
        self.n += nr * nc

        def corners(U, V):
            U, V = (np.broadcast_to(np.asarray(x, float), (nr, cols + 1)) for x in (U, V))
            at = lambda i, j: np.stack([U[i, j], V[i, j]], -1)
            f = (at(r, c), at(r, c + 1), at(r + 1, c + 1), at(r + 1, c)) if flip else (at(r, c), at(r + 1, c), at(r + 1, c + 1), at(r, c + 1))
            return np.stack(f, -2).reshape(-1, 4, 2)
        if U is None:
            U, V = np.arange(cols + 1)[None] / cols, np.arange(nr)[:, None] / (nr - 1)
        self.t.append(corners(U, V))
        self.k.append(corners(*K) if K is not None else np.zeros((len(self.q[-1]), 4, 2)))
        return self

    def join(self, o, M=None):
        P = np.concatenate(o.p)
        if M is not None:
            P = P @ M[:3, :3].T + M[:3, 3]
        self.p.append(P); self.q.append(np.concatenate(o.q) + self.n); self.t += o.t; self.k += o.k; self.e += o.e; self.h += o.h
        self.n += len(P)
        return self

    def arrays(self):
        c = np.concatenate
        return dict(P=c(self.p).astype(np.float32), Q=c(self.q).astype(np.int32), T=c(self.t).astype(np.float32), K=c(self.k).astype(np.float32), E=c(self.e).astype(np.float32), H=c(self.h).astype(np.float32))

    def faces(self):
        return sum(len(q) for q in self.q)


class Curve:
    def __init__(self, rows):
        self.x = np.asarray(rows, float)
        self.s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(self.x, axis=0), axis=1))]
        self.total = self.s[-1]

    def at(self, s):
        return np.interp(s, self.s, self.x[:, 0]), np.interp(s, self.s, self.x[:, 1])

    def of(self, y):
        return np.interp(y, self.x[:, 1], self.s)

    def tan(self, s, h=.12):
        a, b = self.at(np.asarray(s) - h), self.at(np.asarray(s) + h)
        d = np.stack([b[0] - a[0], b[1] - a[1]], -1)
        return d / np.linalg.norm(d, axis=-1, keepdims=True)

    def seat(self, az, s, off=0.0, size=1.0, turn=0.0, lean=0.0):
        az, s = np.broadcast_arrays(np.asarray(az, float), np.asarray(s, float))
        az, s = az.ravel(), s.ravel()
        a = np.radians(az)
        r, y = self.at(s)
        d = self.tan(s)
        er = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
        ey = np.array([0, 1.0, 0])
        t = d[:, :1] * er + d[:, 1:] * ey
        n = d[:, 1:] * er - d[:, :1] * ey
        if lean:
            c, q = math.cos(lean), math.sin(lean)
            t, n = t * c + n * q, n * c - t * q
        x = np.cross(t, n)
        if turn:
            c, q = math.cos(turn), math.sin(turn)
            x, t = x * c + t * q, t * c - x * q
        p = r[:, None] * er + y[:, None] * ey + n * np.broadcast_to(np.asarray(off, float), a.shape)[:, None]
        k = np.asarray(size, float)
        k = np.broadcast_to(k[:, None] if k.ndim == 1 and len(k) == len(a) and len(k) != 3 else k, (len(a), 3))
        return np.stack([x * k[:, :1], t * k[:, 1:2], n * k[:, 2:], p], -1)


def lathe(o, rows, n=96, u0=None, E=0.0, H=0.0, centre=(0, 0, 0), a0=0.0, a1=360.0, flip=False, K=None, lobes=None):
    rows = np.asarray(rows, float)
    full = abs(a1 - a0 - 360) < 1e-9
    az = np.radians(span(a0, a1, n + 1))
    use = az[:-1] if full else az
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(rows, axis=0), axis=1))]
    r = rows[:, :1] * (np.ones(len(use))[None] if lobes is None else lobes(use)[None])
    P = np.stack([r * np.sin(use) + centre[0], np.repeat(rows[:, 1:2], len(use), 1) + centre[1], -r * np.cos(use) + centre[2]], -1)
    R = rows[:, 0].max() if u0 is None else u0
    c = lambda v: v if np.ndim(v) == 0 else np.asarray(v, float)[:, None]
    return o.grid(P, -az[None] * R, s[:, None], c(E), c(H), K, wrap=full, flip=flip)


def half_round(r, y, w, h, tr, ty, n=9):
    a = span(-pi / 2, pi / 2, n)
    nr, ny = ty, -tr
    return [(r + tr * w / 2 * math.sin(q) + nr * (h * math.cos(q) - .05), y + ty * w / 2 * math.sin(q) + ny * (h * math.cos(q) - .05)) for q in a]


def tube(o, path, radius=.05, sides=6, closed=False, E=.6, H=0.0, squash=1.0, up=(0, 1, 0)):
    P = np.asarray(path, float)
    d = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0)
    d = unit(d)
    u = np.asarray(up, float)
    x = np.cross(d, u)
    bad = np.linalg.norm(x, axis=1) < 1e-3
    if bad.any():
        x[bad] = np.cross(d[bad], [1.0, 0, 0])
    x = unit(x)
    z = np.cross(x, d)
    a = np.arange(sides) * 2 * pi / sides
    R = np.broadcast_to(np.asarray(radius, float), (len(P),))[:, None, None]
    G = P[:, None] + R * (np.cos(a)[None, :, None] * x[:, None] * squash + np.sin(a)[None, :, None] * z[:, None])
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    if closed:
        G, L = np.concatenate([G, G[:1]]), np.r_[L, L[-1] + np.linalg.norm(P[0] - P[-1])]
        E = np.r_[E, E[0]] if np.ndim(E) else E
    rr = float(np.mean(R))
    return o.grid(G, (np.arange(sides + 1) * 2 * pi / sides * rr)[None], L[:, None], np.asarray(E, float)[:, None] if np.ndim(E) else E, H, wrap=True)


def box(o, c, half, axes=None, E=.0, H=0.0, bevel=0.0):
    c, h = np.asarray(c, float), np.asarray(half, float)
    A = np.eye(3) if axes is None else np.asarray(axes, float)
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3
        for s in (-1, 1):
            P = np.array([[c + A[i] * s * h[i] + A[j] * u * (h[j] - bevel) + A[k] * v * (h[k] - bevel) for u in (-1, 1)] for v in (-1, 1)])
            o.grid(P, np.array([[-1, 1]]) * h[j], np.array([[-1], [1]]) * h[k], E, H, flip=s > 0)
            if bevel and i < 2:
                pass
    return o


def sphere(o, r=1.0, n=14, m=9, c=(0, 0, 0), squash=1.0, E=.55, H=0.0):
    t = span(-pi / 2 + .02, pi / 2 - .02, m)
    return lathe(o, np.stack([r * np.cos(t), r * squash * np.sin(t)], 1), n, centre=c, E=E + .35 * np.sin(t), H=H)


def star_floor(o, C, outline, high, low, taper=1.0, rings=6, E=0.0, H=0.0):
    q = np.asarray(outline, float)
    c = np.asarray(C, float)
    k = span(.02, 1, rings + 1)
    f = lambda s, y: np.stack([c[0] + s[:, None] * (q[:, 0] - c[0])[None], np.broadcast_to(np.asarray(y, float)[:, None], (len(s), len(q))), c[1] + s[:, None] * (q[:, 1] - c[1])[None]], -1)
    P = f(k, np.full(len(k), high))
    close = lambda P: np.concatenate([P[..., 0], P[:, :1, 0]], 1)
    closez = lambda P: np.concatenate([P[..., 2], P[:, :1, 2]], 1)
    o.grid(P, close(P), closez(P), E, H, wrap=True)
    s = np.array([1, 1, taper, .02])
    y = np.array([high, high - (high - low) * .4, low, low - .15])
    P = f(s, y)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.concatenate([q, q[:1]]), axis=0), axis=1))]
    o.grid(P, L[None], (s * 3 + y)[:, None], E, H, wrap=True)
    return o


def arch(a, hs, ht, n=22, cusp=0.0):
    t = span(0, 1, n)
    x = a * (1 - t ** 1.9) ** .72
    y = hs + (ht - hs) * (1 - (1 - t) ** 1.5 * (1 - .12 * np.sin(pi * t)))
    if cusp:
        x = x - cusp * a * np.abs(np.sin(t * 3 * pi)) * (1 - t)
    left = np.stack([-x, y], 1)
    side = np.stack([np.full(4, -a), span(0, hs, 5)[:-1]], 1)
    half = np.vstack([side, left])
    half[-1, 0] = 0
    return np.vstack([half, (half * [-1, 1])[::-1][1:]])


def framed(o, line, section, E=None, H=None):
    q = np.asarray(line, float)
    d = np.gradient(q, axis=0)
    n = unit(np.stack([-d[:, 1], d[:, 0]], 1))
    P = np.stack([np.stack([q[:, 0] + n[:, 0] * w, q[:, 1] + n[:, 1] * w, np.full(len(q), z)], -1) for w, z in section])
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.asarray(section, float), axis=0), axis=1))]
    c = lambda x: 0.0 if x is None else np.asarray(x, float)[:, None]
    return o.grid(P, L[None], v[:, None], c(E), c(H), flip=True)


def pane(o, line, z, E=0.0):
    q = np.asarray(line, float)
    m = len(q) // 2
    a, b = q[:m + 1], q[::-1][:m + 1]
    P = np.stack([np.stack([(1 - t) * a[:, 0] + t * b[:, 0], a[:, 1], np.full(m + 1, z)], -1) for t in (0, .25, .5, .75, 1)], 1)
    return o.grid(P, P[..., 0], P[..., 1], E, 0, flip=True)


def petal(w=1.0, l=1.7, h=.26, nu=9, nv=16, curl=.20, rib=.05, rim=.055, sink=.12):
    o = Shape()
    u = np.r_[-1, span(-1, 1, 2 * nu + 1), 1]
    v = span(0, 1, nv + 1) ** .92
    f = w / 2 * (.80 + .24 * np.sin(pi * np.minimum(v / .8, 1))) * np.maximum(1 - v ** 3.4, 0) ** .66
    f = f * (1 - .25 * smooth(.80, 1, v) * (1 - v))
    f[-1] = .004
    au = np.abs(u)[None]
    dome = h * (1 - au ** 2.4) * (.40 + .60 * np.sin(pi * np.clip(v * .80 + .16, 0, 1)))[:, None]
    fade = np.clip(f / (w * .25), 0, 1)[:, None]
    lip = rim * np.exp(-((1 - au) / .10) ** 2) * fade
    ditch = -rim * .7 * np.exp(-((.76 - au) / .10) ** 2) * fade
    mid = rib * np.exp(-(au / .07) ** 2) * (1 - v[:, None] ** 3)
    z = dome + lip + ditch + mid + curl * v[:, None] ** 3.2
    z[:, 0] = z[:, -1] = -sink
    P = np.stack([u[None] * f[:, None], np.repeat(v[:, None] * l, len(u), 1), z], -1)
    E = np.clip(np.exp(-((1 - au) / .13) ** 2) + .8 * np.exp(-(au / .08) ** 2) + .55 * smooth(.72, 1, v)[:, None] + .25 * (1 - au ** 2), 0, 1)
    H = np.clip(np.exp(-((.76 - au) / .13) ** 2) * .8 + .9 * (1 - smooth(0, .28, v))[:, None], 0, 1)
    E[:, 0] = E[:, -1] = 0
    H[:, 0] = H[:, -1] = 1
    return o.grid(P, P[..., 0], P[..., 1], E, H, flip=True)


def rosette(o, r=1.0, k=16, high=.30):
    n = k * 8
    a = np.arange(n) * 2 * pi / n
    lob = np.abs(np.sin(a * k / 2)) ** .6
    rows = [(1.0, -.12, 1, .9, .2), (1.0, .06, 1, .4, .9), (.93, .12, 1, 0, .8), (.72, .13, 1, .5, .3), (.56, .05, .6, 1, 0), (.52, .05, 0, 1, 0), (.50, .16, 0, .1, .9), (.42, .20, 0, .2, .6), (.36, .10, 0, .9, 0), (.32, .10, 0, .9, 0), (.29, .22, 0, 0, .9), (.18, .30, 0, 0, .8), (.02, .33, 0, 0, .7)]
    P = np.stack([np.stack([r * q * (1 - .17 * g * (1 - lob)) * np.sin(a), r * q * (1 - .17 * g * (1 - lob)) * np.cos(a), np.full(n, z * high / .30 * r) - g * .10 * r * (1 - lob)], -1) for q, z, g, _, _ in rows])
    E, H = np.array([q[4] for q in rows])[:, None], np.array([q[3] for q in rows])[:, None]
    u = np.r_[a, 2 * pi][None] * r
    return o.grid(P, u, np.array([q[0] for q in rows])[:, None] * r, E, H, wrap=True)


def small_bell(o, w=.5, h=.6, n=14, clapper=True):
    rows = [(.30, -.02), (.50, 0), (.52, .05), (.44, .14), (.35, .32), (.31, .60), (.26, .80), (.14, .93), (.05, .98), (.05, 1.08), (.01, 1.10)]
    e = [.2, 1, 1, .4, .3, .3, .5, .6, .6, .6, .5]
    lathe(o, [(a * w * 2, b * h) for a, b in rows], n, E=e)
    if clapper:
        sphere(o, .11 * w * 2, 8, 6, (0, -.08 * h, 0))
    return o


def pipal(o, w=.5, h=.8, n=14):
    t = span(0, 1, n + 1)
    f = w / 2 * np.sin(pi * np.minimum(1, t * 1.02) ** .60) ** .85 * (1 - t) ** .35 + .004
    u = span(-1, 1, 9)
    P = np.stack([u[None] * f[:, None], np.repeat(-t[:, None] * h, 9, 1), .10 * w * (1 - np.abs(u)[None] ** 2) * np.sin(pi * t)[:, None]], -1)
    return o.grid(P, P[..., 0], P[..., 1], .7, 0)


def rows_of(o, matrices):
    out = Shape()
    for m in matrices:
        out.join(o, m)
    return out


def orient(p, ahead, up=(0, 1, 0), size=1.0):
    p, f, u = (np.atleast_2d(np.asarray(v, float)) for v in (p, ahead, up))
    f = unit(np.broadcast_to(f, p.shape))
    x = unit(np.cross(np.broadcast_to(u, p.shape), f))
    y = np.cross(f, x)
    return np.stack([x * size, y * size, f * size, p], -1)


def surface_nets(D, lo, step):
    s = D < 0
    nx, ny, nz = D.shape
    cells = np.zeros((nx - 1, ny - 1, nz - 1), int)
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1):
                cells += s[i:nx - 1 + i, j:ny - 1 + j, k:nz - 1 + k]
    on = (cells > 0) & (cells < 8)
    ids = np.full(on.shape, -1)
    c = np.argwhere(on)
    ids[tuple(c.T)] = np.arange(len(c))
    acc, cnt = np.zeros((len(c), 3)), np.zeros(len(c))
    for axis in range(3):
        for a in (0, 1):
            for b in (0, 1):
                d0 = np.insert(np.array([a, b]), axis, 0)
                p0 = c + d0
                p1 = p0 + np.eye(3, dtype=int)[axis]
                v0, v1 = D[tuple(p0.T)], D[tuple(p1.T)]
                m = (v0 < 0) != (v1 < 0)
                t = np.where(m, v0 / np.where(v0 == v1, 1, v0 - v1), 0)
                acc[m] += p0[m] + np.eye(3)[axis] * t[m, None]
                cnt[m] += 1
    P = acc / cnt[:, None] * step + lo
    Q = []
    for axis in range(3):
        e = np.eye(3, dtype=int)
        u, v = e[(axis + 1) % 3], e[(axis + 2) % 3]
        g = np.argwhere(np.ones(tuple(np.array(D.shape) - e[axis] - (u + v) * 2), bool)) + u + v
        a, b = s[tuple(g.T)], s[tuple((g + e[axis]).T)]
        g, a = g[a != b], a[a != b]
        f = np.stack([ids[tuple((g - u - v).T)], ids[tuple((g - v).T)], ids[tuple(g.T)], ids[tuple((g - u).T)]], 1)
        f[~a] = f[~a][:, ::-1]
        Q.append(f)
    return P, np.concatenate(Q)
