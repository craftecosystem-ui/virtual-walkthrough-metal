"""Shapes of the Brass Bell. `python shapes.py web` also writes room.glb and far.glb."""
import math
import sys

import numpy as np

import web
from petals import LOW, ORDER, W, low
from form import WORKS
from hall import Hall
from parts import TAU, arm, ball, bead, below, cup, curve, faces, high, loft, rail, soft, stand, top, torus, tube, turned, unit, works
from solid import normals

CUSP = [k * 30 for k in range(12)]
H = Hall("brass", cap=6.5, cusps=CUSP, cuts=CUSP, n=192)
F, O, q, C = H.F, H.O, H.q, H.C
STEP = TAU / 12
BALL, RING = 8.9, 8.05
flower = lambda a: F.factor(np.asarray(a, float))


def walls():
    for k in range(12):
        n = ORDER[k]
        H.wall("wall", f"petal{n}", k * STEP, (k + 1) * STEP, F.lip, F.y1, 16, 44, chart=f"wall{k}")
        H.cap("cap", "cap", k * STEP, (k + 1) * STEP, F.y1, 10, 30, chart="cap", at=(7.05, 7.05))


def spot(a, v, lift=0.0):
    """Place on the wall at angle a and height v (metres of the skin), with its own right, up and inward."""
    f = lambda a, v: H.at(a, float(F.factor(a)) * float(F.r(F.y_of_q(v / F.ref))), float(F.y_of_q(v / F.ref)))
    e = 2e-3
    p, u, w = f(a, v), unit(f(a + e, v) - f(a - e, v)), unit(f(a, v + e) - f(a, max(v - e, 0)))
    n = unit(np.cross(u, w))
    d = np.array(C) - p
    d[1] = 0
    n = n if n @ d > 0 else -n
    return p + n * lift, u, w, n


def dish(p, u, w, n, r, m=20, name="dishes", hollow=False):
    """One turned dish that stands out from the wall."""
    prof = np.array([(1.0, -.03), (.94, .17), (.82, .09), (.66, .27), (.36, .41), (0, .455)]) * r
    a = np.linspace(0, TAU, m + 1)
    P = p + prof[:, None, :1] * (np.cos(a)[None, :, None] * u + np.sin(a)[None, :, None] * w) + prof[:, None, 1:] * n
    N = normals(P)
    N *= np.where(np.einsum("ijk,k->ij", N, n) < 0, -1.0, 1.0)[..., None]
    N[-1] = n
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]
    q.add(name, "bright", P, N, np.stack([np.repeat((a * r * .6)[None], len(prof), 0), np.repeat(s[:, None], m + 1, 1)], -1), faces(*P.shape[:2]))


def low_dishes():
    per = F.round / 12
    for k in range(12):
        l0 = float(F.along(np.array(k * STEP)))
        for x, *_ in low():
            a = float(F.angle(l0 + (x / W + .5) * per))
            p, u, w, nn = spot(a, LOW, .004)
            dish(p, u, w, nn, .135 * float(F.r(F.lip + .3)) / F.ref, 20)


def ridges():
    """The twelve ridges: cast, filed on both sides, rubbed bright on the back."""
    s = np.linspace(0, float(F.S[-1]) - .75, 110)
    y = F.y_of_s(s)
    r = F.r(y)
    for k in range(12):
        a = k * STEP
        c = np.stack([H.at(a, float(F.factor(a)) * x + .015, h) for x, h in zip(r, y)])
        t = a + H.az
        side = np.array([math.cos(t), 0, math.sin(t)])
        rng = np.random.default_rng(k)
        size = np.interp(s, [0, 1.0, 8, s[-1]], [.105, .085, .056, .030]) * (1 + .05 * np.sin(s * (2.3 + .2 * k) + k) * np.exp(-s / 9))
        tube(q, "ridges", "bright", c, size, 12, up=side, flat=.80)
        for e in (-1, 1):
            tube(q, "ridges", "cast", c + side * e * (size * 1.02)[:, None], size * .30, 5, up=side)
        # a turned drop closes the foot of the ridge
        p = c[0] + (np.array([C[0], c[0, 1], C[2]]) - c[0]) / 11 * .045
        turned(q, "drops", "bright", curve([(0, -.155), (.030, -.145), (.044, -.118), (.030, -.092), (.075, -.070), (.122, -.010), (.135, .050), (.118, .105), (.085, .130), (.112, .150), (.112, .178), (.070, .200)], 3), p, 20)


