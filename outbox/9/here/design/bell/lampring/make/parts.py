import math

import numpy as np


from solid import Outline, Parts, around, ball, box, curve, faces, normals, soft, tube, turned

TAU = 2 * math.pi
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def almond(k=.78):
    h = 1 / k
    R = (1 + k * k) / (2 * k)
    d = R - k

    def g(a):
        a = np.asarray(a, float)
        c = np.abs(np.cos(a))
        return -d * c + np.sqrt(np.maximum(R * R - d * d * (1 - c * c), 0))

    return g


def square(n=4.6):
    return lambda a: (np.abs(np.cos(a)) ** n + np.abs(np.sin(a)) ** n) ** (-1 / n) * .92


def scallop(n=8, depth=.09):
    return lambda a: 1 - depth + depth * np.abs(np.sin(n * np.asarray(a) / 2)) ** .9


def loft(parts, name, skin, prof, at, shape=None, turn=0.0, n=64, cuts=(), scale=None, inside=False, only=None, wave=None, chart=None):
    q = np.asarray(prof, float)
    d = np.diff(q, axis=0)
    s = np.r_[0, np.cumsum(np.maximum(np.linalg.norm(d, axis=1), 1e-9))]
    cuts = sorted(c % TAU for c in cuts)
    sides = [np.linspace(0, TAU, n + 1)] if not cuts else [np.linspace(a, b, max(3, int(round(n * (b - a) / TAU)) + 1)) for a, b in zip(cuts, cuts[1:] + [cuts[0] + TAU])]
    e = np.gradient(q, axis=0)
    k = scale or max(.4 * q[:, 0].max(), float((q[:-1, 0] + q[1:, 0]) @ np.linalg.norm(d, axis=1) / 2 / s[-1]), .01)
    for a in sides:
        g = shape(a) if shape else np.ones(len(a))
        R = q[:, :1] * g[None]
        if wave is not None:
            R = R * wave(a, q[:, 1])
        t = a + turn
        P = np.stack([at[0] + R * np.sin(t), np.repeat(at[1] + q[:, 1:2], len(a), 1), at[2] - R * np.cos(t)], -1)
        N = normals(P)
        if not cuts:
            N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
        want = np.stack([np.sin(t)[None] * e[:, 1:2], np.repeat(-e[:, :1], len(a), 1), -np.cos(t)[None] * e[:, 1:2]], -1)
        if q[-1, 1] < q[0, 1] - 1e-9:
            want = -want
        if inside:
            want = -want
        N = N * np.where(np.einsum("ijk,ijk->ij", N, want) < 0, -1.0, 1.0)[..., None]
        l = np.r_[0, np.cumsum(np.hypot(np.diff(g * np.sin(a)), np.diff(g * np.cos(a))))]
        parts.add(name, skin, P, N, np.stack([np.repeat(l[None] * k, len(q), 0), np.repeat(s[:, None], len(a), 1)], -1), faces(*P.shape[:2]), only=only, chart=chart)


def top(parts, name, skin, r, y, at, shape=None, turn=0.0, n=64, inner=0.0, up=1, rings=2, only=None):
    a = np.linspace(0, TAU, n + 1)
    g = shape(a) if shape else np.ones(n + 1)
    P = np.stack([np.stack([at[0] + k * g * np.sin(a + turn), np.full(n + 1, at[1] + y), at[2] - k * g * np.cos(a + turn)], -1) for k in np.linspace(inner, r, rings)])
    N = np.zeros_like(P)
    N[..., 1] = up
    parts.add(name, skin, P, N, np.stack([(P[..., 0] - at[0]) * up + 3, at[2] - P[..., 2] + 3], -1), faces(*P.shape[:2]), only=only)


bead = lambda y, r, b, n=9: [(r + b * np.cos(q), y + b * np.sin(q)) for q in np.radians(np.linspace(-85, 85, n))]


def high(w, sacred=False):
    h = w["height"]
    return round(float(np.clip(1.56 - .55 * h, .42, 1.30)), 3)


