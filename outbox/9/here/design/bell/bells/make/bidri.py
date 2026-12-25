import json
import math
import sys

import numpy as np

import web
from common import arm, disc_below, facing, fitted, holder, pedestal, rail, stands, works_on
from form import BELLS, Facets
from solid import Outline, Parts, around, ball, box, curve, faces, normals, soft, tube, turned

F = Facets("bidri")
OUT = BELLS / "shapes/bidri"
O = Outline(F, [k * 45 for k in range(8)], 96)
C = (F.c[0], 0, F.c[1])
FIELD, SEAM, HEM, GARDEN, HEAVEN = 1.36, 7.4, (4.42, 1.42), (4.34, 6.12, 1.32), (6.92, 11.515, 7.27)

HOLD = {9: (.0030, .030, .26, .55)}
MOVED = {"de059263": 7, "717a24b2": 10}


def wall(q):
    for k in range(8):
        m = math.radians(F.middle(k))
        u, r = np.array([math.sin(m), -math.cos(m)]), np.array([math.cos(m), math.sin(m)])
        x = np.linspace(-1, 1, 13)
        P = np.stack([F.c[0] + F.a[:, None] * u[0] + F.w[:, None] * x * r[0], np.repeat(F.y[:, None], 13, 1), F.c[1] + F.a[:, None] * u[1] + F.w[:, None] * x * r[1]], -1)
        N = normals(P)
        T = np.stack([F.w[:, None] * x, np.repeat(F.v[:, None], 13, 1)], -1)
        out = np.array([-u[0], -.1, -u[1]])
        for part, lo, hi in (("hem", 0, FIELD), ("garden", FIELD, SEAM), ("heaven", SEAM, F.long)):
            v = np.unique(np.r_[lo, F.v[(F.v > lo) & (F.v < hi)], hi])
            for side in ((0, 12),) if part == "heaven" else ((0, 6), (6, 12)):
                mix = lambda A: np.stack([[np.interp(v, F.v, A[:, i, j]) for j in range(A.shape[2])] for i in side]).transpose(2, 0, 1)
                p, n, l = mix(P), mix(N), mix(T)
                if part == "heaven":
                    t = l + [HEAVEN[0] * (k % 4 + .5), HEAVEN[1] * (k // 4) - HEAVEN[2]]
                elif part == "garden":
                    t = np.stack([np.abs(l[..., 0]) + GARDEN[0] * (k % 4), l[..., 1] - GARDEN[2] + GARDEN[1] * (k // 4)], -1)
                else:
                    t = np.stack([np.abs(l[..., 0]), l[..., 1] + HEM[1] * (k % 2)], -1)
                q.add(part, part, p, n / np.linalg.norm(n, axis=2, keepdims=True), t, faces(*p.shape[:2]), out=out, L=l, chart=f"facet{k}")


def lip(q):
    r0, y0 = float(F.rin[0]), F.lip
    R = F.R
    O.sweep(q, "lip", "black", soft([(r0, y0 + .001), (r0 + .02, y0 - .035), (r0 + .10, y0 - .06), (R - .07, y0 - .06), (R + .015, y0 - .02), (R + .02, y0 + .06), (R - .01, y0 + .12)], .02), inward=False)
    y = np.linspace(y0 + .12, y0 + F.high, 60)
    O.sweep(q, "outer", "outer", np.stack([F.r_out(y), y], 1))
    q.p[("outer", "black")] = q.p.pop(("outer", "outer"))
    q.m[("outer", "black")] = [{**m, "only": "far"} for m in q.m.pop(("outer", "outer"))]
    O.sweep(q, "liptrim", "trim", [(r0 + .045, y0 - .0655), (R - .06, y0 - .0655)])


def ribs(q):
    for k in range(8):
        a = math.radians(F.az + k * 45)
        i = F.v < 17.6
        r, y = F.rin[i] - .012, F.y[i]
        s = F.v[i]
        t = np.linspace(.0, s[-1], 240)
        r, y = np.interp(t, s, r), np.interp(t, s, y)
        c = np.stack([F.c[0] + r * math.sin(a), y, F.c[1] - r * math.cos(a)], 1)
        side = np.array([math.cos(a), 0, math.sin(a)])
        size = .070 * np.interp(t, [0, 9, 17.6], [1, .8, .5])
        inn = np.cross(np.gradient(c, axis=0), side)
        inn /= np.linalg.norm(inn, axis=1, keepdims=True)
        if inn[60] @ np.array([-math.sin(a), 0, math.cos(a)]) < 0:
            inn = -inn
        g = np.radians(np.linspace(-100, 100, 21))
        N = np.cos(g)[None, :, None] * inn[:, None] + np.sin(g)[None, :, None] * side
        along = np.r_[0, np.cumsum(np.diff(t) * (.5 * (size[1:] + size[:-1]) / .070) ** -.5)]
        T = np.stack([np.repeat(along[:, None], 21, 1), np.repeat((g / g[-1] * .5 + .5)[None] * RIB[1], 240, 0)], -1)
        q.add("ribs", "rib", c[:, None] + size[:, None, None] * N, N, T, faces(240, 21), L=np.stack([np.repeat(t[:, None], 21, 1), size[:, None] * g[None]], -1), only="web")
        q.only = "fine"
        tube(q, "ribs", "black", c, size, 12, up=side)
        for e in (-1, 1):
            tube(q, "ribs", "ring", c + side * e * (size * 1.02)[:, None] + inn * .012, size * .16, 8, up=side)
        d = .15
        for v in np.arange(.12, t[-1], d):
            w = float(np.interp(v, t, size))
            p = np.array([np.interp(v, t, c[:, j]) for j in range(3)]) + np.array([np.interp(v, t, inn[:, j]) for j in range(3)]) * w * .96
            ball(q, "beads", "ring", p, w * .36, 10, 6)
        q.only = None


RIB = (.15, .244)


def crown(q):
    y = F.lip + F.high
    turned(q, "boss", "black", curve([(.036, y - 1.03), (.10, y - 1.02), (.17, y - 1.00), (.24, y - .92), (.17, y - .84), (.30, y - .76), (.62, y - .66), (.93, y - .50), (1.10, y - .30), (1.16, y - .10)], 6), C, 128, lobes=16, depth=.07)
    turned(q, "boss2", "ring", curve([(1.10, y - .31), (1.15, y - .30), (1.17, y - .265), (1.15, y - .23)], 4), C, 128, lobes=16, depth=.07)
    turned(q, "boss3", "ring", curve([(.16, y - 1.02), (.25, y - .97), (.27, y - .92), (.25, y - .87), (.16, y - .82)], 4), C, 64)


LAMP = 7.9


def lantern(q):
    y = LAMP
    k = 1.17
    body = curve([(.70, y + 1.32), (.86, y + 1.02), (1.05, y + .55), (1.146, y), (1.06, y - .55), (.86, y - 1.03), (.60, y - 1.38), (.40, y - 1.60)], 9)
    turned(q, "lantern", "lantern", body, C, 160, lobes=8, depth=.075, scale=7.2 / (2 * np.pi))
    r = np.interp(np.linspace(0, 1, 90), np.linspace(0, 1, len(body)), body[:, 0]) * (1 - .075) + .012
    h = np.interp(np.linspace(0, 1, 90), np.linspace(0, 1, len(body)), body[:, 1])
    for i in range(8):
        a = (i + .5) * math.pi / 4
        P = np.stack([C[0] + r * math.sin(a), h, C[2] - r * math.cos(a)], 1)
        tube(q, "rings", "ring", P, .017, 8, up=np.array([math.cos(a), 0, math.sin(a)]))
    turned(q, "cap", "black", curve([(.045, y + 2.42), (.10, y + 2.36), (.15, y + 2.24), (.10, y + 2.12), (.17, y + 2.02), (.44, y + 1.86), (.68, y + 1.60), (.76, y + 1.37)], 6), C, 128, lobes=16, depth=.05)
    for r0, h0, w in ((.72, y + 1.345, .040), (.41, y - 1.615, .030)):
        turned(q, "rings", "ring", curve([(r0 - .03, h0 - w), (r0 + .012, h0 - w * .8), (r0 + .034, h0), (r0 + .012, h0 + w * .8), (r0 - .03, h0 + w)], 5), C, 128)
    p = curve([(.40, y - 1.64), (.44, y - 1.72), (.27, y - 1.84), (.13, y - 1.95), (.15, y - 2.05), (.29, y - 2.17), (.345, y - 2.35), (.29, y - 2.53), (.14, y - 2.68), (.07, y - 2.80), (.09, y - 2.88), (.05, y - 2.97), (0, y - 3.04)], 7)
    wide = p[:, 0] > .235
    cuts = np.flatnonzero(np.diff(wide.astype(int))) + 1
    for part in np.split(np.arange(len(p)), cuts):
        turned(q, "tail", "tail" if wide[part[0]] else "black", p[max(0, part[0] - 1):part[-1] + 1], C, 96, scale=.36 if wide[part[0]] else None)
    for r0, h0, w in ((.125, y - 1.95, .018), (.335, y - 2.35, .016), (.062, y - 2.80, .012)):
        turned(q, "rings", "ring", curve([(r0 - .004, h0 - w), (r0 + .014, h0 - w * .7), (r0 + .022, h0), (r0 + .014, h0 + w * .7), (r0 - .004, h0 + w)], 4), C, 72)
    q.only = "fine"
    turned(q, "glow", "glow", curve([(0, y + .95), (.24, y + .88), (.46, y + .58), (.55, y + .10), (.52, y - .40), (.36, y - .86), (.14, y - 1.06), (0, y - 1.08)], 6), C, 48)
    q.only = None
    top = F.lip + F.high - 1.0
    turned(q, "rod", "black", [(.040, y + 2.4), (.040, top)], C, 24)
    for v in np.arange(y + 3.1, top - .2, .95):
        turned(q, "rod", "ring", curve([(.040, v - .10), (.060, v - .075), (.098, v), (.060, v + .075), (.040, v + .10)], 4), C, 32)


def floor(q):
    for k in range(4):
        b = np.radians([90 * k, 90 * k + 22.5, 90 * k + 67.5, 90 * k + 90])
        r = F.floor_r * np.array([math.cos(math.pi / 8), 1, 1, math.cos(math.pi / 8)])
        P = np.stack([np.r_[0, r * np.sin(b)], np.zeros(5), np.r_[0, -r * np.cos(b)]], 1)
        flat = np.stack([P[:, 0], -P[:, 2]], 1)
        c, s = math.cos(math.radians(90 * k)), math.sin(math.radians(90 * k))
        T = np.stack([flat[:, 0] * c - flat[:, 1] * s, flat[:, 0] * s + flat[:, 1] * c], 1)
        q.add("floor", "floor", P + C, np.tile([0, 1, 0], (5, 1)), T, np.array([[0, 1, 2], [0, 2, 3], [0, 3, 4]]), L=flat, chart="floor")
    disc_below(q, O, F)
    D = Outline(F, [k * 45 for k in range(8)], 96)
    steps = ((1.20, 0, .15), (.84, .15, .30))
    for r, y0, y1 in steps:
        D.sweep(q, "dais", "trim", [(r, y0), (r, y1 - .012)])
        D.sweep(q, "daisring", "ring", soft([(r, y1 - .013), (r + .006, y1 - .012), (r + .006, y1 - .004), (r - .002, y1), (r - .05, y1)], .002))
        D.plate(q, "daistop", "polish", r - .05, y1, rings=2)
    return [D.line(1.02, .15), D]


def cups(q, D):
    lamps = []
    P = np.concatenate([around(O, 10.75, 1.05), around(D, 1.025, .36, .15)])
    for x, y, z in P:
        turned(q, "cups", "ring", curve([(0, 0), (.032, 0), (.024, .012), (.034, .026), (.046, .040), (.040, .041), (.028, .030), (0, .026)], 3), (x, y, z), 16)
        lamps.append((x, y + .034, z))
    return lamps


def star_lamps(q, S):
    for s in S:
        if s["mag"] >= 3:
            continue
        R = float(np.interp(s["mag"], [-1.5, 0, 1, 2, 3], [.21, .165, .135, .110, .090]))
        s["gem"] = R * .27
        p, nn = np.array(s["p"]), np.array(s["n"])
        a = np.cross(nn, [0, 1, 0])
        a /= np.linalg.norm(a)
        b = np.cross(a, nn)
        t = np.arange(16) * np.pi / 8 + np.pi / 2
        r = np.where(np.arange(16) % 2, .30, np.where(np.arange(16) % 4 == 2, .62, 1.0)) * R
        h = np.where(np.arange(16) % 2, .30, .06) * R * .30 + .004
        E = np.stack([np.cos(t) * r, np.sin(t) * r], 1)
        rim = p + E @ np.stack([a, b]) + nn * h[:, None]
        top = p + nn * (R * .30 + .004)
        P, N, T, I = [], [], [], []
        for j in range(16):
            v = np.array([top, rim[j], rim[(j + 1) % 16]])
            g = np.cross(v[1] - v[0], v[2] - v[0])
            g /= np.linalg.norm(g)
            g = g if g @ nn > 0 else -g
            P += list(v)
            N += [g] * 3
            T += [(0, 0), tuple(E[j]), tuple(E[(j + 1) % 16])]
            I.append([3 * j, 3 * j + 1, 3 * j + 2])
            low = np.array([rim[j], rim[(j + 1) % 16], rim[(j + 1) % 16] - nn * h[(j + 1) % 16], rim[j] - nn * h[j]])
            g = np.cross(low[1] - low[0], low[2] - low[0])
            g /= np.linalg.norm(g)
            m = low.mean(0) - p
            g = g if g @ m > 0 else -g
            k = len(P)
            P += list(low)
            N += [g] * 4
            T += [tuple(E[j]), tuple(E[(j + 1) % 16]), tuple(E[(j + 1) % 16] * 1.05), tuple(E[j] * 1.05)]
            I += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
        off = 0
        J = np.array(I)
        q.add("starlamps", "ring", np.array(P), np.array(N), np.array(T), J)


if __name__ == "__main__":
    q = Parts()
    wall(q)
    lip(q)
    ribs(q)
    crown(q)
    lantern(q)
    D = floor(q)[1]
    for s in F.stands[1:]:
        x, z = s["x"], s["z"]
        turned(q, "rosette", "ring", soft([(.640, .0), (.640, .0045), (.632, .007), (.624, .007)], .002), (x, 0, z), 64)
        g = np.linspace(0, 2 * np.pi, 65)
        for r0, r1 in ((.20, .624),):
            P = np.stack([np.stack([x + r * np.sin(g), np.full(65, .007), z - r * np.cos(g)], 1) for r in (r0, r1)])
            q.add("rosette", "rosette", P, np.broadcast_to([0, 1, 0], P.shape), np.stack([P[..., 0] - x + .68, z - P[..., 2] + .68], -1), faces(2, 65))
    works = fitted(F, MOVED)
    spots = stands(q, F, centre=(.40, .82, .30), forms={1: 0, 2: 1, 3: 2, 4: 0, 5: 1, 6: 2, 7: 1, 8: 1, 9: 2, 10: 0, 11: 0}, works=works, arms=False, riser=.10)
    turns = {s["spot"]: facing(F, s) for s in spots}
    for s in spots:
        w = works[s["spot"]]
        if not w:
            continue
        foot = s["y"] - (.10 if s["spot"] == 1 else 0)
        if s["spot"] in HOLD:
            holder(q, s, w, turns[s["spot"]], *HOLD[s["spot"]])
        s["arm"] = arm(q, F, s, w, s["spot"], foot, front=turns[s["spot"]])
    posts = rail(q, F, O, F.floor_r - .20)
    lamps = cups(q, D)
    out = []
    for k in range(8):
        for u, v, mag, bv, hr in json.loads((BELLS / f"skins/bidri/lamps{k}.json").read_text()):
            a, y, _ = F.at(v)
            m = math.radians(F.middle(k))
            r = np.array([math.cos(m), math.sin(m)])
            i = int(np.searchsorted(F.v, v))
            d = np.array([F.a[i] - F.a[i - 1], F.y[i] - F.y[i - 1]])
            d /= np.linalg.norm(d)
            n = np.array([-math.sin(m) * d[1], d[0], math.cos(m) * d[1]])
            out.append(dict(p=[F.c[0] + a * math.sin(m) + u * r[0], float(y), F.c[1] - a * math.cos(m) + u * r[1]], n=n.tolist(), mag=mag, bv=bv, hr=hr))
    star_lamps(q, out)
    q.save(OUT)
    if "web" in sys.argv:
        near = [("hem", .0015), ("garden", .003), ("heaven", .004), ("rosette", .002), ("lantern", .003), ("cap", .004), ("boss", .006), ("tail", .0022), ("rings", .003), ("rod", .003), ("cups", .0022), ("rail", .0016), ("stands", .0012), ("arms", .0007), ("holders", .0004), ("dais", .001), ("lip", .002), ("outer", .02), ("starlamps", .0001)]
        far = [("hem", .03), ("garden", .04), ("heaven", .05), ("outer", .02), ("lantern", .03), ("cap", .03), ("boss", .05), ("tail", .03), ("rings", .03), ("rod", .02), ("rail", .006), ("stands", .008), ("arms", .006), ("dais", .01), ("lip", .008), ("ribs", .03)]
        dense = [("floor", 40), ("stands", 42), ("arms", 30), ("dais", 42), ("rosette", 40), ("rail-panel", 20), ("rail", 22), ("lip", 24), ("hem", 21), ("garden", 21), ("heaven", 21), ("lantern", 26), ("cups", 30), ("ribs", 14), ("outer", 7), ("edge", 16), ("starlamps", 24)]
        web.export("bidri", q, near, far, dense, skip_far=("cups", "rosette", "starlamps", "boss", "ribs", "arms", "holders"))
    (OUT / "info.json").write_text(json.dumps(dict(centre=F.c.tolist(), lantern=LAMP, lamps=lamps, stars=out, works=[{**w, "turn": turns[w["spot"]]} for w in works_on(F, spots, works)], spots=spots, floor=F.floor_r, lip=F.lip, high=F.high, entrances=F.entrances())), encoding="utf-8")
    print(len(lamps), "small lamps", len(out), "bright stars", [(w["spot"], w["id"]) for w in works_on(F, spots, works)])
    wash = []
    for k in range(8):
        m = math.radians(F.middle(k))
        u, r = np.array([math.sin(m), -math.cos(m)]), np.array([math.cos(m), math.sin(m)])
        rows = [(7.9, -.5, 3.4, 9.95, .8, 95, "wash"), (7.9, .5, 3.4, 9.95, .8, 95, "wash"), (5.4, 0, 5.6, 9.2, 1.25, 130, "wash"), (3.4, 0, 7.4, 8.8, 1.0, 130, "wash")]
        for d, s, h, w, f, wide, kind in rows:
            p = F.c + u * d + r * s * 3.6
            t = F.c + u * w + r * s * 3.6
            wash.append(dict(at=[p[0], .02, p[1]], to=[t[0], h, t[1]], long=2.6 if d > 6 else 3.0 if d > 5 else 2.2, broad=.3 if d > 6 else 1.3, spread=wide, k=f, kind=kind))
        for s in (-1, 1):
            p = F.c + u * 9.2 + r * s * 2.6
            g = m + math.radians(135) * s
            t = F.c + 6.7 * np.array([math.sin(g), -math.cos(g)])
            wash.append(dict(at=[p[0], .02, p[1]], to=[t[0], 12.4, t[1]], long=.6, spread=46, k=1, kind="cross"))
    (OUT / "wash.json").write_text(json.dumps(wash), encoding="utf-8")
