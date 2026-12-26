"""The eight places of work of The Fire, what hangs on the walls between them, the lamps, and the six stands of making.
Local frame of a place: x right, y up, z towards the middle of the room; the wall lies at z = -3.3."""
import math

import numpy as np

from layout import *
from shape import *
import smith
from field import lumps
from level import lick, mouth

BACK = -(OUTER - 18.6)
MOVES = []


def plank(s, name, skin, x0, x1, z0, z1, y0, y1, seed=0, worn=1.0):
    """A board along x as an adze and years leave it: edges worn round, one longer than the next, hollowed where hands and work lie."""
    rng = np.random.default_rng(seed)
    n = max(5, int(round((x1 - x0) / .24)) + 1)
    x = np.linspace(x0 + rng.uniform(-.012, .012), x1 + rng.uniform(-.012, .012), n)
    r = min(.011, (y1 - y0) * .3)
    sec = np.array([(z0 + .004, y0), (z0, y0 + r), (z0, y1 - r), (z0 + r * .35, y1 - r * .35), (z0 + r * 1.2, y1), ((z0 + z1) / 2, y1), (z1 - r * 1.2, y1), (z1 - r * .35, y1 - r * .35), (z1, y1 - r), (z1, y0 + r), (z1 - .004, y0), (z0 + .004, y0)])
    P = np.stack([np.repeat(x[:, None], len(sec), 1), np.repeat(sec[None, :, 1], n, 0), np.repeat(sec[None, :, 0], n, 0)], -1)
    f = lumps(P, seed, ((.55, 1.0), (.21, .6)))
    top, front = sec[:, 1] > y1 - r * .5, (sec[:, 0] > z1 - r) & (sec[:, 1] > y0 + r * .5)
    P[..., 1] += worn * (.0022 * f - .0016) * top
    P[..., 2] -= worn * .0045 * np.clip(lumps(P, seed + 1, ((.33, 1.0), (.12, .7))) + .25, 0, 1) * front
    P[..., 2] += .0016 * f * (sec[:, 1] > y0 + r * .5) * (sec[:, 0] < z0 + r)
    P[:, -1] = P[:, 0]
    P[[0, -1], :, 1] -= .004 * top  # the ends of the top are worn down
    c = P.mean((0, 1))
    way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(sec, axis=0), axis=1))]
    N = unit(np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)))
    N[:, 0] = N[:, -1] = [0, -1, 0]
    N *= np.sign((N * (P - c))[..., 1:].sum())
    u = rng.uniform(0, 1.5)
    grid(s, name, skin, P, N, np.stack([P[..., 0] + u, np.repeat((way + rng.uniform(0, 1))[None], n, 0)], -1))
    for k, g in ((0, -1), (-1, 1)):
        E = np.stack([P[k, :-1], np.broadcast_to(P[k, :-1].mean(0), P[k, :-1].shape)])
        E = np.concatenate([E, E[:, :1]], 1)
        grid(s, name, skin, E, np.broadcast_to([g, 0, 0.], E.shape), E[..., [1, 2]] + u)


def bench(s, x0, x1, z0, z1, h, skin="wood", leg=.09, shelf=True):
    """A workman's bench: two or three thick boards with gaps, legs a little splayed, rails with pegged tenons."""
    seed = int(abs(x0 * 100) + abs(z0 * 1000) + h * 100)
    rng = np.random.default_rng(seed)
    k = max(2, int(round((z1 - z0) / .30)))
    cut = np.r_[z0, np.sort(z0 + (z1 - z0) * (np.arange(1, k) / k + rng.uniform(-.05, .05, k - 1))), z1]
    for i in range(k):
        plank(s, "bench", skin, x0, x1, cut[i] + .0025, cut[i + 1] - .0025, h - .07 + rng.uniform(-.004, .004), h - (.0012 * i if i else 0), seed + i)
    P = {}
    for a, x in enumerate((x0 + .12, x1 - .12)):
        for b, z in enumerate((z0 + .09, z1 - .09)):
            o = np.array([(-1, 1)[a] * .035, 0, (-1, 1)[b] * .018])
            foot, head = np.array([x, 0, z]) + o, np.array([x, h - .068, z])
            w = leg / 2 * rng.uniform(.93, 1.05)
            c = .20 * w
            q = np.array([(-w, -w + c), (-w + c, -w), (w - c, -w), (w, -w + c), (w, w - c), (w - c, w), (-w + c, w), (-w, w - c), (-w, -w + c)])  # its corners planed off
            t = np.array([0, .06, .5, 1])
            C = foot + (head - foot) * t[:, None]
            f = np.array([.95, 1.0, .985, 1.0])
            G = C[:, None] + np.stack([q[None, :, 0] * f[:, None], 0 * q[None, :, 0] * f[:, None], q[None, :, 1] * f[:, None]], -1)
            mid = (q[:-1] + q[1:]) / 2
            for m in range(8):
                nn = unit(np.array([mid[m, 0], 0, mid[m, 1]]))
                V = G[:, m:m + 2]
                l = np.linalg.norm(q[m + 1] - q[m])
                grid(s, "bench", "darkwood", V, np.broadcast_to(nn, V.shape), np.stack([np.repeat((t * h)[:, None], 2, 1), np.repeat(np.array([[.13 * m, .13 * m + l]]), 4, 0)], -1))
            P[a, b] = (foot, head)
    at = lambda a, b, y: P[a, b][0] + (P[a, b][1] - P[a, b][0]) * (y / (h - .068))
    y = min(.20, h * .36)
    for a in (0, 1):  # rails from front to back, their tenons come through the legs
        A, B = at(a, 0, y), at(a, 1, y)
        block(s, "bench", "darkwood", (A[0] - .017, A[0] + .017), (y - .035, y + .035), (A[2] - leg / 2 - .022, B[2] + leg / 2 + .022), .004)
        rod(s, "bench", "wood", (A[0] + (-1, 1)[a] * (leg / 2 + .004), y, B[2]), (A[0] - (-1, 1)[a] * .02, y, B[2]), .007, 6, ends=True)
    if shelf:
        z = np.linspace(z0 + .11, z1 - .11, k + 1)
        for i in range(k):
            plank(s, "bench", "darkwood", x0 + .07, x1 - .07, z[i] + .004, z[i + 1] - .004, y + .035, y + .060, seed + 20 + i, .8)


def log(s, name, at, r, h, seed=0, spread=1.12, hoops=()):
    """A block sawn from a trunk: not round, a little wider at the foot, cracked from the rim; the grain stands upright."""
    x, _, z = at
    n = 44
    g = np.linspace(0, 2 * np.pi, n + 1)
    t = np.array([0, .10, .45, .86, .965, 1.0])
    k = np.interp(t, [0, .3, .965, 1], [spread, 1.02, 1.0, .965])
    out = 1 + .030 * np.sin(2 * g + seed) + .022 * np.sin(3 * g + 2 * seed) + .010 * np.sin(7 * g + 3 * seed)
    rng = np.random.default_rng(seed + 5)
    for c in rng.choice(n - 2, 4, replace=False) + 1:
        out[c] -= .055
    R = r * k[:, None] * out[None]
    P = np.stack([x + R * np.sin(g), np.repeat((t * h)[:, None], n + 1, 1), z - R * np.cos(g)], -1)
    P[:, -1] = P[:, 0]
    N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
    N *= np.sign((N[2] * (P[2] - [x, t[2] * h, z])).sum(-1).mean())
    N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
    grid(s, name, "darkwood", P, N, np.stack([P[..., 1], np.repeat((g * r)[None], len(t), 0)], -1))
    wall = lambda y: (r * np.interp(y / h, t, k) * np.maximum(out, 1 + .03 * np.sin(2 * g + seed) + .022 * np.sin(3 * g + 2 * seed) - .004))
    for y in hoops:  # iron bands, driven on hot: they follow the wood
        Q = np.stack([np.stack([x + (wall(v) + o) * np.sin(g), np.full(n + 1, v), z - (wall(v) + o) * np.cos(g)], -1) for v, o in ((y, -.004), (y + .001, .0055), (y + .044, .0055), (y + .045, -.004))])
        e = np.stack([np.sin(g), 0 * g, -np.cos(g)], -1)
        for i, m in ((0, [0, -1.0, 0]), (1, None), (2, [0, 1.0, 0])):
            grid(s, name, "blackiron", Q[i:i + 2], np.stack([e, e]) if m is None else np.broadcast_to(m, (2, n + 1, 3)), np.stack([np.repeat((g * r)[None], 2, 0), np.repeat(np.array([[0.], [.045 if m is None else .01]]), n + 1, 1)], -1))
    top = np.stack([[x, h, z] + (P[-1] - [x, h, z]) * q for q in (1, .55, 0)])
    top[1, :, 1] -= .003
    grid(s, name, "darkwood", top, np.broadcast_to([0, 1.0, 0], top.shape), np.stack([np.repeat((g * r * .5)[None], 3, 0), np.repeat(np.array([[r], [.55 * r], [0]]), n + 1, 1)], -1))


def vessel(s, name, skin, prof, at, seed=0, n=48, tilt=(0, 1, 0), dents=1.0):
    """Beaten metal: turned by eye on a stake, so not quite round, its belly a little uneven, a few dents."""
    q = np.asarray(prof, float)
    ax = unit(np.asarray(tilt, float))
    a = unit(np.cross(ax, [0, 0, 1.0]))
    b = np.cross(ax, a)
    g = np.linspace(0, 2 * np.pi, n + 1)
    e = np.cos(g)[:, None] * a + np.sin(g)[:, None] * b
    P = np.asarray(at, float) + e[None] * q[:, None, :1] + ax * q[:, None, 1:]
    big = q[:, 0].max()
    f = lumps(P, 300 + seed, ((1.3 * big, 1.0), (.6 * big, .7)))
    f = f + .8 * np.cos(2 * g + seed)
    P = P + e[None] * (dents * .013 * f * q[:, None, 0])[..., None]
    P[:, -1] = P[:, 0]
    N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)))
    d = np.gradient(q, axis=0)
    want = e[None] * d[:, None, 1:] - ax * d[:, None, :1]
    N = N * np.where((N * want).sum(-1) < 0, -1, 1)[..., None]
    flat_ = np.linalg.norm(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)), axis=-1) < 1e-9
    N = np.where(flat_[..., None], unit(want + 1e-9), N)
    N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
    way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    grid(s, name, skin, P, N, np.stack([np.repeat((g * big * .8)[None], len(q), 0), np.repeat(way[:, None], n + 1, 1)], -1))


