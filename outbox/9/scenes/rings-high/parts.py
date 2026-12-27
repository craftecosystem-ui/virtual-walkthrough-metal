"""Parts that more than one gallery uses: walls with openings, vaults of lobes, mouldings, stands, hanging lamps."""
import math

import numpy as np

from ring import A0, A1, LOBBY, TAU, plan, pt, soften, smooth, unit

rad = math.radians
half = lambda r0, h0, n=7, a=-90, b=90: [(r0 + h0 * math.cos(rad(t)), h0 * math.sin(rad(t))) for t in np.linspace(a, b, n)]


def bow(w, spring, rise, n=11):
    """Outline of a pointed opening, from the floor on the left over the top to the floor on the right: x, y."""
    t = np.sin(np.linspace(-1, 1, 2 * n + 1) * np.pi / 2)
    e = np.abs(t)
    return t * w, spring + rise * (.86 * np.maximum(0, 1 - e ** 2.1) ** .5 + .14 * (1 - e) ** 1.5)


def pierced(R, skin, f, x0, x1, xc, w, spring, rise, top, look, rows=(4, 5), low=-.05, dens=1.0, side=4, shift=(0, 0), n=11, ups=None):
    """A wall f(x, y) with one pointed opening. Both sides of every joint are divided at the same places."""
    ax, ay = bow(w, spring, rise, n)
    ax = ax + xc
    n0, n1 = rows
    ys = np.linspace(low, float(np.max(top(np.array([x0, xc, x1])))), 200)  # a wall that leans or bulges is measured along itself
    xs = np.linspace(.75 * x0 + .25 * x1, .25 * x0 + .75 * x1, 5)
    up_ = low + np.mean([np.r_[0, np.cumsum(np.linalg.norm(np.diff(f(0 * ys + x, ys), axis=0), axis=1))] for x in xs], axis=0)
    wide = np.linalg.norm(f(0 * ys + xs[-1], ys) - f(0 * ys + xs[0], ys), axis=1) / (xs[-1] - xs[0])
    rise_ = (ys, up_, np.sqrt(np.maximum(wide / wide[0], .04)))
    up = np.linspace(0, 1, n1 + 1) if ups is None else (np.asarray(ups) - ups[0]) / (ups[-1] - ups[0])
    for a, b in ((x0, xc - w), (xc + w, x1)):
        x = np.linspace(a, b, side + 1)
        y = np.concatenate([np.repeat(np.linspace(low, spring, n0 + 1)[:, None], len(x), 1), spring + (top(x)[None] - spring) * up[1:, None]])
        X = np.broadcast_to(x, y.shape)
        grid(R, skin, f, X, y, look, dens, shift, rise_)
    y = ay[None] + (top(ax)[None] - ay[None]) * up[:, None]
    grid(R, skin, f, np.broadcast_to(ax, y.shape), y, look, dens, shift, rise_)


def grid(R, skin, f, X, Y, look, dens=1.0, shift=(0, 0), measure=None):
    e = 1e-3
    N = np.cross(f(X + e, Y) - f(X - e, Y), f(X, Y + e) - f(X, Y - e))
    T = np.stack([X, Y] if measure is None else [X * np.interp(Y, measure[0], measure[2]), np.interp(Y, *measure[:2])], -1)
    R.add(skin, f(X, Y), N, T + np.array(shift), look=look, dens=dens)


def reveal(R, skin, f0, f1, xc, w, spring, rise, dens=1.0, low=-.05, n=11, rows=4):
    ax, ay = bow(w, spring, rise, n)
    j = np.linspace(low, spring, rows + 1)[:-1]
    x, y = np.r_[np.full(rows, xc - w), ax + xc, np.full(rows, xc + w)], np.r_[j, ay, j[::-1]]
    P = np.stack([f0(x, y), f0(x, y) * .5 + f1(x, y) * .5, f1(x, y)])
    c = f0(np.full_like(x, xc), np.full_like(y, spring * .55)) * .5 + f1(np.full_like(x, xc), np.full_like(y, spring * .55)) * .5
    du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
    N = unit(np.cross(du, dv))
    N = N * np.sign(np.einsum("ijk,ijk->ij", N, c[None] - P))[..., None]
    s = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
    d = np.linalg.norm(P - P[:1], axis=2).mean(1)
    R.add(skin, P, N, np.stack(np.broadcast_arrays(d[:, None], s[None]), -1), dens=dens)


