"""Cushions of handwoven cotton: the filled shape with the puckers along its seams, as points over the flat cloth, and its skins.

A cushion's mesh is a coarse net over this shape; what lies between its points stands in the skin's relief, so fold, weave and mesh belong together.
python sewn.py draws them into renders/."""
import math

import numpy as np

TAU = 2 * math.pi
# flat cloth in metres, height it was drawn at
FORMS = {"small": (.36, .36, .10), "mid": (.52, .52, .115), "long": (.90, .60, .115), "pad": (3.24, .86, .085)}
LINES = np.array([0, .030, .075, .15, .25, .38, .5])


def noise(s, wave, seed, length):
    """A smooth random line that closes after `length`, with waves about this long; sharp in the valleys, round on the ridges."""
    rng = np.random.default_rng(seed)
    n = max(3, int(round(length / wave)))
    k = np.arange(max(1, n // 2), n * 3 // 2 + 1)
    a, b = rng.normal(0, 1, len(k)), rng.uniform(0, TAU, len(k))
    t = np.arange(4096) / 4096
    v = (a[:, None] * np.sin(k[:, None] * TAU * t + b[:, None])).sum(0) / math.sqrt((a ** 2).sum() / 2)
    v = np.interp(np.asarray(s) / length % 1, np.r_[t, 1], np.r_[v, v[0]]).astype(np.float32)
    return 1.1 - 1.4 * np.sqrt(v * v + .03)


def puckers(s, d, seed, length, deep=1.0):
    """Folds that run in from a seam: many short ones at the seam, few long ones farther in. s along the seam, d away from it."""
    out = np.zeros(np.broadcast(s, d).shape, np.float32)
    for i, (wave, reach, tall) in enumerate(((.013, .013, .0011), (.026, .030, .0024), (.055, .070, .0036))):
        lean = s + d * (.35 * np.sin(s / length * TAU * 3 + i) + .15 * np.sin(s / length * TAU * 7 + 2 * i))
        some = np.clip(.62 + .55 * noise(s + .1 * i, .31, seed * 10 + 5 + i, length), .15, 1.15)  # nowhere as many as everywhere
        out += tall * some * noise(lean, wave, seed * 10 + i, length) * np.exp(-(d / reach) ** 1.3) * np.clip(d / (reach * .10), 0, 1)
    return out * deep


def profile(name, axis, t, under):
    """Half a section through the middle of a cushion: its two powers and the height over t, from the middle (0) to the seam (1)."""
    W, D, h = FORMS[name]
    p = (26 if axis == 0 else 5) if name == "pad" else 2.8 * (W / D if axis == 0 else 1)
    k = 1 - t ** p
    return h * .46 * np.minimum(1, k * 2.2) ** .45 if under else h * .54 * k ** (.40 if name != "pad" else .34)


ROLLED = {}


def rolled(name, axis, under):
    """The cloth is not stretched: (length of half a section over the cloth, its share from the middle, where that lies). Cloth and shape are matched by it."""
    if (name, axis, under) not in ROLLED:
        t = 1 - np.linspace(1, 0, 4001) ** 3
        y = profile(name, axis, t, under)
        s = np.r_[0, np.cumsum(np.hypot(np.diff(t) * FORMS[name][axis] / 2, np.diff(y)))]
        ROLLED[name, axis, under] = s[-1], s / s[-1], t
    return ROLLED[name, axis, under]


def cloth(name, under=False):
    """The flat size of one piece of the cloth, in metres."""
    return tuple(2 * rolled(name, i, under)[0] for i in (0, 1))


def shape(name, u, v, under=False, folds=True):
    """Points of the filled cushion over the flat cloth; u, v from 0 to 1 along its two sides."""
    W, D, h = FORMS[name]
    Wc, Dc = cloth(name, under)
    a, b = np.asarray(2 * u - 1, np.float32), np.asarray(2 * v - 1, np.float32)
    ca, cb = a, b  # on the cloth; a, b from here on in the shape
    a, b = (np.sign(q) * np.interp(np.abs(q), *rolled(name, i, under)[1:]).astype(np.float32) for i, q in enumerate((a, b)))
    turned = 1.0
    ca, cb = ca * (np.where(a < 0, -1, 1) if name == "pad" else 1), cb * (np.where(a < 0, -1, 1) if name == "pad" else 1)
    if name == "pad":  # sewn from two pieces: one half is the other, turned half round
        turned = np.where(a < 0, -1.0, 1.0).astype(np.float32)
        a, b = a * turned, b * turned
    pa = 26 if name == "pad" else 2.8 * (W / D)
    pb = 5 if name == "pad" else 2.8
    t = np.clip((1 - np.abs(a) ** pa) * (1 - np.abs(b) ** pb), 0, 1)
    seam = h * (.46 - .10 * (np.abs(a) * np.abs(b)) ** 3)
    if under:
        y = seam * (1 - np.minimum(1, t * 2.2) ** .45)
    else:
        y = seam + (h - seam) * t ** (.40 if name != "pad" else .34)
    ina, inb = (.050 * D / W, .055) if name != "pad" else (.010, .030)
    x = W / 2 * a * (1 - ina * (1 - b * b) * a * a)
    z = D / 2 * b * (1 - inb * (1 - np.abs(a) ** (2 if name != "pad" else 12)) * b * b)
    if folds:
        da, db = (1 - np.abs(ca)) * Wc / 2, (1 - np.abs(cb)) * Dc / 2
        L = 2 * (W + D)
        seed = list(FORMS).index(name) + 3 + 40 * under
        X, Z = W / 2 * (a + 1), D / 2 * (b + 1)
        deep = .8 if name == "small" else 1.0
        near = lambda d, o: np.clip((o - d) / .03 + .5, 0, 1)  # each side's folds end where the next side is nearer
        f = np.zeros(a.shape, np.float32)
        for k, (s, d, o, on) in enumerate(((X, db, da, b > 0), (X + W + D, db, da, b <= 0), (Z + W, da, db, a > 0), (Z + 2 * W + D, da, db, a <= 0))):
            if name == "pad" and k == 3:  # the seam in the middle, where the halves meet: level there
                s, d = np.abs(Z - D / 2) + W, W / 2 * np.abs(a)
                on, o = True, db
                f += puckers(s, d, seed + 5, L, .55) * near(d, o) - .012 * np.exp(-(d / .012) ** 1.2)
                continue
            f += puckers(s, d, seed + k, L, deep) * near(d, o) * on
        # slack that the weight above draws out of the cloth
        r, an = np.hypot(x, z), np.arctan2(z, x)
        if name != "pad":
            f += .0008 * noise(an + r * .6, .9, seed + 9, TAU) * np.exp(-((r - .30 * D) / (.13 * D)) ** 2)
        else:
            for i in range(5):
                for e in (-1, 1):
                    dx, dz = X - W / 2 - (.17 + i * .32), Z - D / 2 - e * .20
                    r, an = np.hypot(dx, dz), np.arctan2(dz, dx)
                    f += -.026 * np.exp(-(r / .030) ** .85) + .0040 * noise(an + i, .62, seed + 20 + i * 2 + e, TAU) * np.exp(-r / .055) * np.clip(r / .02, 0, 1)
            f += .0016 * noise(Z + .06 * np.sin(X * 4.1), .19, seed + 8, D * 2) * (.5 + .5 * np.sin(X * 7.3 + 2 * np.sin(X * 2.9)))
        up = np.clip(t * 6, 0, 1) if not under else -np.clip(t * 6, 0, 1)
        edge = 1 - np.abs(up)
        y = y + f * up
        # the seam itself runs in small waves
        y = y + .0022 * noise(np.where(db < da, X, Z + W), .05, list(FORMS).index(name) + 10, L) * np.exp(-np.minimum(da, db) / .012)
    y = np.maximum(y, 0)
    return np.stack([x * turned, y, z * turned], -1).astype(np.float32)


def lines(name):
    """Where the coarse net has its threads, from 0 to 1 along both sides."""
    e = np.r_[LINES, 1 - LINES[-2::-1]]
    if name == "pad":
        W, D, _ = FORMS[name]
        q = np.r_[0, .020, .055, .12]
        half = np.r_[q, .245, .37, .49, .61, .73, .84, .93, .985, 1.0] * (W / 2)
        a = np.r_[half, W - half[-2::-1]] / W
        return a, np.array([0, .032, .085, .17, .30, .5, .70, .83, .915, .968, 1.0])
    return e, e


unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def normals(name, u, v, under=False, folds=False):
    e = 2e-3
    U, V = np.meshgrid(u, v, indexing="ij")
    c = lambda q: np.clip(q, 0, 1)
    f = lambda a, b: shape(name, c(a), c(b), under, folds)
    N = np.cross(f(U, V + e) - f(U, V - e), f(U + e, V) - f(U - e, V))
    return unit(N) * (-1 if under else 1)


def net(name, under=False, coarse=False):
    """The coarse mesh: points, normals, cloth coordinates in metres, faces. The underside only where it can be seen, along its edge."""
    u, v = lines(name)
    if coarse:  # for swings that nobody comes near: every second thread, the seam's own kept
        thin = lambda q: q[sorted({0, 2, len(q) // 2, len(q) - 3, len(q) - 1, *range(4, len(q) - 4, 2)})]
        u, v = thin(u), thin(v)
    U, V = np.meshgrid(u, v, indexing="ij")
    P, N = shape(name, U, V, under), normals(name, u, v, under)
    out = np.stack([np.sign(U - .5) * (np.minimum(U, 1 - U) < 1e-6), 0 * U, np.sign(V - .5) * (np.minimum(V, 1 - V) < 1e-6)], -1)
    rim = np.abs(out).sum(-1) > 0
    if under:  # one seam for both pieces
        P[rim] = shape(name, U, V)[rim]
    N[rim] = unit(out[rim] + [0, .15 if not under else -.15, 0])
    n, m = len(u), len(v)
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing="ij")
    if under:
        b = 1  # what lies further in rests on something
        on = (np.minimum(i, n - 2 - i) < b) | (np.minimum(j, m - 2 - j) < b)
        i, j = i[on], j[on]
    i, j = i.ravel(), j.ravel()
    a, b, c, d = i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j
    F = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
    W, D = cloth(name, under)
    k, F2 = np.unique(F, return_inverse=True)
    return P.reshape(-1, 3)[k], N.reshape(-1, 3)[k], np.stack([U * W, V * D], -1).reshape(-1, 2)[k], F2.reshape(-1, 3)


def between(A, u, x):
    """Values on the net's threads, straight between them."""
    i = np.clip(np.searchsorted(u, x, "right") - 1, 0, len(u) - 2)
    t = ((x - u[i]) / (u[i + 1] - u[i])).astype(np.float32)
    return A[i] * (1 - t).reshape(-1, *[1] * (A.ndim - 1)) + A[i + 1] * t.reshape(-1, *[1] * (A.ndim - 1))


def relief(name, nu, nv):
    """(slope along u and v, hollows from 0 to 1, ridges) of the true shape against the coarse net, for a picture of nv rows and nu columns."""
    from scipy.ndimage import gaussian_filter
    W, D = cloth(name)
    x, y = (np.arange(nu) + .5) / nu, (np.arange(nv) + .5) / nv
    U, V = np.meshgrid(x, y)
    P = shape(name, U, V)
    du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
    hi = unit(np.cross(dv, du))
    u, v = lines(name)
    q, _, _, _ = net(name)
    P0, N0 = shape(name, *np.meshgrid(u, v, indexing="ij")), None
    m = net(name)
    N0 = m[1].reshape(len(u), len(v), 3)
    flat = lambda A: between(np.moveaxis(between(A, u, x), 1, 0), v, y)
    n, p = unit(flat(N0)), flat(P0)
    tu = np.gradient(p, axis=1)
    tu = unit(tu - n * (tu * n).sum(-1, keepdims=True))
    tv = np.cross(tu, n)
    tv *= np.sign((tv * np.gradient(p, axis=0)).sum(-1, keepdims=True))
    k = np.maximum((hi * n).sum(-1), .35)
    slope = np.stack([-(hi * tu).sum(-1) / k, -(hi * tv).sum(-1) / k], -1)
    H = ((P - shape(name, U, V, folds=False)) * n).sum(-1)  # the folds alone
    px = W / nu
    d = gaussian_filter(H, .006 / px) - H
    return np.clip(slope, -1.3, 1.3).astype(np.float32), np.clip(d / .0016, 0, 1).astype(np.float32), np.clip(-d / .0014, 0, 1).astype(np.float32)


if __name__ == "__main__":
    from PIL import Image
    from lib import HERE
    rows = []
    for k in FORMS:
        W, D = cloth(k)
        s, hollow, ridge = relief(k, int(W * 600), int(D * 600))
        x, y = np.meshgrid((np.arange(s.shape[1]) + .5) / s.shape[1], (np.arange(s.shape[0]) + .5) / s.shape[0])
        P = shape(k, x, y)
        N = unit(np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)))
        a = np.clip(N @ unit(np.array([-.6, .5, .6])), 0, 1) * (1 - .5 * hollow)
        Image.fromarray((30 + 220 * a).astype(np.uint8)).save(HERE / "renders" / f"sewn-{k}.png")
        print(k, a.shape, len(net(k)[3]), len(net(k, True)[3]))
