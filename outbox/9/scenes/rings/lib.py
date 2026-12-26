import json
import math
import os
import shutil
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
SCENES = HERE.parent
DESIGN = SCENES.parent / "design"
OUT = Path(os.environ.get("METAL_OUT") or SCENES / "rooms/_work").resolve()
if not (SCENES / "plan.json").exists() or (SCENES / "plan.json").read_bytes() != (DESIGN / "plan.json").read_bytes():  # always the plan as it stands
    shutil.copy(DESIGN / "plan.json", SCENES / "plan.json")
for p in (SCENES / "bells/make", SCENES / "shaft"):
    sys.path.insert(0, str(p))
import relief
from relief import PETAL, TAU, arch, bevelled, curve, leaf
import rooms
from rooms import shared as web
# the shared rule for the light picture (every chart from edge to edge of its points), read from the shared tool itself: its module cannot be loaded beside the shaft's
_text = (SCENES / "rooms/tools/web.py").read_text(encoding="utf-8")
_rule = {"np": np}
exec(_text[_text.index("def light("):_text.index("def glb(")], _rule)
web.light = _rule["light"]
from flat import cutdown, fill

rooms.HERE, rooms.WEB, rooms.ROOMS = HERE, OUT, OUT / "rooms"
PLAN = relief.PLAN
rad = math.radians
unit = rooms.unit
GATE, FACE = rad(9.17), 10.62
# the shaft's gate: bronze lining to r 11.30, threshold over my floor to 11.36, its arch out to 11.33, open to 3.50 m; the door lining of the stairs, 3.00 m wide and 2.42 m high, comes in to r 21.9, in Field to 25.6
JOIN, LINING, LIPS = 11.30, 2.42, .06
OUT_AT = {"house": 21.9, "market": 21.9, "field": 25.6}
A0, A1 = 13.4, 166.6
polar = lambda r, a: np.stack([np.asarray(r) * np.sin(a), -np.asarray(r) * np.cos(a)], -1)
stands = lambda me: [s for s in PLAN["stands"] if s["level"] == me]


def sizes(me):
    """Width, height and depth in metres of the works of each stand: from `<ring>-works.json`, which names the works themselves, or else from works.json."""
    f = HERE / f"{me}-works.json"
    if f.exists():
        return {k: [v["size"]] for k, v in json.loads(f.read_text(encoding="utf-8")).items()}
    return json.loads((HERE / "works.json").read_text(encoding="utf-8"))[me]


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


def offset(o, n, e, kept=None):
    """An outline moved by e along its normals; where it would fold over itself at a cusp, the fold is closed. Gives the points that are left, too: a point once closed stays closed further out."""
    p = o + n * e
    if abs(e) < 1e-4:
        return p, np.arange(len(o)) if kept is None else kept
    a, d = o[:-1], np.diff(o, axis=0)
    t = np.clip(((p[:, None] - a) * d).sum(-1) / np.maximum((d * d).sum(-1), 1e-12), 0, 1)
    gap = np.hypot(*np.moveaxis(p[:, None] - a - t[..., None] * d, -1, 0)).min(1)
    # at a corner the normal is slanted, so the true distance is shorter by its cosine
    side = np.stack([d[:, 1], -d[:, 0]], 1) / np.maximum(np.hypot(*d.T), 1e-9)[:, None]
    slant = np.abs(np.stack([(n * side[np.r_[0, :len(d)]]).sum(1), (n * side[np.r_[:len(d), -1]]).sum(1)])).min(0)
    ok = gap > abs(e) * slant * .995 - 1e-4
    if kept is not None:
        ok &= np.isin(np.arange(len(o)), kept)
    ok[[0, -1]] = True
    # points in the fold join their nearest good neighbour, and so do points closer than 4 mm: fans, no needles
    good = [0]
    for i in np.flatnonzero(ok)[1:-1]:
        if np.hypot(*(p[i] - p[good[-1]])) > .004 and np.hypot(*(p[i] - p[-1])) > .004:
            good.append(i)
    good = np.array(good + [len(o) - 1])
    return p[good[np.abs(np.arange(len(o))[:, None] - good).argmin(1)]], good


def near_corners(o, d=.08):
    """A closed outline with a point more on each side of every corner, so that a frame shears its picture only there."""
    a, b = np.asarray(o, float), np.roll(o, -1, 0)
    t = unit(b - a)
    return np.stack([a, a + t * d, b - t * d], 1).reshape(-1, 2)


