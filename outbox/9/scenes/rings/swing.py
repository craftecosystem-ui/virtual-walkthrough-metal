"""The swings of the House: a beam from pillar to pillar, turned hooks, four chains, a thick board, cushions. No two are alike.

Everything is made in the swing's own measure (u to the right, y up, d towards the visitor) and set into the bay afterwards."""
from lib import *
from rooms import grid

Z = np.array([0, 1.0, 0])
#        bay: chains, board, wide, deep, board's height, turned by, cloths of the cushions
EAST = {0: ("elephant", "lacquer", 2.90, .84, 1.02, 0, ("indigo", "ochre", "madder")), 1: ("rods", "teak", 2.60, .78, 1.10, 0, ("madder", "indigo", "madder")),
        2: ("rosettes", "inlay", 3.20, .88, .98, 5, ("ochre", "madder", "indigo")), 3: ("peacock", "clad", 3.40, .90, 1.02, 0, ("indigo", "madder", "indigo")),
        4: ("rods", "lacquer", 2.70, .82, .94, 0, ("madder", "ochre", "indigo")), 5: ("bells", "teak", 3.00, .84, 1.12, -4, ("indigo", "indigo", "madder")),
        6: ("rosettes", "inlay", 2.50, .78, 1.00, 0, ("ochre", "indigo", "madder"))}
WEST = {0: ("bells", "clad", 2.90, .82, .98, 0, ("madder", "indigo", "ochre")), 1: ("rosettes", "teak", 3.10, .88, 1.00, -5, ("indigo", "madder", "ochre")),
        2: ("rods", "inlay", 3.50, .88, 1.08, 0, ("ochre", "indigo", "madder")), 3: ("horse", "teak", 1.55, .58, .47, 0, ("madder",)),
        4: ("horse", "lacquer", 3.30, .84, 1.04, 0, ("madder", "indigo", "ochre")), 5: ("rods", "clad", 3.10, .80, .96, 4, ("indigo", "ochre", "madder")),
        6: ("bells", "teak", 2.70, .80, 1.06, 0, ("ochre", "madder", "indigo"))}
# which stands lie on which swing; the bay of the great fire in the west keeps an empty one
ON = {1: {k: (3 * k + 1, 3 * k + 2, 3 * k + 3) for k in range(7)}, -1: {0: (1, 2, 3), 1: (4, 5, 6), 2: (7, 8, 9, 10), 3: (), 4: (11, 12, 13, 14), 5: (15, 16, 17, 18), 6: (19, 20, 21)}}
BEAM = 3.42
AT_HAND = {(2, -1): "betel", (2, 1): "bolster", (5, 1): "cloth", (8, -1): "cloth", (11, 1): "betel"}  # by swing (the west counts on from 7) and end

SHAPES = {
    "elephant": [(-.46, .55), (-.40, .70), (-.20, .80), (.02, .79), (.13, .76), (.22, .87), (.34, .85), (.42, .73), (.46, .55), (.47, .35), (.51, .20), (.60, .17), (.59, .07), (.47, .06), (.39, .16), (.36, .34), (.31, .41), (.24, .40), (.22, .28), (.23, 0), (.08, 0), (.06, .27), (-.05, .30), (-.16, .27), (-.18, 0), (-.34, 0), (-.35, .28), (-.42, .42)],
    "horse": [(-.44, .52), (-.52, .40), (-.54, .14), (-.45, .20), (-.41, .38), (-.38, .28), (-.40, 0), (-.27, 0), (-.23, .30), (-.05, .35), (.12, .31), (.14, 0), (.27, 0), (.26, .36), (.31, .52), (.40, .67), (.55, .59), (.61, .67), (.49, .84), (.42, .97), (.33, .91), (.20, .74), (.08, .66), (-.15, .65), (-.36, .67)],
    "peacock": [(.48, .79), (.37, .86), (.31, .99), (.22, .89), (.19, .74), (.11, .60), (-.06, .55), (-.30, .61), (-.55, .73), (-.68, .62), (-.57, .42), (-.30, .30), (-.08, .27), (-.03, .20), (-.05, 0), (.10, 0), (.09, .22), (.22, .33), (.30, .50), (.31, .68), (.37, .77)]}


