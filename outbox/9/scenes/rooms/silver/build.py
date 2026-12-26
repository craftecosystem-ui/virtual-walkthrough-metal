"""The Silver Bell: silver blackens in the air and a hand polishes it bright again. Four discs like the moon, in a bell chased from both sides. Shapes, skins, lamps."""
import json
import math
import os
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter

import drawing
import web
import moons
import rounds
import skins
from base import C, DOOR, F, GREAT, H, LOOK, READY, TOP, TRUE, MOON, O, frame, hidden, pos, q, ray
from form import WORKS
from paint import V, Area, flat, mix, save, slope, smooth
from parts import TAU, arm, bead, below, cup, curve, faces, high, loft, rail, scallop, soft, stand, top, torus, tube, turned, unit, works
from relief import Relief, way
from solid import ball, normals

HERE = Path(__file__).resolve().parent
JOB = json.loads((HERE / "job.json").read_text(encoding="utf-8")) if (HERE / "job.json").exists() else {}
FINE = int(os.environ.get("SILVER_FINE") or JOB.get("fine", 3072))
ME = "silver"
WIDE, HIGH = F.round / 4 * F.ref, F.q1 * F.ref
assert abs(WIDE - drawing.WIDE) < .02 and abs(HIGH - drawing.HIGH) < .02, (WIDE, HIGH)

WHITE, GREY = V(.945, .952, .958), V(.70, .715, .735)
BLACK = V(.022, .023, .027)
COOL = V(.80, .87, .95)
YELLOW, VIOLET, BLUE = V(.90, .80, .53), V(.60, .42, .58), V(.30, .42, .66)
# which drawing hangs on which lobe, and from which side one sees it (bearing in the bell of its middle)
LOBES = [("A", 1), ("B", -1), ("A", -1), ("B", 1)]   # 45, 135, 225, 315
TALL, VALANCE = 1.36, .33                                 # the railing and the leaves under the hem
SLIT = dict(lo=3.42, hi=11.25, half=.29, eye=.50)


# ---- skins ---------------------------------------------------------------

def film(c, t):
    """tarnish by its thickness 0..1: white, yellow, red violet, blue"""
    t = np.clip(t, 0, 1)
    k = [0, .30, .62, 1.0]
    out = np.empty_like(c)
    for i in range(3):
        f = np.interp(t, k, [1, YELLOW[i], VIOLET[i], BLUE[i]])
        out[..., i] = c[..., i] * f
    return out


def edges(A, x, y, cloud):
    """air comes in at the slits and at the lip: only there the silver takes colour"""
    side = np.minimum(x, WIDE - x)
    e = np.exp(-np.maximum(side - .38, 0) / .42) * smooth(.9, 1.6, y) * smooth(8.9, 7.8, y)
    low = .45 * np.exp(-y / .16)
    return np.clip(np.maximum(e, low * .8) * (.62 + .34 * cloud), 0, .95)


def night(c, r, tone, rubbed, y):
    """The walls have not been polished for a long time: grey silver under a blue-black breath, deepest where the relief is deep; the ridges, where hands reach, shine.
    The film is no bare metal: it takes the soft light of the room, so the chased figures can be read."""
    k = np.clip(.60 + .5 * (tone - .4) - .55 * rubbed * smooth(7.5, 1.0, y), .22, 1)
    lum = c.mean(-1, keepdims=True)
    return (skins.SILVER * skins.film(k) * .6 + V(.125, .145, .180) * .75) * (.22 + .78 * lum), np.maximum(r, .32) + .06 * tone