def stand(parts, x, z, R, H, form=0, shape=None, cuts=(), turn=0.0, body="stand", ring="ring", flat="stand", n=72, y0=0.0):
    at = (x, y0, z)
    put = lambda skin, prof, name="stands", m=n, **k: loft(parts, name, skin, prof, at, shape, turn, m, cuts, **k)
    f, s = max(R + .030, .185), max(R - .045, R * .76)
    put(ring, [(f, 0), (f, .020), (f - .004, .032), (f - .018, .042)])
    put(body, [(s + .012 + (f - .026 - s - .012) * (1 - np.sin(q)), .046 + .080 * (1 - np.cos(q))) for q in np.linspace(0, np.pi / 2, 9)])
    if form == 0:
        y = np.linspace(.145, H - .155, 14)
        w = .034 * min(1, R / .22)
        put(ring, bead(.133, s + .003, .013))
        put(body, [(s - w * np.sin(np.pi * (v - .145) / (H - .30)) ** .8 if 0 < i < len(y) - 1 else s, v) for i, v in enumerate(y)])
        put(ring, bead(H - .143, s + .003, .013))
    elif form == 1:
        k = (H - .30) / .72
        g = s - .050
        v = lambda q: .145 + q * k
        put(ring, bead(.133, s + .003, .013))
        put(body, curve([(s, v(0)), (s - .034, v(.03)), (g - .018, v(.075)), (g - .020, v(.105))], 4))
        put(ring, bead(v(.118), g - .010, .014))
        put(body + "b", curve([(g - .012, v(.131)), (g + .034, v(.18)), (s + .046, v(.26)), (s + .052, v(.34)), (s + .032, v(.43)), (g + .010, v(.53)), (g - .028, v(.60))], 6))
        put(ring, bead(v(.613), g - .020, .015))
        put(body, curve([(g - .028, v(.626)), (g - .020, v(.655)), (g + .014, v(.70)), (s, H - .155)], 4))
        put(ring, bead(H - .143, s + .003, .013))
    else:
        put(ring, bead(.133, s + .003, .013))
        m = H * .5
        put(body + "c", [(s - .030 * np.sin(np.pi * (v - .145) / (H - .30)), v) for v in np.linspace(.145, m - .02, 7)])
        put(ring, bead(m, s - .026, .021, 11))
        put(body + "c", [(s - .030 * np.sin(np.pi * (v - .145) / (H - .30)), v) for v in np.linspace(m + .02, H - .155, 7)])
        put(ring, bead(H - .143, s + .003, .013))
    put(body, [(s + .010 + (R - .016 - s - .010) * (1 - np.cos(q)), H - .130 + .078 * np.sin(q)) for q in np.linspace(0, np.pi / 2, 9)])
    put(ring, [(R - .016, H - .052), (R - .002, H - .046), (R, H - .036), (R, H - .012), (R - .004, H - .003), (R - .013, H)])
    top(parts, "stands", flat, R - .013, H, at, shape, turn, n)


def arm(parts, at, reach, to, size, skin="ring", glow="lampglow", lean=0.0):
    b = np.array([math.sin(to), 0, -math.cos(to)])
    foot = np.array(at, float) - b * reach
    hi = size
    P = curve([(0, 0), (0, hi * .55), (reach * .10, hi * .86), (reach * .42, hi + .035), (reach * .80, hi + .015), (reach * .985, hi - .025)], 5)
    c = foot + P[:, :1] * b + np.stack([P[:, 0] * 0, P[:, 1], P[:, 0] * 0], 1)
    tube(parts, "arms", skin, c, np.interp(np.linspace(0, 1, len(c)), [0, .3, 1], [.0085, .0070, .0055]), 8, up=np.cross(b, [0, 1, 0]))
    turned(parts, "arms", skin, [(.030, 0), (.030, .006), (.012, .014), (.010, .028)], foot, 20)
    h = c[-1]
    turned(parts, "arms", skin, curve([(.052, -.066), (.050, -.056), (.040, -.040), (.034, -.018), (.022, -.004), (.006, .004), (.006, .012)], 3), h, 24)
    top(parts, "arms", glow, .047, -.060, h, n=20, up=-1)
    return h + [0, -.075, 0]


