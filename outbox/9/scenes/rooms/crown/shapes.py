"""The Dancer: the crown hall as an opened lotus."""
import json
import math
from pathlib import Path

import numpy as np

import rounds
import web
from form import BELLS, PLAN, WORKS
from lotus import AZ, FLOOR, LEAVES, RIM, WALL_AT, Leaf
from solid import Parts, curve, faces, normals, soft, tube, turned

ME = "crown"
TAU = 2 * math.pi
UP = np.array([0, 1.0, 0])
TOP = 2.28                                                          # from the door his ring stands clear of the hood over the landing behind him
STOP = 2 ** .5
WALL, HIGH = WALL_AT, 1.05
DOOR, TALL = .70, 2.40                                               # as the doors' outer faces in the last steps
SIDES = {"north-left": (-1, -1), "north-right": (-1, 1), "south-left": (1, -1), "south-right": (1, 1)}
q = Parts()
LIGHTS, FACES = [], []
RING, LAMPS = 4.72, 72                                               # the ring of oil lamps round the sand: on fixed floor, clear of the gong's table and of every stand
TIFFIN, LION = "81441583", dict(id="d84f0239", width=.184, height=.229, depth=.094)
LEVEL = {2: .46, 4: .61, 5: .37, 6: .80, 7: .37, 8: .61, 10: .55, 11: .72, 12: .86, 13: .74}    # measured on the drawing: with it each work stands at about 1.4 times its file
HELD = {3}                                                          # the bo bell, until its question is answered
JOB = json.loads((Path(__file__).resolve().parent / "job.json").read_text(encoding="utf-8"))
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
polar = lambda az, r, y=0.0: np.stack(np.broadcast_arrays(r * np.sin(np.radians(az)), FLOOR + y, -r * np.cos(np.radians(az))), -1)


def light(name, at, to, k, colour, wide=30, size=.04, **more):
    at, to = np.asarray(at, float), np.asarray(to, float)
    LIGHTS.append(dict(name=name, kind="SPOT", at=at.tolist(), to=to.tolist(), power=float(k * STOP * ((to - at) ** 2).sum()), colour=list(colour), size=size, wide=wide, blend=1.0, **more))


def sheet(name, skin, az, prof, out, chart=None):
    """A piece turned round the axis between two bearings; prof holds radius and height."""
    p = np.asarray(prof, float)
    P = polar(np.asarray(az)[None], p[:, :1], p[:, 1:])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    T = np.stack(np.broadcast_arrays(np.radians(az)[None] * p[:, 0].mean(), s[:, None]), -1)
    N = normals(P)
    d = np.asarray(out, float)
    q.add(name, skin, P, N, T, faces(*P.shape[:2]), out=(P * [1, 0, 1] * d[0] + UP * d[1] * 12).reshape(-1, 3), L=T, chart=chart)


def lathe(name, skin, prof, at=(0, 0, 0), n=48):
    """Like `turned`, but cut where the radius changes much, so that the skin is nowhere pulled long; the shading runs through."""
    o = Parts()
    turned(o, name, skin, prof, at, n)
    P, N, T, _ = o.p[(name, skin)][0]
    rows = len(prof)
    P, N, T = P.reshape(rows, n + 1, 3), N.reshape(rows, n + 1, 3), T.reshape(rows, n + 1, 2)
    r = np.maximum(np.asarray(prof, float)[:, 0], 1e-4)
    a = np.linspace(0, TAU, n + 1)
    i = 0
    while i < rows - 1:
        j = i + 1
        while j < rows - 1 and max(r[i:j + 2]) / min(r[i:j + 2]) < 1.7:
            j += 1
        k = float(np.exp(np.log(r[i:j + 1]).mean())) if min(r[i:j + 1]) > .01 else max(r[i:j + 1]) * .6
        t = np.stack([np.repeat((a * k)[None], j - i + 1, 0), T[i:j + 1, :, 1]], -1)
        q.add(name, skin, P[i:j + 1], N[i:j + 1], t, faces(j - i + 1, n + 1), out=N[i:j + 1].reshape(-1, 3))
        i = j