def sprues():
    """Cut gates, where the metal ran in: broad flat stubs that grow out of the wall beside a ridge and are sawn off, each a little differently."""
    rng = np.random.default_rng(9)
    g = np.linspace(0, TAU, 33)
    box = lambda t: np.sign(t) * np.abs(t) ** .5
    for k in range(12):
        for e, v in ((-1, 7.4), (1, 5.5), (1, 1.32) if k % 3 == 1 else (-1, 9.6)):
            v += rng.uniform(-.25, .25)
            low = v < 5
            p, u, w, n = spot(k * STEP + e * STEP * (.034 if low else .036), v)
            size = 1 if low else float(F.r(F.y_of_q(v / F.ref))) / F.ref
            A, B, L = (.034, .10, .030) if low else (rng.uniform(.070, .085) * size, rng.uniform(.24, .34) * size, .055 * size)
            lean = np.array([rng.uniform(-.12, .12), rng.uniform(.03, .09)])
            ring = (box(np.cos(g)) * A)[:, None] * u + (box(np.sin(g)) * B)[:, None] * w
            wave = 1 + .05 * np.sin(3 * g + k)[:, None] + .03 * np.sin(5 * g + 2 * k)[:, None]
            flat = n * (ring @ u * lean[0] + ring @ w * lean[1])[:, None]
            P = np.stack([p + ring * f * (wave if i < 3 else 1) + n * h + flat * (i > 1) for i, (f, h) in enumerate(((1.22, -.020), (1.10, L * .30), (1.03, L * .70), (1.0, L)))])
            N = normals(P)
            N *= np.where(np.einsum("ijk,jk->ij", N, ring) < 0, -1.0, 1.0)[..., None]
            q.add("sprues" if low else "highgates", "cast", P, N, np.stack([np.repeat(np.r_[0, np.cumsum(np.linalg.norm(np.diff(ring, axis=0), axis=1))][None], 4, 0), np.concatenate([np.zeros((1, 33)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), axis=0)])], -1), faces(4, 33))
            m = unit(n - u * lean[0] - w * lean[1])
            E = np.stack([P[-1], P[-1] * 0 + P[-1, :-1].mean(0)])
            q.add("sprues" if low else "highgates", "cut", E, np.broadcast_to(m, E.shape), np.stack([(E - p) @ u, (E - p) @ w], -1) + 1, faces(2, 33), out=n)


def crown():
    y = F.lip + F.high
    turned(q, "boss", "bright", curve([(.05, y - .92), (.16, y - .88), (.30, y - .74), (.24, y - .60), (.40, y - .52), (.52, y - .40), (.44, y - .30), (.80, y - .22), (1.06, y - .10), (1.14, y + .06)], 5), C, 64)
    H.lip("cast", "bright")
    # what hands reach: the rim, rubbed bright
    r0 = float(F.rin[0])
    O.sweep(q, "liproll", "bright", [(r0 + .035 - .042 * math.cos(g), F.lip - .012 + .042 * math.sin(g)) for g in np.radians(np.linspace(-95, 80, 9))], inward=True)