def sheet(parts, name, skin, P, out):
    N = normals(P)
    if np.einsum("ijk,k->ij", N, np.asarray(out, float)).sum() < 0:
        N = -N
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).max(1))]
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2).max(0))]
    parts.add(name, skin, P, N, np.stack(np.broadcast_arrays(l[None], s[:, None]), -1), faces(*P.shape[:2]))


def knee(points, soft_, fine=7):
    p = [np.asarray(v, float) for v in points]
    out = [p[0]]
    for i, r in enumerate(soft_, 1):
        u, v = unit(p[i - 1] - p[i]), unit(p[i + 1] - p[i])
        r = min(r, .8 * np.linalg.norm(p[i - 1] - p[i]), .8 * np.linalg.norm(p[i + 1] - p[i]))
        t = np.linspace(0, 1, fine)[:, None]
        out += list((1 - t) ** 2 * (p[i] + u * r) + 2 * t * (1 - t) * p[i] + t ** 2 * (p[i] + v * r))
    return np.array(out + [p[-1]])


def lamp(parts, form, foot, head, aim, skin="ring", glow="lampglow", k=1.0, name="arms"):
    foot, head, aim = (np.asarray(v, float) for v in (foot, head, aim))
    d = unit(aim - head)
    flat = unit(np.array([d[0], 0, d[2]]))
    side = np.cross([0, 1, 0], flat)
    high_ = np.cross(d, side)
    high_ = high_ if high_[1] > 0 else -high_
    end = {"bell": head + [0, .064 * k, 0], "ladle": head - d * .046 * k - high_ * .032 * k, "disc": head - high_ * .066 * k, "petal": head - [0, .021 * k, 0]}[form]
    over = math.hypot(end[0] - foot[0], end[2] - foot[2])
    if form == "bell":
        y = end[1] + .046 * k
        line = knee([foot, [foot[0], y, foot[2]], [end[0], y, end[2]], end], [.075 * k, .036 * k])
    else:
        y = max(foot[1] + .06, end[1] - over * {"ladle": 1.05, "disc": 1.15, "petal": .55}[form])
        line = knee([foot, [foot[0], y, foot[2]], end], [min(.10 * k, (y - foot[1]) * .6)])
    tube(parts, name, skin, line, np.interp(np.linspace(0, 1, len(line)), [0, .3, 1], [.0085 * k, .0070 * k, .0052 * k]), 8)
    turned(parts, name, skin, [(.027 * k, -.003), (.027 * k, .005), (.022 * k, .010), (.012 * k, .015), (.0095 * k, .030)], foot, 20)
    if form == "bell":
        a = np.linspace(0, TAU, 29)
        g = almond(.74)(a)
        for prof, inner in ((curve([(.004, .066), (.017, .062), (.026, .050), (.031, .026), (.037, .004), (.0435, -.020), (.0445, -.026)], 3), False), ([(.0445, -.026), (.0400, -.027), (.0345, .000), (.0290, .024)], True)):
            q = np.asarray(prof, float) * k
            loft(parts, name, skin, q, head, almond(.74), math.atan2(flat[0], -flat[2]), 28, inside=inner)
        top(parts, name, "cast", .0295 * k, .023 * k, head, almond(.74), math.atan2(flat[0], -flat[2]), 28, up=-1)
        for y in (.006, .030):
            loft(parts, name, skin, bead(y * k, float(np.interp(y, [.004, .026, .050], [.037, .031, .026])) * k, .0024 * k, 5), head, almond(.74), math.atan2(flat[0], -flat[2]), 28)
        low = head - [0, .024 * k, 0]
        tube(parts, name, skin, np.stack([head + [0, .024 * k, 0], low]), .0032 * k, 6)
        spun(parts, name, glow, [(.0005, -.016 * k), (.010 * k, -.012 * k), (.0145 * k, -.002 * k), (.011 * k, .009 * k), (.0032 * k, .015 * k)], low, (0, 1, 0), 14)
        return low + d * .022 * k - [0, .010 * k, 0], line
    if form == "ladle":
        spun(parts, name, skin, curve([(.004, -.064), (.022, -.058), (.036, -.040), (.042, -.014), (.043, .004), (.046, .010), (.046, .014)], 3) * k, head, d, 24)
        spun(parts, name, skin, np.array([(.046, .014), (.040, .013), (.038, .002)]) * k, head, d, 24, inside=True)
        disc(parts, name, glow, .0388 * k, head + d * .003 * k, d, 22)
        spun(parts, name, skin, np.array([(.0430, -.012), (.0462, -.010), (.0462, -.004), (.0430, -.002)]) * k, head, d, 24)
        for e in (-1, 1):
            hub = head - d * .007 * k + side * e * .045 * k
            spun(parts, name, skin, np.array([(.0085, -.004), (.0085, .009), (.0060, .012), (.0005, .013)]) * k, hub, side * e, 10)
        x = np.linspace(-1, 1, 7)
        lip = np.stack([head + d * (.013 + r * .014) * k - high_ * (.0400 + r * .014) * k * np.sqrt(1 - (x[:, None] * .42) ** 2) + side * x[:, None] * .0185 * (1 - r * .42) * k for r in (0, .5, 1)])
        sheet(parts, name, skin, lip, high_)
        sheet(parts, name, skin, lip - high_ * .0022 * k * np.array([1, .8, .0])[:, None, None], -high_)
        return head + d * .024 * k, line
    if form == "disc":
        spun(parts, name, skin, np.array([(.070, -.002), (.070, .004), (.066, .006), (.0635, .002), (.045, -.002), (.0425, .0012), (.0400, -.003), (.0210, -.0052)]) * k, head, d, 32)
        spun(parts, name, skin, np.array([(.004, -.018), (.012, -.016), (.016, -.0095), (.044, -.0085), (.066, -.006), (.070, -.002)]) * k, head, d, 32)
        spun(parts, name, skin, np.array([(.0210, -.006), (.0210, .004), (.0185, .006), (.0165, .003)]) * k, head, d, 18)
        spun(parts, name, glow, np.array([(.0168, .002), (.0140, .009), (.0080, .0130), (.0005, .0142)]) * k, head, d, 16)
        return head + d * .024 * k, line
    r = np.linspace(0, 1, 9)
    x = np.sin(np.linspace(-np.pi / 2, np.pi / 2, 9))
    wide = .050 * np.maximum(1 - np.abs((r - .40) / .60) ** 2.2, 0) ** .62 * np.where(r < .40, 1 - .55 * ((.40 - r) / .40) ** 2, 1)
    wide = np.where(r < .40, .050 * (1 - .52 * ((.40 - r) / .40) ** 2), wide)
    wide[-1] = .0012
    cup_ = lambda deep: np.stack([head + side * (x[:, None] * w) * k + np.array([0, 1, 0]) * (-.014 + .135 * v) * k + flat * (-.030 + .020 * v ** 2 * (1 if v < .8 else 1.35) + .026 * (x[:, None] * w / .05) ** 2 - deep * np.sqrt(np.maximum(1 - x[:, None] ** 2, 0)) * math.sin(math.pi * min(.12 + v * .88, 1))) * k for v, w in zip(r, wide)])
    sheet(parts, name, skin, cup_(0), flat)
    sheet(parts, name, skin, cup_(.0055), -flat)
    turned(parts, name, skin, curve([(.005, -.024), (.018, -.019), (.027, -.008), (.029, .000), (.027, .002), (.020, -.004), (.004, -.006)], 2) * k, head, 18)
    turned(parts, name, glow, curve([(.0010, -.006), (.0095, .002), (.0105, .012), (.0060, .026), (.0004, .042)], 2) * k, head, 14)
    return head + flat * .017 * k + [0, .016 * k, 0], line


