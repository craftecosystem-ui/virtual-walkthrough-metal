import json
import math
import sys
from pathlib import Path

import numpy as np

import greats
import round as after
import rounds
from base import SMALL, VOTIVE, C, COIL, CORE, F, H, MOULD, NET, O, PLACE, SPOTS, UP, XYZ, at, coil, frame, inlay, q, ray, SINK, back
from form import BELLS, WORKS
from parts import TAU, curve, faces, rail, top, tube, turned, works
from skins import paint

WARM = (1, .95, .88)


def walls():
    s = np.linspace(0, float(F.S[-1]), 64)
    y = F.y_of_s(s)
    y[0] = F.lip
    for k in range(4):
        a = np.linspace(TAU / 4 * k, TAU / 4 * (k + 1), 49)
        A, Y, P = F.grid(a, y)
        N = H.inward(P)
        N[-1] = [0, -1, 0]
        q.add("wall", "wall", P, N, np.stack([(A - a[0]) * 10.8 / (TAU / 4), np.repeat(s[:, None], 49, 1)], -1), faces(*P.shape[:2]), chart=f"wall{k}")


def one_thread():
    """One thread: inlaid in the floor from door to door, up the wall in one long coil, out from under the crown and down into the mould."""
    turns, y0, y1 = 4.6, COIL[1], F.lip + F.high - 1.3
    t = np.linspace(0, 1, 720)
    y = y0 + (y1 - y0) * t ** .92
    a = COIL[0] + TAU * turns * t
    r = np.array([coil(h, x) for h, x in zip(y, a)]) * (1 - .05 * np.clip((t - .72) / .2, 0, 1))   # the folds reach further in near the crown
    P = np.stack([H.at(x, k, h) for x, k, h in zip(a, r, y)])
    k = np.linspace(0, 1, 40)[:-1]                        # it comes up out of the floor in one sweep
    rise = np.stack([H.at(x, r[0], h) for x, h in zip(a[0] - .75 * (1 - k), .02 + (y0 - .02) * k * k * (3 - 2 * k) * (.55 + .45 * k))])
    P = np.concatenate([rise, P])
    c = frame(MOULD)[0]
    e = P[-1] - c                                         # inwards under the crown in the same turn, then straight down
    k = np.linspace(0, 1, 70)[1:]
    sm = k * k * (3 - 2 * k)
    f, h = math.atan2(e[0], -e[2]) + TAU * .75 * k, y1 + .30 * np.sin(k * math.pi) - .25 * k ** 5
    L = np.stack([c[0] + math.hypot(e[0], e[2]) * (1 - sm) * np.sin(f), h, c[2] - math.hypot(e[0], e[2]) * (1 - sm) * np.cos(f)], -1)
    P = np.concatenate([P, L])
    for i in range(0, len(P) - 1, 90):                    # in pieces, so that each has points enough in the light picture
        tube(q, "thread", "bronze", P[i:i + 91], .055, 8, up=UP)
    v = np.linspace(0, 1, 56)                             # poured: it wavers, swells a little and grows thicker where it is slowed
    y = L[-1][1] + (4.2 - L[-1][1]) * v
    sway = .030 * v ** .6
    X = c[0] + sway * (np.sin(5.1 * v + 1) + .5 * np.sin(13 * v)) - sway[0]
    Z = c[2] + sway * (np.sin(6.3 * v + 2.6) + .5 * np.sin(11 * v + 1))
    tube(q, "stream", "hot", np.stack([X, y, Z], -1), (.034 + .030 * v ** 2.2) * (1 + .13 * np.sin(17 * v) + .08 * np.sin(41 * v + 1)) + .035 * np.clip((v - .95) / .05, 0, 1), 9)
    I = inlay()                                           # and on along the floor
    for i in range(0, len(I) - 1, 52):
        H.strip("inlay", "bronze", I[i:i + 53], .085, 0, lift=.003)