def hammer(s, at, d, up=(0, 1, 0), long=.36, head=.11, k=1.0, skin="handiron", kind=0):
    """Handle from `at` along d; the head sits at the far end, square to it."""
    at, d = np.asarray(at, float), unit(np.asarray(d, float))
    e = at + d * long
    rod(s, "tools", "wood", at, e + d * .015, (.013 * k, .010 * k), 6)
    u = np.asarray(up, float)
    w = unit(u - d * (u @ d))
    r = .020 * k
    if kind == 0:
        prof = [(0, -head / 2), (r * 1.02, -head / 2), (r * 1.12, -head / 2 + .008), (r * .95, -.02), (r, 0), (r * .85, .02), (r * .35, head / 2), (0, head / 2)]
    elif kind == 1:
        prof = [(0, -head / 2), (r * 1.3, -head / 2), (r * 1.4, -head / 2 + .01), (r * .8, -.015), (r * .8, .015), (r * 1.4, head / 2 - .01), (r * 1.3, head / 2), (0, head / 2)]
    else:
        prof = [(0, -head / 2), (r * 1.7, -head / 2), (r * 1.8, -head / 2 + .012), (r * 1.8, head / 2 - .012), (r * 1.7, head / 2), (0, head / 2)]
    spun(s, "tools", skin if kind < 2 else "wood", prof, e, w, 8)


def tongs(s, at, d, side, long=.55, skin="blackiron", open_=.10):
    at, d, side = np.asarray(at, float), unit(np.asarray(d, float)), unit(np.asarray(side, float))
    for k in (-1, 1):
        p = [at + side * k * open_ * .55, at + d * long * .45 + side * k * open_ * .34, at + d * long * .76, at + d * long * .84 - side * k * .028, at + d * long - side * k * .006]
        tube(s, "tools", skin, np.array(p), np.array([.007, .008, .011, .010, .007]), 5, up=np.cross(d, side))
    spun(s, "tools", "handiron", [(0, -.016), (.013, -.014), (.013, .014), (0, .016)], at + d * long * .76, np.cross(d, side), 6)


def hearth(s, w, d, h, z, hood=2.16, top=7.55, flue=.22, melt=False, part=""):
    """Forge against the wall: brick box, sunk fire, iron hood and pipe."""
    x = w / 2
    f = .30
    block(s, "forge", "brick", (-x, x), (0, h - .06), (z, z + d), .015)
    a = [(-x, x, z, z + d * .22), (-x, x, z + d * .22 + 2 * f, z + d), (-x, -f, z + d * .22, z + d * .22 + 2 * f), (f, x, z + d * .22, z + d * .22 + 2 * f)]
    for x0, x1, z0, z1 in a:
        if x1 - x0 > .02 and z1 - z0 > .02:
            block(s, "forge", "castplate", (x0, x1), (h - .07, h), (z0, z1), .004)
    c = z + d * .22 + f
    plane(s, "forgefire", "livecoal" + part, (-f, h - .045, c + f), (2 * f, 0, 0), (0, 0, -2 * f))
    H = Heap(int(w * 100) + 3)
    for i in range(34):
        r, g = f * 1.05 * math.sqrt(H.rng.random()), H.rng.uniform(0, 6.28)
        k = H.rng.uniform(.6, 1.2)
        H.lump((r * math.cos(g), h - .01 + .07 * (1 - (r / f) ** 2), c + r * math.sin(g)), np.array([.05, .035, .045]) * k, .3)
    H.give(s, "forgefire", "livecoal" + part)
    if hood:
        n = 5
        lv = [(x + .10, d + .10, hood), (x + .10, d + .10, hood + .16), (flue * 1.5, flue * 2.6, hood + 1.35), (flue, flue * 2, hood + 1.6), (flue, flue * 2, top)]
        for (x0, d0, y0), (x1, d1, y1) in zip(lv[:-1], lv[1:]):
            P = np.array([[(-x0, y0, z), (-x0, y0, z + d0), (x0, y0, z + d0), (x0, y0, z)], [(-x1, y1, z), (-x1, y1, z + d1), (x1, y1, z + d1), (x1, y1, z)]], float)
            for i in range(3):
                Q = P[:, i:i + 2]
                m = np.cross(Q[0, 1] - Q[0, 0], Q[1, 0] - Q[0, 0])
                e = unit(m) if np.linalg.norm(m) > 1e-9 else np.array([0, 0, 1.0])
                l = np.linalg.norm(Q[0, 1] - Q[0, 0]), np.linalg.norm(Q[1, 1] - Q[1, 0])
                T = np.array([[(-l[0] / 2, y0), (l[0] / 2, y0)], [(-l[1] / 2, y0 + math.dist(Q[0].mean(0), Q[1].mean(0))), (l[1] / 2, y0 + math.dist(Q[0].mean(0), Q[1].mean(0)))]])
                grid(s, "hood", "ironpipe", Q, np.broadcast_to(e, Q.shape), T)
                if y0 < hood + .1 or y0 == hood + .16:
                    grid(s, "hood", "ironpipe", Q - e * .008, np.broadcast_to(-e, Q.shape), T)
        block(s, "hood", "blackiron", (-x - .13, x + .13), (hood - .03, hood + .02), (z + d + .08, z + d + .13), .006, under=True)
        for k in (-1, 1):
            block(s, "hood", "blackiron", (k * (x + .115) - .02, k * (x + .115) + .02), (hood - .03, hood + .02), (z, z + d + .1), .006, under=True)
    return (0, h + .10, c)


def basin(s, x, z, w, d, h=.62, turn=0.0):
    """Stone trough full of water for the hot iron."""
    t = .10
    q = Parts()
    for x0, x1, z0, z1 in ((-w / 2, w / 2, -d / 2, -d / 2 + t), (-w / 2, w / 2, d / 2 - t, d / 2), (-w / 2, -w / 2 + t, -d / 2 + t, d / 2 - t), (w / 2 - t, w / 2, -d / 2 + t, d / 2 - t)):
        block(q, "trough", "blackiron", (x0, x1), (0, h), (z0, z1), .012)
    plane(q, "trough", "water", (-w / 2 + t, h - .09, d / 2 - t), (w - 2 * t, 0, 0), (0, 0, -d + 2 * t))
    block(q, "trough", "blackiron", (-w / 2 - .008, w / 2 + .008), (.12, .17), (-d / 2 - .008, d / 2 + .008), .004)
    block(q, "trough", "blackiron", (-w / 2 - .008, w / 2 + .008), (.42, .47), (-d / 2 - .008, d / 2 + .008), .004)
    merge(s, q, (x, 0, z), turn)


def merge(s, q, at=(0, 0, 0), turn=0.0):
    t = math.radians(turn)
    R = np.array([[math.cos(t), 0, math.sin(t)], [0, 1, 0], [-math.sin(t), 0, math.cos(t)]], np.float32)
    for k, ps in q.p.items():
        s.p.setdefault(k, []).extend((P @ R.T + np.asarray(at, np.float32), N @ R.T, T, I) for P, N, T, I in ps)
        s.m.setdefault(k, []).extend(q.m[k])


def bellows(s, at, long=1.7, wide=.95, turn=0.0):
    """Double bellows on a frame: three boards, two leather bags in folds, a nozzle, a rocking pole."""
    q = Parts()
    y0 = 1.0

    def outline(k=1.0):
        t = np.linspace(0, 1, 9)
        w = wide / 2 * k * np.sin(np.clip(.18 + t * 1.05, 0, 1.57)) ** .8
        w[0] = .07
        z = -long / 2 + long * t
        return np.concatenate([np.stack([-w, z], 1), np.array([[0, long / 2 + .10 * k]]), np.stack([w, z], 1)[::-1], [[-w[0], z[0]]]])

    M = "@bellows"

    def board(y, tilt, th=.035, mv=""):
        p = outline()
        yy = y + tilt * (p[:, 1] + long / 2) / long
        P = np.stack([np.stack([p[:, 0], yy + d, p[:, 1]], 1) for d in (0, th)])
        c = np.array([0, 0, .1])
        n = unit(np.stack([np.gradient(p[:, 1]), 0 * yy, -np.gradient(p[:, 0])], 1))
        n *= np.sign((n * (P[0] - c)).sum(1, keepdims=True)) + 1e-9
        l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
        grid(q, "bellows", "wood" + mv, P, np.stack([n, n]), np.stack([np.stack([l, 0 * l], 1), np.stack([l, 0 * l + th], 1)]))
        m = len(p) // 2
        for d, up in ((th, 1), (0, -1)):
            A = np.stack([p[:10], np.concatenate([p[10:19][::-1], p[9:10]])])
            yy2 = y + tilt * (A[..., 1] + long / 2) / long + d
            P2 = np.stack([A[..., 0], yy2, A[..., 1]], -1)
            grid(q, "bellows", "wood" + mv, P2, np.broadcast_to([0., up, 0], P2.shape), A)

    def bag(y0, t0, y1, t1, folds=4, mv=""):
        rows = 2 * folds + 1
        P = []
        for i in range(rows):
            p = outline(.985 if i % 2 == 0 else .80)
            f = i / (rows - 1)
            a = (p[:, 1] + long / 2) / long
            P.append(np.stack([p[:, 0], (y0 + t0 * a) * (1 - f) + (y1 + t1 * a) * f, p[:, 1]], 1))
        P = np.array(P)
        from solid import normals
        l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(outline(), axis=0), axis=1))]
        v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, 12], axis=0), axis=1))]
        for i in range(rows - 1):  # every fall of the leather by itself, so that the folds stay sharp
            two = P[i:i + 2]
            N = normals(two)
            N *= np.sign((N * (two - [0, two[..., 1].mean(), .1])).sum(2).mean())
            grid(q, "bellows", "leather" + mv, two, N, np.stack([np.repeat(l[None], 2, 0), np.repeat(v[i:i + 2, None], len(l), 1)], -1))
    board(y0, -.38)
    bag(y0 + .035, -.38, y0 + .06, 0)
    board(y0 + .06, 0)
    bag(y0 + .095, 0, y0 + .12, .40, mv=M)
    board(y0 + .12, .40, mv=M)
    spun(q, "bellows", "blackiron", [(.075, 0), (.075, .08), (.045, .16), (.032, .62), (.038, .64), (.02, .64)], (0, y0 + .07, -long / 2 + .02), (0, -.10, -1), 10)
    for x in (-wide / 2 - .12, wide / 2 + .12):
        for z in (-.55, .45):
            block(q, "bellows", "darkwood", (x - .05, x + .05), (0, 1.75), (z - .05, z + .05), .008)
        block(q, "bellows", "darkwood", (x - .04, x + .04), (1.66, 1.76), (-.62, .52), .008, under=True)
        rod(q, "bellows", "blackiron", (x, y0 + .08, -.05), (x * .8, y0 + .08, -.05), .02)
    block(q, "bellows", "darkwood", (-wide / 2 - .2, wide / 2 + .2), (1.76, 1.86), (-.09, .01), .008, under=True)
    rod(q, "bellows", "wood", (0, 1.98, -.7), (0, 1.78, 1.25), (.030, .038), 8, ends=True)
    rod(q, "bellows", "blackiron", (0, 1.83, .72), (0, y0 - .24, .82), .008, 5)
    merge(s, q, at, turn)
    return y0 + .095