def frame(line, o, q, sharp=35, closed=False):
    """A profile (away from the opening, out of the wall), from the opening outwards, drawn round an outline in the wall."""
    o = np.asarray(o, float)
    if closed:
        o = np.concatenate([o, o[:1]])
    d = unit(np.diff(o, axis=0))
    d = np.stack([d[:, 1], -d[:, 0]], 1)
    a, b = np.concatenate([d[-1:] if closed else d[:1], d]), np.concatenate([d, d[:1] if closed else d[-1:]])
    n = (a + b) / np.maximum(1 + (a * b).sum(1), .5)[:, None]
    c = o.mean(0)
    if np.einsum("ij,ij->i", n, o - c).mean() < 0:
        n = -n
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(o, axis=0).T))]
    out, at = [], {}
    for side in (1, -1):
        kept = None
        for e in sorted({float(e) for e in np.asarray(q, float)[:, 0] if e * side >= 0}, key=abs):
            at[e], kept = offset(o, n, e, kept)
    for r in runs(q, sharp):
        N, v = profile(r)
        N = -N
        U, Y = np.moveaxis(np.stack([at[float(e)] for e in r[:, 0]]), -1, 0)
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


def shut(o, n=5):
    """An opening's outline with its sill cut in n, the same for the wall and for what stands in it."""
    o = np.asarray(o, float)
    return np.concatenate([o, o[-1] + (o[0] - o[-1]) * np.linspace(0, 1, n + 1)[1:-1, None]])


def bowl(line, o, deep, rows=9, front=0.0, tame=0.0):
    """A hollow behind an opening, deepest in the middle, as a beaten shell."""
    o = np.asarray(o, float)
    c = np.array([o[:, 0].mean(), o[:, 1].min() + .42 * np.ptp(o[:, 1])])
    o = np.concatenate([shut(o), o[:1]])
    w = np.linspace(0, math.pi / 2, rows)
    k, z = np.cos(w), -deep * np.sin(w) ** .8 + front
    U, Y = c[0] + (o[None, :, 0] - c[0]) * k[:, None], c[1] + (o[None, :, 1] - c[1]) * k[:, None]
    P = line.put(U, Y, np.repeat(z[:, None], len(o), 1))
    step = np.linalg.norm(np.diff(P, axis=0), axis=-1)
    left = np.concatenate([np.cumsum(step[::-1], 0)[::-1], np.zeros((1, len(o)))])
    flat_ = np.hypot(U - c[0], Y - c[1])
    left = left * (1 - tame) + flat_ * tame
    out = o - c
    T = out[None] / np.maximum(np.linalg.norm(out, axis=1), 1e-6)[None, :, None] * left[..., None] * .94
    return smooth_grid(P, T, line.put(c[0], c[1], np.array(2.5)))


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


AWAY = None  # a room may tell where people walk: the seam of what is turned then lies on the side they do not see


def turned(q, n, at=(0, 0, 0), size=None, a0=0.0, a1=TAU, turn=0.0):
    out = []
    if AWAY and turn == 0 and abs(a1 - a0 - TAU) < 1e-6:
        a0 = AWAY(at)
        a1 = a0 + TAU
    v = 0.0
    for r in runs(q, 50):
        P, N, T = rooms.ring(r, n, a0, a1, size or float(r[:, 0].max()), v)
        v += float(np.hypot(*np.diff(r, axis=0).T).sum())
        out.append(rooms.moved(rooms.grid(P, N, T), at, turn))
    return out


def top(r, y, at, n=32):
    """A round table top, its skin laid flat on it by place in metres: no wedge shows."""
    a = np.linspace(0, TAU, n, endpoint=False)
    p = np.concatenate([[[0, 0]], np.stack([np.cos(a), np.sin(a)], 1) * r])
    i = np.arange(n)
    F = np.stack([0 * i, (i + 1) % n + 1, i + 1], 1)
    return np.stack([at[0] + p[:, 0], np.full(n + 1, at[1] + y), at[2] + p[:, 1]], 1), np.tile([0, 1.0, 0], (n + 1, 1)), p * [1, -1], F


def gate_arch(k=1.0):
    """The gate of the shaft as cut: 9.17 degrees to each side, open to 3.50 m; its own bronze arch frames it, so no frame of ours."""
    half = GATE * FACE
    return arch(2 * half, 0, 2.80, 3.50, lobes=5, sag=.36, tip=.34) * [k, 1]