def wall_skins(t):
    out = {}
    for which in "AB":
        S = drawing.draw(which, FINE)
        h, d = S.finish(seed=ord(which))
        h = h.astype(np.float32)
        low = gaussian_filter(h, .11 / S.px).astype(np.float32)
        out[which] = (low, S.px)
        ny, nx = h.shape
        A = Area(nx, ny, S.px)
        x, y = A.uv()
        cloud, fine = A.stain(3.1, .3, (.2, .6)), A.stain(.74, .1, (.5, .1))
        bare = smooth(-.006, .006, y - drawing.edge(x))          # over the drawn line the ground stays white
        ground = smooth(.0, .010, d)
        near = h - gaussian_filter(h, .035 / S.px)
        ridge = smooth(-.002, .009, near)
        cre = smooth(.000, -.007, near)
        beat = A.slope("beat", 2.4, .55)
        rub = A.slope("rub", .9, .55, .4)
        rest = slope(h - low, S.px)
        tone = cloud[..., 0] * .5 + fine[..., 0] * .5
        # front: bright ridges, black in the depths
        dark = np.clip(np.maximum(ground * (1 - bare), cre * (1 - .75 * bare)), 0, 1)
        c = mix(WHITE, GREY, np.clip(.50 * (1 - ridge) + .22 * (tone - .4), 0, 1))
        c = film(c, edges(A, x, y, cloud[..., 1] * 2 - 1))
        c = mix(c, BLACK * (1 + .5 * tone[..., None]), dark * (.94 - .10 * tone))
        r = .15 + .10 * tone + .06 * (1 - ridge) + .30 * dark
        s = rest + beat * (ground * bare * .8 + .16)[..., None] + rub * (1 - .5 * dark)[..., None]
        c, r = night(c, r, tone, .5 * ridge * (1 - dark), y)
        save(ME, f"front{which}", c, r, .42 + .30 * ridge * (1 - dark), s * .8, (WIDE, HIGH), t)
        # back, seen mirrored: a pale sheet, the figures are hollows, pitch still lies in the deep ones
        top_ = maximum_filter(gaussian_filter(h, .03 / S.px)[::4, ::4], int(.42 / S.px / 4) | 1)
        top_ = map_coordinates(top_, [(np.arange(ny)[:, None] / 4).repeat(nx, 1).astype(np.float32), (np.arange(nx)[None] / 4).repeat(ny, 0).astype(np.float32)], order=1, mode="nearest")
        left = smooth(.030, .055, top_) * smooth(.60, .76, h / np.maximum(top_, .02) + .30 * (cloud[..., 1] - .5) + .16 * (fine[..., 1] - .5))
        # a line drawn from the front stands up as a ridge at the back: it comes through the pitch and is rubbed bright
        line = np.clip(smooth(.0012, .0045, gaussian_filter(h, .030 / S.px) - gaussian_filter(h, .5)) * smooth(.02, .06, h), 0, 1)
        deep = left
        left = left * (1 - .78 * line)
        grim = np.clip(smooth(.008, .05, h) * .42 + .35 * np.exp(-(d / .02) ** 2) * (d > 0), 0, 1)
        c = mix(V(.86, .875, .89), GREY * .72, np.clip(grim + .25 * (tone - .4), 0, 1))
        c = film(c, edges(A, x, y, cloud[..., 1] * 2 - 1) * .9)
        c = mix(c, V(.011, .0105, .012), left)
        r = .22 + .10 * tone + .10 * grim
        r = r + (.17 + .10 * fine[..., 0] - r) * left
        c, r = night(c, r, tone, .4 * line, y)
        s = -rest * (1 - .25 * deep)[..., None] + beat * (.75 * (1 - left))[..., None] + rub * (1 - left)[..., None]
        s = (s + slope(.0035 * smooth(.2, .8, left), S.px))[:, ::-1]
        s[..., 0] *= -1
        save(ME, f"back{which}", c[:, ::-1], r[:, ::-1], ((1 - left) * (.42 + .30 * line))[:, ::-1], s, (WIDE, HIGH), t)
        np.savez(HERE_OUT / f"low{which}.npz", low=low[::4, ::4], px=S.px * 4)
    return out


def inlay(S, name, dx, dy):
    """one repeat of .6 x .6 m of the silver laid into the black"""
    if name == "dark":                       # a running stem with leaves and flowers, thin lines above and below
        for j in range(4):
            y0 = dy + .075 + j * .15
            x = np.linspace(0, .6, 80)
            side = 1 if j % 2 else -1
            S.stem(np.stack([dx + x, y0 + side * .026 * np.sin(x * TAU / .2)], 1), .0042, .0042, .001, .0004)
            for i in range(6):
                c, e = dx + .05 + i * .1, side * (1 if i % 2 == 0 else -1)
                S.flower(c, y0 - e * .024, .021, 6, .001, i, 1, fine=.0004)
                S.leaf(c + .012, y0 + e * .026, .5 * e, .042, .001, .36, .3 * e, 0, 0, fine=.0004)
                S.leaf(c - .012, y0 + e * .026, math.pi - .5 * e, .042, .001, .36, -.3 * e, 0, 0, fine=.0004)
            for z in (-.075, -.063):
                S.stem(np.array([(dx - .01, y0 + z), (dx + .3, y0 + z), (dx + .61, y0 + z)]), .0030, .0030, .001, .0004)
    elif name == "darkb":                    # a net of small four-petalled flowers
        n = 10
        for i in range(n):
            for j in range(n):
                x, y = dx + (i + .5 * (j % 2) + .25) * .06, dy + (j + .5) * .06
                S.flower(x, y, .017, 4, .001, math.pi / 4, 1, fine=.0004)
                for e in (-1, 1):
                    S.ball(x + .03, y + e * .0, .0040, .001)
                    S.stem(np.array([(x + e * .004, y + .018), (x + e * .015, y + .030), (x + e * .026, y + .042)]), .0026, .0026, .001, .0004)
    else:                                    # standing plants, one beside the other
        for j in range(2):
            for i in range(6):
                x, y = dx + (i + .5) * .1, dy + .012 + j * .3
                S.stem(np.array([(x, y), (x + .004, y + .11), (x, y + .215)]), .0050, .0036, .001, .0004)
                S.flower(x, y + .238, .032, 8, .001, 0, 1, fine=.0004)
                for z, L in ((.02, .066), (.075, .060), (.13, .050)):
                    for e in (-1, 1):
                        S.leaf(x, y + z, math.pi / 2 - e * .62, L, .001, .30, -.35 * e, 0, 0, fine=.0004)
                S.stem(np.array([(x + .05, y + .01), (x + .05, y + .14), (x + .05, y + .275)]), .0026, .0026, .001, .0004)