def frame(R, skin, f, out, xc, w, spring, rise, prof=((.02, .050), (.115, .030)), dens=.8, n=8, steps=9):
    sides = n
    """Rolled mouldings round an opening, on the face f; `out` is the direction away from the wall."""
    ax, ay = bow(w, spring, rise, steps)
    for off, r in prof:
        x = np.r_[ax[0], ax, ax[-1]]
        y = np.r_[0.0, ay, 0.0]
        k = np.gradient(np.stack([x, y], 1), axis=0)
        n = unit(np.stack([-k[:, 1], k[:, 0]], 1))
        n[0], n[-1] = (-1, 0), (1, 0)
        m = len(x) // 2
        n[m] = (0, 1)
        x, y = x + n[:, 0] * off, np.maximum(y + n[:, 1] * off, 0) + np.where((np.arange(len(x)) == m), off * .5, 0)
        R.tube(skin, f(x + xc, y) + np.asarray(out) * r * .35, r, sides, dens=dens)


def lobes(R, skin, rib, h, r0, r1, a0, a1, n, deep=.30, nr=13, na=8, rr=.045, grow=lambda r: 1.0, dens=1.0):
    """A vault of long lobes, from r0(a) to r1(a), with a rolled rib under every joint."""
    step = (a1 - a0) / n
    for k in range(n):
        b = a0 + k * step
        f = lambda u, v: (lambda a, t: (lambda r: pt(r, a, h(r) + deep * grow(r) * (1 - (2 * u - 1) ** 2)))(r0(a) + (r1(a) - r0(a)) * t))(b + step * u, v)
        us, vs = np.linspace(0, 1, na + 1), np.linspace(0, 1, nr + 1)
        P = f(*np.meshgrid(us, vs))
        t = (r0(b + step * us) + 0 * us)[None] + np.r_[np.zeros((1, na + 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), axis=0)]
        w = np.sqrt(np.maximum(np.linalg.norm(np.diff(P, axis=1), axis=2) ** 2 - np.diff(t, axis=1) ** 2, 1e-6))  # where the edge runs aslant, only the way across counts
        w = np.c_[np.zeros(nr + 1), np.cumsum(w, axis=1)]
        R.surface(skin, f, us, vs, (0, -1, 0), dens=dens, T=np.stack([w - w[:, -1:] / 2, t], -1) + np.array([k * .37, k * .61]))
    for k in range(1, n):
        a = np.full(nr + 1, a0 + k * step)
        r = r0(a) + (r1(a) - r0(a)) * np.linspace(0, 1, nr + 1)
        R.tube(rib, pt(r, a, h(r) + .012), rr * (.7 + .5 * np.linspace(0, 1, nr + 1)), 6, dens=.5)


def line(r, a0, a1, n, y=0.0, off=0.0, sign=1):
    """A line along a wall r(a) and, for each point, the direction into the room (sign -1 on the outer wall)."""
    a = np.linspace(a0, a1, n + 1)
    P = pt(r(a), a, y)
    e = 1e-3
    d = unit(pt(r(a + e), a + e, 0) - pt(r(a - e), a - e, 0))
    S = np.stack([d[:, 2], np.zeros(n + 1), -d[:, 0]], 1)
    S = S * np.sign(np.einsum("ij,ij->i", S, pt(1, a, 0) * sign))[:, None]
    return P + S * off, S


