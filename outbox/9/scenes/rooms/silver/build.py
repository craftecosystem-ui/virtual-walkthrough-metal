"""The Silver Bell: four lobes chased from both sides, four slits, a turning pellet. Shapes, skins, lamps."""
import json
import math
import os
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter

import drawing
import web
from form import WORKS
from hall import Hall
from paint import V, Area, flat, mix, save, slope, smooth
from parts import TAU, arm, bead, below, cup, curve, faces, high, loft, rail, scallop, soft, stand, top, torus, tube, turned, unit, works
from relief import Relief, way
from solid import ball, normals

HERE = Path(__file__).resolve().parent
JOB = json.loads((HERE / "job.json").read_text(encoding="utf-8")) if (HERE / "job.json").exists() else {}
FINE = int(os.environ.get("SILVER_FINE") or JOB.get("fine", 3072))
ME = "silver"
H = Hall(ME, cap=6.5, cusps=(0, 90, 180, 270), cuts=(0, 90, 180, 270), n=168)
F, O, q, C = H.F, H.O, H.q, H.C
WIDE, HIGH = F.round / 4 * F.ref, F.q1 * F.ref
assert abs(WIDE - drawing.WIDE) < .02 and abs(HIGH - drawing.HIGH) < .02, (WIDE, HIGH)

WHITE, GREY = V(.945, .952, .958), V(.70, .715, .735)
BLACK = V(.022, .023, .027)
COOL = V(.80, .87, .95)
YELLOW, VIOLET, BLUE = V(.90, .80, .53), V(.60, .42, .58), V(.30, .42, .66)
# which drawing hangs on which lobe, and from which side one sees it (bearing in the bell of its middle)
LOBES = [("A", 1), ("B", -1), ("A", -1), ("B", 1)]   # 45, 135, 225, 315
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
        save(ME, f"front{which}", c, r, 1, s, (WIDE, HIGH), t)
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
        s = -rest * (1 - .25 * deep)[..., None] + beat * (.75 * (1 - left))[..., None] + rub * (1 - left)[..., None]
        s = (s + slope(.0035 * smooth(.2, .8, left), S.px))[:, ::-1]
        s[..., 0] *= -1
        save(ME, f"back{which}", c[:, ::-1], r[:, ::-1], (1 - left)[:, ::-1], s, (WIDE, HIGH), t)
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
    save(ME, "sheet", mix(WHITE, GREY, np.clip(.04 + .18 * a[..., 1] * b[..., 0], 0, 1)), .115 + .055 * a[..., 0] + .03 * b[..., 0], 1, A.slope("beat", 2.4, .62) + A.slope("rub", .8, .5), (2.4, 2.4), t)
    # pitch: black, poured, a little wavy, scratched where people walk
    A = Area(n, n, 3.6 / n)
    a, b = A.stain(3.6, 0, (.2, .1)), A.stain(1.2, 0, (.1, .8))
    save(ME, "pitch", mix(V(.0085, .0088, .0105), V(.030, .031, .035), a[..., 1] * .7), .34 + .16 * smooth(.35, .9, a[..., 0]) + .05 * b[..., 0], 0, slope(.0011 * gaussian_filter(a[..., 1], 14, mode="wrap"), A.px, True) + A.slope("rub", 1.2, .8), (3.6, 3.6), t, f0=.025)
    A = Area(1024, 1024, 1 / 1024)
    a = A.stain(1.0, 0, (.2, .3))
    m = smooth(.45, .95, a[..., 1])
    save(ME, "ring", mix(WHITE, V(.50, .52, .56), m * .8), .23 + .14 * m, 1, A.slope("rub", .5, .8) + A.slope("beat", 1.0, .10), (1, 1), t)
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
    save(ME, "band", mix(COOL * .92, COOL * .62, m), .27 + .12 * m, 1, A.slope("rub", .5, .6), (1, 1), t)
    flat(ME, "lampglow", (1, .93, .84), t, glow=(24, 21.5, 18))
    if JOB.get("grey"):
        flat(ME, "grey", (.18, .18, .18), t)
    flat(ME, "milk", (.8, .9, 1), t, glow=(3.2, 3.9, 4.8))


