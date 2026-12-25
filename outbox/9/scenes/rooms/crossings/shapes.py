"""The Crossings: eight small rounds at the foot of the core, their sixteen bridges to the bells, the joints to the core's two doors and to the causeway.

Every piece is made three times from the same measures (near, middle, far); the three share their place in the light picture."""
import json
import math
import os
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, os.environ.get("METAL_TOOLS") or str(HERE.parent / "tools"))
from form import PLAN
from solid import Parts, faces

ME = "crossings"
R = 2.30                 # the round's edge, as in the plan
RAIL = 2.22              # the line the posts stand on
CORE = 25.90             # the core's wall
HALF, WIDER = 1.10, 1.28 # half a bridge's width at the round and at the bell
IN = .07                 # the rail stands so far inside the bridge's edge
DOOR, CAUSE = 1.30, 1.36 # half the open rail at the core's doors (their way is 2.4 m) and at the causeway (2.6 m)
PORCH = dict(half=1.20, spring=2.10, crown=2.42, back=25.86, front=26.42)  # from the core's two outer doors to the round: walls and ceiling over the sill
FRAME = dict(side=1.34, top=2.56)  # inner line of the square frame; it is 12 cm broad
RISE = .035              # a bridge's rise in its middle, for each metre of its length
PITCH = .104             # bars from middle to middle: no gap wider than 9 cm
TOP, SUB, LOW = 1.024, .925, .078
BELLS = {b["id"]: b for b in PLAN["bells"]}
STEPS = ("near", "middle", "far")
unit = lambda v: np.asarray(v, float) / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
flat3 = lambda p, y=0.0: np.stack(np.broadcast_arrays(np.asarray(p, float)[..., 0], y, np.asarray(p, float)[..., 1]), -1)


def reach(poly, o, u):
    """From o along u to the edge of a bell's floor."""
    a = np.asarray(poly, float)
    b = np.roll(a, -1, 0) - a
    d = b[:, 0] * u[1] - b[:, 1] * u[0]
    e = a - o
    with np.errstate(divide="ignore", invalid="ignore"):
        s = (b[:, 0] * e[:, 1] - b[:, 1] * e[:, 0]) / d
        t = (u[0] * e[:, 1] - u[1] * e[:, 0]) / d
    return float(s[(t >= 0) & (t <= 1) & (s > 0)].min())


class Bridge:
    """Runs from the round's edge to the edge of a bell's floor; v goes across from -1 to 1, t along from 0 to 1."""

    def __init__(self, bell, c):
        self.id, self.c = bell, c
        b = BELLS[bell]
        self.u = unit(np.array(b["centre"], float) - c)
        self.n = np.array([-self.u[1], self.u[0]])
        self.az = math.degrees(math.atan2(self.u[0], -self.u[1])) % 360
        self.vs = np.linspace(-1, 1, 33)
        self.ends = np.array([reach(b["floor"], c + self.n * v * WIDER, self.u) for v in self.vs])
        self.long = float(self.ends[16] - R)
        self.high = RISE * self.long

    def wide(self, t):
        t = np.asarray(t, float)
        return HALF + (WIDER - HALF) * t * t * (3 - 2 * t)

    def place(self, t, v, y=0.0, more=0.0):
        """more: metres beyond the end, for the shoe."""
        t, v = np.broadcast_arrays(np.asarray(t, float), np.asarray(v, float))
        s0, s1 = np.sqrt(R * R - (v * HALF) ** 2), np.interp(v, self.vs, self.ends)
        s, w = s0 + (s1 - s0) * t + more, v * self.wide(np.clip(t, 0, 1))
        p = self.c + self.u * s[..., None] + self.n * w[..., None]
        return flat3(p, y + self.high * np.sin(np.pi * np.clip(t, 0, 1)) ** 2), s, w


class Round:
    def __init__(self, k):
        self.k, self.az = k, 45 * k
        a = math.radians(self.az)
        self.out, self.c = np.array([math.sin(a), -math.cos(a)]), np.array([math.sin(a), -math.cos(a)]) * 28.75
        self.side = np.array([-self.out[1], self.out[0]])
        self.bridges = [Bridge(d["b"], self.c) for d in PLAN["doors"] if d["a"] == f"cross-{k}" and d["b"] in BELLS]
        half = lambda w, r: math.degrees(math.asin(w / r))
        self.gaps = [(b.az, HALF, HALF - IN, b) for b in self.bridges]
        if k in (0, 4):
            self.gaps.append(((self.az + 180) % 360, DOOR, DOOR, "core"))
        if k == 4:
            self.gaps.append((float(self.az), CAUSE, CAUSE, "causeway"))
        self.gaps.sort(key=lambda g: g[0])
        self.half = half

    def at(self, r, az, y=0.0):
        a = np.radians(np.asarray(az, float))
        r = np.asarray(r, float)
        return np.stack(np.broadcast_arrays(self.c[0] + r * np.sin(a), y, self.c[1] - r * np.cos(a)), -1)