def flatly(name, skin, r, az, y, chart):
    P = polar(np.asarray(az)[None], np.asarray(r)[:, None], y)
    q.add(name, skin, P, np.broadcast_to(UP, P.shape), np.stack([P[..., 0], P[..., 2]], -1), faces(*P.shape[:2]), out=UP, chart=chart)


def floor():
    n = 193
    az = np.linspace(0, 360, n)
    for a, b in ((4.55, 7.2), (7.2, 9.9), (9.9, 11.86)):
        flatly("floor", "floor", np.linspace(a, b, 4), az, 0, "floor")
    gap = math.degrees(math.asin((DOOR + .02) / 11.86))
    for a in (gap, 180 + gap):                                      # behind the doors the floor belongs to the last steps
        flatly("floor", "floor", [11.86, WALL + .02], np.linspace(a, a + 180 - 2 * gap, 97), 0, "floor")
    for r in (7.2, 9.9):
        turned(q, "floorlines", "line", [(r - .022, .0), (r - .018, .006), (r + .018, .006), (r + .022, .0)], (0, FLOOR, 0), 192, outward=False)
    # the sand and its two rims come up with the gong
    flatly("tray", "tray", np.linspace(1.64, 3.90, 6), az, -.03, "tray")
    flatly("trayband", "trayband", np.linspace(3.89, 4.395, 3), az, 0, "tray")        # dark and polished: in it the far half of the lamps stands a second time
    turned(q, "trayrim", "trayrim", [(3.885, -.05), (3.885, .006), (3.915, .006), (3.915, -.02)], (0, FLOOR, 0), 192, outward=False)
    turned(q, "trayrim", "trayrim", [(4.385, -.05), (4.385, .010), (4.436, .010), (4.436, -.06)], (0, FLOOR, 0), 192, outward=False)
    turned(q, "trayrim", "trayrim", [(1.602, -.06), (1.602, .010), (1.65, .010), (1.65, -.05)], (0, FLOOR, 0), 128, outward=False)


def ring():
    """Small oil lamps of brass, a full ring on the floor; the ring of flames he dances in is answered at his feet."""
    at = [polar((i + .5) * 360 / LAMPS, RING) for i in range(LAMPS)]
    for p in at:
        turned(q, "lamps", "line", [(.022, 0), (.038, .005), (.056, .020), (.060, .027), (.055, .026), (.036, .013), (0, .010)], p, 12)
    for i in range(8):                                              # what the ring gives: warm, low and from all sides
        light("ring", polar(22.5 + 45 * i, RING, .09), [0, FLOOR + TOP + .5, 0], 24, (1, .62, .30), wide=16, size=.2)
    return [(p * [1 - .046 / RING, 1, 1 - .046 / RING] + UP * .025).tolist() for p in at]          # the wick lies on the lip that looks to him


def wall():
    """The leaves stand in it; between them it is the calyx, open only at the two doors."""
    gap = math.degrees(math.asin((DOOR + .16) / WALL))
    for a in (gap, 180 + gap):
        az = np.linspace(a, a + 180 - 2 * gap, 97)
        sheet("wall", "calyx", az, soft([(WALL, 0), (WALL, HIGH - .06), (WALL + .05, HIGH), (WALL + .33, HIGH), (WALL + .40, HIGH - .05), (WALL + .42, .85)], .02, 3), (-1, .3))


