"""The Dancer: the crown hall as an opened lotus."""
import json
import math
import sys

import numpy as np

import web
from form import BELLS, PLAN, WORKS
from lotus import AZ, FLOOR, LEAVES, RIM, WALL_AT, Leaf
from solid import Parts, curve, faces, normals, soft, tube, turned

ME = "crown"
TAU = 2 * math.pi
UP = np.array([0, 1.0, 0])
STOP = 2 ** .5
WALL, HIGH = WALL_AT, 1.05
SAND, POST = 4.40, 1.64
DOOR, TALL = .70, 2.30
q = Parts()
LIGHTS = []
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


def floor():
    n = 193
    az = np.linspace(0, 360, n)
    for i, (a, b) in enumerate(((4.55, 7.2), (7.2, 9.9), (9.9, WALL + .02))):
        r = np.linspace(a, b, 4)
        P = polar(az[None], r[:, None], 0)
        q.add("floor", "floor", P, np.broadcast_to(UP, P.shape), np.stack([P[..., 0], P[..., 2]], -1), faces(4, n), out=UP, chart="floor")
    for r in (4.62, 7.2, 9.9):
        turned(q, "floorlines", "line", [(r - .022, .0), (r - .018, .003), (r + .018, .003), (r + .022, .0)], (0, FLOOR, 0), 192)
    r = np.linspace(POST, SAND, 7)
    P = polar(az[None], r[:, None], -.03)
    q.add("sand", "sand", P, np.broadcast_to(UP, P.shape), np.stack([P[..., 0], P[..., 2]], -1), faces(7, n), out=UP, chart="sand")
    turned(q, "kerb", "line", [(SAND, -.05), (SAND, .010), (SAND + .02, .014), (SAND + .14, .014), (4.56, .0)], (0, FLOOR, 0), 192)


def wall():
    """The leaves stand in it; between them it is the calyx, open only at the two doors."""
    gap = math.degrees(math.asin((DOOR + .16) / WALL))
    for a in (gap, 180 + gap):
        az = np.linspace(a, a + 180 - 2 * gap, 97)
        sheet("wall", "calyx", az, soft([(WALL, 0), (WALL, HIGH - .06), (WALL + .05, HIGH), (WALL + .33, HIGH), (WALL + .40, HIGH - .05), (WALL + .42, .85)], .02, 3), (-1, .3))


def portal(z):
    """The frame of a door to the last steps; the two wings hang where they hung."""
    s = np.array([0, 0, z])
    k = lambda x, y, d: np.stack(np.broadcast_arrays(x, FLOOR + np.asarray(y, float), z * np.asarray(d, float)), -1)
    a = np.linspace(0, math.pi, 25)
    top = TALL - DOOR * .62
    line = np.concatenate([[(DOOR, 0), (DOOR, top * .5)], np.stack([DOOR * np.cos(a), top + DOOR * .62 * np.sin(a)], 1), [(-DOOR, top * .5), (-DOOR, 0)]])
    c = np.array([0, top * .6])
    big = c + (line - c) * [1.24, 1.13]
    big[[0, -1], 1] = 0
    for A, B, da, db, out in ((line, big, 11.60, 11.60, -s), (line, line, 11.60, 13.42, None), (big, big, 11.60, 13.42, None)):
        P = np.stack([k(A[:, 0], A[:, 1], da), k(B[:, 0], B[:, 1], db)])
        w = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]
        if out is None:
            mid = (k(0, c[1], 12.5) - P) * (1 if A is line else -1)
            out = mid.reshape(-1, 3)
        q.add("portal", "calyx", P, normals(P), np.stack(np.broadcast_arrays(w[None], np.array([[0], [.4 if da == db else 1.8]])), -1), faces(*P.shape[:2]), out=out)
    C = k(line[:, 0], line[:, 1], 11.585)
    tube(q, "portalbead", "line", C, .022, 8)
    for e in (-1, 1):
        half = line[line[:, 0] * e >= -1e-6]
        half = half[np.argsort(half[:, 1])]
        y = np.linspace(.01, TALL - .012, 28)
        x = np.where(y < top, DOOR, DOOR * np.sqrt(np.maximum(1 - ((y - top) / (DOOR * .62)) ** 2, 0))) - .006
        u = np.linspace(.004, 1, 9)
        P = np.stack([k(e * np.maximum(x * v, .003), y, 11.74) for v in u], 1)
        q.add(f"door-{'north' if z < 0 else 'south'}-{'left' if e * z > 0 else 'right'}", "door", P, np.broadcast_to(-unit(s), P.shape), np.stack([np.stack([x * v for v in u], 1), np.repeat(y[:, None], 9, 1)], -1), faces(28, 9), out=-s)


