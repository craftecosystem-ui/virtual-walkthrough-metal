"""Beasts cast in brass, modelled as one smooth body: an elephant with its cloth, headband and bells, and a horse.

python cast.py draws them into renders/. Measure: one is the height of the back; x forward, y up, z to the side."""
import numpy as np

unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def egg(p, c, r):
    """An egg shape, round and roughly true in distance."""
    q = p - np.array(c, np.float32)
    r = np.array(r, np.float32)
    k0, k1 = np.linalg.norm(q / r, axis=-1), np.linalg.norm(q / r ** 2, axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def limb(p, pts, radii):
    """A limb along a line that grows thinner or thicker."""
    d = None
    for a, b, ra, rb in zip(pts[:-1], pts[1:], radii[:-1], radii[1:]):
        a, b = np.array(a, np.float32), np.array(b, np.float32)
        t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        e = np.linalg.norm(p - a - t[..., None] * (b - a), axis=-1) - (ra + (rb - ra) * t)
        d = e if d is None else join(d, e, .012)
    return d


def join(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def curve(pts, n=4):
    """More points on a smooth line through the given ones."""
    p = np.array(pts, float)
    q = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]])
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    out = [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(q[:-3], q[1:-2], q[2:-1], q[3:])]
    return np.concatenate(out + [p[-1:]])


def bent(p, pts, radii, n=4):
    c = curve(pts, n)
    return limb(p, c, np.interp(np.linspace(0, 1, len(c)), np.linspace(0, 1, len(radii)), radii))


def elephant(p):
    """The body alone; trunk, ears, tusks, tail and what it wears are set on as parts of their own."""
    q = np.stack([p[..., 0], p[..., 1], np.abs(p[..., 2])], -1)  # the same on both sides
    x, y, z = q[..., 0], q[..., 1], q[..., 2]
    d = egg(q, (-.05, .63, 0), (.40, .285, .235))
    d = join(d, egg(q, (-.27, .60, 0), (.215, .27, .215)), .07)
    d = join(d, egg(q, (.20, .63, 0), (.20, .26, .205)), .07)
    for c, r in (((-.33, .40, .125), .098), ((.20, .40, .115), .092)):  # legs: heavy above, straight, a spreading foot
        d = join(d, limb(q, [c, (c[0] + .012, .20, .122), (c[0] + .004, .055, .122)], (r + .012, .074, .080)), .05)
        d = join(d, egg(q, (c[0] + .012, .045, .122), (.100, .060, .094)), .030)
    # head: two domes, a hollow between them, cheeks
    h = egg(q, (.43, .80, .058), (.135, .150, .098))
    h = join(h, egg(q, (.45, .68, 0), (.135, .150, .125)), .05)
    d = join(d, h, .055)
    d = join(d, limb(q, [(.53, .70, 0), (.600, .55, 0)], (.092, .074)), .040)
    d = join(d, limb(q, [(-.05, .88, 0), (-.05, .945, 0)], (.085, .056)), .030)
    return d


def horse(p):
    q = np.stack([p[..., 0], p[..., 1], np.abs(p[..., 2])], -1)
    d = egg(q, (-.04, .60, 0), (.34, .165, .150))
    d = join(d, egg(q, (-.29, .615, 0), (.165, .175, .150)), .06)
    d = join(d, egg(q, (.22, .60, 0), (.150, .190, .140)), .06)
    d = join(d, bent(q, [(.25, .66, 0), (.37, .82, 0), (.44, .96, 0), (.47, 1.00, 0)], (.135, .100, .076, .070), 4), .05)
    d = join(d, bent(q, [(.46, 1.00, 0), (.56, .915, 0), (.665, .80, 0)], (.080, .062, .048), 3), .03)
    d = join(d, egg(q, (.50, .925, .02), (.085, .075, .052)), .03)
    for pts, r in (([(-.33, .52, .085), (-.375, .33, .092)], (.100, .056)), ([(.23, .50, .080), (.245, .30, .090)], (.080, .050))):
        d = join(d, limb(q, pts, r), .035)
    return join(d, limb(q, [(-.04, .75, 0), (-.04, .82, 0)], (.085, .056)), .025)