# ------------------------------------------------------------------ the eight places

def strike(s, L):
    fire = hearth(s, 2.5, 1.15, .80, BACK + .05, part="@blow")  # its coals brighten with the bellows
    y = bellows(s, (-1.62, 0, BACK + 1.25), 1.5, .8, turn=-62)
    MOVES.append(("bellows", "strike", (-1.62, y, BACK + 1.25)))
    # anvil on its block
    log(s, "anvil", (0, 0, 0), .315, .52, 1, hoops=(.10, .40))
    smith.anvil(s, (0, .52, 0))
    for k in (-1, 1):  # spikes with bent heads hold the feet
        for m in (-1, 1):
            block(s, "anvil", "handiron", (k * .176 - .012, k * .176 + .012), (.52, .562), (m * .075 - .010, m * .075 + .010), .003)
    # the bar, hot at one end
    rod(s, "work", "blackiron", (-.95, .845, .30), (-.18, .872, .055), .013, 6, ends=True)
    rod(s, "work", "incandescent", (-.18, .872, .055), (.03, .876, -.012), (.0132, .011), 6, ends=True)
    hammer(s, (.34, .875, .16), (-.7, .0, -.35), (0, 1, 0), .34, .13, 1.25)
    tongs(s, (.42, .54, .30), (-.25, -.86, 0), (1, -.2, 0), .5)
    basin(s, 1.55, -1.25, .55, 1.25, .62, turn=8)
    tongs(s, (1.5, .80, -.55), (0, -.32, -.6), (1, 0, 0), .62)
    L.append(("forge", fire, 1.0))


def bell_profile(R=.62, H=1.06):
    return [(R, 0), (R * .995, .05), (R * .90, .15), (R * .78, .30), (R * .68, .50), (R * .615, .70), (R * .57, .86), (R * .50, .97), (R * .34, 1.04), (0, H)]


def pour(s, L):
    # sand bed, the core with half its loam, the strickle on its spindle
    C = (-2.35, 0, -1.35)
    n = 28
    turned(s, "mould", "blackiron", [(.86, 0), (.86, .07), (.84, .09), (0, .09)], C, n)
    pr = [(r * .90, .09 + y * .95) for r, y in bell_profile()]
    turned(s, "mould", "brick", [(pr[0][0] * .93, .09)] + [(r * .93, y) for r, y in pr[:5]] + [(pr[4][0] * .93, pr[4][1] + .01)], C, n)
    turned(s, "mould", "loam", pr, C, n, share=.66, a0=2.2)
    a = 2.2
    for g in (a, a + 2 * math.pi * .66):
        d = np.array([math.sin(g), 0, -math.cos(g)])
        P = np.array([[np.array(C) + d * r * k + [0, y, 0] for r, y in pr] for k in (.93, 1.0)])
        grid(s, "mould", "loam", P, np.broadcast_to(np.array([d[2], 0, -d[0]]) * (1 if g > a else -1), P.shape), np.array([[(r * k, y) for r, y in pr] for k in (.93, 1.0)]))
    rod(s, "mould", "handiron", np.array(C) + [0, .09, 0], np.array(C) + [0, 1.75, 0], .024, 8, ends=True)
    # the board: its edge is the bell's own line
    g = a - .35
    d = np.array([math.sin(g), 0, -math.cos(g)])
    e = np.array([d[2], 0, -d[0]])
    inn = np.array([(r + .012, y) for r, y in pr[:-1]] + [(.12, 1.16)])
    P = np.array([[np.array(C) + d * r + [0, y, 0] for r, y in inn], [np.array(C) + d * (r + .15) + [0, y, 0] for r, y in inn]])
    for o in (.014, -.014):
        grid(s, "strickle", "wood", P + e * o, np.broadcast_to(e * np.sign(o), P.shape), np.array([[(r, y) for r, y in inn], [(r + .15, y) for r, y in inn]]))
    for R in (P[0], P[1], P[:, -1], P[:, 0]):
        Q = np.stack([R - e * .014, R + e * .014])
        w = unit(np.cross(np.gradient(R, axis=0), e))
        w *= np.sign((w * (R - P.mean((0, 1)))).sum(1).mean())
        grid(s, "strickle", "wood", Q, np.stack([w, w]), np.stack([Q[..., 1], np.repeat(np.array([[0.], [.028]]), len(R), 1)], -1))
    for y in (1.10, .42):
        rod(s, "strickle", "handiron", np.array(C) + [0, y, 0] + d * .02, np.array(C) + [0, y, 0] + d * .82, .014, 6, ends=True)
    # crucible furnaces at the wall, all under one stack
    z = BACK + .05
    smith.melting(s, z, pot)
    lv = [(-1.45, 2.05, .95), (-1.45, 2.3, .95), (-.62, 4.7, .55), (-.62, 8.05, .55)]
    for (x0, y0, d0), (x1, y1, d1) in zip(lv[:-1], lv[1:]):
        P = np.array([[(x0, y0, z), (x0, y0, z + d0), (-x0, y0, z + d0), (-x0, y0, z)], [(x1, y1, z), (x1, y1, z + d1), (-x1, y1, z + d1), (-x1, y1, z)]], float)
        for i in range(3):
            Q = P[:, i:i + 2]
            m = unit(np.cross(Q[0, 1] - Q[0, 0], Q[1, 0] - Q[0, 0]))
            l0, l1, v = np.linalg.norm(Q[0, 1] - Q[0, 0]) / 2, np.linalg.norm(Q[1, 1] - Q[1, 0]) / 2, math.dist(Q[0].mean(0), Q[1].mean(0))
            grid(s, "hood", "brickb", Q, np.broadcast_to(m, Q.shape), np.array([[(-l0, y0), (l0, y0)], [(-l1, y0 + v), (l1, y0 + v)]]))
            if y0 < 4:
                grid(s, "hood", "sootbrick", Q - m * .10, np.broadcast_to(-m, Q.shape), np.array([[(-l0, y0), (l0, y0)], [(-l1, y0 + v), (l1, y0 + v)]]))
    block(s, "hood", "blackiron", (-1.52, 1.52), (1.93, 2.07), (z, z + 1.02), .01, under=True)
    for x in (-1.40, 1.40):
        block(s, "hood", "blackiron", (x - .05, x + .05), (.24, 1.94), (z + .88, z + .98), .008)
    for i, x in enumerate((-1.42, -1.16, 1.18, 1.44)):
        pot(s, (x * 1.06, 0, z + 1.60 + .06 * (i % 2)), .10 + .012 * (i % 3), .24 + .02 * i)
    tongs(s, (.50, .285, z + 1.16), (.0, .0, -1), (1, 0, 0), .85, open_=.16)
    L.append(("holes", (0, .16, z + 1.12), .75))
    L.append(("inner", (-1.0, 1.0, z + .62), 26))
    L.append(("inner", (1.0, 1.0, z + .62), 26))


def pot(s, at, r, h, glow=False, n=28):
    """Clay crucible."""
    pr = [(r * .72, 0), (r * .95, h * .3), (r, h * .55), (r * .90, h * .9), (r * .93, h), (r * .80, h), (r * .78, h * .86)]
    turned(s, "crucible", "clay" if not glow else "incandescent", pr if not glow else pr[2:], at, n)
    disc(s, "crucible", "molten" if glow else "charcoal", np.array(at) + [0, h * .87, 0], (0, 1, 0), r * .80, n)