def stand(R, id_, x, z, floor, r, high, skin="v-stand", ring="v-brass", n=18):
    """A turned stand like the resonator of a drum: foot, waist, table. The top is where the engine puts the work."""
    k = r * .92
    q = [(k * .98, 0), (k * .98, .07), (k * .90, .10), (k * .74, .20), (k * .665, high * .40), (k * .665, high * .56), (k * .76, high - .17), (k * .93, high - .075)]
    R.turned(skin, q, (x, floor, z), n, dens=1.3)
    R.turned(ring, [(k * .92, high - .078), (k * 1.0, high - .070), (k * 1.0, high - .012), (k * .985, high), (k * .92, high - .003)], (x, floor, z), n, dens=1.3)
    R.turned("v-top", [(k * .935, high - .002), (.0, high - .002)], (x, floor, z), n, dens=1.6)
    R.stands[id_] = {"top": round(high, 3)}


def bell_lamp(R, x, y, z, top, size=.24, skin="v-brass", power=60, colour=(1, .82, .60)):
    """A lamp shaped like a small open bell, its flame of glass hangs under the lip."""
    s, n = size, R.sides
    q = np.array([(.03, 1.30), (.22, 1.21), (.40, 1.02), (.49, .70), (.56, .40), (.70, .18), (1.0, 0)]) * s
    R.turned(skin, q[::-1], (x, y, z), n, dens=.8)
    R.turned(skin, [(.955 * s, -.012), (1.010 * s, -.010), (1.0 * s, .012)], (x, y, z), n, dens=.6)
    R.turned("v-lit", (q * [.96, 1] + [0, -.012])[::-1], (x, y, z), n, dens=.6, inside=True, cuts=(1, 2, 4))
    t = np.linspace(-1, 1, 6)
    R.turned("v-glow", [(.27 * s * math.sqrt(max(0, 1 - v * v)) + 1e-9, .42 * s + .30 * s * v) for v in t], (x, y, z), n, dens=.5)
    R.tube(skin, [(x, y + 1.28 * s, z), (x, (y + top) / 2, z), (x, top + .05, z)], .009, 5, dens=.2)
    R.lamps.append(dict(at=[x, y + .02 * s, z], size=.27 * s, power=power, colour=list(colour), kind="lamp"))


def beam(R, at, to, power, colour, size=(.3, .3), spread=120, axis=None):
    R.lamps.append(dict(at=[float(v) for v in at], to=[float(v) for v in to], power=power, colour=list(colour), size=list(size), spread=spread, kind="beam", **({"long": [float(v) for v in axis]} if axis is not None else {})))


def window(R, f, out, xc, w, sill, spring, rise, glass, bar="v-bronze", trim="v-brass", nx=4, ny=6):
    """A pane that glows, behind bars in waves, in a rolled frame. Everything lies before the wall, no opening is cut."""
    ax, ay = bow(w, spring, rise, 8)
    out = np.asarray(out, float)
    X = np.stack([ax, ax]); Yy = np.stack([np.full_like(ay, sill), ay])
    P = f(X + xc, Yy) + out * .02
    R.add(glass, P, np.broadcast_to(out, P.shape), np.stack([X, Yy], -1), look=out, dens=.3)
    at = lambda x: np.interp(x, ax, ay)
    for i in range(1, nx):
        x = -w + 2 * w * i / nx
        y = np.linspace(sill, at(x), 4)
        R.tube(bar, f(np.full(4, x + xc), y) + out * .05, .020, 6, dens=.4)
    for j in range(ny):
        for k in (-1, 1):
            t = np.linspace(-w, w, 17)
            y = sill + (spring + rise * .7 - sill) * (j + .5) / ny + k * .17 * np.sin(np.pi * nx * (t + w) / (2 * w) + np.pi / 2 * (j % 2))
            ok = y < at(t) - .01
            if ok.sum() > 3:
                R.tube(bar, f(t[ok] + xc, y[ok]) + out * (.062 + .012 * k), .014, 5, dens=.3)
    x, y = np.r_[ax[0], ax, ax[-1], ax[0]], np.r_[sill, ay, sill, sill]
    C = f(x + xc, y) + out * .05
    R.tube(trim, C, .055, 8, dens=.7)


