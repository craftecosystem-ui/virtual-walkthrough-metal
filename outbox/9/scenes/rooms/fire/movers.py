"""True models that move: tail hammer, lathe, lid of a melting hole, line shaft with belts (the big bellows are in places.py). A part that moves has its own skins, `skin@part`; how it moves goes to motion.json."""
import math

import numpy as np

from layout import *
from shape import *
from machines import beam_

SP = Parts


def timber(s, name, skin, a, b, w, h):
    q = Parts()
    beam_(q, a, b, w, h, skin)
    for (n, k), v in q.p.items():
        s.p.setdefault((name, k), []).extend(v)
        s.m.setdefault((name, k), []).extend(q.m[(n, k)])


def strap(s, name, skin, z, y, w, h, t=.012, long=.06):
    """Iron band round a lying timber."""
    block(s, name, skin, (-w / 2 - t, w / 2 + t), (y - h / 2 - t, y + h / 2 + t), (z - long / 2, z + long / 2), .003, under=True)


def note(part, kind, to, at, axis, period, **k):
    o = to((0, 0, 0))
    d = to(np.asarray(axis, float)) - o
    return dict(part=part, kind=kind, at=np.round(to(at), 4).tolist(), axis=np.round(d, 5).tolist(), period=period, **k)


def hammer(q, moves):
    """Tail helve: cams on a turning drum press the tail down, the head falls by its weight. The helve turns in an iron ring, the hurst."""
    s = Parts()
    py, pz = 1.02, -.15
    M, D = "@hammer", "@drum"
    # helve, thicker at the ring, banded
    timber(s, "helve", "wood" + M, (0, py, -1.42), (0, py, 1.20), .21, .25)
    for z in (-1.36, -1.18, -.42, .12, .62, .98):
        strap(s, "helve", "blackiron" + M, z, py, .21, .25)
    strap(s, "helve", "handiron" + M, -1.40, py + .012, .21, .25, .016, .13)
    block(s, "helve", "handiron" + M, (-.15, .15), (py - .30, py + .27), (1.00, 1.26), .02, under=True)
    block(s, "helve", "handiron" + M, (-.085, .085), (py - .42, py - .29), (1.02, 1.24), .012, under=True)
    for k in (-1, 1):
        block(s, "helve", "wood" + M, (k * .125 - .02, k * .125 + .02), (py + .10, py + .31), (1.09, 1.17), .006, under=True, taper=.2)
        spun(s, "helve", "steel" + M, [(.06, 0), (.055, .05), (.03, .14), (0, .15)], (k * .15, py, pz), (k, 0, 0), 10)
    spun(s, "hurst", "blackiron" + M, [(.17, -.05), (.215, -.05), (.215, .05), (.17, .05)], (0, py, pz), (0, 0, 1), 20)
    # posts, wedged and tied
    for k in (-1, 1):
        timber(s, "hammerframe", "darkwood", (k * .44, 0, pz), (k * .44, 1.82, pz), .26, .34)
        timber(s, "hammerframe", "darkwood", (k * .44, .10, pz - .10), (k * .44, 1.0, pz - .95), .16, .18)
        block(s, "hammerframe", "blackiron", (k * .44 - .15, k * .44 + .15), (py - .13, py + .13), (pz - .19, pz + .19), .006, under=True)
        for y in (.30, 1.58):
            block(s, "hammerframe", "blackiron", (k * .44 - .142, k * .44 + .142), (y, y + .06), (pz - .182, pz + .182), .004)
    timber(s, "hammerframe", "darkwood", (-.78, 1.70, pz), (.78, 1.70, pz), .20, .22)
    timber(s, "hammerframe", "darkwood", (-.7, .09, pz), (.7, .09, pz), .30, .17)
    # spring beam: throws the tail up again
    timber(s, "hammerframe", "wood", (0, 1.52, -.05), (0, 1.38, 1.05), .15, .09)
    # anvil in its block
    turned(s, "hammeranvil", "darkwood", [(.42, 0), (.40, .06), (.38, .36), (.35, .385), (0, .385)], (0, 0, 1.13), 18)
    for y in (.06, .28):
        turned(s, "hammeranvil", "blackiron", [(.385, y), (.405, y), (.402, y + .05), (.38, y + .05)], (0, 0, 1.13), 18)
    block(s, "hammeranvil", "handiron", (-.17, .17), (.38, .53), (.97, 1.29), .018, taper=.22)
    block(s, "hammeranvil", "steel", (-.10, .10), (.53, .575), (1.03, 1.23), .008)
    rod(s, "hammeranvil", "incandescent", (.04, .597, 1.10), (-.16, .597, 1.16), .021, 8, ends=True)
    rod(s, "hammeranvil", "blackiron", (.04, .597, 1.10), (.92, .66, .84), .019, 8, ends=True)
    # drum with four cams, on its axle
    dy, dz = .82, -1.72
    spun(s, "drum", "wood" + D, [(0, -.42), (.20, -.42), (.20, .42), (0, .42)], (0, dy, dz), (1, 0, 0), 16)
    for x in (-.36, -.16, .16, .36):
        spun(s, "drum", "blackiron" + D, [(.20, -.025), (.213, -.025), (.213, .025), (.20, .025)], (x, dy, dz), (1, 0, 0), 16)
    spun(s, "drum", "handiron" + D, [(0, -1.10), (.045, -1.10), (.045, 1.10), (0, 1.10)], (0, dy, dz), (1, 0, 0), 10)
    for i in range(4):
        a = math.radians(45 + 90 * i)
        d = np.array([0, math.sin(a), math.cos(a)])
        timber(s, "drum", "handiron" + D, np.array([0, dy, dz]) + d * .18, np.array([0, dy, dz]) + d * .36, .13, .09)
    spun(s, "drum", "ironpipe" + D, [(.05, -.09), (.40, -.09), (.415, -.07), (.42, 0), (.415, .07), (.40, .09), (.05, .09)], (.92, dy, dz), (1, 0, 0), 24)
    for k in (-1, 1):
        for x in (k * .62,):
            block(s, "hammerframe", "darkwood", (x - .09, x + .09), (0, dy - .06), (dz - .16, dz + .16), .012)
            block(s, "hammerframe", "blackiron", (x - .07, x + .07), (dy - .07, dy + .10), (dz - .10, dz + .10), .02)
    m = next(v for v in MACHINES if v["id"] == "trip hammer")
    to = place(q, s, bearing(m["x"], m["z"]), math.hypot(m["x"], m["z"]), y=.121)
    # as built the head rests on the hot bar; a cam lifts it 9 degrees, then it falls
    moves.append(note("hammer", "swing", to, (0, py, pz), (1, 0, 0), .9, angle=-9, ease="lift and fall"))
    moves.append(note("drum", "turn", to, (0, dy, dz), (1, 0, 0), 3.6))