def opening(w, spring, apex, lobes=5, sag=.36, tip=.34, sill=0.0, cx=0.0, tol=.004):
    o = arch(w, sill, spring, apex, lobes, sag, tip, cx)
    return cutdown(o, tol)


def lattice(n, I):
    """Rows and columns of a piece made by rooms.grid, or None for any other shape."""
    c = int(I[0].max())
    for w in {c, c - 1, c + 1}:
        if w > 1 and n % w == 0 and n // w > 1 and len(I) <= 2 * (n // w - 1) * (w - 1):
            i, j = np.divmod(I, w)
            if (np.ptp(i, 1) == 1).all() and (np.ptp(j, 1) == 1).all():
                return n // w, w
    return None


class Ring:
    """One storey: gathers shapes, flames and lamps with its floor at 0 and hands them over in the museum's place."""

    def __init__(self, me):
        self.me, self.Y = me, PLAN["floors"][me]
        self.room = rooms.Room(me, 4096)
        self.lights, self.tops, self.props, self.afar, self.ghosts, self.motion, self.more = [], {}, [], [], [], {}, {}

    def add(self, skin, M, name, dens=1.0, chart=None, L=None):
        for m in M if isinstance(M, list) else [M]:
            at = L
            if chart is None and len(m[3]):
                # the charts are laid out twice as fine as the light picture; a strip half a point wide may hold no point's middle and would stay black: every strip gets a whole point or more
                at = np.array(m[2] if L is None else L, float)
                lo, wide = at.min(0), np.ptp(at, 0)
                at = lo + (at - lo) * np.where(wide > 1e-9, np.maximum(THREE / dens / np.maximum(wide, 1e-9), 1), 1)
            self.room.add(f"{self.me}-{skin}", f"{self.me}-{skin}", m, chart=chart, L=at, dens=dens, name=name)

    def instead(self, skin, M, name):
        """A plain shape that stands in the far copy for what was added last; it takes its light from the middle of that part."""
        if not self.room.rows:  # faults.py gathers the shapes elsewhere
            return
        r = self.room.rows[-1]
        P, N, T, I = rooms.right(*[np.asarray(q) for q in M])
        self.afar.append((*r[:2], r[2], P, unit(N), T, np.repeat(r[6].mean(0, keepdims=True), len(P), 0), I, r[8], name, True))

    def flame(self, p, k=1.0):
        self.room.flames.append([[float(v) for v in p] + [k]])

    stop = 1.0  # all light of a ring times this; 1.41 stands for the half stop the shared sky.json adds where a job names no exposure

    def light(self, name, kind, at, power, colour, size=.1, to=None, spread=None, **k):
        f = lambda p: [float(p[0]), float(p[1] + self.Y), float(p[2])]
        q = dict(name=name, kind=kind, at=f(at), power=round(power * self.stop, 2), colour=list(colour), size=[float(v) for v in size] if hasattr(size, "__len__") else size, **k)
        if to is not None:
            q["to"] = f(to)
        if spread:
            q["spread"] = spread
        if kind == "AREA":
            q["dark"] = True  # flat sheets of light are never mirrored and never seen: neither in a drawing nor in a panorama
        self.lights.append(q)

    def beams(self):
        out = []
        for q in self.lights:
            if q.get("dark"):  # lights, but is not mirrored: the bake has it, the page's metal must not
                continue
            r = lambda v: [round(float(x), 3) for x in v]
            b = {"at": r(q["at"]), "to": r(q.get("to") or [q["at"][0], q["at"][1] - 1, q["at"][2]]), "power": [round(q["power"] * c, 2) for c in q["colour"]]}
            if q["kind"] == "SPOT":
                b |= {"cone": q["wide"], "blend": q.get("blend", .5)}
            elif q["kind"] == "POINT":
                b |= {"cone": 360, "blend": 0}
            else:
                b |= {"size": q["size"] if isinstance(q["size"], list) else [q["size"]] * 2, "spread": q.get("spread", 180)}
            out.append(b)
        return out

    # what nobody misses from afar
    SMALL = ("chains", "hangers", "hook", "goods", "weights", "bowls", "lamp cups", "shelf lamps", "lantern", "awning stays", "awning lip", "window frame", "lock", "bars", "hung pans", "hung bowls, inside", "small shell", "small frame", "seams", "rims", "slit frame", "plinth", "door posts", "rib feet", "undersides", "cauldrons", "bar holds", "goods rail")

    COARSE = .03

    def far(self, file="far.glb", small=None, coarse=None, plain=.012, instead=True):
        """far.glb: the same room for eyes a hall away, on the same light picture; or a step between the two, under another name."""
        small, coarse = self.SMALL if small is None else small, self.COARSE if coarse is None else coarse
        r, charts = self.room, {}
        for q in r.rows:
            lo, hi, d = q[6].min(0), q[6].max(0), q[8]
            if q[2] in charts:
                a = charts[q[2]]
                lo, hi, d = np.minimum(lo, a[0]), np.maximum(hi, a[1]), max(d, a[2])
            charts[q[2]] = (lo, hi, d)
        charts = {c: (a, b, d * 20) for c, (a, b, d) in charts.items()}
        at, _ = web.pack(charts, r.size)
        got, tally = {}, {}
        for mesh, skin, chart, P, N, T, L, I, dens, name, own in [*r.rows, *((*q[:3], q[3] + [0, self.Y, 0], *q[4:]) for q in (self.afar if instead else []))]:
            if name.startswith(small) and not name.startswith(("bars of", "seams of the roof")):
                continue
            q = web.thin((P, N, T, I), {"L": L, "grid": None if name.startswith("ground of") else lattice(len(P), I)}, plain if name in ("inner wall", "floor", "ceiling") else coarse, rad(75))
            if not len(q[4]):
                continue
            got.setdefault(mesh, (skin, []))[1].append((*q[:3], web.light(q[3].astype(np.float64), charts[chart], at[chart], r.size), q[4]))
            tally[name] = tally.get(name, 0) + len(q[4])
        web.glb(r.dir / file, {m: (s, *web.order(web.weld(v))) for m, (s, v) in sorted(got.items())})
        print(f"  {file}: {sum(tally.values()):,} triangles, {(r.dir / file).stat().st_size / 1e6:.2f} MB, " + ", ".join(f"{a} {b:,}" for a, b in sorted(tally.items(), key=lambda q: -q[1])[:12]))

    def plain(self):
        """Simple stand-ins of true size, by works.json: the works proposed for the stands."""
        out, f = [], HERE / f"{self.me}-works.json"
        named = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
        for k, v in named.items():  # room.json says which work stands where
            if v.get("here") and k in self.tops:
                self.tops[k]["work"] = v["work"]
        for q in stands(self.me):
            if named and not named.get(q["id"], {}).get("here"):  # no stand-in: a place stays empty until its work is in the archives
                continue
            m = getattr(self, "turns", {}).get(q["id"], math.atan2(q["x"], -q["z"]))
            b = sizes(self.me).get(q["id"], [])
            if self.me == "field":  # blades lie, none is raised
                b = [[v[1], v[2], v[0]] if v[1] > 2.2 * v[0] else v for v in b]
            gap = .03 if b and max(v[0] for v in b) < .1 else .06
            u = -(sum(v[0] for v in b) + gap * (len(b) - 1)) / 2
            for i, v in enumerate(b):
                k = u + v[0] / 2
                u += v[0] + gap
                out.append(dict(id=named.get(q["id"], {}).get("work") or f"plain-{q['id']}-{i + 1}", **getattr(self, "poses", {}).get(q["id"], {}), x=q["x"] + k * math.cos(m), y=self.tops[q["id"]]["top"], z=q["z"] + k * math.sin(m), size=v, turn=-math.degrees(m)))
        return out

    def turned_to(self):
        """How each work is turned about the upright, in degrees, as the drawings have it: 0 looks to +z. room.json tells it for every stand, so that nobody has to guess."""
        for q in stands(self.me):
            if q["id"] in self.tops:
                m = getattr(self, "turns", {}).get(q["id"], math.atan2(q["x"], -q["z"]))
                self.tops[q["id"]]["turn"] = round(-math.degrees(m) % 360, 2)
        return {k: {"turn": v["turn"]} for k, v in sorted(self.tops.items())}

    def finish(self, hull, captures, works=()):
        self.turned_to()
        r, me, Y = self.room, self.me, self.Y
        r.rows = [(m, sk, c, P + [0, Y, 0], *rest) for m, sk, c, P, *rest in r.rows]
        flames = np.concatenate([np.asarray(f, float).reshape(-1, 4) for f in r.flames]) + [0, Y, 0, 0] if r.flames else np.zeros((0, 4))
        r.flames = []
        f = OUT / "skins" / me / "table.json"
        table = json.loads(f.read_text()) if f.exists() else {}
        r.table.update(table)
        halls = [v["id"] for v in PLAN["voids"] if v["level"] == me and not v.get("way")]
        out = r.export(hull=hull, covers=halls, beams=self.beams(), stands=self.tops, **({"motion": "motion.json"} if self.motion else {}), **self.more, captures=captures, lamps=[{"at": [round(float(v), 3) for v in q[:3]], "size": .04, "power": round(.5 * self.stop, 2), "kind": "flame"} for q in flames])
        self.far()
        if self.motion:
            (r.dir / "motion.json").write_text(json.dumps(self.motion, indent=1), encoding="utf-8")
        d = OUT / "shapes" / me
        d.mkdir(parents=True, exist_ok=True)
        with open(d / "room.web", "wb") as g:
            np.savez(g, names=list(out), **{f"{n}/{q}": a for n, v in out.items() for q, a in zip("PNTLI", v[1:])})
        for n, sk, M in self.props:
            np.savez(d / f"only-{n}.npz", skin=sk, P=M[0] + [0, Y, 0], N=M[1], T=M[2], I=rooms.right(*M)[3])
        (d / "info.json").write_text(json.dumps(dict(centre=[0, 0], lamps=flames[:, :3].tolist(), works=[{**w, "y": w["y"] + Y} for w in works], lights=self.lights, floor=1, lip=0, high=1, entrances=[], ghosts=self.ghosts, tops={})), encoding="utf-8")
        return out