def stands():
    """Low and slim, one foot, one disc: they carry and say nothing."""
    tops, works = {}, []
    turned(q, "plinth", "dark", soft([(1.62, -.04), (1.62, .05), (1.56, .09), (.62, .09)], .02, 3), (0, FLOOR, 0), 96)
    turned(q, "plinth", "dark", curve([(.52, .09), (.34, .14), (.18, .34), (.130, .75), (.120, 1.40), (.16, 1.72), (.265, 1.83), (.28, 1.85)], 5), (0, FLOOR, 0), 72)
    turned(q, "plinth", "line", soft([(.28, 1.85), (.290, 1.865), (.290, 1.89), (.28, 1.90), (0, 1.90)], .005, 3), (0, FLOOR, 0), 72)
    for s in PLAN["stands"]:
        if s["level"] != ME:
            continue
        key = s["id"].split("-")[1]
        n, w = next((n, w) for n, w in WORKS[ME].items() if w["id"].startswith(key))
        if n == 3:                                                  # the bo bell is held back: its place stays empty
            continue
        at = np.array([s["x"], 0, s["z"]], float)
        if n == 1:
            top, face = 1.90, np.array([0, 0, 1.0])
        else:
            face = unit(at) if n != 2 else np.array([0, 0, 1.0])
            top = .82 if w["height"] > .45 else .92 if w["height"] > .3 else 1.0
            r = max(math.hypot(w["width"], w["depth"]) / 2 * .92, .085) + .012
            turned(q, "stands", "dark", curve([(r * .80 + .05, 0), (r * .80 + .045, .018), (.075, .055), (.036, .16), (.028, top * .55), (.036, top - .10), (r * .7, top - .035), (r, top - .022)], 4), at + UP * FLOOR, 36)
            turned(q, "stands", "line", [(r, top - .022), (r + .004, top - .014), (r + .002, top - .002), (r - .006, top), (0, top)], at + UP * FLOOR, 36)
        tops[n] = top
        works.append(dict(spot=n, stand=n, id=w["id"], x=float(at[0]), y=FLOOR + top, z=float(at[2]), turn=round(math.degrees(math.atan2(face[0], face[2])), 3), size=[w["width"], w["height"], w["depth"]]))
        aim = at + UP * (FLOOR + top + w["height"] * .5)
        if n == 1:
            light("dancer", polar(216, 12.2, 1.12), aim, 20, (1, .84, .62), wide=9)
        else:
            b = math.degrees(math.atan2(at[0], -at[2]))
            for turn, k in ((13, 24), (-17, 10)):
                a = b + turn if abs(((b + turn) % 180) - 90) < 86 else b + turn + 9
                light("work", polar(a, 12.2, 1.12), aim, k, (1, .86, .66), wide=14)
    return tops, works


def leaves(fine=True):
    for me in LEAVES:
        Leaf(me).build(q, fine)
    # the evening runs up the inner faces on its own side: long low light from the wall's top
    warm, plain, cool = (1, .70, .44), (1, .88, .74), (.86, .90, 1)
    for me, k, c in (("copper", 26, plain), ("bronze", 28, warm), ("brass", 26, warm), ("thread", 24, warm), ("iron", 20, plain), ("bidri", 22, cool), ("silver", 13, plain), ("gold", 16, warm)):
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


def main():
    floor()
    wall()
    portal(1)
    portal(-1)
    tops, works = stands()
    leaves()
    out = BELLS / "shapes" / ME
    q.save(out)
    info = dict(centre=[0, 0], lamps=[], works=works, lights=LIGHTS, tops=tops, ghosts=[], big=[], captures=[{"file": "cap-1.npy", "at": [0, FLOOR + 3.4, 6.4]}])
    (out / "info.json").write_text(json.dumps(info), encoding="utf-8")
    near = [("leaf", .003), ("back", .02), ("rim", .003), ("vein", .004), ("wall", .003), ("floor", .002), ("stands", .0012), ("plinth", .0015), ("portal", .002), ("door", .002), ("sand", .002), ("kerb", .002)]
    far = [("leaf", .05), ("back", .05), ("rim", .012), ("wall", .03)]
    dense = [("leaf", 22), ("back", 9), ("rim", 9), ("vein", 9), ("floor", 34), ("sand", 34), ("wall", 26), ("stands", 40), ("plinth", 40), ("portal", 26), ("door", 26), ("kerb", 20)]
    web.export(ME, q, near, far, dense, skip_far=("vein", "floor", "sand", "kerb", "stands", "plinth", "portal", "door"))


if __name__ == "__main__":
    main()