def floors():
    for a in O.sides:
        r = np.linspace(0, F.floor_r, 10)
        P = np.stack([O.rim(x, a, 0.0) for x in r])
        N = np.zeros_like(P)
        N[..., 1] = 1
        q.add("floor", "floor", P, N, np.stack([P[..., 0] - C[0], C[2] - P[..., 2]], -1), faces(*P.shape[:2]), chart="floor")


def work_lamp(b, aim, lamp, wide, much=1.0, colour=None):
    d = float(np.linalg.norm(aim - lamp))
    H.light("work", "SPOT", lamp, 26 * much * d * d, colour or WARM, size=.08, to=aim, wide=wide, blend=.9)


def pendant(b, u, w, y):
    """A small clay cup on a thread from the vault, open below."""
    p = at(b, u, w, y)
    turned(q, "lamps", "earth", curve([(.075, 0), (.080, .04), (.060, .11), (.020, .15), (.010, .17)], 3), p, 20)
    top(q, "lamps", "lampglow", .060, .035, p, n=16, up=-1)
    r = math.hypot(p[0] - C[0], p[2] - C[2])
    h = float(np.interp(-(r + .3), -F.Rr, F.Y))
    tube(q, "wires", "deep", np.array([p + UP * .16, [p[0], h, p[2]]]), .006, 5)
    return p


MUCH = {1: 1.7, 2: 2.0, 6: 3.3, 7: .20, 8: 13.0, 9: .35, 3: .85, 4: 4.8, 5: 2.2, 10: 2.9, 11: 2.8, 12: 5.0, 13: 2.2, 14: 1.0, 15: 1.0}     # dark metal wants more light than bright


def works_light(larges):
    """For each work one lamp, which also takes its enlargement; and for each group one weaker lamp from the other side."""
    big = {n: (k, p) for n, k, p in larges}
    cups = {e: [pendant(CORE, u, e * 2.55, 3.35) for u in (-.85, .75)] for e in (1, -1)}
    cups[SMALL], cups[VOTIVE] = ([pendant(b, *p) for p in L] for b, L in ((SMALL, ((.85, 1.0, 2.85), (-.95, .75, 2.75))), (VOTIVE, ((.62, .72, 2.75), (-.62, .60, 2.65)))))
    mid = {}
    for n, (b, u, w, y) in SPOTS.items():
        s = greats.size(n)
        low, high, half = XYZ[n], XYZ[n] + UP * s[1], max(s)
        if n in big:
            k, p = big[n]
            high, half = p + UP * s[1] * k, max(s) * k
        lamp, second = {MOULD: (at(b, .50, .96, 2.32), at(b, -.50, .96, 2.32)), NET: (at(b, .40, .30, 3.55), at(b, -.40, .30, 3.55))}.get(b) or cups[b if b in cups else 1 if w > 0 else -1]
        aim = (low + high) / 2
        wide = 2.6 * math.degrees(math.atan2(np.linalg.norm(high - low) / 2 + half * .35, np.linalg.norm(aim - lamp)))
        work_lamp(b, aim, lamp, wide, MUCH.get(n, 1))
        mid.setdefault((b, w > 0 or b != CORE), []).append((aim, second))
    for (b, _), g in mid.items():
        work_lamp(b, np.mean([a for a, _ in g], 0), g[0][1], 62, .45)