def ball_and_ring():
    """A turned ball that shows the whole room, and under it two rings with flames."""
    R = .62
    t = np.linspace(.09, math.pi - .09, 40)
    turned(q, "ball", "bright", np.stack([R * np.sin(t), -R * np.cos(t)], 1), (C[0], BALL, C[2]), 72)
    for h, r, w in ((0, R + .004, .020), (.052, R + .001, .009), (-.052, R + .001, .009)):
        torus(q, "ballring", "cast" if h == 0 else "bright", (C[0], BALL + h, C[2]), r, w, 0, 72, 8)
    turned(q, "ballcap", "bright", curve([(.075, BALL - .98), (.03, BALL - .94), (.085, BALL - .86), (.05, BALL - .78), (.13, BALL - .68), (.20, BALL - .575)], 5), C, 32)
    turned(q, "ballcap", "bright", curve([(.20, BALL + .575), (.13, BALL + .66), (.07, BALL + .74), (.10, BALL + .80), (.045, BALL + .87), (.03, BALL + .98)], 5), C, 32)
    a0, b0 = BALL + .96, F.lip + F.high - .90
    turned(q, "rod", "cast", [(.018, a0), (.018, b0)], C, 10)
    for i in range(int((b0 - a0) / .42)):
        ball(q, "rod", "bright", (C[0], a0 + .30 + i * .42, C[2]), .040, 14, 9, )
    for r, y, n in ((1.72, RING, 24), (1.12, RING - .46, 12)):
        turned(q, "hoop", "bright", soft([(r - .030, y - .030), (r + .045, y - .030), (r + .055, y + .010), (r + .030, y + .032), (r - .030, y + .032), (r - .040, y), (r - .030, y - .030)], .008), C, 96)
        for i in range(n):
            a = (i + .5) * TAU / n
            H.flames.append(cup(q, C[0] + r * math.sin(a), y + .030, C[2] - r * math.cos(a), "bright", .9))
    # these cups hang more than seven metres up: a name of their own, for a coarser outline
    q.p[("hoopcups", "bright")], q.m[("hoopcups", "bright")] = q.p.pop(("cups", "bright")), q.m.pop(("cups", "bright"))
    for i in range(6):
        a = i * TAU / 6
        d = lambda r, y: np.array([C[0] + r * math.sin(a), y, C[2] - r * math.cos(a)])
        for p, e in ((d(.10, BALL + .80), d(1.70, RING + .03)), (d(1.70, RING - .02), d(1.12, RING - .43))):
            tube(q, "stays", "cast", np.array([p, (p + e) / 2 + [0, -.02, 0], e]), .0075, 6)
    H.light("down", "SPOT", (C[0], RING - .75, C[2]), 900, (1, .90, .74), size=.12, to=(C[0], 1.3, C[2]), wide=44, blend=.9, dark=True)
    # the light of the hoop's own flames: small, so that every dish shows it as sparks
    for i in range(12):
        a = (i + .5) * TAU / 12
        H.light("hoop", "POINT", (C[0] + 1.72 * math.sin(a), RING + .13, C[2] - 1.72 * math.cos(a)), 62, (1, .86, .62), size=.05)


def floors():
    H.floor("floor", 9)
    below(q, O, F, "cast", "bright")
    # nobody inside sees the underside; the neighbours do
    for k in [k for k in q.p if k[0] == "edge2"]:
        q.m[k] = [{**m, "only": "far"} for m in q.m[k]]
    for r, y0, y1 in ((1.58, 0, .14), (1.16, .14, .28)):
        g = lambda a: flower(a) * 1.0
        loft(q, "dais", "stand", soft([(r, y0), (r, y1 - .020), (r - .015, y1)], .006), C, g, H.az, 144, np.radians(CUSP))
        loft(q, "dais", "bright", bead(y1 - .030, r - .004, .014), C, g, H.az, 144, np.radians(CUSP))
        top(q, "dais", "floor", r - .015, y1, C, g, H.az, 144)
    # petals let into the floor, one flower round the other, each turned by half a petal
    for i, (r, w) in enumerate(((2.35, .050), (4.05, .034), (6.75, .060), (9.35, .034), (11.55, .060))):
        a = np.linspace(0, TAU, 12 * 14 + 1) + (STEP / 2 if i % 2 else 0)
        f = .80 + .20 * np.abs(np.sin(6 * (a - (STEP / 2 if i % 2 else 0)))) ** .62 if i < 4 else flower(a)
        H.strip("lines", "inlay", np.stack([C[0] + r * f * np.sin(a + H.az), C[2] - r * f * np.cos(a + H.az)], 1), w, -.004, .0098)
    H.channel(10.75, "channel", w=.09, y=.0058)
    for k in [k for k in q.p if k[1] == "ring"]:
        q.p[(k[0], "bright")], q.m[(k[0], "bright")] = q.p.pop(k), q.m.pop(k)
    n = 24
    for k in range(n):
        a = (k + .5) * TAU / n
        p = H.at(a, 10.75 * float(F.factor(a)), .014)
        o = unit(p - np.array(C))
        H.light("channel", "AREA", p, 62, (1, .90, .72), size=(2.6, .09), to=p + o * .75 + [0, 3.2, 0], spread=130)