def around(p, n=3):
    """A smooth closed line through points."""
    p = np.asarray(p, float)
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    out = []
    for i in range(len(p)):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % len(p)], p[(i + 2) % len(p)]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.concatenate(out)


def axes(z):
    z = unit(np.asarray(z, float))
    x = np.array([1.0, 0, 0]) if abs(z[0]) < .9 else np.array([0, 0, 1.0])
    x = unit(x - z * (x @ z))
    return x, np.cross(z, x), z


def spun(q, at, z, n=10):
    """A profile (r, along) turned round any axis."""
    x, y, z = axes(z)
    out, v0 = [], 0.0
    a = np.linspace(0, TAU, n + 1)
    e = np.cos(a)[:, None] * x + np.sin(a)[:, None] * y
    for r in runs(q, 55):
        N, s = profile(r)
        out.append(grid(np.asarray(at) + r[:, :1, None] * e + r[:, 1:, None] * z, N[:, :1, None] * e + N[:, 1:, None] * z, np.stack([np.repeat(a[None] * r[:, 0].max(), len(r), 0), np.repeat(s[:, None] + v0, n + 1, 1)], -1)))
        v0 += s[-1]
    return out


def tube(L, r, n=6, up=None, closed=False):
    """A round wire along a line; r may change along it."""
    L = np.asarray(L, float)
    if closed:
        t = unit(np.roll(L, -1, 0) - np.roll(L, 1, 0))
        L, t = np.concatenate([L, L[:1]]), np.concatenate([t, t[:1]])
    else:
        t = unit(np.gradient(L, axis=0))
    u = np.asarray(up if up is not None else axes(t[0])[0], float)
    A = unit(u - t * (t @ u)[:, None])
    B = np.cross(t, A)
    a = np.linspace(0, TAU, n + 1)
    e = np.cos(a)[None, :, None] * A[:, None] + np.sin(a)[None, :, None] * B[:, None]
    r = np.broadcast_to(np.asarray(r, float), len(L))
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]
    return grid(L[:, None] + r[:, None, None] * e, e, np.stack([np.repeat(a[None], len(L), 0) * r.max(), np.repeat(s[:, None], n + 1, 1)], -1))


def link(c, z, turn, long=.17, wide=.108, thick=.0135, n=8):
    """One long link round c, along z."""
    x, y, z = axes(z)
    side = math.cos(turn) * x + math.sin(turn) * y
    g = np.linspace(0, TAU, n, endpoint=False)
    k, h = wide / 2 - thick, long / 2 - thick
    a, b = np.cos(g), np.sin(g)
    L = np.asarray(c) + (np.sign(a) * np.abs(a) ** .8 * k)[:, None] * side + (np.sign(b) * np.abs(b) ** .8 * h)[:, None] * z
    return tube(L, thick, 4, up=np.cross(side, z), closed=True)


def rosette(c, z, face, R=.092):
    """A cast flower, the same on both sides, eight petals round a knob."""
    x = unit(np.cross(z, face))
    a = np.linspace(0, TAU, 17)
    r = np.array([0, .30, .70, 1.0])
    h = np.array([.036, .012, .022, .003])
    cut = 1 - .20 * np.abs(np.sin(4 * a)) ** 3
    out = []
    for s in (1, -1):
        rr = R * r[:, None] * np.where(r[:, None] > .5, cut[None], 1)
        hh = h[:, None] * np.where((r[:, None] > .5) & (r[:, None] < .9), .55 + .45 * np.abs(np.cos(4 * a))[None], 1)
        P = np.asarray(c) + rr[..., None] * (np.cos(a)[None, :, None] * x + np.sin(a)[None, :, None] * unit(z)) + s * hh[..., None] * face
        out.append(smooth_grid(P, np.stack([rr * np.cos(a), rr * np.sin(a)], -1), np.asarray(c) + s * 2 * np.asarray(face)))
    return out


