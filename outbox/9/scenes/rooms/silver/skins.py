"""The pictures: silver that has blackened in the air and is polished bright again by hand."""
import math

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

from base import FULL, HALF, ME, MOON, NEW, OLD
from form import ROOMS
from paint import V, Area, flat, mix, save, slope, smooth, wide
from parts import TAU

SILVER = V(.900, .915, .930)
# what a growing film of silver sulphide does to the colour: clean, yellow, red-brown, on the way to blue, blue, black
FILM = np.array([(1, 1, 1), (.88, .76, .50), (.42, .23, .17), (.215, .135, .20), (.095, .125, .215), (.040, .050, .078)], np.float32)
FILM_AT = (0, .16, .36, .50, .68, 1.0)
LACE = .48, .15                                           # one repeat of the lace: length, width
# where the hand stopped: the inner side of the bright part, as a share of the half disc; slant in radians; bright side +1 right, -1 left
PHASE = {NEW: (.52, .14, 1), HALF: (.02, -.10, 1), OLD: (.44, .10, -1)}


def dice(i, j, k):
    h = np.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453
    return (h - np.floor(h)).astype(np.float32)


def edge_of(m, y, R):
    k, slant, side = PHASE[m]
    y = np.asarray(y, float)
    return side * (k * np.sqrt(np.maximum(R * R - y * y, 0)) + slant * y)


def film(t):
    t = np.clip(t, 0, 1)
    return np.stack([np.interp(t, FILM_AT, FILM[:, i]) for i in range(3)], -1).astype(np.float32)


def blows(a, r, w, seed, steep=.085, lean=.22, soft=15, lap=.32, even=1.15):
    """A planished face: courses of round, shallow blows round the middle, laid close and even, none in line with those of the course before; smooth inside, with soft
    edges. Slope along the ring and outwards (half of `steep` at the edge of a blow), and how near a point is to an edge between two, 0 to 1."""
    i0 = np.floor(r / w)
    sa, sb, total, best, second = (np.zeros(a.shape, np.float32) for _ in range(5))
    for di in (-1, 0, 1):
        i = i0 + di
        mid = (i + .5) * w
        n = np.maximum(np.round(TAU * np.maximum(mid, w * .3) / w), 1)
        x = a / TAU * n - .382 * i
        for dj in (-1, 0, 1):
            j = np.floor(x) + dj
            k = np.mod(j, n)
            dx = ((x - j - .5 - (dice(i, k, seed + 1) - .5) * .36 * even) / n * TAU * r / w).astype(np.float32)
            dy = ((r - mid) / w - (dice(i, k, seed + 2) - .5) * .26 * even).astype(np.float32)
            on = np.exp(-soft * (dx * dx + dy * dy) / (1 - lap / 2 + lap * dice(i, k, seed + 7)) ** 2 + 2 * dice(i, k, seed + 3))
            deep = steep * (.8 + .4 * dice(i, k, seed + 4))
            sa += on * (dx * deep + (dice(i, k, seed + 5) - .5) * steep * lean)
            sb += on * (dy * deep + (dice(i, k, seed + 6) - .5) * steep * lean)
            total += on
            second = np.where(on > best, best, np.maximum(second, on))
            best = np.maximum(best, on)
    total = np.maximum(total, 1e-9)
    return sa / total, sb / total, smooth(.6, 1.0, second / np.maximum(best, 1e-9))


def strokes(along, seed, width=.034, long=.13):
    """The cloth goes over the border again and again: each stroke ends somewhere else."""
    u = along / width
    i = np.floor(u)
    f = smooth(.25, .75, u - i)
    k = lambda j: (dice(j, 0, seed) - .5) * 2 * long * (.35 + .65 * dice(j, 1, seed))
    return k(i) * (1 - f) + k(i + 1) * f


# a polished face: roughness, how deep a blow is in mm, how wide in m; the full moon has wider ones
FACE = .14, .24, .044
FACE_FULL = .16, .45, .070
TILE = (.18, .3), (.18, .5), (.23, .4), (.28, .3), (.28, .5)


