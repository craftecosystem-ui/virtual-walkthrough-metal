"""Paints the skins of the Bidri Bell: the stroke with the steps of its making, the gardens and chevrons in silver, the dome, the floor and the plain metals."""
import math
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

import garden
import paint
from form import Wall
from paint import Area, V, flat, mix, noise, save, smooth, table
from ribbon import FACE, HIGH, PANEL, Ribbon
from sheet import pixels

ME = "bidri"
SILVER, WORN, TARNISH = V(.90, .895, .875), V(.56, .55, .53), V(.20, .185, .165)
BLACK, SOOT = V(.0085, .0084, .0095), V(.0200, .0190, .0195)
ZINC, CAST, FRESH = V(.41, .42, .43), V(.25, .255, .262), V(.62, .635, .65)
F = Wall("bidri", cap=6.5, cusps=[k * 45 for k in range(8)])
WIDE, TALL = F.round / 8 * F.ref, (F.q1 - F.Q[0]) * F.ref


def slope(h, px, wrap=False):
    s = paint.slope(np.asarray(h, np.float32), px, wrap)
    return s / (1 + (np.linalg.norm(s, axis=2, keepdims=True) / .9) ** 2) ** .5


def strokes(tag, A, seed):
    """Burnishing: every piece is rubbed in its own direction, and the fine lines of it carry the light."""
    g = np.random.default_rng(31).normal(0, 1, (1024, 1024)).astype(np.float32)
    g = gaussian_filter(g, .8, mode="wrap")
    g /= g.std()
    X, Y = A.uv()
    a = (tag * 5.31 + seed) % 1 * np.pi
    c, s = np.cos(a), np.sin(a)
    p, q = (X * c + Y * s) / max(.0011, 1.3 * A.px) + tag * 977, (Y * c - X * s) / .055 + tag * 313
    v = map_coordinates(g, [p % 1024, q % 1024], order=1, mode="grid-wrap")
    return np.stack([v * c, v * s], -1)


def silver(on, tag, wire, cut, A, seed, age=1.0, wild=1.0):
    """Colour, roughness and slopes of silver let into the ground: every piece is its own bit of sheet, burnished its own way; some still mirror, others have gone grey."""
    big, mid, fine = A.stain(3.1, .3 + seed, (.13 + seed * .37, .41)), A.stain(.61, 1.1 + seed * .7, (.53, .07 + seed * .21)), A.stain(.083, .4 + seed, (.2, .3))
    r = max(.5, .0011 / A.px)
    near = gaussian_filter(on, r)
    seam = np.clip(1.9 * (1 - near), 0, 1) * on
    a, b, e = (tag * 7.3) % 1, (tag * 13.7) % 1, (tag * 23.9) % 1
    dull = np.clip(smooth(.40, .95, big[..., 1] * .5 + mid[..., 0] * .5) * age + .75 * smooth(.62, .80, b), 0, 1)
    c = SILVER * (.62 + .38 * a)[..., None] * np.stack([1 + (b - .5) * .05, np.ones_like(b), 1 - (b - .5) * .07], -1)
    c = mix(c, WORN * (.70 + .5 * a)[..., None], np.clip(.62 * dull + .16 * mid[..., 1], 0, 1))
    c = mix(c, TARNISH, np.clip(.70 * seam + .42 * dull * fine[..., 0], 0, .9))
    c = mix(c, BLACK, np.clip(1.15 * cut, 0, 1))
    rough = np.clip(.17 + .10 * b + .24 * dull + .10 * wire + .16 * seam + .30 * cut + (fine[..., 1] - .5) * .07, .15, .75)
    lift = np.where(e > .93, 2.6, 1.0)
    tilt = np.stack([np.sin(tag * 37.7), np.cos(tag * 61.3)], -1) * (.075 * wild * lift)[..., None]
    s = (tilt * (1 - wire)[..., None] + strokes(tag, A, seed) * (.085 * wild * (1 - .5 * wire))[..., None] + A.slope("beat", .46, .45 * wild, .4 + seed)) * on[..., None]
    return c, rough, s


def rim(on, tag, cut, A, deep):
    """The edge of the sheet: most pieces stand a little proud of the black, some have sunk into it; each edge takes a line of light."""
    way = np.where((tag * 17.3) % 1 < .30, -.8, 1.0)
    return gaussian_filter(on * way, max(.6, .0009 / A.px)) * deep - gaussian_filter(cut * on, max(.5, .0005 / A.px)) * deep * .9


