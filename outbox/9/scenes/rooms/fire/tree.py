"""The casting tree: what comes out of the ground when a founder breaks the mould. A cup, a stem and straight runners of even bore, joined sharply; vents as thin rods; bright faces where pieces were cut off. The works lie in the opened halves of clay moulds that still hang on it."""
import math

import numpy as np

import layout
from layout import *
from shape import *

ROD, STEM, VENT = .046, .088, .0105
# the outline of a mould: half width and height, mouth down, like a bell
BELL = np.array([(.560, 0), (.525, .09), (.470, .27), (.425, .55), (.395, .90), (.365, 1.17), (.315, 1.33), (.220, 1.44), (.100, 1.485), (0, 1.495)])
SKIN, FIRED, COAT = .040, .034, .022  # the clay from outside to inside: coarse and pale, burnt red, black where the metal lay
WIDE = SKIN + FIRED + COAT


def inside(k):
    """The outline drawn in by k, its foot k higher."""
    P = BELL
    t = np.gradient(P, axis=0)
    n = unit(np.stack([-t[:, 1], t[:, 0]], -1))
    Q = P + n * k
    Q[:, 0] = np.maximum(Q[:, 0], .012)
    Q[-1, 0] = 0
    Q[0] = (P[0, 0] - k * 1.02, k)
    return Q


def half(s, skin, L, k, out, name="mould", n=9, y0=0.0, only=None):
    """Half a turned body behind the plane z = 0."""
    g = np.linspace(-np.pi / 2, np.pi / 2, n)
    t = np.gradient(L, axis=0)
    m = unit(np.stack([t[:, 1], -t[:, 0]], -1)) * out
    P = np.stack([L[:, :1] * np.sin(g) * k, np.repeat(L[:, 1:] * k + y0, n, 1), -L[:, :1] * np.cos(g) * k], -1)
    N = np.stack([m[:, :1] * np.sin(g), np.repeat(m[:, 1:], n, 1), -m[:, :1] * np.cos(g)], -1)
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L * k, axis=0), axis=1))]
    grid(s, name, skin, P, N, np.stack([np.repeat((g * .42 * k)[None], len(L), 0), np.repeat(l[:, None], n, 1)], -1), only=only)