def ending(me):
    """Takes the baked light and the panoramas over into the room."""
    d = OUT / "rooms" / me
    for f in (OUT / "shapes" / me / "next").glob("*.npy"):
        shutil.copyfile(f, d / f.name)
    print(me, "handed over:", sorted(f.name for f in d.iterdir() if f.suffix != ".png"))


def door_loop(line, o, top, half):
    """A wall with a doorway standing on the floor: o runs over the door, top is the wall's upper edge from right to left."""
    c = (o[:, 0].min() + o[:, 0].max()) / 2
    o = o if o[0, 0] < o[-1, 0] else o[::-1]
    return np.concatenate([[[0, -.02], [c - half, -.02]], o, [[c + half, -.02], [line.L, -.02]], np.asarray(top, float)])


FOOT = .70
LIME, LOW, COAL = 3.2, 1.0, .32  # metres: one picture of the lime in House, both ways; its worn foot; once round a lump of charcoal in its picture
THREE = .075  # metres; at 34 to 44 marks a metre three marks or more in the layout of each ring


def footed(R, look, line, loop, name, step=.35, holes=()):
    """A wall whose lowest 0.70 m wears the skin look["foot"], if there is one: the same picture in the same place, worn."""
    loop = np.asarray(loop, float)
    if "foot" not in look:
        return R.add(look["wall"], flat(line, [loop, *holes], step=step), name)
    u = np.sort(loop[loop[:, 1] < -.01, 0])
    for a, b in zip(u[::2], u[1::2]):
        R.add(look["foot"], flat(line, [np.array([(a, -.02), (b, -.02), (b, FOOT), (a, FOOT)])], step=step), name)
    R.add(look["wall"], flat(line, [np.stack([loop[:, 0], np.maximum(loop[:, 1], FOOT)], 1), *holes], step=step), name)