def animal(kind, foot, z, face, tall=.21, thick=.036, flip=1):
    """A cast beast, round on both sides, standing on a small bar."""
    o = around(SHAPES[kind], 1) * tall * [flip, 1]
    if flip < 0:
        o = o[::-1]
    P2, F = fill([o], step=tall * .17)
    d = np.min(np.linalg.norm(P2[:, None] - around(SHAPES[kind], 6) * tall * [flip, 1], axis=2), 1)
    w = thick * np.sqrt(np.clip(1 - (1 - np.minimum(d / (tall * .16), 1)) ** 2, 0, 1))
    z = unit(z)
    x = unit(np.cross(z, face))
    n = len(P2)
    P = np.concatenate([np.asarray(foot) + P2[:, :1] * x + P2[:, 1:] * z + s * w[:, None] * face for s in (1, -1)])
    I = np.concatenate([F, F[:, ::-1] + n])
    if np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])[:len(F)].sum(0) @ face < 0:
        I = I[:, ::-1]
    g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    N = np.zeros_like(P)
    for k in range(3):
        np.add.at(N, I[:, k], g)
    rim = np.flatnonzero(w < 1e-6)
    N[rim] = N[rim + n] = N[rim] + N[rim + n]
    bar = tube(np.asarray(foot) + np.linspace(-.42, .46, 4)[:, None] * tall * x - .006 * z, .012, 6, up=z)
    return [(P, unit(N + 1e-12), np.concatenate([P2, P2]), I), bar]


def chain(kind, A, B, face, flip=1):
    """From the ring A down to the eye B: what hangs there, straight under its load. Gives (skin, shape) pairs."""
    A, B = np.asarray(A, float), np.asarray(B, float)
    L = float(np.linalg.norm(B - A))
    z = (A - B) / L  # up
    down = lambda s: A - z * s
    out = []
    face = unit(np.asarray(face, float) - z * (np.asarray(face, float) @ z))

    def links(s0, s1):
        n = max(1, round((s1 - s0) / .168))
        p = (s1 - s0) / n
        for i in range(n):
            out.append(("cast", link(down(s0 + (i + .5) * p), z, (i % 2) * np.pi / 2, long=p + .030)))
    if kind == "rods":
        n = max(1, round(L / .74))
        p = L / n
        for i in range(n):
            s = i * p
            q = np.array([(.0, .052), (.014, .060), (.024, .112), (.0135, .135), (.0135, p / 2 - .035), (.027, p / 2), (.0135, p / 2 + .035), (.0135, p - .135), (.024, p - .112), (.014, p - .060), (0, p - .052)])
            out.extend(("cast", m) for m in spun(q, down(s + p), z, 7))
            for e, t in ((s + .030, 0), (s + p - .030, np.pi / 2)):
                out.append(("cast", link(down(e), z, t, long=.085, wide=.075, thick=.0115, n=8)))
        return out
    # what is threaded between the links: (middle from above, half its height)
    if kind == "bells":
        at, half = np.array([.27, .66]) * L, .085
    elif kind == "rosettes":
        at, half = np.array([.16, .46, .76]) * L, .082
    else:
        at, half = np.array([.20, .62]) * L, .112
    s = 0.0
    for i, m in enumerate(at):
        links(s, m - half + .012)
        if kind == "bells":
            q = np.array([(0, .080), (.018, .078), (.020, .060), (.034, .050), (.044, .020), (.050, -.030), (.066, -.062), (.070, -.074), (.060, -.074), (.044, -.040), (.0, -.030)])
            out.extend(("cast", m_) for m_ in spun(q[::-1], down(m), z, 10))
            out.extend(("cast", m_) for m_ in spun(np.array([(0, -.088), (.015, -.076), (.012, -.056), (.006, -.030)]), down(m), z, 6))
        elif kind == "rosettes":
            out.extend(("cast", m_) for m_ in rosette(down(m), z, face))
        else:
            out.extend(("cast", m_) for m_ in animal(kind, down(m + .100), z, face, flip=flip))
        s = m + half - .012
    links(s, L)
    return out


def edge_loop(w, d, r=.05, n=4, cut=None):
    a = np.linspace(0, np.pi / 2, n)
    c = [(w / 2 - r, d / 2 - r, 0), (-(w / 2 - r), d / 2 - r, 1), (-(w / 2 - r), -(d / 2 - r), 2), (w / 2 - r, -(d / 2 - r), 3)]
    out = []
    for x, y, k in c:
        b = a + k * np.pi / 2
        out.append(np.stack([x + r * np.cos(b), y + r * np.sin(b)], 1))
    o = np.concatenate(out)
    # a point more along the long sides: the worn hollow of the front edge needs it
    m = []
    for p, q in zip(o, np.roll(o, -1, 0)):
        k = (cut or max(1, int((w - 2 * r) / .35))) if abs(q[0] - p[0]) > .5 else 1
        m.append(p + (q - p) * np.linspace(0, 1, k, endpoint=False)[:, None])
    return np.concatenate(m)


