"""The three great vessels in the making: a dish, a bowl and a pot. Each holds a whole group of works."""
import math

import numpy as np

from base import BACK, BIG, BOWL, C, DISH, GROUPS, H, POT, UP, frame, q
from form import WORKS
from parts import TAU, ball, curve, faces, soft, spun, top, torus, tube, turned, unit, way
from solid import normals

THICK = .022
# mouth radius, depth, how the wall bends, how far the mouth looks up, height of its middle
SHAPE = {DISH: (1.45, .42, 3.0, 12, 1.86), BOWL: (1.55, 1.15, 2.3, 14, 1.92)}
POT_OUT = [(.56, .24), (.66, .27), (.96, .56), (1.20, 1.00), (1.30, 1.50), (1.22, 2.00), (.98, 2.44), (.66, 2.76), (.51, 2.94), (.48, 3.06), (.55, 3.20), (.70, 3.32), (.76, 3.36)]
WINDOW = (.78, .74, 1.52)
ROLL = .95
LAMP = {2: 5.6, 3: 2.0, 4: 7, 5: 2.2, 6: 7.5, 7: 4.4, 8: 14, 9: 9, 10: 4.2, 11: 2.6, 12: 3.2}
SIDE = {DISH: 1.7, BOWL: 3.4, POT: 1.6}
WARM = (1, .96, .90)


def outline(b, n=17):
    """From the middle of the bottom to the lip: radius and depth behind the mouth."""
    R, D, k, _, _ = SHAPE[b]
    if b == DISH:
        r = R * np.linspace(0, 1, n) ** .85
        d = D * (1 - (r / R) ** k)
    else:
        a = np.linspace(math.pi / 2, 0, n)
        d, r = D * np.sin(a) ** (2 / k), R * np.cos(a) ** (2 / k)
    return np.stack([r, d], 1)


def arc(p):
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]


def axes(b):
    at, out, side = frame(b)
    t = math.radians(SHAPE[b][3])
    return at(0, 0, SHAPE[b][4]), -math.cos(t) * out + math.sin(t) * UP, math.cos(t) * UP + math.sin(t) * out, side


def behind(b, u, y):
    """How far behind the middle of the mouth the wall lies, at u to the side and at the height y."""
    R, D, _, t, high = SHAPE[b]
    t, p = math.radians(t), outline(b, 200)
    lo, hi = -.3, 2.0
    for _ in range(40):
        w = (lo + hi) / 2
        d, v = w * math.cos(t) - (y - high) * math.sin(t), w * math.sin(t) + (y - high) * math.cos(t)
        r = math.hypot(u, v)
        lo, hi = (w, hi) if d < np.interp(r, p[:, 0], p[:, 1], right=-9) else (lo, w)
    return lo


def shell(b, inside, outside):
    o, n, v, side = axes(b)
    p = outline(b)
    s = arc(p)
    half = s[-1] + .04
    a = np.linspace(0, TAU, 73)
    ring = np.cos(a)[:, None] * v + np.sin(a)[:, None] * side
    e = np.gradient(p, axis=0)
    m = np.stack([-e[:, 1], e[:, 0]], 1)
    m = m / np.linalg.norm(m, axis=1, keepdims=True) * THICK
    m[0], m[-1] = [0, THICK], [THICK, 0]
    for skin, g, way in ((inside, p, -1), (outside, p + m, 1)):
        P = o + g[:, None, :1] * ring[None] - g[:, None, 1:] * n
        N = normals(P)
        N[0] = N[1].mean(0)
        N[:, 0] = N[:, -1] = unit(N[:, 0] + N[:, -1])
        N = unit(N)
        want = m[:, None, :1] * ring[None] - m[:, None, 1:] * n
        N = N * np.where(np.einsum("ijk,ijk->ij", N, want * way) < 0, -1.0, 1.0)[..., None]
        T = np.stack([s[:, None] * np.sin(a) + half, s[:, None] * np.cos(a) + half], -1)
        q.add("vessels", skin, P, N, T, faces(*P.shape[:2]))
    R = SHAPE[b][0]
    tube(q, "vessels", "wire", o + (R + THICK / 2) * ring, .034, 8, up=n, closed=True)
    tube(q, "vessels", "wire", o + (R + THICK / 2 + .012) * ring - .075 * n, .012, 5, up=n, closed=True)