def peacock(p):
    """A peacock that stands with its train laid down behind it; the ring rises from its back."""
    q = np.stack([p[..., 0], p[..., 1], np.abs(p[..., 2])], -1)
    d = egg(q, (.03, .50, 0), (.27, .185, .150))
    d = join(d, egg(q, (.17, .545, 0), (.150, .165, .130)), .06)
    return join(d, limb(q, [(-.03, .64, 0), (-.03, .945, 0)], (.075, .052)), .035)


def tubed(pts, radii, k, n=6, up=(0, 0, 1), shut=(False, True)):
    """A round part along a line: points, normals, faces."""
    c = curve(pts, k) if k > 1 else np.array(pts, float)
    r = np.interp(np.linspace(0, 1, len(c)), np.linspace(0, 1, len(radii)), radii)
    t = unit(np.gradient(c, axis=0))
    if shut[1]:
        c, r, t = np.concatenate([c, c[-1:] + t[-1:] * r[-1] * .6]), np.r_[r, 0], np.concatenate([t, t[-1:]])
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    u = np.array(up, float)
    A = unit(u - t * (t @ u)[:, None])
    B = np.cross(t, A)
    e = np.cos(a)[None, :, None] * A[:, None] + np.sin(a)[None, :, None] * B[:, None]
    P, N = c[:, None] + r[:, None, None] * e, e.copy()
    if shut[1]:
        N[-1] = t[-1]
    return net(P, N, True)


def net(P, N, ring=False):
    m, n = P.shape[:2]
    i, j = np.meshgrid(np.arange(m - 1), np.arange(n if ring else n - 1), indexing="ij")
    k = (j + 1) % n
    a, b, c, d = i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j
    F = np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([a, c, d], -1).reshape(-1, 3)])
    P, N = P.reshape(-1, 3), unit(N.reshape(-1, 3))
    g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    keep = np.linalg.norm(g, axis=1) > 1e-9
    F, g = F[keep], g[keep]
    if (g * N[F].sum(1)).sum() < 0:
        F = F[:, ::-1]
    return P, N, F


def ear(side):
    """A leaf that stands off the neck, waved, its edge curled outwards; two skins with a round rim."""
    a = np.linspace(0, 2 * np.pi, 14, endpoint=False)
    rho = np.array([0, .55, .86, 1.0])
    r = 1 + .10 * np.cos(a - 2.3) + .16 * np.exp(-((a - 4.35) / .45) ** 2)  # fuller above at the back, drawn out below
    R = rho[:, None] * r[None]
    X, Y = .235 + .140 * R * np.cos(a), .640 + .205 * R * np.sin(a)
    back = np.clip((.36 - X) / .25, 0, 1.2)
    D = .128 + .100 * np.sin(back * 1.75) + .012 * np.sin((Y - .64) * 24 + back * 2) * back + .022 * rho[:, None] ** 6 * back
    P = np.stack([X, Y, D], -1)
    Q = np.concatenate([P[:, -1:], P, P[:, :1]], 1)
    N = np.cross(np.gradient(Q, axis=0), np.gradient(Q, axis=1))[:, 1:-1]
    N[0] = N[1].mean(0)
    N = unit(N)
    N *= np.sign(N[..., 2].mean())
    out_ = unit(np.stack([np.cos(a) / .14, np.sin(a) / .205, 0 * a], -1))
    th = np.array([.014, .013, .010, 0])[:, None, None]
    out = []
    for s in (1, -1):
        n = unit(s * N + out_[None] * np.array([0, 0, .25, 1.6])[:, None, None])
        out.append(net((P + s * N * th) * [1, 1, side], n * [1, 1, side], True))
    return out


def around(c, z, r, thick, n=12, k=4):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    z = unit(np.array(z, float))
    x = unit(np.cross(z, [0, 0, 1.0]) if abs(z[2]) < .9 else np.array([1.0, 0, 0]))
    y = np.cross(z, x)
    e = np.cos(a)[:, None] * x + np.sin(a)[:, None] * y
    b = np.linspace(0, 2 * np.pi, k, endpoint=False) + np.pi / 4
    N = np.cos(b)[None, :, None] * e[:, None] + np.sin(b)[None, :, None] * z
    P = np.array(c) + e[:, None] * np.reshape(r, (-1, 1, 1)) + thick * N
    P, N = np.concatenate([P, P[:1]]), np.concatenate([N, N[:1]])
    return net(P, N, True)