def mould(k=1.0, seed=0, far=False):
    """An opened half of a clay mould, cut face to the front, foot at y 0. Behind: iron hoops, wire and seams through which light comes."""
    s = Parts()
    A, B, C, D = inside(0), inside(SKIN), inside(SKIN + FIRED), inside(WIDE)
    half(s, "claycoat", A, k, 1)
    half(s, "claydark", D, k, -1)
    for sk, u, v in (("claycoat", A, B), ("clayfired", B, C), ("claydark", C, D)):  # the cut face, three burnt layers
        for sg in (-1, 1):
            P = np.stack([np.column_stack([sg * u[:, 0], u[:, 1], 0 * u[:, 0]]), np.column_stack([sg * v[:, 0], v[:, 1], 0 * v[:, 0]])]) * k
            grid(s, "mould", sk, P, np.broadcast_to([0., 0, 1], P.shape), P[..., :2])
        a, b = u[0], v[0]  # along the foot
        P = np.array([[(-a[0], a[1], 0), (a[0], a[1], 0)], [(-b[0], b[1], 0), (b[0], b[1], 0)]]) * k
        grid(s, "mould", sk, P, np.broadcast_to([0., 0, 1], P.shape), P[..., :2])
    g = np.linspace(-np.pi / 2, np.pi / 2, 9)
    for sk, r, y, up in (("claydark", D[0, 0], D[0, 1], 1), ("claycoat", A[0, 0], 0, -1)):
        P = np.stack([np.stack([r * f * np.sin(g), np.full(9, y), -r * f * np.cos(g)], -1) for f in (0, 1)]) * k
        grid(s, "mould", sk, P, np.broadcast_to([0., up, 0], P.shape), P[..., [0, 2]])
    r_at = lambda y: float(np.interp(y, A[:, 1], A[:, 0]))
    for x, y in ((-1, .20), (1, .20), (-1, 1.02), (1, 1.02)):  # keys, so that the two halves closed in one way only
        c = np.array([x * (r_at(y) - SKIN * .5), y, 0]) * k
        if (x > 0) == (y < .5):
            spun(s, "mould", "claycoat", np.array([(.015, 0), (.009, .016), (0, .018)]) * k, c, (0, 0, 1), 8)
        else:
            disc(s, "mould", "claydark", c + [0, 0, .001], (0, 0, 1), .015 * k, 8)
    for y, w in ((.12, .045), (.62, .035), (1.10, .035)):
        r0, r1 = r_at(y - w / 2) + .002, r_at(y + w / 2) + .002
        a = np.linspace(-np.pi / 2, np.pi / 2, 13)
        e = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
        up = np.array([0, 1., 0])
        for (ra, ya), (rb, yb), nn in (((r0 + .010, y - w / 2), (r1 + .010, y + w / 2), e), ((r1, y + w / 2), (r1 + .010, y + w / 2), 0 * e + up), ((r0, y - w / 2), (r0 + .010, y - w / 2), 0 * e - up)):
            P = np.stack([e * ra + up * ya, e * rb + up * yb]) * k
            grid(s, "mouldiron", "blackiron", P, np.stack([nn, nn]), np.stack([np.repeat((a * .45 * k)[None], 2, 0), np.repeat(np.array([[0.], [w * k]]), 13, 1)], -1))
        for sg in (-1, 1):  # ears with a wedge, where the other half was drawn tight
            c = np.array([sg * (r_at(y) + .030), y, -.018]) * k
            block(s, "mouldiron", "blackiron", (c[0] - .030 * k, c[0] + .030 * k), (c[1] - w * k * .6, c[1] + w * k * .6), (c[2] - .010, c[2] + .010), .003, under=True)
    rng = np.random.default_rng(seed)
    for i, a in enumerate(np.radians((-62, -24, 20, 58))):  # wire from foot to crown
        y = A[1:-1, 1]
        c = np.stack([(A[1:-1, 0] + .004) * np.sin(a), y, -(A[1:-1, 0] + .004) * np.cos(a)], -1) * k
        tube(s, "mouldiron", "handiron", c, .0045, 4, up=(math.sin(a), 0, -math.cos(a)))
    for a0 in (-43, 3, 41):  # seams in the clay
        y = np.linspace(.17, .17 + rng.uniform(.55, .95), 9)
        a = np.radians(a0 + np.r_[0, np.cumsum(rng.uniform(-5, 5, 8))])
        r = np.interp(y, A[:, 1], A[:, 0]) + .0008
        w = .0065 * np.sin(np.linspace(.15, np.pi - .1, 9)) + .001
        e = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
        t = np.stack([np.cos(a), 0 * a, np.sin(a)], -1)
        P = np.stack([e * r[:, None] + [0, 1, 0] * y[:, None] - t * w[:, None], e * r[:, None] + [0, 1, 0] * y[:, None] + t * w[:, None]]) * k
        P += .0015 * np.stack([e, e])
        grid(s, "seam", "seam", P, np.stack([e, e]), np.stack([np.repeat(y[None], 2, 0), np.stack([0 * y, 2 * w])], -1))
    return s


def runner_(s, a, b, r=ROD, n=8, skin="castskin", name="tree"):
    rod(s, name, skin, a, b, r, n)


def cut(s, a, d, r=.030, long=.055):
    """A gate from which a piece was cut: a short stub, its face bright."""
    d = unit(np.asarray(d, float))
    b = np.asarray(a, float) + d * long
    rod(s, "tree", "castskin", a, b, r, 8)
    disc(s, "tree", "cutbronze", b + d * .0004, d, r, 8)