def raise_(s, L):
    fire = hearth(s, 1.7, 1.0, .78, BACK + .05, flue=.17)
    # one sheet, five steps: disc, dish, bowl, pot, finished water pot
    bench(s, -1.62, -.42, -.42, .38, .62)
    two = lambda pr, t=.0022: [(r, y) for r, y in pr] + [(max(r - t, 0), y + (t if r < .6 * max(q for q, _ in pr) else 0)) for r, y in pr[::-1]]  # outside, over the edge, inside
    for i, (pr, at) in enumerate([([(0, 0), (.10, .001), (.21, .0)], (-1.36, .6205, .10)), ([(0, 0), (.09, .004), (.16, .018), (.205, .047)], (-.92, .6205, -.18)), ([(0, 0), (.10, .010), (.158, .045), (.185, .102)], (-.72, .6205, .19))]):
        vessel(s, "raising", "beaten", two(pr), at, i, dents=.6)
    big = lambda k: [(0, 0), (.095 * k, .003), (.155 * k, .030), (.200 * k, .085), (.215 * k, .145), (.200 * k, .205), (.155 * k, .255), (.108 * k, .285), (.092 * k, .305), (.095 * k, .330), (.128 * k, .360), (.137 * k, .366), (.137 * k, .371), (.126 * k, .370), (.092 * k, .335), (.086 * k, .305), (.12 * k, .275)]
    vessel(s, "raising", "beaten", two([(0, 0), (.09, .003), (.150, .035), (.180, .095), (.185, .145), (.168, .215), (.157, .235)]), (-.05, 0, .75), 11)
    vessel(s, "raising", "beaten", big(1.05), (1.38, 0, .55), 12)
    vessel(s, "raising", "beaten", big(.72), (1.02, 0, .86), 13)
    # stake in its stump, a pot half raised on it
    log(s, "stump", (.42, 0, 0), .265, .52, 3, hoops=(.40,))
    tube(s, "stake", "handiron", np.array([(.42, .50, 0), (.42, .78, 0), (.44, .90, 0), (.52, .985, 0), (.68, 1.00, 0)]), np.array([.026, .024, .026, .03, .036]), 8, up=(0, 0, 1))
    spun(s, "stake", "steel", [(.036, 0), (.048, .02), (.046, .045), (.03, .062), (0, .067)], (.665, 1.0, 0), (1, 0, 0), 20)
    vessel(s, "raising", "beaten", [(0, .008), (.055, .005), (.10, -.006), (.145, -.040), (.166, -.085), (.170, -.125), (.157, -.17), (.153, -.171), (.153, -.168), (.166, -.125), (.162, -.087), (.141, -.044), (.097, -.010), (0, .004)][::-1], (.74, 1.01, 0), 14, tilt=(1, .05, 0))
    hammer(s, (.15, .53, .10), (.2, 0, .95), (0, 1, 0), .34, .15, 1.0, kind=1)
    hammer(s, (-1.45, .632, -.28), (1, 0, -.12), (0, 1, 0), .30, .16, 1.0, kind=2)
    basin(s, 1.45, -1.35, .5, 1.0, .5)
    L.append(("forge", fire, .75))


def shelves(s, ys, w=1.3, skin="darkwood"):
    z = BACK - .19
    for y in ys:
        block(s, "shelf", skin, (-w, w), (y - .035, y), (z, z + .36), .006, under=True)
        for x in (-w + .2, 0, w - .2):
            rod(s, "shelf", "blackiron", (x, y - .26, z + .02), (x, y - .04, z + .30), .011, 5)
    return z + .19


def cushion(s, at, a, b, h):
    """A seat of hide stuffed with straw: fat in the middle, pressed in where one sat, a seam all round."""
    g, t = np.linspace(0, 2 * np.pi, 41), np.linspace(-1, 1, 11) * np.pi / 2
    pw = lambda v, p: np.sign(v) * np.abs(v) ** p
    G, T = np.meshgrid(g, t)
    x, z, y = pw(np.cos(T), .55) * pw(np.cos(G), .55) * a, pw(np.cos(T), .55) * pw(np.sin(G), .55) * b, pw(np.sin(T), .75) * h / 2
    P = np.stack([x, y, z], -1)
    f = lumps(P, 77, ((.24, 1.0), (.09, .6)))
    P[..., 1] += .010 * f * np.cos(T) ** .3 - .030 * np.clip(np.sin(T), 0, 1) * np.exp(-((x / a) ** 2 + (z / b) ** 2) * 2.2)
    P[..., 1] = np.maximum(P[..., 1] + h / 2, .002)
    P[:, -1] = P[:, 0]
    N = unit(np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)) + 1e-12)
    N *= np.where((N * (P - [0, h / 2, 0])).sum(-1) < 0, -1, 1)[..., None]
    N[0], N[-1] = [0, -1, 0], [0, 1, 0]
    N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
    P = P + np.asarray(at, float)
    up = np.sin(T) > .35
    flat_ = P[..., [0, 2]]
    way = np.concatenate([np.zeros((1, 41)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), axis=0)])
    round_ = np.stack([np.repeat(np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[5], axis=0), axis=1))][None], 11, 0), way], -1)
    grid(s, "seat", "leather", P[:9], N[:9], round_[:9])
    grid(s, "seat", "leather", P[8:], N[8:], flat_[8:])
    tube(s, "seat", "leather", P[5] * [1, 0, 1] + [0, float(P[5, :, 1].mean()), 0], .006, 5)


def chase(s, L):
    # low bench with the bowl of pitch, a plate set in it, punches in rows
    bench(s, -.95, .95, -.35, .42, .56)
    turned(s, "pitch", "leather", [(.13, .56), (.17, .575), (.155, .60), (.10, .60)], (0, 0, .02), 40)
    spun(s, "pitch", "blackiron", [(0, -.150), (.08, -.135), (.15, -.075), (.178, 0), (.172, .004), (.165, 0)], (0, .735, .02), (0, .96, .28), 48)
    c, w = np.array([0, .736, .021]), unit(np.array([0, .96, .28]))
    spun(s, "pitch", "charcoal", [(.166, -.004), (.10, .010), (0, .012)], c, w, 48)
    # the plate: a lotus of eight leaves pushed up from behind
    rr, g = np.linspace(0, .118, 12), np.linspace(0, 2 * np.pi, 65)
    R, G = np.meshgrid(rr, g, indexing="ij")
    pet = np.clip(1 - np.abs(((G / (2 * np.pi) * 8) % 1) - .5) * 2 / np.maximum(.05, np.sin(np.clip((R - .030) / .070, 0, 1) * np.pi) ** .7), 0, 1)
    h = .013 * np.sqrt(pet) * ((R > .03) & (R < .10)) + .012 * np.sqrt(np.clip(1 - (R / .024) ** 2, 0, 1)) + .014
    u = unit(np.cross([0, 0, 1.0], w)) if abs(w[2]) < .9 else np.array([1., 0, 0])
    v = np.cross(w, u)
    P = c + (R * np.cos(G))[..., None] * u + (R * np.sin(G))[..., None] * v + h[..., None] * w
    from solid import normals
    N = normals(P)
    N *= np.sign((N @ w).mean())
    grid(s, "plate", "silver", P, N, np.stack([R * np.cos(G), R * np.sin(G)], -1))
    for i in range(16):
        x = -.78 + .035 * i
        rod(s, "punch", "steel" if i % 3 else "handiron", (x, .57, .16 + .01 * (i % 2)), (x + .004, .57 + .0, .16 + .115), .0055, 5, ends=True)
    for i in range(7):
        a = i * .9
        rod(s, "punch", "steel", (.55 + .03 * math.cos(a), .56, -.05 + .03 * math.sin(a)), (.55 + .05 * math.cos(a), .70, -.05 + .05 * math.sin(a)), .005, 5, ends=True)
    turned(s, "punch", "clay", [(.045, .56), (.055, .60), (.05, .66), (.046, .66)], (.55, 0, -.05), 32)
    hammer(s, (.30, .575, .30), (.55, 0, -.45), (0, 1, 0), .22, .07, .8)
    cushion(s, (0, 0, .94), .36, .23, .15)
    # shelves of plates, dishes and pitch bowls
    z = shelves(s, (1.35, 2.05, 2.75))
    rng = np.random.default_rng(14)
    for j, y in enumerate((1.35, 2.05, 2.75)):
        for i in range(6):
            x = -1.08 + .43 * i + rng.uniform(-.04, .04)
            k = (i + 2 * j) % 5
            sk = ("copper", "brass", "blackiron", "silver", "bronze")[(i * 2 + j) % 5]
            r = rng.uniform(.10, .15)
            if k in (0, 3):
                spun(s, "ware", sk, [(0, .012), (r * .55, .010), (r * .62, .022), (r * .9, .030), (r, .038), (r, .044), (r * .9, .036)], (x, y + r * .98, z - .10), (0, .22, 1), 20)
            elif k == 1:
                turned(s, "ware", sk, [(r * .5, y), (r * .85, y + .05), (r, y + .11), (r * .97, y + .115), (r * .8, y + .055)], (x, 0, z), 18)
            elif k == 2:
                turned(s, "ware", sk, [(r * .45, y), (r * .5, y + .02), (r * .3, y + .05), (r * .75, y + .11), (r * .8, y + .19), (r * .45, y + .25), (r * .4, y + .29), (r * .58, y + .32), (r * .5, y + .32)], (x, 0, z), 18)
            else:
                spun(s, "ware", "blackiron", [(0, -.10), (r * .6, -.085), (r, 0), (r * .92, 0)], (x, y + .10, z), (0, 1, .25), 18)
    L.append(("lamp", (.75, 1.55, -.10), .5))