def evening():
    """The cool sky north and south of the sun, let in through the open band: hidden lamps outside the rail.
    None between 69 and 155 degrees: there the core stands and no sky is seen. They shine upwards only, clear of the floor,
    and pass 2.5 m above the middle, so that the smooth dial of the globe does not throw them back."""
    for a in (8, 36, 196):
        t = math.radians(a)
        d = np.array([math.sin(t), 0, -math.cos(t)])
        H.light("evening", "AREA", np.array(C) + d * 13.6 + [0, .95, 0], 250, (.46, .64, 1), size=(5.0, .8), to=np.array(C) - d * 9.5 + [0, 10.5, 0], spread=32)


def lamps():
    """Seventy-two flames on the points of the fourth flower, away from doors and stands."""
    way = [math.radians(e) - H.az for e in F.entrances()]
    for i in range(84):
        a = i * TAU / 84
        r = 9.85 * (.84 + .16 * abs(math.sin(6 * a)) ** .7)
        p = H.at(a, r)
        if any(math.hypot(p[0] - s["x"], p[2] - s["z"]) < .75 for s in F.stands) or any(abs(math.sin((a - w) / 2)) < .055 for w in way):
            continue
        H.flames.append(cup(q, p[0], .003, p[2], "bright", 1.0))
    for i in range(12):
        a = (i + .5) * STEP
        p = H.at(a, 1.37)
        H.flames.append(cup(q, p[0], .14, p[2], "bright", .8))


FORMS = {2: 1, 3: 0, 4: 2, 5: 1, 6: 0, 7: 2, 8: 1, 9: 0, 10: 2, 11: 1}


# how far these three works are lifted above their stands by a holder of their own
LIFT = {2: .13, 3: .11, 4: .10, 7: .075, 8: .09, 9: .11}
# true sizes as read in the archive of the works, where the catalogue still has older ones: width, height, depth
for n, size in {3: (.367, .185, .082), 4: (.250, .309, .030), 7: (.266, .664, .122)}.items():
    WORKS["brass"][n].update(zip(("width", "height", "depth"), size))
# the trumpet lies flat in its file: here it stands upright, its long tubes level, the plate with the eagle to the front
POSE = {3: dict(pose=[[.870356, 0, .492424], [.492424, 0, -.870356], [0, 1, 0]], shift=[.00175, .11916, -.041])}