def cup(s, y, R=.30, z=0.0):
    turned(s, "tree", "castskin", [(STEM, y - .42), (STEM * 1.05, y - .40), (R * .93, y - .07), (R, y - .05), (R, y), (R - .035, y), (R - .06, y - .045), (R * .45, y - .075), (.05, y - .13), (0, y - .135)], (0, 0, z), 20)  # the metal sank in the middle as it cooled


def coins(s, y0, n, step=.19, gone=(), far=.26, r=.075):
    """Round blanks left and right of the stem on short gates, as coins were cast; some are cut off already."""
    for i in range(n):
        for sg in (-1, 1):
            y = y0 + i * step
            a = np.array([sg * STEM * .8, y, 0])
            if (i, sg) in gone:
                cut(s, a, (sg, 0, 0), .020, .075)
                continue
            rod(s, "tree", "castskin", a, a + [sg * (far - r - STEM * .5), 0, 0], .015, 6)
            spun(s, "tree", "castskin", [(0, -.010), (r, -.010), (r + .003, 0), (r, .010), (0, .010)], (sg * (far + r * .3), y, 0), (0, 0, 1), 16)


def vents(s, p, y, k):
    for x, dz, dy in ((-.24, -.10, 0), (.24, -.10, .13)):
        runner_(s, (p[0] + x * k, p[1] + 1.36 * k, p[2] + dz * k), (p[0] + x * k, y + dy, p[2] + dz * k), VENT, 5)


FOOT = .20  # how high the work's own gate rises over the foot of the mould


def east(seed=0, high=5.9):
    """A tree with three moulds. Returns the shapes and, for each work, where it stands and how it is turned."""
    s, seats = Parts(), []
    run = lambda a, b, r=ROD, n=8: runner_(s, a, b, r, n)
    rod(s, "tree", "castskin", (0, -.05, 0), (0, high - .40, 0), STEM, 14)
    turned(s, "tree", "blackiron", [(.22, 0), (.22, .018), (.17, .03), (.125, .035), (.12, .10), (STEM, .105)], (0, 0, 0), 16)
    cup(s, high)
    spots = ((0.0, .90, .66, 0, 1.20), (-1.56, .92, .46, 20, 1.02), (1.56, .92, .46, -20, 1.02))
    for i, (x, y, z, turn, k) in enumerate(spots):
        m = mould(k, seed + i)
        t = math.radians(turn)
        R = np.array([[math.cos(t), 0, math.sin(t)], [0, 1, 0], [-math.sin(t), 0, math.cos(t)]])
        for key, ps in m.p.items():
            s.p.setdefault(key, []).extend(((P @ R.T + [x, y, z]).astype(np.float32), (N @ R.T).astype(np.float32), T, I) for P, N, T, I in ps)
            s.m.setdefault(key, []).extend(m.m[key])
        at = lambda u, v, w: R @ (np.array([u, v, w]) * k) + [x, y, z]
        top, low = at(0, 1.47, -.20), at(0, .02, -.24)
        run((0, 4.05 if x else 3.55, 0), top + [0, .10 if x else .12, 0])  # from above into the crown
        run(top + [0, .16, 0], top - [0, .06, 0], ROD * 1.25)
        run((0, .30 if x else .52, 0), low)  # from below into the foot
        for sg in (-1, 1):
            a = at(sg * .24, 1.36, -.12)
            run(a, [a[0], high - (.55 if sg < 0 else .38) - abs(x) * .55, a[2]], VENT, 5)
        # the gate the work stands on
        a = at(0, WIDE * .5, -.10)
        b = at(0, 0, -.10) + [0, FOOT, 0]
        rod(s, "tree", "castskin", a, b, .052, 12)
        disc(s, "tree", "cutbronze", b + [0, .0004, 0], (0, 1, 0), .052, 16)
        # the lamp: a thin arm from the crown, a small shade
        tip = at(.0, 1.30, .50)
        run(at(0, 1.45, -.05), tip + [0, .03, 0], .008, 5)
        spun(s, "tree", "blackiron", [(.034, 0), (.030, .035), (.012, .055), (0, .057)], tip, unit(tip - b - [0, .1, 0]), 10)
        seats.append(dict(at=b, turn=turn, lamp=tip - .012 * unit(tip - b), behind=at(0, 0, -.27) + [0, FOOT, 0], k=k))
    coins(s, 4.36, 5, step=.22, gone=((1, 1), (3, -1), (4, 1)), far=.31, r=.088)
    for y, d in ((2.2, (-1, 0, .3)), (1.7, (1, 0, -.4)), (2.65, (.2, 0, -1)), (1.15, (-.3, 0, -1))):
        cut(s, np.array([0, y, 0]) + unit(np.array(d)) * STEM * .8, d)
    return s, seats