def thread(s, L):
    # a round pit hearth in the floor's sand, and the oven of the moulds at the wall
    C = (-.85, 0, .15)
    turned(s, "pithearth", "clay", [(.52, 0), (.50, .10), (.44, .16), (.37, .16), (.33, .08), (.33, .02)], C, 48)
    disc(s, "pithearth", "ember", (C[0], .045, C[2]), (0, 1, 0), .345, 22)
    H = Heap(41)
    for i in range(16):
        g, r = H.rng.uniform(0, 6.28), H.rng.uniform(.05, .27)
        H.stick((C[0] + r * math.cos(g), .085, C[2] + r * math.sin(g)), [H.rng.normal(), H.rng.normal(0, .3), H.rng.normal()], .030, .17)
    H.give(s, "coals", "charcoal")
    for i, (x, z, r) in enumerate(((-.95, .08, .085), (-.72, .26, .075))):
        turned(s, "threadmould", "clay", [(r * .6, .06), (r, .12), (r * 1.05, .20), (r * .8, .29), (r * .42, .33), (r * .5, .37), (r * .3, .37)], (x, 0, z), 32)
    # low table: clay core, core half wound with wax thread, core wound, the cast in brass
    bench(s, .10, 1.55, -.35, .35, .50)
    y = .50
    core = lambda r, h: [(r * .55, 0), (r * .92, h * .14), (r, h * .34), (r * .88, h * .58), (r * .55, h * .78), (r * .36, h * .86), (r * .42, h), (0, h)]
    at = [(.30, y, 0), (.66, y, .06), (1.02, y, -.02), (1.36, y, .04)]
    r, h = .095, .27
    pr = np.array(core(r, h))
    for i, a in enumerate(at):
        turned(s, "threadcore", "clay" if i < 3 else "brass", core(r, h) if i < 2 else [(q * .99, w) for q, w in core(r, h)], a, 32)
        if i in (1, 2, 3):
            top = .52 if i == 1 else .84
            n = int(top * h / .0088)
            t = np.linspace(0, n * 2 * np.pi, n * 11 + 1)
            yy = .006 + t / (2 * np.pi) * .0088
            rr = np.interp(yy, pr[:, 1], pr[:, 0]) + .0028
            tube(s, "wax" if i < 3 else "thread", "wax" if i < 3 else "brass", np.stack([a[0] + rr * np.sin(t), a[1] + yy, a[2] - rr * np.cos(t)], 1), .0042, 3, up=(0, 1, 0))
            if i > 1:
                for k in range(8):
                    g = k * math.pi / 4
                    p = np.array(a) + [(r + .010) * math.sin(g), h * .34, -(r + .010) * math.cos(g)]
                    t = np.linspace(0, 4 * np.pi, 22)
                    q = np.linspace(.022, .004, 22)
                    e = np.array([math.cos(g), 0, math.sin(g)])
                    tube(s, "wax" if i < 3 else "thread", "wax" if i < 3 else "brass", p + (q * np.cos(t))[:, None] * e + (q * np.sin(t))[:, None] * np.array([0, 1, 0]), .0035, 3, up=(math.sin(g), 0, -math.cos(g)))
    t = np.linspace(0, 8 * np.pi, 80)
    q = np.linspace(.02, .075, 80)
    tube(s, "wax", "wax", np.stack([1.20 + q * np.cos(t), np.full(80, y + .006), .24 + q * np.sin(t)], 1), .0045, 3, up=(0, 1, 0))
    block(s, "wax", "wax", (.18, .34), (y, y + .05), (.18, .29), .012, turn=12)
    bellows_hand(s, (-1.55, 0, .45))
    # oven
    z = BACK + .05
    P0 = [(1.15 * math.cos(g), 1.75 * math.sin(g)) for g in np.linspace(0, math.pi, 17)]
    P = np.array([[(x, yy, z + d) for x, yy in P0] for d in (0, .85)])
    N = np.stack([unit(np.array([[x / 1.15 ** 2, yy / 1.75 ** 2, 0] for x, yy in P0]))] * 2)
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.array(P0), axis=0), axis=1))]
    grid(s, "oven", "brickb", P, N, np.stack([np.stack([l, 0 * l], 1), np.stack([l, 0 * l + .85], 1)]))
    X = np.linspace(-1.15, 1.15, 25)
    top = 1.75 * np.sqrt(np.maximum(0, 1 - (X / 1.15) ** 2))
    door = lambda x: np.where(np.abs(x) < .36, .50 + .62 * np.sqrt(np.maximum(0, 1 - (x / .36) ** 2)), 0)
    F = z + .85
    arc = np.linspace(math.pi, 0, 19)
    X = np.array(sorted({*[v for v in X.round(4) if abs(v) > .37], *(.36 * np.cos(arc)).round(5)}))
    top = 1.75 * np.sqrt(np.maximum(0, 1 - (X / 1.15) ** 2))
    inn = np.abs(X) <= .3601
    for sel, lo in ((X <= -.3599, 0 * X), (X >= .3599, 0 * X), (inn, .50 + .62 * np.sqrt(np.maximum(0, 1 - (X / .36) ** 2)))):
        x, a, b = X[sel], lo[sel], np.maximum(top[sel], lo[sel])
        P = np.stack([np.stack([x, a, 0 * x + F], 1), np.stack([x, b, 0 * x + F], 1)])
        grid(s, "oven", "brickb", P, np.broadcast_to([0., 0, 1], P.shape), P[..., :2])
    x = X[inn]
    P = np.stack([np.stack([x, 0 * x, 0 * x + F], 1), np.stack([x, 0 * x + .42, 0 * x + F], 1)])
    grid(s, "oven", "brickb", P, np.broadcast_to([0., 0, 1], P.shape), P[..., :2])
    plane(s, "oven", "slagged", (-.36, .42, F), (.72, 0, 0), (0, 0, -.5))
    a = np.concatenate([[(-.36, .42)], [(.36 * math.cos(g), .50 + .62 * math.sin(g)) for g in arc], [(.36, .42)]])
    P = np.stack([np.column_stack([a, np.full(len(a), F)]), np.column_stack([a, np.full(len(a), F - .5)])])
    c = np.array([0, .7])
    m = np.column_stack([unit(c - a), 0 * a[:, 0]])
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]
    grid(s, "oven", "slagged", P, np.stack([m, m]), np.stack([np.stack([l, 0 * l], 1), np.stack([l, 0 * l + .5], 1)]))
    # a ring of yellow brick round the mouth, a hand proud of the red
    ring = lambda k: np.array([((.36 + k) * math.cos(g), .50 + (.62 + k) * math.sin(g)) for g in arc])
    A, B = ring(0), ring(.115)
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff((A + B) / 2, axis=0), axis=1))]
    at = lambda p, d: np.column_stack([p, np.full(len(p), F + d)])
    grid(s, "oven", "firebrick", np.stack([at(A, .022), at(B, .022)]), np.broadcast_to([0., 0, 1], (2, len(arc), 3)), np.stack([np.stack([0 * l, l], 1), np.stack([0 * l + .115, l], 1)]))
    for p, sg in ((A, -1), (B, 1)):
        m = np.column_stack([unit(p - [0, .50]) * sg, 0 * l])
        grid(s, "oven", "firebrick", np.stack([at(p, 0), at(p, .022)]), np.stack([m, m]), np.stack([np.stack([0 * l, l], 1), np.stack([0 * l + .022, l], 1)]))
    plane(s, "oven", "ember", (-.36, .46, F - .10), (.72, 0, 0), (0, .10, -.40))
    mouth(s, "oven", (-.4, .42, F - .47), (.8, 0, 0), (0, .74, 0))
    for i in range(3):
        turned(s, "threadmould", "clay", [(.05, .50), (.075, .56), (.07, .64), (.03, .70), (.036, .73), (.02, .73)], (-.20 + .2 * i, 0, F - .22 - .05 * (i % 2)), 10)
    for i, x in enumerate((-1.45, -1.30, 1.36, 1.52)):
        turned(s, "threadmould", "clay", [(.07, 0), (.10, .08), (.09, .19), (.04, .27), (.05, .31), (.03, .31)], (x, 0, z + .75 + .2 * (i % 2)), 12)
    for i, (x, z, h) in enumerate(((-.31, -.16, .30), (-.10, -.13, .24), (.10, -.30, .42), (.30, -.17, .34), (-.21, -.36, .46), (.02, -.09, .20))):
        lick(s, "oven", x, .47, F + z, .17, h, i)
    L.append(("inner", (0, .74, F - .07), 5))
    L.append(("oven", (0, .85, F + .12), .8))
    L.append(("pit", (C[0], .22, C[2]), .28))


def bellows_hand(s, at, turn=60):
    """A goatskin bag with a clay nozzle, worked with one hand."""
    q = Parts()
    t = np.linspace(0, 1, 9)
    r = .17 * np.sin(np.pi * np.clip(t * .93 + .05, 0, 1)) ** .6
    g = np.linspace(0, 2 * np.pi, 13)
    P = np.stack([np.stack([np.full(13, -.32 + .64 * a), .165 + b * np.sin(g) * .85 * (1 + .1 * np.sin(5 * a)), b * np.cos(g)], 1) for a, b in zip(t, np.maximum(r, .02))])
    from solid import normals
    N = normals(P)
    N *= np.sign((N * (P - [0, .165, 0])).sum(2).mean())
    grid(q, "bellows", "leather", P, N, np.stack([np.repeat((g * .13)[None], 9, 0), np.repeat((t * .64)[:, None], 13, 1)], -1))
    spun(q, "bellows", "clay", [(.035, 0), (.028, .05), (.018, .30), (.026, .32), (.01, .32)], (.30, .15, 0), (1, -.28, 0), 10)
    for z in (-.05, .05):
        rod(q, "bellows", "wood", (-.36, .17 + z * .2, -.13), (-.36, .17 + z * .2, .13), .011, 6, ends=True)
    merge(s, q, at, turn)


def silver(s, L):
    bench(s, -1.15, 1.15, -.38, .38, .74)
    y = .74
    # the pot being inlaid, on a turning post
    turned(s, "bidri", "wood", [(.07, y), (.085, y + .02), (.05, y + .05), (.06, y + .10), (0, y + .10)], (0, 0, 0), 32)
    pr = [(.045, 0), (.10, .035), (.135, .10), (.13, .17), (.075, .235), (.05, .26), (.052, .33), (.078, .355), (.07, .356)]
    turned(s, "bidri", "black", [(r, y + .10 + v) for r, v in pr], (0, 0, 0), 40)
    R = np.array(pr)
    for k in range(10):
        a = k * 2 * math.pi / 10
        t = np.linspace(0, 2 * np.pi, 17)
        v = .105 + .052 * np.sin(t)
        da = (.26 * np.cos(t) * (1 - .25 * np.sin(t))) * (.115 / np.interp(v, R[:, 1], R[:, 0]))
        rr = np.interp(v, R[:, 1], R[:, 0]) + .0012
        p = np.stack([rr * np.sin(a + da), y + .10 + v, -rr * np.cos(a + da)], 1)
        tube(s, "bidri", "silver", p, .0022, 3, up=np.stack([np.sin(a + da), 0 * da, -np.cos(a + da)], 1), closed=True)
    for v in (.036, .172, .185, .255, .335):
        rr = float(np.interp(v, R[:, 1], R[:, 0])) + .0008
        hoop(s, "bidri", "silver", (0, y + .10 + v, 0), rr, .0022, 40, 3)
    # wire, chisels, a dish of soil, pieces waiting
    t = np.linspace(0, 10 * np.pi, 110)
    tube(s, "wire", "silver", np.stack([-.62 + .07 * np.cos(t), y + .006 + .012 * t / t[-1], .10 + .07 * np.sin(t)], 1), .0022, 3, up=(0, 1, 0))
    for i in range(9):
        rod(s, "punch", "steel", (.36 + .032 * i, y + .008, .05), (.375 + .032 * i, y + .008, .19), .0048, 5, ends=True)
    hammer(s, (.75, y + .012, .26), (-.4, 0, .05), (0, 1, 0), .20, .07, .75)
    turned(s, "soil", "clay", [(.10, y), (.15, y + .035), (.155, y + .05), (.145, y + .05), (.13, y + .035)], (.82, 0, -.12), 40)
    disc(s, "soil", "loam", (.82, y + .036, -.12), (0, 1, 0), .135, 16)
    turned(s, "bidri", "black", [(0, y + .012), (.11, y + .010), (.135, y + .022), (.133, y + .026), (.11, y + .015)], (-.28, 0, .22), 48)
    block(s, "bidri", "black", (-.98, -.80), (y, y + .07), (-.22, -.10), .006, turn=14)
    bench(s, -.35, .35, .72, 1.02, .42, shelf=False)
    # shelves: black ware, all shapes
    z = shelves(s, (1.30, 1.95, 2.60))
    rng = np.random.default_rng(16)
    forms = [[(.05, 0), (.09, .05), (.10, .12), (.06, .19), (.04, .22), (.06, .26), (.05, .26)], [(.08, 0), (.085, .02), (.05, .05), (.045, .16), (.07, .20), (.065, .20)], [(.07, 0), (.12, .03), (.14, .07), (.135, .07), (.11, .035)], [(.09, 0), (.09, .11), (.095, .115), (.05, .15), (.015, .17), (.02, .19), (0, .20)], [(.06, 0), (.075, .10), (.05, .20), (.025, .24), (.025, .33), (.04, .345), (.03, .345)]]
    for j, yy in enumerate((1.30, 1.95, 2.60)):
        for i in range(7):
            x = -1.12 + .37 * i + rng.uniform(-.03, .03)
            f = forms[(i * 2 + j * 3) % 5]
            k = rng.uniform(.9, 1.2)
            turned(s, "ware", "black", [(r * k, yy + v * k) for r, v in f], (x, 0, z), 16)
            for v in (.35, .62):
                h = f[-2][1] * v
                r = float(np.interp(h, [q[1] for q in f[:-1]], [q[0] for q in f[:-1]]))
                if (i + j) % 4:
                    hoop(s, "ware", "silver", (x, yy + h * k, z), r * k + .0006, .0028, 16, 3)
    L.append(("lamp", (-.75, 1.72, -.05), .55))