class Maker:
    """Draws one round in one step."""

    def __init__(self, q, o, step):
        self.q, self.o, self.step, self.i = q, o, step, STEPS.index(step)
        self.tag, self.lights = f"c{o.k}", []

    def pick(self, *v):
        return v[self.i]

    def name(self, n):
        """The shared exporter puts into the middle list whatever is not named to be left out."""
        return "near-" + n if self.i == 0 else n

    def add(self, name, skin, P, T, chart, out=None, N=None, L=None):
        P = np.asarray(P, float)
        if N is None:
            N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))
            N = unit(N)
        T, name = np.asarray(T, float), self.name(name)
        self.q.add(name, f"{skin}@{self.tag}", P, np.broadcast_to(N, P.shape), T, faces(*P.shape[:2]), out=out, L=T if L is None else L, chart=f"{self.tag}:{chart}", only=self.step)
        m = self.q.m[(name, f"{skin}@{self.tag}")][-1]
        m["grid"] = None  # every step is drawn as it should be; nothing is thinned again

    def turned(self, name, skin, prof, at, n, chart, axis=None):
        """A turned part; corners sharper than 40 degrees stay sharp."""
        q = np.asarray(prof, float)
        d = np.diff(q, axis=0)
        l = np.maximum(np.linalg.norm(d, axis=1), 1e-9)
        e = d / l[:, None]
        s = np.r_[0, np.cumsum(l)]
        cut = [0, *[i + 1 for i in range(len(e) - 1) if e[i] @ e[i + 1] < .77], len(q) - 1]
        a = np.linspace(0, 2 * np.pi, n + 1)
        way = 1 if q[-1, 1] >= q[0, 1] else -1
        for i, j in zip(cut[:-1], cut[1:]):
            m = np.stack([e[i:j, 1], -e[i:j, 0]], 1) * way
            m = unit(np.concatenate([m[:1], m[:-1] + m[1:], m[-1:]]))
            r, y = q[i:j + 1, :1], q[i:j + 1, 1:]
            P = np.stack([r * np.sin(a) + at[0], np.repeat(y, n + 1, 1) + at[1], -r * np.cos(a) + at[2]], -1)
            N = np.stack([m[:, :1] * np.sin(a), np.repeat(m[:, 1:], n + 1, 1), -m[:, :1] * np.cos(a)], -1)
            # the picture goes round by a radius between the middle and the widest of this stretch, so that neither is pulled more than 2 to 1
            big = max(float(((q[i:j, 0] + q[i + 1:j + 1, 0]) / 2 * l[i:j]).sum() / l[i:j].sum() * q[i:j + 1, 0].max()) ** .5, .004)
            T = np.stack([np.repeat((a * big)[None], j - i + 1, 0), np.repeat(s[i:j + 1, None], n + 1, 1)], -1)
            self.add(name, skin, P, T, chart, out=N.reshape(-1, 3), N=N)

    def tube(self, name, skin, C, r, n, chart, flat=1.0):
        C = np.asarray(C, float)
        t = unit(np.gradient(C, axis=0))
        A = unit(np.array([0, 1.0, 0]) - t * t[:, 1:2])
        B = np.cross(t, A)
        g = np.linspace(0, 2 * np.pi, n + 1)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        off = np.cos(g)[None, :, None] * A[:, None] * flat + np.sin(g)[None, :, None] * B[:, None]
        N = unit(np.cos(g)[None, :, None] * A[:, None] / flat + np.sin(g)[None, :, None] * B[:, None])
        self.add(name, skin, C[:, None] + r * off, np.stack(np.broadcast_arrays(s[:, None], g[None] * r), -1), chart, out=N.reshape(-1, 3), N=N)

    # ------------------------------------------------------------------ the round itself

    def floor(self):
        o, n = self.o, self.pick(5.0, 12.0, 30.0)
        # sectors: each bridge's metal runs from the middle to the bridge, bronze plates lie between
        marks = []
        for az, w, _, b in o.gaps:
            h = o.half(w, R)
            marks.append((az - h, az + h, b))
        marks.sort(key=lambda m: m[0])
        spans = []
        for i, (a0, a1, b) in enumerate(marks):
            spans.append((a0, a1, b))
            nx = marks[(i + 1) % len(marks)][0] + (360 if i == len(marks) - 1 else 0)
            if nx - a1 > .05:
                spans.append((a1, nx, None))
        for j, (a0, a1, b) in enumerate(spans):
            a = np.linspace(a0, a1, max(1, math.ceil((a1 - a0) / n - 1e-6)) + 1)
            metal = isinstance(b, Bridge)
            rr = np.array([.46, R])
            P = o.at(rr[:, None], a[None])
            if metal:
                d = P[..., [0, 2]] - o.c
                T = np.stack([d @ b.n + 1.30, d @ b.u], -1)
                skin = "deck-" + b.id
            else:
                d = P[..., [0, 2]] - o.c
                T, skin = np.stack([d @ o.side, d @ o.out], -1), "plate"
            self.add("floor", skin, P, T, f"floor{j}", N=[0, 1.0, 0])
            if self.i < 2:  # a brass fillet on each joint of two metals
                for e in (a0,):
                    t = o.at(1.0, e)[[0, 2]] - o.c
                    s = np.array([-t[1], t[0]])
                    x = np.array([-.011, .011])
                    X = np.stack([o.c + t * r + s * v for r in (.45, R - .002) for v in x]).reshape(2, 2, 2)
                    self.add("floor", "brass", flat3(X, .0022), np.array([[(0, 0), (.022, 0)], [(0, 1.85), (.022, 1.85)]]), f"fillet{j}", N=[0, 1.0, 0])
        self.turned("floor", "brass", [(.47, 0), (.465, .004), (.40, .006), (.385, .0035), (.30, .0035), (.285, .007), (.17, .008), (.155, .004), (.06, .004), (.05, .009), (0, .010)] if self.i < 2 else [(.47, 0), (0, .009)], (o.c[0], 0, o.c[1]), self.pick(40, 20, 8), "seal")
        # edge and underside: a shallow cast dish with ribs
        a = np.linspace(0, 360, self.pick(49, 25, 13))
        prof = [(R, 0), (R + .012, -.012), (R + .012, -.05), (R - .02, -.07), (R - .02, -.17), (R, -.19), (R - .02, -.22), (R - .30, -.34), (.5, -.50), (0, -.52)] if self.i < 2 else [(R, 0), (R, -.20), (R - .30, -.34), (0, -.52)]
        for i, ((r0, y0), (r1, y1)) in enumerate(zip(prof[:-1], prof[1:])):
            m = unit(np.array([y0 - y1, r1 - r0]) * [1, 1]) if r0 != r1 or y0 != y1 else np.array([1, 0])
            s, c = np.sin(np.radians(a)), np.cos(np.radians(a))
            P = np.stack([o.at(r0, a, y0), o.at(r1, a, y1)])
            N = np.stack([m[0] * s, np.full(len(a), -abs(m[1]) if i > 0 else m[1]), -m[0] * c], -1)
            L0 = math.hypot(r1 - r0, y1 - y0)
            v0 = sum(math.hypot(p[0] - q[0], p[1] - q[1]) for p, q in zip(prof[:i], prof[1:i + 1]))
            self.add("under", "bronze", P, np.stack([np.repeat((np.radians(a) * max(r0, 1.2))[None], 2, 0), np.repeat([[v0], [v0 + L0]], len(a), 1)], -1), f"dish{0 if y0 > -.21 else 1}", N=np.broadcast_to(N, P.shape))
        if self.i < 2:
            for j in range(16):
                e = o.az + 11.25 + 22.5 * j
                self.web(f"rib{j}", e, [(.55, -.49), (R - .32, -.33), (R - .34, -.44), (R - .9, -.53), (.62, -.60)], .035)
        # two consoles from the core carry the round
        for j, w in enumerate((-.92, .92)):
            self.console(j, w)

    def slab(self, name, skin, F, B, chart):
        """A flat casting between two alike outlines."""
        F, B = np.asarray(F, float), np.asarray(B, float)
        n = unit((F - B).mean(0))
        for P, m, z in ((F, n, 0), (B, -n, 1)):
            c = P.mean(0)
            u = unit(P[1] - P[0])
            v = np.cross(n, u)
            K = np.stack([(P - c) @ u, (P - c) @ v], -1)
            I = clip(K)
            self.q.add(self.name(name), f"{skin}@{self.tag}", P, np.broadcast_to(m, P.shape), K, I, L=K, chart=f"{self.tag}:{chart}{z}", only=self.step)
        k = len(F)
        l = np.r_[0, np.cumsum(np.linalg.norm(np.roll(F, -1, 0) - F, axis=1))]
        w = float(np.linalg.norm((F - B).mean(0)))
        mid = (F + B).mean(0) / 2
        area = np.cross(F - F[0], np.roll(F, -1, 0) - F[0]).sum(0) @ n
        for i in range(k):
            j = (i + 1) % k
            m = unit(np.cross(F[j] - F[i], n)) * (1 if area > 0 else -1)
            self.add(name, skin, np.array([[F[i], F[j]], [B[i], B[j]]]), np.array([[(l[i], 0), (l[i + 1], 0)], [(l[i], w), (l[i + 1], w)]]), f"{chart}e", N=m)

    def web(self, chart, az, line, thick):
        a = math.radians(az)
        d, s = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
        c = np.array([self.o.c[0], 0, self.o.c[1]])
        F = np.array([c + d * r + [0, y, 0] + s * thick / 2 for r, y in line])
        self.slab("under", "bronze", F, F - s * thick, chart)

    def console(self, j, w):
        o = self.o
        d, s = np.array([o.out[0], 0, o.out[1]]), np.array([o.side[0], 0, o.side[1]])
        base = d * CORE + s * w
        n = self.pick(9, 5, 3)
        t = np.linspace(0, 1, n)
        low = np.stack([-.02 + 4.1 * t, -1.42 + .82 * np.sin(np.pi / 2 * t) ** .8], 1)     # the bow under the arm
        top = np.array([(4.08, -.47), (1.2, -.42), (.80, -.36), (.55, -.30), (-.02, -.24)]) if self.i < 2 else np.array([(4.08, -.47), (.55, -.30), (-.02, -.24)])
        line = np.concatenate([low, top])
        F = np.array([base + d * x + [0, y, 0] + s * .055 for x, y in line])
        self.slab("console", "bronze", F, F - s * .11, f"console{j}")
        if self.i < 2:  # flanges below and a foot plate on the core
            x = np.array([-.10, .10])
            P = np.stack([base + d * p[0] + [0, p[1] - .012, 0] + s * v for v in x for p in low]).reshape(2, n, 3)
            l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(low, axis=0), axis=1))]
            self.add("console", "bronze", P, np.stack([np.repeat(l[None], 2, 0), np.repeat(x[:, None], n, 1)], -1), f"flange{j}", out=np.array([0, -1.0, 0]) - d * 0)
            P2 = P + [0, .024, 0]
            self.add("console", "bronze", P2, np.stack([np.repeat(l[None], 2, 0), np.repeat(x[:, None], n, 1) + .3], -1), f"flange{j}", out=np.array([0, 1.0, 0]))
            P3 = np.stack([base + d * a + [0, y - .004, 0] + s * v for v in x for a, y in top[::-1]]).reshape(2, len(top), 3)
            self.add("console", "bronze", P3, np.stack([np.repeat(top[::-1][None, :, 0], 2, 0), np.repeat(x[:, None], len(top), 1) + .6], -1), f"flangetop{j}", out=np.array([0, 1.0, 0]))
            self.block("console", "bronze", base + d * .03 + [0, -.84, 0], s, d, (.17, .66, .035), f"foot{j}")
            if self.i == 0:
                for y in (-.30, -.62, -1.06, -1.38):
                    for v in (-.125, .125):
                        self.stud(base + d * .065 + s * v + [0, y, 0], d, .024, f"stud{j}")

    def stud(self, p, axis, r, chart):
        u = unit(np.cross(axis, [0, 1.0, 0]) if abs(axis[1]) < .9 else np.array([1.0, 0, 0]))
        v = np.cross(axis, u)
        a = np.linspace(0, 2 * np.pi, 9)
        ring = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v
        P = np.stack([p + ring * r, p + ring * r * .72 + axis * r * .55, p + ring * 0 + axis * r * .72])
        N = np.stack([ring, unit(ring * .6 + axis), np.broadcast_to(axis, ring.shape)])
        self.add("stud", "bronze", P, np.stack(np.broadcast_arrays(a[None] * r, np.array([[0], [r], [2 * r]])), -1), chart, out=N.reshape(-1, 3), N=N)

    def block(self, name, skin, c, a, d, h, chart):
        """A box: half sizes h along a, up and d."""
        up = np.array([0, 1.0, 0])
        for i, (n, u, v, hn, hu, hv) in enumerate(((d, a, up, h[2], h[0], h[1]), (a, d, up, h[0], h[2], h[1]), (-a, d, up, h[0], h[2], h[1]), (up, a, d, h[1], h[0], h[2]), (-up, a, d, h[1], h[0], h[2]))):
            P = np.array([[c + n * hn + u * x * hu + v * y * hv for x in (-1, 1)] for y in (-1, 1)])
            self.add(name, skin, P, np.array([[(x * hu + 1, y * hv) for x in (-1, 1)] for y in (-1, 1)]), f"{chart}{i}", N=n)

    # ------------------------------------------------------------------ bridges and joints

    def bridge(self, i, b):
        t, v = np.linspace(0, 1, self.pick(13, 9, 3)), np.linspace(-1, 1, self.pick(5, 5, 3))
        P, s, w = b.place(t[:, None], v[None])
        self.add("deck", "deck-" + b.id, P, np.stack([w + 1.30, s], -1), f"deck{i}", out=np.array([0, 1.0, 0]))
        deep = lambda t: -.24 - .10 * (1 - np.sin(np.pi * t)) ** 2      # the beam is a flat bow: deepest at its ends
        for e in (-1, 1):
            A, sa, _ = b.place(t, e)
            B = A.copy()
            B[:, 1] = deep(t) + A[:, 1]
            rows = [A, A + [0, -.045, 0], A + [0, -.055, 0] - flat3(b.n * e * .03), B - flat3(b.n * e * .03)] if self.i < 2 else [A, B]
            h = [np.zeros(len(t)) + A[:, 1] - r[:, 1] for r in rows]
            for j, (p, q) in enumerate(zip(rows[:-1], rows[1:])):
                m = [0, -1.0, 0] if j == 1 else flat3(b.n * e)
                self.add("deck", "brass" if j == 0 and self.i < 2 else "bronze", np.stack([p, q]), np.stack([np.stack([sa, sa]), np.stack([h[j], h[j + 1]])], -1), f"beam{i}{e}{j if self.i < 2 else 2}", out=m)
        P, s, w = b.place(t[:, None], v[None][:, ::max(1, len(v[0:]) // 4)] if self.i < 2 else v[None])
        P[..., 1] += deep(t)[:, None]
        self.add("deck", "bronze", P, np.stack([w, s], -1), f"soffit{i}", out=np.array([0, -1.0, 0]))
        # the shoe laps the bell's floor by 6 cm
        v = np.linspace(-1, 1, self.pick(13, 7, 3))
        prof = [(-.075, 0), (-.065, .008), (.055, .008), (.065, 0)] if self.i < 2 else [(-.07, .006), (.06, .006)]
        row = [b.place(1.0, v, y, m)[0] for m, y in prof]
        x = v * WIDER
        for j, (p, q) in enumerate(zip(row[:-1], row[1:])):
            m, y0, y1 = prof[j][0], prof[j][0], prof[j + 1][0]
            self.add("shoe", "brass", np.stack([p, q]), np.stack([np.stack([x, x]), np.stack([x * 0 + y0, x * 0 + y1])], -1), f"shoe{i}", out=np.array([0, 1.0, 0]))

    def rails(self):
        """All rails of the round: along the arcs between two openings, along both sides of each bridge, and the short wings to the core and the causeway."""
        o, runs, corners = self.o, [], {}
        ends = [(az - o.half(h, RAIL), az + o.half(h, RAIL), b) for az, _, h, b in o.gaps]
        joint = []
        for i, (a0, a1, b) in enumerate(ends):
            nx = ends[(i + 1) % len(ends)]
            n0 = nx[0] + (360 if i == len(ends) - 1 else 0)
            if (n0 - a1) * math.pi / 180 * RAIL < .30:  # too short for a rail: one post serves both openings
                m = (a1 + n0) / 2
                joint.append((i, m, m))
            else:
                joint.append((i, a1, n0))
                k = max(2, math.ceil((n0 - a1) / self.pick(6.0, 12.0, 22.0)) + 1)
                runs.append(("arc", f"arc{i}", o.at(RAIL, np.linspace(a1, n0, k)), None))
        for i, a1, n0 in joint:
            for (_, _, b), az, e, w in ((ends[i], a1, 1, "a"), (ends[(i + 1) % len(ends)], n0, -1, "b")):
                p = o.at(RAIL, az)
                tag = f"{w}{i}"
                if isinstance(b, Bridge):
                    t = np.linspace(0, 1, self.pick(9, 5, 3))
                    v = e * (b.wide(t) - IN) / b.wide(t)
                    q, _, _ = b.place(t, v)
                    q = np.concatenate([p[None], q[1:]])
                    last = b.place(1.0, v[-1], 0, -.05)[0]
                    q[-1] = last
                    runs.append(("side", tag, q, None))
                elif b == "core":
                    s = np.sign((p[[0, 2]]) @ o.side)
                    z = flat3(o.out * (PORCH["front"] - .03) + o.side * s * 1.33)
                    runs.append(("wing", tag, np.stack([p, z]), None))
                else:
                    s = np.sign((p[[0, 2]]) @ o.side)
                    z = flat3(o.out * 32.0 + o.side * s * 1.50, -.012)
                    runs.append(("wing", tag, np.stack([p, z]), None))
        done = {}
        for kind, tag, C, _ in runs:
            self.rail(tag, C, kind, done)

    def rail(self, tag, C, kind, done):
        o = self.o
        fine = np.concatenate([np.linspace(a, b, 40, endpoint=False) for a, b in zip(C[:-1], C[1:])] + [C[-1:]])
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(fine[:, [0, 2]], axis=0), axis=1))]
        long = s[-1]
        at = lambda x: np.stack([np.interp(x, s, fine[:, i]) for i in range(3)], -1)
        up = np.array([0, 1.0, 0])
        name = "rail"
        self.tube(name, "brass", C + up * TOP, .026, self.pick(9, 5, 3), f"hand{tag}", .86)
        if self.i < 2:
            self.tube(name, "brass", C + up * SUB, .0105, self.pick(5, 3), f"sub{tag}")
            self.tube(name, "brass", C + up * LOW, .0125, self.pick(5, 3), f"low{tag}")
        # posts at both ends and at most 1.25 m apart
        k = max(1, math.ceil(long / 1.25 - .02))
        stops = np.linspace(0, long, k + 1)
        for j, x in enumerate(stops):
            p = at(x)
            key = tuple(np.round(p[[0, 2]], 2))
            if key in done:
                continue
            done[key] = 1
            mid = unit(o.c - p[[0, 2]]) if kind != "side" else unit(self.nearest(p))
            self.post(f"{tag}-{j}", p, mid, lamp=not (kind == "wing" and j == k))
        # kerb under the rail
        t = np.gradient(C, axis=0)
        t[:, 1] = 0
        m = unit(np.cross(unit(t), up))
        kerb = [(-.05, -.004), (-.05, .026), (-.040, .036), (.040, .036), (.05, .026), (.05, -.004)] if self.i == 0 else [(-.05, -.004), (-.05, .036), (.05, .036), (.05, -.004)]
        if self.i < 2:
            l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
            for j, (a, b) in enumerate(zip(kerb[:-1], kerb[1:])):
                P = np.stack([C + m * a[0] + up * a[1], C + m * b[0] + up * b[1]])
                nn = m * (b[1] - a[1]) * -1 + up * (b[0] - a[0])
                self.add("kerb", "bronze", P, np.stack([np.stack([l, l]), np.stack([l * 0 + j * .05, l * 0 + (j + 1) * .05])], -1), f"kerb{tag}", N=unit(np.stack([nn, nn])))
        # bars, a small collar on each, and little bells under the upper rail
        for a, b in zip(stops[:-1], stops[1:]):
            n = max(1, round((b - a) / PITCH))
            for j in range(1, n):
                x = a + (b - a) * j / n
                p, d = at(x), unit(at(min(x + .02, long)) - at(max(x - .02, 0)))
                d[1] = 0
                d = unit(d)
                if self.i == 2 and j % 2:
                    continue
                self.bar(p, d, f"bar{tag}-{a:.2f}-{j}", j % 2)
                if self.i == 0 and j % 4 == 2:
                    y = a + (b - a) * (j + .5) / n
                    if j + 1 <= n:
                        self.jingle(at(min(y, long)) + up * (SUB - .010), f"bell{tag}-{a:.2f}-{j}")

    def nearest(self, p):
        """On a bridge the lamps look to its middle line."""
        b = min(self.o.bridges, key=lambda b: abs((p[[0, 2]] - self.o.c) @ b.n) - (100 if (p[[0, 2]] - self.o.c) @ b.u > 1 else 0))
        return -b.n * np.sign((p[[0, 2]] - self.o.c) @ b.n)

    def bar(self, p, d, chart, ring=True):
        up, n = np.array([0, 1.0, 0]), np.cross(d, [0, 1.0, 0])
        w = self.pick(.0078, .0078, .013)
        y0, y1 = (LOW, SUB) if self.i < 2 else (.03, TOP)
        dirs = [d + n, n - d, -d - n, d - n] if self.i == 0 else [n + d * .6, n - d * 1.2, -n] if self.i == 1 else [n, -n]
        if self.i == 2:
            for k, m in enumerate(dirs):
                P = np.array([[p + d * w + up * y0, p - d * w + up * y0], [p + d * w + up * y1, p - d * w + up * y1]])
                self.add("bars", "bronze", P, np.array([[(k * .012, y0), (k * .012 + .011, y0)], [(k * .012, y1), (k * .012 + .011, y1)]]), chart, N=m, L=np.array([[(k * .06, y0), (k * .06 + .06, y0)], [(k * .06, y1), (k * .06 + .06, y1)]]))
            return
        q = [p + unit(v) * w * (1.2 if self.i else 1.3) for v in dirs]
        for k in range(len(q)):
            a, b = q[k], q[(k + 1) % len(q)]
            m = unit((a + b) / 2 - p)
            self.add("bars", "bronze", np.array([[a + up * y0, b + up * y0], [a + up * y1, b + up * y1]]), np.array([[(k * .012, y0), (k * .012 + .011, y0)], [(k * .012, y1), (k * .012 + .011, y1)]]), chart, N=m, L=np.array([[(k * .06, y0), (k * .06 + .06, y0)], [(k * .06, y1), (k * .06 + .06, y1)]]))
        if self.i == 0 and ring:
            self.turned("bars", "brass", [(.0105, .488), (.0205, .510), (.0105, .532)], p, 6, chart + "c")

    def jingle(self, p, chart):
        self.turned("bells", "brass", [(.0205, -.066), (.0150, -.044), (.0105, -.024), (.002, -.016)], p, 7, chart)
        self.turned("bells", "brass", [(.0026, -.019), (.0026, .002)], p, 3, chart + "s")  # the wire it hangs on
        self.turned("bells", "bronze", [(0, -.052), (.0195, -.0655)], p, 7, chart + "i")

    def post(self, tag, p, look, lamp=True):
        n = self.pick(10, 5, 4)
        prof = [(.056, -.02), (.056, .050), (.036, .078), (.0235, .16), (.0235, .80), (.040, .890) , (.029, .955), (.041, 1.000), (.041, 1.050), (.030, 1.062)]
        head = [(.030, 1.062), (.043, 1.090), (.046, 1.115), (.034, 1.142), (0, 1.172)]
        if self.i == 1:
            prof, head = [prof[k] for k in (0, 1, 3, 9)], [head[k] for k in (0, 2, 4)]
        if self.i == 2:
            prof, head = [(.040, 0), (.030, 1.06)], [(.044, 1.06), (0, 1.17)]
        self.turned("post", "bronze", prof, p, n, f"post{tag}")
        self.turned("post", "brass", head, p, n, f"head{tag}")
        if not lamp:
            return
        d = np.array([look[0], 0, look[1]])
        c = p + d * .098 + [0, .245, 0]
        if self.i < 2:
            self.tube("lamp", "brass", np.array([p + d * .02 + [0, .315, 0], p + d * .06 + [0, .330, 0], c + [0, .068, 0]]), .0065, self.pick(6, 3), f"arm{tag}")
        hood = [(.050, .012), (.047, .030), (.030, .056), (.012, .066), (0, .070)] if self.i == 0 else [(.050, .012), (.030, .056), (0, .070)] if self.i == 1 else None
        if hood:
            self.turned("lamp", "brass", hood, c, self.pick(12, 5), f"hood{tag}")
            self.turned("lamp", "bronze", [(0, .052), (.049, .013)], c, self.pick(12, 5), f"hoodin{tag}")
        self.turned("lampglass", "lampglass", [(0, -.026), (.017, -.018), (.021, .002), (.015, .022), (0, .030)] if self.i < 1 else [(0, -.028), (.024, 0), (0, .03)], c, self.pick(7, 4, 4), f"glass{tag}")
        if self.i == 0:
            self.lights.append(dict(name="low", kind="POINT", at=(c + [0, -.004, 0]).round(4).tolist(), power=1.0, colour=[1, .70, .40], size=.03))

    def joints(self):
        """Sills: from the floor of the stairs' passage to the round, and a bevel down to the causeway's deck."""
        o = self.o
        for _, w, _, b in o.gaps:
            if b == "core":
                n = self.pick(13, 7, 3)
                x = np.linspace(-1.42, 1.42, n)
                a = o.out * CORE * .9985 + o.side * x[:, None]
                r = 28.75 - np.sqrt((R + .0) ** 2 - x ** 2)
                c = o.out * r[:, None] + o.side * x[:, None]
                P = flat3(np.stack([a, c]))
                self.add("sill", "plate", P, np.stack([np.stack([x, x]), np.stack([x * 0 + CORE, r]) - 28.75], -1), "sill", N=[0, 1.0, 0])
                P2 = P - [0, .05, 0]
                for e in (0, -1):
                    self.add("sill", "bronze", np.stack([P[:, e], P2[:, e]]), np.array([[(0, 0), (.9, 0)], [(0, .05), (.9, .05)]]), "silledge", N=flat3(o.side * (-1 if e == 0 else 1)))
                if self.i < 2:
                    y = np.array([25.88, 25.90, 26.02, 26.04])
                    z = np.array([.0, .008, .008, .0])
                    for j in range(3):
                        Q = np.stack([flat3(o.out * y[j + g] + o.side * np.array([-1.29, 1.29])[:, None], z[j + g]) for g in (0, 1)])
                        self.add("shoe", "brass", Q, np.array([[(0, y[j] - 25), (2.58, y[j] - 25)], [(0, y[j + 1] - 25), (2.58, y[j + 1] - 25)]]), "coreshoe", out=np.array([0, 1.0, 0]))
                self.porch()
            if b == "causeway":
                x = np.linspace(-1.36, 1.36, self.pick(13, 7, 3))
                r = np.sqrt(R ** 2 - x ** 2)
                row = [flat3(o.c + o.side * x[:, None] + o.out * (r + m)[:, None], y) for m, y in ((-.06, 0.0), (-.05, .008), (.04, .008), (.09, -.013))]
                for j, (p, q) in enumerate(zip(row[:-1], row[1:])):
                    self.add("shoe", "brass", np.stack([p, q]), np.stack([np.stack([x, x]), np.stack([x * 0 + j * .06, x * 0 + (j + 1) * .06])], -1), "causeshoe", out=np.array([0, 1.0, 0]))

    def porch(self):
        """Cheeks and a low arch within a square moulded frame, one casting; it stands on the sill and laps the passage's square end (2.63 m wide, 2.55 m high) on both sides and at both upper corners."""
        o, h, s = self.o, PORCH["half"], PORCH["spring"]
        rise = PORCH["crown"] - s
        big = (h * h + rise * rise) / (2 * rise)
        mid, k = PORCH["crown"] - big, self.pick(17, 9, 5)
        a, b = PORCH["back"], PORCH["front"]
        # section: (metres outwards from the opening, distance from the axis)
        line = [(0, a), (0, b - .015), (.015, b), (.09, b), (.095, b - .02)] if self.i < 2 else [(0, a), (0, b - .02)]
        last = line[-1][0]

        def curve(d):
            g = math.asin((h + d) / (big + d))
            t = np.linspace(-g, g, k)
            arc = np.stack([(big + d) * np.sin(t), mid + (big + d) * np.cos(t)], 1)
            foot = -.03
            return [np.array([(-h - d, foot), arc[0]]), arc, np.array([arc[-1], (h + d, foot)])], [np.array([(-1.0, 0)] * 2), np.stack([np.sin(t), np.cos(t)], 1), np.array([(1.0, 0)] * 2)]
        v = 0.0
        for j, ((d0, r0), (d1, r1)) in enumerate(zip(line[:-1], line[1:])):
            (p, m), (q, _) = curve(d0), curve(d1)
            l = math.hypot(d1 - d0, r1 - r0)
            u = 0.0
            for i in range(3):
                put = lambda c, r: flat3(o.out * r + o.side * c[:, :1], c[:, 1])
                N = flat3(o.out * (d1 - d0) / l + o.side * (-(r1 - r0) / l * m[i][:, :1]), -(r1 - r0) / l * m[i][:, 1])
                w = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p[i], axis=0), axis=1))] + u
                u = w[-1]
                self.add("porch", "bronze", np.stack([put(p[i], r0), put(q[i], r1)]), np.stack([np.stack([w, w]), np.stack([w * 0 + v, w * 0 + v + l])], -1), f"porch{j}{i}", out=np.stack([N, N]).reshape(-1, 3), N=np.stack([N, N]))
            v += l
        # the square frame: its inner line has one point for each point of the arch, so that no edge ends in the middle of another
        side, top = FRAME["side"], FRAME["top"]
        legs, _ = curve(last)
        arch = legs[1]
        y0 = float(arch[0, 1])
        flat = np.linspace(-side, side, k - 2)
        up = np.concatenate([[(-side, y0), (-side, top)], np.stack([flat[1:-1], flat[1:-1] * 0 + top], 1), [(side, top), (side, y0)]])
        put = lambda c, r: flat3(o.out * r + o.side * np.asarray(c)[:, :1], np.asarray(c)[:, 1])
        front = flat3(o.out)
        for i, (p, q) in enumerate(((legs[0], [(-side, -.03), (-side, y0)]), (arch, up), (legs[2], [(side, y0), (side, -.03)]))):
            q = np.asarray(q, float)
            self.add("porch", "bronze", np.stack([put(p, b - .02), put(q, b - .02)]), np.stack([p, q]), f"porchplate{i}", N=front)
        cut = [(0, b - .02), (0, b), (.012, b + .012), (.09, b + .012), (.12, b - .012), (.12, CORE - .02)] if self.i < 2 else [(0, b - .02), (.12, b), (.12, CORE - .02)]
        v = 0.0
        for j, ((e0, r0), (e1, r1)) in enumerate(zip(cut[:-1], cut[1:])):
            l = math.hypot(e1 - e0, r1 - r0)
            outline = lambda e: ([(-side - e, -.08), (-side - e, y0), (-side - e, top + e)], [(-side - e, top + e), *[(x, top + e) for x in flat[1:-1]], (side + e, top + e)], [(side + e, top + e), (side + e, y0), (side + e, -.08)])
            for i, (p, q, m) in enumerate(zip(outline(e0), outline(e1), (np.array([-1.0, 0]), np.array([0, 1.0]), np.array([1.0, 0])))):
                p, q = np.asarray(p, float), np.asarray(q, float)
                N = front * ((e1 - e0) / l) - (r1 - r0) / l * flat3(o.side * m[0], m[1])
                w = p[:, 0] if i == 1 else p[:, 1]
                self.add("porch", "bronze", np.stack([put(p, r0), put(q, r1)]), np.stack([np.stack([w, w]), np.stack([w * 0 + v, w * 0 + v + l])], -1), f"porchframe{j}{i}", N=N)
            v += l
        if self.i < 2:
            y1, m = top + .060, b + .36
            self.tube("lamp", "brass", np.array([flat3(o.out * r, y) for r, y in ((b, y1), (b + .07, y1 + .07), (b + .24, y1 + .10), (m, y1 + .07), (m, y1 + .015))]), .011, self.pick(8, 4), "doorarm")
            c = flat3(o.out * m, y1 - .10)
            for skin, line in (("brass", [(.125, 0), (.118, .035), (.075, .085), (.030, .110), (0, .118)]), ("brass", [(0, .108), (.070, .078), (.123, .001)])):
                self.turned("lamp", skin, line, c, self.pick(20, 8), "doorhood" + str(len(line)))
            self.turned("lampglass", "lampglass", [(0, -.030), (.030, -.018), (.040, .012), (.030, .045), (0, .060)], c, self.pick(12, 6), "doorglass")
            if self.i == 0:
                self.lights.append(dict(name="door", kind="POINT", at=(c + [0, -.045, 0]).round(4).tolist(), power=3.0, colour=[1, .72, .44], size=.04))
        if self.i == 0:
            for x in (-1, 1):
                for y in (.25, .75, 1.25, 1.75, 2.25):
                    self.stud(flat3(o.out * (b + .011) + o.side * x * (side + .05), y), front, .020, f"porchstud{x}{y}")
                for z, size in ((0, .082), (.040, .046)):
                    self.stud(flat3(o.out * (b - .021 + z) + o.side * x * (side - .105), top - .105), front, size, f"porchboss{x}{size}")

    def build(self):
        self.floor()
        for i, b in enumerate(self.o.bridges):
            self.bridge(i, b)
        self.joints()
        self.rails()
        return self.lights