def holders(tops):
    """Holders for the six works that do not stand by themselves, measured on the scans (metres, front to the middle)."""
    for s in F.stands:
        n = int(s["id"].split("-")[-1])
        if n not in LIFT:
            continue
        o, h = np.array([s["x"], tops[n] + LIFT[n], s["z"]]), -LIFT[n]
        d = np.array([C[0] - s["x"], 0, C[2] - s["z"]])
        d /= np.linalg.norm(d)
        side = np.array([d[2], 0, -d[0]])
        at = lambda x, y, z: o + side * x + d * z + [0, y, 0]
        rod = lambda pts, w, m=10, up=None: tube(q, "holders", "hold", np.array([at(*p) for p in pts]), w, m, up=d if up is None else up)
        foot = lambda x, z, prof, m=22: turned(q, "holders", "hold", curve(prof, 4), at(x, 0, z), m)
        if n == 3:
            # the trumpet lies with its two bends in two hooks; the bell, whose edge is thin, is left free and only rests behind
            foot(-.015, -.040, [(.058, h), (.058, h + .007), (.018, h + .016), (.0080, h + .040), (.0072, -.050), (.0115, -.042), (.0072, -.034), (0, -.026)])
            rod([(-.130, -.030, -.0340), (-.015, -.031, -.040), (.100, -.030, -.0434)], .0038)
            for x, z, low, front in ((-.130, -.0340, .0173, -.0105), (.100, -.0434, .0074, -.0231)):
                rod([(x, -.030, z), (x, low + .012, z)], .0029, 8, side)
                ball(q, "holders", "hold", at(x, low + .012, z), .0031, 12, 8)
                rod([(x, low - .0024, z), (x, low - .0024, front + .0018), (x, low + .0012, front + .0036), (x, low + .0090, front + .0040)], .0021, 8, side)
                ball(q, "holders", "hold", at(x, low + .0090, front + .0040), .0025, 10, 7)
            rod([(.100, .0190, -.0434), (.100, .080, -.0436), (.100, .143, -.0425), (.100, .150, -.0375), (.100, .150, -.0322)], .0026, 8, side)
            ball(q, "holders", "hold", at(.100, .150, -.0322), .0030, 12, 8)
        elif n == 4:
            # the disc stands on two hooks at its lower rim and leans on a rest behind; ring and pointer stay free
            foot(0, -.004, [(.052, h), (.052, h + .007), (.017, h + .016), (.0075, h + .038), (.0068, -.044), (.0110, -.036), (.0068, -.028), (0, -.020)])
            rod([(-.070, -.025, .0012), (0, -.026, -.002), (.070, -.025, .0035)], .0034)
            for x, z, low, front in ((-.070, .0012, .0209, .0102), (.070, .0035, .0204, .0121)):
                rod([(x, -.025, z), (x, low + .010, z)], .0027, 8, side)
                ball(q, "holders", "hold", at(x, low + .010, z), .0029, 12, 8)
                rod([(x, low - .0022, z), (x, low - .0022, front + .0018), (x, low + .0016, front + .0034), (x, low + .0080, front + .0036)], .0019, 8, side)
                ball(q, "holders", "hold", at(x, low + .0080, front + .0036), .0023, 10, 7)
            rod([(0, -.025, -.002), (0, .020, -.0075), (0, .050, -.0075), (0, .055, -.0035), (0, .055, .0032)], .0027, 8, side)
            ball(q, "holders", "hold", at(0, .055, .0033), .0030, 12, 8)
        elif n == 7:
            # the saxophone stands with its bow in two saddles; a tall rod behind holds the bare tube under the neck, its fork stops short of the key posts
            foot(-.012, .005, [(.074, h), (.074, h + .008), (.022, h + .018), (.0095, h + .034), (.0140, h + .044), (.0085, h + .052), (0, -.012)])
            rod([(-.035, -.016, .006), (.010, -.016, .004)], .0045)
            for x, path in ((-.035, ((-.018, .0200), (-.012, .0110), (-.005, .0055), (.006, -.0002), (.014, .0045), (.024, .0110))), (.010, ((-.018, .0170), (-.012, .0106), (-.005, .0055), (.004, .0033), (.012, .0058), (.024, .0145)))):
                path = [(z, y - .0022) for z, y in path]
                rod([(x, y, z) for z, y in path], .0031, 8, side)
                for z, y in (path[0], path[-1]):
                    ball(q, "holders", "hold", at(x, y, z), .0034, 12, 8)
                rod([(x, -.016, .005), (x, path[3][1], .005)], .0036, 8, side)
            rod([(-.012, -.016, .005), (-.004, -.018, -.025), (.010, -.016, -.050), (.019, -.004, -.062), (.020, .030, -.064), (.020, .280, -.064), (.020, .505, -.064), (.020, .524, -.060), (.020, .530, -.050), (.020, .530, -.0155)], .0036, 10, side)
            g = np.radians(np.linspace(-58, 68, 11))
            rod([(.020 + .0172 * math.sin(t), .530, .0040 - .0172 * math.cos(t)) for t in g], .0024, 8, np.array([0, 1.0, 0]))
            for t in (g[0], g[-1]):
                ball(q, "holders", "hold", at(.020 + .0172 * math.sin(t), .530, .0040 - .0172 * math.cos(t)), .0029, 10, 7)
        elif n == 2:
            # the ring hangs with its loop over a small bar; a fork carries the bar on both sides, behind the shield
            z = -.0043
            foot(0, z, [(.034, h), (.034, h + .005), (.012, h + .012), (.0055, h + .030), (.0050, -.045), (.0085, -.038), (.0050, -.031), (.0030, -.026), (0, -.022)])
            u = np.linspace(-math.pi / 2, math.pi / 2, 13)
            rod([(-.0115, .0154, z), (-.0115, .002, z), *[(.0115 * math.sin(a), -.0115 - .0125 * math.cos(a), z) for a in u], (.0115, .002, z), (.0115, .0154, z)], .0020, 8)
            rod([(-.0135, .0154, z), (0, .0154, z), (.0135, .0154, z)], .0035, 12, np.array([0, 1.0, 0]))
            for x in (-.0135, .0135):
                ball(q, "holders", "hold", at(x, .0154, z), .0046, 14, 9)
        elif n == 8:
            # each bell stands with its flange on a small pillar, its screw inside
            for x, z, y in ((-.0400, -.0017, .0150), (.0379, .0030, .0122)):
                foot(x, z, [(.031, h), (.031, h + .006), (.013, h + .015), (.0085, h + .040), (.0085, y - .036), (.0140, y - .026), (.0095, y - .018), (.0165, y - .008), (.0178, y - .003), (.0170, y), (0, y)])
        else:
            # two feet under the lower edge, a rest behind; the sheet itself is not pierced or pressed
            foot(-.020, .004, [(.040, h), (.040, h + .006), (.014, h + .014), (.0065, h + .036), (.0060, -.040), (.0095, -.032), (.0060, -.024), (0, -.018)])
            rod([(-.050, -.022, .0108), (-.035, -.023, .007), (-.020, -.024, .004), (-.005, -.023, .006), (.010, -.022, .0085)], .0034)
            for x, z, low, front, back in ((-.050, .0108, .0026, .0237, .0137), (.010, .0085, .0025, .0144, .0287)):
                rod([(x, -.022, z), (x, .020, z), (x, .046, z), (x, .055, max(z, back - .0030))], .0024, 6, side)
                ball(q, "holders", "hold", at(x, .055, max(z, back - .0030)), .0028, 12, 8)
                rod([(x, low - .0018, z), (x, low - .0018, front + .0016), (x, low + .0010, front + .0030), (x, low + .0045, front + .0032)], .0016, 5, side)
                ball(q, "holders", "hold", at(x, low + .0045, front + .0032), .0019, 10, 7)