def steep_of(mm, w=.014):
    """A dimple w wide and d deep rises at its edge by 4 d / w; `blows` gives half of `steep` there."""
    return 8 * mm / 1000 / w


def moon(t, m, n, seed, tile=False):
    from moons import arc, outline
    R, half = MOON[m]["R"], arc(outline(m))[-1] + .03
    flat_ = R / (half - .03)                              # way along the wall to way in the disc
    px = 2 * half / n
    f = lambda long, short, b, k: np.clip(wide(n, n, px, long, short, b, seed + k) * .22 + .5, 0, 1).astype(np.float32)
    big, mid, fine = f(1.5, .10, 1.5, 0), f(.42, .02, 1.3, 1), f(.03, .003, .6, 2)
    x = (np.arange(n) + .5) * px - half
    c, rough, metal, sl = np.empty((n, n, 3), np.float32), np.empty((n, n), np.float32), np.empty((n, n), np.float32), np.empty((n, n, 2), np.float32)
    for i in range(0, n, 256):
        j = slice(i, i + 256)
        X, Y = np.meshgrid(x, x[j])
        r, a = np.hypot(X, Y), np.arctan2(X, Y) % TAU
        band = np.clip(((X / half + 1) * 2.5).astype(int), 0, 4)      # only for the trial: five strengths side by side
        fine_ = FACE_FULL if m == FULL else FACE
        deep = np.array([steep_of(d) for _, d in TILE], np.float32)[band] if tile else steep_of(*fine_[1:])
        sa, sb, line = blows(a, np.maximum(r, 1e-3), .014 if tile else fine_[2], seed)
        sa, sb = sa / .085 * deep, sb / .085 * deep
        if m == FULL:                                     # polished all over, long ago: a breath of film lies in clouds
            film_ = .05 * smooth(.45, .85, big[j]) + .04 * smooth(.55, .9, mid[j]) + .30 * smooth(half - .10, half, r)
            glow = 1.0
        else:
            k, slant, side = PHASE[m]
            e = side * (X - edge_of(m, Y / 1.0 * flat_, R) / flat_)          # above nought: polished
            e = e + strokes(Y + .35 * side * X + .02 * mid[j], seed + 5) + .10 * (big[j] - .5) + .05 * (mid[j] - .5)
            film_ = .92 * smooth(.16, -1.05, e) + .34 * (big[j] - .5) * smooth(.05, -.40, e) + .06 * smooth(.6, .9, mid[j]) * (e > 0)
            glow = 1.0
            if tile:
                film_ = np.zeros_like(film_)
        film_ = np.clip(film_ + .03 * (line - .5) * smooth(.05, .5, film_), 0, 1)
        clean = 1 - smooth(.05, .55, film_)
        c[j] = .95 * film(film_) * (1 + .6 * smooth(.25, .65, film_))[..., None]
        rough[j] = (np.array([r_ for r_, _ in TILE], np.float32)[band] if tile else fine_[0]) + .16 * (1 - clean)
        metal[j] = 1 - .35 * smooth(.7, 1, film_)
        ca, sn = np.cos(a), np.sin(a)
        sl[j] = np.stack([sa * ca + sb * sn, sb * ca - sa * sn], -1)
    save(ME, m, c, rough, metal, sl, (2 * half, 2 * half), t)


