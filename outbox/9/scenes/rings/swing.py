"""The swings of the House: a beam from pillar to pillar, turned hooks, four chains, a thick board, cushions. No two are alike.

Everything is made in the swing's own measure (u to the right, y up, d towards the visitor) and set into the bay afterwards."""
from lib import *
from rooms import grid
import cast
import sewn
from lib import top as disc

Z = np.array([0, 1.0, 0])
#        bay: chains, board, wide, deep, board's height, turned by, cloths of the cushions
EAST = {0: ("rosettes", "lacquer", 3.10, .86, 1.04, 2, ("madder", "leaf", "ochre")), 2: ("twist", "teak", 3.50, .84, 1.10, 5, ("check", "indigo", "madder")),
        3: ("peacock", "clad", 3.90, .92, 1.00, -3, ("leaf", "madder", "ochre")), 4: ("beads", "lacquer", 3.20, .82, .94, 4, ("indigo", "check", "ochre")),
        6: ("leaves", "inlay", 2.90, .80, 1.00, -2, ("ochre", "indigo", "leaf"))}
WEST = {0: ("beads", "clad", 3.20, .88, .98, -2, ("ochre", "madder", "leaf")), 2: ("twist", "inlay", 3.80, .90, 1.08, -4, ("leaf", "check", "madder")),
        3: ("rosettes", "teak", 1.55, .58, .47, 0, ("madder",)), 4: ("bells", "lacquer", 3.60, .86, 1.04, 3, ("indigo", "leaf", "ochre")),
        6: ("leaves", "teak", 3.00, .82, 1.06, 2, ("check", "madder", "indigo"))}
# four hang across the ring instead, from a beam between a pillar and a post by the inner wall, each with its face to a door: (side, pillar)
ACROSS = {(1, 1): ("elephant", "inlay", 3.70, .98, 1.02, 0, ("indigo", "ochre", "madder")), (1, 6): ("bells", "teak", 3.30, .88, 1.08, 0, ("madder", "check", "leaf")),
          (-1, 1): ("horse", "teak", 3.40, .92, 1.04, 0, ("madder", "indigo", "ochre")), (-1, 6): ("rosettes", "clad", 3.30, .86, 1.00, 0, ("indigo", "leaf", "madder"))}
# which stands lie on which swing, counted as one walks; the bay of the great fire in the west keeps an empty one
ON = {1: {0: (4, 5, 6), 2: (7, 8, 9, 22), 3: (10, 11, 12), 4: (13, 14, 15, 23), 6: (19, 20, 21)}, -1: {0: (4, 5, 6), 2: (7, 8, 9, 10), 3: (), 4: (11, 12, 13, 14), 6: (19, 20, 21)}}
ON_ACROSS = {(1, 1): (1, 2, 3), (1, 6): (16, 17, 18, 24), (-1, 1): (1, 2, 3), (-1, 6): (15, 16, 17, 18)}
BEAM = 3.42
# round below: where the rings of cloth lie (from the middle, radius)
RINGS = {"house-east-7": [(0, .165)], "house-east-21": [(-.064, .030), (.064, .030)], "house-west-3": [(0, .040)], "house-west-11": [(0, .075)], "house-west-12": [(0, .052)]}
FEET = ("house-west-9", "house-west-14", "house-east-12", "house-east-15", "house-east-17", "house-east-20", "house-west-2", "house-west-20")
HIGH = {"house-east-1": 1.165, "house-east-16": 1.454}  # one looks down into the pan; the scan closes the mouth of the jug, so that stands above the eye's way into it
AT_HAND = {("e0", 1): "shawl", ("e1", -1): "betel", ("e1", 1): "bolster", ("e2", 1): "shawl", ("e3", -1): "pushed", ("e3", 1): "cloth", ("e4", -1): "shawl", ("e4", 1): "pushed", ("e6", 1): "cloth", ("e9", -1): "shawl", ("w0", 1): "cloth", ("w1", 1): "shawl", ("w2", -1): "pushed", ("w4", 1): "pushed", ("w6", -1): "shawl", ("w9", 1): "cloth"}  # by swing and end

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
    grown = np.gradient(np.broadcast_to(np.asarray(r, float), len(L)), np.maximum(np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))], 1e-9)) if np.ndim(r) else np.zeros(len(L))
    a = np.linspace(0, TAU, n + 1)
    e = np.cos(a)[None, :, None] * A[:, None] + np.sin(a)[None, :, None] * B[:, None]
    r = np.broadcast_to(np.asarray(r, float), len(L))
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]
    return grid(L[:, None] + r[:, None, None] * e, unit(e - (np.clip(grown, -6, 6)[:, None] * t)[:, None]), np.stack([np.repeat(a[None], len(L), 0) * r.max(), np.repeat(s[:, None], n + 1, 1)], -1))


def link(c, z, turn, long=.17, wide=.108, thick=.0135, n=8, sides=3):
    """One long link round c, along z."""
    x, y, z = axes(z)
    side = math.cos(turn) * x + math.sin(turn) * y
    g = np.linspace(0, TAU, n, endpoint=False)
    k, h = wide / 2 - thick, long / 2 - thick
    a, b = np.cos(g), np.sin(g)
    L = np.asarray(c) + (np.sign(a) * np.abs(a) ** .8 * k)[:, None] * side + (np.sign(b) * np.abs(b) ** .8 * h)[:, None] * z
    P, N, T, I = tube(L, thick, sides, up=np.cross(side, z), closed=True)
    return P, N, T * [1, .42 / T[:, 1].max() if sides > 6 else 1], I  # one picture goes once round the link


