"""The stroke: one cut strip of metal that stands on the floor on three broad folds, swells to a shelf with a back, and ends in a flourish."""
import math

import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator

from solid import faces

DOOR = 290.89
THICK = .028
PANEL = 2.9  # metres of one of the two panels that show the making
FACE = 3.072  # metres of one of the two gardens on the back
SECTIONS = (("garden0", FACE), ("scales", 1.536), ("garden1", FACE), ("lattice", FACE), ("garden2", FACE), ("scales", 1.536), ("garden3", FACE), ("lattice", 1.7))
# where the works lie along the stroke, as seen from the middle: bearing from the first door to the visitor's right
ALONG = {2: 131, 5: 147, 7: 156, 6: 168.5, 4: 194, 3: 211, 8: 227, 9: 244}
# behind each work the back stays black, about as wide as two works; the number counts stations to either side
CALM = {2: 3, 5: 3, 7: 3, 6: 4, 4: 4, 3: 3, 8: 3, 9: 3}
FIELD = .684  # metres of the picture of such a field, its frame at both ends
HIGH = 1.22  # height of the pictures of the lower band
# bearing from the first door to the visitor's right, metres from the middle, lower edge, fold, depth of the shelf, back above the shelf, lean, share of the frame that stands square to the stroke
KEYS = [
    (13, 2.45, 0, .016, 0, 0, 0, 0),
    (26, 2.50, 0, .17, 0, 0, 10, 0),
    (44, 2.62, 0, .55, 0, 0, 15, 0),
    (64, 2.80, 0, .92, 0, 0, 14, 0),
    (84, 3.10, 0, 1.08, .01, .01, 11, 0),
    (103, 3.62, 0, 1.08, .06, .12, 6, 0),
    (118, 4.35, .10, 1.05, .30, .66, 1, 0),
    (131, 5.05, .58, 1.05, .42, 1.00, 0, 0),
    (147, 5.95, .80, 1.05, .43, 1.17, 0, 0),
    (165, 6.62, .74, 1.05, .43, 1.22, 0, 0),
    (180, 6.92, .10, 1.05, .43, 1.20, 0, 0),
    (192, 7.05, 0, 1.05, .43, 1.17, 0, 0),
    (204, 7.10, .10, 1.05, .43, 1.12, 0, 0),
    (219, 7.10, .78, 1.05, .43, 1.02, 0, 0),
    (238, 7.02, .80, 1.05, .43, .95, 0, 0),
    (255, 6.86, .62, 1.05, .42, .88, 0, 0),
    (267, 6.68, .06, 1.05, .37, .86, 0, 0),
    (279, 6.42, 0, 1.12, .25, .96, 0, 0),
    (290, 6.15, .24, 1.42, .10, 1.02, 4, .25),
    (300, 5.92, 1.08, 2.05, .02, .86, 10, .7),
    (309, 5.70, 2.12, 2.72, 0, .66, 18, 1),
    (317, 5.30, 3.12, 3.46, 0, .46, 26, 1),
    (321, 4.72, 3.88, 4.08, 0, .28, 34, 1),
    (320, 4.12, 4.28, 4.38, 0, .13, 42, 1),
    (315, 3.66, 4.36, 4.40, 0, .035, 50, 1),
]
FEET = ((13, 112), (186, 200), (271, 284))


def spot(b, r, y=0.0, C=(0, 0, 0)):
    w = np.radians(DOOR - np.asarray(b, float))
    return np.stack(np.broadcast_arrays(C[0] + r * np.sin(w), y, C[2] - r * np.cos(w)), -1)