def parts(kind, full=True):
    """What is set onto the body. full: with anklets, bell and tusks, as seen from near by."""
    out = []
    if kind == "elephant":
        out.append(tubed([(.560, .62, 0), (.608, .52, 0), (.618, .34, 0), (.645, .20, 0), (.735, .150, 0), (.800, .215, 0), (.775, .285, 0)], (.066, .072, .058, .048, .041, .035, .026), 2 if full else 1, 8 if full else 6))
        for s in (1, -1):
            out += ear(s)
            if full:
                out.append(tubed([(.545, .600, .075 * s), (.635, .515, .100 * s), (.720, .515, .104 * s), (.775, .560, .096 * s)], (.026, .023, .016, .005), 2, 5))
                for x in (-.320, .210):
                    out.append(around((x, .125, .122 * s), (0, 1, 0), .082, .013))
        out.append(tubed([(-.455, .72, 0), (-.525, .57, 0), (-.522, .40, 0), (-.500, .28, 0)], (.034, .018, .015, .030), 2 if full else 1, 5))
        if full:
            out.append(tubed([(.405, .44, 0), (.402, .41, 0), (.400, .37, 0), (.399, .345, 0)], (.010, .030, .040, .044), 1, 8))
            out.append(tubed([(.300, .47, 0), (.405, .447, 0), (.500, .50, 0)], (.014, .014, .014), 2, 5))  # the cord it hangs from
    elif kind == "peacock":
        flat = lambda M, k: (M[0] * [1, 1, k], unit(M[1] * [1, 1, 1 / k]), M[2])
        out.append(tubed([(.150, .56, 0), (.262, .68, 0), (.292, .80, 0), (.280, .91, 0), (.312, 1.00, 0), (.362, 1.045, 0), (.415, 1.036, 0)], (.140, .092, .062, .048, .052, .064, .034), 2, 10))
        out.append(flat(tubed([(-.02, .52, 0), (-.18, .485, 0), (-.38, .405, 0), (-.60, .290, 0), (-.80, .165, 0), (-.90, .100, 0)], (.120, .158, .168, .160, .110, .035), 2, 12), .62))
        for s in (1, -1):
            out.append(tubed([(.010, .42, .064 * s), (.050, .20, .066 * s), (.035, .02, .066 * s)], (.062, .026, .028), 1, 6))
            for e in (-.5, 0, .5):
                out.append(tubed([(.030, .018, .066 * s), (.110, .012, (.066 + .070 * e) * s)], (.018, .008), 1, 4))
        out.append(tubed([(.395, 1.035, 0), (.440, 1.030, 0), (.475, 1.005, 0)], (.032, .020, .004), 2, 6))
        for a in (-.42, 0, .42):  # the crest: three stalks with a drop at the end
            u = np.array([-.28 + np.sin(a) * .9, 1.0, 0]) / 1.25
            b = np.array([.335, 1.085, 0])
            out.append(tubed([b - u * .02, b + u * .075, b + u * .100, b + u * .130], (.009, .007, .022, .006), 1, 5))
        for s in (1, -1):  # the wing lies on the body
            out.append(tubed([(.165, .565, .118 * s), (.06, .555, .150 * s), (-.10, .515, .140 * s), (-.27, .455, .092 * s)], (.045, .075, .062, .012), 2, 6))
    else:
        for s in (1, -1):
            out.append(tubed([(-.370, .36, .092 * s), (-.350, .20, .092 * s), (-.362, .080, .092 * s), (-.348, .0, .092 * s)], (.060, .033, .034, .056), 2 if full else 1, 6, up=(1, 0, 0)))
            out.append(tubed([(.243, .33, .089 * s), (.236, .18, .090 * s), (.243, .080, .090 * s), (.258, .0, .090 * s)], (.053, .032, .034, .054), 2 if full else 1, 6, up=(1, 0, 0)))
            out.append(tubed([(.430, 1.02, .040 * s), (.428, 1.075, .048 * s), (.436, 1.135, .046 * s)], (.026, .024, .006), 1, 4))
        out.append(tubed([(-.42, .71, 0), (-.53, .64, 0), (-.565, .44, 0), (-.540, .22, 0)], (.032, .046, .050, .014), 2 if full else 1, 6))
        out.append(tubed([(.12, .765, 0), (.235, .90, 0), (.315, 1.04, 0), (.440, 1.105, 0), (.515, 1.03, 0)], (.020, .040, .044, .034, .014), 2, 6))
    return out