def pilaster(R, f, n, t, x, y0, y1, skin="v-bronze", ring="v-brass", r=.11):
    """A half round shaft with knots before a wall, as the shaft has between its panels."""
    p = f(np.array([x]), np.array([y0]))[0]
    h = y1 - y0
    knots = [0, .09, .5, .91]
    prof = [(r * 1.35, 0), (r * 1.35, .12), (r * 1.05, .20)]
    for v in (.33, .66):
        prof += [(r * .86, h * v - .10), (r * 1.22, h * v - .03), (r * 1.22, h * v + .03), (r * .86, h * v + .10)]
    prof += [(r * .86, h - .25), (r * 1.3, h - .10), (r * 1.3, h)]
    R.turned(skin, prof, p, 10, up=n, share=.56, a0=-TAU * .28, dens=.8)


def moulding(R, r, sign, y, prof, skin, n, tile=None, a0=A0 - .1, a1=A1 + .1, dens=.9):
    C, S = line(r, a0, a1, n, y, 0, sign)
    R.swept(skin, C, S, prof, dens=dens, tile=tile)


def skirting(R, r, sign, Y, n=90, band="v-petals", tile=1.6, trough="v-trough"):
    moulding(R, r, sign, Y, soften([(.17, -.02), (.17, .09, .02), (.135, .12, .02), (.105, .13)], .02), "v-bronze", n)
    moulding(R, r, sign, Y, [(.105, .125), (.080, .525)], band, n, tile=tile)
    moulding(R, r, sign, Y, soften([(.080, .52), (.135, .545, .02), (.150, .60, .03), (.120, .655, .02), (.105, .640), (.105, .600)], .02), "v-brass", n)
    moulding(R, r, sign, Y, [(.107, .602), (-.02, .602)], trough, n)


def inlay(R, C, S, w=.022, h=.0055):
    R.swept("v-line", C, S, [(-w - .006, 0), (-w, h), (w, h), (w + .006, 0)][::-1], dens=.4)


def ground(R, r0, r1, a0, a1, Y, n=96, parts=8, skin="v-floor", rows=5):
    a = np.linspace(a0, a1, n + 1)
    m = n // parts
    for i in range(parts):
        b = a[i * m:i * m + m + 1]
        P = np.stack([pt(r0(b) + (r1(b) - r0(b)) * v, b, Y) for v in np.linspace(0, 1, rows)])
        R.add(skin, P, np.broadcast_to([0, 1, 0], P.shape), np.stack([P[..., 0], -P[..., 2]], -1), look=(0, 1, 0))


def dome_(R, skin, h, r0, r1, a0, a1, parts, na=8, nr=12, dens=1.0):
    """A smooth ceiling h(r) between two walls."""
    c = np.linspace(a0, a1, parts + 1)
    for i in range(parts):
        f = lambda u, v: (lambda r: pt(r, u, h(r)))(r0(u) + (r1(u) - r0(u)) * v)
        R.surface(skin, f, np.linspace(c[i], c[i + 1], na + 1), np.linspace(0, 1, nr + 1), (0, -1, 0), dens=dens, shift=(i * .71, i * .43))


def troughs(R, r, sign, y, n, power, colour, a0=A0 + 2, a1=A1 - 2, lean=.25, spread=150):
    C, S = line(r, a0, a1, n, y, .06, sign)
    for i in range(n):
        p = (C[i] + C[i + 1]) / 2
        beam(R, p, p + [0, 3, 0] - S[i] * lean, power, colour, (float(np.linalg.norm(C[i + 1] - C[i])), .05), spread, C[i + 1] - C[i])