class Ribbon:
    def __init__(self, C, step=.085):
        k = np.array(KEYS, float)
        c = spot(k[:, 0], k[:, 1], k[:, 3])
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
        n = int(t[-1] / step)
        x = np.linspace(0, t[-1], n + 1)
        way = CubicSpline(t, c[:, [0, 2]])(x)
        self.low, self.h, self.d, self.up, self.lean, self.square = (PchipInterpolator(t, k[:, i])(x) for i in range(2, 8))
        self.M = np.stack([way[:, 0] + C[0], np.zeros(n + 1), way[:, 1] + C[2]], 1)
        self.b = np.degrees(np.unwrap(np.radians(DOOR - np.degrees(np.arctan2(way[:, 0], -way[:, 1])))))
        self.b -= 360 * round((self.b[0] - k[0, 0]) / 360)
        mid = self.M + np.stack([0 * x, (self.low + self.h + self.up) / 2, 0 * x], 1)
        T = np.gradient(self.M, axis=0)
        T /= np.linalg.norm(T, axis=1, keepdims=True)
        out = self.M - np.array(C)
        N = np.stack([-T[:, 2], 0 * x, T[:, 0]], 1)
        s = np.sign((N[len(N) // 2] * out[len(N) // 2]).sum())
        self.T, self.N = T, N * s
        D = np.gradient(mid, axis=0)
        D /= np.linalg.norm(D, axis=1, keepdims=True)
        up = np.cross(D, self.N)
        up *= np.sign(up[:, 1:2])
        self.U = up * self.square[:, None] + np.array([0, 1.0, 0]) * (1 - self.square[:, None])
        self.U /= np.linalg.norm(self.U, axis=1, keepdims=True)
        self.y0 = (self.low + self.h + self.up) / 2
        self.u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(mid, axis=0), axis=1))]
        self.n = n + 1
        # the two panels of the making end exactly on a station, so that their pictures meet
        self.m0, self.m = (int(np.argmin(np.abs(self.u - v))) for v in (PANEL, 2 * PANEL))
        self.u = np.interp(self.u, [0, self.u[self.m0], self.u[self.m], self.u[-1]], [0, PANEL, 2 * PANEL, self.u[-1]])
        self.total = float(self.u[-1])
        self.C = np.array(C, float)
        self.curve = [self.section(i) for i in range(self.n)]

    def flare(self, i):
        b = self.b[i]
        return .13 * sum(math.exp(-(((b - m) / w) ** 2)) for m, w in ((193, 9), (276, 8)))

    def section(self, i):
        """Points across the strip from the lower edge to the upper edge, on the side of the visitor: (outwards, up), in three pieces with common ends."""
        low, h, d, up, f = self.low[i], self.h[i], self.d[i], self.up[i], self.flare(i)
        a = -d / 2
        r = min(.055, d * .28)
        R = min(.13, d * .42)
        v = np.linspace(0, 1, 9)
        g = np.linspace(0, math.pi / 2, 6)
        k = max(h - r - low, 1e-3)
        lower = np.stack([a - f * (1 - v) ** 2.2, low + k * v], 1)
        fold = np.stack([a + r * (1 - np.cos(g)), h - r + r * np.sin(g)], 1)
        inner = np.stack([d / 2 - R + R * np.sin(g), h + R * (1 - np.cos(g))], 1)
        e = np.linspace(0, 1, 7)[1:]
        top = max(up - R, 1e-3)
        lean = .10 * min(1, d / .3)
        back = np.stack([d / 2 + lean * top * e ** 1.5, h + R + top * e], 1)
        return [np.concatenate([lower, fold[1:]]), np.concatenate([fold[-1:], inner[:1]]), np.concatenate([inner, back])]

    def place(self, i, q):
        a = math.radians(self.lean[i])
        n, y = q[:, 0], q[:, 1]
        # up to the shelf the strip leans outwards from its foot, in the flourish it bows inwards over the visitor
        z = self.square[i]
        y0 = self.y0[i] * z
        w = y - y0
        t = a * (1 - z) - a * z
        n2, w2 = n * math.cos(t) + w * math.sin(t), -n * math.sin(t) + w * math.cos(t)
        return self.M[i] + self.N[i] * n2[:, None] + np.array([0, 1.0, 0]) * y0 + (self.U[i] if z else np.array([0, 1.0, 0])) * w2[:, None]

    def grids(self):
        """Lower band, shelf and back as grids of points (across, along) with the way across from the upper edge of the band or from the shelf."""
        out = []
        for j in range(3):
            P = np.stack([self.place(i, self.curve[i][j]) for i in range(self.n)], 1)
            s = np.stack([np.r_[0, np.cumsum(np.linalg.norm(np.diff(self.curve[i][j], axis=0), axis=1))] for i in range(self.n)], 1)
            out.append((P, s))
        return out

    def at(self, b):
        """Index of the place at bearing b (before the turn of the flourish)."""
        stop = int(np.argmax(self.b))
        return int(np.interp(b, self.b[:stop], np.arange(stop)))

    def fields(self):
        """The black fields as (first station, station of the work, last station)."""
        return sorted((self.at(b) - CALM[n], self.at(b), self.at(b) + CALM[n]) for n, b in ALONG.items())

    def sections(self):
        """The pictures of the back one after another: (first station, last station, skin)."""
        out, x, tail = [], self.m, self.at(286)
        for skin, long in SECTIONS:
            y = tail if skin == SECTIONS[-1][0] and x > self.at(255) else int(np.argmin(np.abs(self.u - (self.u[x] + long))))
            out.append((x, y, skin))
            x = y
        return out

    def high(self, u):
        """Height of the lower band, along the strip."""
        s = np.array([np.linalg.norm(np.diff(c[0], axis=0), axis=1).sum() for c in self.curve])
        return np.interp(u, self.u, s)


def smooth_normals(P):
    a, b = np.gradient(P, axis=1), np.gradient(P, axis=0)
    N = np.cross(a, b)
    return N / np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-12)


