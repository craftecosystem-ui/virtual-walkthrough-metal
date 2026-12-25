import math
import sys

import numpy as np

from form import WORKS
from hall import Hall
from parts import TAU, arm, bead, cup, curve, faces, high, rail, soft, stand, top, tube, turned, works
from skins import CAP, COURSE, END, MIDDLE, paint
from solid import normals

H = Hall("copper", cap=6.5, cuts=(0, 90, 180, 270), n=192)
F, O, q, C = H.F, H.O, H.q, H.C


def swell(s):
    p = np.asarray(s) / COURSE
    k = np.clip((np.asarray(s) - .5) / 1.2, 0, 1) * np.clip((END - .9 - np.asarray(s)) / 2, 0, 1)
    return .046 * k * np.sin(np.pi * (p % 1)) ** .8


def walls():
    for name, s0, s1, rows in (("low", 0, MIDDLE, 17), ("wall", MIDDLE, F.s1, 81)):
        s = np.linspace(s0, s1, rows)
        y = F.y_of_s(s)
        y[0], y[-1] = F.lip if name == "low" else y[0], F.y1 if name == "wall" else y[-1]
        for k in range(4):
            a = np.linspace(TAU / 4 * k, TAU / 4 * (k + 1), 37)
            A, Y, P = F.grid(a, y, np.repeat(-swell(F.s(y))[:, None], len(a), 1))
            T = np.stack([(F.along(A) - F.along(np.array(a[0]))) * F.ref, (F.q(Y) - F.q(y[0])) * F.ref], -1)
            q.add(name, name, P, H.inward(P), T, faces(*P.shape[:2]), chart=f"{name}{k}")
    s = np.linspace(F.s1, END, 61)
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
        H.light("bowl", "SPOT", p + [0, .15, 0], 480, (1, .95, .88), size=.11, to=H.at(a, 7.6, 7.0), wide=70, blend=.9)
        if i % 2:
            H.flames.append(cup(q, *(H.at(a, 9.98)[[0]]), .003, H.at(a, 9.98)[2], "ring", 1.1))


def foot():
    r, n = 10.3, 88
    H.channel(r, "trough")
    for i in range(n):
        a = (i + .5) * TAU / n
        H.light("foot", "AREA", H.at(a, r, .02), 5, (1, .93, .84), size=(TAU * r / n, .16), to=H.at(a, 11.25, 3.4), spread=150)
    rail(q, F, O, F.floor_r - .16, "fence", "ring", "stand", 1.45, posts_n=10)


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
            turned(q, "steps", ("stand", "standb", "standc", "ring")[k], p, at, 72)
        else:
            top(q, "steps", "standb", .70, .004, at, n=72, up=-1, rings=3)
            turned(q, "steps", "ring", curve([(.69, .003), (.71, .006), (.72, .016)], 3), at, 72)
        e = np.gradient(p, axis=0)
        m = np.stack([-e[:, 1], e[:, 0]], 1) / np.maximum(np.linalg.norm(e, axis=1), 1e-9)[:, None]
        turned(q, "steps", "ring", np.maximum(p + m * .008, [0, -9]), at, 72, outward=False)
        turned(q, "steps", "ring", bead(p[-1, 1], p[-1, 0], .012), at, 72)
        wide = float(p[-1, 0]) - .02
        over = y[k + 1] if k < 3 else h + 2.6
        for j in range(3):
            a = TAU * j / 3 + .4 * k
            u = np.array([math.sin(a), 0, math.cos(a)])
            tube(q, "wires", "iron", np.array([np.array(at) + u * wide + [0, p[-1, 1], 0], np.array([C[0], over, C[2]]) + u * (.30 if k < 3 else .02)]), .005, 6)
        ball = np.array([(0, -.07), (.035, -.06), (.06, -.03), (.07, 0), (.06, .03), (.035, .06), (0, .07)])
        turned(q, "steps", "lampglow", ball, (C[0], h + p[-1, 1] + .10, C[2]), 20)
        H.light("steps", "POINT", (C[0], h + p[-1, 1] + .10, C[2]), (110, 150, 200, 320)[k], (1, .92, .80), size=.07, dark=True)
    for k in range(4):
        p = H.at(TAU * (k + .5) / 4, 1.22, .14)
        turned(q, "bowls", "ring", curve([(.03, 0), (.075, .015), (.10, .05), (.094, .052), (.07, .020), (0, .014)], 3), p, 24)
        top(q, "bowls", "lampglow", .062, .022, p, n=16)
        H.light("sheet", "SPOT", p + [0, .08, 0], 70, (1, .95, .87), size=.05, to=(C[0], 5.4, C[2]), wide=34, blend=.8)
    a, b = 10.6, F.lip + F.high - .48
    tube(q, "wires", "iron", np.array([[C[0], a, C[2]], [C[0], b, C[2]]]), .012, 8)
    H.light("under", "SPOT", (C[0], 4.95, C[2]), 420, (1, .94, .86), size=.10, to=(C[0], 1.2, C[2]), wide=46, blend=.8, dark=True)
    H.light("crown", "SPOT", (C[0], 10.7, C[2]), 190, (.86, .91, 1.0), size=.30, to=(C[0], F.lip + F.high, C[2]), wide=125, blend=1.0)