def props(b):
    """What the smith works on: a hooped block of wood with a hollow, and the iron stake behind."""
    at, out, side = frame(b)
    o, n, v, _ = axes(b)
    R, D, _, t, high = SHAPE[b]
    w0, r = (.22, .40) if b == DISH else (.48, .60)
    p, g = at(0, w0, 0), np.linspace(0, TAU, 41)
    high_ = lambda k, m: bottom(b, w0 + k * math.cos(m), k * math.sin(m)) - .004
    h = min(high_(k, m) for k in (0, r / 2, r) for m in g) + .17
    k = np.array([0, .3, .6, .85, 1]) * (r - .012)
    Y = np.array([[min(h, high_(x, m)) for m in g] for x in k])
    X, Z = k[:, None] * np.sin(g), k[:, None] * np.cos(g)
    P = p + X[..., None] * side + Z[..., None] * out + Y[..., None] * UP
    N = normals(P)
    N[0] = N[1].mean(0)
    q.add("block", "woodend", P, unit(N * np.where(N[..., 1:2] < 0, -1, 1)), np.stack([X + 3, Z + 3], -1), faces(*P.shape[:2]))
    v = np.array([0, .5, 1])[:, None]
    K = np.array([r + .02, r + .008, r - .012])[:, None]
    P = p + (K * np.sin(g))[..., None] * side + (K * np.cos(g))[..., None] * out + (v * Y[-1])[..., None] * UP
    N = np.broadcast_to(np.sin(g)[:, None] * side + np.cos(g)[:, None] * out, P.shape)
    q.add("block", "wood", P, N, np.stack([np.broadcast_to(g * .45, P.shape[:2]), v * Y[-1]], -1), faces(*P.shape[:2]))
    for y in (.09, float(Y[-1].min()) - .07):
        turned(q, "block", "iron", [(r + .006, y - .024), (r + .026, y - .020), (r + .026, y + .020), (r + .002, y + .024)], p, 40)
    pole = o - (D + THICK) * n
    y1, w1 = float(pole[1]), float((pole - at(0, 0, 0)) @ out)
    foot = w1 + .62
    L = curve_([(foot + .06, .30), (foot + .05, .85), (foot - .02, y1 - .42), (foot - .22, y1 - .15), (w1 + .13, y1 - .03)])
    tube(q, "stake", "iron", np.array([at(0, w, y) for w, y in L]), np.interp(np.linspace(0, 1, len(L)), [0, .6, 1], [.085, .070, .052]), 8, up=side)
    spun(q, "stake", "iron", curve([(.05, -.15), (.075, -.10), (.15, -.055), (.175, -.030), (.15, -.006), (0, .004)], 4), pole - .004 * n, n, 28)
    turned(q, "block", "wood", soft([(.27, 0), (.275, .05), (.25, .33), (.235, .35)], .008), at(0, foot + .06, 0), 32, scale=.45)
    turned(q, "block", "iron", [(.262, .25), (.272, .254), (.268, .294), (.256, .298)], at(0, foot + .06, 0), 32)
    top(q, "block", "woodend", .236, .35, at(0, foot + .06, 0), n=32)


def curve_(points, fine=7):
    return way([(a, b) for a, b in points], fine)