def stands():
    tops = {}
    for s in F.stands:
        n = int(s["id"].split("-")[-1])
        w = WORKS["brass"].get(n)
        to = math.atan2(s["x"] - C[0], -(s["z"] - C[2])) if n > 1 else H.az
        if n == 1:
            stand(q, s["x"], s["z"], .47, .52, 0, None, (), H.az, "stand", "bright", "cast", 48, y0=.28)
            tops[1] = .80
            continue
        h = high(w) if w else 1.06
        R = min(.43, max(.205, .5 * math.hypot(w["width"], w["depth"]) * 1.08 + .05)) if w else .26
        stand(q, s["x"], s["z"], R, h, FORMS[n], None, (), to, "stand", "bright", "cast", 30)
        tops[n] = h
        if w and w["height"] < .75:
            up = LIFT.get(n, 0)
            # the pole stands behind the work and to one side; the lamp hangs a little before it and lights its face
            a = to + math.pi + .62
            p = arm(q, (s["x"] + .10 * math.sin(a), h, s["z"] - .10 * math.cos(a)), R * .80 + .10, a, w["height"] + .30 + up, "bright", "lampglow")
            H.light("work", "SPOT", p, 13 * (w["height"] + .30) ** 2 / .20, (1, .88, .72), size=.022, to=(s["x"], h + up, s["z"]), wide=78, blend=.7)
    return tops