def board(w, d, kind, th=.10, seed=0):
    """A board as thick as a hand is wide, its edge rubbed round and a little hollow where legs hung over it."""
    rng = np.random.default_rng(seed)
    o = edge_loop(w, d)
    c = np.concatenate([o, o[:1]])
    t = unit(np.roll(o, -1, 0) - np.roll(o, 1, 0))
    n = np.stack([t[:, 1], -t[:, 0]], 1)
    worn = (.010 * np.exp(-((o[:, 0] - .1 * w) / (.22 * w)) ** 2) * (o[:, 1] > d / 2 - .02) + rng.uniform(0, .0022, len(o)))
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
    q = np.array([(-.105, 0), (-.030, 0), (-.010, -.005), (0, -.024), (0, -th + .020), (-.010, -th + .004), (-.030, -th)])
    v = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    i = edge_loop(w - .21, d - .21, .008, cut=int((w - .10) / .35))  # the corners of the inner line are sharp, or it would fold over itself
    P = np.stack([np.concatenate([i, i[:1]]) if e < -.05 else np.concatenate([o + n * (e - worn[:, None] * (e > -.05)), (o + n * (e - worn[:, None] * (e > -.05)))[:1]]) for e, _ in q])
    Y = q[:, 1:] - np.r_[worn, worn[0]][None] * .6 * (q[:, 1:] > -.03) * (q[:, :1] > -.05)
    P = np.stack([P[..., 0], Y, P[..., 1]], -1)
    N = np.zeros_like(P)
    pn = np.array([(0, 1), (.05, 1), (.6, .8), (1, .15), (1, -.15), (.6, -.8), (0, -1)], float)
    nn = np.concatenate([n, n[:1]])
    N[..., 0], N[..., 1], N[..., 2] = pn[:, :1] * nn[:, 0], pn[:, 1:], pn[:, :1] * nn[:, 1]
    T = np.stack([np.repeat(s[None], len(q), 0), np.repeat(v[:, None], len(c), 1)], -1)
    band = {"teak": "teak", "lacquer": "lacquer", "inlay": "inlay", "clad": "mould"}[kind]
    out = [(band, grid(P, unit(N), T))]
    for y, e in ((0, 1.0), (-th, -1.0)):
        ring_ = i if e > 0 else o - n * .030
        P2, h = ring_, len(ring_) // 2  # the loop is its own mirror picture: bands from the front edge to the back edge
        j = np.arange(h - 1)
        F = np.concatenate([np.stack([j, j + 1, 2 * h - 1 - j], 1), np.stack([j + 1, 2 * h - 2 - j, 2 * h - 1 - j], 1)])
        k = "strip" if kind == "clad" and e > 0 else "teak"
        out.append((k, (np.stack([P2[:, 0], np.full(len(P2), y), P2[:, 1]], 1), np.tile([0, e, 0], (len(P2), 1)).astype(float), P2.copy(), F)))
    for x in (-w * .36, w * .36):  # battens under the board
        out.extend(("teak", m) for m in box((x, -th - .045, 0), (.09, .046, d - .10)))
    return out