def bottom(b, w, u=0.0):
    """The lowest height of the outer side of a vessel at w behind its mouth and u to the side."""
    R, D, _, t, high = SHAPE[b]
    t = math.radians(t)
    ys = np.linspace(high - 1.75, high, 400)
    p = outline(b, 200) * (1 + THICK / R) + [0, THICK]
    d, v = w * math.cos(t) - (ys - high) * math.sin(t), w * math.sin(t) + (ys - high) * math.cos(t)
    m = np.hypot(u, v)
    ok = (m < R + THICK) & (d < np.interp(m, p[:, 0], p[:, 1], right=-9)) & (d > 0)
    return float(ys[ok][0]) if ok.any() else 9.0


def pot():
    at, out, side = frame(POT)
    c = at(0, 0, 0)
    p = curve(POT_OUT, 4)
    s = arc(p)
    wx, wy, wc = WINDOW
    R = lambda y: np.interp(y, p[:, 1], p[:, 0])
    A, y0, y1 = .92, .50, 2.52
    i0, i1 = int(np.argmin(abs(p[:, 1] - y0))), int(np.argmin(abs(p[:, 1] - y1)))
    face = math.atan2(-out[0], out[2])                    # the bearing that looks to the middle

    def put(a, g, inside):
        r, y, S = np.interp(g, s, p[:, 0]), np.interp(g, s, p[:, 1]), g
        r = r - (THICK if inside else 0)
        P = np.stack([c[0] + r * np.sin(a + face), y, c[2] - r * np.cos(a + face)], -1)
        N = normals(P)
        # the true direction of a turned body, so that its pieces meet without an edge
        dr, dy = np.interp(g, s, np.gradient(p[:, 0], s)), np.interp(g, s, np.gradient(p[:, 1], s))
        N = np.stack([dy * np.sin(a + face), -dr, -dy * np.cos(a + face)], -1) * (-1 if inside else 1)
        q.add("vessels", "tin" if inside else "pot", P, unit(N), np.stack([a * ROLL, S], -1), faces(*P.shape[:2]))

    side_a = np.linspace(-A, A, 17)
    rows = s[i0:i1 + 1]
    around = np.concatenate([np.stack([np.full(len(rows), -A), rows], 1), np.stack([side_a, np.full(17, rows[-1])], 1)[1:], np.stack([np.full(len(rows), A), rows[::-1]], 1)[1:], np.stack([side_a[::-1], np.full(17, rows[0])], 1)[1:]])
    sc = float(np.interp(wc, p[:, 1], s))
    f = np.arctan2(around[:, 0] * 1.25, around[:, 1] - sc)
    hole = []
    for k in f:
        y = wc + wy * math.cos(k)
        hole.append((math.asin(wx * math.sin(k) / float(R(y))), float(np.interp(y, p[:, 1], s))))
    hole = np.array(hole)
    k = np.linspace(0, 1, 6)[:, None, None]
    G = hole[None] * (1 - k) + around[None] * k
    for inside in (False, True):
        put(G[..., 0], G[..., 1], inside)
        a, g = np.meshgrid(np.linspace(A, TAU - A, 49), rows)
        put(a, g, inside)
        for lo, hi in ((0, i0), (i1, len(s) - 1)):
            a, g = np.meshgrid(np.linspace(0, TAU, 65), s[lo:hi + 1])
            put(a, g, inside)
    y = wc + wy * np.cos(np.linspace(0, TAU, 65))
    x = wx * np.sin(np.linspace(0, TAU, 65))
    z = np.sqrt(R(y) ** 2 - x ** 2)
    L = c + x[:, None] * -side + y[:, None] * UP - (z - THICK / 2)[:, None] * out
    tube(q, "vessels", "wire", L, .034, 8, up=-out, closed=True)
    top_ = p[-1]
    torus(q, "vessels", "wire", c, top_[0] - THICK / 2, .034, top_[1], 72, 8)
    torus(q, "vessels", "wire", c, .490, .026, 3.03, 64, 7)
    torus(q, "vessels", "wire", c, .60, .040, .262, 64, 7)
    for e in (-1, 1):                                      # handles from the neck to the shoulder
        h = curve_([(.50, 2.98), (.74, 3.02), (1.02, 2.90), (1.13, 2.62), (1.06, 2.33)], 6)
        P = np.array([c + e * side * r + UP * y for r, y in h])
        tube(q, "vessels", "wire", P, np.interp(np.linspace(0, 1, len(P)), [0, .5, 1], [.034, .050, .040]), 8, up=out)
        n = unit(np.array([e * side[0] * .86, .5, e * side[2] * .86]))
        spun(q, "vessels", "wire", curve([(0, .030), (.06, .026), (.105, .010), (.118, -.02)], 3), P[-1] + n * .01, n, 20)
    H.light("inside", "POINT", c + UP * 2.62, 9, (1, .98, .95), size=.12)
    top(q, "vessels", "tin", .60, .300, c, n=48)
    r, h = .80, .24
    turned(q, "block", "wood", soft([(r + .02, 0), (r + .025, .05), (r, h - .03), (r - .02, h)], .008), c, 48, scale=.45)
    turned(q, "block", "iron", [(r + .012, .10), (r + .024, .104), (r + .020, .144), (r + .008, .148)], c, 48)
    top(q, "block", "woodend", r - .019, h, c, n=48)


