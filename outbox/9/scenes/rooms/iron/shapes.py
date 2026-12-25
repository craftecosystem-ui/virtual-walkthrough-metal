import math

import numpy as np

import layout as Y
from form import WORKS
from hall import Hall
from parts import (TAU, arm, ball, below, box, bracket, curve, faces, high, loft, normals, rail, soft, square, top, torus, tube, turned, unit, works)
from solid import Outline

H = Hall("iron", cuts=(0, 90, 180, 270), n=184, **Y.WALL)
F, O, q, C = H.F, H.O, H.q, H.C
lay = q.add


def add(name, skin, P, N, T, I, **k):
    """Lamp mouths and the bell's underside lie almost level: their skin is laid down from above, so that nothing is pulled long."""
    if skin == "lampglow" or name == "edge2":
        p, n = np.asarray(P, float), unit(np.asarray(N, float).reshape(-1, 3).mean(0))
        x = unit(np.cross(n, (0, 0, 1)))
        T = np.stack([p @ x, p @ np.cross(n, x)], -1)
    return lay(name, skin, P, N, T, I, **k)


q.add = add
B = Y.course(F)
CAP = (F.s1, 14.75, 17.35)
CAPFACE = (3, 2)
LOW, HIGH, LEAN = .064, .010, .022
CELL = .115
heads = dict(n=0)


def on(a, s, lift=0.0):
    """Points on the inner face of the bell, `lift` metres off it towards the room; and the normals."""
    a, s = np.broadcast_arrays(np.asarray(a, float), np.asarray(s, float))
    pt = lambda a, s: F.point(a, F.r(F.y_of_s(s)), F.y_of_s(s))
    P, e = pt(a, s), 2e-3
    s1 = np.clip(s + e, 0, F.S[-1])
    N = unit(np.cross(pt(a + e, s) - pt(a - e, s), pt(a, s1) - pt(a, np.maximum(s1 - 2 * e, 0))))
    c = np.array([C[0], 2.0, C[2]]) - P
    N = N * np.where(np.einsum("...i,...i->...", N, c) < 0, -1.0, 1.0)[..., None]
    return P + N * np.asarray(lift, float)[..., None], N


def wide(k, s):
    return F.round / 4 * F.r(F.y_of_s(s))


def cap_uv(a, s):
    from skins import CAPW
    d, f = F.top - s, F.factor(a)
    return np.stack([CAPW / 2 - d * f * np.sin(a), CAPW / 2 + d * f * np.cos(a)], -1)


def edges(k, c):
    if c < len(Y.COURSE):
        return Y.cuts(k, c)
    n = CAPFACE[c - len(Y.COURSE)]
    e = np.arange(n + 1) / n
    e[1:-1] += Y.rng(12, min(k, 2), c).uniform(-.08, .08, n - 1)
    return e


def lift_at(k, c, f, v):
    """Lift of the sheet that lies on top at fraction f of wall k, v from 0 at its lower to 1 at its upper edge."""
    e = edges(k, c)
    i = int(np.clip(np.searchsorted(e, f, "right") - 1, 0, len(e) - 2))
    w = float(wide(k, (list(B[:-1]) + list(CAP))[c]))
    u = (f - e[i]) / (e[i + 1] - e[i])
    if i and (f - e[i]) * w < Y.SIDE:
        i, u = i - 1, 1.0
    low = .030 if c == 0 else LOW
    return low + (HIGH - low) * v + LEAN * u


def plates():
    marks = list(B[:-1]) + list(CAP)
    for k, (a0, x0, wq) in enumerate(Y.walls(F)):
        order = Y.rng(61, k).permutation(8)
        for c in range(len(marks) - 1):
            e, s0, s1 = edges(k, c), marks[c], marks[c + 1]
            cap = c >= len(Y.COURSE)
            for i in range(len(e) - 1):
                w = float(wide(k, s0))
                f1 = min(1.0, e[i + 1] + Y.SIDE / w) if i < len(e) - 2 else 1.0
                nu, nv = (18, 9) if cap else (max(8, int((f1 - e[i]) * w / .22)), 6)
                f = np.linspace(e[i], f1, nu + 1)
                f_ = f.copy()
                if i < len(e) - 2:
                    f_[-1] = f1
                x = x0 + f_ * wq
                lo = Y.low_edge(F, k, c, x) if not cap else s0 - Y.LAP + Y.wave(300 + 10 * min(k, 2) + c, x * 6)
                t = np.r_[0, .03, np.linspace(.12, 1, nv - 1)]
                S = lo[None] + (s1 + .02 - lo[None]) * t[:, None]
                side = Y.wave(900 + 100 * k + 10 * c + i, S[:, -1] * 2) / w * .8 if f1 < 1 else 0
                X = np.repeat(x[None], len(t), 0)
                X[:, -1] += side * wq
                A = F.angle(X)
                u = (f - e[i]) / (e[i + 1] - e[i])
                low = .030 if c == 0 else LOW
                belly = .010 * np.sin(np.pi * t)[:, None] * np.sin(np.pi * np.clip(u, 0, 1))[None]
                D = low + (HIGH - low) * t[:, None] + LEAN * u[None] + belly
                P, _ = on(A, S, D)
                N = H.inward(P)
                along = (X - x0) * F.ref
                if c == 0:
                    j = int(order[i])
                    T = np.stack([(X - x0 - e[i] * wq) * float(F.r(F.lip)) + 2.2 * (j % 4), S + 1.10 * (j // 4)], -1)
                    name, skin = "hem", "hem"
                elif cap:
                    T = cap_uv(A, S)
                    name, skin = "cap", "cap"
                else:
                    T = np.stack([along, F.q(F.y_of_s(S)) * F.ref], -1)
                    name, skin = "wall", "wall" + ("0", "1", "2", "2")[k]
                Lx = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[1], axis=0), axis=1))]
                L = np.stack(np.broadcast_arrays(Lx[None], (S - S.min()) + .10), -1)
                chart = f"plate{k}-{c}-{i}"
                q.add(name, skin, P, N, T, faces(*P.shape[:2]), L=L, chart=chart)
                E = np.stack([P[0], on(A[0], S[0] + .004, D[0] * .5)[0], on(A[0], S[0] + .006, -.004)[0]])
                Q = np.broadcast_to(unit(P[0] - P[1]) * .92 + unit(P[0] - E[2]) * .10, E.shape)
                dep = np.array([.0, .5, 1.0])[:, None] * (D[0] + .004)
                q.add("lap", "layers", E, unit(Q), np.stack(np.broadcast_arrays(Lx[None] + .37 * i, .08 - dep), -1), faces(3, nu + 1), L=np.stack(np.broadcast_arrays(Lx[None], .07 - dep), -1), chart=chart)
                if f1 < 1:
                    R = P[:, -1]
                    E = np.stack([R, on(A[:, -1] - .0003, S[:, -1], D[:, -1] - .034)[0]])
                    Ls = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R, axis=0), axis=1))]
                    Q = np.broadcast_to(unit(P[:, -1] - P[:, -2]), E.shape)
                    q.add("lap", "layers", E, Q, np.stack(np.broadcast_arrays(Ls[None] + .21 * i, np.array([[.08], [.046]])), -1), faces(2, len(t)), L=np.stack(np.broadcast_arrays(Lx[-1] + np.array([[.10], [.13]]), Ls[None] + .10), -1), chart=chart)


