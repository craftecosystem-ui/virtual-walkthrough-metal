"""What the three galleries share: measures, surfaces, turned and swept parts, and the hand-over (room.glb, light coordinates)."""
import json
import math
import os
import struct
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
WORK = os.environ.get("METAL_OUT")  # the shared workflow's folder; without it everything stays in out/
OUT = Path(WORK) / "rings" if WORK else HERE / "out"
PICS = lambda me: Path(WORK) / "rooms" / me if WORK else OUT / me
sys.path.append(str(HERE.parent / "rooms/tools"))
sys.path.append(str(HERE.parent / "bells/make"))
TAU = 2 * math.pi
A0, A1, LOBBY = 13.4, 166.6, 11.0
r3 = lambda v: [round(float(x), 3) + 0.0 for x in v]
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))


def plan():
    f = HERE.parent.parent / "design/plan.json"
    f = f if f.exists() else HERE.parent / "plan.json"
    if not f.exists():
        raise SystemExit("design/plan.json is missing")
    return json.loads(f.read_text(encoding="utf-8"))


def who(f):
    while f.f_code.co_name in ("turned", "tube", "swept", "surface", "grid", "moulding", "add"):
        f = f.f_back
    return f.f_code.co_name


def pt(r, a, y):
    a = np.radians(a)
    r, a, y = np.broadcast_arrays(np.asarray(r, float), a, np.asarray(y, float))
    return np.stack([r * np.sin(a), y, -r * np.cos(a)], -1)


def faces(nr, nc):
    r, c = np.meshgrid(np.arange(nr - 1), np.arange(nc - 1), indexing="ij")
    a = r * nc + c
    return np.stack([a, a + 1, a + nc + 1, a, a + nc + 1, a + nc], -1).reshape(-1, 3)


def soften(points, bevel=.01, k=2):
    p = [np.array(q[:2], float) for q in points]
    out = [p[0]]
    for i in range(1, len(p) - 1):
        u, v = p[i - 1] - p[i], p[i + 1] - p[i]
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        b = min(points[i][2] if len(points[i]) > 2 else bevel, lu * .45, lv * .45)
        if b <= 0:
            out.append(p[i])
            continue
        a, c = p[i] + u / lu * b, p[i] + v / lv * b
        out += [(1 - t) ** 2 * a + 2 * t * (1 - t) * p[i] + t * t * c for t in np.linspace(0, 1, k)]
    return np.array(out + [p[-1]])


def ways(path, more):
    """Writes further coordinates into a finished room.glb: name of the mesh -> four numbers for each corner, as TEXCOORD_2 and TEXCOORD_3."""
    b = Path(path).read_bytes()
    n = struct.unpack("<I", b[12:16])[0]
    g, blob = json.loads(b[20:20 + n]), bytearray(b[28 + n:])
    for m in g["meshes"]:
        E = more.get(m["name"])
        if E is None:
            continue
        a = m["primitives"][0]["attributes"]
        if g["accessors"][a["POSITION"]]["count"] != len(E) or E.min() < 0 or E.max() > 1:
            raise SystemExit(f"{m['name']}: the further coordinates do not fit")
        for k in (2, 3):
            q = E[:, 2 * k - 4:2 * k - 2].astype(np.float32)
            g["bufferViews"].append({"buffer": 0, "byteOffset": len(blob), "byteLength": q.nbytes, "target": 34962})
            g["accessors"].append({"bufferView": len(g["bufferViews"]) - 1, "componentType": 5126, "count": len(q), "type": "VEC2"})
            a[f"TEXCOORD_{k}"] = len(g["accessors"]) - 1
            blob.extend(q.tobytes())
    g["buffers"][0]["byteLength"] = len(blob)
    head = json.dumps(g, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    Path(path).write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(blob)) + struct.pack("<I4s", len(head), b"JSON") + head + struct.pack("<I4s", len(blob), b"BIN\0") + bytes(blob))