def wire(s, L):
    # draw bench: a long bed, the plate with its holes, a wheel and strap that pull the wire
    bench(s, -1.65, 1.55, -.24, .24, .70, leg=.11, shelf=False)
    y = .70
    for x in (-.72, -.62):
        block(s, "drawbench", "darkwood", (x - .035, x + .035), (y, y + .30), (-.17, .17), .008)
    block(s, "drawbench", "steel", (-.695, -.645), (y + .02, y + .27), (-.13, .13), .004)
    for i in range(7):
        disc(s, "drawbench", "charcoal", (-.6445 if False else -.584, y + .16, -.09 + .03 * i), (1, 0, 0), .010 - .001 * i, 8)
    hub = np.array([1.18, y + .42, 0])
    for z in (-.17, .17):
        block(s, "drawbench", "darkwood", (1.08, 1.28), (y, y + .56), (z - .035, z + .035), .008)
    spun(s, "drawbench", "wood", [(0, -.135), (.10, -.13), (.10, .13), (0, .135)], hub, (0, 0, 1), 16)
    spun(s, "drawbench", "handiron", [(0, -.36), (.018, -.36), (.018, .36), (0, .36)], hub, (0, 0, 1), 8)
    for k in range(4):
        a = k * math.pi / 2 + .4
        rod(s, "drawbench", "wood", hub + [0, 0, .33], hub + [.62 * math.cos(a), .62 * math.sin(a), .33], (.022, .017), 6, ends=True)
    block(s, "drawbench", "leather", (.18, 1.18), (y + .515, y + .523), (-.03, .03), .001, under=True)
    tongs(s, (.18, y + .50, 0), (-1, -.42, 0), (0, 0, 1), .42, "handiron", .05)
    rod(s, "wire", "copper", (-.2, y + .325, 0), (-.60, y + .16, 0), .0035, 5)
    rod(s, "wire", "copper", (-.75, y + .16, 0), (-1.38, y + .10, .02), .0045, 5)

    def coil(c, R, r, n, sk, axis=(0, 1, 0), seed=0):
        rng = np.random.default_rng(seed)
        w = unit(np.asarray(axis, float))
        u = unit(np.cross(w, [0, 0, 1] if abs(w[2]) < .9 else [1, 0, 0]))
        v = np.cross(w, u)
        t = np.linspace(0, 2 * np.pi * n, n * 18 + 1)
        a = R + .10 * R * np.sin(t * .37 + seed) + r * 1.5 * np.sin(t * .81)
        b = r * 3 * np.sin(t * .23 + seed) + r * 2 * np.sin(t * 1.3)
        tube(s, "wire", sk, np.asarray(c, float) + (a * np.cos(t))[:, None] * u + (a * np.sin(t))[:, None] * v + b[:, None] * w, r, 4, up=w)
    coil((-1.42, y + .035, 0), .15, .0055, 6, "copper", seed=1)
    # annealing oven with an open mouth
    z = BACK + .05
    X = .92
    block(s, "muffle", "brickb", (-X, X), (0, .62), (z, z + 1.0), .02)
    q = np.array([(X * math.cos(g), .62 + .62 * math.sin(g)) for g in np.linspace(0, math.pi, 15)])
    P = np.array([[(a, b, z + d) for a, b in q] for d in (0, 1.0)])
    n = np.column_stack([unit(q - [0, .62]), 0 * q[:, 0]])
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    grid(s, "muffle", "brickb", P, np.stack([n, n]), np.stack([np.stack([l, 0 * l], 1), np.stack([l, 0 * l + 1], 1)]))
    m = np.array([(.40 * math.cos(g), .66 + .34 * math.sin(g)) for g in np.linspace(0, math.pi, 15)])
    F = z + 1.0
    P = np.array([[(a, b, F) for a, b in m], [(a, b, F) for a, b in q]])
    grid(s, "muffle", "brickb", P, np.broadcast_to([0., 0, 1], P.shape), P[..., :2])
    for k in (-1, 1):
        P = np.array([[(k * .40, .60, F), (k * X, .60, F)], [(k * .40, .66, F), (k * X, .62, F)]])
        grid(s, "muffle", "brickb", P, np.broadcast_to([0., 0, 1], P.shape), P[..., :2])
    P = np.array([[(a, b, F) for a, b in m], [(a, b, F - .6) for a, b in m]])
    nn = np.column_stack([unit(np.array([0, .7]) - m), 0 * m[:, 0]])
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(m, axis=0), axis=1))]
    grid(s, "muffle", "slagged", P, np.stack([nn, nn]), np.stack([np.stack([l, 0 * l], 1), np.stack([l, 0 * l + .6], 1)]))
    plane(s, "muffle", "ember", (-.4, .63, F), (.8, 0, 0), (0, .04, -.55))
    mouth(s, "muffle", (-.42, .61, F - .56), (.84, 0, 0), (0, .42, 0))
    coil((0, .70, F - .25), .16, .006, 4, "incandescent", seed=3)
    tube(s, "muffle", "ironpipe", np.array([(0, 1.15, z + .45), (0, 1.5, z + .45), (0, 7.55, z + .32)]), .13, 10, up=(0, 0, 1))
    for yy in (2.2, 3.7, 5.2, 6.7):
        zz = z + .45 - .13 * (yy - 1.5) / 6.05
        turned(s, "muffle", "blackiron", [(.13, yy), (.155, yy), (.155, yy + .05), (.13, yy + .05)], (0, 0, zz), 10)
    # coils on pegs, thick to thin, copper to silver to brass
    for i, (x, sk, R) in enumerate(((-1.30, "copper", .20), (-1.30, "brass", .15), (1.30, "silver", .13), (1.30, "copper", .18))):
        yy = 2.35 if i % 2 else 1.55
        rod(s, "wire", "blackiron", (x, yy + R - .01, BACK - .2), (x, yy + R + .03, BACK + .08), .012, 6, ends=True)
        coil((x, yy, BACK - .02), R, .0045 - .0007 * i, 9, sk, (0, 0, 1), i + 5)
    for i, (x, z, h) in enumerate(((-.30, -.16, .22), (-.02, -.20, .26), (.28, -.14, .20), (.14, -.42, .30), (-.16, -.44, .28))):
        lick(s, "muffle", x, .65, F + z, .15, h, i + 1)
    L.append(("inner", (0, .80, F - .07), 4))
    L.append(("muffle", (0, .95, F + .12), .7))