def tiles(t):
    n = 1024 if FINE < 2000 else 2048
    # planished sheet of the crown and of the reveals
    A = Area(n, n, 2.4 / n)
    a, b = A.stain(2.4, 0, (.2, .1)), A.stain(.8, 0, (.6, .3))
    save(ME, "sheet", skins.SILVER * skins.film(.52 + .40 * a[..., 1] + .15 * b[..., 0]) * .6 + V(.125, .145, .180) * .8, .34 + .055 * a[..., 0] + .03 * b[..., 0], .42, A.slope("beat", 2.4, .62) + A.slope("rub", .8, .5), (2.4, 2.4), t)
    A = Area(1024, 1024, 1 / 1024)
    m = skins.along()                                     # tubes: a stain would end in a hard line where they close
    save(ME, "ring", mix(V(.36, .38, .42), V(.28, .285, .32), m), .33 + .07 * m, 1, A.slope("rub", .5, .8) + A.slope("beat", 1.0, .10), (1, 1), t)
    # black metal with silver laid in flush, for stands and posts: the silver is matt and level, so it stays white at evening
    W = .60
    g = Area(1024, 1024, W / 1024).stain(W, 0, (.4, .4))
    for name in ("dark", "darkb", "darkc"):
        S = Relief(W, W, 1024)
        for dx in (-W, 0, W):
            for dy in (-W, 0, W):
                inlay(S, name, dx, dy)
        on = gaussian_filter(S.on.astype(np.float32), .7, mode="wrap")
        # a hair of a groove round each piece of silver, where the chisel went
        h = -.00035 * np.exp(-((on - .5) / .22) ** 2)
        save(ME, name, mix(V(.017, .018, .021) * (1 + .7 * g[..., :1]), COOL, on), .50 - .15 * on + .06 * g[..., 0], .95 * on, slope(gaussian_filter(h, .7, mode="wrap").astype(np.float32), S.px, True), (W, W), t, f0=.03)
    A = Area(1024, 1024, 1 / 1024)
    save(ME, "band", mix(COOL * .42, COOL * .22, m), .27 + .12 * m, 1, A.slope("rub", .5, .6), (1, 1), t)
    flat(ME, "lampglow", (1, .93, .84), t, glow=(13.6, 14.6, 15.9))
    if JOB.get("grey"):
        flat(ME, "grey", (.18, .18, .18), t)
    flat(ME, "halo", (.8, .9, 1), t, glow=(2.0, 2.4, 3.0))
    flat(ME, "milk", (.8, .9, 1), t, glow=(.52, .67, .94))


def pierced(name, W, Hh, holes, lines, t):
    """Sheet with leaf-shaped holes; each hole has a raised, rubbed edge. holes: x, y, direction, length, width. A little more than three quarters stays shut."""
    n = 640
    px = W / n
    m = int(round(Hh / px))
    X, Y = np.meshgrid((np.arange(n) + .5) * px, (np.arange(m) + .5) * px)
    d = np.full(X.shape, 1.0)
    for x, y, a, L, w in holes:
        for k in (-W, 0, W):
            u, v = (X - x - k) * math.cos(a) + (Y - y) * math.sin(a), (Y - y) * math.cos(a) - (X - x - k) * math.sin(a)
            r = (L * L + w * w) / (4 * w)                 # a leaf is where two circles meet
            d = np.minimum(d, np.maximum(np.hypot(u, v - (r - w / 2)), np.hypot(u, v + (r - w / 2))) - r)
    h = .0035 * np.exp(-((d - .007) / .0035) ** 2)
    for y in lines:
        h = np.maximum(h, .004 * np.exp(-((Y - y) / .006) ** 2))
    h = h.astype(np.float32)
    r = smooth(.001, .0035, h)
    save(ME, name, mix(V(.055, .060, .078), WHITE * .85, r), .42 - .20 * r, 1, slope(h, px), (W, Hh), t, cut=smooth(-.0008, .0008, d).astype(np.float32))