def back(t, n=2048):
    """The outer side of every disc: never polished. Blue-black, with a breath of violet; hands have rubbed a few chased rings bright."""
    half = 1.86
    px = 2 * half / n
    f = lambda long, short, b, k: np.clip(wide(n, n, px, long, short, b, 900 + k) * .22 + .5, 0, 1).astype(np.float32)
    big, mid = f(1.2, .08, 1.4, 0), f(.30, .012, 1.2, 1)
    x = (np.arange(n) + .5) * px - half
    X, Y = np.meshgrid(x, x)
    r, a = np.hypot(X, Y), np.arctan2(X, Y) % TAU
    sa, sb, line = blows(a, np.maximum(r, 1e-3), .060, 910, .10)
    k = np.clip(.77 - .26 * (big - .5) + .10 * (mid - .5), .58, .98)
    rub = np.zeros_like(k)
    for at, w in ((.40, .010), (.44, .006), (.84, .010), (.88, .006), (1.20, .014)):    # chased rings: the hand has met their crests, not everywhere alike
        e = (r - at) / w
        sb = np.where(np.abs(e) < 2, -.55 * np.sin(np.pi * np.clip(e / 2, -1, 1)), sb)
        rub = np.maximum(rub, np.exp(-(e / .8) ** 2) * (.30 + .70 * smooth(.35, .70, .5 * big + .5 * mid)))
    orbit = 1.04                                          # the way of the moon round the ring between, engraved, and on it her twelve faces, laid in bright
    line_ = np.exp(-((r - orbit) / .0035) ** 2)
    for i in range(12):
        phase = TAU * i / 12
        dx, dy = X - orbit * math.sin(phase), Y + orbit * math.cos(phase)
        R = .098
        d = np.hypot(dx, dy)
        edge = math.cos(phase) * np.sqrt(np.clip(R * R - dy * dy, 0, None))
        lit = smooth(-px, px, (dx - edge) if i <= 6 else (-dx - edge)) * smooth(R + px, R - px, d)
        line_ = np.where(d < R + .006, np.exp(-((d - R) / .0030) ** 2), line_)
        rub = np.maximum(rub, lit * (.72 + .28 * mid))
    rub = np.maximum(rub, line_ * .85)
    c = SILVER * film(k) * np.array([.62, .62, .74], np.float32) * (.80 + .55 * smooth(.2, .85, big))[..., None]
    c = c + (SILVER * .9 - c) * rub[..., None]
    ca, sn = np.cos(a), np.sin(a)
    save(ME, "back", c, .38 + .10 * mid - .16 * rub, .45 + .5 * rub, np.stack([sa * ca + sb * sn, sb * ca - sa * sn], -1), (2 * half, 2 * half), t)


def wire(points, r, twist=.009):
    """Points along the middle of a wire, close together, with their way and their radius."""
    p = np.asarray(points, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    u = np.arange(0, s[-1], .0006)
    return np.stack([np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1]), u, np.full(len(u), r), np.full(len(u), twist)], 1)


def lace(t, h=512):
    """Filigree: wires twisted in pairs and rolled flat, bent into scrolls and soldered to a dark ground."""
    L, W = LACE
    px, w = W / h, int(round(L / W * h))
    G = []
    for y in (.010, .022, W - .022, W - .010):
        G.append(wire([(-.02, y), (L + .02, y)], .0032))
    for k in range(-1, 5):                                # four pairs of scrolls that turn against each other
        x0, up = (k + .5) * L / 4, 1 if k % 2 == 0 else -1
        for e in (-1, 1):
            g = np.linspace(.35, 2.35 * TAU, 160)
            r = .0022 * g ** 1.0 + .0015
            G.append(wire(np.stack([x0 + e * (.0305 + r * np.cos(g + .6)) - e * .004, W / 2 + up * .006 + up * r * np.sin(g + .6)], 1), .0026))
        g = np.linspace(0, TAU, 60)
        for y in (.036, W - .036):
            G.append(wire(np.stack([x0 + L / 8 + .0085 * np.cos(g), y + .0085 * np.sin(g)], 1), .0022))
        G.append(wire([(x0, .024), (x0 + up * .006, W / 2), (x0, W - .024)], .0024))
    G = np.concatenate(G)
    X, Y = np.meshgrid((np.arange(w) + .5) * px, (np.arange(h) + .5) * px)
    d, i = cKDTree(G[:, :2]).query(np.stack([X, Y], -1), k=1, distance_upper_bound=.02)
    i = np.minimum(i, len(G) - 1)
    r = G[i, 3]
    v = np.clip(d / r, 0, 1)
    side = np.sign((X - G[i, 0]) + (Y - G[i, 1]))
    cord = .72 + .28 * np.sin(TAU * G[i, 2] / .0062 + side * v * 2.0)
    z = np.where(d < r, r * np.sqrt(1 - v * v) * cord, 0).astype(np.float32)
    on = smooth(1.05, .85, d / r).astype(np.float32)
    shade = np.exp(-np.maximum(d - r, 0) / .002)
    c = mix(V(.26, .28, .32) * (1 - .6 * shade[..., None]), SILVER * (.45 + .45 * cord)[..., None], on)
    save(ME, "lace", c, .46 - .18 * on, .55 + .40 * on, slope(gaussian_filter(z, .8, mode="wrap"), px, True), (L, W), t)