def straps():
    u, d = np.array(Y.STRAP).T
    for g in Y.CORNER:
        s = np.r_[0, np.linspace(.25, F.s1, 34), np.linspace(F.s1 + .3, 17.6, 18)]
        half = np.interp(s, [0, F.s1, 17.6], [1, 1, .52])
        r = F.r(F.y_of_s(s))
        rag = np.stack([Y.wave(700 + g, s * 3), Y.wave(800 + g, s * 3)])
        off = u[None] * half[:, None]
        off = off + np.where(u < -.40, rag[0][:, None], np.where(u > .39, rag[1][:, None], 0))
        A = math.radians(g) + off / (F.factor(math.radians(g)) * r)[:, None] * .985
        P, _ = on(A, np.repeat(s[:, None], len(u), 1), np.repeat(d[None], len(s), 0) - np.where((u == -.42) | (u == .42), .004, 0) * (d == 0))
        N = H.inward(P)
        T = np.stack([np.stack([Y.across(k)[2] for k in half]), np.repeat(s[:, None], len(u), 1)], -1)
        q.add("strap", "seam" if g == Y.HOT else "strap", P, N, T + [0 if g == Y.HOT else .3 * (g // 90), 0], faces(len(s), len(u)), L=np.stack([np.repeat((np.r_[0, np.cumsum(np.hypot(np.diff(u), np.diff(d)))])[None], len(s), 0), T[..., 1]], -1), chart=f"strap{g}")


def head(p, n, r, turn, lean, skin, cell=0, big=1.0, name="heads", m=7):
    """A rivet head struck flat by hand: seven sides, never quite round, never quite straight; only a hot one still stands high."""
    z = unit(np.asarray(n, float))
    x = unit(np.cross([0, 1, 0], z) if abs(z[1]) < .95 else np.cross([1, 0, 0], z))
    y = np.cross(z, x)
    z = unit(z + x * lean[0] + y * lean[1])
    a = turn + np.arange(m) * TAU / m
    j = 1 + Y.rng(71, heads["n"]).uniform(-.07, .07, m)
    R, Z, tilt = ((1, .84, .44), (-.10, .40, .60), (.95, .72, .30)) if skin.startswith("hot") else ((1.10, .86, .46), (-.10, .24, .37), (.93, .55, .20))
    way = np.array((1.38, .90, .45)) * (.80 if skin.startswith("hot") else 1)
    V = [p + r * z * (.64 if skin.startswith("hot") else .39)]
    N = [z]
    T = [(0, 0)]
    for rr, zz, tt, ww in zip(R, Z, tilt, way):
        for b, o in zip(a, j):
            d = math.cos(b) * x + math.sin(b) * y
            V.append(p + r * (rr * o * d + zz * z))
            N.append(unit(d * tt + z * math.sqrt(1 - tt * tt)))
            T.append((ww * r * math.cos(b), ww * r * math.sin(b)))
    I = [[1 + 2 * m + i, 1 + 2 * m + (i + 1) % m, 0] for i in range(m)]
    for o in (1, 1 + m):
        for i in range(m):
            b, c, d, e = o + i, o + (i + 1) % m, o + m + i, o + m + (i + 1) % m
            I += [[b, c, e], [b, e, d]]
    T = np.array(T)
    k = heads["n"]
    heads["n"] += 1
    L = T + [CELL * (k % 40 + .5), CELL * (k // 40 + .5)]
    where = [cell * .10 + .05, .05] if skin.startswith("hot") else [.10 * (k % 8) + .05, .05]
    q.add(name, skin, np.array(V), np.array(N), T + where, np.array(I), L=L, chart="heads")
    g = turn + np.arange(6) * TAU / 6
    e = np.stack([np.cos(g), np.sin(g)], 1) * r
    q.add(name, skin, p + e @ np.stack([x, y]) + z * r * .20, np.broadcast_to(z, (6, 3)), e * way[0] + where, np.array([[0, i, i + 1] for i in range(1, 5)]), L=e + [CELL * (k % 40 + .5), CELL * (k // 40 + .5)], chart="heads", only="middle")


def spout(p, n, aim, r, tall, flare=2.0, sides=6, shallow=False, dim=0):
    """A punched hole: the burr stands into the room, and at its bottom lies the light from outside."""
    z = unit(np.asarray(aim, float))
    x = unit(np.cross([0, 1, 0], z) if abs(z[1]) < .95 else np.cross([1, 0, 0], z))
    y = np.cross(z, x)
    a = np.linspace(0, TAU, sides + 1)
    d = np.cos(a)[:, None] * x + np.sin(a)[:, None] * y
    ring = lambda rr, zz: p + rr * d + zz * z
    arc = lambda rr: a * rr
    k = heads["n"]
    heads["n"] += 1
    L0 = np.array([CELL * (k % 40 + .5), CELL * (k // 40 + .5)])
    polar = lambda rr: np.stack([np.cos(a), np.sin(a)], 1) * rr + L0
    out = np.stack([ring(r * flare, -.03), ring(r * (1 + (flare - 1) * .30), tall * .42), ring(r * 1.16, tall)])
    q.add("holes", "scale", out, H_normals(out, d), np.stack([np.stack([arc(r * 1.3), np.full(sides + 1, v)], 1) for v in np.r_[0, np.cumsum(np.linalg.norm(np.diff(out[:, 0], axis=0), axis=1))]]), faces(3, sides + 1), L=np.stack([polar(v) for v in (.050, .044, .038)]), chart="heads")
    rim = np.stack([out[2], ring(r, tall)])
    q.add("holes", "worn", rim, np.broadcast_to(z, rim.shape), np.stack([np.stack([arc(r * 1.1), np.full(sides + 1, v)], 1) for v in (0, r * .16)]), faces(2, sides + 1), L=np.stack([polar(.038), polar(.033)]), chart="heads")
    back = .017 if shallow else .004
    inn = np.stack([ring(r, tall), ring(r, back)])
    q.add("holes", "scale", inn, np.broadcast_to(-d, inn.shape), np.stack([np.stack([arc(r), np.full(sides + 1, v)], 1) for v in (0, tall)]), faces(2, sides + 1), L=np.stack([polar(.033), polar(.024)]), chart="heads")
    disc = np.concatenate([[p + z * (back + .001)], ring(r, back + .001)[:-1]])
    flat = np.concatenate([[[0, 0]], np.stack([np.cos(a), np.sin(a)], 1)[:-1] * r])
    q.add("holes", "evening", disc, np.broadcast_to(z, disc.shape), flat + [.10 * dim + .05, .05], np.array([[0, 1 + i, 1 + (i + 1) % sides] for i in range(sides)]), L=flat * .8 + L0, chart="heads")
    b = np.linspace(0, TAU, 5) + .4
    e = np.cos(b)[:, None] * x + np.sin(b)[:, None] * y
    pair = lambda r0, r1: np.stack([np.stack([np.cos(b), np.sin(b)], 1) * v + L0 for v in (r0, r1)])
    if not shallow:
        for skin, (r0, z0), (r1, z1), s, l in (("scale", (r * flare, -.03), (r * 1.16, tall), 1, (.050, .038)), ("scale", (r * 1.05, tall), (r * 1.05, back), -1, (.033, .024))):
            P = np.stack([p + r0 * e + z0 * z, p + r1 * e + z1 * z])
            q.add("holes", skin, P, np.broadcast_to(e * s, P.shape), np.stack([np.stack([b * r * 1.2, np.full(5, v)], 1) for v in (0, tall)]), faces(2, 5), L=pair(*l), chart="heads", only="middle")
    c = np.stack([np.cos(b), np.sin(b)], 1)[:4] * r
    q.add("holes", "evening", p + e[:4] * r + z * (back + .001), np.broadcast_to(z, (4, 3)), c + [.10 * dim + .05, .05], np.array([[0, 1, 2], [0, 2, 3]]), L=c * .5 + L0, chart="heads", only="middle")


def H_normals(P, d):
    return unit(np.broadcast_to(d, P.shape) + unit(P[2] - P[0]) * .25)


def rivets():
    walls = Y.walls(F)
    spot = H.at(math.radians(Y.SPOT[0]), Y.SPOT[1], 1.62)
    n = [0, 0, 0]
    for r in Y.rows(F):
        a0, x0, wq = walls[r["k"]]
        a, c = F.angle(x0 + r["f"] * wq), r["c"]
        lo = B[c] - (Y.LAP if c else 0)
        d = lift_at(r["k"], c, r["f"], (r["s"] - lo) / (B[c + 1] - lo))
        P, N = on(a, r["s"], d)
        if r["hole"]:
            v = Y.rng(47, n[0]).random(2)
            spout(P, N, unit(spot - P), .028 + .011 * v[0], .105, 2.5, 10 if c <= 2 else 7 if c == 3 else 6, dim=int(np.searchsorted((.22, .55, .82), v[1])))
            n[0] += 1
        elif c <= 1 and not r.get("up"):
            head(P, N, r["r"], r["turn"], r["lean"], "rivet")
            n[1] += 1
    for r in Y.seam(F):
        s = r["s"]
        half = float(np.interp(s, [0, F.s1, 17.6], [1, 1, .52]))
        a = math.radians(r["g"]) + r["side"] * .215 * half / (float(F.factor(math.radians(r["g"]))) * float(F.r(F.y_of_s(s))))
        P, N = on(a, s, .134 if r["side"] > 0 else .090)
        w = r["what"]
        if w == "hole":
            v = Y.rng(48, n[2]).random(2)
            spout(P, N, N, .030 + .007 * v[0], .022, 1.55, 8, True, dim=int(np.searchsorted((.22, .55, .82), v[1])))
        elif w == "black":
            head(P, N, r["r"], r["turn"], r["lean"], "rivet", big=1.2, m=7 if s < 6 else 5)
        else:
            i = Y.STATE.index(w)
            head(P, N, r["r"] * 1.08, r["turn"], r["lean"], "hotgold" if i < 2 else "hotred", i if i < 2 else i - 2, big=1.2, m=7 if s < 6 else 6)
        n[2] += 1
    print("spouts", n[0], "heads on laps", n[1], "on seams", n[2])


def crown():
    g = np.linspace(0, TAU, 49)
    s = np.linspace(15.9, F.S[-1] - .05, 7)
    P, N = on(np.repeat(g[None], 7, 0), np.repeat(s[:, None], 49, 1), -.03)
    q.add("lidback", "scale", P, N, np.stack([P[..., 0] - C[0], C[2] - P[..., 2]], -1), faces(7, 49), chart="lidback")
    a = np.radians(np.linspace(0, 360, 97))
    t = np.r_[.20, .45, .70, .90, 1.0]
    rho = 2.45 / (np.abs(np.cos(a)) + np.abs(np.sin(a))) ** .70
    R = t[:, None] * rho[None] / F.factor(a)[None]
    s = np.interp(R, F.Rr[::-1], F.S[::-1])
    P, _ = on(np.repeat(a[None], len(t), 0), s, .165)
    N = H.inward(P)
    flat = np.stack([-t[:, None] * rho * np.sin(a) + 3, t[:, None] * rho * np.cos(a) + 3], -1)
    q.add("patch", "scale", P, N, flat, faces(*R.shape), chart="patch")
    E = np.stack([P[-1], on(a, s[-1], 0.0)[0]])
    d = np.stack([np.sin(a + H.az), 0 * a, -np.cos(a + H.az)], -1)
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[-1], axis=0), axis=1))]
    q.add("patch", "layers", E, np.broadcast_to(d, E.shape), np.stack(np.broadcast_arrays(l[None], np.array([[.08], [-.085]])), -1), faces(2, len(a)), out=d[None].repeat(2, 0))
    for i in range(28):
        b = (i + .5) * TAU / 28
        rr = 2.45 / (abs(math.cos(b)) + abs(math.sin(b))) ** .70 * .90
        P, N = on(b, float(np.interp(rr / float(F.factor(b)), F.Rr[::-1], F.S[::-1])), .163)
        head(P, N, .034, i * 1.7, (.03, -.04), "rivet")
    y = F.lip + F.high
    turned(q, "boss", "scale", curve([(0, y - .52), (.10, y - .51), (.20, y - .46), (.26, y - .38), (.42, y - .31), (.62, y - .24), (.70, y - .12)], 5), C, 40, lobes=0)
    torus(q, "chain", "worn", C, .01, .01, y - .5, 6, 4)


LAMP = 7.75


def clapper():
    y0, y1, n = 6.25, 9.25, 12
    u = np.linspace(0, 1, 46)
    body = .075 + .80 * np.sin(np.pi * np.clip(u, 0, 1)) ** .85
    for i in range(n):
        g = i * TAU / n + 2.35 * TAU / 2 * (u - .5) + .25 * np.sin(np.pi * u) * math.sin(i * 2.4) * .3
        P = np.stack([C[0] + body * np.sin(g), y0 + (y1 - y0) * u, C[2] - body * np.cos(g)], 1)
        out = np.stack([np.sin(g), 0 * g, -np.cos(g)], 1)
        tube(q, "basket", "bar", P, .036 - .006 * np.sin(np.pi * u), 6, up=out)
    t = np.linspace(0, np.pi, 17)
    turned(q, "core", "ember", np.stack([.40 * np.sin(t) ** .9, LAMP - 1.02 * np.cos(t)], 1), C, 28)
    col = lambda yy, r, h: turned(q, "collar", "worn", soft([(r * .7, yy - h), (r, yy - h), (r * 1.04, yy), (r, yy + h), (r * .7, yy + h)], .012), C, 20)
    col(y0 - .02, .15, .11)
    col(y1 + .02, .15, .11)
    turned(q, "clapper", "bar", curve([(0, 5.18), (.16, 5.21), (.31, 5.34), (.385, 5.55), (.37, 5.74), (.25, 5.93), (.115, 6.05), (.085, 6.16), (.10, 6.24)], 4), C, 30, lobes=5, depth=.012)
    turned(q, "collar", "worn", soft([(.10, 6.03), (.135, 6.03), (.14, 6.06), (.135, 6.09), (.10, 6.09)], .008), C, 20)
    top_ = F.lip + F.high - .44
    a = y1 + .10
    m = 5
    h = (top_ - a) / (m - .30)
    for i in range(m):
        w = np.array([math.cos(H.az + (i % 2) * math.pi / 2), 0, math.sin(H.az + (i % 2) * math.pi / 2)])
        g = np.linspace(0, TAU, 33)
        c = np.array([C[0], a + h * (i + .5) - .05 * i, C[2]])
        P = c + np.sign(np.cos(g))[:, None] * np.abs(np.cos(g))[:, None] ** .8 * w * .115 + (np.sign(np.sin(g)) * np.abs(np.sin(g)) ** .62)[:, None] * np.array([0, h * .56, 0])
        P[-1] = P[0]
        tube(q, "chain", "scale", P, .034, 7, closed=True)
    H.ghosts += ["ember"]
    H.light("ember", "POINT", (C[0], LAMP, C[2]), 620, (1, .60, .30), size=.42, dark=True)
    H.light("pool", "SPOT", (C[0], 5.0, C[2]), 560, (1, .74, .50), size=.38, to=(C[0], 0, C[2]), wide=158, blend=1.0, dark=True)
    H.light("crown", "AREA", (C[0], y1 + .7, C[2]), 260, (.70, .84, 1.0), size=1.4, to=(C[0], 15, C[2]), spread=165)
    H.lamps.append(dict(at=[C[0], LAMP, C[2]], size=1.0, kind="lantern"))


def slot(name, skin, a0, a1, r, w, y, kerb=.05, n=24):
    a = np.linspace(a0, a1, n + 1)
    P = np.stack([O.rim(r + d, a, y) for d in (w / 2, -w / 2)])
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(O.rim(r, a, y), axis=0), axis=1))]
    N = np.zeros_like(P)
    N[..., 1] = 1
    q.add(name, skin, P, N, np.stack(np.broadcast_arrays(l[None], np.array([[w], [0.0]])), -1), faces(2, n + 1))
    prof = soft([(-kerb / 2, -.002), (-kerb / 2, .016), (kerb / 2, .016), (kerb / 2, -.002)], .005, 3)
    for side in (-1, 1):
        P = np.stack([O.rim(r + side * (w / 2 + kerb / 2 - .004) + d, a, y + h) for d, h in prof])
        N = normals(P)
        N = N * np.where(N[len(prof) // 2][:, 1].mean() < 0, -1, 1)
        q.add(name + "kerb", "worn", P, N, np.stack(np.broadcast_arrays(l[None], np.r_[0, np.cumsum(np.hypot(*np.diff(prof, axis=0).T))][:, None]), -1), faces(len(prof), n + 1))
    for e in (0, n):
        i, o = O.rim(r - w / 2 - kerb, a[[e]], y)[0], O.rim(r + w / 2 + kerb, a[[e]], y)[0]
        box(q, name + "kerb", "worn", i[[0, 2]], o[[0, 2]], kerb, .018, y - .002, .004)
    return l[-1]


def inlay(r, n=128):
    """A band of forged iron let into the floor; it follows the outline of the bell. Rivets and blows are in its skin."""
    a = np.linspace(0, TAU, n + 1)
    w = Y.RINGW / 2
    prof = ((-w, -.002), (-w + .006, .006), (w - .006, .006), (w, -.002))
    P = np.stack([O.rim(r + d, a, y) for d, y in prof])
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(O.rim(r, a, 0), axis=0), axis=1))]
    l *= round(l[-1] / Y.PITCH) * Y.PITCH / l[-1]
    N = np.zeros_like(P)
    N[..., 1] = 1
    T = np.stack(np.broadcast_arrays(l[None], np.array([[0], [.006], [Y.RINGW - .006], [Y.RINGW]])), -1)
    for i in range(0, n, 4):
        c = slice(i, i + 5)
        q.add("inlay", "inlay", P[:, c], N[:, c], T[:, c], faces(4, 5))


def floors():
    R = F.floor_r
    for k in range(4):
        for m in range(2):
            a = np.radians(np.linspace(-45, 0, 13) + 90 * k + 45 * m)
            r = np.linspace(0, R, 9)
            P = np.stack([O.rim(v, a, 0.0) for v in r])
            N = np.zeros_like(P)
            N[..., 1] = 1
            f = F.factor(a)[None] * r[:, None]
            b = a - math.radians(90 * k)
            T = np.stack([f * np.sin(b) + 1.7 * k, f * np.cos(b)], -1)
            q.add("floor", "floor", P, N, T, faces(*P.shape[:2]), L=np.stack([P[..., 0] - C[0], C[2] - P[..., 2]], -1), chart="floor")
    below(q, O, F, "scale", "layers")
    for g in (Y.HOT, Y.OPEN):
        a0, a1 = math.radians(g - 11.5), math.radians(g + 11.5)
        long = slot("hearth", "coals", a0, a1, 10.62, .36, .007)
        n = int(long / .098)
        for i in range(n):
            a = a0 + (a1 - a0) * (i + .5) / n
            i_, o_ = O.rim(10.62 - .19, np.array([a]), 0)[0], O.rim(10.62 + .19, np.array([a]), 0)[0]
            box(q, "grate", "scale", i_[[0, 2]], o_[[0, 2]], .020, .016, .003, .004)
        for e in (-.5, .5):
            p = O.rim(10.62, np.array([math.radians(g + e * 11.5)]), .03)[0]
            H.light("hearth", "AREA", p, 150 if g == Y.HOT else 95, (1, .40, .13), size=(long * .46, .30), to=O.rim(10.9, np.array([math.radians(g)]), 6.0)[0], spread=150)
    for k in range(4):
        for m in (-1, 1):
            a0, a1 = sorted((math.radians(90 * k + m * 4), math.radians(90 * k + m * 33)))
            long = slot("cold", "cold", a0, a1, 10.98, .075, .007, .035, 12)
            for e in (.25, .75):
                a = a0 + (a1 - a0) * e
                H.light("graze", "AREA", O.rim(10.98, np.array([a]), .03)[0], 165, (.68, .83, 1.0), size=(long * .46, .07), to=O.rim(9.3, np.array([a]), 9.0)[0], spread=92)
    for r in Y.RINGS:
        inlay(r)
    p = H.at(math.radians(Y.SPOT[0]), Y.SPOT[1])
    loft(q, "spot", "worn", soft([(.46, 0), (.46, .008), (.452, .011)], .003), p, square(8), H.az, 48)
    top(q, "spot", "spot", .452, .011, p, square(8), H.az, 48)
    for i in range(4):
        b = math.radians(45 + 90 * i) + H.az
        head(p + np.array([.50 * math.sin(b), .010, -.50 * math.cos(b)]), (0, 1, 0), .016, i, (0, 0), "rivet")
    for r, y0, y1 in ((1.16, .0, .15), (.98, .15, .30)):
        loft(q, "dais", "layers", [(r, y0), (r, y1 - .075)], C, square(6), H.az, 96, scale=r)
        loft(q, "dais", "layers", [(r - .012, y1 - .075), (r - .012, y1 - .010), (r - .022, y1)], C, square(6), H.az, 96, scale=r)
        top(q, "dais", "scale", r - .022, y1, C, square(6), H.az, 96)
        for i in range(20):
            b = i * TAU / 20
            rr = (r - .085) * float(square(6)(np.array(b)))
            head(np.array([C[0] + rr * math.sin(b + H.az), y1, C[2] - rr * math.cos(b + H.az)]), (0, 1, 0), .018, i * 2.1, (.05, .02), "rivet")
    e = np.array([math.cos(H.az), math.sin(H.az)]) * .84
    c = np.array([C[0], C[2]])
    box(q, "dais", "scale", c - e, c + e, .44, .16, .30, .010)
    for s in (-1, 1):
        o = np.array([-e[1], e[0]]) / .84
        ends = c + e * s
        P = np.array([[[*np.r_[ends - o * .22, 0]], [*np.r_[ends + o * .22, 0]]]])[0][:, [0, 2, 1]]
        Q = np.stack([P + [0, .30, 0], P + [0, .46, 0]])
        n = np.array([e[0] * s, 0, e[1] * s]) / .84
        q.add("dais", "scale", Q, np.broadcast_to(n, Q.shape), np.array([[(0, 0), (.44, 0)], [(0, .16), (.44, .16)]]), faces(2, 2))


FORMS = {2: 0, 3: 1, 4: 2, 5: 0, 6: 1, 7: 2, 8: 1, 9: 0, 10: 2, 11: 1}
SQ = square(7)


def pedestal(x, z, R, h, form, to, seed):
    at = (x, 0.0, z)
    r = Y.rng(81, seed)
    g = to + math.pi
    loft(q, "stands", "strap", soft([(R + .03, 0), (R + .03, .034), (R + .022, .040)], .006), at, SQ, g, 48)
    top(q, "stands", "scale", R + .022, .040, at, SQ, g, 48)
    if form == 0:
        v = np.linspace(0, 1, 9)
        rad = R * (.96 - .26 * v ** .8) + .010 * np.sin(np.pi * v)
        loft(q, "stands", "scale", np.stack([rad, .040 + (h - .085) * v], 1), at, SQ, g, 56)
        w = R * .20
        cc, ss = math.cos(g), math.sin(g)
        side = np.array([cc, 0, ss])
        front = np.array([ss, 0, -cc])
        s0 = float(SQ(np.array(0.0)))
        base = np.stack([np.array(at) + front * (k * s0 + .003) + [0, y, 0] for k, y in zip(rad, .040 + (h - .085) * v)])
        P = np.stack([base - side * w, base - side * w + front * .012, base + side * w + front * .015, base + side * w], 1)
        for i, n in ((0, -side), (1, front), (2, side)):
            Q = P[:, i:i + 2]
            q.add("stands", "strap", Q, np.broadcast_to(n, Q.shape), np.stack(np.broadcast_arrays(np.array([[0, .014 if i != 1 else 2 * w]]) + .05, (v * h)[:, None]), -1) if i == 1 else np.stack(np.broadcast_arrays((v * h)[:, None], np.array([[.066, .08]])), -1), faces(9, 2))
        for i in range(7):
            k = (i + .6) / 7.2
            p = np.array([np.interp(k, v, base[:, j]) for j in range(3)]) + front * .013 + side * w * (.42 if i % 2 else -.42)
            head(p, front, .013, i * 1.3, r.uniform(-.1, .1, 2), "rivet")
    elif form == 1:
        n = max(5, int(round((h - .09) / .125)))
        y = .038
        for i in range(n):
            t = (h - .083) / n * (1 + .42 * math.sin(i * 2.7 + seed)) / 1.0
            t = (h - .045 - y) if i == n - 1 else t
            k = R * (.86 + .07 * r.uniform(-1, 1) - .10 * math.sin(math.pi * (i + .5) / n))
            c = np.array(at) + np.array([r.uniform(-.012, .012), y, r.uniform(-.012, .012)])
            f = np.linspace(-1, 1, 7)
            wob = r.uniform(0, TAU, 3)
            prof = np.stack([k * (1 - .055 * np.abs(f) ** 7), t * (f + 1) / 2], 1)
            loft(q, "stands", "film", prof, c, lambda a: 1 + .020 * np.sin(2 * a + wob[0]) + .014 * np.sin(3 * a + wob[1]) + .008 * np.sin(7 * a + wob[2]), g, 28, scale=k)
            y += t
    else:
        v = np.linspace(0, 1, 31)
        a = np.linspace(0, TAU, 33)
        tw = 1.25 * math.pi * np.clip((v - .14) / .72, 0, 1)
        tw = tw - .06 * np.sin(4 * math.pi * np.clip((v - .14) / .72, 0, 1))
        rad = R * (.70 - .05 * np.sin(np.pi * v))
        s = square(9)(a)
        G = a[None] + g + tw[:, None]
        rr = rad[:, None] * s[None]
        P = np.stack([x + rr * np.sin(G), np.repeat((.040 + (h - .085) * v)[:, None], 33, 1), z - rr * np.cos(G)], -1)
        N = normals(P)
        o = P - np.array([x, 0, z])
        o[..., 1] = 0
        N = N * np.where(np.einsum("ijk,ijk->ij", N, o) < 0, -1.0, 1.0)[..., None]
        l = np.r_[0, np.cumsum(np.hypot(np.diff(s * np.sin(a)), np.diff(s * np.cos(a))))] * R * .68
        q.add("stands", "bar", P, N, np.stack(np.broadcast_arrays(l[None], (v * h)[:, None]), -1), faces(31, 33))
    loft(q, "tabletop", "strap", soft([(R - .016, h - .046), (R, h - .046), (R, h - .006), (R - .007, h)], .005), at, SQ, g, 96)
    top(q, "tabletop", "feet" if seed == 5 else "plate", R - .007, h, at, SQ, g, 96)


def folded_bell(p, k=.0175):
    """The room in the hand: the same outline, the same four seams."""
    y = np.linspace(0, F.high * .985, 22)
    pr = np.stack([F.r(F.lip + y) * k, y * k], 1)
    pr = np.r_[pr, [[.004, F.high * k]]]
    g = lambda a: F.factor(a)
    loft(q, "making", "scale", pr, p, g, H.az, 72, scale=.15)
    for c in Y.CORNER:
        a = math.radians(c)
        P = np.stack([np.array(p) + [rr * float(F.factor(a)) * 1.004 * math.sin(a + H.az), h, -rr * float(F.factor(a)) * 1.004 * math.cos(a + H.az)] for rr, h in pr[:-3]])
        t = np.array([math.cos(a + H.az), 0, math.sin(a + H.az)])
        tube(q, "making", "bar", P, .0075, 6, up=t, flat=.45)
        o = np.array([math.sin(a + H.az), .1, -math.cos(a + H.az)])
        for i in range(2, 18, 3):
            head(P[i] + o * .003, o, .0055, i, (0, 0), "worn")
    a = np.linspace(0, math.pi, 15)
    s = np.array([math.cos(H.az), 0, math.sin(H.az)])
    tube(q, "making", "bar", np.array(p) + [0, F.high * k - .006, 0] + np.cos(a)[:, None] * s * .028 + np.sin(a)[:, None] * np.array([0, .038, 0]), .0055, 7)


def rivet_cut(p, to):
    """A rivet cut open between its two sheets, and a bar with its layers."""
    f = np.array([math.sin(to), 0, -math.cos(to)])
    s = np.array([math.cos(to), 0, math.sin(to)])
    c = np.array(p) + f * .035
    for y, d in ((.040, 0), (.0645, .02)):
        m = (c + f * -.04)[[0, 2]]
        for e in (-1, 1):
            box(q, "making", "layers", m + s[[0, 2]] * e * .0215, m + s[[0, 2]] * e * (.115 - d), .078, .0238, p[1] + y, .002)
    pr = [(0, .012), (.026, .015), (.036, .026), (.038, .0395), (.021, .040), (.021, .0885), (.038, .0885), (.035, .104), (.024, .114), (0, .118)]
    turned(q, "making", "worn", soft(pr, .003, 3), tuple(c), 20, share=.5, a0=to - math.pi / 2 + math.pi)
    w = np.array(pr)
    P = np.stack([np.stack([c + s * e * max(r, 1e-4) + [0, y, 0] for r, y in w]) for e in (-1, 1)], 1)
    q.add("making", "worn", P, np.broadcast_to(f, P.shape), np.stack([np.stack([-w[:, 0], w[:, 1]], 1), np.stack([w[:, 0], w[:, 1]], 1)], 1) + .2, faces(len(w), 2))
    b = (np.array(p) + f * .13)[[0, 2]]
    box(q, "making", "layers", b - s[[0, 2]] * .13, b + s[[0, 2]] * .11, .042, .030, p[1], .003)


TALL = {2: 1.20, 3: 1.02, 5: 1.04, 6: 1.10, 7: .96, 8: 1.14}
HELD = {2: .11}
REST = {5: -Y.SINK}


def holder(p, to):
    """Two small forks for the scissors, which cannot stand by themselves."""
    f, s = np.array([math.sin(to), 0, -math.cos(to)]), np.array([math.cos(to), 0, math.sin(to)])
    top_ = HELD[2] - .003
    box(q, "making", "bar", *[(np.array(p) + s * e)[[0, 2]] for e in (-.062, .062)], .030, .006, p[1], .0015)
    for e in (-.045, .045):
        b = np.array(p, float) + s * e
        tube(q, "making", "bar", np.array([b + [0, .004, 0], b + [0, top_, 0]]), .0022, 6)
        tube(q, "making", "bar", np.array([b - f * .0085 + [0, top_ + .022, 0], b - f * .0075 + [0, top_, 0], b + f * .0075 + [0, top_, 0], b + f * .0085 + [0, top_ + .022, 0]]), .0018, 6)


RING = (.74, 6.20)


def lantern(s, y, to):
    """One small lamp on the ring over the clapper's ball for every stand: it lights the side the visitor sees, and the floor about it."""
    f = np.array([math.sin(to), 0, -math.cos(to)])
    c = np.array([C[0], RING[1], C[2]])
    aim = np.array([s["x"], y, s["z"]])
    p = bracket(q, c + f * RING[0], c + f * (RING[0] + .20) + [0, -.03, 0], aim, "bar", "lampglow", .9)
    d = float(np.linalg.norm(aim - p))
    H.light("stand", "SPOT", p, 30 * d * d, (1, .86, .68), size=.05, to=aim, wide=27, blend=1.0)


def ring():
    torus(q, "ring", "bar", (C[0], RING[1], C[2]), RING[0], .022, n=72, m=8)
    for i in range(4):
        a = H.az + TAU * (i + .5) / 4
        f = np.array([math.sin(a), 0, -math.cos(a)])
        c = np.array([C[0], RING[1], C[2]])
        tube(q, "ring", "bar", np.array([c + f * .10, c + f * RING[0]]), .014, 7)


def stands():
    tops = {}
    ring()
    for s in F.stands:
        n = int(s["id"].split("-")[-1])
        w = WORKS["iron"].get(n)
        if n == 1:
            tops[1] = .46
            continue
        h = TALL.get(n) or (high(w) if w else 1.02)
        R = min(.42, max(.205, .5 * math.hypot(w["width"], w["depth"]) * 1.06 + .05)) if w else .26
        to = math.atan2(s["x"] - C[0], -(s["z"] - C[2]))
        look = to + math.pi
        pedestal(s["x"], s["z"], R, h, FORMS[n], look, n)
        tops[n] = h
        size = w["height"] if w else .26
        if n in HELD:
            holder((s["x"], h, s["z"]), look)
        if n == 5:
            for x, z, y in Y.feet(F):
                if y > Y.SINK:
                    turned(q, "making", "rivet", [(.0085, 0), (.0085, y - Y.SINK + .0003), (0, y - Y.SINK + .0004)], (s["x"] + x, h, s["z"] + z), 12)
        if n == 10:
            folded_bell((s["x"], h, s["z"]))
        if n == 11:
            rivet_cut((s["x"], h, s["z"]), look)
        if size < .7:
            size += HELD.get(n, 0)
            up = size + max(.46, .85 * w["width"] if w else 0)
            p = arm(q, (s["x"], h, s["z"]), R * .84, look + (.95 if n % 2 else -.95), up, "bar", "lampglow")
            H.light("work", "SPOT", p, 62 * up ** 2, (1, .86, .68), size=.03, to=(s["x"], h, s["z"]), wide=80, blend=.7)
        lantern(s, h + min(size, .5) * .4, to)
    return tops


def standins(spots):
    """Simple bodies of true size in place of the scans; never exported."""
    for w in spots:
        a, b, d = w["size"]
        t = math.radians(w["turn"])
        s, f = np.array([math.cos(t), -math.sin(t)]) * a / 2, d
        c = np.array([w["x"], w["z"]])
        q.only = "fine"
        if w["spot"] == 1:
            for y in (0, b - .05):
                box(q, "only-work", "standin", c - s, c + s, f * .3, .05, w["y"] + y, .004)
            for e in np.linspace(-1, 1, 9):
                p = c + s * e * .97
                tube(q, "only-work", "standin", np.array([[p[0], w["y"], p[1]], [p[0], w["y"] + b, p[1]]]), .012, 8)
            for r in (.18, .36, .54, .70):
                g = np.linspace(0, TAU, 49)
                tube(q, "only-work", "standin", np.stack([c[0] + s[0] / (a / 2) * r * np.cos(g), w["y"] + b / 2 + r * np.sin(g), c[1] + s[1] / (a / 2) * r * np.cos(g)], 1), .010, 7, closed=True)
        else:
            box(q, "only-work", "standin", c - s, c + s, f, b, w["y"], min(a, b, d) * .3)
        q.only = None


def build():
    plates()
    straps()
    rivets()
    crown()
    H.crown = lambda: None
    H.lip("scale", "worn")
    clapper()
    floors()
    tops = stands()
    H.toward("figure", (170, 235), 2.70, (C[0], 1.15, C[2]), 20, 17.0, "bar")
    rail(q, F, O, F.floor_r - .20, "fence", "worn", "bar", 1.32, posts=soft([(.055, 0), (.055, .02), (.034, .035), (.030, .48), (.036, .50), (.030, .52), (.030, .97), (.040, 1.0)], .006), cap=curve([(.040, 1.0), (.052, 1.03), (.050, 1.07), (.028, 1.10), (0, 1.11)], 3), posts_n=8)
    spots = works(F, tops, hold={**HELD, **REST})
    standins([w for w in spots if w["spot"] == 1])
    near = [("hem", .005), ("wall", .006), ("cap", .012), ("lap", .005), ("strap", .005), ("patch", .01), ("lid", .002), ("boss", .004), ("chain", .003), ("basket", .0045), ("core", .004), ("collar", .003), ("clapper", .003), ("floor", .002), ("hearth", .004), ("cold", .004), ("grate", .002), ("dais", .002), ("spot", .001), ("stands", .0016), ("tabletop", .0006), ("inlay", .0025), ("ring", .002), ("making", .0005), ("arms", .0018), ("brackets", .003), ("rail", .0034), ("lip", .003), ("outer", .02), ("edge", .01)]
    far = [("hem", .05), ("wall", .05), ("cap", .06), ("strap", .05), ("patch", .06), ("lap", .05), ("outer", .03), ("basket", .012), ("core", .03), ("clapper", .03), ("chain", .02), ("collar", .02), ("rail", .008), ("stands", .012), ("tabletop", .008), ("inlay", .02), ("ring", .02), ("dais", .01), ("lip", .01), ("edge", .03)]
    middle = [("hem", .015), ("wall", .015), ("cap", .02), ("lap", .012), ("strap", .010), ("patch", .02), ("boss", .010), ("chain", .008), ("basket", .006), ("core", .010), ("collar", .008), ("clapper", .008), ("lid", .02), ("floor", .002), ("hearth", .004), ("cold", .004), ("grate", .006), ("dais", .005), ("spot", .004), ("stands", .005), ("tabletop", .0015), ("inlay", .006), ("ring", .006), ("making", .003), ("arms", .004), ("brackets", .004), ("rail", .004), ("lip", .008), ("outer", .02), ("edge", .02)]
    dense = [("floor", 40), ("stands", 40), ("tabletop", 60), ("inlay", 40), ("ring", 14), ("making", 60), ("dais", 40), ("spot", 40), ("rail-panel", 18), ("rail", 18), ("lip", 18), ("hem", 24), ("wall", 21), ("cap", 16), ("lap", 21), ("strap", 21), ("heads", 40), ("holes", 40), ("patch", 14), ("basket", 14), ("core", 10), ("chain", 8), ("arms", 24), ("brackets", 24), ("outer", 7), ("edge", 10), ("hearth", 16), ("cold", 12), ("grate", 14)]
    H.finish(spots, dict(lantern=LAMP, tops=tops), near, far, dense, skip=("heads", "holes", "arms", "brackets", "making", "grate", "hearthkerb", "coldkerb", "cold", "spot", "boss"), export=True, middle=middle, skip_middle=("heads", "holes"))
