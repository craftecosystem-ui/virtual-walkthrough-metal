import json
import math
import sys

import numpy as np

import vessels
from base import BOWL, C, DISH, F, H, O, POT, frame, q
from form import BELLS, WORKS
from parts import TAU, ball, bead, cup, curve, faces, loft, rail, soft, top, tube, turned, works
from skins import BANDS, BODY, CAP, END, GREAT, INNER, MIDDLE, ROUND, outline, paint
from solid import Parts, normals


def swell(s):
    """Only the burnished bands stand out; the fields between them are smooth."""
    s = np.asarray(s, float)
    return sum(.060 * np.clip((s - a) / .07, 0, 1) ** .6 * np.clip((b - s) / .07, 0, 1) ** .6 for a, b in BANDS)


def rows(s0, s1, step):
    """Even rows, with close ones where a band begins and ends."""
    s = np.linspace(s0, s1, round((s1 - s0) / step) + 1)
    fine = np.array([e + d for a, b in BANDS for e, k in ((a, 1), (b, -1)) for d in (0, .008 * k, .028 * k, .07 * k)])
    fine = fine[(fine > s0) & (fine < s1)]
    return np.sort(np.r_[s[[0, -1]], [v for v in s[1:-1] if abs(fine - v).min(initial=9) > step * .3], fine])


def walls():
    for name, s0, s1 in (("low", 0, MIDDLE), ("wall", MIDDLE, F.s1)):
        s = rows(s0, s1, .27)
        y = F.y_of_s(s)
        y[0], y[-1] = F.lip if name == "low" else y[0], F.y1 if name == "wall" else y[-1]
        for k in range(4):
            a = np.linspace(TAU / 4 * k, TAU / 4 * (k + 1), 37)
            A, Y, P = F.grid(a, y, np.repeat(-swell(F.s(y))[:, None], len(a), 1))
            T = np.stack([(F.along(A) - F.along(np.array(a[0]))) * F.ref, (F.q(Y) - F.q(y[0])) * F.ref], -1)
            q.add(name, name, P, H.inward(P), T, faces(*P.shape[:2]), chart=f"{name}{k}")
    s = rows(F.s1, END, .27)
    for k in range(4):
        a = np.linspace(TAU / 4 * k, TAU / 4 * (k + 1), 37)
        y = F.y_of_s(s)
        y[0] = F.y1
        A, Y, P = F.grid(a, y, np.repeat(-swell(s)[:, None], len(a), 1))
        N = H.inward(P)
        N[-1] = [0, -1, 0]
        d = F.top - s[:, None]
        q.add("cap", "cap", P, N, np.stack([CAP - d * np.sin(A), CAP + d * np.cos(A)], -1), faces(*P.shape[:2]), chart="cap")


def first():
    y = F.lip + F.high
    turned(q, "first", "ring", curve([(0, y - .52), (.20, y - .505), (.42, y - .455), (.60, y - .37), (.70, y - .27), (.715, y - .22), (.68, y - .17)], 5), C, 72)
    turned(q, "first", "stand", [(.68, y - .17), (.60, y - .10), (.45, y - .02), (.40, y + .10)], C, 48)


def floors():
    for k, a in enumerate(O.sides):
        r = np.linspace(0, F.floor_r, 10)
        P = np.stack([O.rim(x, a, 0.0) for x in r])
        N = np.zeros_like(P)
        N[..., 1] = 1
        b = a - a[0]
        T = np.stack([r[:, None] * np.sin(b), r[:, None] * np.cos(b)], -1)
        q.add("floor", "floor", P, N, T, faces(*P.shape[:2]), L=np.stack([P[..., 0], -P[..., 2]], -1), chart="floor")
    turned(q, "dais", "stand", soft([(1.45, -.02), (1.45, .125), (1.435, .14)], .006), C, 96)
    turned(q, "dais", "ring", bead(.11, 1.446, .012), C, 96)
    top(q, "dais", "stand", 1.435, .14, C, n=96)