def limb(pts, radii, k=3, free=False):
    """A rounded limb: its middle line and its thickness, closed at both ends, or free: open where it grows out of the body."""
    p, w = np.asarray(pts, float), np.asarray(radii, float)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    s = np.unique(np.r_[d, np.linspace(0, d[-1], k)])
    q, v = np.stack([np.interp(s, d, p[:, i]) for i in range(3)], 1), np.interp(s, d, w)
    a, b = unit(q[1] - q[0]), unit(q[-1] - q[-2])
    if free:
        return np.concatenate([q, [q[-1] + b * v[-1] * .7]]), np.r_[v, 0]
    q = np.concatenate([[q[0] - a * v[0] * .8], [q[0] - a * v[0] * .45], q, [q[-1] + b * v[-1] * .45], [q[-1] + b * v[-1] * .8]])
    return q, np.r_[0, v[0] * .8, v, v[-1] * .8, 0]


def beast(kind, foot, z, face, tall=.205, flip=1, near=False):
    """One beast in the round on its bar; the ring on its back takes the load. Its sides wear a picture of what is chased into them, laid on from the side. Gives (skin, shape) pairs."""
    z = unit(z)
    x = unit(np.cross(z, face)) * flip
    out = []
    Q_ = lambda p: np.asarray(foot) + tall * (p[:, :1] * x + p[:, 1:2] * z + p[:, 2:] * face)
    M_ = lambda n: n[:, :1] * x + n[:, 1:2] * z + n[:, 2:] * face
    main, more = cast.whole(kind, (.088 if near else .100 if kind == "peacock" else .12), near or kind == "peacock")
    for i, (P, N, F) in enumerate([main, *more]):
        ear = kind == "elephant" and near and i in (2, 3, 7, 8) or kind == "elephant" and not near and i in (2, 3, 4, 5)
        T = (P[:, :2] + [.9 if ear else 0, 0]) * tall
        m = N[F].mean(1)
        way = np.where(np.abs(m[:, 2]) > .52, 2, np.abs(m[:, :2]).argmax(1))
        for w in range(3):  # six pieces, one for each side it can be looked at from, each with light of its own
            for sign in (1, -1):
                on = (way == w) & (m[:, w] * sign > 0)
                if on.any():
                    k, f = np.unique(F[on], return_inverse=True)
                    out.append((kind if kind in ("elephant", "peacock") and w == 2 else "cast", (Q_(P[k]), M_(N[k]), T[k] if w == 2 else P[k][:, [i for i in range(3) if i != w]] * tall, f.reshape(-1, 3))))
    # a cast plate under the feet, a little hollow at its sides, its edge rounded; an eye below takes the next link
    a = np.linspace(0, TAU, 25)
    k = (np.abs(np.cos(a)) ** 5 + np.abs(np.sin(a)) ** 5) ** (-1 / 5)
    ex, ef = k * np.cos(a) * tall * .53, k * np.sin(a) * .040
    P, T, v = [], [], 0.0
    for g, y in ((0, 0), (.90, 0), (1, -.004), (1, -.012), (.90, -.016), (0, -.016)):
        P.append(np.asarray(foot) + (g * ex)[:, None] * x + (g * ef)[:, None] * face + (y + .004) * z)
        T.append(np.stack([g * ex, g * ef + v], -1))
        v += .02
    P = np.stack(P)
    for i, j in ((0, 2), (1, 4), (3, 6)):
        M = grid(P[i:j], np.repeat((unit(np.cos(a)[:, None] / tall / .53 * x + np.sin(a)[:, None] / .040 * face) if i == 1 else (z if i == 0 else -z) * np.ones((25, 1)))[None], j - i, 0), np.stack(T[i:j]))
        out.append(("cast", M))
    return out


def rosette(c, z, face, R=.092, n=16):
    """A cast flower, the same on both sides, eight petals round a knob."""
    x = unit(np.cross(z, face))
    a = np.linspace(0, TAU, n + 1)
    r = np.array([0, .24, .36, .74, 1.0] if n > 16 else [0, .30, .72, 1.0])
    h = np.array([.044, .034, .006, .030, .004] if n > 16 else [.036, .012, .022, .004])
    leaves = n / 8  # round petals, four faces each: cut in only between them
    cut = .80 + .20 * np.abs(np.cos(leaves * a)) ** .5
    out = []
    for s in (1, -1):
        rr = R * r[:, None] * np.where(r[:, None] > .5, cut[None], 1)
        hh = h[:, None] * np.where((r[:, None] > .5) & (r[:, None] < .9), .55 + .45 * np.abs(np.cos(leaves * a))[None], 1)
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


