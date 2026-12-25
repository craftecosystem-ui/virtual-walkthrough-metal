import numpy as np
from scipy.optimize import brentq
from scipy.special import ive, jv, kve, yv

NU, R1 = .34, 4.41
A0 = 1.602 / R1


def radial(n, k, r):
    x = k * np.asarray(r, float)
    e, f = np.exp(x - k), np.exp(-(x - k * A0))
    return np.array([jv(n, x), yv(n, x), ive(n, x) * e, kve(n, x) * f]), np.array([.5 * (jv(n - 1, x) - jv(n + 1, x)), .5 * (yv(n - 1, x) - yv(n + 1, x)), .5 * (ive(n - 1, x) + ive(n + 1, x)) * e, -.5 * (kve(n - 1, x) + kve(n + 1, x)) * f])


def held(n, k):
    w, wp = radial(n, k, A0)
    v, vp = radial(n, k, 1.0)
    s = np.array([-1, -1, 1, 1.0])
    bend = s * v - (1 - NU) * (vp / k - n * n * v / k ** 2)
    shear = s * vp - (1 - NU) * n * n / k ** 2 * (vp - v / k)
    a = np.array([w, wp, bend, shear])
    return a / np.abs(a).max(1, keepdims=True)


def modes(n, top=46.0):
    ks = np.linspace(2.5, top, 2400)
    d = np.array([np.linalg.det(held(n, k)) for k in ks])
    r, out = np.linspace(A0, 1, 700), []
    for i in np.nonzero(d[1:] * d[:-1] < 0)[0]:
        k = brentq(lambda q: np.linalg.det(held(n, q)), ks[i], ks[i + 1])
        f = np.linalg.svd(held(n, k))[2][-1] @ radial(n, k, r)[0]
        out.append((k, f / np.sqrt(np.trapezoid(f * f * r, r) * (2 if n == 0 else 1))))
    return r, out


def answer(k, fold=8, uneven=.03, seed=3):
    rng = np.random.default_rng(seed)
    parts = []
    for n in (0, fold, 2 * fold, 3 * fold):
        r, l = modes(n)
        parts.append((n, 0.0, sum(f[-1] * f / (q ** 4 - k ** 4) for q, f in l)))
    top = max(np.abs(f).max() for _, _, f in parts)
    for n in (2, 3, 5, 6, 7, 9, 10, 13):
        r, l = modes(n)
        q, f = min(l, key=lambda v: abs(v[0] - k))
        parts.append((n, rng.uniform(0, 2 * np.pi), f / np.abs(f).max() * top * uneven * rng.uniform(.4, 1)))
    return r, [(n, p, f / top) for n, p, f in parts]