def lamps():
    n = 28
    for i in range(n):
        a = (i + .5) * TAU / n
        world = math.degrees(a + H.az) % 360
        if any(abs((world - e + 180) % 360 - 180) < 7.5 for e in F.entrances()):
            continue
        p = H.at(a, 10.72)
        turned(q, "bowls", "ring", curve([(.05, .0), (.13, .02), (.19, .075), (.205, .135), (.198, .137), (.18, .080), (.12, .032), (0, .024)], 3), p, 28)
        top(q, "bowls", "lampglow", .125, .040, p, n=20)
        H.light("bowl", "SPOT", p + [0, .15, 0], 210, (1, .95, .88), size=.11, to=H.at(a, 7.6, 7.0), wide=70, blend=.9)
        if i % 2:
            H.flames.append(cup(q, *(H.at(a, 9.98)[[0]]), .003, H.at(a, 9.98)[2], "ring", 1.1))


def foot():
    r, n = 10.3, 88
    H.channel(r, "trough")
    for i in range(n):
        a = (i + .5) * TAU / n
        H.light("foot", "AREA", H.at(a, r, .02), 1.6, (1, .80, .60), size=(TAU * r / n, .16), to=H.at(a, 11.25, 3.4), spread=150)
    rail(q, F, O, F.floor_r - .16, "fence", "ring", "stand", 1.45, posts_n=10)


def path():
    """One quiet strip of light on the floor, from the first door to the vessel in the middle."""
    a = math.radians(66) - H.az
    H.light("path", "AREA", H.at(a, 6.0, 4.6), 20, (1, .86, .70), size=(.45, 7.0), to=H.at(a, 5.7, 0), spread=34)


def steps():
    y = [5.05, 5.85, 6.80, 8.05]
    outer = [
        [(0, 0), (.30, .004), (.62, .010), (.72, .016)],
        [(0, 0), (.25, .012), (.48, .075), (.64, .20)],
        [(0, 0), (.24, .018), (.44, .13), (.55, .31), (.57, .46)],
        [(0, 0), (.24, .020), (.46, .16), (.55, .40), (.50, .62), (.36, .78), (.31, .86), (.38, .96)],
    ]
    for k, (h, p) in enumerate(zip(y, outer)):
        p = curve(p, 7)
        at = (C[0], h, C[2])
        if k:
            turned(q, "steps", ("stand", "standb", "standc", "ring")[k], p, at, 48, scale=.30 if k == 2 else None)
        else:
            top(q, "steps", "standb", .70, .004, at, n=72, up=-1, rings=3)
            turned(q, "steps", "ring", curve([(.69, .003), (.71, .006), (.72, .016)], 3), at, 72)
        e = np.gradient(p, axis=0)
        m = np.stack([-e[:, 1], e[:, 0]], 1) / np.maximum(np.linalg.norm(e, axis=1), 1e-9)[:, None]
        turned(q, "steps", "ring", np.maximum(p + m * .008, [0, -9]), at, 48, outward=False)
        turned(q, "steps", "ring", bead(p[-1, 1], p[-1, 0], .012), at, 48)
        wide = float(p[-1, 0]) - .02
        over = y[k + 1] if k < 3 else h + 2.6
        for j in range(3):
            a = TAU * j / 3 + .4 * k
            u = np.array([math.sin(a), 0, math.cos(a)])
            tube(q, "wires", "iron", np.array([np.array(at) + u * wide + [0, p[-1, 1], 0], np.array([C[0], over, C[2]]) + u * (.30 if k < 3 else .02)]), .005, 6)
        ball = np.array([(0, -.07), (.035, -.06), (.06, -.03), (.07, 0), (.06, .03), (.035, .06), (0, .07)])
        turned(q, "steps", "lampglow", ball, (C[0], h + p[-1, 1] + .10, C[2]), 20)
        H.light("steps", "POINT", (C[0], h + p[-1, 1] + .10, C[2]), (120, 160, 200, 270)[k], (1, .94, .85), size=.07, dark=True)
    for k in range(4):
        p = H.at(TAU * (k + .5) / 4, 1.22, .14)
        turned(q, "bowls", "ring", curve([(.03, 0), (.075, .015), (.10, .05), (.094, .052), (.07, .020), (0, .014)], 3), p, 24)
        top(q, "bowls", "lampglow", .062, .022, p, n=16)
        H.light("sheet", "SPOT", p + [0, .08, 0], 170, (1, .95, .87), size=.05, to=(C[0], 5.4, C[2]), wide=34, blend=.8)
    a, b = 10.6, F.lip + F.high - .48
    tube(q, "wires", "iron", np.array([[C[0], a, C[2]], [C[0], b, C[2]]]), .012, 8)
    H.light("under", "SPOT", (C[0], 4.95, C[2]), 230, (1, .94, .86), size=.10, to=(C[0], 1.2, C[2]), wide=46, blend=.8, dark=True)
    H.light("crown", "SPOT", (C[0], 10.7, C[2]), 45, (.86, .91, 1.0), size=.30, to=(C[0], F.lip + F.high, C[2]), wide=125, blend=1.0)


