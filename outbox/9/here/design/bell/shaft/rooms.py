import json
import math
import os
import subprocess
import sys
import time

import numpy as np

from knit import knit
from relief import *

sys.path.insert(0, str(HERE.parent / "bells/make"))
import web as shared

WEB = HERE.parents[2] / "web"
ROOMS = WEB / "rooms"
rad = math.radians
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def ring(q, n=96, a0=0.0, a1=TAU, size=None, v0=0.0, flip=False):
    q = np.asarray(q, float)
    if flip:
        q = q[::-1]
    d = np.diff(q, axis=0)
    L = np.maximum(np.linalg.norm(d, axis=1), 1e-9)
    nn = np.stack([d[:, 1], -d[:, 0]], 1) / L[:, None]
    N = np.empty_like(q)
    N[0], N[-1] = nn[0], nn[-1]
    N[1:-1] = nn[:-1] / L[:-1, None] + nn[1:] / L[1:, None]
    N = unit(N)
    s = np.r_[0, np.cumsum(L)] + v0
    a = np.linspace(a0, a1, n + 1)
    sa, ca = np.sin(a), np.cos(a)
    P = np.stack([q[:, :1] * sa, np.repeat(q[:, 1:], n + 1, 1), -q[:, :1] * ca], -1)
    M = np.stack([N[:, :1] * sa, np.repeat(N[:, 1:], n + 1, 1), -N[:, :1] * ca], -1)
    size = float(np.abs(q[:, 0]).max()) if size is None else size
    T = np.stack([np.repeat((a * size)[None], len(q), 0), np.repeat(s[:, None], n + 1, 1)], -1)
    return P, M, T


def grid(P, N, T):
    r, c = P.shape[:2]
    i = np.arange(r * c).reshape(r, c)
    I = np.concatenate([np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:]], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 3)])
    return P.reshape(-1, 3), N.reshape(-1, 3), T.reshape(-1, 2), I, (r, c)


def picked(P, tol):
    keep = np.zeros(len(P), bool)
    keep[[0, -1]] = True
    todo = [(0, len(P) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2:
            continue
        d = P[b] - P[a]
        L = np.maximum((d ** 2).sum(-1, keepdims=True), 1e-12)
        m = P[a + 1:b]
        t = np.clip(((m - P[a]) * d).sum(-1, keepdims=True) / L, 0, 1)
        e = np.linalg.norm(m - P[a] - t * d, axis=-1).max(1)
        i = int(e.argmax())
        if e[i] > tol:
            keep[a + 1 + i] = True
            todo += [(a, a + 1 + i), (a + 1 + i, b)]
    return np.flatnonzero(keep)


def thinned(M, L, tol, cols=True):
    P, N, T, _, (r, c) = M
    p = P.reshape(r, c, 3)
    a = picked(p, tol)
    b = picked(p[a].swapaxes(0, 1), tol) if cols else np.arange(c)
    k = (a[:, None] * c + b[None]).reshape(-1)
    g = lambda v: v.reshape(r * c, -1)[k].reshape(len(a), len(b), -1)
    return grid(g(P), g(N), g(T)), None if L is None else np.asarray(L, float).reshape(r * c, -1)[k]


def right(P, N, T, I):
    v = P[I]
    n = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])
    keep = np.linalg.norm(n, axis=1) > 1e-10
    I, n = I[keep], n[keep]
    flip = np.einsum("ij,ij->i", n, N[I].mean(1)) < 0
    return P, N, T, np.where(flip[:, None], I[:, ::-1], I)


def moved(M, at=(0, 0, 0), turn=0.0, scale=(1, 1, 1)):
    ca, sa = math.cos(turn), math.sin(turn)
    R = np.array([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]])
    k = np.asarray(scale, float) * np.ones(3)
    P, N, T, I = M[:4]
    N = unit(N / k) @ R.T
    I = I[:, ::-1] if np.prod(k) < 0 else I
    return ((P * k) @ R.T + np.array(at, float), N, T, I, *M[4:])