def rail(parts, F, O, r, panel, post="ring", bar="body", step=1.2, tall=.98, open_=1.28, size=(.40, .80), posts=None, cap=None, round_=.024, ends=None, name="rail", posts_n=16, pair=False):
    gate = [np.array([F.c[0] + 60 * math.sin(math.radians(b)), F.c[1] - 60 * math.cos(math.radians(b))]) for b in F.entrances()]
    P = O.line(r)
    P = np.concatenate([P, P[:1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    at = lambda t: np.stack([np.interp(np.asarray(t) % s[-1], s, P[:, i]) for i in (0, 2)], -1)
    corner, k = [], 0
    for side in O.sides:
        corner.append(s[k])
        k += len(side) - 1
    t = np.linspace(0, s[-1], 6001)
    q = at(t)
    shut = np.zeros(len(t), bool)
    for e in gate:
        u = (e - F.c) / np.linalg.norm(e - F.c)
        d = q - F.c
        shut |= (d @ u > 0) & (np.abs(d @ np.array([-u[1], u[0]])) < open_)
    stops = [(t[i] + t[i + 1]) / 2 for i in range(len(t) - 1) if shut[i] != shut[i + 1]]
    marks = sorted(set(np.round((corner if len(O.sides) > 1 else []) + stops, 5)))
    where, spans = [], []
    for i, a in enumerate(marks):
        b = marks[(i + 1) % len(marks)] + (s[-1] if i == len(marks) - 1 else 0)
        if shut[int(round(((a + b) / 2 % s[-1]) / s[-1] * 6000))]:
            continue
        n = max(1, int(round((b - a) / step)))
        g = np.linspace(a, b, n + 1)
        where += [tuple(np.round(at(v), 4)) for v in g]
        spans += [(at(g[j]), at(g[j + 1])) for j in range(n)]
    where = sorted(set(where))
    odd, last = 0, None
    for a, b in spans:
        odd = 0 if last is None or np.linalg.norm(a - last) > .01 else 1 - odd
        last = b
        d = (b - a) / np.linalg.norm(b - a)
        L = np.linalg.norm(b - a) - .07
        nn = np.array([-d[1], d[0]])
        tube(parts, name, bar, np.array([[a[0], tall - .02, a[1]], [b[0], tall - .02, b[1]]]), round_, 10, up=np.array([0, 1, 0]), flat=.8)
        tube(parts, name, bar, np.array([[a[0], .075, a[1]], [b[0], .075, b[1]]]), .014, 8, up=np.array([0, 1, 0]))
        k = max(1, round(L / size[0]))
        for o in (-.011, .011):
            in_ = .022 if pair else .035
            c = [a + d * in_ + nn * o, b - d * in_ + nn * o]
            Q = np.array([[(c[0][0], .075, c[0][1]), (c[1][0], .075, c[1][1])], [(c[0][0], tall - .03, c[0][1]), (c[1][0], tall - .03, c[1][1])]])
            f = 1 if o > 0 else -1
            T = np.array([[(0, 0), (k * size[0], 0)], [(0, size[1]), (k * size[0], size[1])]], float)
            if pair:
                e = in_ / np.linalg.norm(b - a) * size[0]
                T = np.array([[(e, 0), (size[0] - e, 0)], [(e, size[1]), (size[0] - e, size[1])]], float)
                if odd:
                    T[..., 0] = size[0] - T[..., 0]
            elif f < 0:
                T[..., 0] = k * size[0] - T[..., 0]
            parts.add(f"{name}-panel", panel, Q, np.broadcast_to([nn[0] * f, 0, nn[1] * f], (4, 3)), T, faces(2, 2))
    prof = posts if posts is not None else soft([(.070, 0), (.070, .03), (.050, .05), (.032, .10), (.028, .48), (.032, .84), (.050, .90), (.054, .96), (.054, 1.02), (.030, 1.04)], .008)
    end = cap if cap is not None else curve([(.020, 1.015), (.032, 1.045), (.050, 1.07), (.058, 1.11), (.042, 1.155), (.013, 1.19), (.009, 1.215), (0, 1.23)], 4)
    for x, z in where:
        turned(parts, name, bar, prof, (x, 0, z), posts_n)
        turned(parts, name, post, end, (x, 0, z), posts_n - 2)
    return where


def cup(parts, x, y, z, skin="ring", k=1.0):
    turned(parts, "cups", skin, curve([(.034 * k, 0), (.032 * k, .004), (.014 * k, .012), (.012 * k, .026 * k), (.030 * k, .036 * k), (.044 * k, .050 * k), (.040 * k, .052 * k), (.026 * k, .042 * k), (0, .036 * k)], 3), (x, y, z), 12)
    return (x, y + .046 * k, z)


def below(parts, O, F, skin, edge, y=0.0):
    R = F.floor_r
    O.sweep(parts, "edge", edge, [(R, y - .02), (R, y - .18)])
    O.sweep(parts, "edge2", skin, curve([(R - .02, y), (R, y - .02)], 2))
    O.sweep(parts, "edge2", skin, curve([(R, y - .18), (R + .03, y - .22), (R - .02, y - .30)], 4))
    q = curve([(R - .02, y - .30), (R - .5, y - .46), (R * .72, y - .80), (R * .35, y - 1.10)], 5)
    top(parts, "edge2", skin, R * .42, y - 1.05, (F.c[0], 0, F.c[1]), F.factor, math.radians(F.az), 48, up=-1)
    for a in O.sides:
        P = np.stack([O.rim(r, a, h) for r, h in q])
        N = normals(P)
        N = N * np.where(N[..., 1:2] > 0, -1.0, 1.0)
        parts.add("edge2", skin, P, N, np.stack([F.c[0] - P[..., 0], F.c[1] - P[..., 2]], -1), faces(*P.shape[:2]), chart="under")


def works(F, tops, turns=None, hold=None):
    out = []
    for q in F.stands:
        spot = int(q["id"].split("-")[-1])
        w = WORKS.get(F.id, {}).get(spot)
        if not w or spot not in tops:
            continue
        a = math.degrees(math.atan2(-(F.c[0] - q["x"]), -(F.c[1] - q["z"]))) if spot > 1 else 0
        out.append(dict(spot=spot, id=w["id"], x=q["x"], y=tops[spot] + (hold or {}).get(spot, 0), z=q["z"], turn=(turns or {}).get(spot, a + 180), size=[w["width"], w["height"], w["depth"]], sacred=w["sacred"], title=w["title"]))
    return out


def rings(parts, name, skin, C, r, y, w, n=128, flat=1.0, m=9):
    g = np.linspace(-np.pi, np.pi, m)
    turned(parts, name, skin, np.stack([r + w * np.cos(g) * flat, y + w * np.sin(g)], 1)[::1], C, n)


def torus(parts, name, skin, C, r, w, y=0.0, n=128, m=12, flat=1.0, shape=None, turn=0.0):
    a = np.linspace(0, TAU, n + 1)
    g = np.linspace(0, TAU, m + 1)
    f = shape(a) if shape else np.ones(n + 1)
    c = np.stack([C[0] + r * f * np.sin(a + turn), np.full(n + 1, C[1] + y), C[2] - r * f * np.cos(a + turn)], -1)
    t = np.gradient(c, axis=0)
    t[0] = t[-1] = c[1] - c[-2]
    o = unit(np.stack([-t[:, 2], 0 * a, t[:, 0]], -1))
    o *= np.sign(np.einsum("ij,ij->i", o, c - np.array([C[0], C[1] + y, C[2]])))[:, None]
    N = np.cos(g)[:, None, None] * o[None] * 1 + np.sin(g)[:, None, None] * np.array([0, 1, 0])
    P = c[None] + w * (np.cos(g)[:, None, None] * o[None] * flat + np.sin(g)[:, None, None] * np.array([0, 1, 0]))
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
    parts.add(name, skin, P, N, np.stack([np.repeat(l[None], m + 1, 0), np.repeat(((g + np.pi) * w)[:, None], n + 1, 1)], -1), faces(m + 1, n + 1))


def way(points, fine=6):
    from scipy.interpolate import CubicSpline
    q = np.array(points, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    t = np.concatenate([np.linspace(s[i], s[i + 1], fine, endpoint=False) for i in range(len(q) - 1)] + [[s[-1]]])
    return CubicSpline(s, q)(t)


def spun(parts, name, skin, prof, at, axis, n=24, up=(0, 1, 0), inside=False):
    z = unit(np.array(axis, float))
    x = np.cross(np.array(up, float), z)
    x = unit(x if np.linalg.norm(x) > 1e-3 else np.cross(np.array([1.0, 0, 0]), z))
    y = np.cross(z, x)
    q = np.asarray(prof, float)
    a = np.linspace(0, TAU, n + 1)
    ring_ = np.cos(a)[:, None] * x + np.sin(a)[:, None] * y
    P = np.array(at, float) + q[:, None, :1] * ring_[None] + q[:, None, 1:] * z
    N = normals(P)
    e = np.gradient(q, axis=0)
    want = ring_[None] * e[:, None, 1:] - e[:, None, :1] * z
    if (q[-1, 1] < q[0, 1] - 1e-9) != inside:
        want = -want
    N = N * np.where(np.einsum("ijk,ijk->ij", N, want) < 0, -1.0, 1.0)[..., None]
    s = np.r_[0, np.cumsum(np.maximum(np.linalg.norm(np.diff(q, axis=0), axis=1), 1e-9))]
    k = max(float(q[:, 0].mean()), .01)
    parts.add(name, skin, P, N, np.stack([np.repeat(a[None] * k, len(q), 0), np.repeat(s[:, None], n + 1, 1)], -1), faces(*P.shape[:2]))


def disc(parts, name, skin, r, at, axis, n=24, up=(0, 1, 0)):
    z = unit(np.array(axis, float))
    x = np.cross(np.array(up, float), z)
    x = unit(x if np.linalg.norm(x) > 1e-3 else np.cross(np.array([1.0, 0, 0]), z))
    y = np.cross(z, x)
    a = np.linspace(0, TAU, n + 1)
    e = np.stack([np.cos(a), np.sin(a)], -1)[None] * np.array([0, r])[:, None, None]
    P = np.array(at, float) + e[..., :1] * x + e[..., 1:] * y
    parts.add(name, skin, P, np.broadcast_to(z, P.shape), e + 1, faces(2, n + 1))


def bracket(parts, wall, at, to, skin="ring", glow="lampglow", k=1.0):
    wall, at, to = (np.array(v, float) for v in (wall, at, to))
    d = unit(to - at)
    side = unit(np.cross(at - wall, [0, 1, 0]))
    c = way([wall, wall + (at - wall) * .35 + [0, .10 * k, 0], wall + (at - wall) * .80 + [0, .13 * k, 0], at - d * .03 * k + [0, .02 * k, 0]], 6)
    tube(parts, "brackets", skin, c, .011 * k, 8, up=side)
    spun(parts, "brackets", skin, [(.045 * k, 0), (.045 * k, .010 * k), (.030 * k, .020 * k), (.014 * k, .030 * k)], wall, at - wall, 20)
    spun(parts, "brackets", skin, curve([(.012 * k, -.045 * k), (.026 * k, -.038 * k), (.040 * k, -.010 * k), (.046 * k, .040 * k), (.060 * k, .075 * k), (.068 * k, .095 * k)], 4), at, d, 24)
    spun(parts, "brackets", skin, curve([(.066 * k, .095 * k), (.056 * k, .072 * k), (.044 * k, .040 * k)], 3), at, d, 24, inside=True)
    disc(parts, "brackets", glow, .050 * k, at + d * .058 * k, d, 20)
    return at + d * .10 * k