def wash():
    """Broad soft light on dome and floor, so that blows, rivets and stone can be read at once; no mirror and no panorama shows these sheets."""
    for i in range(6):
        a = TAU * (i + .5) / 6
        H.light("wash", "AREA", H.at(a, 2.6, 6.4), 32, (1, .90, .78), size=(2.0, 2.6), to=H.at(a, 9.0, 9.0), spread=170, dark=True)
        H.light("wash", "AREA", H.at(a, 5.0, 9.6), 46, (1, .90, .78), size=(2.4, 2.4), to=H.at(a, 6.2, 0), spread=150, dark=True)


def rake():
    """A ring of light just inside the hem, shining up along the wall: it grazes the blows and the bosses of the bands, so each has a bright and a dark side."""
    for i in range(12):
        a = TAU * (i + .5) / 12
        H.light("rake", "AREA", H.at(a, 9.75, 2.5), 90, (1, .88, .74), size=(4.9, .12), to=H.at(a, 8.5, 9.0), spread=150, dark=True)


def bands():
    """Large, dim and as cool as the evening sky: soft light, and the sheen on the round vessels. Dome, wall and floor get panoramas without them: they would show them as flat sheets with straight sides."""
    for n, r, y, w, h, power, way in ((12, 9.9, 3.10, 4.2, 1.3, 2.9, -1), (6, 1.9, 8.30, 1.6, 3.8, 3.8, 1)):
        for i in range(n):
            a = TAU * (i + .5) / n
            H.light("band", "AREA", H.at(a, r, y), power, (.72, .92, 1.0), size=(w, h), to=H.at(a, r + way, y), spread=180, seen=True)


VESSEL_AT = .42