def lathe(q, moves):
    """Treadle lathe with a flywheel under the bed; a small black vessel is being turned true."""
    s = Parts()
    A = "@lathe"
    y = 1.06
    for z in (-.09, .09):
        timber(s, "lathebed", "wood", (-.78, .80, z), (.78, .80, z), .07, .16)
    for x in (-.68, .68):
        timber(s, "lathebed", "darkwood", (x, 0, -.26), (x, .80, -.08), .10, .10)
        timber(s, "lathebed", "darkwood", (x, 0, .26), (x, .80, .08), .10, .10)
        timber(s, "lathebed", "darkwood", (x, .24, -.24), (x, .24, .24), .07, .08)
    timber(s, "lathebed", "darkwood", (-.66, .24, -.12), (.66, .24, -.12), .06, .07)
    for x in (-.56, -.30):
        block(s, "lathebed", "blackiron", (x - .035, x + .035), (.88, y + .07), (-.07, .07), .012)
    block(s, "lathebed", "blackiron", (.36, .50), (.88, y - .05), (-.075, .075), .012, taper=.2)
    spun(s, "lathebed", "handiron", [(0, -.09), (.04, -.09), (.04, .09), (.018, .10), (.014, .16), (0, .165)], (.43, y, 0), (-1, 0, 0), 12)
    wheel_ = lambda sk, c, R, r: hoop(s, "lathe", sk, c, R, r, 28, 6, axis=(1, 0, 0))
    spun(s, "lathe", "steel" + A, [(0, -.22), (.022, -.22), (.022, .22), (.05, .222), (.05, .235), (0, .235)], (-.43, y, 0), (1, 0, 0), 12)
    spun(s, "lathe", "wood" + A, [(.02, -.05), (.085, -.05), (.07, -.02), (.07, .0), (.055, .01), (.055, .035), (.02, .035)], (-.43, y, 0), (1, 0, 0), 18)
    spun(s, "lathe", "black" + A, [(0, 0), (.045, .004), (.055, .02), (.10, .06), (.118, .12), (.105, .18), (.060, .225), (.045, .26), (.052, .31), (.075, .335), (.068, .336), (.040, .30), (0, .29)], (-.19, y, 0), (1, 0, 0), 24)
    # three grooves, bright where the tool has been
    for x, r in ((-.115, .109), (-.05, .1165), (.0, .1035)):
        spun(s, "lathe", "steel" + A, [(r - .004, -.004), (r + .0035, -.003), (r + .0035, .003), (r - .004, .004)], (x, y, 0), (1, 0, 0), 24)
    # tool rest and a tool left on it
    block(s, "lathebed", "blackiron", (-.14, .10), (y - .035, y - .015), (.16, .20), .003, under=True)
    rod(s, "lathebed", "blackiron", (-.02, .86, .18), (-.02, y - .03, .18), .013, 6)
    rod(s, "tools", "steel", (-.06, y - .008, .125), (-.03, y + .012, .36), (.005, .006), 5, ends=True)
    rod(s, "tools", "wood", (-.03, y + .012, .36), (-.012, y + .03, .56), (.012, .015), 7, ends=True)
    # flywheel below, on the same axis line, belt over both
    c = (-.43, .40, 0)
    F2 = "@fly"
    hoop(s, "fly", "blackiron" + F2, c, .30, .028, 30, 6, axis=(1, 0, 0))
    for k in range(6):
        a = k * math.pi / 3 + .2
        rod(s, "fly", "blackiron" + F2, c, np.array(c) + [0, .30 * math.sin(a), .30 * math.cos(a)], (.018, .012), 5)
    spun(s, "fly", "handiron" + F2, [(0, -.26), (.02, -.26), (.02, .26), (0, .26)], c, (1, 0, 0), 8)
    for k in (-1, 1):
        # the belt touches the big wheel and the small pulley
        L = y - .40
        al = math.asin((.33 - .072) / L)
        n = np.array([0, math.sin(al), k * math.cos(al)])
        a, b = np.array([-.43, .40, 0]) + n * .332, np.array([-.43, y, 0]) + n * .073
        e = np.array([.017, 0, 0])
        for sg in (1, -1):
            P = np.array([[a - e, a + e], [b - e, b + e]]) + n * .003 * sg
            grid(s, "belt", "leather", P, np.broadcast_to(n * sg, P.shape), np.array([[(0, 0), (.034, 0)], [(0, L), (.034, L)]]))
    timber(s, "lathebed", "wood", (-.60, .07, .42), (.40, .07, .42), .16, .03)
    rod(s, "lathebed", "blackiron", (-.18, .08, .40), (-.18, .36, .03), .008, 5)
    H = Heap(91)
    for i in range(40):
        H.lump((H.rng.normal(-.05, .16), .006, H.rng.normal(.05, .15)), H.rng.uniform(.4, 1, 3) * [.020, .006, .016], .4)
    H.give(s, "litter", "steel")
    to = place(q, s, 170 - 60, 17.6, turn=6)
    moves.append(note("lathe", "turn", to, (0, y, 0), (1, 0, 0), .55))
    moves.append(note("fly", "turn", to, (-.43, .40, 0), (1, 0, 0), .55 * .332 / .073))