def fence(t):
    W, Hh = .44, TALL - .105
    holes, step = [], (Hh - .02) / 3
    for k in range(3):
        y = .01 + (k + .5) * step
        for i in range(8):
            a = (i + .5) * TAU / 8
            holes.append((W / 2 + .115 * math.cos(a), y + .115 * math.sin(a), a, .105, .034))
        for i in range(4):                                # and a small cross between four roses
            a = i * TAU / 4 + TAU / 8
            holes.append((.034 * math.cos(a), y + .034 * math.sin(a), a, .046, .017))
    pierced("fence", W, Hh, holes, (.012, *(.01 + k * step for k in (1, 2)), Hh - .012), t)
    W, Hh = .48, VALANCE                                  # leaves that hang, a long one and a short one in turn
    n = 640
    px = W / n
    X, Y = np.meshgrid((np.arange(n) + .5) * px, (np.arange(int(round(Hh / px))) + .5) * px)
    d = np.full(X.shape, 1.0)
    v = Hh - Y                                            # way down from the hem
    for x, L in ((0, .31), (.12, .235), (.24, .31), (.36, .235), (.48, .31)):
        w = .064 * np.sqrt(np.clip(1 - v / L, 0, 1)) * (1 + .25 * np.sin(np.pi * np.clip(v / L, 0, 1)))
        d = np.minimum(d, np.where(v < L, abs(X - x) - w, np.hypot(X - x, v - L)))
    d = np.minimum(d, v - .11)
    hole = np.full(X.shape, 1.0)
    for x, L in ((0, .19), (.12, .13), (.24, .19), (.36, .13), (.48, .19)):
        r = (.09 ** 2 + .022 ** 2) / (4 * .022)
        hole = np.minimum(hole, np.maximum(np.hypot(v - L, X - x - (r - .011)), np.hypot(v - L, X - x + (r - .011))) - r)
    h = (.0035 * np.exp(-((d + .006) / .0035) ** 2) + .003 * np.exp(-((hole - .006) / .003) ** 2) + .004 * np.exp(-((v - .03) / .008) ** 2)).astype(np.float32)
    r = smooth(.001, .0035, h)
    save(ME, "valance", mix(V(.055, .060, .078), WHITE * .85, r), .42 - .20 * r, 1, slope(h, px), (W, Hh), t, cut=(smooth(.0008, -.0008, d) * smooth(-.0008, .0008, hole)).astype(np.float32))


# ---- shapes --------------------------------------------------------------

def half(y):
    """half the width of the slit in metres at height y; round eyes at both ends, drilled so that the sheet does not tear"""
    y = np.asarray(y, float)
    lo, hi, w, e = SLIT["lo"], SLIT["hi"], SLIT["half"], SLIT["eye"]
    mid = np.where((y > lo + e) & (y < hi - e), w * np.interp(y, [lo, hi], [1.12, .80]), 0)
    eye = np.maximum(np.sqrt(np.maximum(e * e - (y - lo - e) ** 2, 0)), np.sqrt(np.maximum((e * .82) ** 2 - (y - hi + e * .82) ** 2, 0)))
    return np.maximum(mid, eye)


def lift(which):
    z = np.load(HERE_OUT / f"low{which}.npz")
    low, px = z["low"], float(z["px"])
    return lambda u, v: map_coordinates(low, [np.clip(v / px - .5, 0, low.shape[0] - 1), np.clip(u / px - .5, 0, low.shape[1] - 1)], order=1, mode="nearest")


def heights():
    lo, hi = SLIT["lo"], SLIT["hi"]
    s = np.r_[0, .006, .025, .06, .115, .19, .29, .40, .5, .60, .71, .81, .87]
    d, e = 2 * SLIT["eye"], 2 * .82 * SLIT["eye"]
    k = np.concatenate([lo + s * d, hi - s * e, np.linspace(lo + d, hi - e, 32), np.linspace(F.lip, lo, 8), np.linspace(hi, F.y1, 14)])
    return np.unique(np.round(k, 5))