def made():
    """The last step, made for the museum: a water vessel on its stake, two thirds beaten bright, the rest as it came from the fire. It is no work of the collection."""
    at, w, p_ = (C[0], 0, C[2]), VESSEL_AT, Parts()
    turned(p_, "block", "wood", soft([(.455, .14), (.46, .20), (.455, w - .018), (.440, w)], .006), at, 48, scale=.45)
    for y in (.185, w - .060):
        turned(p_, "block", "iron", [(.4585, y - .014), (.4635, y - .012), (.4635, y + .012), (.4585, y + .014)], at, 48)
    top(p_, "block", "woodend", .441, w, at, n=48)
    turned(p_, "stake", "iron", curve([(.075, w), (.070, w + .012), (.046, w + .030), (.038, w + .110), (.044, w + .150), (.085, w + .178), (.128, w + .194), (.150, w + .214)], 4), at, 24)
    low = (at[0], w + .200, at[2])
    for skin, prof, n, inside in (("ring", BODY[:3], 48, False), ("vessel", BODY[2:], 112, False), ("standc", INNER, 64, True)):
        loft(p_, "vessel" if skin != "standc" else "hollow", skin, prof if skin == "standc" else outline(prof), low, None, 0, n, scale=ROUND if skin == "vessel" else None, inside=inside)
    top(p_, "hollow", "standc", float(INNER[0][0]) + .004, float(INNER[0][1]), low, n=64)
    # the raising hammer lies across the block, on the side of both doors
    a = math.radians(22.5)
    out, side = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
    p = lambda u, v, y: np.array(at) + out * v + side * u + [0, y, 0]
    u = np.linspace(-.235, .200, 13)
    grip = np.stack([p(x, .315 + .02 * (x + .2), w + .0165 + .010 * (x + .235)) for x in u])
    tube(p_, "hammer", "wood", grip, np.interp(np.linspace(0, 1, 13), [0, .25, .7, 1], [.0165, .0150, .0125, .0120]), 10)
    for x, k in ((grip[0], -1), (grip[-1], 1)):
        ball(p_, "hammer", "wood", x, .0163 if k < 0 else .0118, 10, 5, squash=(1, 1, 1))
    head = np.array([p(.172, .325 + v, w + .0225) for v in (-.070, -.050, -.018, .018, .050, .074, .080)])
    tube(p_, "hammer", "steel", head, np.array([.017, .019, .0215, .0215, .019, .0205, .0185]), 14)
    for x, r_ in ((head[0], .017), (head[-1], .0185)):
        ball(p_, "hammer", "steel", x, r_, 14, 5, squash=(1, 1, 1))
    return p_


def making():
    n, c = made(), np.array([C[0], .14, C[2]], np.float32)
    n.p = {k: [((P - c) * GREAT + c, N, T * GREAT if k[-1] in ("vessel", "standc", "steel") else T, I) for P, N, T, I in v] for k, v in n.p.items()}
    q.merge(n)
    for world in (112.5, 292.5):
        p_ = H.at(math.radians(world) - H.az, 1.10, .14)
        turned(q, "bowls", "ring", curve([(.03, 0), (.075, .015), (.10, .05), (.094, .052), (.07, .020), (0, .014)], 3), p_, 24)
        top(q, "bowls", "lampglow", .062, .022, p_, n=16)
        H.light("making", "SPOT", p_ + [0, .08, 0], 22, (1, .95, .88), size=.20, to=(C[0], 1.45, C[2]), wide=70, blend=.8)
    for world in F.entrances():                           # from the side of each door, before the vessel; stronger for the second door, from which it is the goal
        H.light("sheet", "SPOT", H.at(math.radians(world) - H.az, 2.3, 4.6), 330 if abs(world - 339) < 3 else 140, (1, .95, .88), size=.08, to=(C[0], 1.5, C[2]), wide=30, blend=.8)
    H.light("sheet", "SPOT", (C[0], 4.95, C[2]), 120, (1, .95, .88), size=.10, to=(C[0], 1.2, C[2]), wide=26, blend=.8)