def detail(name, side=1.1, n=1024):
    """A small picture laid over a large one, for a look from under 1 m: the grain of honed stone, seamless, with no spot the eye finds again."""
    px = side / n
    grain, hone = (wide(n, n, px, long, short, b, seed, wrap=True) for long, short, b, seed in ((.030, .004, .5, 401), (.009, .0024, .2, 402)))
    s = [slope(g, px, True) for g in (grain, hone)]
    sl = s[0] / s[0].std() * .009 + s[1] / s[1].std() * .007
    k = float(np.percentile(np.abs(sl), 99.99) / .9)
    g = np.dstack([-np.clip(sl, -k, k) / k, np.ones((n, n), np.float32)])
    g /= np.linalg.norm(g, axis=2, keepdims=True)
    out = ROOMS / ME
    out.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.ascontiguousarray(((g * .5 + .5) * 255 + .5).astype(np.uint8)[::-1])).save(out / f"{name}-detail-normal.png")
    f = np.clip(24 * .7 * (grain + hone), -90, 90)
    for _ in range(4):
        f += 128 - np.round(128 + f).clip(0, 255).mean()
    Image.fromarray(np.ascontiguousarray(np.round(128 + f).clip(0, 255).astype(np.uint8)[::-1])).save(out / f"{name}-detail-rough.png")
    return {"detail": {"metres": [side, side], "normal": f"{name}-detail-normal.png", "rough": f"{name}-detail-rough.png", "normalScale": round(k, 4)}}


def along(n=1024):
    """0 to 1, softly up and down along a tube and even round it. Tubes are no whole number of pictures thick: any stain would end in a hard line where they close."""
    x = TAU * (np.arange(n) + .5) / n
    return np.broadcast_to(.5 + .25 * np.sin(x + 1) + .15 * np.sin(2 * x + 4) + .10 * np.sin(3 * x + 2), (n, n)).astype(np.float32)


def rest(t):
    """Water at night, blackened wood, dark arms."""
    A = Area(2048, 2048, 3.6 / 2048)
    a, b = A.stain(3.6, 0, (.2, .1)), A.stain(1.2, 0, (.1, .8))
    save(ME, "water", mix(V(.055, .068, .090), V(.098, .118, .150), a[..., 1] * .7), .235 + .05 * smooth(.35, .9, a[..., 0]) + .02 * b[..., 0], 0, slope(.0007 * gaussian_filter(a[..., 1], 16, mode="wrap"), A.px, True), (3.6, 3.6), t, f0=.020, **detail("water"))
    A = Area(1024, 1024, 1 / 1024)
    a = A.stain(1.0, 0, (.2, .3))
    m = smooth(.45, .95, a[..., 1])
    w = along()
    save(ME, "rim", mix(SILVER * .70, SILVER * V(.54, .52, .53), w), .27 + .06 * w, 1, A.slope("rub", .5, .7) + A.slope("beat", 1.0, .35), (1, 1), t)
    save(ME, "arm", mix(V(.115, .120, .135), V(.050, .050, .060), m), .34 + .10 * m, 1, A.slope("rub", .5, .6), (1, 1), t)
    save(ME, "glade", mix(SILVER * .9, SILVER * V(.62, .60, .62), m), .30 + .10 * m, 1, A.slope("rub", .4, .4), (1, 1), t)
    save(ME, "block", mix(V(.026, .025, .027), V(.052, .047, .046), a[..., 0]), .50 + .12 * a[..., 1], 0, A.slope("rub", .5, .8), (1, 1), t)
    flat(ME, "iron", (.055, .058, .066), t, rough=.42, metal=1)
    flat(ME, "felt", (.012, .013, .017), t, rough=.85)