def coin(s, L):
    # post with the lower die, the upper one standing on a blank
    log(s, "coin", (0, 0, 0), .245, .62, 6, hoops=(.08, .50))
    block(s, "coin", "handiron", (-.07, .07), (.62, .69), (-.07, .07), .008, taper=.2)
    turned(s, "coin", "steel", [(.032, .69), (.030, .725), (0, .726)], (0, 0, 0), 14)
    turned(s, "coin", "silver", [(.020, .726), (.020, .729), (0, .729)], (0, 0, 0), 14)
    turned(s, "coin", "handiron", [(.020, .7295), (.026, .75), (.027, .83), (.033, .85), (.030, .865), (0, .868)], (0, 0, 0), 12)
    hammer(s, (.44, .63, .12), (-.95, .0, .12), (0, 1, 0), .30, .13, 1.2)
    bench(s, -1.55, -.45, -.36, .36, .72)
    bench(s, .55, 1.50, -.36, .36, .72)
    H = [(-1.30, "copper"), (-1.0, "silver"), (-.70, "brass")]
    rng = np.random.default_rng(9)
    for x, sk in H:
        turned(s, "coin", "wood", [(.10, .72), (.115, .75), (.108, .75), (.095, .728), (0, .728)], (x, 0, -.10), 40)
        for i in range(11):
            r, g = .07 * math.sqrt(rng.random()), rng.uniform(0, 6.28)
            c = (x + r * math.cos(g), .732 + .004 * (i % 4), -.10 + r * math.sin(g))
            spun(s, "coin", sk, [(.0145, 0), (.0145, .0025), (0, .0026)], c, unit(np.array([rng.normal(0, .15), 1, rng.normal(0, .15)])), 9)
    rod(s, "coin", "silver", (-1.35, .729, .18), (-.75, .729, .22), .009, 6, ends=True)
    # shears for the blanks
    for k in (-1, 1):
        tube(s, "coin", "handiron", np.array([(.75, .735, .05 + k * .015), (1.0, .735, .02 * k), (1.22, .735, .07 * k), (1.38, .735, .055 * k)]), np.array([.004, .012, .010, .012]), 6, up=(0, 1, 0))
    for i in range(5):
        turned(s, "coin", "handiron", [(.022, .72), (.022, .77 + .01 * i), (.018, .78 + .01 * i), (0, .781 + .01 * i)], (.70 + .09 * i, 0, -.2), 10)
    # the strong chest and the balance
    z = BACK - .10
    block(s, "chest", "darkwood", (-1.0, 1.0), (.08, .82), (z, z + .75), .02)
    block(s, "chest", "darkwood", (-1.03, 1.03), (.83, 1.0), (z, z + .79), .05)
    for x in (-.85, -.45, .0, .45, .85):
        block(s, "chest", "blackiron", (x - .04, x + .04), (.06, 1.008), (z, z + .80), .006)
    block(s, "chest", "handiron", (-.12, .12), (.62, .84), (z + .74, z + .815), .012)
    c = np.array([0, 2.75, z + .32])
    rod(s, "balance", "blackiron", c + [0, .06, -.32], c + [0, .06, .02], .014, 6, ends=True)
    rod(s, "balance", "brass", c + [-.72, .05, 0], c + [0, 0, 0], (.006, .013), 6)
    rod(s, "balance", "brass", c, c + [.72, -.05, 0], (.013, .006), 6)
    rod(s, "balance", "brass", c, c + [.0, .22, 0], (.008, .004), 5)
    for k in (-1, 1):
        e = c + [k * .72, -k * .05, 0]
        p = e + [0, -.85, 0]
        spun(s, "balance", "brass", [(0, -.030), (.10, -.022), (.17, .010), (.172, .013), (.10, -.017), (0, -.026)], p, (0, 1, 0), 24)
        for j in range(3):
            g = j * 2.094 + .3
            rod(s, "balance", "blackiron", e, p + [.17 * math.cos(g), .012, .17 * math.sin(g)], .003, 4)
    for i in range(6):
        turned(s, "balance", "brass", [(.020 + .005 * i, 0), (.022 + .005 * i, .02 + .006 * i), (.010, .025 + .007 * i), (.014, .04 + .008 * i), (0, .045 + .008 * i)], (-.62 + .22 * i, 1.0, z + .35), 10)
    L.append(("lamp", (.95, 1.50, -.2), .5))


WORK = {"strike": strike, "pour": pour, "raise": raise_, "chase": chase, "lay the thread": thread, "let in the silver": silver, "draw the wire": wire, "strike the coin": coin}


# ------------------------------------------------------------------ between the places: what hands wear and hold

def rack(s, y=2.55, w=1.18):
    z = BACK - .20
    block(s, "rack", "blackiron", (-w, w), (y, y + .05), (z + .06, z + .075), .003, under=True)
    for x in (-w + .1, 0, w - .1):
        rod(s, "rack", "blackiron", (x, y + .025, z), (x, y + .025, z + .07), .012, 5)
    return z + .10


def tools_on(s, seed):
    z = rack(s)
    rng = np.random.default_rng(seed)
    n = 9
    for i in range(n):
        x = -1.05 + 2.1 * i / (n - 1)
        rod(s, "rack", "blackiron", (x, 2.55, z - .03), (x, 2.575, z + .035), .006, 4)
        k = (i + seed) % 4
        if k in (0, 2):
            tongs(s, (x, 2.54, z), (rng.uniform(-.03, .03), -1, 0), (1, 0, 0), rng.uniform(.55, .95), open_=rng.uniform(.07, .13))
        elif k == 1:
            hammer(s, (x, 2.02 - rng.uniform(0, .25), z), (0, 1, 0), (1, 0, 0), .52, rng.uniform(.13, .19), rng.uniform(1.1, 1.6), kind=int(rng.integers(0, 2)))
        else:
            rod(s, "tools", "handiron", (x, 2.56, z), (x + .01, 1.45, z + .01), .009, 6)
            if seed % 2:
                disc(s, "tools", "handiron", (x + .01, 1.42, z + .012), (0, 0, 1), .055, 18)
                disc(s, "tools", "handiron", (x + .01, 1.42, z + .008), (0, 0, -1), .055, 18)
            else:
                hoop(s, "tools", "handiron", (x + .01, 1.40, z + .01), .05, .007, 10, 4, axis=(0, 0, 1))


def apron(s, x, z, y=2.5, seed=0):
    """Leather apron on a peg: neck strap, bib, folds that fall from the shoulders, a pocket, a hem worn uneven."""
    from solid import normals
    rng = np.random.default_rng(seed)
    n, m = 19, 13
    u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(0, 1, m))
    long = 1.05 + .022 * np.sin(u * 3 + seed) + .008 * np.sin(u * 9 + 2 * seed)
    w = np.interp(v, [0, .06, .24, .34, .42, 1], [.115, .125, .135, .19, .26, .30])
    sag = .05 * (1 - u ** 2) * np.exp(-v * 9)
    X = x + u * w + .02 * v * math.sin(seed)
    Y = y - .16 - v * long - sag
    fold = np.sin(u * 8.5 + .8 * np.sin(v * 3) + seed)
    Z = z + .035 + .028 * fold * np.clip(v * 1.6, 0, 1) + .05 * (1 - u ** 2) * (1 - .5 * v) + .01 * np.sin(v * 9 + seed)
    P = np.stack([X, Y, Z], -1)
    N = normals(P)
    N *= np.sign(N[..., 2].mean())
    grid(s, "worn", "leather", P, N, np.stack([u * w, -v * long], -1))
    k = [4, 5, 8, 11, 13]
    Q = P[5:9][:, 5:14] + [0, 0, .012]
    grid(s, "worn", "leather", Q, N[5:9][:, 5:14], np.stack([(u * w)[5:9][:, 5:14] + .3, -(v * long)[5:9][:, 5:14] + .2], -1))
    top = np.array([[x - .105, y - .17, z + .05], [x - .075, y - .06, z + .045], [x - .02, y + .012, z + .02], [x + .02, y + .012, z + .02], [x + .075, y - .06, z + .045], [x + .105, y - .17, z + .05]])
    tube(s, "worn", "leather", top, np.full(6, .008), 4, up=(0, 0, 1))
    for k in (-1, 1):
        c = np.array([x + k * .26, y - .60, z + .05])
        tube(s, "worn", "leather", np.array([c, c + [k * .02, -.18, .02], c + [k * .005, -.40, .015], c + [k * .03, -.56, .02]]), np.array([.006, .006, .005, .004]), 4, up=(0, 0, 1))


def glove(s, at, side=1, k=1.0):
    at = np.asarray(at, float)
    H = lambda c, r, h, n=8: spun(s, "worn", "leather", c, h[0], h[1], n)
    H([(.055 * k, 0), (.062 * k, .015), (.050 * k, .12 * k), (.046 * k, .17 * k), (.052 * k, .22 * k), (.040 * k, .27 * k), (0, .275 * k)], 0, (at, (0, -1, .12)))
    for i in range(4):
        b = at + [(-.033 + .022 * i) * k, -.255 * k, .03 * k]
        rod(s, "worn", "leather", b, b + [(-.004 + .003 * i) * k, -(.075 + .012 * (1.5 - abs(i - 1.5))) * k, .018 * k], (.0125 * k, .009 * k), 5, ends=True)
    b = at + [side * .042 * k, -.17 * k, .02 * k]
    rod(s, "worn", "leather", b, b + [side * .030 * k, -.075 * k, .02 * k], (.014 * k, .010 * k), 5, ends=True)


def worn(s):
    z = rack(s)
    apron(s, -.72, z, seed=1)
    apron(s, .55, z, y=2.52, seed=4)
    for x, sd in ((-.17, -1), (-.02, 1), (1.02, 1)):
        rod(s, "rack", "blackiron", (x, 2.55, z - .03), (x, 2.575, z + .035), .006, 4)
        glove(s, (x, 2.48, z + .04), sd, 1.05)
    block(s, "worn", "cloth", (-1.12, -.42), (.0, .16), (z + .25, z + .7), .05, turn=9)


def flasks(s, seed=0):
    """Moulding boxes, cope over drag, with patterns beside them."""
    z = BACK - .05
    rng = np.random.default_rng(seed)
    y = 0
    for i, (x, w, d, h) in enumerate(((-.70, .78, .60, .24), (-.70, .78, .60, .22), (.35, .66, .52, .20), (.38, .60, .50, .18), (.34, .62, .5, .18))):
        y0 = {0: 0, 1: .245, 2: 0, 3: .205, 4: .39}[i]
        t = rng.uniform(-5, 5)
        q = Parts()
        for x0, x1, z0, z1 in ((-w / 2, w / 2, -d / 2, -d / 2 + .04), (-w / 2, w / 2, d / 2 - .04, d / 2), (-w / 2, -w / 2 + .04, -d / 2 + .04, d / 2 - .04), (w / 2 - .04, w / 2, -d / 2 + .04, d / 2 - .04)):
            block(q, "flask", "darkwood", (x0, x1), (0, h), (z0, z1), .005)
        plane(q, "flask", "sand", (-w / 2 + .04, h - .012, d / 2 - .04), (w - .08, 0, 0), (0, 0, -d + .08))
        for k in (-1, 1):
            hoop(q, "flask", "handiron", (k * (w / 2 + .012), h * .55, 0), .06, .009, 10, 5, axis=(1, 0, 0), a=(90, 270) if False else (0, 360))
            block(q, "flask", "blackiron", (k * w / 2 - .012, k * w / 2 + .012), (.03, h - .03), (-.03, .03), .003)
        merge(s, q, (x, y0, z + .40), t)
    turned(s, "flask", "loam", [(.07, .435), (.055, .455), (.035, .457), (.02, .44)], (-.60, 0, z + .35), 12)