if __name__ == "__main__":
    if "shapes" not in sys.argv:
        paint()
    walls()
    H.crown, H.band = first, .095
    floors()
    H.lip("ring", "ring")
    lamps()
    foot()
    path()
    steps()
    bands()
    wash()
    rake()
    making()
    placed, larges, blocked = vessels.all_of()
    tops = {n: w["y"] for n, w in placed.items()}
    near = [("isle", .002), ("vessels", .0022), ("holder", .0004), ("felt", .0001), ("embers", .001), ("vessel", .0009), ("hollow", .003), ("block", .002), ("stake", .0015), ("hammer", .0007), ("rail", .013), ("channel", .004), ("wall", .006), ("low", .005), ("cap", .004), ("floor", .002), ("steps", .004), ("first", .004), ("lid", .002), ("arms", .0016), ("wires", .002), ("lip", .003), ("outer", .02), ("bowls", .010), ("cups", .005), ("dais", .002)]
    far = [("isle", .02), ("vessels", .012), ("embers", .02), ("vessel", .006), ("hollow", .02), ("block", .01), ("stake", .008), ("rail", .012), ("wall", .05), ("low", .05), ("cap", .05), ("outer", .03), ("steps", .012), ("first", .01), ("lid", .01), ("lip", .01), ("bowls", .012), ("dais", .01)]
    middle = [("isle", .004), ("vessels", .005), ("holder", .002), ("felt", .002), ("embers", .006), ("vessel", .003), ("hollow", .008), ("block", .005), ("stake", .004), ("hammer", .003), ("rail", .008), ("channel", .008), ("wall", .012), ("low", .012), ("cap", .012), ("floor", .002), ("steps", .005), ("first", .005), ("lip", .005), ("outer", .02), ("bowls", .008), ("cups", .008), ("dais", .004), ("arms", .004), ("wires", .004)]
    dense = [("isle", 34), ("vessels", 34), ("holder", 60), ("felt", 300), ("embers", 30), ("vessel", 60), ("block", 50), ("stake", 40), ("hammer", 50), ("hollow", 24), ("rail-panel", 18), ("rail", 18), ("channel", 12), ("floor", 40), ("dais", 40), ("wall", 21), ("low", 21), ("cap", 16), ("steps", 24), ("first", 24), ("arms", 24), ("bowls", 26), ("cups", 26), ("outer", 7), ("wires", 4)]
    shown = works(F, tops)
    for w in shown:
        w.update(placed[w["spot"]])
    shown += [{**next(w for w in shown if w["spot"] == b["spot"]), **b} for b in larges]
    for l in H.lights:                                    # drawn at exposure 0: the powers above were found at .6
        l["power"] *= 2 ** .6
    H.finish(shown, dict(tops=tops, blocked=[dict(what="the great vessel on its block", floor=0, high=2.0, poly=[[round(float(v), 3) for v in H.at(k * TAU / 24, 1.47, 0)[[0, 2]]] for k in range(24)]), *blocked]), near, far, dense, skip=("channel", "cups", "wires", "arms", "hammer", "holder", "felt"), export=True, middle=middle)
    # seven places for the panoramas: metal should mirror what lies round it, not the middle of the hall
    r4 = lambda p: [round(float(v), 4) for v in p]
    walk = lambda world, r, y: H.at(math.radians(world) - H.az, r, y)
    places = (
        ((C[0], 3.0, C[2]), "the middle, over the water vessel", ("vessel", "ring", "stand", "steel"), True),
        (frame(POT)[0](0, .3, 1.7), "inside the pot", ("tin",), True),
        (frame(BOWL)[0](0, -.95, 1.7), "before the bowl", ("bowlin",), True),
        (frame(DISH)[0](0, -1.12, 1.7), "before the dish", ("dishin",), True),
        (walk(52, 7.4, 1.7), "at eye height by the door at 66", ("dishout", "bowlout"), True),
        (walk(225, 7.0, 1.7), "at eye height between bowl and pot", ("pot", "bowlout"), True),
        (walk(22.5, 4.5, 9.0), "up in the dome", ("wall", "cap", "standb", "standc"), False),
        ((C[0], 3.0, C[2]), "the middle again, without the sheets", ("low", "floor", "isle"), False),
    )
    p = BELLS / "shapes/copper/info.json"
    caps = [{"file": f"cap-{k + 1}.npy", "at": r4(a), "what": w, "for": list(f), "strips": b} for k, (a, w, f, b) in enumerate(places)]
    p.write_text(json.dumps({**json.loads(p.read_text(encoding="utf-8")), "captures": caps}), encoding="utf-8")