def rubbed(R, skin, line, quad, name, step, wide=.17):
    """A border round a four-sided opening in a flat wall, worn towards the opening; gives back its inner and its outer edge, for what lies behind and for the wall's hole."""
    q = np.asarray(quad, float)  # from the lower left, round to the right
    d = unit(np.roll(q, -1, 0) - q)
    n = np.stack([d[:, 1], -d[:, 0]], 1)
    m = np.roll(n, 1, 0)
    out = q + (n + m) / (1 + (n * m).sum(1))[:, None] * wide
    inner, outer = [], []
    for i in range(4):
        j = (i + 1) % 4
        # a side that stands is cut into pieces of at most 0.90 m, up and down the picture by turns
        k = max(1, math.ceil(abs(q[j, 1] - q[i, 1]) / .9)) if i % 2 else 1
        t = np.linspace(0, 1, k + 1)[:, None]
        a, b = q[i] + (q[j] - q[i]) * t, out[i] + (out[j] - out[i]) * t
        inner += list(a[:-1])
        outer += list(b[:-1])
        for g in range(k):
            P, N, T, F = flat(line, [np.array([a[g], a[g + 1], b[g + 1], b[g]])], step=step)
            away = np.clip((T - q[i]) @ n[i], 0, None)
            if i % 2:
                along = (T - a[g + g % 2]) @ d[i]
                T = np.stack([away, 1.32 + np.abs(along)], 1)
            else:
                T = np.stack([T[:, 0], .9 + away], 1)
            R.add(skin, (P, N, T, F), name)
    return np.array(inner), np.array(outer)