def cushion(c, w, d, h, turn=0.0, seed=0, n=18, dent=.10):
    """A filled cushion that lies by its own weight: widest low down, drawn in at the corners, pressed in the middle."""
    rng = np.random.default_rng(seed)
    a = np.linspace(0, TAU, n + 1)
    e = np.abs(np.cos(a)) ** 5 + np.abs(np.sin(a)) ** 5
    k = e ** (-1 / 5)
    k = k * (1 + .035 * np.abs(np.sin(2 * a)) ** 6)
    x, z = w / 2 * k * np.cos(a), d / 2 * k * np.sin(a)
    q = np.array([(.94, 0), (1.0, .32), (.965, .66), (.84, .90), (.52, 1.0), (0, 1 - dent)])
    puff = 1 + .03 * np.sin(3 * a + rng.uniform(0, 6)) + .02 * np.sin(5 * a + rng.uniform(0, 6))
    P = np.stack([x[None] * q[:, :1], np.repeat(q[:, 1:] * h, n + 1, 1) * np.where((q[:, 1:] > .3) & (q[:, 1:] < .97) & (q[:, :1] > .5), puff[None], 1), z[None] * q[:, :1]], -1)
    step = np.linalg.norm(np.diff(P, axis=0), axis=-1)
    left = np.concatenate([np.cumsum(step[::-1], 0)[::-1], np.zeros((1, n + 1))])
    out = unit(np.stack([x, z], 1))
    m = smooth_grid(P, out[None] * left[..., None], np.array([0, 50.0, 0]))
    # the underside bulge looks down: the shape is convex, so its normals point away from its heart
    N = m[1] * np.sign(np.einsum("ij,ij->i", m[1], m[0] - [0, h * .4, 0]) + 1e-9)[:, None]
    N = np.where(m[0][:, 1:2] > .97 * h * (1 - dent), np.abs(m[1][:, 1:2]) * [0, 1, 0] + m[1] * [1, 0, 1] * np.sign(m[1][:, 1:2] + 1e-9), N)
    return rooms.moved((m[0], unit(N), m[2], m[3]), c, turn)


def bolster(c, r, long):
    """A round bolster, its ends gathered, along d."""
    h = long / 2
    q = np.array([(0, -h - .01), (.25 * r, -h - .012), (.80 * r, -h + .012), (r, -h + .05), (1.02 * r, 0), (r, h - .05), (.80 * r, h - .012), (.25 * r, h + .012), (0, h + .01)])
    return spun(q, c, (0, 0, 1), 12)


def lamp(at, y):
    """A small oil lamp on a rod, its spout towards the visitor. Gives the shape and where it burns."""
    x, top, d = at
    q = np.array([(0, -.050), (.014, -.034), (.052, -.006), (.068, .020), (.050, .008), (.010, -.002), (.018, .055), (.006, .085), (.005, top - y)])
    return spun(q, (x, y, d), Z, 8), (x, y + .024, d + .058)


def hook(u, y0, ring_y):
    """A strap round the beam, a turned drop and an open hook that carries a ring."""
    out = [("cast", m) for m in spun(np.array([(.150, -.028), (.160, 0), (.150, .028)]), (u, y0, 0), (1, 0, 0), 12)]
    out += [("cast", m) for m in spun(np.array([(0, -.165), (.015, -.158), (.036, -.105), (.022, -.080), (.052, -.040), (.030, 0)]), (u, y0 - .135, 0), Z, 8)]
    a = np.linspace(rad(100), rad(385), 8)
    m = np.array([u, y0 - .335, 0])
    out.append(("cast", tube(m + .042 * (np.cos(a)[:, None] * [1.0, 0, 0] + np.sin(a)[:, None] * [0, 1.0, 0]), np.linspace(.016, .008, 8), 5, up=(0, 0, 1))))
    return out


def beam(L):
    """Turned teak from pillar to pillar, in brass where it lies in them."""
    h = L / 2
    r = .135
    q = [(r * .92, -h), (r * .92, -h + .62), (r * 1.10, -h + .66), (r * 1.10, -h + .74), (r * .86, -h + .80), (r, -h + 1.0), (r, 0), (r, h - 1.0), (r * .86, h - .80), (r * 1.10, h - .74), (r * 1.10, h - .66), (r * .92, h - .62), (r * .92, h)]
    out = [("teak", m) for m in spun(np.array(q), (0, BEAM, 0), (1, 0, 0), 12)]
    for e in (-1, 1):
        out += [("strip", m) for m in spun(np.array([(r * .93, -.07), (r * 1.06, -.06), (r * 1.06, .06), (r * .93, .07)]), (e * (h - .56), BEAM, 0), (1, 0, 0), 14)]
    return out


