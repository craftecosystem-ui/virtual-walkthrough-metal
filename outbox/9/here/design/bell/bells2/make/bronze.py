import math
import sys

import numpy as np

from bronze_skins import LONG, S as STRIKES, STRIKE, cap_size
from scipy.spatial import cKDTree

from form import BELLS, WORKS
from hall import Hall
from parts import (TAU, almond, lamp, ball, bead, below, cup, curve, faces, high, loft, rail, soft, stand, top, torus, tube, turned, unit, works)
from solid import Parts, normals

H = Hall("bronze", cap=6.5, cusps=(90, 270), cuts=(90, 270), n=180)
F, O, q, C = H.F, H.O, H.q, H.C
LENS = almond(.78)
K = (math.pi / 2, 3 * math.pi / 2)
LAMP = 8.7


def walls():
    for k in range(4):
        a = math.pi / 2 * (k - 1)
        H.wall("wall", f"wall{k % 2}", a, a + math.pi / 2, F.lip, F.y1, 20, 24, chart=f"wall{k}")
    for k in range(2):
        H.cap("cap", "cap", -math.pi / 2 + k * math.pi, math.pi / 2 + k * math.pi, F.y1, 40, 14, chart="cap", at=(cap_size()[0] / 2, cap_size()[1] / 2))


def ribs():
    for a in K:
        s = np.linspace(0, float(F.S[-1]) - .55, 150)
        y = F.y_of_s(s)
        r = F.r(y)
        c = np.stack([H.at(a, float(F.factor(a)) * x - .012, h) for x, h in zip(r, y)])
        t = a + H.az
        side = np.array([math.cos(t), 0, math.sin(t)])
        size = np.interp(s, [0, 1.2, 8, s[-1]], [.135, .105, .070, .045])
        rough = 1 + .10 * np.sin(s * 3.1) * np.exp(-s / 5) + .07 * np.sin(s * 7.7 + 1) * np.exp(-s / 4)
        tube(q, "ribs", "bright", c, size * rough, 14, up=side, flat=1.0)
        for e in (-1, 1):
            tube(q, "ribs", "cast", c + side * e * (size * 1.25)[:, None], size * .34, 8, up=side)


def strikes():
    for m in range(2):
        for a, y in STRIKE:
            a = a + m * math.pi
            spot = lambda a, y: H.at(a, float(F.factor(a)) * float(F.r(y)), y)
            p, e = spot(a, y), 1e-3
            u, v = unit(spot(a + e, y) - spot(a - e, y)), unit(spot(a, y + e) - spot(a, y - e))
            n = np.cross(u, v)
            n *= np.sign((np.array(C) - p) @ n * 1.0) or 1
            bow = []
            for b, h in ((a + .03, y), (a - .03, y), (a, y + .3), (a, y - .3)):
                d = spot(b, h) - p
                bow.append(float(d @ n / (d @ d - (d @ n) ** 2)))
            bow = sum(bow[:2]) / 2, sum(bow[2:]) / 2
            g = np.linspace(0, TAU, 12 * 16 + 1)

            def petals(k, r0, r1, turn, up):
                x = np.abs(((g * k / TAU + turn + .5) % 1 - .5) * 2)
                def at(r):
                    q = np.clip((r - r0) / (r1 - r0), 0, 1)
                    w = np.sqrt(np.maximum(1e-6, 1 - np.clip((q - .42) / .58, 0, 1) ** 2.1)) * .97
                    d = np.sqrt(np.maximum(0, 1 - (x / w) ** 2))
                    return up * d ** .55 * (np.sin(np.pi * np.clip(.16 + q * .76, 0, 1)) ** .6) * (1 + .20 * np.exp(-(x / .10) ** 2)) * ((r > r0) & (r < r1))
                return at

            back, front = petals(12, .24, .540, .5, .024), petals(12, .20, .470, 0, .040)

            def sheet(skin, r, z, step=2, above=None):
                rise = z
                z = z + .006 + r * r * (bow[0] * np.cos(g) ** 2 + bow[1] * np.sin(g) ** 2)[None]
                P = p + r[..., None] * (np.cos(g)[None, :, None] * u + np.sin(g)[None, :, None] * v) + z[..., None] * n
                N = normals(P)
                N *= np.where(np.einsum("ijk,k->ij", N, n) < 0, -1.0, 1.0)[..., None]
                N[0] = N[0] if r[0].max() > 1e-6 else n
                T = np.stack([r * np.cos(g)[None] + 1, r * np.sin(g)[None] + 1], -1)
                i = np.unique(np.r_[np.arange(0, len(r), step), len(r) - 1])
                P, N, T = P[i][:, ::2], N[i][:, ::2], T[i][:, ::2]
                I = faces(*P.shape[:2])
                if above is None:
                    q.add("strike", skin, P, N, T, I)
                else:
                    I = I[rise[i][:, ::2].reshape(-1)[I].max(1) > above]
                    q.add("strike", skin, P.reshape(-1, 3), N.reshape(-1, 3), T.reshape(-1, 2), I)

            r = np.r_[1e-7, .05, .10, .135, .155, .166, .170, .172]
            sheet("bright", np.repeat(r[:, None], len(g), 1), np.repeat(np.interp(r, [0, .05, .10, .135, .155, .166, .172], [.066, .065, .061, .054, .045, .032, .014])[:, None], len(g), 1), 1)
            t = np.linspace(-.012, .012, 7)
            sheet("bright", np.repeat((.186 + t)[:, None], len(g), 1), np.repeat((.016 + .016 * np.sqrt(np.maximum(0, 1 - (t / .012) ** 2)))[:, None], len(g), 1))
            r = np.r_[.172, np.linspace(.330, .545, 22)]
            sheet("cast", np.repeat(r[:, None], len(g), 1), np.stack([np.maximum(back(x), .004) for x in r]))
            r = np.linspace(.196, .474, 25)
            sheet("bright", np.repeat(r[:, None], len(g), 1), np.stack([np.where(front(x) > 1e-3, front(x) - .006, -.020) for x in r]), 3, above=.004)
            t = np.linspace(-.019, .019, 9)
            sheet("bright", np.repeat((.561 + t)[:, None], len(g), 1), np.repeat((-.030 + .054 * np.sqrt(np.maximum(0, 1 - (t / .019) ** 2)))[:, None], len(g), 1))