ROUNDS = {"v-horn": .64, "v-bell": .64, "v-pale": .64, "v-cone": .64, "v-tube": .16, "v-draw": .16}  # skins that show a seam unless they go round a whole number of times


def whole(skin, r):
    k = ROUNDS.get(skin)
    return r if k is None else max(1, round(TAU * r / k)) * k / TAU


def runs(r, most=1.7):
    """Cuts a row of radii where they change much, so that a picture laid round it is pulled nowhere more than `most` times."""
    out, a = [], 0
    for i in range(1, len(r)):
        q = np.maximum(np.asarray(r[a:i + 1], float), 1e-6)
        if q.max() / q.min() > most and i - a > 1:
            out.append((a, i - 1))
            a = i - 1
    return out + [(a, len(r) - 1)]


def grid(P, I):
    """Rows and columns of a piece that was made as a grid; None for a loose list of triangles."""
    n = int((I.max(1) - I.min(1)).max()) if len(I) else 0
    for c in (n, n - 1):
        if c > 1 and len(P) % c == 0:
            key = lambda q: np.sort(q, 1) @ [len(P) ** 2, len(P), 1]
            if np.isin(key(I.astype(np.int64)), key(faces(len(P) // c, c).astype(np.int64))).all():
                return len(P) // c, c
    return None


def thinner(shared, q, tol, ang, drop=False):
    """The same piece with the rows and columns left out that nobody misses at this tolerance. drop: a wire thinner than that goes altogether."""
    P, N, T, L, I = q
    g = grid(P, I)
    if g is None:
        return q
    out = shared.thin((P, N, T, I), {"L": L, "grid": g}, tol, math.radians(ang))
    return out if drop or len(out[4]) else q


class Room:
    """Pieces are grids or triangle lists; `part` (east, west, north, south) keeps what is hidden together apart from the rest."""

    back = None  # a room may tell for a place which way its back is: small round parts then get finer light, with the border of their light picture there

    sides = 12  # corners of the round lamps

    rims = True  # finer light on rims; steps.py turns it off for a bake that was made before

    def __init__(self, me):
        self.pre, self.me, self.rows, self.part, self.lamps, self.stands, self.guests, self.spots, self.tie = "v-", me, [], "east", [], {}, [], {}, "."

    def add(self, skin, P, N, T, I=None, look=None, dens=1.0, L=None):
        P, N, T = np.asarray(P, float), np.asarray(N, float), np.asarray(T, float)
        skin = self.pre + skin[2:] if skin.startswith("v-") else skin  # shared parts wear the metals of the room they stand in
        if I is None:
            I = faces(*P.shape[:2])
        P, N, T = P.reshape(-1, 3), unit(N.reshape(-1, 3)), T.reshape(-1, 2)
        if look is not None:
            N = N * np.where(np.einsum("ij,ij->i", N, np.broadcast_to(np.asarray(look, float).reshape(-1, 3), P.shape)).sum() < 0, -1, 1)
        g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
        keep = np.linalg.norm(g, axis=1) > 2e-8
        I, g = I[keep], g[keep]
        turn = np.einsum("ij,ij->i", g, N[I].mean(1)) < 0
        I = np.where(turn[:, None], I[:, ::-1], I)
        if not np.isfinite(P).all() or not np.isfinite(N).all():
            raise SystemExit(f"{skin}: a corner is not a number")
        self.rows.append((self.part, skin, P, N, T, T if L is None else np.asarray(L, float).reshape(-1, 2), I, dens, who(sys._getframe(1))))

    def surface(self, skin, f, us, vs, look, dens=1.0, eps=2e-3, shift=(0, 0), T=None, middle=False):
        """f(u, v) gives points; normals come from f itself, so a coarse grid still shades like the true shape."""
        us, vs = np.asarray(us, float), np.asarray(vs, float)
        U, V = np.meshgrid(us, vs)
        eu, ev = eps * max(1e-6, np.ptp(us)) * .1, eps * max(1e-6, np.ptp(vs)) * .1
        P = f(U, V)
        if callable(T):
            T = T(P)
        du, dv = f(U + eu, V) - f(U - eu, V), f(U, V + ev) - f(U, V - ev)
        if T is None:
            m = P.shape[0] // 2
            s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[m], axis=0), axis=1))]
            t = np.r_[np.zeros((1, P.shape[1])), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), axis=0)]
            w = np.repeat(s[None], P.shape[0], 0)
            if middle:  # a sheet that narrows keeps its measure, counted from its middle line
                w = np.c_[np.zeros(P.shape[0]), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), axis=1)]
                w = w - w[:, -1:] / 2
            T = np.stack([w, t], -1) + np.array(shift)
        self.add(skin, P, np.cross(du, dv), T, look=look(P) if callable(look) else look, dens=dens)

    def turned(self, skin, prof, at=(0, 0, 0), n=24, axis=(0, 1, 0), up=None, dens=1.0, share=1.0, a0=0.0, inside=False, wide=None, flat=False, cuts=()):
        """prof: (radius, height along the axis)."""
        q = np.asarray(prof, float)
        ax = unit(np.asarray(axis, float))
        if self.back and share == 1 and not a0 and ax[1] > .99 and up is None and .10 < q[:, 0].max() < .45:  # a stand, a foot: finer light, and its border where nobody stands
            d = self.back(at)
            a0, dens = math.atan2(d[0], -d[2]), dens * 3
        b = np.asarray(up if up is not None else ((0, 0, -1) if abs(ax[1]) > .9 else (0, 1, 0)), float)
        b = unit(b - ax * (b @ ax))
        c = np.cross(b, ax)
        d = np.diff(q, axis=0)
        L = np.maximum(np.linalg.norm(d, axis=1), 1e-9)
        nn = np.stack([d[:, 1], -d[:, 0]], 1) / L[:, None]
        m = unit(np.concatenate([nn[:1], nn[:-1] + nn[1:], nn[-1:]]))
        g = np.linspace(0, TAU * share, n + 1) + a0
        e = np.cos(g)[:, None] * b + np.sin(g)[:, None] * c
        P = np.asarray(at, float) + q[:, None, :1] * e[None] + q[:, None, 1:2] * ax
        N = m[:, None, :1] * e[None] + m[:, None, 1:2] * ax
        s = np.r_[0, np.cumsum(L)]
        w = wide or float(((q[1:, 0] + q[:-1, 0]) / 2 * L).sum() / L.sum())
        w = whole(skin, w)
        T = np.stack(np.broadcast_arrays((g * max(w, .01))[None], s[:, None]), -1)
        if flat or np.ptp(q[:, 0]) > 3 * np.ptp(q[:, 1]) and wide is None:  # a disc takes its picture flat, not round
            T = np.stack([q[:, None, 0] * np.sin(g), q[:, None, 0] * np.cos(g)], -1)
        for i, j in zip((0, *cuts), (*cuts, len(q) - 1)) if cuts else ():  # what widens much is measured piece by piece
            c_, h_ = slice(i, j + 1), slice(i, j)
            w = float(((q[1:, 0] + q[:-1, 0]) / 2 * L)[h_].sum() / L[h_].sum())
            w = whole(skin, w)
            self.add(skin, P[c_], -N[c_] if inside else N[c_], np.stack(np.broadcast_arrays((g * w)[None], s[c_, None]), -1), dens=dens)
        if cuts:
            return
        self.add(skin, P, -N if inside else N, T, dens=dens)

    def swept(self, skin, path, side, prof, dens=1.0, up=(0, 1, 0), closed=False, look=None, tile=None):
        """prof: (out along `side`, up). `side` is one direction for each point of the path."""
        C, S, q = np.asarray(path, float), unit(np.asarray(side, float)), np.asarray(prof, float)
        U = np.broadcast_to(np.asarray(up, float), C.shape)
        d = np.diff(q, axis=0)
        nn = unit(np.stack([d[:, 1], -d[:, 0]], 1))
        m = unit(np.concatenate([nn[:1], nn[:-1] + nn[1:], nn[-1:]]))
        P = C[None] + q[:, None, :1] * S[None] + q[:, None, 1:2] * U[None]
        N = m[:, None, :1] * S[None] + m[:, None, 1:2] * U[None]
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        if tile:
            s = s * (max(1, round(s[-1] / tile)) * tile / s[-1])
        t = np.r_[0, np.cumsum(np.linalg.norm(d, axis=1))]
        self.add(skin, P, N, np.stack(np.broadcast_arrays(s[None], t[:, None]), -1), dens=dens)

    def tube(self, skin, path, r, n=8, dens=.6, flat=1.0):
        C = np.asarray(path, float)
        t = unit(np.gradient(C, axis=0))
        v = np.array([0, 1, 0.]) if abs(t[0, 1]) < .9 else np.array([1, 0, 0.])
        A = np.zeros_like(C)
        for i in range(len(C)):
            v = unit(v - t[i] * (v @ t[i]))
            A[i] = v
        B = np.cross(t, A)
        g = np.linspace(0, TAU, n + 1)[None, :, None]
        r = np.broadcast_to(np.asarray(r, float), (len(C),))
        if self.back and self.rims and .02 < r.max() < .15:  # a rim: finer light, and its border underneath instead of along the top; whole steps, so that its corners stay
            g, dens = g + TAU * (n // 2) / n, dens * (3 if dens < .8 else 1)
        N = np.cos(g) * A[:, None] + np.sin(g) * B[:, None]
        P = C[:, None] + r[:, None, None] * (np.cos(g) * A[:, None] * flat + np.sin(g) * B[:, None])
        slope = np.gradient(r) / np.maximum(np.linalg.norm(np.gradient(C, axis=0), axis=1), 1e-9)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        N = N - slope[:, None, None] * t[:, None]
        for i, j in runs(r):
            k = slice(i, j + 1)
            self.add(skin, P[k], N[k], np.stack(np.broadcast_arrays(g[..., 0] * whole(skin, max(r[k].mean(), .008)), s[k, None]), -1), dens=dens)

    def mirrored(self, rows, part):
        """The west half: x turned round. Pictures keep their reading, so u runs the other way."""
        for (_, skin, P, N, T, L, I, dens, who) in rows:
            self.rows.append((part, skin, P * [-1, 1, 1], N * [-1, 1, 1], T * [-1, 1], L * [-1, 1], I[:, ::-1], dens, who))

    def tally(self, by=8):
        t = {}
        for r in self.rows:
            t[r[by]] = t.get(r[by], 0) + len(r[6])
        return dict(sorted(t.items(), key=lambda q: -q[1]))

    def hand_over(self, mesh, table):
        """What the shared scene reads: one mesh for each skin and part, lamps and stand-ins as data."""
        at, skin = Path(WORK) / "shapes" / self.me, Path(WORK) / "skins" / self.me
        for d in (at / "next", skin):
            d.mkdir(parents=True, exist_ok=True)
        np.savez(at / "room.npz.tmp", names=list(mesh), **{f"{m}/{q}": a.astype(np.int32 if q == "I" else np.float32) for m, v in mesh.items() for q, a in zip("PNTLI", v[1:])})
        (at / "room.npz.tmp.npz").replace(at / "room.web")
        (skin / "table.json").write_text(json.dumps({m: table[v[0]] for m, v in mesh.items()}), encoding="utf-8")
        lights = [dict(name=l.get("name", l["kind"]), kind="POINT" if l["kind"] == "lamp" else "AREA", at=l["at"], power=l["power"], colour=l["colour"], size=l["size"], **({"to": l["to"], "spread": l["spread"]} if "to" in l else {"dark": True})) for l in self.lamps]
        works = [dict(id=g.get("work", g["stand"]), x=g["at"][0], y=g["at"][1], z=g["at"][2], size=g["size"], turn=g.get("turn", 0), **{k: g[k] for k in ("scale", "pose", "shift", "look") if k in g}) for g in self.guests]
        ghosts = [m for m, v in mesh.items() if "glowColour" in table[v[0]]]
        (at / "info.json").write_text(json.dumps(dict(centre=[0, 0], lights=lights, works=works, ghosts=ghosts, tops={k: v["top"] for k, v in self.stands.items()})), encoding="utf-8")

    def places(self):
        """Every stand with the place, turn and pose of its work and of the enlargement. As the engine reads them: `small` with its height above the floor of the room, `large` with the height of the plan."""
        plan = json.loads((HERE.parents[1] / "design" / "plan.json").read_text(encoding="utf-8"))["stands"]
        floor = next(s["floor"] for s in plan if s["level"] == self.me)
        out = {k: dict(v) for k, v in self.stands.items()}
        for g in self.guests:
            if "work" not in g:
                continue
            k = g.get("scale", 1)
            x, y, z = g["at"]
            w = {"file": g["work"], "at": [round(float(v), 4) + 0.0 for v in (x, y if k > 1 else y - floor, z)], "turn": round(float(g.get("turn", 0)) % 360, 2)}
            if g.get("pose") is not None:
                w["pose"] = [[round(float(v), 6) + 0.0 for v in r] for r in g["pose"]]
            if g.get("shift") is not None:
                w["shift"] = [round(float(v), 5) + 0.0 for v in g["shift"]]
            if k > 1:
                w["scale"] = k
            s = out[g["stand"]]
            if g.get("second"):  # two works may share a stand
                s.setdefault("second", {})["large" if k > 1 else "small"] = w
            else:
                s["large" if k > 1 else "second" if s.get("small", w)["file"] != w["file"] else "small"] = w
        (HERE.parent / "rooms" / self.me / "stands.json").write_text(json.dumps(out, indent=1) + "\n", encoding="utf-8", newline="\n")
        return out

    def export(self, table, size=2048, more=None, near=(), far=None, few=None, middle=None, coarse=None, **info):
        """near: skins thinned by less than a millimetre, or a function that gives (metres, degrees) for a piece, from who drew it and, if it asks for them, its points. middle: (a function that gives (metres, degrees) for a piece, from, to): between these distances the parts with a number in their name are drawn thinned like this, further off as in the far model. coarse: as near, for the far model. far: pieces that the far model leaves out; None: no far model. few: skin -> what takes the place of a piece of it there."""
        import web as shared
        out = OUT / self.me
        out.mkdir(parents=True, exist_ok=True)
        PICS(self.me).mkdir(parents=True, exist_ok=True)
        charts, raw, got = {}, {}, {}
        for k, (part, skin, P, N, T, L, I, dens, who) in enumerate(self.rows):
            charts[k] = (L.min(0), L.max(0), dens * 20)
        at, k_ = shared.pack(charts, size)
        for k, (part, skin, P, N, T, L, I, dens, who) in enumerate(self.rows):
            q = (P, N, T, shared.light(L, charts[k], at[k], size), I)
            raw.setdefault((part, skin), []).append(q)
            got.setdefault((part, skin), []).append(thinner(shared, q, *(near(who, P) if near.__code__.co_argcount > 1 else near(who))) if callable(near) else thinner(shared, q, .0007, 16) if skin in near else q)
        mesh = {f"{s}{self.tie}{p}": (s, *shared.order(shared.weld(v))) for (p, s), v in sorted(got.items())}
        shared.glb((PICS(self.me) if WORK else out) / "room.glb", mesh)
        if more:
            ways((PICS(self.me) if WORK else out) / "room.glb", more(self, mesh, got))
        if far is not None:
            less = {}
            i = {}
            for part, skin, *_, who in self.rows:
                k = i[part, skin] = i.get((part, skin), -1) + 1
                if who not in far:
                    less.setdefault((part, skin), []).append(few[skin](raw[part, skin][k]) if skin in (few or {}) else thinner(shared, raw[part, skin][k], *(coarse(who) if coarse else (.029, 180)), True))
            less = {k: [q for q in v if len(q[4])] for k, v in less.items()}
            for (part, skin), v in raw.items() if middle else ():  # every part that changes with distance has something in the far model too
                if not any(p == part for (p, _), w in less.items() if w):
                    less[part, skin] = [thinner(shared, v[0], .029, 180)]
            there = {f"{s}{self.tie}{p}": (s, *shared.order(shared.weld(v))) for (p, s), v in sorted(less.items()) if v}
            shared.glb((PICS(self.me) if WORK else out) / "far.glb", there)
            if more:
                ways((PICS(self.me) if WORK else out) / "far.glb", more(self, there, less))
            print(f"{self.me}, far: {sum(len(v[5]) for v in there.values()):,} triangles")
        if middle:
            half, i = {}, {}
            for part, skin, *_, who in self.rows:
                k = i[part, skin] = i.get((part, skin), -1) + 1
                half.setdefault((part, skin), []).append(thinner(shared, raw[part, skin][k], *middle[0](who)))
            pieces = half
            half = {f"{s}{self.tie}{p}": (s, *shared.order(shared.weld(v))) for (p, s), v in sorted(half.items())}
            shared.glb((PICS(self.me) if WORK else out) / "middle.glb", half)
            if more:
                ways((PICS(self.me) if WORK else out) / "middle.glb", more(self, half, pieces))
            box = {}
            for part, skin, P, *_ in self.rows:
                if part[-1].isdigit():
                    a, d = np.degrees(np.arctan2(P[:, 0], -P[:, 2])) % 360, np.hypot(P[:, 0], P[:, 2])
                    b = box.setdefault(part, [360, 0, 99, 0])
                    box[part] = [min(b[0], a.min()), max(b[1], a.max()), min(b[2], d.min()), max(b[3], d.max())]
            nearer = middle[3] if len(middle) > 3 else {}  # a rich part may change sooner
            steps = [dict(part=k, sector=[round(float(v), 2) for v in b], near=nearer.get(k, middle[1]), middle=middle[2]) for k, b in sorted(box.items())]
            for at_ in {out, PICS(self.me)}:
                (at_ / "steps.json").write_text(json.dumps(steps, indent=1), encoding="utf-8")
            info |= {"middle": "middle.glb", "steps": "steps.json"}
            print(f"{self.me}, middle: {sum(len(v[5]) for v in half.values()):,} triangles; {len(steps)} parts change at {middle[1]} and {middle[2]} m")
        np.savez(out / "room.npz", names=list(mesh), skins=[v[0] for v in mesh.values()], **{f"{m}/{q}": a.astype(np.int32 if q == "I" else np.float32) for m, v in mesh.items() for q, a in zip("PNTLI", v[1:])})
        used = {v[0] for v in mesh.values()}
        lost = used - set(table)
        q = {"id": self.me, "skins": {s: table[s] for s in sorted(used & set(table))}, "lamps": [{k: v for k, v in l.items() if k in ("at", "size", "power", "kind")} for l in self.lamps if l["kind"] != "wash"], "stands": self.places(), "moves": {}, **info}
        q["beams"] = [{"at": r3(l["at"]), "to": r3(l["to"]), "power": r3([l["power"] * c for c in l["colour"]]), "size": r3(l["size"]), "spread": l["spread"]} for l in self.lamps if l["kind"] != "lamp"]  # metal shows a lamp only if it stands here
        (PICS(self.me) / "room.json").write_text(json.dumps(q, indent=1), encoding="utf-8")
        if WORK:
            self.hand_over(mesh, table)
        (out / "room.json").write_text(json.dumps(q, indent=1), encoding="utf-8")
        (out / "scene.json").write_text(json.dumps({"lamps": self.lamps, "guests": self.guests}), encoding="utf-8")
        n = sum(len(v[5]) for v in mesh.values())
        print(f"{self.me}: {n:,} triangles, {len(mesh)} meshes, {len(charts)} charts, {20 * k_:.0f} points a metre, by part {self.tally(0)}")
        print("  ", ", ".join(f"{a} {b:,}" for a, b in self.tally().items()))
        if lost:
            print("   without pictures:", sorted(lost))
        return mesh
