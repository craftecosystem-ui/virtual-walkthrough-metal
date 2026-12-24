import json
import math
import shutil
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
SCENES = HERE.parent
DESIGN = SCENES.parent / "design"
OUT = HERE / "out"
if not (SCENES / "plan.json").exists():
    shutil.copy(DESIGN / "plan.json", SCENES / "plan.json")
for p in (SCENES / "bells/make", SCENES / "shaft"):
    sys.path.insert(0, str(p))
import relief
from relief import PETAL, TAU, arch, bevelled, curve, leaf
import rooms
from flat import cutdown, fill

rooms.HERE, rooms.WEB, rooms.ROOMS = HERE, OUT, OUT / "rooms"
PLAN = relief.PLAN
rad = math.radians
unit = rooms.unit
GATE, FACE = rad(8.5), 10.62
JOIN = 11.08
A0, A1 = 13.4, 166.6
polar = lambda r, a: np.stack([np.asarray(r) * np.sin(a), -np.asarray(r) * np.cos(a)], -1)
stands = lambda me: [s for s in PLAN["stands"] if s["level"] == me]


class Line:
    """A curve in plan with the room on its left hand or right hand; u runs along it in metres."""

    def __init__(self, P, inside):
        P = np.asarray(P, float)
        self.P = P
        self.s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
        self.L = float(self.s[-1])
        d = np.diff(P, axis=0) / np.diff(self.s)[:, None]
        n = np.stack([d[:, 1], -d[:, 0]], 1)
        mid = (P[:-1] + P[1:]) / 2
        if np.einsum("ij,ij->i", n, np.asarray(inside, float) - mid).mean() < 0:
            n = -n
        self.n = unit(np.concatenate([n[:1], n[:-1] + n[1:], n[-1:]]))

    def at(self, u, d=0.0):
        u = np.asarray(u, float)
        p = np.stack([np.interp(u, self.s, self.P[:, k]) for k in (0, 1)], -1)
        return p + self.face(u) * np.asarray(d, float)[..., None]

    def face(self, u):
        return unit(np.stack([np.interp(u, self.s, self.n[:, k]) for k in (0, 1)], -1))

    def put(self, U, Y, D):
        q = self.at(U, D)
        return np.stack([q[..., 0], np.broadcast_to(Y, q[..., 0].shape), q[..., 1]], -1)

    def turn(self, U, a, y, d):
        """A direction given along the wall, up and out of the wall, as a direction in the museum."""
        n = self.face(U)
        t = np.stack([n[..., 1], -n[..., 0]], -1)
        e = self.at(np.minimum(U + .01, self.L)) - self.at(np.maximum(U - .01, 0))
        t = np.where(np.einsum("...i,...i->...", e, t)[..., None] < 0, -t, t)
        return unit(np.stack([t[..., 0] * a + n[..., 0] * d, y, t[..., 1] * a + n[..., 1] * d], -1))


def runs(q, sharp=35):
    """Cuts a profile where it turns sharply, so that each part keeps its own normals."""
    q = np.asarray(q, float)
    d = unit(np.diff(q, axis=0))
    k = [0] + [i + 1 for i in range(len(d) - 1) if d[i] @ d[i + 1] < math.cos(rad(sharp))] + [len(q) - 1]
    return [q[a:b + 1] for a, b in zip(k[:-1], k[1:])]


def profile(q):
    d = np.diff(q, axis=0)
    L = np.hypot(*d.T)
    n = np.stack([d[:, 1], -d[:, 0]], 1) / L[:, None]
    N = unit(np.concatenate([n[:1], n[:-1] + n[1:], n[-1:]]))
    return N, np.r_[0, np.cumsum(L)]


def swept(line, q, u, v0=0.0):
    """Profile (out of the wall, height), from the bottom up, along a line."""
    N, s = profile(q)
    U, _ = np.meshgrid(u, s)
    P = line.put(U, q[:, 1:2], np.broadcast_to(q[:, :1], U.shape))
    f = line.face(U)
    M = np.stack([f[..., 0] * N[:, :1], np.repeat(N[:, 1:], len(u), 1), f[..., 1] * N[:, :1]], -1)
    return rooms.grid(P, M, np.stack([U, np.repeat(s[:, None] + v0, len(u), 1)], -1))


def flat(line, loops, d=0.0, step=.35, more=None):
    """A wall of any outline with holes, bent along a line."""
    P2, F = fill(loops, step=step, more=more)
    U, Y = P2.T
    P = line.put(U, Y, np.full(len(U), d))
    f = line.face(U)
    return P, np.stack([f[:, 0], np.zeros(len(U)), f[:, 1]], -1), P2.copy(), F