FORMS = {"elephant": (elephant, (-.56, -.04, -.32), (.70, 1.06, .32)), "peacock": (peacock, (-.96, -.03, -.26), (.48, 1.12, .26)), "horse": (horse, (-.56, .20, -.24), (.80, 1.16, .24))}


def skinned(f, lo, hi, step):
    """The surface of a body as a net of even squares (one point to every cell the surface runs through), each point drawn onto it."""
    lo, hi = np.array(lo, float), np.array(hi, float)
    n = np.ceil((hi - lo) / step).astype(int) + 1
    n[2] += n[2] % 2 == 0  # one plane of points lies in the middle
    ax = [lo[0] + np.arange(n[0]) * step, lo[1] + np.arange(n[1]) * step, (np.arange(n[2]) - n[2] // 2) * step]
    G = np.stack(np.meshgrid(*ax, indexing="ij"), -1).astype(np.float32)
    D = f(G)
    sg = D < 0
    cell = np.zeros(np.array(D.shape) - 1, int)
    P, W = np.zeros((*cell.shape, 3)), np.zeros((*cell.shape, 1))
    c = [np.s_[:-1], np.s_[1:]]
    for a in range(3):  # the middle of the cuts through the twelve edges of the cell
        o = [i for i in range(3) if i != a]
        s0, s1 = [slice(None)] * 3, [slice(None)] * 3
        s0[a], s1[a] = c
        A, B = D[tuple(s0)], D[tuple(s1)]
        cut = (A < 0) != (B < 0)
        t = np.where(cut, A / np.where(cut, A - B, 1), 0)[..., None]
        E = (G[tuple(s0)] * (1 - t) + G[tuple(s1)] * t) * cut[..., None]
        for i in c:
            for j in c:
                s = [slice(None)] * 3
                s[o[0]], s[o[1]] = i, j
                P += E[tuple(s)]
                W += cut[tuple(s)][..., None]
    has = W[..., 0] > 0
    cell[has] = np.arange(has.sum())
    P = P[has] / W[has]
    F = []
    for a in range(3):
        o = [(a + 1) % 3, (a + 2) % 3]
        s0, s1 = [slice(1, -1)] * 3, [slice(1, -1)] * 3
        s0[a], s1[a] = c
        A, B = sg[tuple(s0)], sg[tuple(s1)]
        for way in (True, False):
            i = np.argwhere(A & ~B if way else ~A & B)
            i[:, o[0]] += 1
            i[:, o[1]] += 1
            q = []
            for da, db in ((0, 0), (-1, 0), (-1, -1), (0, -1)):
                k = i.copy()
                k[:, o[0]] += da
                k[:, o[1]] += db
                q.append(cell[tuple(k.T)])
            q = np.stack(q if way else q[::-1], 1)
            F.append(q)
    Q = np.concatenate(F)
    e = .0015
    grad = lambda p: np.stack([f((p + e * d).astype(np.float32)) - f((p - e * d).astype(np.float32)) for d in np.eye(3)], -1) / (2 * e)
    for _ in range(4):  # onto the surface, and evened out along it
        m, w = np.zeros_like(P), np.zeros((len(P), 1))
        for i in range(4):
            np.add.at(m, Q[:, i], P[Q[:, (i + 1) % 4]] + P[Q[:, i - 1]])
            np.add.at(w, Q[:, i], 2)
        P = P * .65 + m / w * .35
        for _ in range(3):
            g = grad(P)
            P = P - np.clip(f(P.astype(np.float32)), -step, step)[:, None] * g / np.maximum((g * g).sum(1, keepdims=True), .25)
    N = unit(grad(P))
    # the shorter diagonal of each square
    d0, d1 = np.linalg.norm(P[Q[:, 0]] - P[Q[:, 2]], axis=1), np.linalg.norm(P[Q[:, 1]] - P[Q[:, 3]], axis=1)
    F = np.where((d0 < d1)[:, None, None], np.stack([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]], 1), np.stack([Q[:, [0, 1, 3]], Q[:, [1, 2, 3]]], 1)).reshape(-1, 3)
    return P, N, F


MADE = {}


def body(kind, step):
    if (kind, step) not in MADE:
        f, lo, hi = FORMS[kind]
        MADE[kind, step] = skinned(f, lo, hi, step)
    return MADE[kind, step]


def whole(kind, step, full=True):
    """(body, parts): the body's own surface and everything set onto it."""
    return body(kind, step), parts(kind, full)


def view(P, N, F, size=620, way=(-.5, -.25, -1.0), smooth=True):
    """A plain look at a body, for the drawing board."""
    from PIL import Image
    z = -unit(np.array(way, float))
    x = unit(np.cross([0, 1, 0], z))
    y = np.cross(z, x)
    s = size / 1.75
    c = (P.max(0) + P.min(0)) / 2
    q = np.stack([(P - c) @ x * s + size / 2, size / 2 - (P - c) @ y * s, (P - c) @ z], -1)
    far, img = np.full((size, size), -9.0), np.full((size, size), .12)
    L, H = unit(np.array([-.5, .8, .6])) @ np.stack([x, y, z]), None
    n = N if smooth else None
    for a, b, d in F:
        A, B, C = q[a], q[b], q[d]
        k = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
        if abs(k) < 1e-9 or k > 0:
            continue
        x0, x1, y0, y1 = int(max(0, min(A[0], B[0], C[0]))), int(min(size - 1, max(A[0], B[0], C[0]))) + 1, int(max(0, min(A[1], B[1], C[1]))), int(min(size - 1, max(A[1], B[1], C[1]))) + 1
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
        w1 = ((X - A[0]) * (C[1] - A[1]) - (Y - A[1]) * (C[0] - A[0])) / k
        w2 = ((B[0] - A[0]) * (Y - A[1]) - (B[1] - A[1]) * (X - A[0])) / k
        w0 = 1 - w1 - w2
        dep = w0 * A[2] + w1 * B[2] + w2 * C[2]
        on = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6) & (dep > far[y0:y1, x0:x1])
        if smooth:
            m = unit(w0[..., None] * N[a] + w1[..., None] * N[b] + w2[..., None] * N[d])
        else:
            m = np.broadcast_to(unit(np.cross(P[b] - P[a], P[d] - P[a])), (*X.shape, 3))
        l = np.clip(m @ L, 0, 1)
        r = 2 * (m @ z)[..., None] * m - z
        v = .10 + .45 * l + .55 * np.clip(r @ L, 0, 1) ** 14
        far[y0:y1, x0:x1][on], img[y0:y1, x0:x1][on] = dep[on], v[on]
    return Image.fromarray((np.clip(img, 0, 1) ** .6 * 255).astype(np.uint8))


if __name__ == "__main__":
    import sys
    import time
    from PIL import Image
    from lib import HERE
    for k in sys.argv[2:] or FORMS:
        t = time.time()
        b, more = whole(k, float(sys.argv[1]) if len(sys.argv) > 1 else .07)
        P, N, F, n = [], [], [], 0
        for p, q, f in [b, *more]:
            P, N, F, n = [*P, p], [*N, q], [*F, f + n], n + len(p)
        P, N, F = map(np.concatenate, (P, N, F))
        print(k, len(F), "faces", round(time.time() - t, 1), "s")
        s = Image.new("L", (1240, 620))
        s.paste(view(P, N, F), (0, 0))
        s.paste(view(P, N, F, way=(-1, -.3, -.45)), (620, 0))
        s.save(HERE / "renders" / f"cast-{k}.png")