def ground(A, seed, up=1.0):
    """The black of Bidri: matt and deep, with a soft sheen where hands and oil have been; `up` makes it the grey of graphite where it is far away and large."""
    mid, fine = A.stain(.73, .9 + seed, (.31, .17)), A.stain(.061, .2 + seed, (.7, .1))
    return up * mix(BLACK, SOOT, .65 * mid[..., 1] + .20 * fine[..., 0]), .43 + .13 * (mid[..., 0] - .3) + .07 * (fine[..., 1] - .5), A.slope("rub", .31, .8, .7) + A.slope("plan", 1.9, .035, seed)


def inlaid(name, s, w, h, t, seed, wrap=False, wild=1.0, age=1.0, raised=.00055, up=1.0, sheen=0, **more):
    on, tag, wire, cut = pixels(s, w, h, wrap=wrap)
    A = Area(w, h, s.wide / w)
    # a few pieces have lost some of their silver, and the black bed shows
    lost = ((tag * 29.7) % 1 > .955) * smooth(.60, .67, A.stain(.11, .7 + seed, (.6, .2))[..., 0]) * (1 - wire)
    on = on * (1 - gaussian_filter(lost.astype(np.float32), .7))
    c, r, q = silver(on, tag, wire, cut, A, seed, age, wild)
    g, gr, gs = ground(A, seed, up)
    gr = gr + sheen
    k = on[..., None]
    save(ME, name, mix(g, c, on), gr * (1 - on) + r * on, on * (1 - .9 * np.clip(cut, 0, 1)), gs * (1 - k) + q + slope(rim(on, tag, cut, A, raised), A.px), (s.wide, s.high), t, **more)


def zinc(A, U, seed):
    """Zinc as it comes from the mould and from the file."""
    big, mid, fine = A.stain(1.7, .2 + seed, (.3, .6)), A.stain(.37, .8 + seed, (.1, .9)), A.stain(.05, .5, (.4, .2))
    filed = smooth(.35, .95, U + .35 * (big[..., 0] - .5) + .22 * (mid[..., 1] - .5))
    c = mix(CAST * (.80 + .35 * mid[..., 0:1]), ZINC * (.92 + .16 * mid[..., 1:2]), filed)
    r = mix(.62 + .12 * fine[..., 0], .37 + .12 * mid[..., 0], filed)
    pits = smooth(1.1, 2.4, paint.wide(A.h, A.w, A.px, .05, max(.004, 3 * A.px), .5, int(seed * 10) + int(A.u0 * 7) + 3)) * (1 - filed)
    s = slope(gaussian_filter(-.0011 * pits, max(.5, .001 / A.px)), A.px) + A.slope("forge", 1.1, .10, seed) * (1 - filed)[..., None]
    s = s + A.slope("rub", .24, 2.2, .9 + .3 * seed) * filed[..., None]
    return c * (1 - .35 * pits)[..., None], r, s


def steps(U, A, seed):
    """How far each step of the making has come at every place: temporary black, chisel, silver, soil."""
    big, mid = A.stain(.9, .6 + seed, (.8, .2)), A.stain(.13, .3 + seed, (.2, .6))
    ragged = .16 * (big[..., 0] - .5) + .07 * (mid[..., 1] - .5)
    ease = lambda a, b: smooth(a, b, U + ragged)
    return ease(.86, .98) * (1 - ease(3.40, 3.52)), smooth(2.10, 2.18, U), smooth(2.86, 2.94, U), ease(3.92, 4.02), ease(3.72, 3.86) * (1 - ease(4.02, 4.26))