def crown():
    y = F.lip + F.high
    turned(q, "boss", "cast", curve([(.10, y - .62), (.30, y - .58), (.42, y - .46), (.36, y - .34), (.52, y - .26), (.86, y - .16), (1.02, y - .02), (1.06, y + .08)], 6), C, 96)
    top(q, "boss", "cast", .115, y - .612, C, n=48, up=-1)
    turned(q, "boss", "bright", bead(y - .47, .40, .040), C, 72)
    rng = np.random.default_rng(3)
    for i in range(10):
        a = (i + .5) * TAU / 10
        r = 2.35 + .12 * math.sin(3 * i)
        rf = r * (float(F.factor(a)) * .55 + .45)
        s = float(np.interp(r, F.Rr[::-1], F.Y[::-1]))
        p = H.at(a, rf, float(np.interp(rf / float(F.factor(a)), F.Rr[::-1], F.Y[::-1])))
        R = .200 + .050 * rng.random()
        L = .20 + .13 * rng.random()
        turned(q, "risers", "cast", [(R * .96, -L), (R, -L + .012), (R * 1.03, -.02), (R * 1.22, .10), (R * 1.6, .30)], p, 28)
        top(q, "risers", "cutface", R * .97, -L, p, n=28, up=-1)


def lantern():
    y0, y1 = LAMP - 1.45, LAMP + 1.30
    f = lambda t: .66 * np.sin(np.pi * np.clip(t, .015, .985) ** .92) ** .78
    t = np.linspace(.03, .97, 26)
    loft(q, "core", "alabaster", np.stack([f(t) * .90, y0 + (y1 - y0) * t], 1), C, LENS, H.az, 72, K, scale=.40)
    for i, k in enumerate(np.linspace(.055, .945, 15)):
        r = float(f(k)) * .90 + .045
        torus(q, "lampring", "bright" if i % 2 else "cast", (C[0], y0 + (y1 - y0) * k, C[2]), r, .027 if i % 2 else .021, 0, 84, 10, shape=LENS, turn=H.az)
    for a in (0, math.pi / 2, math.pi, 3 * math.pi / 2):
        k = np.linspace(.04, .96, 40)
        r = (f(k) * .90 + .050) * float(LENS(np.array(a)))
        p = np.stack([H.at(a, x, y0 + (y1 - y0) * h) for x, h in zip(r, k)])
        tube(q, "lampring", "bright", p, .014, 8, up=np.array([math.cos(a + H.az), 0, math.sin(a + H.az)]))
    turned(q, "lampcap", "cast", curve([(.06, y1 + .44), (.13, y1 + .40), (.16, y1 + .30), (.12, y1 + .20), (.20, y1 + .10), (.34, y1 - .02), (.30, y1 - .10)][::-1], 5), C, 56)
    turned(q, "lampcap", "bright", curve([(0, y0 - .46), (.030, y0 - .43), (.050, y0 - .36), (.026, y0 - .28), (.050, y0 - .20), (.115, y0 - .10), (.150, y0 + .02), (.20, y0 + .09)], 5), C, 48)
    a = y1 + .42
    b = F.lip + F.high - .58
    n = int((b - a) / .30)
    for i in range(n + 1):
        m = a + (b - a) * (i + .5) / (n + 1)
        h = (b - a) / (n + 1) * .66
        g = np.linspace(0, TAU, 25)
        w = np.array([math.cos(H.az + (i % 2) * math.pi / 2), 0, math.sin(H.az + (i % 2) * math.pi / 2)])
        p = np.array([C[0], m, C[2]]) + np.cos(g)[:, None] * w * .062 + np.sin(g)[:, None] * np.array([0, h, 0])
        tube(q, "chain", "cast", p, .016, 8, closed=True)
    H.ghosts += ["alabaster"]
    H.light("lantern", "POINT", (C[0], LAMP, C[2]), 640, (1, .88, .72), size=.42, dark=True)
    H.light("down", "SPOT", (C[0], y0 - .1, C[2]), 620, (1, .89, .75), size=.10, to=(C[0], 1.5, C[2]), wide=30, blend=.8, dark=True)
    H.lamps.append(dict(at=[C[0], LAMP, C[2]], size=1.2, kind="lantern"))