def west(arms, high=5.75):
    """A great tree by the machines: runners slope down over them and end in clay moulds with a lamp inside. `arms`: places in its own frame."""
    s, lamps = Parts(), []
    R = STEM * 1.5
    rod(s, "tree", "castskin", (0, -.05, 0), (0, high - .5, 0), R, 14)
    turned(s, "tree", "blackiron", [(.30, 0), (.30, .02), (.23, .035), (.18, .04), (.17, .14), (R, .145)], (0, 0, 0), 16)
    turned(s, "tree", "castskin", [(R, high - .55), (R * 1.05, high - .53), (.41, high - .09), (.44, high - .07), (.44, high), (.40, high), (.37, high - .055), (.19, high - .09), (.05, high - .17), (0, high - .175)], (0, 0, 0), 22)
    for i, p in enumerate(arms):
        p = np.asarray(p, float)
        d = unit(p * [1, 0, 1])
        a = np.array([0, high - .95 - .22 * (i % 2), 0])
        rod(s, "tree", "castskin", a, p + [0, .52, 0], ROD * 1.35, 9)
        rod(s, "tree", "castskin", p + [0, .60, 0], p + [0, .36, 0], ROD * 1.5, 9)
        L = BELL * .30 + [0, 0]
        turned(s, "mould", "claycoat", L, p, 16)
        turned(s, "mould", "clayfired", [(r - .020, y + .01) for r, y in L], p, 16, outward=False)
        turned(s, "mould", "claycoat", [(L[0, 0] - .020, 0), (L[0, 0], 0)], p, 16, outward=False)
        for y in (.05, .22):
            r = float(np.interp(y, L[:, 1], L[:, 0]))
            hoop(s, "mouldiron", "blackiron", p + [0, y, 0], r + .004, .008, 16, 4)
        ball_ = [(0, -.045), (.030, -.030), (.040, 0), (.028, .032), (.012, .05)]
        turned(s, "treelamp", "lampglass", ball_, p + [0, .11, 0], 10)
        for f in (.42, .74):
            q = a + (p + [0, .52, 0] - a) * f
            rod(s, "tree", "castskin", q, [q[0], high - .30 + .12 * (i % 2), q[2]], VENT * 1.3, 5)
        q = a + (p + [0, .52, 0] - a) * .58
        cut(s, q, (0, -1, .2), .032, .10)
        lamps.append(p + [0, .10, 0])
    coins(s, high - 1.95, 4, step=.26, gone=((0, 1), (2, -1)), far=.40, r=.11)
    return s, lamps


# ------------------------------------------------------------------ the bell

def outline(R, k=1.0):
    """The line of the building itself (plan: profile), from the lip to the crown, made so small that its lip has the radius R."""
    p = np.array(PLAN["profile"], float)[::-1]
    f = R / p[0, 0]
    q = (p - [0, p[0, 1]]) * f
    keep = [0]
    for i in range(1, len(q)):
        if np.linalg.norm(q[i] - q[keep[-1]]) > .075 or i == len(q) - 1:
            keep.append(i)
    return q[keep]