DOOR = [(-.010, -.03), (-.010, .06), (.03, .095), (.08, .095), (.11, .055), (.15, .055), (.18, .02), (.18, -.03)]


def lunette(R, skin, out, z, name="panel above the lining"):
    """Closes the arch towards the stairs all round their door lining: the wall comes LIPS inside their passage above and on both sides, behind a small rim."""
    line = Line(polar(np.full(33, out), np.linspace(-1.55, 1.55, 33) / out + z), polar(out - 4, z))
    c = line.L / 2
    g = opening(3.0, 2.30, 3.08, 5) + [c, 0]
    g = g if g[0, 0] < g[-1, 0] else g[::-1]
    door = lambda w, h: np.array([[c + w, -.02], [c + w, h], [c - w, h], [c - w, -.02]])
    w, h = 1.50 - LIPS, LINING - LIPS
    R.add(skin, flat(line, [np.concatenate([g, door(w + .02, h + .02)])], step=.3), name)
    o = door(w, h)[::-1]
    R.add(skin, frame(line, np.concatenate([o[:2], [[c, h]], o[2:]]), [(.085, -.02), (0, -.02), (0, .025), (.012, .035), (.05, .035), (.05, -.005)]), "rim of the lining", .8)


def hall(R, south, vault, edge, out, look, plinth, spring=(2.55, 3.42), side=11.0, cuts=(11.8, 14.0, 14.22, 18.45, 18.67)):
    """The room before the gong: floor, ceiling, the wall towards the shaft, the wall towards the landing, two sides with a door."""
    z = np.pi if south else 0.0
    a = np.linspace(-rad(A0), rad(A0), 17) + z
    P, N, T = rooms.ring(np.stack([[JOIN, *cuts, out], np.zeros(len(cuts) + 2)], 1)[::-1], 16, a[0], a[-1], 16)
    m = rooms.grid(P, np.abs(N) * [0, 1, 0], np.stack([P[..., 0], -P[..., 2]], -1))
    R.add(look["floor"], m, "floor", chart="plan", L=np.stack([m[0][:, 0], -m[0][:, 2]], 1))
    a = np.linspace(-rad(side + .3), rad(side + .3), 17) + z
    R.roof(a, 11.24, edge + .06)
    k = 45
    b = np.linspace(-rad(side + .2), rad(side + .2), k) + z
    for r, g, d in ((11.3, cutdown(gate_arch(11.3 / FACE), .004), JOIN - 11.3), (edge, opening(3.0, 2.30, 3.08, 5), edge - out)):
        line = Line(polar(np.full(k, r), b), polar(15 if r < 15 else r - 4, z))
        g = g + [line.L / 2, 0]
        top = float(vault(r)) + .06
        footed(R, look, line, door_loop(line, g, [[line.L, top], [0, top]], np.ptp(g[:, 0]) / 2), "hall wall", .3)
        if abs(d) > .02:
            R.add(look["reveal"], reveal(line, g, .02, d), "reveal")
        if r > 15:
            R.add(look["trim"], frame(line, g, DOOR), "door frame", .8)
            lunette(R, look["trim"], out, z)
            for x in (-1, 1):
                u = np.sort(line.L / 2 + x * np.linspace(1.72, line.L / 2, 6))
                for q in runs(plinth):
                    R.add(look["plinth"], swept(line, q, u), "plinth", .7)
    for s in (1, -1):
        f = lambda d: s * rad(180 - d if south else d)
        p = next(d for d in PLAN["doors"] if d["a"] == f"{R.me}-hall-{'south' if south else 'north'}" and d["b"] == f"{R.me}-{'east' if s > 0 else 'west'}")
        mid = float(np.hypot(*p["p"]))
        for az, r1, name in ((A0, R.end + .13, "end wall"), (side, edge + .1, "hall side")):
            rr = np.linspace(11.2, r1, 29)
            line = Line(polar(rr, np.full(29, f(az))), polar(15, f(40 if az > 12 else 0)))
            o = opening(3.0, *spring, 7, cx=mid - 11.2)
            top = np.stack([(rr - 11.2)[::-1], np.maximum.accumulate(vault(rr))[::-1] * 0 + vault(np.maximum(rr, 11.3))[::-1] + .06], 1)
            footed(R, look, line, door_loop(line, o, top, 1.5), name)
            R.add(look["trim"], frame(line, o, DOOR), "door frame", .8)
            for x, y in ((0, mid - 11.2 - 1.68), (mid - 11.2 + 1.68, line.L)):
                for q in runs(plinth):
                    R.add(look["plinth"], swept(line, q, np.linspace(x, y, 5)), "plinth", .7)
        q = opening(3.0, *spring, 7)
        xz = lambda x, d: polar(mid + x, np.full(np.shape(x), f(d)))
        A, B = xz(q[:, 0], A0 + .15), xz(q[:, 0], side - .15)
        P = np.stack([np.stack([v[:, 0], q[:, 1], v[:, 1]], -1) for v in (A, B)])
        P[:, [0, -1], 1] = -.02
        c = xz(np.array([0.0]), 12.2)[0]
        sl = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        R.add(look["reveal"], smooth_grid(P, np.stack([np.repeat(sl[None], 2, 0), np.repeat([[0], [.7]], len(q), 1)], -1), np.array([c[0], 1.5, c[1]])), "door reveal")