def portal(z):
    """The frame of a door to the last steps; its two wings turn with the outer ones."""
    out = np.array([0, 0, -z], float)                               # into the hall
    k = lambda x, y, d: np.stack(np.broadcast_arrays(x, FLOOR + np.asarray(y, float), z * np.asarray(d, float)), -1)
    e = np.linspace(0, math.pi, 41)
    big = np.stack([.98 * np.sign(np.cos(e)) * np.abs(np.cos(e)) ** .30, .95 + 1.85 * np.abs(np.sin(e)) ** .30], 1)
    big = np.concatenate([[(.98, 0)], big, [(-.98, 0)]])
    w, h = DOOR + .012, TALL + .012
    way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(big, axis=0), axis=1))]
    ring = lambda p, b: np.stack([k(big[:, 0], big[:, 1], a) for a in (p, b)])
    P = ring(11.62, 13.2)
    q.add("portal", "calyx", P, normals(P), np.stack(np.broadcast_arrays(way[None], np.array([[0], [1.58]])), -1), faces(*P.shape[:2]), out=(P - k(0, 1.2, 12.4)).reshape(-1, 3))
    # the face between the round outline and the square opening: every point of the outline looks to its nearest point of the opening
    c = np.stack([np.clip(big[:, 0], -w, w), np.minimum(big[:, 1], h)], 1)
    side = np.abs(big[:, 0]) >= w
    c[side, 0] = np.sign(big[side, 0]) * w
    F_ = np.stack([k(c[:, 0], c[:, 1], 11.62), k(big[:, 0], big[:, 1], 11.62)])
    q.add("portal", "calyx", F_, np.broadcast_to(out, F_.shape), F_[..., :2].copy(), faces(*F_.shape[:2]), out=out)
    for A, B, n in (((w, 0), (w, h), (-1, 0, 0)), ((-w, 0), (-w, h), (1, 0, 0)), ((-w, h), (w, h), (0, -1, 0))):
        t = np.linspace(0, 1, 5)[:, None]
        L = np.array(A) + (np.array(B) - A) * t
        P = np.stack([k(L[:, 0], L[:, 1], d) for d in (11.62, 11.88)], 1)
        q.add("portal", "calyx", P, np.broadcast_to(np.array(n, float), P.shape), np.stack(np.broadcast_arrays((L.sum(1) - L.sum(1).min())[:, None], np.array([[0, .26]])), -1), faces(5, 2), out=np.array(n, float))
    C = np.array([(w + .03, .01), (w + .03, h - .05), (w - .05, h + .03), (-w + .05, h + .03), (-w - .03, h - .05), (-w - .03, .01)])
    C = np.concatenate([np.linspace(C[i], C[i + 1], 12, endpoint=False) for i in range(5)] + [C[-1:]])
    tube(q, "portalbead", "line", k(C[:, 0], C[:, 1], 11.612), .020, 8)
    for name, (s, side) in SIDES.items():
        if s != z:
            continue
        x0, x1 = .002, DOOR - .003                                  # seen from the hall
        sx = side * -s
        x, y = np.array([x0, .06, .35, .64, x1]), np.array([.006, .08, .8, 1.6, 2.32, TALL - .004])
        X, Y = np.meshgrid(sx * x, y)
        D = "door-" + name
        P = k(X, Y, 11.745)
        q.add(D, D, P, np.broadcast_to(out, P.shape), np.stack([X + DOOR, Y], -1), faces(6, 5), out=out)
        a, b, c_, d = (sx * x0, y[0]), (sx * x1, y[0]), (sx * x1, y[-1]), (sx * x0, y[-1])
        for A, B, n in ((a, b, (0, -1, 0)), (b, c_, (sx, 0, 0)), (c_, d, (0, 1, 0)), (d, a, (-sx, 0, 0))):
            P = np.stack([k(np.array([A[0], B[0]]), np.array([A[1], B[1]]), v) for v in (11.745, 11.86)])
            m = math.dist(A, B)
            q.add(D, D, P, np.broadcast_to(np.array(n, float), P.shape), np.stack(np.broadcast_arrays(np.array([[0, m]]), np.array([[0], [.115]])), -1), faces(2, 2), out=np.array(n, float))
        f = np.array([(sx * .045, .05), (sx * (x1 - .043), .05), (sx * (x1 - .043), TALL - .05), (sx * .045, TALL - .05), (sx * .045, .05)])
        tube(q, D, D, k(f[:, 0], f[:, 1], 11.747), .007, 6)