def twisted(at, z, long, r=.0125, turns=2.6, n=17):
    """A square bar, twisted; its ends stay square and are drawn to a neck."""
    x, y, z = axes(z)
    t = np.linspace(0, 1, n)
    g = np.interp(t, [.10, .90], [0, turns * TAU])
    k = np.interp(t, [0, .05, .95, 1], [.55, 1, 1, .55]) * r * 1.35
    out = []
    for i in range(4):
        a = [g + i * np.pi / 2 + e * np.pi / 4 for e in (-1, 1)]
        P = np.stack([np.asarray(at) + (t * long)[:, None] * z + k[:, None] * (np.cos(b)[:, None] * x + np.sin(b)[:, None] * y) for b in a], 1)
        m = g + i * np.pi / 2
        N = np.repeat((np.cos(m)[:, None] * x + np.sin(m)[:, None] * y)[:, None], 2, 1)
        out.append(grid(P, N, np.stack([np.repeat([[0, 2 * r]], n, 0), np.repeat((t * long)[:, None], 2, 1)], -1)))
    return out


def leaf(c, z, face, tall=.184):
    """A leaf of the peepul tree, cast: broad below its stalk, a long tip, both sides swelling to a rib; an eye above and below."""
    x = unit(np.cross(z, face))
    t = np.array([0, .07, .18, .34, .52, .68, .82, 1])
    half = tall * .40 * np.interp(t, [0, .06, .18, .32, .50, .66, .78, .90, 1], [.10, .52, .92, 1.0, .82, .50, .24, .13, .10])
    u = np.array([-1, -.72, -.30, 0, .30, .72, 1])
    lift = np.array([0, .0085, .0060, .0115, .0060, .0085, 0])
    out = []
    P0 = np.asarray(c) + z * tall / 2
    for s in (1, -1):
        P = P0 - (t * tall)[:, None, None] * z + (half[:, None] * u)[..., None] * x + s * (lift[None] * np.minimum(1, half / (tall * .1))[:, None])[..., None] * face
        out.append(smooth_grid(P, np.stack([half[:, None] * u, np.repeat((t * tall)[:, None], 7, 1)], -1), np.asarray(c) + s * 3 * np.asarray(face)))
    return out


def bell(c, z, n):
    q = np.array([(0, .080), (.019, .074), (.036, .048), (.046, .010), (.052, -.034), (.071, -.072), (.060, -.074), (.042, -.035), (.0, -.028)])
    return spun(q[::-1], c, z, n) + spun(np.array([(0, -.092), (.016, -.076), (.008, -.050), (.006, -.030)]), c, z, 6)


def chain(kind, A, B, face, flip=1, fine=False, keen=False):
    """From the ring A down to the eye B: what hangs there, straight under its load. Gives (skin, shape) pairs."""
    A, B = np.asarray(A, float), np.asarray(B, float)
    L = float(np.linalg.norm(B - A))
    z = (A - B) / L  # up
    down = lambda s: A - z * s
    out = []
    face = unit(np.asarray(face, float) - z * (np.asarray(face, float) @ z))

    def links(s0, s1):
        n = max(1, round((s1 - s0) / .20))
        p = (s1 - s0) / n
        for i in range(n):
            out.append(("link", link(down(s0 + (i + .5) * p), z, (i % 2) * np.pi / 2, long=p + .030, n=20, sides=8) if kind == "elephant" else link(down(s0 + (i + .5) * p), z, (i % 2) * np.pi / 2, long=p + .030, n=16 if kind == "peacock" else 12)))
    def rod(s0, s1):
        p = s1 - s0
        q = np.array([(.0, .0), (.024, .035), (.0135, .065), (.0135, p / 2 - .04), (.028, p / 2), (.0135, p / 2 + .04), (.0135, p - .065), (.024, p - .035), (0, p)])
        out.extend(("cast", m) for m in spun(q, down(s1), z, 5))

    def eye(s0):
        out.append(("cast", link(down(s0), z, 0, long=.088, wide=.080, thick=.0125, n=7, sides=3)))
    if kind == "twist":  # square bars, twisted while they were hot, hooked eye into eye
        n = 3
        cuts = np.linspace(0, L, n + 1)
        for a, b in zip(cuts[:-1], cuts[1:]):
            eye(a + .028)
            e = .052 if b > L - .01 else .012  # the bar above is forged onto the next eye
            out.extend(("cast", m) for m in twisted(down(b - e), z, b - a - .052 - e))
        eye(L - .028)
        return out
    if kind == "beads":  # turned balls on a rod, large in the middle, small at the ends
        for i, (a, b) in enumerate(((0, L * .5), (L * .5, L))):
            eye(a + .028)
            e = .052 if i else .012
            p = b - a - .052 - e
            m = p / 2
            q = [(0, 0), (.022, .012), (.010, .034)]
            for y, r in ((-.150, .017), (-.092, .026), (0, .043), (.092, .026), (.150, .017)):
                q += [(.010, m + y - r * .95), (r * .80, m + y - r * .58), (r, m + y), (r * .80, m + y + r * .58), (.010, m + y + r * .95)]
            q += [(.010, p - .034), (.022, p - .012), (0, p)]
            out.extend(("cast", m_) for m_ in spun(np.array(q), down(b - e), z, 9))
        eye(L - .028)
        return out
    fine = fine or kind in ("peacock", "leaves")
    if not fine:  # beyond the nearest: rods with hooks, and between them what gives the swing its name
        parts = 3 if kind == "rods" else 2
        half = {"rods": 0, "bells": .085, "rosettes": .088}[kind]
        cuts = [(i + 1) * L / parts for i in range(parts - 1)]
        s0 = .0
        eye(.028)
        for c in cuts:
            rod(s0 + .052, c - half - (.026 if half else .024))
            if half:
                if kind == "bells":
                    for m in bell(down(c), z, 7):
                        out.append(("cast", m))
                elif kind == "rosettes":
                    out.extend(("cast", m) for m in rosette(down(c), z, face, R=.115 if keen else .098, n=24 if keen else 16))
                else:
                    out.extend(("cast", m) for m in animal(kind, down(c + .100), z, face, flip=flip))
                eye(c - half)
            eye(c + half)
            s0 = c + half - .026
        rod(s0 + .052, L - .052)
        eye(L - .028)
        return out
    # what is threaded between the links: (middle from above, half its height)
    if kind == "bells":
        at, half = np.array([.27, .66]) * L, .085
    elif kind == "rosettes":
        at, half = np.array([.27, .66]) * L, .082
    elif kind == "leaves":
        at, half = np.array([.19, .50, .81]) * L, .092
    elif kind == "peacock":
        at, half = np.array([.36]) * L, .112
    else:
        at, half = np.array([.20, .62]) * L, .112
    s = 0.0
    for i, m in enumerate(at):
        links(s, m - half + .012)
        if kind == "bells":
            out.extend(("cast", m_) for m_ in bell(down(m), z, 12))
        elif kind == "rosettes":
            out.extend(("cast", m_) for m_ in rosette(down(m), z, face, n=16))
        elif kind == "leaves":
            out.extend(("cast", m_) for m_ in leaf(down(m), z, face))
        else:
            out.extend(beast(kind, down(m + .100), z, face, flip=flip, near=kind == "elephant"))
        s = m + half - (-.004 if kind in ("elephant", "peacock", "horse") else .012)
    links(s, L)
    return out