def bands():
    """Large, dim and as cool as the evening sky: only for the sheet to mirror, in the light picture and the panorama."""
    for n, r, y, w, h, power, way in ((12, 9.9, 3.10, 4.2, 1.3, 4.6, -1), (6, 1.9, 8.30, 1.6, 3.8, 6.2, 1)):
        for i in range(n):
            a = TAU * (i + .5) / n
            H.light("band", "AREA", H.at(a, r, y), power, (.72, .92, 1.0), size=(w, h), to=H.at(a, r + way, y), spread=180, seen=True)


# the stands, their lamps and the light picture were made for these sizes and stay as they are, whatever work stands there now
MADE_FOR = {1: dict(height=.4919, width=.2774, depth=.1589), 9: dict(height=1.46, width=.4257, depth=.5472)}


def stands():
    tops = {}
    for s in F.stands:
        spot = int(s["id"].split("-")[-1])
        w = MADE_FOR.get(spot) or WORKS["copper"].get(spot)
        h = .80 if spot == 1 else high(w) if w else 1.05
        R = .40 if spot == 1 else min(.43, max(.205, .5 * math.hypot(w["width"], w["depth"]) * 1.08 + .05)) if w else .26
        to = math.atan2(s["x"] - C[0], -(s["z"] - C[2])) if spot > 1 else 0
        stand(q, s["x"], s["z"], R, h, spot % 3, None, (), to, "stand", "ring", "stand", 48, y0=.14 if spot == 1 else 0)
        tops[spot] = h + (.14 if spot == 1 else 0)
        if spot > 1 and w and w["height"] < .7:
            lean, fore, side = to + math.pi + (.95 if spot % 2 else -.95), .16, R * .80
            reach = fore * math.cos(.95) + math.sqrt(side ** 2 - (fore * math.sin(.95)) ** 2)
            p = arm(q, (s["x"] - fore * math.sin(to), h, s["z"] + fore * math.cos(to)), reach, lean, w["height"] + .30, "ring", "lampglow")
            H.light("work", "SPOT", p, 13 * (w["height"] + .30) ** 2 / .20, (1, .90, .78), size=.022, to=(s["x"], h + w["height"] * .45, s["z"]), wide=84, blend=.7)
        if w and (spot == 1 or w["height"] >= .7):
            at, aim = (C[0], 4.95, C[2]), (s["x"], tops[spot] + w["height"] * .5, s["z"])
            d = math.dist(at, aim)
            H.light("sheet", "SPOT", at, 32 * d * d, (1, .90, .78), size=.10, to=aim, wide=math.degrees(2 * math.atan((.35 + w["height"] * .5) / d)), blend=.8)
    return tops


if __name__ == "__main__":
    if "shapes" not in sys.argv:
        paint()
    walls()
    H.crown, H.band = first, .095
    floors()
    H.lip("ring", "ring")
    lamps()
    foot()
    steps()
    bands()
    tops = stands()
    near = [("rail", .003), ("channel", .004), ("wall", .003), ("low", .003), ("cap", .003), ("floor", .002), ("stands", .0016), ("steps", .002), ("first", .002), ("lid", .002), ("arms", .0016), ("wires", .002), ("lip", .003), ("outer", .02), ("bowls", .0035), ("cups", .003), ("dais", .002)]
    far = [("rail", .012), ("wall", .05), ("low", .05), ("cap", .05), ("outer", .03), ("stands", .010), ("steps", .012), ("first", .01), ("lid", .01), ("lip", .01), ("bowls", .012), ("dais", .01)]
    middle = [("rail", .008), ("channel", .008), ("wall", .012), ("low", .012), ("cap", .012), ("floor", .002), ("stands", .004), ("steps", .005), ("first", .005), ("lip", .005), ("outer", .02), ("bowls", .008), ("cups", .008), ("dais", .004), ("arms", .004), ("wires", .004)]
    dense = [("rail-panel", 18), ("rail", 18), ("channel", 12), ("floor", 40), ("stands", 40), ("dais", 40), ("wall", 21), ("low", 21), ("cap", 16), ("steps", 24), ("first", 24), ("arms", 24), ("bowls", 26), ("cups", 26), ("outer", 7), ("wires", 4)]
    shown = works(F, tops)
    H.finish(shown, dict(tops=tops), near, far, dense, skip=("channel", "cups", "wires", "arms"), export=True, middle=middle)