def rim_at(sign, cusp, y):
    """the edge of the slit on the inner face"""
    w = half(y)
    a = np.zeros_like(y)
    for _ in range(6):
        a = np.arcsin(np.clip(w / (F.factor(a) * F.r(y)), 0, 1))
    return cusp + sign * a


def lobes():
    y = heights()
    for k, (which, side) in enumerate(LOBES):
        a0, a1 = k * TAU / 4, (k + 1) * TAU / 4
        lo, hi = rim_at(1, a0, y), rim_at(-1, a1, y)
        e = np.linspace(0, 1, 73)
        e = e + .055 * np.sin(TAU * e) * -1 * .6
        A = lo[:, None] + (hi - lo)[:, None] * e[None]
        Y = np.repeat(y[:, None], len(e), 1)
        u, v = (F.along(A) - F.along(np.array(a0))) * F.ref, F.q(Y) * F.ref
        get = lift(which)
        z = get(u, v) if side > 0 else -get(WIDE - u, v)
        z = z * smooth(0, .5, np.minimum(u, WIDE - u)) * smooth(0, .3, v) * smooth(HIGH, HIGH - .4, v)
        P0 = F.point(A, F.r(Y), Y)
        n = H.inward(P0)
        P = P0 + n * z[..., None] * (F.r(Y) / F.ref)[..., None]
        q.add("wall", ("front" if side > 0 else "back") + which, P, H.inward(P), np.stack([u, v], -1), faces(*P.shape[:2]), chart=f"wall{k}")
        H.cap("cap", "sheet", a0, a1, F.y1, 20, 30, chart="cap", at=(8, 8))


def slits():
    lo, hi = SLIT["lo"], SLIT["hi"]
    y = heights()
    y = y[(y >= lo - 1e-6) & (y <= hi + 1e-6)]
    for k in range(4):
        cusp = k * TAU / 4
        left, right = rim_at(-1, cusp, y), rim_at(1, cusp, y)
        a = np.r_[left, right[::-1][1:-1]]
        yy = np.r_[y, y[::-1][1:-1]]
        a, yy = np.r_[a, a[:1]], np.r_[yy, yy[:1]]
        inner = F.point(a, F.r(yy), yy)
        axis = H.at(cusp, 1.0) - H.at(cusp, 0.0)
        deep = np.linspace(-.012, 1, 5)
        thick = float(F.r_out(7) - F.r(7)) + .16
        P = np.stack([inner + axis * thick * d for d in deep])
        mid = np.array([*(H.at(cusp, 9.0))])
        N = normals(P)
        to = np.stack([mid[0] - P[..., 0], 0 * P[..., 1], mid[2] - P[..., 2]], -1)
        to[..., 1] = np.clip((lo + hi) / 2 - P[..., 1], -.4, .4)
        to = to - axis * np.einsum("ijk,k->ij", to, axis)[..., None]
        N = N * np.where(np.einsum("ijk,ijk->ij", N, to) < 0, -1.0, 1.0)[..., None]
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(inner, axis=0), axis=1))]
        q.add("reveal", "sheet", P, N, np.stack([np.repeat(s[None], 5, 0), np.repeat(deep[:, None] * thick, len(s), 1)], -1), faces(*P.shape[:2]))
        tube(q, "slitrim", "ring", inner - axis * .018, .046, 8, up=axis, closed=True, flat=.8)


def outer():
    """the outside for the far list, with the same slits, so that one sees through from the bells beside"""
    for m in (q.p, q.m):
        m.pop(("outer", "sheet"))
    y = heights()
    y = np.unique(np.r_[F.lip + .12, y[y > F.lip + .12], np.linspace(F.y1, F.lip + F.high, 24)])
    for k in range(4):
        a0 = k * TAU / 4
        w = half(y) / np.maximum(F.r_out(y) * .9, .02)
        A = (a0 + w)[:, None] + (TAU / 4 - 2 * w)[:, None] * np.linspace(0, 1, 25)[None]
        Y = np.repeat(y[:, None], 25, 1)
        P = F.point(A, F.r_out(Y), Y)
        N = normals(P)
        o = P - np.array([C[0], 0, C[2]])
        o[..., 1] = 1.0
        N *= -1.0 if np.einsum("ijk,ijk->ij", N, o).sum() < 0 else 1.0
        q.add("outer", "sheet", P, N, np.stack([(F.along(A) - F.along(np.array(a0))) * 9.0, F.s(np.minimum(Y, F.lip + F.high))], -1), faces(*P.shape[:2]), only="far")