# The opening round the shaft's gate, the same for all six rings: degrees from the gate's middle, metres above the floor, on r 11.30
# (gate_arch(11.3 / FACE) of scenes/rings/lib.py, thinned to 4 mm). The shaft's bronze arch laps this edge.
GATE = np.array([(9.17, 0.0), (9.17, 2.8), (9.087, 2.858), (8.964, 2.909), (8.802, 2.952), (8.601, 2.987), (8.226, 3.026), (7.762, 3.047), (7.43, 3.117), (7.184, 3.15), (6.918, 3.173),
                 (6.634, 3.185), (6.329, 3.187), (5.837, 3.17), (5.601, 3.215), (5.351, 3.251), (5.085, 3.275), (4.803, 3.289), (4.353, 3.289), (3.868, 3.266), (3.636, 3.313), (3.389, 3.348),
                 (3.125, 3.374), (2.845, 3.388), (2.394, 3.39), (1.907, 3.368), (1.698, 3.418), (1.467, 3.458), (1.215, 3.487), (0.943, 3.506), (0.495, 3.515), (0.0, 3.5)])
PASS = 1.45, 1.55, .80  # door to the landing: inside the stairs' passage of 3.00 by 2.42 m, 5 cm over it on every side


def gate_wall(R, skin, z, y, top, x1):
    """The wall round the shaft's gate: flat at r 11.30, open along the scallops that the shaft's bronze arch laps. Nothing of ours stands out there."""
    f = lambda x, v: pt(11.3, z + np.degrees(np.asarray(x, float) / 11.3), v + y)
    n = pt(1, z, 0)
    q = GATE[1:] * [math.radians(1) * 11.3, 1]
    for s in (-1, 1):
        X, V = np.meshgrid(np.linspace(s * x1, s * q[0, 0], 3), [-.05, q[0, 1], top])
        grid(R, skin, f, X, V, n)
        grid(R, skin, f, np.stack([s * q[:, 0]] * 2), np.stack([q[:, 1], np.full(len(q), top)]), n)


