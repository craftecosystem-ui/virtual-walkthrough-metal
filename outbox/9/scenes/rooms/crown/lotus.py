"""The opened lotus: eight leaves round the dancer, each in the metal of the bell that hangs below it. Heights are metres above the hall's floor."""
import math

import numpy as np
from scipy.interpolate import PchipInterpolator

from form import PLAN
from solid import faces, normals

FLOOR = PLAN["floors"]["crown"]
WALL_AT = 12.24                                                     # the low wall: nobody falls
FOOT = 12.30
RIM = 67.2                                                          # here the great bell's shoulder ends
AZ = {b["id"]: b["az"] for b in PLAN["bells"]}
LINE = np.array([(12.30, .02), (12.46, 1.6), (12.88, 3.42), (14.4, 4.95), (17.2, 6.7), (20.4, 8.6), (23.2, 10.6), (25.2, 12.9), (26.7, 15.4), (28.6, 17.2)])    # steep at the foot, clear of the landings' roofs; then it climbs in the eye of a visitor up to the tip, which turns outward
WIDE = np.array([(0, 2.45), (.12, 3.25), (.28, 4.35), (.42, 4.70), (.58, 4.25), (.74, 2.75), (.88, 1.05), (.96, .26), (1, .015)])
# length, height, turn of the tip in degrees, belly, breadth, curl of the tip: no two alike
OWN = dict(
    copper=(1.02, 1.03, 1.6, .92, 1.00, 1.05), bronze=(.97, .98, -1.2, 1.05, .98, .85), brass=(1.03, .95, .7, .85, 1.02, 1.15), thread=(.98, 1.05, -2.0, 1.00, .96, .95),
    iron=(1.01, .99, 1.3, 1.10, .99, .80), bidri=(.96, 1.04, -.8, .95, 1.01, 1.10), silver=(1.04, 1.00, 2.1, .90, .97, 1.00), gold=(.99, .96, -1.5, 1.02, 1.02, .90))
VEINS = (0, .21, .41, .59, .75)


def across():
    """Points across the leaf: close together at the veins, so that each stands up as a round ridge."""
    u = [0, .012, .030, .10]
    for v in VEINS[1:]:
        u += [v - .030, v - .013, v, v + .013, v + .030, v + .085]
    u = np.unique(np.round([q for q in u if q < .93] + [.93, .975, 1], 4))
    return np.r_[-u[:0:-1], u]