def valance():
    """Leaves of pierced silver that hang from the hem, except over the doors: they take the glare off the edge of the sky."""
    a = np.linspace(0, TAU, 289)
    P = F.point(a, F.r(F.lip) - .07, F.lip + .02)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    s *= round(s[-1] / .48) * .48 / s[-1]
    gate = [math.radians(b) - H.az for b in F.entrances()]
    drop = np.array([0, -VALANCE, 0])
    for i in range(288):
        if any(abs((a[i] + a[i + 1]) / 2 - g - TAU * round(((a[i] + a[i + 1]) / 2 - g) / TAU)) < .16 for g in gate):
            continue
        n = np.array([C[0], P[i, 1], C[2]]) - P[i]
        n /= np.linalg.norm(n)
        for f in (1, -1):
            Q = np.stack([P[i:i + 2] + drop, P[i:i + 2]]) + n * .004 * f
            T = np.array([[(s[i], 0), (s[i + 1], 0)], [(s[i], VALANCE), (s[i + 1], VALANCE)]])
            if f < 0:
                T[..., 0] = -T[..., 0]
            q.add("valance", "valance", Q, np.broadcast_to(n * f, (2, 2, 3)), T, faces(2, 2))


def seams():
    """the sheets are joined where the slits end: a rolled wire over every joint"""
    for k in range(4):
        cusp = k * TAU / 4
        for a, b in ((F.lip, SLIT["lo"]), (SLIT["hi"], F.lip + F.high - .42)):
            y = np.linspace(F.s(a), F.s(b), 26)
            y = F.y_of_s(y)
            c = np.stack([H.at(cusp, float(F.factor(cusp)) * float(F.r(v)) - .010, v) for v in y])
            t = cusp + H.az
            tube(q, "seam", "ring", c, np.interp(y, [2, 12, 15.8], [.050, .042, .022]), 8, up=np.array([math.cos(t), 0, math.sin(t)]))
            i = -1 if a < SLIT["lo"] else 0
            ball(q, "seam", "ring", c[i], .075, 16, 9)
    for y, r in ((F.y1, .045), (F.y1 + 1.15, .030)):
        a = np.concatenate([np.linspace(k * TAU / 4, (k + 1) * TAU / 4, 31)[:-1] for k in range(4)] + [[TAU]])
        c = F.point(a, F.r(y) - .006, y)
        tube(q, "seam", "ring", c, r, 8, up=np.array([0, 1.0, 0]), closed=False)
    turned(q, "boss", "ring", curve([(.06, 14.62), (.16, 14.66), (.24, 14.80), (.20, 14.96), (.34, 15.10), (.62, 15.26), (.86, 15.38), (.96, 15.52)], 5), C, 48)


LEAF = scallop(4, .13)


def floors():
    H.floor("water", 9)
    below(q, O, F, "dark", "ring")
    for P, N, T, I in q.p[("edge2", "dark")]:             # the underside is a flat bowl: its pattern is laid on from below, or it would be drawn long towards the middle
        T[:] = P[:, [0, 2]] - [C[0], C[2]]
    loft(q, "dais", "block", soft([(1.10, 0), (1.10, .124), (1.086, .14)], .007), C, LEAF, H.az, 96)
    top(q, "dais", "block", 1.086, .14, C, LEAF, H.az, 96)
    stand(q, C[0], C[2], .54, TOP - .14, 0, LEAF, (), H.az, "rim", "band", "felt", 72, y0=.14)      # polished: with the moon above it is one bright line in the dark
    t = np.array(C) + TRUE["r"] * ray(TRUE["back"])
    stand(q, float(t[0]), float(t[2]), .17, TRUE["y"] - .14, 0, LEAF, (), H.az, "rim", "band", "felt", 48, y0=.14)
    glade()
    H.channel(10.55, "milk", w=.05, y=.006)


def glade():
    """The way of the moon to each door: one line of silver let into the floor, whole at the door, broken more and more towards the fountain."""
    for door in (DOOR, 335.9):
        d = np.array([math.sin(math.radians(door)), 0, -math.cos(math.radians(door))])
        s = np.array([-d[2], 0, d[0]])
        z, k = 9.9, 0
        while z > 1.45:
            near = min(1, (z - 1.2) / 8.7)
            long = min(.05 + 1.5 * near ** 1.6, z - 1.3)
            a, b, w = z, z - long, .016
            P = np.array([[C[0], .004, C[2]] + a * d - w * s, [C[0], .004, C[2]] + a * d + w * s, [C[0], .004, C[2]] + b * d - w * s, [C[0], .004, C[2]] + b * d + w * s]).reshape(2, 2, 3)
            q.add("glade", "glade", P, np.broadcast_to([0, 1.0, 0], P.shape), np.array([[(0, a), (2 * w, a)], [(0, b), (2 * w, b)]]), faces(2, 2))
            z, k = z - long - (.035 + .16 * (1 - near) ** 1.3), k + 1
        print("pieces of the line", k)