def slab(line, u0, u1, y0, y1, d0, d1, n=2, sides=("top", "front", "bottom", "left", "right")):
    """A block on a wall: from u0 to u1 along it, y0 to y1 high, standing out from d0 to d1."""
    out = []
    u = np.linspace(u0, u1, n)
    if "front" in sides:
        out.append(swept(line, np.array([(d1, y0), (d1, y1)]), u, v0=y0))
    if "top" in sides:
        out.append(swept(line, np.array([(d1, y1), (d0, y1)]), u))
    if "bottom" in sides:
        out.append(swept(line, np.array([(d0, y0), (d1, y0)]), u))
    for k, x, s in (("left", u0, -1), ("right", u1, 1)):
        if k in sides:
            U, Y = np.full((2, 2), float(x)), np.array([[y0, y0], [y1, y1]], float)
            D = np.array([[d0, d1], [d0, d1]], float)
            P = line.put(U, Y, D)
            t = line.turn(U, float(s), np.zeros((2, 2)), np.zeros((2, 2)))
            out.append(rooms.grid(P, t, np.stack([D, Y], -1)))
    return out


def box(c, size, turn=0.0):
    """A plain block, c is the middle of its foot."""
    w, h, d = (v / 2 for v in size)
    out = []
    for n, a, b in (((1, 0, 0), (0, 0, -1), (0, 1, 0)), ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (-1, 0, 0), (0, 1, 0)), ((0, 1, 0), (1, 0, 0), (0, 0, -1)), ((0, -1, 0), (1, 0, 0), (0, 0, 1))):
        n, a, b, k = np.array(n, float), np.array(a, float), np.array(b, float), np.array([w, h, d])
        A, B = float(np.abs(a) @ k), float(np.abs(b) @ k)
        P = np.array([[n * k - a * A - b * B, n * k + a * A - b * B], [n * k - a * A + b * B, n * k + a * A + b * B]]) + [0, h, 0]
        T = np.array([[[-A, -B], [A, -B]], [[-A, B], [A, B]]])
        out.append(rooms.moved(rooms.grid(P, np.broadcast_to(n, P.shape), T), c, turn))
    return out


def screens():
    """Where the ribs of the shaft stand, in degrees from north, so that both sides of the wall keep one measure."""
    z = sorted(math.degrees(math.atan2(q["x"], -q["z"])) for q in PLAN["stands"] if q["room"] == "lamp-east" and q.get("sacred"))
    p = z[1] - z[0]
    return [v - p / 2 for v in z] + [z[-1] + p / 2]