def clip(K):
    """Ears of a flat outline."""
    K = np.asarray(K, float)
    area = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    ix = list(range(len(K)))
    if sum(area(K[0], K[i], K[(i + 1) % len(K)]) for i in range(len(K))) < 0:
        ix.reverse()
    out = []
    while len(ix) > 3:
        best = None
        for j in range(len(ix)):
            a, b, c = ix[j - 1], ix[j], ix[(j + 1) % len(ix)]
            s = area(K[a], K[b], K[c])
            if s <= 1e-9 or any(min(area(K[a], K[b], K[p]), area(K[b], K[c], K[p]), area(K[c], K[a], K[p])) > -1e-12 for p in ix if p not in (a, b, c)):
                continue
            l = max(np.linalg.norm(K[a] - K[b]), np.linalg.norm(K[b] - K[c]), np.linalg.norm(K[c] - K[a]))
            if best is None or s / l ** 2 > best[0]:
                best = (s / l ** 2, j, (a, b, c))
        if best is None:
            raise ValueError("outline crosses itself")
        out.append(best[2])
        ix.pop(best[1])
    return np.array(out + [tuple(ix)])


def bells(q):
    """Only for the pictures: the railings of the bells with their openings, as the bells' makers draw them."""
    from form import Form
    from parts import rail
    from solid import Outline
    s = Parts()
    s.only = "fine"
    for b in BELLS:
        F = Form(b)
        rail(s, F, Outline(F, (), 144), F.floor_r - .18, "bronze", "brass", "bronze", 1.3, posts_n=8, name="onlyrail")
    s.p = {k: v for k, v in s.p.items() if "panel" not in k[0]}
    s.m = {k: v for k, v in s.m.items() if k in s.p}
    q.merge(s)


def build():
    q, lights = Parts(), []
    for k in range(8):
        o = Round(k)
        for s in STEPS:
            lights += Maker(q, o, s).build()
    return q, lights