def build(q, R):
    G = R.grids()
    whole = np.concatenate([G[0][0], G[1][0][1:], G[2][0][1:]])
    N = smooth_normals(whole)
    n0, n1 = len(G[0][0]), len(G[0][0]) + len(G[1][0]) - 1
    if N[n0 + 1, R.at(230), 1] < 0:
        N = -N
    m0, m, tail = R.m0, R.m, R.at(286)
    U = np.repeat(R.u[None], len(whole), 0)
    # the pattern changes where the band folds: a garden, fish scales, a garden, the net over the fold it stands on, and so on
    face, calm = R.sections(), R.fields()
    folds = [x for x, y, skin in face if skin == "lattice"]
    a0, a1 = [(x, y) for x, y, skin in face if skin == "lattice"][0]
    b0 = folds[-1]
    spans = {
        "low": [(0, m0, "make0"), (m0, m, "make1"), (m, a0, "chevron"), (a0, a1, "scales"), (a1, b0, "chevron"), (b0, tail, "scales"), (tail, R.n - 1, "chevron")],
        "shelf": [(0, m, "satin"), (m, R.n - 1, "satin")],
        "face": [(R.at(84), m, "satin")] + face + [(tail, R.n - 1, "chevron")],
    }
    for (a, b), (P, s), name in zip([(0, n0), (n0 - 1, n1), (n1 - 1, len(whole))], G, ("low", "shelf", "face")):
        S = s[-1:] - s if name == "low" else s
        T = np.stack([U[a:b], HIGH - S if name == "low" else S], -1)
        L = np.stack([U[a:b], S], -1)
        for x, y, skin in spans[name]:
            t = T - [R.u[x], 0] if skin.startswith(("garden", "lattice", "scales")) else T
            open_ = [(x, y)]
            for c0, _, c1 in calm if name == "face" else ():
                open_ = [(g, h) for v, w in open_ for g, h in ((v, min(w, c0)), (max(v, c1), w)) if h > g]
            for g, h in (k for v, w in open_ for k in cut(v, w, R)):
                q.add(f"ribbon-{name}", skin, P[:, g:h], N[a:b, g:h], t[:, g:h], faces(b - a, h - g), L=L[:, g:h], chart=f"ribbon-{name}-{g}")
    (a, b), (P, s) = (n1 - 1, len(whole)), G[2]
    for x, _, y in calm:
        # the frames keep their true width, only the empty black between them gives way
        u, k = R.u[x:y + 1], slice(x, y + 1)
        v = np.interp(u, [u[0], u[1], u[-2], u[-1]], [0, u[1] - u[0], FIELD - (u[-1] - u[-2]), FIELD])
        q.add("ribbon-face", "calm", P[:, k], N[a:b, k], np.stack([np.broadcast_to(v, s[:, k].shape), s[:, k]], -1), faces(b - a, y + 1 - x), L=np.stack([U[a:b, k], s[:, k]], -1), chart=f"ribbon-face-calm{x}")
    rear = whole - N * THICK
    s = np.r_[np.zeros((1, R.n)), np.cumsum(np.linalg.norm(np.diff(rear, axis=0), axis=2), axis=0)]
    for x, y, skin in ((0, m, "makeback"), (m, tail, "satin"), (tail, R.n - 1, "chevron")):
        for g, h in cut(x, y, R):
            q.add("ribbon-rear", skin, rear[:, g:h], -N[:, g:h], np.stack([U[:, g:h], s[:, g:h]], -1), faces(len(whole), h - g), chart=f"ribbon-rear-{g}")
    # the edge goes round the strip and lies a finger wide on its face: filed zinc where the strip is raw, silver from the third step on
    for row in (-1, 0):
        A, nn = whole[row], N[row]
        o = A - whole[-4 if row else 3]
        o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
        w = ((.016 + .020 * R.square) * np.minimum(1, np.linalg.norm(whole[-1] - whole[0], axis=1) / .30))[:, None]
        prof = [(-1, 0, .0006), (-.9, 0, .0030), (0, .0005, .0030), (0, .0035, .0015), (0, .0048, -.004), (0, .0048, -THICK + .004), (0, .0035, -THICK - .0015), (0, .0005, -THICK - .0030), (-.9, 0, -THICK - .0030), (-1, 0, -THICK - .0006)]
        P = np.stack([A + o * (k * w + p) + nn * z for k, p, z in prof])
        M = smooth_normals(P)
        if (M[4, R.n // 2] * o[R.n // 2]).sum() < 0:
            M = -M
        v = np.concatenate([np.zeros((1, R.n)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), axis=0)])
        silver = int(np.argmin(np.abs(R.u - 3.9)))
        for x, y, skin in ((0, silver, "filed"), (silver, R.n - 1, "edge")):
            for g, h in cut(x, y, R):
                q.add("ribbon-edge", skin, P[:, g:h], M[:, g:h], np.stack([U[:len(prof), g:h], v[:, g:h]], -1), faces(len(prof), h - g), chart=f"ribbon-edge{row}-{g}")


def cut(x, y, R, far=4.0):
    n = max(1, int(round((R.u[y] - R.u[x]) / far)))
    k = np.round(np.linspace(x, y, n + 1)).astype(int)
    return [(a, b + 1) for a, b in zip(k[:-1], k[1:])]


if __name__ == "__main__":
    R = Ribbon((0, 0, 0))
    print("length", round(R.total, 2), "stations", R.n)
    for b in (26, 44, 64, 84, 103, 118, 131, 192, 300, 317):
        i = R.at(b)
        print(b, "u", round(float(R.u[i]), 2), "lower band", round(float(R.high(R.u[i])), 2))