def metres(weld):
    """Triangles whose skin is pulled long or off its size take it from the axis they face, in metres; shape, light and count stay."""
    def mend(parts):
        P, N, T, L, I = weld(parts)
        a, b, u, v = P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]], T[I[:, 1]] - T[I[:, 0]], T[I[:, 2]] - T[I[:, 0]]
        a, b, u, v = (q.astype(np.float64) for q in (a, b, u, v))
        d = u[:, 0] * v[:, 1] - v[:, 0] * u[:, 1]
        flat = np.abs(d) < 1e-12
        d = np.where(flat, 1, d)[:, None]
        x, y = (a * v[:, 1:] - b * u[:, 1:]) / d, (b * u[:, :1] - a * v[:, :1]) / d
        xx, yy, xy = (x * x).sum(1), (y * y).sum(1), (x * y).sum(1)
        q = np.sqrt((xx - yy) ** 2 + 4 * xy ** 2)
        hi, lo = np.sqrt((xx + yy + q) / 2), np.sqrt(np.maximum(1e-12, (xx + yy - q) / 2))
        bad = flat | (hi / lo > 1.95) | (np.sqrt(hi * lo) > 1.55) | (np.sqrt(hi * lo) < .64)
        if not bad.any():
            return P, N, T, L, I
        k = I[bad].reshape(-1)
        n = np.cross(a, b)[bad]
        axis = np.abs(n).argmax(1)
        side = np.sign(n[np.arange(len(n)), axis]) * (1 if np.median(np.sign(d[~bad])) >= 0 else -1)  # never mirrored against the rest of the skin
        along = np.array([[2, 1], [0, 2], [0, 1]])[axis].repeat(3, 0)
        own = np.take_along_axis(P[k], along, 1) * np.stack([(side * np.array([-1, 1, 1])[axis]).repeat(3), np.array([1, -1, 1])[axis].repeat(3)], 1)
        own = (P[k], N[k], own.astype(T.dtype), L[k], np.arange(len(k)).reshape(-1, 3))
        return weld([(P, N, T, L, I[~bad]), own])
    return mend


def main(export=False):
    web.weld = metres(web.weld)
    walls()
    low_dishes()
    ridges()
    sprues()
    crown()
    ball_and_ring()
    floors()
    evening()
    lamps()
    tops = stands()
    holders(tops)
    H.toward("globe", (62, 118), 2.75, (C[0], 1.5, C[2]), 27, 10, "bright")
    rail(q, F, O, F.floor_r - .20, "fence", "bright", "bright", 1.30, posts_n=10)
    spots = [{**w, **POSE.get(w["spot"], {})} for w in works(F, tops, hold=LIFT)]
    near = [("wall", .010), ("cap", .010), ("edge2", .05), ("drops", .006), ("ridges", .009), ("dishes", .003), ("sprues", .003), ("highgates", .006), ("hoopcups", .006), ("boss", .007), ("ballring", .003), ("ballcap", .003), ("ball", .0045), ("rod", .003), ("hoop", .0045), ("stays", .005), ("floor", .002), ("lines", .004), ("dais", .002), ("channel", .004), ("cups", .004), ("rail", .004), ("stands", .003), ("arms", .003), ("holders", .0005), ("brackets", .003), ("lip", .003), ("outer", .02), ("edge", .01)]
    far = [("wall", .06), ("cap", .06), ("outer", .03), ("ridges", .03), ("ball", .010), ("hoop", .012), ("rail", .016), ("stands", .010), ("dais", .01), ("lip", .01), ("edge", .03)]
    # from eight metres on one point is about 8 mm; walls, crown and floor stay as they are, so near and middle may stand side by side
    loose = dict(dishes=.008, cups=.008, stands=.008, rail=.009, drops=.010, sprues=.008, highgates=.010, hoopcups=.010, boss=.010, ballring=.008, ballcap=.008, ball=.006, rod=.010, hoop=.008, stays=.010, dais=.008, lip=.008, arms=.008, holders=.003, brackets=.008)
    middle = [(k, loose.get(k, v)) for k, v in near]
    dense = [("floor", 40), ("stands", 40), ("dais", 40), ("rail-panel", 18), ("rail", 20), ("lip", 20), ("wall", 21), ("cap", 16), ("ridges", 14), ("drops", 16), ("ball", 16), ("cups", 22), ("hoopcups", 10), ("lines", 12), ("arms", 24), ("holders", 40), ("brackets", 24), ("dishes", 24), ("outer", 7), ("edge", 10), ("channel", 16)]
    H.finish(spots, dict(tops=tops, captures=[{"file": "cap-1.npy", "at": [float(C[0]) + 1.9, 2.4, float(C[2]) + 1.9]}]), near, far, dense, skip=("cups", "lines", "arms", "holders", "brackets", "dishes", "drops", "sprues", "highgates", "hoopcups", "boss", "channel", "stays", "rod", "ballring", "ballcap"), export=export, middle=middle)


if __name__ == "__main__":
    main("web" in sys.argv)