def fence(t):
    W, Hh = .44, .87
    S = Relief(W, Hh, 640)
    for x in (.012, W - .012):
        S.stem(np.array([(x, -.1), (x, .5), (x, 1.0)]), .030, .030, .006, .001)
    for y in (.016, Hh - .016):
        S.stem(np.array([(-.1, y), (.2, y), (.6, y)]), .030, .030, .006, .001)
    for n, (x, y) in enumerate(((.22, .232), (.22, .638))):
        for i in range(4):
            a = (i + .5) * TAU / 4
            S.stem(np.array([(x + k * math.cos(a), y + k * math.sin(a)) for k in np.linspace(.04, .192, 12)]), .011, .017, .006, .001)
        S.ring(x, y, .190, .018, .008)
        S.flower(x, y, .078, 8, .011, n * .2, 2, fine=.0011)
    for y, up in ((.012, 1), (.858, -1)):
        for x, e in ((.012, 1), (.428, -1)):
            S.leaf(x, y, math.atan2(up, e), .088, .008, .50, .2 * e * up, 0, 3, fine=.0012)
    for x in (.030, .410):
        S.flower(x, .435, .036, 6, .009, 0, 1, fine=.001)
    S.ball(.22, .435, .024, .009)
    on = gaussian_filter(S.on.astype(np.float32), .8)
    h = gaussian_filter(S.H, .8)
    r = smooth(.001, .006, h)
    save(ME, "fence", mix(V(.10, .105, .115), WHITE, r), .40 - .22 * r, 1, slope(h, S.px), (W, Hh), t, cut=on)


def ball_save(S, name, metres, t):
    """silver all over: black only lies along the lines and thinly in the matted ground"""
    h, d = S.finish(plain=-1)
    near = h - gaussian_filter(h, .02 / S.px)
    A = Area(S.nx, S.ny, S.px)
    tone = A.stain(1.445, 0, (.2, .5))[..., 0]
    dark = np.clip(np.maximum(smooth(0, .006, d) * (.30 + .70 * np.exp(-(d / .022) ** 2)), smooth(0, -.005, near)), 0, 1)
    c = mix(mix(WHITE, GREY, .3 * tone), BLACK, dark * .92)
    save(ME, name, c, .14 + .08 * tone + .3 * dark, 1, slope(h, S.px) + A.slope("rub", .723, .4), metres, t)