def lamps():
    cool = (.80, .90, 1.0)
    L = O.line(10.55)
    L = np.concatenate([L, L[:1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]
    n = 28
    for i in range(n):                                    # a breath on the hem of the walls
        at = lambda t: np.array([np.interp(t % s[-1], s, L[:, j]) for j in range(3)])
        p = at((i + .5) / n * s[-1])
        o = unit(p - np.array(C))
        H.light("channel", "AREA", p + [0, .020, 0], 20, cool, size=(s[-1] / n * .9, .09), to=p + o * .42 + [0, 3.4, 0], spread=132)
    for i in range(6):                                    # broad soft moonlight on the walls, from the middle outwards: no mirror shows these sheets, no panorama either
        a = TAU * (i + .5) / 6
        H.light("wash", "AREA", H.at(a, 2.2, 6.2), 240, (.74, .86, 1.0), size=(2.0, 3.0), to=H.at(a, 9.0, 6.8), spread=170, dark=True)
    # the path of the moon on still water, from the door to the fountain
    for door in (DOOR, 335.9):
        d = np.array([math.sin(math.radians(door)), 0, -math.cos(math.radians(door))])
        for z, power in ((2.7, 90), (5.0, 60), (7.6, 30)):
            p = np.array([C[0], 0, C[2]]) + z * d
            H.light("path", "SPOT", p + [0, 5.2, 0], power, (.72, .85, 1.0), size=.4, to=p, wide=34, blend=1.0)
    H.light("crown", "SPOT", (C[0], 14.3, C[2]), 1600, (.60, .76, 1.0), size=.4, to=(C[0], 0, C[2]), wide=120, blend=1.0)


NEAR = [("wall", .018), ("halo", .002), ("cap", .010), ("reveal", .006), ("slitrim", .005), ("seam", .005), ("boss", .004), ("moons", .0016), ("foot", .002), ("lace", .0012), ("lacewire", .0008), ("holder", .0006), ("felt", .0002), ("wires", .002), ("floor", .002), ("dais", .003), ("glade", .0002), ("channel", .004), ("cups", .003), ("rail", .0045), ("valance", .0002), ("stands", .002), ("arms", .0009), ("lip", .003), ("outer", .02), ("edge", .01)]
FAR = [("wall", .07), ("halo", .01), ("cap", .06), ("reveal", .04), ("slitrim", .03), ("seam", .03), ("outer", .03), ("moons", .02), ("foot", .018), ("rail", .008), ("stands", .010), ("dais", .01), ("lip", .01), ("edge", .03)]
DENSE = [("floor", 40), ("halo", 20), ("stands", 40), ("dais", 40), ("glade", 60), ("rail-panel", 18), ("rail", 20), ("valance", 18), ("lip", 20), ("wall", 21), ("cap", 14), ("reveal", 18), ("slitrim", 12), ("seam", 12), ("moons", 60), ("foot", 34), ("lace", 60), ("lacewire", 4), ("holder", 60), ("felt", 300), ("wires", 4), ("cups", 26), ("arms", 24), ("outer", 7), ("edge", 10), ("channel", 16)]

HIDE = ("stands", "dais", "foot", "holder", "arms", "moons")      # their light picture closes on the side that nobody sees, with more points round narrow pieces


def shapes():
    lobes()
    slits()
    seams()
    H.lip("sheet", "ring")
    outer()
    floors()
    lamps()
    placed, larges, blocked = moons.all_of()
    t = np.array(C) + TRUE["r"] * ray(TRUE["back"])
    placed[1] = dict(y=TRUE["y"], turn=math.degrees(H.az), x=float(t[0]), z=float(t[2]))
    w = WORKS["silver"][1]
    larges.append(dict(spot=1, scale=GREAT, x=float(C[0]), y=TOP, z=float(C[2]), turn=math.degrees(H.az), large=True, size=[round(GREAT * w[k], 4) for k in ("width", "height", "depth")]))
    k = TALL / .98
    posts = soft([(.070, 0), (.070, .03), (.050, .05), (.032, .10), (.028, .48 * k), (.032, .84 * k), (.050, .90 * k), (.054, .96 * k), (.054, .98 * k + .04), (.030, .98 * k + .06)], .008)
    end = curve([(r, y + .98 * (k - 1)) for r, y in ((.030, 1.04), (.050, 1.07), (.058, 1.11), (.042, 1.155), (.013, 1.19), (.009, 1.215), (0, 1.23))], 4)
    rail(q, F, O, F.floor_r - .20, "fence", "dark", "dark", 1.32, tall=TALL, size=(.44, TALL - .105), posts=posts, cap=end)
    valance()
    tops = {n: v["y"] for n, v in placed.items()}
    F.stands = [{**s, **({"x": float(moons_at[n][0]), "z": float(moons_at[n][2])} if n in moons_at else {})} for s in F.stands if (n := int(s["id"].split("-")[-1]))]
    shown = works(F, tops)
    for v in shown:
        v.update(placed.get(v["spot"], {}))
    shown += [{**next(v for v in shown if v["spot"] == b["spot"]), **b} for b in larges]
    shown = [{**v, **({"look": LOOK[v["spot"]]} if v["spot"] in LOOK else {})} for v in shown if v["spot"] in READY]
    y = np.unique(np.r_[np.linspace(SLIT["lo"], SLIT["hi"], 60), heights()])
    y = y[(y >= SLIT["lo"]) & (y <= SLIT["hi"])]
    (HERE_OUT / "slits.json").write_text(json.dumps([{"az": k, "from": SLIT["lo"], "to": SLIT["hi"], "half": np.stack([y, half(y)], 1).round(3).tolist()} for k in (0, 90, 180, 270)]))
    r4 = lambda p: [round(float(v), 4) for v in p]
    before = lambda m, u, w: frame(m)[0](u, w, 1.7)
    # only what is hammered bright mirrors the strips of light; wall, floor, fence and dark metal get panoramas without them, or they show flat sheets with straight sides
    places = (
        (pos(-1.5, -1.9, 1.7), "before the fountain", ("rim",), True),
        (before("new", -.2, -1.5), "before the disc next to the door", ("new", "lace"), True),
        (before("half", -.2, -1.5), "before the half disc", ("half",), True),
        (before("old", .2, -1.5), "before the disc deep in the room", ("old",), True),
        (pos(-1.5, -1.6, 3.3), "before the full moon", ("full",), True),
        (pos(2.2, -2.2, 9.0), "up in the bell", ("frontA", "frontB", "backA", "backB", "sheet", "ring"), False),
        (pos(-1.5, -1.9, 1.7), "the floor and all that stands dark on it", ("water", "back", "dark", "darkb", "darkc", "band", "block", "arm", "glade", "fence", "valance", "iron"), False),
    )
    for l in H.lights:                                    # drawn at exposure 0: the powers above were found at .6
        l["power"] *= 2 ** .6
    rounds.calm(q, hidden, HIDE, {k: v for k, v in DENSE if k in HIDE}, most=90)
    H.finish(shown, dict(tops=tops, blocked=blocked, captures=[{"file": f"cap-{i + 1}.npy", "at": r4(a), "what": b, "for": list(c), "strips": d} for i, (a, b, c, d) in enumerate(places)]))
    middle = [(k, max(.006, v * 2)) for k, v in NEAR]
    web.export(ME, q, NEAR, FAR, DENSE, skip_far=("glade", "cups", "arms", "boss", "channel", "lace", "lacewire", "holder", "felt", "wires"), middle=middle)


def paint(t):
    for m, n, seed in (("new", 3072, 1100), ("half", 3072, 1200), ("old", 2560, 1300), ("full", 2560, 1400)):
        skins.moon(t, m, n if FINE > 2000 else 900, seed, tile=bool(JOB.get("tile")) and m == "half")
    skins.back(t, 2048 if FINE > 2000 else 700)
    skins.lace(t)
    skins.rest(t)


from base import SPOTS as moons_at  # noqa: E402
from form import BELLS  # noqa: E402

HERE_OUT = BELLS / "shapes" / f"{ME}-low"
HERE_OUT.mkdir(parents=True, exist_ok=True)

if __name__ == "__main__":
    t = {}
    what = sys.argv[1:] or ["wall_skins", "tiles", "fence", "paint", "shapes"]
    if len(what) < 5:
        from paint import table
        t = table(ME)
    for k in what:
        globals()[k](*(() if k == "shapes" else (t,)))