def making(t):
    R = Ribbon((0, 0, 0))
    s = garden.walk(2 * PANEL, R.high)
    w, h = 8192, int(round(HIGH / (2 * PANEL) * 8192))
    on, tag, wire, cut = pixels(s, w, h)
    for i in (0, 1):
        k = slice(i * 4096, (i + 1) * 4096)
        o, g, wi, cu = (np.ascontiguousarray(q[:, k]) for q in (on, tag, wire, cut))
        A = Area(4096, h, 2 * PANEL / w, i * PANEL)
        U = np.repeat((A.u0 + (np.arange(4096, dtype=np.float32) + .5) * A.px)[None], h, 0)
        coat, chisel, let, soil, paste = steps(U, A, .3)
        c, r, q = zinc(A, U, .3)
        m = np.full_like(o, .55)
        fine = A.stain(.09, .5, (.4, .9))
        # the coat that only serves to make the drawn line seen
        c = mix(c, V(.0105, .0105, .0115) * (1 + .8 * fine[..., 0:1]), .97 * coat)
        r = mix(r, .66 + .1 * fine[..., 1], coat)
        m = m * (1 - coat)
        # the line of the point: bright, a hair wide, not quite steady
        edge = np.clip(1 - np.abs(gaussian_filter(o, 1.1) - .5) / .34, 0, 1) * (.55 + .45 * smooth(.2, .6, fine[..., 0]))
        inner = np.clip(cu * 1.0, 0, 1)
        line = np.clip(edge + .5 * inner, 0, 1) * smooth(1.06, 1.18, U) * (1 - chisel)
        c = mix(c, FRESH, line)
        r = r + (.34 - r) * line
        m = np.maximum(m, line)
        # cut out with the chisel: a bed with fine marks, its wall in shade
        bed = o * chisel * (1 - let)
        wall = np.clip(1.7 * (1 - gaussian_filter(o, 2.2)), 0, 1)
        marks = .5 + .5 * np.sin((U * np.cos(g * 6.28) + np.repeat((np.arange(h, dtype=np.float32) * A.px)[:, None], 4096, 1) * np.sin(g * 6.28)) / .0021 * 6.28)
        c = mix(c, FRESH * (1 - .72 * wall - .16 * marks)[..., None], bed)
        r = mix(r, .36 + .2 * wall, bed)
        m = np.maximum(m, bed)
        z = -.0011 * gaussian_filter(bed, 1.3) + .00012 * marks * bed
        # silver hammered in; then the soil of Bidar turns the ground black and leaves the silver
        sc, sr, sq = silver(o, g, wi, cu, A, .3)
        gc, gr, gs = ground(A, .3)
        c, r, m, q = mix(c, gc, soil), mix(r, gr, soil), m * (1 - soil), q * (1 - soil)[..., None] + gs * soil[..., None]
        k2 = o * let
        # fresh from the hammer the silver is still dull and bright; the soil and the last rubbing give it its mirror
        sc = mix(sc, FRESH * 1.35 * (1 - .8 * cu)[..., None], .75 * (1 - soil))
        c, r, m, q = mix(c, sc, k2), mix(r, np.maximum(sr, .46 * (1 - soil)), k2), np.maximum(m * (1 - k2), k2 * (1 - .9 * cu)), q * (1 - k2)[..., None] + sq * let[..., None]
        c, r, m = mix(c, V(.060, .040, .025) * (.7 + .8 * fine[..., 0:1]), .88 * paste), r + (.82 - r) * paste, m * (1 - .9 * paste)
        z = z + rim(k2.astype(np.float32), g, cu, A, .00055) + .0012 * gaussian_filter(paste * (.4 + .8 * fine[..., 0]), 1.6)
        save(ME, f"make{i}", c, r, m, q + slope(z, A.px), (PANEL, HIGH), t)
    n, h = 2048, 720
    A = Area(n, h, 2 * PANEL / n)
    U = np.repeat(((np.arange(n, dtype=np.float32) + .5) * A.px)[None], h, 0)
    coat, _, _, soil, paste = steps(U, A, .3)
    c, r, q = zinc(A, U, .3)
    gc, gr, gs = ground(A, .3)
    c = mix(mix(c, V(.030, .031, .035), .9 * coat), gc, np.maximum(soil, 0))
    c = mix(c, V(.060, .040, .025), .85 * paste)
    save(ME, "makeback", c, np.maximum(mix(r + (.62 - r) * coat, gr, soil), .8 * paste), .55 * (1 - .85 * coat) * (1 - soil) * (1 - .9 * paste), q * (1 - soil)[..., None] + gs * soil[..., None], (2 * PANEL, h * A.px), t)


def gardens(t):
    back = Ribbon((0, 0, 0))
    for k in range(4):
        x, _, _ = next(v for v in back.sections() if v[2] == f"garden{k}")
        s = garden.bed(k, FACE, 1.44, [(back.u[a] - back.u[x], back.u[b] - back.u[x]) for a, _, b in back.fields() if -1 < back.u[b] - back.u[x] < FACE + 1])
        inlaid(f"garden{k}", s, 4096, 1920, t, .5 + k)
    inlaid("calm", garden.calm(), 912, 1920, t, .45)
    inlaid("lattice", garden.lattice(), 2048, 1920, t, .35, wrap=True)
    inlaid("scales", garden.scales(), 2048, 1920, t, .65, wrap=True)