def light():
    H.channel(10.3, "trough")
    n = 72
    for i in range(n):
        a = (i + .5) * TAU / n
        H.light("foot", "AREA", H.at(a, 10.3, .02), .5, (1, .60, .30), size=(TAU * 10.3 / n, .12), to=H.at(a, 11.2, 3.4), spread=140)
    rail(q, F, O, F.floor_r - .16, "wall", "deep", "deep", 2.2, posts_n=8)
    c = frame(MOULD)[0]
    H.light("melt", "POINT", c + UP * 4.50, 42, (1, .50, .18), size=.30)
    for e in (-1, 1):                                     # high and to either side: for the threads and the broken clay
        H.light("great", "SPOT", at(MOULD, e * 2.8, 3.8, 5.4), 1100 if e > 0 else 480, WARM, size=.10, to=at(MOULD, 0, .3, 2.3), wide=40, blend=.7)
        H.light("great", "SPOT", at(CORE, e * 3.0, 3.4, 5.4), 900 if e < 0 else 320, WARM, size=.10, to=at(CORE, -e * .3, 0, 2.25), wide=54, blend=.8)
        H.light("great", "SPOT", at(NET, e * 3.0, 3.2, 5.6), 700 if e > 0 else 300, WARM, size=.10, to=at(NET, 0, 0, 3.1), wide=48, blend=.8)
    low = at(MOULD, -1.74, 1.31, .30)                     # low from the left, out of a clay bowl among the shards: it rakes over the broken edges of the layers
    turned(q, "lamps", "clayin", curve([(.05, -.30), (.13, -.27), (.17, -.16), (.15, -.08), (.13, -.09), (.0, -.17)], 3), low, 18)
    H.light("great", "SPOT", low, 520, (1, .72, .44), size=.12, to=at(MOULD, -.35, .75, 2.05), wide=72, blend=.8)
    cup = pendant(NET, 0, .10, 2.72)                      # one small lamp within the net: from the door it finds the works
    H.light("great", "SPOT", cup, 40, WARM, size=.06, to=at(NET, 0, -.85, 1.40), wide=84, blend=.9)
    side = pendant(NET, 1.06, -.70, 1.70)                 # from the side, almost along the vessel's face: it brings out the fine spirals
    H.light("great", "SPOT", side, 95, WARM, size=.05, to=at(NET, 0, -.52, 1.51), wide=26, blend=.7)
    left = pendant(NET, -1.06, -.42, 1.62)                # and one from the other side for the insect and the figure: relief, not an even glow
    H.light("great", "SPOT", left, 60, WARM, size=.05, to=at(NET, -.30, -.88, 1.42), wide=34, blend=.8)
    H.light("belly", "AREA", at(MOULD, -2.3, 2.1, 1.6), 14, (1, .72, .44), size=(.6, .3), to=at(MOULD, -1.35, .9, 0), spread=70)   # its glow on the shards
    H.light("inside", "POINT", at(MOULD, 0, .30, 2.45), 45, WARM, size=.12)   # so that the hollow is warm, not black
    H.light("inside", "POINT", at(NET, 0, 0, 3.2), 9, WARM, size=.1)
    for i in range(24):                                   # what makes the one thread shine: narrow light along the wall
        a = TAU * (i + .5) / 24
        H.light("coil", "AREA", H.at(a, 7.2, 2.6), 9, (1, .80, .55), size=(1.6, .20), to=H.at(a, 9.5, 9.0), spread=110)


    n = 24
    for i in range(n):                                    # the evening comes in under the rim, broad and soft, a little stronger from where the sun went down
        a = TAU * (i + .5) / n
        west = (1 + math.cos(a + H.az - math.radians(157))) / 2        # both doors look to the far half: there the sky's blue comes in, behind the visitor the last warm light
        k = west ** .8
        H.light("evening", "AREA", H.at(a, F.floor_r - .3, F.lip - .55), 62 * (.62 + .50 * k), (.34 + .66 * k, .46 + .10 * k, 1 - .70 * k), size=(TAU * F.floor_r / n, .9), to=H.at(a, F.floor_r - 6.3, F.lip + 1.65), spread=170)
    for i in range(12):                                   # high under the crown it is night already: blue on the upper turns of the wall, the thread runs bright over it
        a = TAU * (i + .5) / 12
        H.light("dusk", "AREA", H.at(a, 2.6, F.lip + F.high * .50), 26, (.20, .36, 1), size=(1.6, 1.2), to=H.at(a, 9.0, F.lip + F.high * .66), spread=150)
    for l in H.lights:                                    # all were set by eye with the camera at 0.6; the museum shows every room at 0
        l["power"] *= 2 ** .6