def crucible_lid(q, moves):
    """The iron cover of the middle melting hole hangs drawn up on its chain and sways."""
    s = Parts()
    z = -(OUTER - 18.6) + .05 + .54
    S = "@lid"
    spun(s, "lid", "handiron" + S, [(0, -.02), (.25, -.02), (.255, 0), (.25, .03), (.10, .05), (0, .055)], (0, 1.05, z), (0, 1, 0), 20)
    for k in range(3):
        a = k * 2.094
        rod(s, "lid", "blackiron" + S, (.20 * math.sin(a), 1.08, z + .20 * math.cos(a)), (0, 1.36, z), .006, 5)
    rod(s, "lid", "blackiron" + S, (0, 1.36, z), (0, 2.04, z), .008, 5)
    for i in range(6):
        hoop(s, "lid", "blackiron" + S, (0, 1.38 + .05 * i, z), .021, .006, 7, 4, axis=(1, 0, 0) if i % 2 else (0, 0, 1))
    m = next(v for v in PLAY if v["name"] == "pour")
    to = place(q, s, m["az"], m["r"])
    moves.append(note("lid", "swing", to, (0, 2.05, z), (.8, 0, .6), 2.9, angle=2.2, ease="sway"))


def line(q, moves):
    """Line shafts on hangers under the girders of The Ironworks, with pulleys, and flat belts down to the machines."""
    for j, (a0, a1, r, down) in enumerate(((203, 243, 20.35, (209, 222, 238)), (263, 303, 20.35, (270, 284, 300)))):
        name = f"shaft{j + 1}"
        S = "@" + name
        y = 5.35
        A, B = polar(a0, r, y), polar(a1, r, y)
        d = unit(B - A)
        L = np.linalg.norm(B - A)
        side = np.cross(d, [0, 1, 0])
        rod(q, "shaft", "steel" + S, A, B, .034, 10, ends=True)
        for t in (.02, .27, .5, .73, .98):
            c = A + d * L * t
            spun(q, "shafthang", "blackiron", [(.036, -.07), (.075, -.07), (.075, .07), (.036, .07)], c, d, 12)
            rr = math.hypot(c[0], c[2])
            top = Y0 + under_(OUTER - rr) + .01
            for k in (-1, 1):
                rod(q, "shafthang", "blackiron", c + side * k * .06, np.array([c[0], top, c[2]]) + side * k * .22, .020, 6)
        for i, g in enumerate(down):
            # where this bearing crosses the chord
            u = np.array([math.sin(math.radians(g)), 0, -math.cos(math.radians(g))])
            M = np.array([[d[0], -u[0]], [d[2], -u[2]]])
            t = np.linalg.solve(M, [-A[0], -A[2]])[0]
            c = A + d * t
            R = (.30, .42, .24)[i]
            spun(q, "pulley", "ironpipe" + S, [(R - .02, -.08), (R - .003, -.08), (R + .004, 0), (R - .003, .08), (R - .02, .08)], c, d, 28)
            spun(q, "pulley", "blackiron" + S, [(R - .02, .078), (R - .024, 0), (R - .02, -.078)], c, d, 28)
            for k in range(5):
                a = k * 2 * math.pi / 5
                e = side * math.cos(a) + np.array([0, 1, 0]) * math.sin(a)
                rod(q, "pulley", "blackiron" + S, c + e * .03, c + e * (R - .015), (.022, .014), 5)
            # belt to a small pulley low behind the machine
            low = c + np.array([0, -(y - .95), 0])
            r2 = .16
            n = 14
            e = lambda a: side * math.cos(a) + np.array([0, 1, 0]) * math.sin(a)
            al = math.asin((R - r2) / (y - .95))
            pts, nn = [], []
            for a in np.linspace(-al, math.pi + al, n):
                pts.append(c + e(a) * (R + .009)); nn.append(e(a))
            for a in np.linspace(math.pi + al, 2 * math.pi - al, 9):
                pts.append(low + e(a) * (r2 + .009)); nn.append(e(a))
            pts.append(pts[0]); nn.append(nn[0])
            pts, nn = np.array(pts), np.array(nn)
            l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
            for sg, off in ((1, 0.0), (-1, -.006)):
                P = np.stack([pts + nn * off - d * .055, pts + nn * off + d * .055])
                grid(q, "belt", "leather", P, np.stack([nn * sg] * 2), np.stack([np.repeat(l[None], 2, 0), np.repeat(np.array([[0.], [.11]]), len(l), 1)], -1))
            spun(q, "pulley", "blackiron", [(0, -.07), (r2, -.07), (r2 + .003, 0), (r2, .07), (0, .07)], low, d, 18)
            for k in (-1, 1):
                f = low + d * k * .14
                rod(q, "shafthang", "blackiron", f, np.array([f[0], Y0, f[2]]), .035, 6)
            rod(q, "shafthang", "handiron", low - d * .22, low + d * .22, .022, 8, ends=True)
        moves.append(dict(part=name, kind="turn", at=np.round(A, 4).tolist(), axis=np.round(d, 5).tolist(), period=2.4))


