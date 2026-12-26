"""Threads laid side by side on a surface, and the patterns the casters build from them."""
import math

import numpy as np

from base import q
from parts import TAU, faces, unit


def lay(name, skin, L, N, r, m=5, closed=False, lift=.2):
    """One thread lying on a surface: only its upper side is built. L its way, N the surface's direction along it."""
    L, N = np.asarray(L, float), unit(np.broadcast_to(np.asarray(N, float), np.shape(L)))
    T = np.gradient(L, axis=0)
    if closed:
        T[0] = T[-1] = L[1] - L[-2]
    B = unit(np.cross(unit(T), N))
    g = np.linspace(-1.75, 1.75, m)
    r = np.broadcast_to(np.asarray(r, float), (len(L),))[:, None, None]
    M = np.cos(g)[None, :, None] * N[:, None] + np.sin(g)[None, :, None] * B[:, None]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]
    q.add(name, skin, L[:, None] + r * M + N[:, None] * r * lift, M, np.stack([np.repeat(s[:, None], m, 1), np.repeat(g[None], len(L), 0) * r[..., 0]], -1), faces(len(L), m))


def pearl(name, skin, p, n, r, m=5):
    """Half a small ball of wax pressed on."""
    n = unit(np.asarray(n, float))
    u = unit(np.cross(n, [.3, 1, .2]))
    v = np.cross(n, u)
    t, a = np.array([0, .8, 1.6])[:, None], np.linspace(0, TAU, m + 1)[None]
    M = np.cos(t)[..., None] * n + np.sin(t)[..., None] * (np.cos(a)[..., None] * u + np.sin(a)[..., None] * v)
    q.add(name, skin, p + r * M, M, np.stack([a * r + 0 * t, t * r + 0 * a], -1), faces(3, m + 1))


class Band:
    """A strip on a surface: `on(x, d)` gives place and direction, x along the strip in metres, d across it. `long` is its length; a closed strip ends where it begins."""

    def __init__(self, on, long, closed=True):
        self.on, self.long, self.closed = on, long, closed

    def run(self, d, r, skin, step=.05, x0=0.0, x1=None, name="laid", m=4):
        x1 = self.long if x1 is None else x1
        x = np.linspace(x0, x1, max(4, int((x1 - x0) / step)) + 1)
        lay(name, skin, *self.on(x, 0 * x + d), r, m, self.closed and x1 - x0 > self.long - 1e-6)

    def zigzag(self, d, wide, period, r, skin, name="laid"):
        n = max(2, round(self.long / period))
        x = np.linspace(0, self.long, 2 * n + 1)
        x = np.sort(np.r_[x, (x[1:] + x[:-1]) / 2])
        w = np.abs((x / self.long * n) % 1 * 2 - 1) * 2 - 1
        lay(name, skin, *self.on(x, d + w * wide / 2), r, 4)
        return n

    def pearls(self, d, n, r, skin, shift=0.0, name="pearls"):
        x = (np.arange(n) + .5 + shift) / n * self.long
        for p, k in zip(*self.on(x, 0 * x + d)):
            pearl(name, skin, p + k * r * .1, k, r)

    def spirals(self, d, size, r, skin, turns=1.9, step=None, name="spirals", seg=10, flip=True):
        """Threads rolled up to small discs, every second one the other way round."""
        n = max(1, round(self.long / (step or size * 1.06)))
        for i in range(n):
            t = np.linspace(0, 1, int(turns * seg) + 1)
            a = TAU * turns * t * (-1 if flip and i % 2 else 1) + math.pi / 2
            k = r * .9 + (size / 2 - r * 1.9) * t
            lay(name, skin, *self.on((i + .5) / n * self.long + k * np.cos(a), d + k * np.sin(a)), r, 5)

    def plait(self, d, wide, period, r, skin, name="plait", seg=12):
        """Three strands that truly pass over and under each other."""
        n = max(3, round(self.long / period))
        x = np.linspace(0, self.long, n * seg + 1)
        for k in range(3):
            f = TAU * (x / self.long * n + k / 3)
            L, N = self.on(x, d + wide / 2 * np.sin(f))
            lay(name, skin, L + N * (r * .55 * (1 + np.cos(2 * f)))[:, None], N, r, 5, self.closed)

    def net(self, d0, d1, step, r, skin, name="laid", seg=4):
        n = max(3, round(self.long / step))
        for e in (-1, 1):
            for i in range(n):
                t = np.linspace(0, 1, seg)
                lay(name, skin, *self.on(((i + e * t * (d1 - d0) / step) / n) * self.long, d0 + (d1 - d0) * t), r, 4)