def behind(p):
    """The way from the visitor to the wall: at a great thing towards its middle, elsewhere outwards."""
    c, front, _ = min((frame(b) for b in PLACE), key=lambda f: np.hypot(*(f[0] - p)[[0, 2]]))
    if np.hypot(*(c - p)[[0, 2]]) > 2.2 or p[1] > 4.5:
        return (p - np.array([C[0], 0, C[2]])) * [1, 0, 1]
    way = (c - p) * [1, 0, 1]
    return way if np.linalg.norm(way) > .3 else -front


def blocked():
    """Outlines on the floor where nobody walks."""
    flat = lambda b, uw: [[round(float(v), 3) for v in at(b, u, w, 0)[[0, 2]]] for u, w in uw]
    turn = lambda r, a0, a1, n: [(-r * math.sin(a), r * math.cos(a)) for a in np.linspace(a0, a1, n)]
    d = greats.DOOR + .085
    a, k = COIL[0], np.linspace(.42, .97, 12)             # where the thread climbs from the floor to the wall
    climb = [H.at(x, coil(COIL[1], a) + e, 0)[[0, 2]] for e, s in ((-.16, 1), (.16, -1)) for x in (a - .75 * (1 - k))[::s]]
    return [dict(what="the thread that climbs to the wall", floor=0, high=2.0, poly=[[round(float(v), 3) for v in p] for p in climb]),
            dict(what="the mould", floor=0, high=2.0, poly=flat(MOULD, turn(1.42, 0, TAU, 25)[:-1])),
            dict(what="pieces of the mould", floor=0, high=.5, poly=flat(MOULD, [(-.45, 1.40), (-.75, 1.52), (-1.25, 1.52), (-1.78, 1.36), (-1.96, .85), (-1.98, .45), (-1.40, .35)])),
            dict(what="the horse", floor=0, high=2.0, poly=flat(CORE, [(-1.02, -.86), (1.32, -.86), (1.42, .3), (1.32, .86), (-1.02, .86)])),
            dict(what="the small horse", floor=0, high=1.35, poly=flat(SMALL, turn(.27, 0, TAU, 17)[:-1])),
            dict(what="the votive figures", floor=0, high=2.0, poly=flat(VOTIVE, [(-.48, -.80), (.48, -.80), (.48, -.50), (.19, .07), (-.19, .07), (-.48, -.50)])),
            dict(what="the net", floor=0, high=2.0, poly=flat(NET, turn(1.72, d, TAU - d, 30) + turn(1.44, d, TAU - d, 30)[::-1])),
            dict(what="the dishes in the net", floor=0, high=2.0, poly=flat(NET, [(-1.30, -.30), (-.66, -.62), (-.30, -.40), (.30, -.40), (.92, -.30), (1.30, -.30)] + turn(1.44, math.pi - 1.30, math.pi + 1.30, 14)))]


def panoramas():
    """Metal mirrors what lies round it: five places, and the skins each is meant for."""
    hall = H.at(math.radians(124) - H.az, 4.3, 2.6)
    places = ((hall, "between the door and the mould", ("floor", "deep", "wall", "body", "clayin", "mould", "coat")),
              (at(MOULD, 0, 2.30, 1.75), "before the window of the mould", ("cast",)),
              (at(NET, 0, .60, 1.45), "inside the net", ("ring",)),
              (at(CORE, -.5, 2.15, 1.7), "before the horse", ("wax", "strand", "wound", "pad", "earth")),
              (H.at(math.radians(300) - H.az, 6.0, 7.5), "up in the coil of the thread", ("bronze", "warm", "calm", "soot")))
    p = BELLS / "shapes/thread/info.json"
    caps = [{"file": f"cap-{k + 1}.npy", "at": [round(float(v), 4) for v in a], "what": w, "for": list(f)} for k, (a, w, f) in enumerate(places)]
    p.write_text(json.dumps({**json.loads(p.read_text(encoding="utf-8")), "captures": caps}), encoding="utf-8")