def edge_loop(w, d, r=.05, n=3, cut=None):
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
        k = (cut or max(1, int((w - 2 * r) / .55))) if abs(q[0] - p[0]) > .5 else 1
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
    q = np.array([(-.105, 0), (-.030, 0), (-.008, -.007), (0, -.024), (0, -th + .020), (-.030, -th)])
    v = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    i = edge_loop(w - .21, d - .21, .008, cut=int((w - .10) / .55))  # the corners of the inner line are sharp, or it would fold over itself
    P = np.stack([np.concatenate([i, i[:1]]) if e < -.05 else np.concatenate([o + n * (e - worn[:, None] * (e > -.05)), (o + n * (e - worn[:, None] * (e > -.05)))[:1]]) for e, _ in q])
    Y = q[:, 1:] - np.r_[worn, worn[0]][None] * .6 * (q[:, 1:] > -.03) * (q[:, :1] > -.05)
    P = np.stack([P[..., 0], Y, P[..., 1]], -1)
    N = np.zeros_like(P)
    pn = np.array([(0, 1), (.05, 1), (.6, .8), (1, .15), (1, -.15), (0, -1)], float)
    nn = np.concatenate([n, n[:1]])
    N[..., 0], N[..., 1], N[..., 2] = pn[:, :1] * nn[:, 0], pn[:, 1:], pn[:, :1] * nn[:, 1]
    T = np.stack([np.repeat(s[None], len(q), 0), np.repeat(v[:, None], len(c), 1)], -1)
    band = {"teak": "teak", "lacquer": "lacquer", "inlay": "inlay", "clad": "mould"}[kind]
    # four sides, mitred at the corners: the pattern runs straight along each and is not drawn together at the turn
    out, N = [], unit(N)
    mid_ = [int(np.argmax(o @ np.array(e))) for e in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
    for a_, b_, way in zip(mid_, [*mid_[1:], mid_[0] + len(o)], ((-1, 0), (0, -1), (1, 0), (0, 1))):
        j = np.arange(a_, b_ + 1) % len(o)
        t = P[:, j][..., [0, 2]] @ np.array(way, float)
        out.append((band, grid(P[:, j], N[:, j], np.stack([t, T[:, :1, 1].repeat(len(j), 1)], -1))))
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


def cushion(c, w, d, h, dye, turn=0.0, quarter=0, coarse=False):
    """A filled cushion of the form that fits best, brought to its size; quarter turns it, so that no two show the same folds. Gives (skin, shape) pairs."""
    if quarter % 2 and abs(w - d) < .06:
        w, d, turn = d, w, turn + np.pi / 2
    turn += np.pi * (quarter // 2)
    form = "pad" if w > 2 or h < .09 and w > 1.4 else min(("small", "mid", "long"), key=lambda k: abs(math.log(w / sewn.FORMS[k][0])) + abs(math.log(d / sewn.FORMS[k][1])))
    W, D, h0 = sewn.FORMS[form]
    k = np.array([w / W, h / h0, d / D])
    out = []
    for under in (False, True):
        P, N, T, F = sewn.net(form, under, coarse)
        out.append((f"{form}-{dye}", rooms.moved((P * k, unit(N / k), T, F), c, turn)))
    return out


def bolster(c, r, long, dye, n=28):
    """A round bolster, its ends drawn together with a cord, along d."""
    h = long / 2
    q = np.array([(.012, -h + .012), (.045, -h + .001), (.080, -h + .004), (.097, -h + .024), (.100, -h + .050), (.093, -h + .062), (.103, -h + .080), (r, -h + .14), (1.015 * r, 0)])
    q = q if n > 24 else q[[0, 2, 4, 5, 6, 7, 8]]
    q = np.concatenate([q, (q[:-1] * [1, -1])[::-1]])
    out = []
    v0 = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    a = np.linspace(0, TAU, n + 1)
    e = np.stack([np.cos(a), np.sin(a), 0 * a], -1)
    P = np.asarray(c) + q[:, :1, None] * e + q[:, 1:, None] * np.array([0, 0, 1.0])
    P[..., 1] = np.asarray(c)[1] - r + (P[..., 1] - np.asarray(c)[1] + r) * .97
    N, _ = profile(q)
    T = np.stack([np.repeat(a[None] / TAU * .66, len(q), 0), np.repeat(v0[:, None] / v0[-1] * .94, n + 1, 1)], -1)
    out.append((f"roll-{dye}", grid(P, N[:, :1, None] * e + N[:, 1:, None] * np.array([0, 0, 1.0]), T)))
    out += [("cast", m) for z in (-1, 1) for m in spun(np.array([(.020, 0), (.022, .006), (.012, .014), (0, .016)]), np.asarray(c) + [0, 0, z * (h - .012)], (0, 0, z), 10)]
    return out


def coil(c, R, dye, n=20, sides=8):
    """A cloth wound into a ring: what is round below sits in it."""
    r = float(np.clip(.30 * R, .011, .034))
    a, b = np.linspace(0, TAU, n + 1)[:, None], np.linspace(0, TAU, sides + 1)[None]
    fat = r * (1 + .07 * np.sin(a * 5 + b) + .05 * np.sin(a * 3 - 2 * b))  # wound, so never quite even
    N = np.stack([np.cos(a) * np.cos(b), np.sin(b) + 0 * a, -np.sin(a) * np.cos(b)], -1)
    P = np.asarray(c) + np.stack([R * np.cos(a) + 0 * b, .78 * r + 0 * a * b, -R * np.sin(a) + 0 * b], -1) + fat[..., None] * N * [1, .85, 1]
    T = np.stack([a / TAU * .66 * max(1, round(R * TAU / .66)) + 0 * b, .30 + r * b + 0 * a], -1)
    return [(f"roll-{dye}", grid(P, N, T))]


def lamp(at, y):
    """A small oil lamp on a rod, its spout towards the visitor. Gives the shape and where it burns."""
    x, top, d = at
    q = np.array([(0, -.050), (.014, -.034), (.052, -.006), (.068, .020), (.050, .008), (.010, -.002), (.018, .055), (.006, .085), (.005, top - y)])
    return spun(q, (x, y, d), Z, 7), (x, y + .024, d + .058)


def hook(u, y0, ring_y):
    """A strap round the beam, a turned drop and an open hook that carries a ring."""
    out = [("cast", m) for m in spun(np.array([(.150, -.028), (.160, 0), (.150, .028)]), (u, y0, 0), (1, 0, 0), 10)]
    out += [("cast", m) for m in spun(np.array([(.012, -.160), (.036, -.105), (.022, -.080), (.052, -.040), (.030, 0)]), (u, y0 - .135, 0), Z, 6)]
    a = np.linspace(rad(100), rad(385), 7)
    m = np.array([u, y0 - .335, 0])
    out.append(("cast", tube(m + .042 * (np.cos(a)[:, None] * [1.0, 0, 0] + np.sin(a)[:, None] * [0, 1.0, 0]), np.linspace(.016, .008, 7), 4, up=(0, 0, 1))))
    return out


def beam(L, shift=0.0):
    """Turned teak from pillar to pillar, in brass where it lies in them."""
    h = L / 2
    r = .135
    q = [(r * .92, -h), (r * .92, -h + .62), (r * 1.10, -h + .70), (r * .86, -h + .80), (r, -h + 1.0), (r, h - 1.0), (r * .86, h - .80), (r * 1.10, h - .70), (r * .92, h - .62), (r * .92, h)]
    out = [("teak", m) for m in spun(np.array(q), (shift, BEAM, 0), (1, 0, 0), 10)]
    for e in (-1, 1):
        out += [("strip", m) for m in spun(np.array([(r * .93, -.07), (r * 1.07, -.05), (r * 1.07, .05), (r * .93, .07)]), (shift + e * (h - .56), BEAM, 0), (1, 0, 0), 10)]
    return out


def betel(at, lying):
    """A betel box of a hand's length, its lid laid open against it, two small cups beside: ours, plainly made."""
    x, y, z = at
    out = []
    a = np.linspace(0, TAU, 49)
    n = np.stack([np.cos(a), 0 * a, -np.sin(a)], 1)
    side = np.stack([np.asarray(at) + .096 * n + [0, h, 0] for h in (.004, .096)])
    out.append(("box", grid(side, np.stack([n, n]), np.stack([np.stack([a / TAU * .604, 0 * a + h], 1) for h in (.004, .096)]))))
    for q in ([(0, 0), (.088, 0), (.096, .004)], [(.096, .096), (.101, .099), (.100, .103), (.096, .105), (.088, .101), (.086, .042), (0, .040)]):
        out += [("cast", m) for m in spun(np.array(q), at, Z, 32)]
    t = unit(np.array([-.88, .50, 0]))
    out += [("cast", m) for m in spun(np.array([(.100, -.014), (.103, 0), (.098, .010), (.060, .026), (.016, .032), (.012, .044), (0, .052)]), (x - .118, y + .098, z), t, 32)]
    out += [("cast", m) for m in spun(np.array([(.0, .024), (.060, .017), (.098, .006), (.100, -.014)])[::-1], (x - .118, y + .098, z), t, 32)]
    for a in (.5, 2.6, 4.7):  # the little boxes inside
        c = (x + .046 * math.cos(a), y + .042, z + .046 * math.sin(a))
        out += [("cast", m) for m in spun(np.array([(.034, 0), (.036, .034), (.030, .046), (.008, .050), (.009, .055), (.006, .059), (0, .060)]), c, Z, 20)]
    for dx, dz in ((.118, .112), (.040, .150)):
        out += [("cast", m) for m in spun(np.array([(0, 0), (.022, 0), (.024, .006), (.034, .030), (.037, .058), (.040, .062), (.035, .060), (.032, .036), (.026, .026), (0, .024)]), (x + dx, lying(x + dx, z + dz, .05) - .003, z + dz), Z, 24)]
    return out


def dented(M, u, z, r, deep):
    """Where somebody sat or leaned a moment ago: a hollow in the cloth, its rim pushed up a little."""
    P, N, T, I = M
    if N[:, 1].mean() < 0:
        return M
    P, N = P.copy(), N.copy()
    dx, dz = (P[:, 0] - u) / r[0], (P[:, 2] - z) / r[1]
    q = dx ** 2 + dz ** 2
    f = lambda q: -deep * (np.exp(-q) - .55 * q * np.exp(-q * .9) * .62)
    g = (f(q + 1e-3) - f(q)) / 1e-3
    P[:, 1] += f(q)
    N = unit(N - np.stack([g * 2 * dx / r[0], 0 * g, g * 2 * dz / r[1]], 1) * N[:, 1:2])
    return P, N, T, I


def shawl(u, y, front, skin, seed, w=.40, back=.30, drop=.36, pad=.065, thick=.070):
    """A cloth thrown down and left: it lies on the seat and falls over the front edge in folds. y is the height of the seat's cloth, front the board's edge."""
    e = front + .012
    path = np.array([(front - pad - back, y + .006), (front - pad - back * .5, y + .010), (front - pad - .06, y + .008), (front - pad + .004, y - .012), (front - pad + .030, y - thick * .75), (front - .012, y - thick - .002), (e, y - thick - .022), (e + .008, y - thick - .08), (e + .004, y - thick - drop * .55), (e + .010, y - thick - drop)])
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(path, axis=0).T))]
    t = np.linspace(0, 1, 17)
    g = np.interp(s, [0, back * .8, s[-1]], [.35, .55, 1.0])[:, None]
    rng = np.random.default_rng(seed)
    a, b = rng.uniform(0, TAU, 2)
    fold = .010 * np.sin(t * TAU * 3.1 + a + .5 * np.sin(s[:, None] * 5)) + .007 * np.sin(t * TAU * 5.3 + b - s[:, None] * 2)
    gather = np.interp(s, [0, back, s[-1]], [1.0, .88, .78])[:, None]
    d = unit(np.gradient(path, axis=0))
    n = np.stack([-d[:, 1], d[:, 0]], 1)  # away from the seat
    n = np.where((n[:, :1] + n[:, 1:]) < 0, -n, n)
    h = g * (fold + .014)
    x = u + w * ((t - .5) * gather + .035 * np.sin(s[:, None] * 6 + a) + .10 * (s[:, None] - .2) * np.sign(b - np.pi))
    P = np.stack([x + .3 * g * .012 * np.cos(t * TAU * 3.1 + a), path[:, 1:] + n[:, 1:] * h - .012 * g * (np.abs(t - .5) > .47) * (n[:, 1:] > .5), path[:, :1] + n[:, :1] * h], -1)
    T = np.stack([np.repeat(t[None] * w, len(s), 0), np.repeat(s[:, None], len(t), 1)], -1)
    out = smooth_grid(P, T, np.array([u, y + 3.0, front + 3.0]))
    P2, N2, T2, I2 = out
    I2 = np.asarray(I2)
    I2 = I2[P2[I2][:, :, 1].min(1) < y - thick]  # its back is seen only where it hangs free
    k, I2 = np.unique(I2, return_inverse=True)
    P2, N2, T2, I2 = P2[k], N2[k], T2[k], I2.reshape(-1, 3)
    return [(skin, out), (skin, (P2 - N2 * .0025, -N2, T2, I2[:, ::-1]))]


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