class Leaf:
    def __init__(self, me, rows=52):
        self.me, self.az = me, AZ[me]
        long, high, turn, belly, broad, curl = OWN[me]
        k = LINE.copy()
        k[:, 0] = FOOT + (k[:, 0] - FOOT) * long
        k[3:, 1] = k[2, 1] + (k[3:, 1] - k[2, 1]) * high
        k[7:, 1] = k[6, 1] + (k[7:, 1] - k[6, 1]) * curl
        g = np.r_[0, np.cumsum(np.hypot(*np.diff(k, axis=0).T))]
        self.long = g[-1]
        t = np.linspace(0, 1, rows)
        self.t, s = t, t * g[-1]
        r, y = PchipInterpolator(g, k[:, 0])(s), PchipInterpolator(g, k[:, 1])(s)
        a = np.radians(self.az + turn * t ** 2)
        self.mid = np.stack([r * np.sin(a), FLOOR + y, -r * np.cos(a)], -1)
        along = np.gradient(self.mid, axis=0)
        along /= np.linalg.norm(along, axis=1, keepdims=True)
        b = math.radians(self.az)
        side = np.array([math.cos(b), 0, math.sin(b)])
        self.side = side - (along @ side)[:, None] * along
        self.side /= np.linalg.norm(self.side, axis=1, keepdims=True)
        self.up = np.cross(self.side, along)
        self.up *= np.sign(self.up[rows // 2, 1])
        self.half = np.maximum(broad * PchipInterpolator(*WIDE.T)(t), .015)
        self.belly = belly * .92 * np.sin(np.pi * np.clip(t, 0, 1) ** .8) ** .7
        self.belly *= np.minimum(1, self.half / self.half.max() * 1.15) ** 1.5
        self.s = s

    def place(self, u, lift=0.0, veins=1.0):
        u = np.asarray(u, float)
        w = np.minimum(1, self.half / 1.6)
        z = self.belly[:, None] * np.abs(u) ** 2.1
        tall = .062 * np.clip(self.t / .04, 0, 1) * np.clip((1 - self.t) / .10, 0, 1) * w
        for v in VEINS:
            z = z + veins * (1.7 if v == 0 else 1.0) * tall[:, None] * np.exp(-((np.abs(u) - v) / .017) ** 2)
        wave = .055 * np.sin(self.s[:, None] * 1.15 + 3 * u + self.az) * np.abs(u) ** 5 * w[:, None]
        return self.mid[:, None] + self.side[:, None] * (u[None] * self.half[:, None])[..., None] + self.up[:, None] * (z + wave + lift)[..., None]

    def build(self, q, fine=True):
        u = across() if fine else np.linspace(-1, 1, 13)
        me = self.me
        P = self.place(u)
        T = np.stack([u[None] * self.half[:, None], np.repeat(self.s[:, None], len(u), 1)], -1)
        up = np.repeat(self.up[:, None], len(u), 1)
        W = T
        if me == "bidri":                                          # the vine grows with the leaf: small at the foot, more than twice as large where the leaf is broad, small again towards the tip
            k = 1 / np.clip(.69 * (self.half / 2.45) ** 1.15, .66, 1.52)
            v = np.r_[0, np.cumsum((k[1:] + k[:-1]) / 2 * np.diff(self.s))]
            W = np.stack([T[..., 0] * k[:, None], np.repeat(v[:, None], len(u), 1)], -1)
        q.add(f"leaf-{me}", me, P, normals(P), W, faces(*P.shape[:2]), out=up.reshape(-1, 3), L=T)
        b = np.linspace(-1, 1, 15)
        B = self.place(b, -.012 if me == "thread" else -.045, 0)[::2]   # through the net one sees the sky, so its two sides lie close
        T = np.stack([b[None] * self.half[::2, None], np.repeat(self.s[::2, None], 15, 1)], -1)
        q.add(f"back-{me}", me, B, normals(B), T, faces(*B.shape[:2]), out=-np.repeat(self.up[::2, None], 15, 1).reshape(-1, 3), L=T)
        self.rim(q)
        self.ridges(q)
        if me == "brass" and fine:
            self.bosses(q)

    def ridges(self, q):
        """The tops of the veins are rubbed bright, as on a thing that was chased from behind and polished in front."""
        for v in VEINS:
            for e in (-1, 1) if v else (1,):
                on = (self.t > .03) & (self.t < (.97 if v == 0 else .93 - .28 * v))
                k = np.interp(self.t, [.03, .5, .97], [1, .8, .25]) * (.034 if v == 0 else .019)
                u = v * e + np.array([-1, 0, 1])[None] * (k / self.half)[:, None]
                P = np.stack([self.place(u[:, i], .007)[np.arange(len(u)), np.arange(len(u))] for i in range(3)], 1)[on]
                T = np.stack([(u * self.half[:, None])[on], np.repeat(self.s[:, None], 3, 1)[on]], -1)
                q.add(f"vein-{self.me}", f"rim-{self.me}", P, normals(P), T, faces(*P.shape[:2]), out=np.repeat(self.up[on][:, None], 3, 1).reshape(-1, 3), L=T)

    def bosses(self, q):
        """Great domes between the veins, in rows that grow smaller towards the tip."""
        a = np.linspace(0, 2 * np.pi, 13)
        d = np.radians([88, 66, 42, 18, 0])
        N = np.stack([np.sin(d)[:, None] * np.cos(a), np.sin(d)[:, None] * np.sin(a), np.repeat(np.cos(d)[:, None], 13, 1)], -1)
        s = 1.9
        while s < self.long * .80:
            half = np.interp(s, self.s, self.half)
            for u in (.105, .31, .50):
                R = min(.17, half * .052)
                for e in (-1, 1):
                    P0 = self.place(np.array([u * e - .01, u * e, u * e + .01]), 0, 0)
                    at = np.array([[np.interp(s, self.s, P0[:, j, i]) for i in range(3)] for j in range(3)])
                    x = at[2] - at[0]
                    x /= np.linalg.norm(x)
                    y = np.array([np.interp(s + .1, self.s, P0[:, 1, i]) for i in range(3)]) - at[1]
                    y -= x * (x @ y)
                    y /= np.linalg.norm(y)
                    z = np.cross(x, y)
                    z *= np.sign(z @ self.up[np.searchsorted(self.s, s)])
                    M = N[..., :1] * x + N[..., 1:2] * y + N[..., 2:] * z
                    P = at[1] - z * .012 + (N[..., :1] * x + N[..., 1:2] * y) * R + N[..., 2:] * z * R * .62
                    T = np.stack([(d * R)[:, None] * np.cos(a), (d * R)[:, None] * np.sin(a)], -1)
                    q.add("boss-brass", "rim-brass", P, M, T, faces(5, 13), out=M.reshape(-1, 3), L=T)
            s += max(.62, half * .235)

    def rim(self, q):
        """A thin bead round the whole edge: it is what catches the evening."""
        e = self.place(np.array([-1.0, 1.0]), -.018, 0)
        C = np.concatenate([e[1:, 0], e[::-1][1:-1, 1]])
        d = np.gradient(C, axis=0)
        d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
        n = np.concatenate([self.up[1:], self.up[::-1][1:-1]])
        n = n - (n * d).sum(1, keepdims=True) * d
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        m = np.cross(d, n)
        a = np.linspace(0, 2 * np.pi, 9)
        r = np.interp(np.linspace(0, 1, len(C)), [0, .5, 1], [.070, .034, .070])
        N = np.cos(a)[None, :, None] * n[:, None] + np.sin(a)[None, :, None] * m[:, None]
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        T = np.stack(np.broadcast_arrays(s[:, None], (a * .045)[None]), -1)
        q.add(f"rim-{self.me}", f"rim-{self.me}", C[:, None] + N * r[:, None, None], N, T, faces(len(C), 9), out=N.reshape(-1, 3), L=T)


LEAVES = list(AZ)