def floors():
    H.floor("floor", 9)
    below(q, O, F, "cast", "bright")
    m = [(1.52, .0, .14), (1.12, .14, .28)]
    for r, y0, y1 in m:
        loft(q, "dais", "cast", soft([(r, y0), (r, y1 - .016), (r - .012, y1)], .006), C, LENS, H.az, 120, K)
        loft(q, "dais", "bright", bead(y1 - .030, r - .004, .012), C, LENS, H.az, 120, K)
        top(q, "dais", "cast", r - .012, y1, C, LENS, H.az, 96)
    R = F.floor_r
    for m in range(2):
        s = -1 if m else 1
        for n, (P, l) in enumerate(zip(STRIKES, LONG)):
            for d in np.arange(4 if n == 0 else 4, 40):
                rad = .62 + l * d
                h = P[1]
                if rad <= h:
                    continue
                r = math.sqrt(rad * rad - h * h)
                g = np.linspace(0, TAU, max(480, int(TAU * r / .02)))
                x, z = P[0] + r * np.sin(g), P[2] + r * np.cos(g)
                a = np.arctan2(x, z)
                rho = np.hypot(x, z)
                ok = (rho < F.factor(a) * (R - .10)) & (z > 0.002) & (rho > 1.60 * LENS(a))
                ok &= np.abs(rho / F.factor(a) - 10.55) > .085
                if n:
                    e = np.sqrt((x - STRIKES[0][0]) ** 2 + STRIKES[0][1] ** 2 + (z - STRIKES[0][2]) ** 2)
                    k = (e - .62) / LONG[0]
                    ok &= (np.abs(k - np.round(k)) * LONG[0] * e / np.sqrt(np.maximum(e * e - STRIKES[0][1] ** 2, .01)) > .030) | (np.round(k) < 4)
                i = np.flatnonzero(ok)
                if len(i) < 3:
                    continue
                for run in np.split(i, np.flatnonzero(np.diff(i) > 1) + 1):
                    if len(run) < 9:
                        continue
                    run = run[np.unique(np.linspace(0, len(run) - 1, max(3, len(run) // 6)).round().astype(int))]
                    xx, zz = x[run] * s, z[run] * s
                    ca, sa = math.cos(H.az), math.sin(H.az)
                    wx, wz = C[0] + xx * ca + zz * sa, C[2] + xx * sa - zz * ca
                    out = np.clip((np.hypot(xx, zz) / F.factor(np.arctan2(xx, zz)) - 1.5) / 7.7, 0, 1)
                    way_ = np.zeros(len(run))
                    for g_ in F.entrances():
                        o = math.radians(g_) - H.az
                        l_, c_ = xx * math.sin(o) + zz * math.cos(o), xx * math.cos(o) - zz * math.sin(o)
                        way_ = np.maximum(way_, (l_ > 1.2) * np.clip(1.5 - np.abs(c_) / .62, 0, 1))
                    rub = .5 + .5 * np.sin(xx * 2.9 + 1.7 * np.sin(zz * 2.3 + d) + zz * 1.3)
                    keep = np.clip(1 - out ** 1.35 - way_ * (.18 + .55 * rub), 0, 1) * (1 - .22 * rub * out)
                    wide = (.043 if n == 0 else .027) * (.24 + .76 * keep)
                    tone = .02 + .38 * (1 - keep)
                    for part in np.split(np.arange(len(run)), np.flatnonzero(np.diff((keep > .10).astype(int))) + 1):
                        if len(part) >= 3 and keep[part[1]] > .10:
                            H.strip("lines", "inlay", np.stack([wx, wz], 1)[part], wide[part], tone=tone[part])
    H.channel(10.55, "channel")
    n = 26
    L = O.line(10.55)
    L = np.concatenate([L, L[:1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]
    for i in range(n):
        t = (i + .5) / n * s[-1]
        p = np.array([np.interp(t, s, L[:, j]) for j in range(3)])
        e = np.array([np.interp((t + .2) % s[-1], s, L[:, j]) for j in range(3)]) - p
        o = unit(p - np.array(C))
        H.light("channel", "AREA", p + [0, .012, 0], 44, (1, .87, .70), size=(s[-1] / n * .92, .10), to=p + o * .55 + [0, 3.2, 0], spread=128)


def lamps():
    ca, sa = math.cos(H.az), math.sin(H.az)
    put = lambda x, z: (C[0] + x * ca + z * sa, C[2] + x * sa - z * ca)
    P1, P2 = STRIKES[0], STRIKES[1]
    done = []
    for P, l, k, step in ((P1, LONG[0], 9, .74), (P2, LONG[1], 13, .74)):
        rad = .62 + l * k
        r = math.sqrt(rad * rad - P[1] ** 2)
        for g in np.arange(0, TAU, step / r):
            x, z = P[0] + r * math.sin(g), P[2] + r * math.cos(g)
            a = math.atan2(x, z)
            rho = math.hypot(x, z)
            if rho > float(F.factor(a)) * 9.9 or rho < 2.0:
                continue
            w = put(x, z)
            if any(math.hypot(w[0] - s["x"], w[1] - s["z"]) < .62 for s in F.stands):
                continue
            if any(math.hypot(w[0] - v[0], w[1] - v[1]) < .30 for v in done):
                continue
            done.append(w)
            H.flames.append(cup(q, w[0], .003, w[1], "bright", .95))
    for i in range(14):
        a = (i + .5) * TAU / 14 + H.az
        r = 1.33 * float(LENS(np.array(a - H.az)))
        H.flames.append(cup(q, C[0] + r * math.sin(a), .14, C[2] - r * math.cos(a), "bright", .8))


LIFT = {1: .012, 2: .10, 6: .06, 9: .07}
FORMS = {2: 1, 3: 0, 4: 2, 5: 0, 6: 1, 7: 2, 8: 0, 9: 1, 10: 2, 11: 1}


LAMPS = {
    2: ("petal", -56, 30, .44, 1.00, (1, .86, .68), .80),
    3: ("bell", 44, 38, .54, 1.05, (1, .91, .79), .95),
    4: ("ladle", -60, 33, .72, 1.00, (1, .92, .81), 1.20),
    5: ("bell", 66, 32, .32, 1.30, (1, .85, .66), .80),
    6: ("disc", -74, 24, .31, 1.75, (1, .87, .70), .72),
    7: ("ladle", -56, 36, .36, 1.10, (1, .90, .77), .76),
    8: ("petal", 60, 30, .27, 1.00, (1, .84, .64), .58),
    9: ("disc", -62, 28, .32, 1.15, (1, .86, .67), .72),
}
ON_FLOOR = {3: .53, 4: .60}
ROOMY = {7: .265}


def faced(s, spot):
    return math.radians(toward(spot)) if spot in (7, 8) else math.atan2(C[0] - s["x"], C[2] - s["z"])


def seen_shape(name):
    d = BELLS / "works" / name
    return np.concatenate([np.fromfile(v, np.float32).reshape(-1, 3) for v in sorted(d.glob("*.P"))]).astype(float)


def beside(s, spot, w, h, R, to):
    form, side, rise, far, force, colour, size = LAMPS[spot]
    ground = ON_FLOOR.get(spot)
    t, m = faced(s, spot), 1 if side > 0 else -1
    x, z = np.array([math.cos(t), 0, -math.sin(t)]), np.array([math.sin(t), 0, math.cos(t)])
    base = np.array([s["x"], h, s["z"]])
    half = np.array([w["width"], w["depth"]]) / 2
    aim = base + [0, LIFT.get(spot, 0) + w["height"] * .52, 0]
    a, e = math.radians(side), math.radians(rise)
    head = aim + far * (math.cos(e) * (math.sin(a) * x + math.cos(a) * z) + [0, math.sin(e), 0])
    shape_ = seen_shape(w["id"]) @ np.stack([x, [0, 1, 0], z]) + base + [0, LIFT.get(spot, 0), 0]
    door = H.at(math.radians(F.entrances()[0]) - H.az, 9.6, 1.62)
    eyes = [np.array([s["x"], 1.62, s["z"]]) + z * (1.75 if ground else 1.25), np.array(door)]

    def free(line):
        gaps = []
        for eye in eyes:
            mid = aim - eye
            far_ = np.linalg.norm(mid)
            f = mid / far_
            r = unit(np.cross(f, [0, 1, 0]))
            flat = lambda p: np.stack([(p - eye) @ r, (p - eye) @ np.cross(r, f)], 1) / np.maximum((p - eye) @ f, .05)[:, None] * far_
            fine = np.concatenate([a_ + (b_ - a_) * np.linspace(0, 1, 12)[:, None] for a_, b_ in zip(line, line[1:])])
            gaps.append(float(cKDTree(flat(shape_)).query(flat(fine))[0].min()))
        return gaps

    if ground:
        feet = [base - [0, h, 0] + x * m * ground]
    else:
        feet = []
        for u in np.linspace(-R, R, 41):
            for v in np.linspace(-R, R, 41):
                p = u * x + v * z
                turn = math.atan2(p[0], -p[2]) - to
                clear = float(np.linalg.norm(np.maximum(np.abs([u, v]) - half, 0)))
                if math.hypot(u, v) > (R - .013) * float(LENS(np.array(turn))) - .029 or clear < .036:
                    continue
                feet.append((math.hypot(u - m * (half[0] + .055), v - .02) + 6 * max(0, .055 - clear), *(base + p)))
        feet = [np.array(v[1:]) for v in sorted(feet)[:160]]
    if not feet:
        sys.exit(f"no room for the lamp of work {spot}")
    tried = [(free(lamp(Parts(), form, v, head, aim, "bright", "lampglow", size)[1]), v) for v in feet]
    good = [v for v in tried if min(v[0]) > .012] or [v for v in tried if v[0][0] > .012]
    seen_, foot = good[0] if good else max(tried, key=lambda v: v[0][0])
    p, line = lamp(q, form, foot, head, aim, "bright", "lampglow", size)
    d = line - base
    out = np.stack([np.abs(d @ x) - half[0], np.abs(d @ z) - half[1], np.maximum(d[:, 1] - LIFT.get(spot, 0) - w["height"], -d[:, 1] - 1e9)], 1)
    gap = np.where((out > 0).any(1), np.linalg.norm(np.maximum(out, 0), axis=1), 0).min()
    if gap < .02:
        sys.exit(f"the lamp of work {spot} comes within {gap * 1000:.0f} mm of it")
    print(f"lamp {spot} {form}: foot {np.round([(foot - base) @ x, (foot - base) @ z], 3).tolist()}, light {np.round([(p - base) @ x, p[1] - h, (p - base) @ z], 3).tolist()}, {gap * 1000:.0f} mm from the work, seen beside its outline by {seen_[0] * 1000:.0f} mm from before it, {seen_[1] * 1000:.0f} mm from the entrance")
    H.light("work", "SPOT", p, 65 * force * float(np.linalg.norm(aim - p)) ** 2, colour, size=.024, to=aim, wide=86 if spot == 3 else 74, blend=.8)


def stands():
    tops = {}
    for s in F.stands:
        spot = int(s["id"].split("-")[-1])
        w = WORKS["bronze"].get(spot)
        to = math.atan2(s["x"] - C[0], -(s["z"] - C[2])) if spot > 1 else H.az
        if spot == 1:
            stand(q, s["x"], s["z"], .42, .66, 0, LENS, K, H.az, "stand", "bright", "cast", 96, y0=.28)
            tops[1] = .94
            continue
        h = high(w) if w else 1.06
        R = min(.43, max(.205, .5 * math.hypot(w["width"], w["depth"]) * 1.08 + .05)) if w else .26
        R = ROOMY.get(spot, R)
        stand(q, s["x"], s["z"], R, h, FORMS[spot], LENS, K, to, "stand", "bright", "cast", 72)
        tops[spot] = h
        if spot in LAMPS:
            beside(s, spot, w, h, R, to)
    return tops


def toward(spot):
    s = next(s for s in F.stands if s["id"] == f"bronze-{spot}")
    e = H.at(math.radians(F.entrances()[0]) - H.az, 9.6)
    return math.degrees(math.atan2(e[0] - s["x"], e[2] - s["z"]))


if __name__ == "__main__":
    walls()
    ribs()
    strikes()
    H.crown = crown
    H.lip("cast", "bright")
    lantern()
    floors()
    lamps()
    tops = stands()
    H.toward("figure", (66, 108), 2.62, (C[0], 1.62, C[2]), 74, 9.5, "bright")
    rail(q, F, O, F.floor_r - .20, "fence", "bright", "cast", 1.20, size=(1.20, .87), pair=True)
    spots = works(F, tops, turns={1: 92, **{k: toward(k) for k in (7, 8)}}, hold=LIFT)
    at = {s["spot"]: s for s in spots}
    H.hold(at[1], [], plate=(.135, .195, .012, .012))
    H.hold(at[2], [[(e * .132, -.10, -.030), (e * .134, -.045, -.034), (e * .136, .022, -.046)] for e in (-1, 1)], r=.011)
    H.hold(at[6], [[(0, -.06, -.026), (0, .010, -.022), (0, .070, -.012), (0, .086, -.0062)]] + [[(0, .004, -.022), (e * .030, .002, -.016), (e * .050, .008, -.006), (e * .050, .0135, .001)] for e in (-1, 1)], r=.0032)
    H.hold(at[9], [[(0, -.07, -.055), (0, .010, -.054), (0, .085, -.048), (0, .100, -.031)], [(0, -.030, -.055), (-.003, -.010, -.042), (-.004, .003, -.026)]], r=.0050)
    near = [("lid", .002), ("wall", 1e-6), ("cap", 1e-6), ("ribs", .006), ("strike", .002), ("boss", .004), ("risers", .003), ("core", .004), ("lampring", .003), ("lampcap", .003), ("chain", .003), ("floor", .002), ("lines", .004), ("dais", .002), ("channel", .004), ("cups", .0022), ("rail", .0024), ("stands", .0019), ("arms", .0015), ("holders", .0012), ("brackets", .0016), ("lip", .003), ("outer", .02), ("edge", .01)]
    far = [("lid", .02), ("wall", 1e-6), ("cap", 1e-6), ("outer", .03), ("ribs", .03), ("core", .03), ("lampring", .02), ("lampcap", .03), ("chain", .02), ("rail", .008), ("stands", .010), ("dais", .01), ("lip", .01), ("edge", .03)]
    dense = [("lid", 4), ("floor", 40), ("stands", 40), ("dais", 40), ("rail-panel", 18), ("rail", 20), ("lip", 20), ("wall", 21), ("cap", 16), ("ribs", 14), ("core", 14), ("lampring", 14), ("chain", 8), ("cups", 26), ("lines", 12), ("arms", 24), ("holders", 24), ("brackets", 24), ("strike", 34), ("outer", 7), ("edge2", 4), ("edge", 10), ("channel", 16)]
    H.finish(spots, dict(lantern=LAMP, tops=tops), near, far, dense, skip=("holders", "cups", "lines", "arms", "brackets", "strike", "risers", "boss", "channel"), export="web" in sys.argv)