def here(id):
    """A stand and its lamps come by themselves with the work's file; `"full": true` in job.json shows every place, with plain stand-ins; "skip" holds one back."""
    return JOB.get("full") or id not in JOB.get("skip", []) and (BELLS / "works" / id / "info.json").exists()


def stands():
    """Low and slim, one foot, one disc: they carry and say nothing."""
    tops, works = {}, []
    lathe("plinth", "dark", soft([(1.585, -.06), (1.585, .05), (1.53, .09), (.90, .09), (.52, .09)], .02, 3), (0, FLOOR, 0), 96)
    lathe("plinth", "dark", curve([(.525, .09), (.36, .14), (.21, .36), (.150, .80), (.135, 1.60), (.17, TOP - .20), (.265, TOP - .07), (.28, TOP - .05)], 5), (0, FLOOR, 0), 72)
    turned(q, "plinth", "line", soft([(.28, TOP - .05), (.290, TOP - .035), (.290, TOP - .01), (.28, TOP), (0, TOP)], .005, 3), (0, FLOOR, 0), 72)
    for s in PLAN["stands"]:
        if s["level"] != ME:
            continue
        key = s["id"].split("-")[1]
        if key == TIFFIN:                                           # the lion's place; the tiffin carrier stays in the House
            n, w = 5, WORKS[ME].get(5)
            if not w or w["id"] == TIFFIN:
                w = LION
        else:
            n, w = next(((n, w) for n, w in WORKS[ME].items() if w["id"].startswith(key)), (0, None))
            if not w:
                continue
        if n in HELD or n != 1 and not here(w["id"]):
            continue
        at = np.array([s["x"], 0, s["z"]], float)
        if n == 1:
            top, face = TOP, np.array([0, 0, 1.0])
        else:
            face = unit(at) if n != 2 else np.array([0, 0, 1.0])
            top = .82 if w["height"] > .45 else .92 if w["height"] > .3 else 1.0
            r = max(math.hypot(w["width"], w["depth"]) / 2 * .92, .085) + .012
            lathe("stands", "dark", curve([(r * .80 + .05, 0), (r * .80 + .045, .018), (.075, .055), (.036, .16), (.028, top * .55), (.036, top - .10), (r * .7, top - .035), (r, top - .022)], 4), at + UP * FLOOR, 36)
            turned(q, "stands", "line", [(r, top - .022), (r + .004, top - .014), (r + .002, top - .002), (r - .006, top), (0, top)], at + UP * FLOOR, 36)
        tops[n] = top
        FACES.append((at, face))
        works.append(dict(spot=n, stand=n, id=w["id"], x=float(at[0]), y=FLOOR + top, z=float(at[2]), turn=round(math.degrees(math.atan2(face[0], face[2])), 3), size=[w["width"], w["height"], w["depth"]]))
        aim = at + UP * (FLOOR + top + w["height"] * .5)
        if n == 1:
            for az, k in ((185.2, 41), (174.8, 28), (5.2, 36), (95, 34), (265, 38)):              # low on the wall, two beside the south door, one for his back, one for each side: each runs out between two leaves into the sky and throws his shadow on nothing
                light("dancer", polar(az, 12.2, 1.12), aim, k, (1, .84, .62), wide=9)
            light("face", polar(180, 12.9, 2.95), at + UP * (FLOOR + TOP + .84), 78, (1, .86, .66), wide=5)          # from the lintel of the door, level with his face: no arm throws its shadow over it
        else:
            b = math.degrees(math.atan2(at[0], -at[2]))
            for turn, k in ((13, 115), (-17, 48)):
                a = b + turn if abs(((b + turn) % 180) - 90) < 86 else b + turn + 9
                light("work", polar(a, 12.2, 1.12), aim, k * LEVEL.get(n, 1), (1, .86, .66), wide=14)
    return tops, works