def strap(a, b, up, n=14):
    """A bent strap like the handle of a kettle, with its rivets at the wall."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    m = a * .45 + b * .55
    m[1] = min(a[1], b[1]) - .05
    L = way([a, m, b - [0, .055, 0], b], 7)
    tube(q, "holder", "wire", L, .030, n, up=up, flat=1.0)
    for k in (.0, .10):
        p = L[0] + (L[1] - L[0]) * k
        ball(q, "holder", "wire", p, .042 - .1 * k, 10, 6)


def saucer(p, r, skin="felt", low=False):
    h = .35 if low else 1                                 # a low rim hides nothing of a small work
    turned(q, "holder", "wire", curve([(.030, -.050), (r * .45, -.044), (r * .80, -.022), (r, .010 * h), (r + .010, .018 * h), (r + .004, .026 * h), (r - .010, .018 * h), (r - .030, .004)], 2), p, 56)
    top(q, "felt", skin, r - .026, .0, p, n=56, rings=3)


def easel(p, side, size, lean, t, apart=.13):
    """Two thin wires under and behind a thing that leans back; its lower edge lies in their hooks."""
    w, h, d = size
    a = math.radians(lean)
    s, c = math.sin(a), math.cos(a)
    to = np.cross(side, UP)
    out = -to if to @ (np.array(C) - p) < 0 else to
    m = h / 2 * s
    Q = [(d / 2 * c + m + t, d * s + .10 * h), (d / 2 * c + m + t, t), (-d / 2 * c + m - t, t * .6), (-d / 2 * c + m - t - .7 * h * s, .7 * h * c)]
    for e in (-1, 1):
        tube(q, "holder", "wire", np.array([p + out * z + UP * y + side * e * apart * w for z, y in Q]), t, 5, up=side)


def cradle(p, side, k, t, lean=10):
    """Two wires under each half of the folding mirror, 35 degrees to either side of its lowest point, and up behind it."""
    a = math.radians(lean)
    s, c = math.sin(a), math.cos(a)
    out = np.cross(side, UP)
    out = out if out @ (np.array(C) - p) < 0 else -out
    o = p + UP * .012 * k - out * .0361 * k * s
    P = lambda u, v, z: o + side * u + UP * (v * c + z * s) - out * (z * c - v * s)
    for m, low in ((-.0379, .0065), (.0375, .0065)):
        for e in (-1, 1):
            u, v, z = (m + e * .0206) * k, low * k - t * 1.1, .0062 * k + t
            L = np.array([P(u, v + .009 * k + t, z), P(u, v, z), P(u, v, -z), P(u, v + .044 * k, -z)])
            tube(q, "holder", "wire", L, t, 10, up=side)
            f = P(u, v, 0)
            tube(q, "holder", "wire", np.array([f, [f[0], p[1], f[2]]]), t, 10, up=side)


def lying(n, k=1.0, lean=10):
    """The axe blade upright, its edge up and never stood on, leaning back a little; everything else as it stands."""
    w = WORKS["copper"][n]
    size = np.array([w["width"], w["height"], w["depth"]]) * k
    if n not in (3, 12):
        return size, None, None
    a = math.radians(lean)
    L = np.array([[1, 0, 0], [0, math.cos(a), math.sin(a)], [0, -math.sin(a), math.cos(a)]])
    if n == 12:                                           # the mirror stands a little above its saucer, in the wires
        return size, L, np.array([0, .012 * k, size[1] / 2 * math.sin(a)])
    shift = L @ np.array([0, size[1], 0]) + [0, size[2] / 2 * math.sin(a), size[1] / 2 * math.sin(a)]
    return size, L @ np.diag([-1.0, -1.0, 1.0]), shift


def lamp(p, aim, n, stem=None):
    if stem is not None:
        tube(q, "arms", "wire", stem, np.interp(np.linspace(0, 1, len(stem)), [0, 1], [.013, .008]), 6)
    d = unit(np.asarray(aim) - p)
    spun(q, "arms", "wire", curve([(.012, -.085), (.030, -.075), (.040, -.035), (.050, 0)], 3), p, d, 16)
    spun(q, "arms", "lampglow", [(.044, -.006), (0, -.004)], p, d, 14)
    s = float(np.linalg.norm(np.asarray(aim) - p))
    H.light("work", "SPOT", p + d * .03, LAMP[n] * s * s / .12, WARM, size=.02, to=aim, wide={9: 23, 2: 44, 3: 34, 7: 30, 11: 36, 12: 24}.get(n, 21), blend=.9)


def hold(b, p, u, w, y, r, low=False):
    """A copper saucer on a strap from the nearest wall of its vessel."""
    at, out, side = frame(b)
    saucer(p, r, low=low)
    R = lambda h: float(np.interp(h, *np.array(POT_OUT).T[::-1]))
    if b != POT:
        y0 = y - (.30 if b == BOWL else .20)
        a = at(u * 1.04, behind(b, u * 1.04, y0) - .010, y0)
    else:
        y0 = y - .30
        a = at(math.copysign(math.sqrt(R(y0) ** 2 - .60 ** 2) - .025, u), -.60, y0)
    strap(a, p - UP * .045, *((out,) if b == POT else (side,)))


def hang(b, x, aim, n):
    """A lamp on a wire from the upper rim, x to the side of its middle."""
    _, out, side = frame(b)
    o, _, v, _ = axes(b)
    R = SHAPE[b][0]
    f = math.asin(np.clip(x / R, -1, 1))
    root = o + R * (math.cos(f) * v + math.sin(f) * side)
    tip = root - out * 1.05 - UP * .22                     # well before the works, so that their fronts are lit
    lamp(tip, aim, n, way([root, root - out * .35 + UP * .11, root - out * .82 + UP * .02, tip - unit(aim - tip) * .08], 6))


def works_of(b):
    at, out, side = frame(b)
    placed, larges = {}, []
    for n, (u, w, y) in GROUPS[b].items():
        if n not in WORKS["copper"]:
            continue
        size, pose, shift = lying(n)
        p = at(u, w, y)
        if n == 9:
            turned(q, "holder", "iron", [(.05, -.030), (.345, -.030), (.36, -.022), (.36, -.006), (.352, 0)], p, 64)
            top(q, "felt", "iron", .353, 0, p, n=64)
            for j in range(3):
                a = TAU * j / 3
                k = np.array([.31 * math.sin(a), .31 * math.cos(a)])
                low = behind_y(b, u + k[0] * 1.12, w + k[1] * 1.12)
                P = np.array([p + side * k[0] + out * k[1] - UP * .02, at(u + k[0] * 1.05, w + k[1] * 1.05, (y + low) / 2), at(u + k[0] * 1.12, w + k[1] * 1.12, low + .01)])
                tube(q, "holder", "iron", P, .022, 14, up=side)
        else:
            hold(b, p, u, w, y, {8: .275, 10: .215, 2: .145, 3: .075}.get(n) or max(.105, .5 * math.hypot(size[0], size[2]) * .92 + .045), n in (3, 11, 12))
        if n == 8:
            torus(q, "holder", "wire", p, .170, .010, .010, 40, 7)
        if n == 3:
            easel(p, side, size, 10, .0014)
        if n == 12:
            cradle(p, side, 1, .0013)
        as_it_stands = lambda pose, shift: {"pose": pose.tolist(), "shift": [float(x) for x in shift]} if pose is not None else {}
        placed[n] = dict(y=y, turn=-BACK[b], **as_it_stands(pose, shift))
        aim = p + UP * size[1] * (.66 if n == 9 else .55)
        if n in BIG:
            k, (u2, w2, y2) = BIG[n]
            big, pose, shift = lying(n, k)
            m = at(u2, w2, y2)
            hold(b, m, u2, w2, y2, {2: .27, 3: .15}.get(n) or .5 * math.hypot(big[0], big[2]) * .92 + .03)
            if n == 3:
                easel(m, side, big, 10, .0045)
            if n == 12:
                cradle(m, side, k, .0036)
            larges.append(dict(spot=n, scale=k, x=float(m[0]), y=float(m[1]), z=float(m[2]), turn=-BACK[b], large=True, size=[float(x) for x in big], **as_it_stands(pose, shift)))
            if n != 12:                                   # the mirror itself has its lamp for itself; the enlargement stands far off, under the globe
                aim = aim * .45 + (m + UP * big[1] * .5) * .55
        if n == 12:
            hang(b, .35, m + UP * big[1] * .5, n)
        if b == POT:
            wx, wy, wc = WINDOW
            f = {5: -.62, 6: .26, 11: .62}[n]   # the middle lamp stands to one side, so that its light falls past the dark vases and not on the tin behind them
            Y, X = wc + wy * math.cos(f) + .03, wx * math.sin(f)
            lamp(at(X, -math.sqrt(np.interp(Y, *np.array(POT_OUT).T[::-1]) ** 2 - X * X) + .09, Y), aim, n)
        else:
            hang(b, .25 if n == 8 else u * .80, aim, n)    # the cauldron stands beside the second lamp: its own comes from the other side
    return placed, larges


def behind_y(b, u, w):
    """The height of the inner side of the bowl under the point u, w."""
    ys = np.linspace(.2, 1.9, 1600)
    R, D, _, t, high = SHAPE[b]
    t, p = math.radians(t), outline(b, 200)
    d, v = w * math.cos(t) - (ys - high) * math.sin(t), w * math.sin(t) + (ys - high) * math.cos(t)
    r = np.hypot(u, v)
    ok = (r < R) & (d < np.interp(r, p[:, 0], p[:, 1], right=-9))
    return float(ys[ok][0]) if ok.any() else .5


def lump(p, rng, skin):
    """A broken piece of charcoal lying on its side: an uneven stick with two broken ends."""
    n, t = 6, rng.uniform(0, TAU)
    ax = unit(np.array([math.cos(t), rng.normal() * .28, math.sin(t)]))
    u = unit(np.cross(ax, UP))
    v = np.cross(u, ax)
    long, r = rng.uniform(.035, .075), rng.uniform(.020, .038)
    k = r * rng.uniform(.72, 1.15, n)
    g = np.arange(n) / n * TAU + rng.uniform(-.2, .2, n)
    ring = np.append(k * np.cos(g), k[0] * math.cos(g[0]))[:, None] * u + np.append(k * np.sin(g), k[0] * math.sin(g[0]))[:, None] * v
    off = np.append(q_ := rng.uniform(-.3, .3, n) * r, q_[0])[:, None] * ax
    ends = [p - long / 2 * ax + off, p + long / 2 * ax + off * .7]
    P = np.stack([ends[0] + ring * rng.uniform(.75, 1), ends[1] + ring])
    if np.einsum("ijk,ijk->", np.cross(P[1, :-1] - P[0, :-1], P[0, 1:] - P[0, :-1])[None], ring[None, :-1]) < 0:
        P = P[:, ::-1]
        ring = ring[::-1]
    N = np.stack([ring, ring]) / np.linalg.norm(ring, axis=1)[None, :, None]
    s = np.linspace(0, TAU * r, n + 1)
    q.add("embers", skin, P, N, np.stack([np.stack([s, s]), np.array([[0.0], [long]]) + 0 * s], -1), faces(2, n + 1))
    for e, L in ((-1, P[0]), (1, P[1])):
        c = np.stack([np.broadcast_to(L[:-1].mean(0), L.shape), L])
        q.add("embers", skin, c, np.broadcast_to(e * ax, c.shape), np.stack([(c - p) @ u + 1, (c - p) @ v + 1], -1), faces(2, n + 1))


def embers():
    at, out, side = frame(BOWL)
    u, w, y = GROUPS[BOWL][9]
    low = behind_y(BOWL, 0, w)
    p = at(0, w - .04, low + .04)
    g, r = np.linspace(0, TAU, 33), np.array([0, .10, .19, .26, .31])[:, None]
    X, Z = r * np.sin(g), w - .04 + r * np.cos(g)
    Y = np.array([[behind_y(BOWL, x, z) for x, z in zip(i, j)] for i, j in zip(X, Z)]) + .008 + .045 * (1 - (r / .31) ** 2)
    P = at(0, 0, 0) + X[..., None] * side + Z[..., None] * out + Y[..., None] * UP
    N = np.zeros_like(P)
    N[..., 1] = 1
    q.add("embers", "ember", P, N, np.stack([X + .5, Z], -1), faces(*P.shape[:2]))
    rng = np.random.default_rng(5)
    for i in range(58):
        a, r = rng.uniform(0, TAU), .27 * math.sqrt(rng.uniform(.05, 1))
        lump(at(r * math.sin(a), w - .04 + r * math.cos(a), behind_y(BOWL, r * math.sin(a), w - .04 + r * math.cos(a)) + .034), rng, "ash" if i % 4 == 0 else "coal")
    H.light("ember", "POINT", p + UP * .14, 4, (1, .30, .07), size=.20)


def rings_of_bowl():
    at, out, side = frame(BOWL)
    o, n, v, _ = axes(BOWL)
    for e in (-1, 1):
        r = float(np.interp(.30, outline(BOWL, 200)[::-1, 1], outline(BOWL, 200)[::-1, 0])) + THICK
        p = o + e * side * r - .30 * n
        spun(q, "vessels", "wire", curve([(0, .050), (.07, .044), (.13, .024), (.145, .004)], 3), p, e * side, 24)
        torus_at = p + e * side * .085
        a = np.linspace(0, TAU, 33)
        tube(q, "vessels", "wire", torus_at - UP * .23 + .235 * (np.cos(a)[:, None] * UP + np.sin(a)[:, None] * out), .028, 8, up=e * side, closed=True)
        a = np.linspace(-.3, math.pi + .3, 9)
        tube(q, "vessels", "wire", p + .062 * (np.cos(a)[:, None] * out + np.sin(a)[:, None] * e * side) + e * side * .030, .018, 6, up=UP)


def light(b, power):
    """From under the hanging sheet to the vessel, and one low lamp behind it."""
    at, out, side = frame(b)
    H.light("sheet", "SPOT", (C[0], 4.95, C[2]), power, (1, .97, .92), size=.10, to=at(0, .3, 2.35 if b == POT else 1.75), wide=44, blend=.7)
    for e in (-1, 1):
        p = at(e * .95, 2.15, 0) if b == DISH else at(e * 1.5, 2.9, 0)   # behind the dish one enters: nothing in the way
        turned(q, "bowls", "ring", curve([(.03, 0), (.075, .015), (.10, .05), (.094, .052), (.07, .020), (0, .014)], 3), p, 20)
        top(q, "bowls", "trough" if b == DISH else "lampglow", .062, .022, p, n=14)
        H.light("back", "SPOT", p + [0, .08, 0], 70, (1, .92, .82), size=.05, to=at(0, .7, 1.7), wide=62, blend=.9)


def beside(b):
    """The second lamp of each vessel, from the side at the height of the works: with the lamps from above it gives every work two lights that lie far apart."""
    at, out, side = frame(b)
    if b == POT:
        root, p, aim, w = at(-.79, -1.03, 1.62), at(-.96, -1.30, 1.95), at(.02, -.78, 1.36), 46
    else:
        e = -1 if b == BOWL else 1
        o, _, v, _ = axes(b)
        R, f = SHAPE[b][0], math.radians(78)
        root = o + R * (math.cos(f) * v + e * math.sin(f) * side)
        p, aim, w = root - out * .42 + UP * .16 + e * side * .10, at(-.10 if b == BOWL else 0, .25 if b == BOWL else 0, 1.42 if b == BOWL else 1.62), 74
    d = unit(aim - p)
    stem = way([root, (root + p) / 2 + UP * .05 - out * .06, p - d * .08], 6)
    tube(q, "arms", "wire", stem, np.interp(np.linspace(0, 1, len(stem)), [0, 1], [.014, .010]), 10)
    spun(q, "arms", "wire", curve([(.012, -.085), (.030, -.075), (.040, -.035), (.050, 0)], 3), p, d, 24)
    spun(q, "arms", "lampglow", [(.044, -.006), (0, -.004)], p, d, 20)
    r = float(np.linalg.norm(aim - p))
    H.light("side", "SPOT", p + d * .03, SIDE[b] * r * r / .12, WARM, size=.03, to=aim, wide=w, blend=.8)


def isle(b):
    """A quiet dark ground under each vessel, with one line of copper round it."""
    at, out, side = frame(b)
    p, r = at(0, 0 if b == POT else .55, 0), 1.95 if b == POT else 2.05
    top(q, "isle", "isle", r, .0045, p, n=72)
    turned(q, "isle", "wire", [(r + .028, 0), (r + .022, .006), (r - .002, .006), (r - .004, .003)], p, 72)


def all_of():
    placed, larges, blocked = {}, [], []
    shell(DISH, "dishin", "dishout")
    shell(BOWL, "bowlin", "bowlout")
    for b in (DISH, BOWL):
        props(b)
    rings_of_bowl()
    pot()
    embers()
    for b in (DISH, BOWL, POT):
        light(b, 90 if b == BOWL else 150)
        isle(b)
        beside(b)
        a, l = works_of(b)
        placed.update(a)
        larges += l
        at, out, side = frame(b)
        g = np.linspace(0, TAU, 24, endpoint=False)
        if b == POT:
            ring = [at(1.36 * math.sin(k), 1.36 * math.cos(k), 0) for k in g]
        else:
            R, D, _, t, _ = SHAPE[b]
            f, e = -R * math.sin(math.radians(t)) - .08, D + .95
            ring = [at((R + .10) * math.sin(k), (f + e) / 2 + (e - f) / 2 * math.cos(k), 0) for k in g]
        blocked.append(dict(what="great vessel", floor=0, high=2.0, poly=[[round(float(p[0]), 3), round(float(p[2]), 3)] for p in ring]))
    return placed, larges, blocked