def bell(s, lights, R=1.30, base=.62):
    """The Great Bell in small, in its mould: the cope is taken away on one side, so that one sees the bell between cope and core."""
    L = outline(R)
    top = L[-1, 1]
    L = np.concatenate([L, [(L[-1, 0] * .72, top + .025), (.10, top + .045)]])
    n = 40
    # what it stands on: a ring of brick with the foot plate of iron
    turned(s, "bellmould", "brickb", [(R + .10, 0), (R + .10, base - .09)], n=n)
    turned(s, "bellmould", "blackiron", [(R + .10, base - .09), (R + .15, base - .085), (R + .15, base - .015), (R + .13, base), (0, base)], n=n)
    a0, share = math.radians(-118), .70  # the open side: towards the north door and the walk
    M = L + [0, base + .02]
    t = np.gradient(M, axis=0)
    m = unit(np.stack([t[:, 1], -t[:, 0]], -1))
    m *= np.sign(m[len(m) // 2, 0])
    O = M + m * .085
    O[0] = (R + .085, base)
    # the bell of dark bronze, whole
    turned(s, "greatbell", "bellbronze", M, n=n)
    for v in (.13, .30, .62, .82):
        r, y = np.interp(v * top, L[:, 1], M[:, 0]), base + .02 + v * top
        hoop(s, "greatbell", "bellbronze", (0, y, 0), r + .002, .009, n, 5)
    # the cope round two thirds of it
    turned(s, "bellmould", "claycoat", O, n=n, share=share, a0=a0)
    turned(s, "bellmould", "claydark", M + m * .012, n=n, share=share, a0=a0, outward=False)
    for g, sg in ((a0, -1), (a0 + 2 * math.pi * share, 1)):
        d, e = np.array([math.sin(g), 0, -math.cos(g)]), np.array([math.cos(g), 0, math.sin(g)]) * sg
        for sk, u, v in (("claydark", .012, .030), ("clayfired", .030, .055), ("claycoat", .055, .085)):
            P = np.stack([(M + m * w)[:, :1] * d + (M + m * w)[:, 1:] * [0, 1, 0] for w in (u, v)])
            grid(s, "bellmould", sk, P, np.broadcast_to(e, P.shape), np.stack([np.repeat(M[None, :, 0], 2, 0), np.repeat(M[None, :, 1], 2, 0)], -1))
    for v in (.10, .36, .66):
        r, y = float(np.interp(base + v * top, O[:, 1], O[:, 0])), base + v * top
        k = 32
        g = np.linspace(a0, a0 + 2 * math.pi * share, k)
        d = np.stack([np.sin(g), 0 * g, -np.cos(g)], -1)
        tube(s, "bellmould", "blackiron", d * (r + .006) + [0, y, 0], .017, 6, up=d)
    # crown, cup and vents
    y = base + top + .06
    turned(s, "bellmould", "claycoat", [(.30, y - .03), (.27, y + .10), (.16, y + .20), (.15, y + .30), (.24, y + .44), (.25, y + .48), (.20, y + .48), (.16, y + .42)], n=20)
    disc(s, "melt", "molten", (0, y + .425, 0), (0, 1, 0), .165, 18)
    for g in np.radians((20, 95, 165, 250, 320)):
        d = np.array([math.sin(g), 0, -math.cos(g)])
        rod(s, "bellmould", "castskin", d * .40 + [0, y - .10, 0], d * .40 + [0, y + .42 + .06 * math.sin(3 * g), 0], .013, 6)
    lights.append(dict(name="bellcup", kind="POINT", at=(0, y + .56, 0), power=26, colour=(1, .56, .20), size=.10))
    return y + .48


def ladle(s, lights, lip, top=7.0, tilt=24):
    """The ladle over the bell's cup, hung from the girders; it leans towards the cup, about to pour."""
    t = math.radians(tilt)
    c = np.array([.52, lip + 1.02, 0])
    ax = np.array([-math.sin(t), math.cos(t), 0])
    R, h = .36, .74
    spun(s, "ladle", "blackiron", [(0, -h * .5), (R * .80, -h * .5), (R * .86, -h * .46), (R, h * .5), (R + .02, h * .5), (R + .02, h * .5 + .02), (R - .037, h * .5 + .021)], c, ax, 26)
    for v in (-.18, .20):
        r = R * (.93 + v * .20)
        spun(s, "ladle", "blackiron", [(r - .02, v - .035), (r + .014, v - .035), (r + .014, v + .035), (r - .02, v + .035)], c, ax, 26)
    spun(s, "ladle", "clayfired", [(R - .037, h * .5 + .021), (R - .075, h * .5 + .010), (R - .085, 0)], c, ax, 22, outward=False)
    side = np.cross(ax, [0, 0, 1.])
    # the metal stands level in it
    g = np.linspace(0, 2 * np.pi, 25)
    lv = np.array([0, c[1] + .16, 0])
    P = np.stack([np.stack([c[0] - math.tan(t) * .16 + f * (R - .08) / math.cos(t) * np.cos(g), np.full(25, lv[1]), f * (R - .08) * np.sin(g)], -1) for f in (0, 1)])
    grid(s, "melt", "molten", P, np.broadcast_to([0., 1, 0], P.shape), P[..., [0, 2]])
    e = c + ax * h * .5 + side * -1 * 0
    lipat = c + ax * (h * .5 + .02) - np.array([math.cos(t), math.sin(t), 0]) * (R + .02)
    # a spout
    for k in (-1, 1):
        rod(s, "ladle", "blackiron", lipat + [.10, .0, k * .13], lipat + [-.09, -.02, k * .035], .014, 6)
    # trunnions, bail, chain, beam
    for k in (-1, 1):
        rod(s, "ladle", "handiron", c + [0, 0, k * (R - .02)], c + [0, 0, k * (R + .13)], .035, 10, ends=True)
        rod(s, "ladle", "blackiron", c + [0, 0, k * (R + .085)], c + [0, 1.02, k * (R + .06)], (.030, .026), 8)
    rod(s, "ladle", "blackiron", c + [0, 1.02, -(R + .10)], c + [0, 1.02, R + .10], .040, 10, ends=True)
    hoop(s, "ladle", "handiron", c + [0, 1.12, 0], .085, .020, 14, 6, axis=(1, 0, 0))
    y, i = c[1] + 1.20, 0
    while y < top - .30:
        hoop(s, "ladle", "handiron", (c[0], y + .055, 0), .046, .013, 9, 4, axis=(1, 0, 0) if i % 2 else (0, 0, 1))
        y, i = y + .078, i + 1
    spun(s, "ladle", "blackiron", [(0, -.05), (.15, -.05), (.17, 0), (.15, .05), (0, .05)], (c[0], top - .20, 0), (0, 0, 1), 18)
    # the wheel that tips it
    w = c + [0, 0, R + .20]
    hoop(s, "ladle", "handiron", w, .24, .014, 24, 6, axis=(0, 0, 1))
    for k in range(5):
        a = k * 2 * math.pi / 5
        rod(s, "ladle", "handiron", w, w + .24 * np.array([math.cos(a), math.sin(a), 0]), .010, 5)
    lights.append(dict(name="ladle", kind="POINT", at=tuple(c + [-.05, .62, 0]), power=60, colour=(1, .56, .20), size=.14))
    return c


# ------------------------------------------------------------------ into the room

def standin(q, work, to, k=1.0, at=(0, 0, 0), name="onlywork"):
    """For our pictures only: a plain body in the true size of the work, till its file is here. Not a copy of it."""
    s = Parts()
    at = np.asarray(at, float)
    if work == 1:  # 34 x 15 x 24 cm
        H = Heap(71)
        H.lump((0, .165 * k, 0), np.array([.13, .165, .085]) * k, .13, fine=True, spin=False, sharp=.35)
        H.give(s, name, "blackiron")
    elif work == 2:  # five crucibles, 8.8 to 3.8 cm high
        for i in range(5):
            h = (.088 - .0125 * i) * k
            r = h * .42
            x, z = ((0, 0), (.066, .018), (-.058, .022), (.032, .058), (-.022, .056))[i]
            turned(s, name, "clay", [(r * .62, 0), (r * .85, h * .4), (r, h), (r * .88, h), (r * .70, h * .35), (0, h * .15)], (x * k, 0, z * k), 14)
    else:  # 6.1 x 5.9 cm, a flat stone with a ring sunk in it
        t = .018 * k
        block(s, name, "claycoat", (-.0295 * k, .0295 * k), (0, .061 * k), (-t / 2, t / 2), .003 * k, under=True)
        hoop(s, name, "claydark", (0, .032 * k, t / 2 - .0006 * k), .017 * k, .0026 * k, 28, 6, axis=(0, 0, 1))
    for key, ps in s.p.items():
        q.p.setdefault(key, []).extend((P + at.astype(np.float32), N, T, I) for P, N, T, I in ps)
        q.m.setdefault(key, []).extend(s.m[key])


def build(q, lights):
    """All five trees and the bell. Returns how high each work stands."""
    tops = {}
    for j, t in enumerate(TREES):
        s, seats = east(10 * j)
        for i, seat in enumerate(seats):
            n = t["works"][i]
            large = {2: 4.0, 3: 5.0}.get(n)
            o = Parts()
            o.only = "fine"
            if n < 4:
                standin(o, n, None, at=(0, 0, .02 if large else 0))
                if large:
                    standin(o, n, None, large, at=(0, .05, -.20))
            a = math.radians(seat["turn"])
            R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]], np.float32)
            for key, ps in o.p.items():
                s.p.setdefault(key, []).extend((P @ R.T + seat["at"].astype(np.float32), N @ R.T, T, I) for P, N, T, I in ps)
                s.m.setdefault(key, []).extend(o.m[key])
            if large and n < 4:  # the gate that carries the enlargement
                b = R @ np.array([0, 0, -.20]) + seat["at"]
                rod(s, "tree", "castskin", b - [0, FOOT - .06, 0], b + [0, .05, 0], .040, 10)
                disc(s, "tree", "cutbronze", b + [0, .0504, 0], (0, 1, 0), .040, 14)
        to = place(q, s, t["az"], t["r"], turn=t["turn"])
        for i, seat in enumerate(seats):
            n = t["works"][i]
            p = to(seat["at"])
            m = MAKING[n - 1]
            m["x"], m["z"] = float(p[0]), float(p[2])
            tops[m["id"]] = float(p[1] - F)
            aim = seat["at"] + [0, .14, -.06]
            lights.append(dict(name="work", kind="SPOT", at=to(seat["lamp"]), to=to(aim), power=LIT.get(n, 30), colour=(1, .90, .76), size=.02, wide=46, blend=.9))
    for t in GREAT:
        A = math.radians(t["az"])
        right, out = np.array([math.cos(A), 0, math.sin(A)]), np.array([math.sin(A), 0, -math.cos(A)])
        here = out * t["r"]
        arms = []
        for az, r, y in t["arms"]:
            d = polar(az, r, 0) - [0, Y0, 0] - here
            arms.append((d @ right, y, -(d @ out)))
        s, lamps = west(arms)
        to = place(q, s, t["az"], t["r"])
        for p in lamps:
            lights.append(dict(name="tree", kind="SPOT", at=to(p), to=to(np.array(p) - [0, 1, 0]), power=420, colour=(1, .80, .54), size=.06, wide=128, blend=.6))
    s, L = Parts(), []
    lip = bell(s, L)
    ladle(s, L, lip)
    to = place(q, s, BELLAT["az"], BELLAT["r"])
    for l in L:
        l["at"] = to(l["at"]).tolist()
    lights += L
    return tops