def halls(R, P_, me, Y, edge, vault, doors, D, ceiling, side="v-bossed", end="v-wave", post=(13.4, 21.4), lampy=(4.0, 2.9), glass="v-cool", win=(1.1, 4.3, 5.2, 1.2), extra=None, parts=(4, 11)):
    """North and south hall: gate to the gong, two doors to the galleries, door to the landing."""
    L, W = LOBBY, D["w"]
    flat = lambda P: np.stack([P[..., 0], -P[..., 2]], -1)
    for part, z in (("north", 0), ("south", 180)):
        R.part, c = part, doors[part]
        a = np.linspace(z - L - .3, z + L + .3, 13)
        P = np.stack([pt(r, a, Y) for r in np.linspace(11.3, edge + .05, 7)])
        R.add("v-floor", P, np.broadcast_to([0, 1, 0], P.shape), flat(P), look=(0, 1, 0))
        ceiling(R, z - L - .3, z + L + .3)
        for s in (-1, 1):
            b, b2 = z + s * L, z + s * A0
            f, g = (lambda r, y, b=b: pt(r, b, y + Y)), (lambda r, y, b2=b2: pt(r, b2, y + Y))
            n = unit(pt(1, b - 90 * s, 0))
            pierced(R, side, f, 11.28, edge + .1, c, W, D["spring"], D["rise"], lambda x: vault(x) - Y + .30, n, side=5, rows=(parts[0], 5), n=parts[1])
            frame(R, "v-brass", f, n, c, W, D["spring"], D["rise"])
            reveal(R, "v-bronze", f, g, c, W, D["spring"], D["rise"], n=parts[1], rows=parts[0])
            k = np.linspace(b - s * .16, b2 + s * .13, 4)
            P = np.stack([pt(np.full(4, r), k, Y + .006) for r in (c - W - .04, c + W + .04)])
            R.add("v-line", P, np.broadcast_to([0, 1, 0], P.shape), flat(P), look=(0, 1, 0), dens=.8)
            for x in post:
                if abs(x - c) > W + .35:
                    pilaster(R, f, n, None, x, .55, float(vault(x)) - Y - .02, r=.095)
            plinth = lambda x: R.turned("v-bronze", soften([(.17, -.02), (.17, .10, .02), (.13, .14, .02), (.13, .54, .02), (.16, .57, .02), (.16, .62, .02), (1e-9, .64)], .02), f(np.array([x]), np.array([0.0]))[0], 12, dens=.7)
            plinth(c - W - .22), plinth(c + W + .22)
            for x0, x1 in ((11.5, c - W - .2), (c + W + .2, edge)):
                C = pt(np.linspace(x0, x1, 4), b, Y)
                N = np.repeat(n[None], 4, 0)
                R.swept("v-petals", C, N, [(.075, .10), (.055, .50)], tile=1.6)
                R.swept("v-bronze", C, N, soften([(.14, -.02), (.14, .08, .02), (.075, .105)], .02), dens=.8)
                R.swept("v-brass", C, N, soften([(.055, .49), (.11, .515, .02), (.11, .56, .02), (-.01, .59)], .02), dens=.8)
        arc = lambda r: (lambda x, y: pt(r, z + np.degrees(x / r), y + Y))
        n = pt(1, z, 0)
        gate_wall(R, "v-bronze", z, Y, max(4.0, float(vault(11.3)) - Y + .35), math.radians(L + .2) * 11.3)
        x1 = math.radians(L + .2) * edge
        pierced(R, end, arc(edge), -x1, x1, 0, *PASS, lambda x: 0 * x + float(vault(edge)) - Y + .3, -n, side=5, rows=(4, 4))
        reveal(R, "v-bronze", arc(edge), arc(edge + .05), 0, *PASS)
        frame(R, "v-brass", arc(edge), -n, 0, *PASS)
        if win:
            window(R, arc(11.3), n, 0, *win, glass)
        for r, y, s, p in ((edge - 4.3, lampy[0], .26, 200), (15.0, lampy[1], .20, 110)):
            q = pt(r, z, 0)
            bell_lamp(R, q[0], Y + y, q[2], float(vault(r)) + .1, s, power=p)
        for s in P_["stands"]:
            if s["room"] == f"{me}-hall-{part}":
                stand(R, s["id"], s["x"], s["z"], Y, s["r"], .95)
                R.guests.append(dict(stand=s["id"], at=[s["x"], Y + .95, s["z"]], size=[.46, .60, .46]))
                q = np.array([s["x"], Y + 1.3, s["z"]])
                beam(R, q * [.86, 1, .86] + [0, 2.4, 0], q, 30, (1, .86, .66), (.06, .06), 32)
        if extra:
            extra(R, part, z)


def back(me, side=1):
    """Which way a visitor on this half's walk looks at a thing, and on: there its light picture begins and ends. side -1: the west, built as the east."""
    w = np.concatenate([np.linspace(a, b, max(2, int(math.dist(a, b) / .2)), endpoint=False) for line in plan()["routes"][me] for a, b in zip(line, line[1:])]) * [side, 1]

    def way(at):
        d = np.array([at[0], at[2]]) - w
        d = d[w[:, 0] * at[0] >= -.5]
        v = (d / np.maximum(np.hypot(*d.T), .3)[:, None] ** 3).sum(0)
        return unit(np.array([v[0], 0, v[1]]))
    return way


def both(R, gallery):
    """East as built, west as its mirror; everything that stands there goes with it."""
    from ring import Room
    R.part = "east"
    gallery(R, False)
    W = Room("w")
    W.pre, W.sides, W.back = R.pre, R.sides, R.back and back(R.me, -1)
    gallery(W, True)
    R.mirrored(W.rows, "west")
    R.stands |= W.stands
    flip = lambda v: [-v[0], v[1], v[2]]
    R.lamps += [{**l, **{k: flip(l[k]) for k in ("at", "to", "long") if k in l}} for l in W.lamps]
    R.guests += [{**g, "at": flip(g["at"])} for g in W.guests]