class Room:
    def __init__(self, me, size=2048):
        self.calls, self.tol, self.lay, self.file = 0, 0.0, None, "room.glb"
        self.me, self.size, self.rows, self.table, self.flames, self.info = me, size, [], {}, [], {}
        self.dir = ROOMS / me
        self.dir.mkdir(parents=True, exist_ok=True)
        self.t0 = time.time()

    def add(self, mesh, skin, M, chart=None, L=None, dens=1.0, name=None, own=True, cols=True):
        self.calls += 1
        if self.tol and len(M) > 4:
            M, L = thinned(M, L, self.tol, cols)
        P, N, T, I = right(*[np.asarray(q) for q in M[:4]])
        if not len(I):
            return
        if not (np.isfinite(P).all() and np.isfinite(N).all() and np.isfinite(T).all()):
            raise SystemExit(f"{name or skin}: a corner is not a number: P {np.isfinite(P).all()} N {np.isfinite(N).all()} T {np.isfinite(T).all()}")
        self.rows.append((mesh, skin, chart or f"#{self.calls}", P, unit(N), T, T if L is None else np.asarray(L, float), I, dens, name or skin, own))

    def arcs(self, mesh, skin, q, n=96, parts=6, size=None, v0=0.0, dens=1.0, a0=0.0, a1=TAU, name=None, planar=None, shift_=(0, 0)):
        k = np.linspace(0, n, parts + 1).round().astype(int)
        P, N, T = ring(q, n, a0, a1, size, v0)
        T = T + np.array(shift_)
        for i, j in zip(k[:-1], k[1:]):
            s = np.s_[:, i:j + 1]
            m = grid(P[s], N[s], T[s])
            L = None if planar is None else np.stack([m[0][:, 0], -m[0][:, 2]], 1)
            self.add(mesh, skin, m, chart=planar, L=L, dens=dens, name=name)

    def tally(self):
        t = {}
        for r in self.rows:
            t[r[9]] = t.get(r[9], 0) + len(r[7])
        return t

    def export(self, **info):
        charts = {}
        for r in self.rows:
            lo, hi = r[6].min(0), r[6].max(0)
            if r[2] in charts:
                a = charts[r[2]]
                lo, hi = np.minimum(lo, a[0]), np.maximum(hi, a[1])
                d = max(r[8], a[2])
            else:
                d = r[8]
            charts[r[2]] = (lo, hi, d)
        charts = {c: (a, b, d * 20) for c, (a, b, d) in charts.items()}
        if self.lay is None:
            at, k = shared.pack(charts, self.size)
            self.lay = charts, at, k
        else:
            mine, (charts, at, k) = charts, self.lay
            for i, r in enumerate(self.rows):
                if r[2][0] == "#":
                    (lo, hi, _), (a, b, _) = mine[r[2]], charts[r[2]]
                    self.rows[i] = (*r[:6], a + (r[6] - lo) * (b - a) / np.maximum(hi - lo, 1e-9), *r[7:])
        sewn, extra = knit([(r[3], r[4], r[5], r[6], r[7]) for r in self.rows])
        self.rows = [(*r[:3], *q, *r[8:]) for r, q in zip(self.rows, sewn)]
        got = {}
        for mesh, skin, chart, P, N, T, L, I, dens, name, own in self.rows:
            L = shared.light(L.astype(np.float64), charts[chart], at[chart], self.size)
            got.setdefault((mesh, skin), []).append((P, N, T, L, I, own))
        out, first = {}, {}
        for (mesh, skin), v in sorted(got.items()):
            both = [shared.order(shared.weld(q)) for q in ([x[:5] for x in v if x[5]], [x[:5] for x in v if not x[5]]) if q]
            first[mesh or skin] = len(both[0][4]) if any(x[5] for x in v) else 0
            at_ = np.cumsum([0] + [len(q[0]) for q in both[:-1]])
            out[mesh or skin] = (skin, *(np.concatenate([q[i] for q in both]) for i in range(4)), np.concatenate([q[4] + a for q, a in zip(both, at_)]))
        shared.glb(self.dir / self.file, out)
        n = sum(len(v[5]) for v in out.values())
        if self.file != "room.glb":
            print(f"  {self.file}: {n:,} triangles, {(self.dir / self.file).stat().st_size / 1e6:.2f} MB, {extra} corners knitted; " + ", ".join(f"{a} {b:,}" for a, b in sorted(self.tally().items(), key=lambda q: -q[1])[:12]))
            return out
        np.savez(HERE / f"web-{self.me}.npz", names=list(out), skins=[v[0] for v in out.values()], own=[first[k] for k in out], **{f"{m}/{q}": a for m, v in out.items() for q, a in zip("PNTLI", v[1:])})
        fl = np.concatenate([np.asarray(f, np.float32).reshape(-1, 4) for f in self.flames]) if self.flames else np.zeros((0, 4), np.float32)
        q = {"id": self.me, "covers": [], "skins": self.table, "captures": [], "hull": {}, "lamps": [], "moves": {}, **info}
        if len(fl):
            np.save(self.dir / "flames.npy", fl.astype(np.float32))
            q["flames"] = "flames.npy"
        used = {v[0] for v in out.values()}
        q["skins"] = {a: q["skins"].get(a, {}) for a in sorted(used)}
        for a, b in q["skins"].items():
            if not b and not (WEB / "skins" / a / "skin.json").exists():
                print("  no pictures yet for the skin", a)
        (self.dir / "room.json").write_text(json.dumps(q, indent=1), encoding="utf-8")
        area = sum(float(np.linalg.norm(np.cross(v[1][v[5][:, 1]] - v[1][v[5][:, 0]], v[1][v[5][:, 2]] - v[1][v[5][:, 0]]), axis=1).sum() / 2) for v in out.values())
        print(f"{self.me}: {n:,} triangles in {len(out)} meshes, {area:,.0f} m2, {len(charts)} charts, {20 * k:.0f} points a metre ({100 / (20 * k):.1f} cm), {len(fl)} flames, {extra} corners knitted, {(self.dir / 'room.glb').stat().st_size / 1e6:.2f} MB, {time.time() - self.t0:.1f} s")
        print("  " + ", ".join(f"{a} {b:,}" for a, b in sorted(self.tally().items(), key=lambda q: -q[1])[:24]), flush=True)
        return out


def check(me):
    here, there = ROOMS / me, HERE / "check/rooms" / me
    q = json.loads((here / "room.json").read_text(encoding="utf-8"))
    walk = here
    with np.load(HERE / f"web-{me}.npz") as z:
        still = [n for n in z["names"] if str(n) not in q["moves"]]
    if not still:
        there.mkdir(parents=True, exist_ok=True)
        for f in there.iterdir():
            f.unlink()
        for f in here.iterdir():
            if f.is_file() and f.name not in ("room.json", "check.txt"):
                os.link(f, there / f.name)
        (there / "room.json").write_text(json.dumps(q | {"moves": {}}), encoding="utf-8")
        walk = there
    root = HERE.parents[2]
    r = subprocess.run(["node", str(HERE.parent / "room-check.mjs"), str(walk)], cwd=str(root / "virtual-walkthrough-metal"), capture_output=True, text=True, encoding="utf-8")
    print((r.stdout or r.stderr)[:3500])