if __name__ == "__main__":
    if not {"shapes", "parts"} & set(sys.argv):
        paint()
    walls()
    H.band = .06
    floors()
    H.lip("body", "bronze")
    for k, (P, N, T, I) in enumerate(q.p[("lip", "body")]):   # under the deep claws the lip is as wide as it is, not as its section says
        G = P.reshape(*q.m[("lip", "body")][k]["grid"], 3)
        T, along = T.reshape(*G.shape[:2], 2).copy(), greats.unit(np.gradient(G, axis=1))
        for i in range(1, len(G)):
            d = G[i] - G[i - 1]
            slip = (d * along[i - 1]).sum(-1)
            T[i, :, 0], T[i, :, 1] = T[i - 1, :, 0] + slip, T[i - 1, :, 1] + np.sqrt(np.maximum((d * d).sum(-1) - slip ** 2, 0))
        T = T.reshape(-1, 2)
        q.p[("lip", "body")][k] = (P, N, T, I)
    one_thread()
    greats.mould()
    greats.horse()
    greats.net()
    larges = greats.held()
    works_light(larges)
    light()
    tops = {n: float(p[1]) - SINK.get(n, 0) for n, p in XYZ.items()}
    shown = works(F, tops)
    for w in shown:
        w["turn"] = (360 if back(w["spot"]) else 180) - PLACE[SPOTS[w["spot"]][0]][2]
    shown += [{**next(w for w in shown if w["spot"] == n), "scale": k, "x": float(p[0]), "y": float(p[1]) + .002, "z": float(p[2]), "large": True, "size": [float(v) for v in greats.size(n) * k]} for n, k, p in larges]
    for w in shown:                                       # the scans of the two votive figures say nothing of metal; the museum says gold and other metal
        if w["id"] in ("29da1ea9", "ea455bf6"):
            w["look"] = {"metal": 1, "rough": .38}
    after.note(q)
    if "parts" in sys.argv:
        raise SystemExit("parts.npz written")
    near = [("wall", .02), ("thread", .016), ("laid", .0018), ("spirals", .0006), ("plait", .0006), ("wound", .003), ("horse", .005), ("mane", .005), ("ball", .006), ("net", .0055), ("clay", .005), ("under", .01), ("coat", .003), ("ground", .008), ("lamps", .004), ("rail", .02), ("lip", .02), ("boss", .01), ("holder", .0012), ("felt", .0003), ("hollow", .006), ("seat", .004), ("neck", .006)]
    far = [("wall", .05), ("thread", .02), ("wound", .04), ("horse", .012), ("mane", .03), ("ball", .02), ("net", .02), ("clay", .03), ("under", .03), ("coat", .02), ("clayedge", .02), ("rail", .03), ("outer", .04), ("boss", .03), ("lip", .02), ("hollow", .03), ("rims", .015), ("ground", .02), ("neck", .015), ("seat", .015), ("rest", .02), ("loose", .01), ("stream", .01), ("inlay", .01), ("floor", .01)]
    dense = [("wall", 12), ("floor", 34), ("thread", 8), ("clay", 34), ("hollow", 20), ("felt", 120), ("holder", 50), ("horse", 34), ("wound", 34), ("laid", 48), ("spirals", 96), ("plait", 96), ("pearls", 12), ("net", 16), ("rail", 10), ("outer", 6), ("wires", 4)]
    level = dict(dense)
    rounds.calm(q, behind, ("holder", "rest", "pearls", "lamps", "neck", "seat"), {k: level.get(k, 20) for k in ("holder", "rest", "pearls", "lamps", "neck", "seat")})
    rounds.calm(q, behind, ("rims", "mane", "loose", "net", "thread"), {k: level.get(k, 20) for k in ("rims", "mane", "loose", "net", "thread")}, points=16)
    H.finish(shown, dict(tops=tops, blocked=blocked()), near, far, dense, skip=("channel", "wires", "holder", "felt", "laid", "spirals", "plait", "pearls", "tips", "shards", "lamps"), export=True)
    panoramas()
    if json.loads(Path(__file__).with_name("job.json").read_text(encoding="utf-8")).get("round"):
        after.web()