def pellet_skin(t):
    """the ball: one plant in four ages round it, bud, half open, in full flower, in fruit, so that its slow turn is seen; each pole has a picture of its own"""
    R, up = PELLET, math.pi / 2
    W, Hh = TAU * R, math.pi * R
    lo, m, Q = R * POLE, Hh / 2, W / 4
    S = Relief(W, Hh, max(1024, FINE // 2))
    for y in (lo + .035, Hh - lo - .035):
        S.stem(np.array([(-.1, y), (W / 2, y), (W + .1, y)]), .035, .035, .022, .001)
    for k in range(5):                                    # beads between the ages
        for y in np.arange(lo + .10, Hh - lo - .07, .062):
            S.ball(k * Q, y, .021, .016)
    for k in range(4):
        x, y0, y1 = (k + .5) * Q, lo + .06, (m - .20, m - .12, m - .04, m - .17)[k]
        S.stem(np.stack([x + .03 * np.sin(np.linspace(0, 3, 20)), np.linspace(y0, y1, 20)], 1), .046, .032, .034)
        n = (1, 2, 2, 1)[k]
        for i in range(n):                                # leaves, more of them the older the plant
            for e in (-1, 1):
                S.leaf(x, y0 + .05 + i * .16, up - e * (1.12 - .10 * i), (.34, .42, .47, .47)[k], .038, .30, -e * .3, (0, 0, 3, 3)[k], 4)
        if k == 0:
            for a, L in ((.62, .36), (-.62, .36), (0, .52)):
                P = np.array([(x, y1 - .12), (x - .16 * a, y1 + .06), (x - .36 * a, y1 + .16)])
                S.stem(way(P, 14), .026, .022, .028)
                S.leaf(*P[-1], up + a * .7, L, .055, .30, 0, 0, 2)
        elif k == 1:
            for a, L in ((1.15, .50), (-1.15, .50), (.78, .60), (-.78, .60), (.40, .66), (-.40, .66), (0, .70)):
                S.leaf(x, y1, up + a, L, .050, .21, -.12 * np.sign(a), 0, 3)
            S.ball(x, y1, .085, .050)
        elif k == 2:
            S.flower(x, m + .20, .60, 12, .075, 0, 3)
        else:
            S.fruit(x, y1, up, .74, .085)
            for e in (-1, 1):
                S.fruit(x + e * .20, y1 + .02, up - e * .95, .38, .055)
    ball_save(S, "pellet", (W, Hh), t)

    H2 = lo + .04                                         # half the side of the picture for a pole
    S = Relief(2 * H2, 2 * H2, max(1024, FINE // 4))
    S.ring(H2, H2, lo - .035, .035, .022)
    a = np.linspace(0, 1.7 * TAU, 90)
    r = np.linspace(.19, lo - .155, 90)
    P = H2 + np.stack([r * np.cos(a), r * np.sin(a)], 1)
    S.stem(P, .014, .026, .026)
    for i in range(6, 84, 5):                             # the leaves grow with the stem
        g = a[i] + math.pi / 2
        L = .07 + .08 * i / 88
        for e in (-1, 1):
            S.leaf(*P[i], g - e * .85, L, .026, .34, e * .3, 0, 0)
    S.flower(*P[-1], .085, 8, .035, 0, 1)
    S.ball(*P[0], .016, .02)
    S.flower(H2, H2, .15, 8, .04, 0, 2)
    ball_save(S, "pole", (2 * H2, 2 * H2), t)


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


BALL = 8.55
PELLET = .92                                              # its radius
POLE = math.radians(37)                                   # so far from each pole the ball has the picture of the pole, or its skin would be drawn long
TURN = 180                                                # seconds for one turn


def pellet():
    R, at = PELLET, (C[0], BALL, C[2])
    g = np.linspace(POLE, math.pi - POLE, 25)
    turned(q, "pellet", "pellet", np.stack([R * np.sin(g), -R * np.cos(g)], 1), at, 64, scale=R)
    P, N, T, I = q.p[("pellet", "pellet")][-1]
    T[:, 1] += R * POLE
    H2 = R * POLE + .04
    for e in (-1, 1):
        g = np.linspace(.035, POLE, 9)[::-e]
        turned(q, "pellet", "pole", np.stack([R * np.sin(g), e * R * np.cos(g)], 1), at, 64)
        P, N, T, I = q.p[("pellet", "pole")][-1]
        d = P - at
        r = np.hypot(d[:, 0], d[:, 2])
        T[:] = H2 + d[:, [0, 2]] * (R * np.arctan2(r, np.abs(d[:, 1])) / r)[:, None]
    turned(q, "hang", "ring", curve([(.22, BALL + R - .035), (.20, BALL + R + .03), (.10, BALL + R + .08), (.055, BALL + R + .20), (.075, BALL + R + .26), (.03, BALL + R + .33)], 4), C, 28)
    turned(q, "hang", "ring", curve([(0, BALL - R - .10), (.035, BALL - R - .075), (.05, BALL - R - .035), (.03, BALL - R - .005), (.15, BALL - R + .022)], 4), C, 28)
    a, b = BALL + R + .30, 14.70
    n = 13
    for i in range(n):
        h = (b - a) / n
        m = a + h * (i + .5)
        g = np.linspace(0, TAU, 17)
        w = np.array([math.cos(i % 2 * math.pi / 2), 0, math.sin(i % 2 * math.pi / 2)])
        tube(q, "chain", "ring", np.array([C[0], m, C[2]]) + np.cos(g)[:, None] * w * .075 + np.sin(g)[:, None] * np.array([0, h * .58, 0]), .018, 6, closed=True)


LEAF = scallop(4, .13)


def floors():
    H.floor("pitch", 9)
    below(q, O, F, "dark", "ring")
    for P, N, T, I in q.p[("edge2", "dark")]:             # the underside is a flat bowl: its pattern is laid on from below, or it would be drawn long towards the middle
        T[:] = P[:, [0, 2]] - [C[0], C[2]]
    for r, y0, y1 in ((1.55, 0, .14), (1.14, .14, .28)):
        loft(q, "dais", "dark", soft([(r, y0), (r, y1 - .016), (r - .014, y1)], .007), C, LEAF, H.az, 96)
        torus(q, "dais", "ring", (C[0], y1 - .012, C[2]), r - .002, .011, 0, 96, 8, shape=LEAF, turn=H.az)
        top(q, "dais", "pitch", r - .014, y1, C, LEAF, H.az, 96)
    # the outline of the bell again and again, thin silver let into the pitch
    for r, w in ((2.6, .030), (4.35, .022), (4.55, .050), (6.75, .022), (6.95, .050), (9.05, .022), (9.25, .050)):
        for a in O.sides:
            P = O.rim(r, np.linspace(a[0], a[-1], 41), 0.0)
            H.strip("lines", "ring", P[:, [0, 2]], w, .0055, .0022)
    for i in range(4):
        a = i * TAU / 4
        for e in (-1, 1):
            r = np.linspace(2.75, 9.9 * float(F.factor(a)), 12)
            side = np.array([math.cos(a + H.az), 0, math.sin(a + H.az)])
            P = np.stack([H.at(a, x) for x in r]) + side * e * np.interp(r, [2.7, 9], [.10, .31])[:, None]
            H.strip("lines", "ring", P[:, [0, 2]], .040, .0058, .0024)
    H.channel(10.55, "milk", w=.10, y=.006)


def lamps():
    cool, moon = (.84, .92, 1.0), (.66, .82, 1.0)
    L = O.line(10.55)
    L = np.concatenate([L, L[:1]])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]
    n = 28
    for i in range(n):
        at = lambda t: np.array([np.interp(t % s[-1], s, L[:, j]) for j in range(3)])
        p = at((i + .5) / n * s[-1])
        o = unit(p - np.array(C))
        H.light("channel", "AREA", p + [0, .020, 0], 62, cool, size=(s[-1] / n * .9, .09), to=p + o * .42 + [0, 3.4, 0], spread=132)
    for k in range(4):
        a = k * TAU / 4
        # each blade passes the middle on the same hand, so the four turn round the fountain like a wheel;
        # the first is turned a little more, or it would fall full on stand 7
        s, d = H.at(a, 9.3), H.at(a + (.215 if k else .31), 1.0) - np.array(C)
        H.light("moon", "AREA", s + d * 6.3 + [0, 13.4, 0], 5200, moon, size=(.40, .55), to=s - d * 8.6 + [0, .1, 0], spread=52)
    for k in range(4):
        H.light("ball", "SPOT", H.at(k * TAU / 4 + .5, 3.4, 13.2), 520, (.90, .95, 1.0), size=.10, to=(C[0], BALL, C[2]), wide=34, blend=.7)
    for i in range(16):
        a = (i + .5) * TAU / 16 + H.az
        r = 1.36 * float(LEAF(np.array(a - H.az)))
        H.flames.append(cup(q, C[0] + r * math.sin(a), .14, C[2] - r * math.cos(a), "ring", .8))


FORMS = {2: 0, 3: 1, 4: 2, 5: 0, 6: 1, 7: 2, 8: 0, 9: 1, 10: 2, 11: 0}


# works that lean back: width, height and depth as they stand, in metres, from the release's sources.json
LEANS = {2: (.3199, .2907, .1477), 6: (.2060, .1967, .0856)}


def easel(x, y, z, to, w, h, d):
    """a small holder: two bent wires carry the edge of the dish, a third leans against its back"""
    f, side = np.array([-math.sin(to), 0, math.cos(to)]), np.array([math.cos(to), 0, math.sin(to)])
    o = np.array([x, y, z])
    put = lambda P, r=.0028: tube(q, "arms", "band", np.array([o + side * a + f * b + [0, c, 0] for a, c, b in P]), r, 8, up=side)
    way = lambda P, n: curve(np.array(P) + [1.0, 0], n) - [1.0, 0]          # curve() keeps its first number above nothing
    e = .30 * w / 2
    for k in (-1, 1):
        put([(k * e, v, u) for u, v in way([(-d / 2 - .012, .003), (0, .003), (d / 2 + .004, .003), (d / 2 + .011, .008), (d / 2 + .012, .024)], 5)])
    put([(0, v, u) for u, v in way([(-d / 2 - .012, .003), (-d / 2 - .010, h * .30), (-d / 2 + .006, h * .55)], 6)])
    put([(a, .003, -d / 2 - .012) for a in np.linspace(-e, e, 5)])


def column(x, z, R, h, form, to):
    """a slim stand: a flat foot, a thin shaft, and a cup that opens to the plate the work needs"""
    at = (x, 0.0, z)
    put = lambda skin, prof, n=56: loft(q, "stands", skin, prof, at, LEAF, to, n)
    foot, w = .185, .078 if R < .3 else .095
    c = h - .035 - min(.24, (R - w) * .95)                       # here the cup begins to open
    put("band", [(foot, 0), (foot, .014), (foot - .006, .020)])
    put("dark", curve([(foot - .006, .020), (foot - .035, .032), (w + .050, .055), (w + .018, .095), (w + .006, .150)], 5))
    put("band", bead(.158, w + .003, .010))
    body = "dark" + ("", "b", "c")[form]
    y = np.linspace(.168, c - .010, 15)
    e = (y - y[0]) / (y[-1] - y[0])
    if form == 0:
        r = w - .012 * np.sin(math.pi * e)
    elif form == 1:                                              # a gentle swelling below the middle
        r = w - .014 + .036 * np.exp(-((e - .36) / .20) ** 2)
    else:
        r = w + .004 - .016 * e
    put(body, list(zip(r, y)))
    put("band", bead(c, float(r[-1]) + .004, .011))
    u = np.linspace(0, 1, 11)
    put("dark", list(zip(r[-1] + (R - .012 - r[-1]) * (.25 * u + .75 * u ** 2.2), c + .010 + (h - .032 - c - .010) * u ** .85)))
    put("band", [(R - .012, h - .032), (R - .002, h - .027), (R, h - .020), (R, h - .008), (R - .004, h - .002), (R - .012, h)])
    top(q, "stands", "pitch", R - .012, h, at, LEAF, to, 56)


def stands():
    tops = {}
    for s in F.stands:
        spot = int(s["id"].split("-")[-1])
        w = WORKS[ME].get(spot)
        to = math.atan2(s["x"] - C[0], -(s["z"] - C[2])) if spot > 1 else H.az
        if spot == 1:
            stand(q, s["x"], s["z"], .40, .72, 0, LEAF, (), H.az, "dark", "band", "pitch", 72, y0=.28)
            tops[1] = 1.0
            # three narrow lamps in the crown, aslant past the pellet, so that the sides of the work are lit and not only its top; the one on the side of the doors is stronger, a fifth more in all
            for i in range(3):
                H.light("work", "SPOT", H.at(.8 + i * TAU / 3, 4.0, 12.6), 4320 if i == 1 else 2700, (1, .96, .90), size=.08, to=(s["x"], 1.12, s["z"]), wide=4, blend=.6)
            if JOB.get("grey"):
                ball(q, "arms", "grey", (s["x"] + .19, 1.055, s["z"] - .12), .055, 32, 17)
            continue
        h = high(w) if w else 1.06
        R = min(.43, max(.150, .5 * math.hypot(w["width"], w["depth"]) * 1.04 + .03)) if w else .20
        column(s["x"], s["z"], R, h, FORMS[spot], to)
        tops[spot] = h
        # cool light from the crown on every stand, or its silver would only show the evening sky
        far_ = np.array([s["x"], h * .7, s["z"]])
        from_ = np.array([C[0] + (s["x"] - C[0]) * .42, 12.6, C[2] + (s["z"] - C[2]) * .42])
        H.light("stand", "SPOT", from_, 1350, (.82, .91, 1.0), size=.12, to=far_, wide=11, blend=.7)
        test = JOB.get("grey") == spot or JOB.get("grey") and spot == 11
        if test:                                                 # only for judging the lamps: a plain ball that gives back 18 % of the light
            ball(q, "arms", "grey", (s["x"], h + .100, s["z"]), .100, 40, 21)
            w = {"height": .20}
        if w and w["height"] < .7:
            p = arm(q, (s["x"], h, s["z"]), R * .84, to + math.pi, w["height"] + .28, "band", "lampglow")
            H.light("work", "SPOT", p, 8.5 * (w["height"] + .28) ** 2 / .20, (1, .93, .84), size=.022, to=(s["x"], h, s["z"]), wide=78, blend=.7)
        if spot in LEANS:
            easel(s["x"], h, s["z"], to, *LEANS[spot])
    return tops


NEAR = [("wall", .014), ("cap", .010), ("reveal", .006), ("slitrim", .005), ("seam", .005), ("boss", .004), ("pellet", .004), ("hang", .003), ("chain", .003), ("floor", .002), ("lines", .004), ("dais", .003), ("channel", .004), ("cups", .003), ("rail", .002), ("stands", .002), ("arms", .0009), ("lip", .003), ("outer", .02), ("edge", .01)]
FAR = [("wall", .07), ("cap", .06), ("reveal", .04), ("slitrim", .03), ("seam", .03), ("outer", .03), ("pellet", .02), ("hang", .03), ("chain", .02), ("rail", .008), ("stands", .010), ("dais", .01), ("lip", .01), ("edge", .03)]
DENSE = [("floor", 40), ("stands", 40), ("dais", 40), ("rail-panel", 18), ("rail", 20), ("lip", 20), ("wall", 21), ("cap", 14), ("reveal", 18), ("slitrim", 12), ("seam", 12), ("pellet", 20), ("chain", 8), ("cups", 26), ("lines", 12), ("arms", 24), ("outer", 7), ("edge", 10), ("channel", 16)]


def shapes():
    lobes()
    slits()
    seams()
    H.lip("sheet", "ring")
    outer()
    pellet()
    floors()
    lamps()
    tops = stands()
    rail(q, F, O, F.floor_r - .20, "fence", "dark", "dark", 1.32, size=(.44, .87))
    spots = works(F, tops, turns={1: math.degrees(H.az)})
    y = np.unique(np.r_[np.linspace(SLIT["lo"], SLIT["hi"], 60), heights()])
    y = y[(y >= SLIT["lo"]) & (y <= SLIT["hi"])]
    (HERE_OUT / "slits.json").write_text(json.dumps([{"az": k, "from": SLIT["lo"], "to": SLIT["hi"], "half": np.stack([y, half(y)], 1).round(3).tolist()} for k in (0, 90, 180, 270)]))
    extra = dict(tops=tops, captures=[{"file": "cap-1.npy", "at": [C[0] + 2.1, 3.0, C[2] + 1.2]}])
    extra["motion"] = {"parts": [{"part": k, "kind": "turn", "at": [float(C[0]), BALL, float(C[2])], "axis": [0, 1, 0], "period": TURN} for k in ("pellet", "pole")]}   # the exported meshes bear the names of their skins
    H.finish(spots, extra)
    middle = [(k, max(.006, v * 2)) for k, v in NEAR]
    web.export(ME, q, NEAR, FAR, DENSE, skip_far=("cups", "lines", "arms", "boss", "channel"), middle=middle)


from form import BELLS  # noqa: E402

HERE_OUT = BELLS / "shapes" / f"{ME}-low"
HERE_OUT.mkdir(parents=True, exist_ok=True)

if __name__ == "__main__":
    t = {}
    what = sys.argv[1:] or ["wall_skins", "tiles", "fence", "pellet_skin", "shapes"]
    if len(what) < 5:
        from paint import table
        t = table(ME)
    for k in what:
        globals()[k](*(() if k == "shapes" else (t,)))