def under_(z):
    from level import under
    return float(under(z))


def litter(q):
    """What falls from work and stays: scale by the hammers, coal by the fires, filings and offcuts, tools where a hand left them."""
    rng = np.random.default_rng(404)
    spots = [(20, 1), (40, .8), (60, .7), (100, .8), (140, .5), (203, 1.4), (222, 1), (241, 1.2), (260, 1), (300, .6), (330, 1.2)]
    H, C = Heap(405), Heap(406)
    for az, k in spots:
        for i in range(int(17 * k)):
            a, r = az + rng.normal(0, 3.4), 18.0 + abs(rng.normal(0, 1.3))
            if az > 190:
                r = rng.choice([16.7, 17.4]) + rng.uniform(-.4, .4)
            s = rng.uniform(.5, 1.6)
            (H if i % 3 else C).lump(polar(a, r, .004), np.array([.045, .007, .034] if i % 3 else [.030, .020, .026]) * s, .4)
    H.give(q, "litter", "blackiron")
    C.give(q, "litter", "charcoal")
    import places
    for az, r, turn, what in ((27, 17.3, 40, "tongs"), (33, 18.9, 110, "bar"), (47, 17.4, -30, "ladle"), (66, 17.5, 15, "hammer"), (107, 17.3, 75, "tongs"), (134, 17.5, 20, "bar"), (212, 16.9, 60, "tongs"), (231, 17.0, -20, "hammer"), (251, 17.1, 80, "bar"), (270, 16.9, 10, "tongs"), (311, 17.2, 35, "bar")):
        s = Parts()
        if what == "tongs":
            places.tongs(s, (0, .02, 0), (0, 0, 1), (1, 0, 0), .72, open_=.17)
        elif what == "hammer":
            places.hammer(s, (0, .035, 0), (0, .02, 1), (1, 0, 0), .5, .15, 1.3)
        elif what == "ladle":
            rod(s, "tools", "handiron", (0, .03, 0), (0, .10, 1.1), .011, 6, ends=True)
            spun(s, "tools", "blackiron", [(0, 0), (.06, .004), (.085, .05), (.09, .10), (.083, .10), (.075, .05), (0, .012)], (0, .0, -.08), (0, 1, 0), 14)
        else:
            for i in range(3):
                e = rng.uniform(-.06, .06)
                rod(s, "tools", "blackiron", (.05 * i - .05, .013, -.5 + e), (.05 * i - .03, .013, .5 + e * 3), .012, 5, ends=True)
        place(q, s, az, r, turn=turn)


def build(q):
    moves = []
    hammer(q, moves)
    lathe(q, moves)
    crucible_lid(q, moves)
    line(q, moves)
    litter(q)
    return moves