def betel(at):
    """A betel box of a hand's length, its lid laid open against it, two small cups beside: ours, plainly made."""
    x, y, z = at
    out = []
    for q in ([(0, 0), (.088, 0), (.096, .008), (.096, .062), (.101, .066), (.096, .070), (.088, .066), (.086, .010), (0, .008)],):
        out += [("cast", m) for m in spun(np.array(q), at, Z, 18)]
    t = unit(np.array([-.88, .50, 0]))
    out += [("cast", m) for m in spun(np.array([(.100, -.014), (.103, 0), (.098, .010), (.060, .026), (.016, .032), (.012, .044), (0, .052)]), (x - .118, y + .098, z), t, 18)]
    out += [("cast", m) for m in spun(np.array([(.0, .024), (.060, .017), (.098, .006), (.100, -.014)])[::-1], (x - .118, y + .098, z), t, 18)]
    for a in (.5, 2.6, 4.7):  # the little boxes inside
        c = (x + .046 * math.cos(a), y + .010, z + .046 * math.sin(a))
        out += [("cast", m) for m in spun(np.array([(.034, 0), (.036, .034), (.030, .046), (.008, .050), (.006, .058), (0, .060)]), c, Z, 10)]
    for dx, dz in ((.175, .02), (.225, .09)):
        out += [("cast", m) for m in spun(np.array([(0, 0), (.022, 0), (.024, .006), (.034, .030), (.037, .058), (.040, .062), (.035, .060), (.031, .030), (0, .010)]), (x + dx, y, z + dz), Z, 14)]
    return out


def folded(at, skin, w=.34, d=.24, n=4, h=.016, turn=0.0):
    """A cloth folded four times and laid down."""
    out = []
    for i in range(n):
        y = i * h
        a = np.linspace(-np.pi / 2, np.pi / 2, 5)
        e = 1 if i % 2 else -1
        x = np.concatenate([[-e * w / 2 + .004 * i], e * (w / 2 - h / 2) + e * np.cos(a) * h / 2, [-e * w / 2 + .004 * i]])
        yy = np.concatenate([[y], y + h / 2 + np.sin(a) * h / 2, [y + h]])
        z = np.linspace(-d / 2, d / 2, 3) + .003 * (i % 3)
        P = np.stack([np.repeat(x[:, None], 3, 1), yy[:, None] - .002 * np.array([1, 0, 1]), np.repeat(z[None], len(x), 0)], -1)
        s = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(yy)))]
        G = np.stack([np.r_[0, e * np.cos(a), 0], np.r_[-1, np.sin(a), 1]], 1)
        N = np.stack([np.repeat(G[:, :1], 3, 1), np.repeat(G[:, 1:], 3, 1), np.zeros((len(x), 3))], -1)
        out.append((skin, rooms.moved(grid(P, N, np.stack([np.repeat(s[:, None], 3, 1), np.repeat(z[None], len(x), 0)], -1)), at, turn)))
    return out