def frame(line, o, q, sharp=35, closed=False):
    """A profile (away from the opening, out of the wall), from the opening outwards, drawn round an outline in the wall."""
    o = np.asarray(o, float)
    t = unit(np.gradient(o, axis=0))
    if closed:
        t = unit(np.roll(o, -1, 0) - np.roll(o, 1, 0))
        o, t = np.concatenate([o, o[:1]]), np.concatenate([t, t[:1]])
    n = np.stack([t[:, 1], -t[:, 0]], 1)
    c = o.mean(0)
    if np.einsum("ij,ij->i", n, o - c).mean() < 0:
        n = -n
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(o, axis=0).T))]
    out = []
    for r in runs(q, sharp):
        N, v = profile(r)
        N = -N
        U = o[None, :, 0] + n[None, :, 0] * r[:, :1]
        Y = o[None, :, 1] + n[None, :, 1] * r[:, :1]
        P = line.put(U, Y, np.repeat(r[:, 1:], len(o), 1))
        M = line.turn(U, n[None, :, 0] * N[:, :1], n[None, :, 1] * N[:, :1], np.repeat(N[:, 1:], len(o), 1))
        out.append(rooms.grid(P, M, np.stack([np.repeat(s[None], len(r), 0), np.repeat(v[:, None], len(o), 1)], -1)))
    return out


def reveal(line, o, d0, d1, k=2):
    """The inside of an opening, from depth d0 to d1."""
    o = np.asarray(o, float)
    t = unit(np.gradient(o, axis=0))
    n = np.stack([-t[:, 1], t[:, 0]], 1)
    c = np.array([o[:, 0].mean(), o[:, 1].min() + .4 * np.ptp(o[:, 1])])
    if np.einsum("ij,ij->i", n, c - o).mean() < 0:
        n = -n
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(o, axis=0).T))]
    D = np.linspace(d0, d1, k)[:, None]
    U, Y = np.repeat(o[None, :, 0], k, 0), np.repeat(o[None, :, 1], k, 0)
    P = line.put(U, Y, np.repeat(D, len(o), 1))
    M = line.turn(U, np.repeat(n[None, :, 0], k, 0), np.repeat(n[None, :, 1], k, 0), np.zeros(U.shape))
    return rooms.grid(P, M, np.stack([np.repeat(s[None], k, 0), np.repeat(np.abs(D - d0), len(o), 1)], -1))


def bowl(line, o, deep, rows=9, front=0.0):
    """A hollow behind an opening, deepest in the middle, as a beaten shell."""
    o = np.asarray(o, float)
    c = np.array([o[:, 0].mean(), o[:, 1].min() + .42 * np.ptp(o[:, 1])])
    g = np.linspace(0, 1, 6)[1:, None]
    o = np.concatenate([o, o[-1] + (o[0] - o[-1]) * g])
    w = np.linspace(0, math.pi / 2, rows)
    k, z = np.cos(w), -deep * np.sin(w) ** .8 + front
    U, Y = c[0] + (o[None, :, 0] - c[0]) * k[:, None], c[1] + (o[None, :, 1] - c[1]) * k[:, None]
    P = line.put(U, Y, np.repeat(z[:, None], len(o), 1))
    return smooth_grid(P, np.stack([U, Y], -1), line.put(c[0], c[1], np.array(2.5)))


def smooth_grid(P, T, toward):
    du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
    N = np.cross(du, dv)
    k = np.linalg.norm(N, axis=-1, keepdims=True)
    N = N / np.maximum(k, 1e-12)
    for i in range(1, len(P)):
        bad = k[i, :, 0] < 1e-9
        N[i, bad] = N[i - 1].mean(0)
    N = unit(N)
    if np.einsum("ijk,ijk->ij", N, np.asarray(toward, float) - P).mean() < 0:
        N = -N
    return rooms.grid(P, N, T)


def ringed(q, a, size, v0=0.0):
    """A profile (r, y) turned round the axis of the museum between angles."""
    P, N, T = rooms.ring(q, len(a) - 1, a[0], a[-1], size, v0)
    return P, N, T


def turned(q, n, at=(0, 0, 0), size=None, a0=0.0, a1=TAU, turn=0.0):
    out = []
    v = 0.0
    for r in runs(q, 50):
        P, N, T = rooms.ring(r, n, a0, a1, size or float(r[:, 0].max()), v)
        v += float(np.hypot(*np.diff(r, axis=0).T).sum())
        out.append(rooms.moved(rooms.grid(P, N, T), at, turn))
    return out


def gate_arch(k=1.0):
    """The gate of the shaft, as in forms.gate, measured in metres at the shaft's face."""
    half = GATE * FACE
    return arch(2 * half, 0, 2.65, 3.32, lobes=5, sag=.36, tip=.34) * [k, 1]


def opening(w, spring, apex, lobes=5, sag=.36, tip=.34, sill=0.0, cx=0.0, tol=.004):
    o = arch(w, sill, spring, apex, lobes, sag, tip, cx)
    return cutdown(o, tol)