def crucibles(s):
    z = shelves(s, (1.45, 2.25))
    rng = np.random.default_rng(23)
    for y in (1.45, 2.25):
        for i in range(8):
            pot(s, (-1.10 + .315 * i + rng.uniform(-.02, .02), y, z + rng.uniform(-.03, .05)), rng.uniform(.075, .12), rng.uniform(.17, .30), n=16)


def ingots(s):
    """Cakes and bars of metal, stacked crosswise."""
    z = BACK + .30
    for j in range(5):
        for i in range(4 - j // 2):
            q = Parts()
            block(q, "ingot", ("copper", "copper", "bronze", "bronze", "brass")[j], (-.27, .27), (0, .075), (-.055, .055), .012, taper=.16)
            a = 90 * (j % 2)
            o = (-.19 + .135 * i + .06 * (j // 2))
            merge(s, q, (-.55 + (0 if a == 0 else o), .076 * j, z + (o if a == 0 else 0)), a + 2 * math.sin(i * 5 + j))
    for i, (x, zz, r) in enumerate(((.42, .05, .16), (.72, .22, .18), (.62, -.12, .15), (.55, .10, .15))):
        turned(s, "ingot", "copper" if i % 2 else "bronze", [(r * .8, 0), (r, .02), (r * .97, .045), (r * .6, .06), (0, .062)], (x, .0 if i < 3 else .062, z + zz), 16)
    basket(s, (1.12, 0, z + .1), .26, .30)


def basket(s, at, r, h):
    from solid import normals
    g = np.linspace(0, 2 * np.pi, 33)
    v = np.linspace(0, 1, 7)
    P = np.stack([np.stack([(r * (.78 + .22 * a) + .006 * np.cos(16 * g + np.pi * (i % 2))) * np.sin(g), np.full(33, h * a), -(r * (.78 + .22 * a)) * np.cos(g)], 1) for i, a in enumerate(v)]) + np.asarray(at)
    N = normals(P)
    N *= np.sign((N * (P - (np.asarray(at) + [0, h / 2, 0]))).sum(2).mean())
    T = np.stack([np.repeat((g * r)[None], 7, 0), np.repeat((v * h)[:, None], 33, 1)], -1)
    grid(s, "basket", "wood", P, N, T)
    hoop(s, "basket", "wood", np.asarray(at) + [0, h, 0], r, .014, 24, 5)
    H = Heap(int(r * 1000))
    for i in range(24):
        a, b = H.rng.uniform(0, 6.28), r * .8 * math.sqrt(H.rng.random())
        H.stick(np.asarray(at) + [b * math.cos(a), h * .95 + .05 * (1 - b / r), b * math.sin(a)], [H.rng.normal(), H.rng.normal(0, .35), H.rng.normal()], .025, .16)
    H.give(s, "basket", "coal")


def charcoal_heap(s):
    H = Heap(77)
    for i in range(150):
        a, b = H.rng.uniform(0, np.pi), 1.0 * math.sqrt(H.rng.random())
        y = .62 * (1 - b) + .03
        H.stick((b * 1.15 * math.cos(a), y, BACK + .15 + b * .85 * math.sin(a)), [H.rng.normal(), H.rng.normal(0, .5), H.rng.normal()], .045, .26)
    P = [(0, .60), (.35, .43), (.7, .22), (1.05, .02)]
    turned(s, "heap", "coal", P[::-1], (0, 0, BACK + .15), 24)
    H.give(s, "heap", "coal")
    hammerless = [(-.2, 0)]
    rod(s, "tools", "wood", (.75, .10, BACK + 1.15), (1.18, 1.35, BACK + .05), (.018, .016), 6, ends=True)
    basket(s, (-1.15, 0, BACK + .95), .24, .28)


BETWEEN = {30: ("tools", 1), 50: ("worn",), 70: ("ingots",), 110: ("crucibles",), 150: ("tools", 3)}
WEST = {210: ("tools", 2), 230: ("heap",), 290: ("crucibles",)}


def between(q, az, what):
    s = Parts()
    k = what[0]
    if k == "tools":
        tools_on(s, what[1])
        if az in (30, 90, 150):
            flasks(s, az)
    else:
        {"worn": worn, "ingots": ingots, "crucibles": crucibles, "heap": charcoal_heap, "flasks": flasks}[k](s)
        if k == "ingots":
            tools_on(s, 2)
        if k == "crucibles":
            basket(s, (-.7, 0, BACK + .25), .28, .30)
            basket(s, (.1, 0, BACK + .30), .24, .26)
    place(q, s, az, 18.6)


# ------------------------------------------------------------------ lamps

def wall_lamps(q, lights):
    """Oil lamps on iron arms at every other pier: they light the wall and what hangs on it."""
    for g in (5, 25, 65, 105, 145, 185, 215, 255, 295):
        s = Parts()
        z = .14  # the back plate touches the pier, whose face lies at r 21.66
        y = 2.95
        tube(s, "walllamp", "blackiron", np.array([(0, y - .32, z - .50), (0, y - .30, z - .25), (0, y - .20, z - .06), (0, y - .05, z)]), np.array([.016, .013, .011, .011]), 6, up=(1, 0, 0))
        block(s, "walllamp", "blackiron", (-.05, .05), (y - .46, y - .20), (z - .50, z - .475), .005)
        turned(s, "walllamp", "brass", [(.012, y - .06), (.055, y - .045), (.065, y - .015), (.05, y + .012), (.024, y + .02)], (0, 0, z), 12)
        turned(s, "walllamp", "lampglass", [(.024, y + .02), (.040, y + .075), (.030, y + .14), (.022, y + .17)], (0, 0, z), 10)
        to = place(q, s, g, 21.3)
        lights.append(dict(name="wall", kind="POINT", at=to((0, y + .09, z)), power=110 if g == 5 else 200, colour=(1, .74, .44), size=.05))


def under(z):
    from level import under as u
    return float(u(z)) + .02


def beds(q):
    """Under each machine a bed of cast plates in a stone frame, 12 cm high."""
    for m in MACHINES:
        s = Parts()
        r = m["r"] * .90
        a = np.linspace(0, 360, 9) + 22.5
        c = np.stack([np.sin(np.radians(a)), -np.cos(np.radians(a))], 1) * r / math.cos(math.pi / 8) * .98
        l = np.linalg.norm(c[1] - c[0])
        for i in range(8):
            p, w = c[i], c[i + 1]
            o = unit(np.array([(p + w)[0], (p + w)[1]]))
            P = np.array([[(p[0], 0, p[1]), (w[0], 0, w[1])], [(p[0], .112, p[1]), (w[0], .112, w[1])]])
            grid(s, "bed-of", "brickb", P, np.broadcast_to([o[0], 0, o[1]], P.shape), np.array([[(0, 0), (l, 0)], [(0, .112), (l, .112)]]))
            pi, wi = p * (1 - .16 / r), w * (1 - .16 / r)
            P = np.array([[(p[0], .112, p[1]), (w[0], .112, w[1])], [(pi[0], .12, pi[1]), (wi[0], .12, wi[1])]])
            grid(s, "bed-of", "brickb", P, np.broadcast_to([0., 1, 0], P.shape), np.array([[(0, 0), (l, 0)], [(.06, .16), (l - .06, .16)]]))
        ci = c * (1 - .16 / r)
        P = np.array([[(x, .12, z) for x, z in ci], [(0, .12, 0)] * 9])
        grid(s, "bed-of", "plate", P, np.broadcast_to([0., 1, 0], P.shape), np.stack([P[..., 0], -P[..., 2]], -1))
        place(q, s, bearing(m["x"], m["z"]), math.hypot(m["x"], m["z"]))


def build(q, lights):
    for w in PLAY:
        s, L = Parts(), []
        WORK[w["name"]](s, L)
        to = place(q, s, w["az"], w["r"])
        for kind, p, k in L:
            if kind == "lamp":
                bench_lamp(q, to, p, lights)
            elif kind == "inner":
                lights.append(dict(name="inner", kind="POINT", at=to(p), power=k, colour=(1, .50, .17), size=.05))
            else:
                lights.append(dict(name="hearth", kind="AREA", at=to(np.array(p) + [0, .42, .45]), to=to(np.array(p) + [0, .75, 1.8]), power=200 * k, colour=(1, .56, .25), size=(.62, .5), spread=170))
    for az, what in {**BETWEEN, **WEST}.items():
        between(q, az, what)
    wall_lamps(q, lights)
    beds(q)
    import tree
    return {**tree.build(q, lights), **{m["id"]: .12 for m in MACHINES}}


def bench_lamp(q, to, p, lights):
    """Small oil lamp of brass on an iron stem, standing on the bench behind the work."""
    s = Parts()
    y = p[1]
    base = .56 if y < 1.6 and p[0] > 0 and p[0] < .9 else .74 if p[0] < 0 else .72
    turned(s, "benchlamp", "blackiron", [(.075, base), (.075, base + .012), (.012, base + .03), (.009, y - .08)], (p[0], 0, p[2]), 10)
    turned(s, "benchlamp", "brass", [(.012, y - .085), (.05, y - .06), (.055, y - .035), (.03, y - .015), (.022, y)], (p[0], 0, p[2]), 12)
    turned(s, "benchlamp", "lampglass", [(.022, y), (.034, y + .05), (.024, y + .11), (.018, y + .13)], (p[0], 0, p[2]), 10)
    turned(s, "benchlamp", "brass", [(.13, y + .10), (.10, y + .14), (.035, y + .20), (.02, y + .20)], (p[0], 0, p[2]), 16)
    turned(s, "benchlamp", "silver", [(.13, y + .10), (.10, y + .138), (.035, y + .195)], (p[0], 0, p[2]), 16, outward=False)
    c = to((0, 0, 0))
    f = unit(to((0, 0, 1)) - c)
    r = unit(to((1, 0, 0)) - c)
    for (n, k), ps in s.p.items():
        R = np.stack([r, [0, 1, 0], f], 1).astype(np.float32)
        q.p.setdefault((n, k), []).extend((P @ R.T + c.astype(np.float32), N @ R.T, T, I) for P, N, T, I in ps)
        q.m.setdefault((n, k), []).extend(s.m[(n, k)])
    lights.append(dict(name="bench", kind="POINT", at=to(np.array(p) + [0, .06, 0]), power=60, colour=(1, .80, .55), size=.03))