def swing(R, at, m, L, look, works, empty=False, open_=(), seed=0, name="", fine=False, shift=0.0):
    """Hangs one swing in ring R: at = middle of its beam in plan, m its bearing, L the beam's length; works = [(id, size)] from left to right. Gives where each work stands."""
    kind, wood, w, d, h, turn, cloths = look
    part = "@swing" if empty else ""  # what moves has skins of its own name
    X, F = np.array([math.cos(m), 0, math.sin(m)]), np.array([-math.sin(m), 0, math.cos(m)])
    base = np.array([at[0], 0, at[1]])

    def put(skin, M, name, dens=1.0):
        P, N, T, I = M
        g = lambda q: q[:, :1] * X + q[:, 1:2] * Z + q[:, 2:] * F
        L = None
        if skin.startswith("cast"):  # one plain colour: its picture is laid on from whichever side a face looks, so nothing is pulled long; the light keeps the shape's own chart
            I = np.asarray(I)
            way = np.abs(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])).argmax(1)
            k, f = np.unique((I + len(P) * way[:, None]).ravel(), return_inverse=True)
            w, k = k // len(P), k % len(P)
            flat = np.stack([P[:, [2, 1]], P[:, [0, 2]], P[:, [0, 1]]])[w, k]
            P, N, L, T, I = P[k], N[k], T[k], flat, f.reshape(-1, 3)
        R.add(skin, (base + g(P), g(N), T, I), name, dens, L=L)
    c, s = math.cos(rad(turn)), math.sin(rad(turn))
    tw = lambda p: np.stack([p[..., 0] * c + p[..., 2] * s, p[..., 1], -p[..., 0] * s + p[..., 2] * c], -1)
    H = BEAM - .37
    r_ = lambda u, d_: [round(float(v), 3) for v in (base + tw(np.array([u, 0, d_])) @ np.stack([X, Z, F]))[[0, 2]]]
    R.more.setdefault("blocked", []).append({"what": "swing", "floor": R.Y, "high": round(h + .3, 2), "poly": [r_(-w / 2 - .02, -d / 2 - .02), r_(w / 2 + .02, -d / 2 - .02), r_(w / 2 + .02, d / 2 + .02), r_(-w / 2 - .02, d / 2 + .02)]})
    near = kind == "elephant"  # the swing at the north door, finished to be seen from half a metre

    def hung(p):  # what lies on the board is turned with it
        return tw(np.asarray(p, float))

    def lay(skin, M, name, dens=1.0):
        P, N, T, I = M
        put(skin + part, (hung(P), hung(N), T, I), name, dens)
    for k, M in beam(L, shift):
        put(k, M, "swing beam", .8)
    e = w / 2 - .20
    for x in (-e, e):
        for k, M in hook(x, BEAM, 0):
            put(k, M, "swing hooks", .6)
        put("cast", link((x, H - .035, 0), (0, 1, 0), np.pi / 2, long=.13, wide=.13, thick=.015, n=8, sides=3), "swing hooks", .6)
        for f in (-1, 1):
            B = hung([x, h + .045, f * (d / 2 - .055)])
            A = np.array([x, H - .085, f * .028])
            for k, M in chain(kind, A, B, (0, 0, 1), flip=1 if x < 0 else -1, fine=fine, keen=empty):
                put(k + part, M, "swing chains", .5)
            t = tube(np.array([A, B]), .020, 3)
            g = lambda q: q[:, :1] * X + q[:, 1:2] * Z + q[:, 2:] * F
            R.instead("cast", (base + g(t[0]), g(t[1]), t[2], t[3]), "rods from afar")
            for M in spun(np.array([(.034, 0), (.026, .014), (0, .030)]), (x, h, f * (d / 2 - .055)), Z, 8):
                lay("cast", M, "swing fittings", .5)
    for k, M in board(w, d, wood, seed=seed):
        lay(k, (M[0] + [0, h, 0], *M[1:]), "swing board")
    if empty:
        for k, M in cushion((-.12, h, 0), .50, d - .12, .10, cloths[0]):
            lay(k, M, "swing cushions")
        for k, M in folded((.50, h + .002, .02), "ochre", w=.26, d=.30, turn=.2):
            lay(k, M, "swing cloth")
        at_ = base + (H - .02) * Z
        R.ghosts += [f"{R.me}-{k}@swing" for k in ("cast", "teak", f"mid-{cloths[0]}", "ochre")]
        low = H - .02 - h + .05
        R.motion = {"parts": [dict(part="swing", kind="swing", at=[round(float(v), 4) for v in at_ + R.Y * Z], axis=[round(float(v), 5) for v in X], period=round(TAU * math.sqrt(low / 9.81), 2), angle=2.6, ease="never twice")],
                    "shade": dict(part="swing", floor=f"{R.me}-floor", at=[round(float(v), 4) for v in base + R.Y * Z], along=[round(float(v), 5) for v in X], wide=w, deep=d, hangs=round(low, 3), soft=.17, dark=.42)}
        return {}
    if near or kind == "peacock":
        for e in (-1, 1):  # the cast beasts at both ends, picked out of the dark
            p = base + X * e * (w / 2 - .12) + Z * (1.95 if near else 2.45)
            R.light("figures", "SPOT", (p + F * 2.1 + X * e * -.9 + Z * 1.15).tolist(), 85, (1, .82, .56), .05, p.tolist(), wide=30, blend=1.0)
    pad = .075
    for k, M in cushion((0, h - .002, 0), w - .24, d - .13, pad, cloths[0]):
        if M[1][:, 1].mean() > 0:
            for e in (-1, 1):  # the seat is not new: it has given way where one sits
                M = dented(M, e * w * .27, .05, (.30, .24), .010 + .004 * ((seed + e) % 3))
            ground = M[0]
        lay(k, M, "undersides of cushions" if M[1][:, 1].mean() < 0 else "swing cushions")
    lay_y = h + pad - .006
    def lying(x_, z_, r):
        """How high the tufted cloth is under a small thing."""
        far = np.hypot(ground[:, 0] - x_, ground[:, 2] - z_)
        near_ = far < max(r, np.sort(far)[3])
        return float(ground[near_, 1].max())
    wide = [max(q[1][0], q[1][2]) for q in works]
    gap = min(.32, (w - 1.50 - sum(wide)) / max(1, len(works) - 1))
    x = -(sum(wide) + gap * (len(works) - 1)) / 2
    tops = {}
    for e in (-1, 1):  # what else lies there: a bolster, or for once a thing of the house in its true size
        thing = AT_HAND.get((name, e), "bolster" if w > 2.65 else None)
        if thing in ("bolster", "pushed"):  # pushed: as somebody left it who got up
            for k, M in bolster((0, 0, 0), .105, d - .22 if thing == "bolster" else .56, cloths[(seed + e) % len(cloths)], 48 if near else 28):
                a = 0 if thing == "bolster" else e * rad(27)
                lay(k, rooms.moved(M, (e * (w / 2 - .40), lay_y + .100, 0 if not a else -.05), a), "swing cushions")
        elif thing == "shawl":
            for k, M in shawl(e * (w / 2 - .42), lay_y + .004, d / 2, next(c_ for c_ in (*cloths[::-1], "ochre", "indigo") if c_ in ("indigo", "madder", "ochre") and c_ != cloths[0]), seed + 5):
                lay(k, M, "swing cloth")
        elif thing == "betel":
            for k, M in betel((e * (w / 2 - .68), lay_y - .002, d / 2 - .27), lying):
                lay(k, M, "betel box", 1.5)
            p = base + tw(np.array([e * (w / 2 - .62), lay_y + .05, d / 2 - .25]))[[0, 1, 2]] @ np.stack([X, Z, F])
            R.light("works", "SPOT", (p + F * 2.3 + Z * (3.75 - p[1])).tolist(), 230, (1, .92, .80), .03, p.tolist(), wide=13, blend=.9)
        elif thing == "cloth":
            for k, M in folded((e * (w / 2 - .46), lay_y - .002, .06), next(c_ for c_ in cloths[::-1] if c_ in ("indigo", "madder", "ochre")), turn=.25 * e):
                lay(k, M, "swing cloth")
    for i, (n, v) in enumerate(works):
        u = x + wide[i] / 2
        x += wide[i] + gap
        # the middle of a work comes to the height of the eyes as far as cushions can bring it
        top = float(np.clip(1.40 - v[1] / 2, h + pad + .07, h + pad + .30))
        top = HIGH.get(n, top)
        up = top - lay_y
        cw, cd = max(v[0] + .16, .30), min(max(v[2] + .16, .30), d - .10)
        z = [.02, -.03, .03, -.01][(i + seed) % 4]
        n_ = 1 if up < .14 else 2
        if n in open_:  # nothing lies here yet: a cushion from which somebody has just got up
            q = min(.50, wide[i] + gap)
            for k, M in cushion((u, lay_y, z), q, min(q, d - .16), .125, cloths[1 + (i + seed) % 2], rad([9, -13, 16, -8][(i + seed) % 4]), seed + i):
                lay(k, dented(M, u + .02, z + .03, (q * .30, q * .26), .050), "undersides of cushions" if M[1][:, 1].mean() < 0 else "swing cushions")
            n_ = 0
        for j in range(n_):
            t = up / n_
            g = 1 + .16 * (n_ - 1 - j)
            sunk = .18 * t * j  # the upper one sinks into the lower
            for k, M in cushion((u, lay_y + j * t - sunk, z), min(cw * g, wide[i] + gap + .06), min(cd * g, d - .10), t + sunk, (("indigo", "madder") if near else cloths[1:])[(i + seed) % 2] if j == n_ - 1 else ("ochre" if near else cloths[1:][(i + seed + 1) % 2]), rad([4, -3, 5, -6][(i + j + seed) % 4]), seed + i * 3 + j, coarse=not near and j < n_ - 1):
                if j == n_ - 1 and n not in FEET and n not in RINGS and M[1][:, 1].mean() > 0:  # the weight of the work presses the cloth down under it
                    P = M[0].copy()
                    on = (np.abs(P[:, 0] - u) < v[0] / 2 + .02) & (np.abs(P[:, 2] - z) < v[2] / 2 + .02)
                    P[on, 1] = np.minimum(P[on, 1], top - .010)
                    M = (P, *M[1:])
                lay(k, M, "undersides of cushions" if M[1][:, 1].mean() < 0 else "swing cushions")
        if n in FEET and n not in open_:  # what stands on feet gets a small turned board, or it would sink into the cloth
            q = max(wide[i] / 2 + .012, .05)
            for M in spun(np.array([(q * .9, 0), (q, .003), (q, .009), (q * .97, .012)]), (u, top - .010, z), Z, 36):
                lay("teak", M, "swing boards under feet")
            lay("teak", disc(q * .97, .012, (u, top - .010, z), 36), "swing boards under feet")
        for s_, R_ in RINGS.get(n, ()):
            for k, M in coil((u + s_, top - .004, z), R_, "madder" if (i + seed) % 2 == 0 else "ochre", 36):
                lay(k, M, "swing cushions")
        top += .010 if n in RINGS else 0
        p = tw(np.array([u, top - .004, z]))
        p = base + p[0] * X + p[2] * F
        tops[n] = (float(p[0]), top + (.002 if n in FEET else -.004), float(p[2]))
    for x, y in ((-w / 2 - .34, 2.34), (w / 2 + .34, 2.46)):
        M, f = lamp((x, BEAM - .13, .0), y)
        for q in M:
            put("cast", q, "swing lamps", .5)
        R.flame(base + f[0] * X + f[1] * Z + f[2] * F, 1.2)
    return tops