def chevron(t):
    s = garden.chevrons()
    inlaid("chevron", s, 2048, 1952, t, .8, wrap=True)


def dome(t):
    half = lambda v: WIDE / 2 - .10 + 0 * np.asarray(v, float)
    for k in range(4):
        s = garden.dome(k, WIDE, TALL, half)
        inlaid(f"dome{k}", s, 2048, int(round(TALL / WIDE * 2048)), t, .2 + k, wild=1.0, age=.7, raised=.0009, up=2.5, sheen=.20)
    n, S = 1024, 14.1
    c, h = np.full((n, n), 0, np.float32), np.random.default_rng(8)
    px = S / n
    X, Y = np.meshgrid((np.arange(n) + .5) * px - S / 2, (np.arange(n) + .5) * px - S / 2)
    for _ in range(330):
        r, a = 1.5 + 5.4 * h.random() ** .6, h.uniform(0, 2 * math.pi)
        i, j = int((r * math.cos(a) + S / 2) / px), int((r * math.sin(a) + S / 2) / px)
        c[i:i + 2, j:j + 2] = h.uniform(.4, 1)
    A = Area(n, n, px)
    g, gr, gs = ground(A, .1, 2.5)
    save(ME, "cap", mix(g, SILVER * .8, c), (gr + .20) * (1 - c) + .3 * c, c, gs, (S, S), t)


def floors(t):
    n, S = 2048, 4.8
    A = Area(n, n, S / n)
    big, mid, fine = A.stain(4.8, 0, (.2, .5)), A.stain(1.2, 0, (.6, .1)), A.stain(.3, 0, (.3, .3))
    X, Y = A.uv()
    joint = smooth(.0022, .0010, np.minimum(np.abs((X / 1.2 + .5) % 1 - .5), np.abs((Y / 1.2 + .5) % 1 - .5)) * 1.2)
    c = mix(V(.0125, .0125, .0140), V(.0215, .0215, .0235), .6 * big[..., 1] + .4 * mid[..., 0])
    save(ME, "floor", c * (1 - .4 * joint)[..., None], .050 + .020 * mid[..., 1] + .012 * fine[..., 0], 0, A.slope("rub", 1.2, .04) + A.relief(-.0004 * joint), (S, S), t, f0=.075)


def plain(t):
    n, S = 1024, 1.2
    A = Area(n, n, S / n)
    mid, fine = A.stain(.6, 0, (.4, .1)), A.stain(.15, 0, (.3, .7))
    save(ME, "satin", mix(BLACK, SOOT, .7 * mid[..., 1]), .40 + .12 * mid[..., 0] + .06 * fine[..., 1], .05, A.slope("beat", .6, .05) + A.slope("rub", .3, .9), (S, S), t)
    paint.ring(ME, t, tile=.6, n=512, rough=(.20, .38))
    paint.ring(ME, t, name="filed", metal=(.55, .56, .575), old=(.34, .345, .35), tile=.6, n=512, rough=(.30, .48))
    paint.ring(ME, t, name="edge", metal=(.90, .895, .875), old=(.66, .65, .63), tile=.6, n=512, rough=(.34, .46))
    flat(ME, "lampglow", (1, .9, .78), t, glow=(22.6, 19.8, 15.6))
    w, W_, H_ = 512, .40, .80
    px = W_ / w
    X, Y = np.meshgrid((np.arange(w) + .5) * px, (np.arange(2 * w) + .5) * px)
    # chevrons cut through a plate, as on the pandan
    z = np.abs((X / .2) % 1 * 2 - 1) * .07
    d = np.abs(((Y - z) / .1) % 1 - .5) * .1
    hole = np.minimum.reduce([.034 - d, Y - .02, H_ - .02 - Y, np.abs((X / .2) % 1 - 0.5) * .2 + .2, .5 * (.2 - np.abs(((X + .1) % .2) - .1)) * 9])
    solid = smooth(.0010, -.0010, hole)
    near = np.exp(-(hole / .003) ** 2)
    save(ME, "jali", mix(BLACK, SOOT, .5 * near), .42 - .1 * near, .15, slope(.0025 * smooth(0, -.004, hole), px), (W_, H_), t, cut=solid)


ALL = dict(making=making, gardens=gardens, chevron=chevron, dome=dome, floors=floors, plain=plain)

if __name__ == "__main__":
    t = table(ME)
    for k in sys.argv[1:] or ALL:
        ALL[k](t)