def leaves(fine=True):
    for me in LEAVES:
        Leaf(me).build(q, fine)
    # the evening runs up the inner faces on its own side: long low light from the wall's top
    warm, plain, cool = (1, .70, .44), (1, .88, .74), (.86, .90, 1)
    for me, k, c in (("copper", 24, plain), ("bronze", 25, plain), ("brass", 22, warm), ("thread", 13, plain), ("iron", 9, plain), ("bidri", 15, cool), ("silver", 13, plain), ("gold", 16, warm)):
        for e in (-150, 150):                                       # from the wall across, high over the hall: a near lamp burns the foot and leaves the tip dark
            light("leaf", polar(AZ[me] + e, 12.2, 1.12), polar(AZ[me], 22.0, 9.2), k, c, wide=25, size=.12)


def outside():
    """Stand-ins for what others make: the great bell with its lowered shoulder, the roof over the last steps, the seven rings, the clouds."""
    import outside as far
    o = Parts()
    Q = np.array(PLAN["profile"])
    az = np.linspace(0, 360, 241)
    y = np.r_[np.linspace(13.2, RIM, 60)]
    rows = np.stack([np.interp(y, Q[:, 0], Q[:, 1]), y - FLOOR], 1)
    P = polar(az[None], rows[:, :1], rows[:, 1:])
    o.add("far-bell", "shell", P, normals(P), np.stack(np.broadcast_arrays(np.radians(az)[None] * 28, y[:, None]), -1), faces(*P.shape[:2]), out=(P * [1, 0, 1]).reshape(-1, 3))
    r = float(np.interp(RIM, Q[:, 0], Q[:, 1]))
    turned(o, "far-lip", "calyx", curve([(r - .25, RIM - .10), (r - .20, RIM + .10), (r, RIM + .16), (r + .28, RIM + .02), (r + .36, RIM - .28), (r + .22, RIM - .5)], 4), (0, 0, 0), 192)
    az = np.linspace(0, 360, 241)
    P = polar(az[None], np.array([12.66, 15.0, 18.0, 20.6])[:, None], np.array([.90, 1.50, 2.02, 2.30])[:, None])
    o.add("far-ring-floor", "calyx", P, normals(P), np.stack([P[..., 0], P[..., 2]], -1), faces(*P.shape[:2]), out=UP)
    a = np.linspace(-1, 1, 25)
    for s in (0, 180):                                              # hoods over the landings, as high as the outline of the last steps with a cast cover of 15 cm
        for half, r0, r1, top in ((.95, 12.70, 13.5, 67.46), (2.70, 13.4, 16.4, 68.0)):
            x, y = half * np.sign(a) * np.abs(np.sin(a * math.pi / 2)) ** .5, 65.6 + (top - 65.6) * np.maximum(np.cos(a * math.pi / 2), 0) ** .22
            C = np.array([0, 0, 1.0 if s else -1.0])
            row = lambda r, k=1: np.stack([x * k, 65.6 + (y - 65.6) * k, C[2] * np.full_like(x, r)], -1)
            P = np.stack([row(r0, .02), row(r0), row(r1), row(r1, .02)])
            for i in range(3):
                q_ = P[i:i + 2]
                out = -C if i == 0 else C if i == 2 else (q_ - [0, 66, C[2] * 15]).reshape(-1, 3) * [1, 1, 0]
                o.add("far-hood", "calyx", q_, normals(q_), np.stack(np.broadcast_arrays(a[None] * half, np.array([[0], [2.0]])), -1), faces(2, 25), out=out)
    rest = dict(house=-8, market=-76, field=-40, voice=-71, body=-46, sky=-66, lamp=-52)
    g = np.linspace(0, TAU, 361)
    for ring in PLAN["orbits"]:
        a = math.radians(rest[ring["id"]])
        ew = ring["axis"] == "east-west"
        n = np.array([0, math.cos(a), math.sin(a)]) if ew else np.array([math.sin(a), math.cos(a), 0])
        e = np.array([1.0, 0, 0]) if ew else np.array([0, 0, 1.0])
        f = np.cross(n, e)
        ray = np.cos(g)[:, None] * e + np.sin(g)[:, None] * f
        c = np.array([0, PLAN["sphere"]["y"], 0])
        w, d, k = PLAN["sphere"]["wide"] / 2, PLAN["sphere"]["deep"] / 2, ring["r"]
        for skin, sec in (("ringgold", [(-d, .80), (-d, w), (d, w), (d, .80)]), ("ringgold", [(d, -.80), (d, -w), (-d, -w), (-d, -.80)]), ("ringsign", [(d - .08, .80), (d - .08, -.80)]), ("ringsign", [(-d + .08, -.80), (-d + .08, .80)])):
            for (r0, h0), (r1, h1) in zip(sec[:-1], sec[1:]):
                P = np.stack([c + ray * (k + r0) + n * h0, c + ray * (k + r1) + n * h1], 1)
                m = np.cross(P[:, 1] - P[:, 0], np.gradient(P[:, 0], axis=0))
                m /= np.linalg.norm(m, axis=1, keepdims=True)
                centre = c + ray * k
                m *= np.sign((m * (P.mean(1) - centre)).sum(1, keepdims=True) + 1e-9)
                o.add("far-ring-" + ring["id"], skin, P, np.repeat(m[:, None], 2, 1), np.stack(np.broadcast_arrays(g[:, None] * k, np.array([[0, abs(h1 - h0) + abs(r1 - r0)]])), -1), faces(361, 2), out=np.repeat(m[:, None], 2, 1).reshape(-1, 3))
        b = np.arange(24) * TAU / 24
        for v in b:
            p = c + (math.cos(v) * e + math.sin(v) * f) * (k - d - .10)
            from solid import ball
            ball(o, "far-beacon-" + ring["id"], "farglow", p, .17, 10, 7)
    far.clouds(o)
    o.save(BELLS / "shapes/outside")