def swing(R, at, m, L, look, works, empty=False, seed=0):
    """Hangs one swing in ring R: at = middle of its beam in plan, m its bearing, L the beam's length; works = [(id, size)] from left to right. Gives where each work stands."""
    kind, wood, w, d, h, turn, cloths = look
    X, F = np.array([math.cos(m), 0, math.sin(m)]), np.array([-math.sin(m), 0, math.cos(m)])
    base = np.array([at[0], 0, at[1]])

    def put(skin, M, name, dens=1.0):
        P, N, T, I = M
        g = lambda q: q[:, :1] * X + q[:, 1:2] * Z + q[:, 2:] * F
        R.add(skin, (base + g(P), g(N), T, I), name, dens)
    c, s = math.cos(rad(turn)), math.sin(rad(turn))
    tw = lambda p: np.stack([p[..., 0] * c + p[..., 2] * s, p[..., 1], -p[..., 0] * s + p[..., 2] * c], -1)
    lean = rad(3.0) if empty else 0.0
    H = BEAM - .37

    def hung(p):  # what lies on the board: turned with it, and with the empty one at the end of its way
        p = tw(np.asarray(p, float))
        if not lean:
            return p
        y, z = p[..., 1] - H, p[..., 2]
        return np.stack([p[..., 0], H + y * math.cos(lean) + z * math.sin(lean), -y * math.sin(lean) + z * math.cos(lean)], -1)

    def lay(skin, M, name, dens=1.0):
        P, N, T, I = M
        o = hung(np.zeros(3))
        put(skin, (hung(P), hung(N) - o, T, I), name, dens)
    for k, M in beam(L):
        put(k, M, "swing beam", .8)
    e = w / 2 - .20
    for x in (-e, e):
        for k, M in hook(x, BEAM, 0):
            put(k, M, "swing hooks", .6)
        put("cast", link((x, H - .035, 0), (0, 1, 0), np.pi / 2, long=.13, wide=.13, thick=.014, n=12), "swing hooks", .6)
        for f in (-1, 1):
            B = hung([x, h + .045, f * (d / 2 - .055)])
            A = np.array([x, H - .085, f * .028])
            for k, M in chain(kind, A, B, (0, 0, 1), flip=1 if x < 0 else -1):
                put(k, M, "swing chains", .5)
            t = tube(np.array([A, B]), .020, 3)
            g = lambda q: q[:, :1] * X + q[:, 1:2] * Z + q[:, 2:] * F
            R.instead("cast", (base + g(t[0]), g(t[1]), t[2], t[3]), "rods from afar")
            for M in spun(np.array([(.034, 0), (.030, .010), (.012, .030), (0, .034)]), (x, h, f * (d / 2 - .055)), Z, 8):
                lay("cast", M, "swing fittings", .5)
    for k, M in board(w, d, wood, seed=seed):
        lay(k, (M[0] + [0, h, 0], *M[1:]), "swing board")
    if empty:
        lay(cloths[0], cushion((-.10, h, 0), .62, d - .16, .11, seed=seed, dent=.35), "swing cushions")
        for k, M in folded((.50, h + .002, .02), "ochre", w=.26, d=.30, turn=.2):
            lay(k, M, "swing cloth")
        return {}
    pad = .075
    lay(cloths[0], cushion((0, h - .004, 0), w - .24, d - .15, pad, seed=seed, n=26, dent=.02), "swing cushions")
    lay_y = h + pad - .006
    wide = [max(q[1][0], q[1][2]) for q in works]
    gap = min(.32, (w - 1.50 - sum(wide)) / max(1, len(works) - 1))
    x = -(sum(wide) + gap * (len(works) - 1)) / 2
    tops = {}
    for e in (-1, 1):  # what else lies there: a bolster, or for once a thing of the house in its true size
        thing = AT_HAND.get((seed, e), "bolster" if w > 2.65 else None)
        if thing == "bolster":
            for q in bolster((e * (w / 2 - .40), lay_y + .100, 0), .105, d - .26):
                lay(cloths[(seed + e) % len(cloths)], q, "swing cushions")
        elif thing == "betel":
            for k, M in betel((e * (w / 2 - .56), lay_y - .002, d / 2 - .27)):
                lay(k, M, "betel box", 1.5)
        elif thing == "cloth":
            for k, M in folded((e * (w / 2 - .46), lay_y - .002, .06), cloths[1], turn=.25 * e):
                lay(k, M, "swing cloth")
    for i, (n, v) in enumerate(works):
        u = x + wide[i] / 2
        x += wide[i] + gap
        # the middle of a work comes to the height of the eyes as far as cushions can bring it
        top = float(np.clip(1.40 - v[1] / 2, h + pad + .07, h + pad + .30))
        up = top - lay_y
        cw, cd = max(v[0] + .16, .30), min(max(v[2] + .16, .30), d - .10)
        z = [.02, -.03, .03, -.01][(i + seed) % 4]
        n_ = 1 if up < .14 else 2
        for j in range(n_):
            t = up / n_
            g = 1 + .16 * (n_ - 1 - j)
            lay(cloths[(i + j + 1) % len(cloths)], cushion((u, lay_y + j * t - .004 * j, z), min(cw * g, wide[i] + gap + .06), min(cd * g, d - .10), t / .94 + (.004 if j else 0), turn=rad([4, -3, 5, -6][(i + j + seed) % 4]), seed=seed * 9 + i * 3 + j, dent=.06), "swing cushions")
        p = tw(np.array([u, top - .004, z]))
        p = base + p[0] * X + p[2] * F
        tops[n] = (float(p[0]), top - .004, float(p[2]))
    for x, y in ((-w / 2 - .34, 2.34), (w / 2 + .34, 2.46)):
        M, f = lamp((x, BEAM - .13, .0), y)
        for q in M:
            put("cast", q, "swing lamps", .5)
        R.flame(base + f[0] * X + f[1] * Z + f[2] * F, 1.2)
    return tops