def moves():
    q_ = {"door-" + n: {"at": [round(side * -s * DOOR, 3), FLOOR, round(s * 11.86, 3)], "axis": [0, 1, 0], "degrees": -side * 92, "waits": "last-steps"} for n, (s, side) in SIDES.items()}
    return {"tray": "gong", "trayrim": "gong", "trayband": "gong", **q_}


def behind(p):
    """The way from the visitor to the hidden side: behind a work's stand away from the side it shows, elsewhere outwards."""
    at, face = min(FACES, key=lambda f: math.hypot(f[0][0] - p[0], f[0][2] - p[2]))
    return -face if math.hypot(at[0] - p[0], at[2] - p[2]) < 1.7 else np.asarray(p, float) * [1, 0, 1]


def main():
    floor()
    wall()
    portal(1)
    portal(-1)
    tops, works = stands()
    flames = ring()
    leaves()
    out = BELLS / "shapes" / ME
    q.save(out)
    info = dict(centre=[0, 0], lamps=flames, works=works, lights=LIGHTS, tops=tops, ghosts=[], big=[], moves=moves(), captures=[{"file": "cap-1.npy", "at": [0, FLOOR + 2.2, 5.6]}])
    (out / "info.json").write_text(json.dumps(info), encoding="utf-8")
    near = [("leaf", .003), ("back", .02), ("rim", .003), ("vein", .004), ("boss", .003), ("lamps", .0006), ("wall", .003), ("floor", .002), ("stands", .0012), ("plinth", .0015), ("portal", .002), ("door", .002), ("tray", .002)]
    far = [("leaf", .05), ("back", .05), ("rim", .012), ("wall", .03)]
    dense = [("leaf", 22), ("back", 9), ("rim", 14), ("vein", 13), ("boss", 13), ("lamps", 26), ("floor", 34), ("tray", 34), ("wall", 26), ("stands", 40), ("plinth", 40), ("portal", 26), ("door", 26)]
    level = dict(dense)
    rounds.calm(q, behind, ("stands", "plinth", "lamps"), level)
    rounds.calm(q, behind, ("rim",), level, points=0)
    web.export(ME, q, near, far, dense, skip_far=("vein", "boss", "lamps", "floor", "tray", "stands", "plinth", "portal", "door"))


if __name__ == "__main__":
    main()
