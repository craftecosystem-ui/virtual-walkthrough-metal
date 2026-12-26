"""The handwork on the leaves: on each the one its own bell is made with. Every picture is a tile that closes on itself, 2.4 m wide."""
import os

import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

from paint import V, Area, mix, save, slope, smooth

ME = "crown"
SIDE = 2.4
TAU = 2 * np.pi
SHRINK = int(os.environ.get("SKETCH", 1))                            # 4 for a sketch on a small machine


def ground(n):
    A = Area(n, n, SIDE / n)
    m = A.stain(SIDE, 0, (.3, .1))[..., 1]
    m = np.clip((m - m.mean()) / m.std(), -2, 2) / 2
    x = ((np.arange(n) + .5) * SIDE / n).astype(np.float32)
    X, Y = np.meshgrid(x, x)
    return A, m, X, Y


def cells(n, gap, seed, push=.55):
    """Blows laid in rows, none quite in its place: number of the nearest, its middle, distance to the edge between two."""
    k = int(round(SIDE / gap))
    rows = int(round(SIDE / (gap * .87) / 2)) * 2
    rng = np.random.default_rng(seed)
    r, c = np.mgrid[0:rows, 0:k]
    p = np.stack([(c + .5 * (r % 2) + .25) / k * SIDE, (r + .5) / rows * SIDE], -1).reshape(-1, 2) + rng.uniform(-.5, .5, (rows * k, 2)) * gap * push
    q = np.concatenate([p + [a * SIDE, b * SIDE] for a in (-1, 0, 1) for b in (-1, 0, 1)])
    no = np.tile(np.arange(len(p)), 9)
    near = np.abs(q - SIDE / 2).max(1) < SIDE / 2 + 3 * gap
    q, no = q[near], no[near]
    x = (np.arange(n) + .5) * SIDE / n
    X, Y = np.meshgrid(x, x)
    d, i = cKDTree(q).query(np.stack([X, Y], -1).reshape(-1, 2), k=2, workers=-1)
    a, b = q[i[:, 0]], q[i[:, 1]]
    edge = (d[:, 1] ** 2 - d[:, 0] ** 2) / (2 * np.maximum(np.linalg.norm(b - a, axis=1), 1e-6))
    off = np.stack([X.ravel(), Y.ravel()], 1) - a
    return no[i[:, 0]].reshape(n, n), off.reshape(n, n, 2).astype(np.float32), edge.reshape(n, n).astype(np.float32), rng


def line(d, half, soft=.0014):
    return smooth(half + soft, half - soft, np.abs(d))


def blows(n, gap, seed, deep, tilt):
    """Hollows of a round hammer face, each a little turned; they meet in soft ridges."""
    no, off, edge, rng = cells(n, gap, seed, .42)
    lean = rng.normal(0, tilt, (no.max() + 1, 2)).astype(np.float32)
    s = (off * deep + lean[no])
    k = gap * .035 * n / SIDE
    s = np.stack([gaussian_filter(s[..., i], k, mode="wrap") for i in (0, 1)], -1)
    return s, no, smooth(gap * .10, 0, edge), rng


def copper(t, n=2048 // SHRINK):
    """Raised with the hammer: blow beside blow, each a shallow hollow that takes the light its own way; the ridges are rubbed bright."""
    A, m, X, Y = ground(n)
    s, no, ridge, rng = blows(n, .088, 5, 4.2, .060)
    tone = rng.uniform(-.5, .5, no.max() + 1)[no]
    w = np.clip(.60 + .13 * m + .10 * tone - .16 * ridge, 0, 1)
    save(ME, "copper", mix(V(.93, .55, .40), V(.56, .205, .100), w), .30 + .20 * w, 1 - .95 * w, s + A.slope("rub", .8, .6), (SIDE, SIDE), t)


def bronze(t, n=2048 // SHRINK):
    """Cast like a bell: raised lines run across in bundles, a rope between them; the ground keeps the soft unevenness of the mould."""
    A, m, X, Y = ground(n)
    y = Y % (SIDE / 3)
    h = np.zeros((n, n), np.float32)
    for at, half, tall in ((.10, .007, .006), (.13, .012, .011), (.27, .012, .011), (.30, .007, .006)):
        h += tall * np.sqrt(np.maximum(1 - ((y - at) / half) ** 2, 0))
    d = (y - .20) / .034
    rope = np.sqrt(np.maximum(1 - d ** 2, 0)) * (.70 + .30 * np.sin((X / SIDE * 40 + d * .55) * TAU))
    h += .020 * rope
    h = gaussian_filter(h, 1.2, mode="wrap").astype(np.float32)
    low = smooth(.030, .004, np.minimum(np.abs(y - .085), np.abs(y - .315))) + smooth(.020, 0, np.abs(np.abs(y - .20) - .046))
    w = np.clip(.54 + .13 * m + .30 * np.clip(low, 0, 1) - .22 * smooth(.004, .012, h), 0, 1)
    save(ME, "bronze", mix(V(.80, .53, .29), V(.30, .145, .058), w), .32 + .22 * w, 1 - .95 * w, np.clip(slope(h, SIDE / n, True), -1.3, 1.3) + A.slope("beat", .8, .42) + A.slope("rub", .8, .9), (SIDE, SIDE), t)


def brass(t, n=2048 // SHRINK):
    """Turned and embossed: round every boss fine rings of the lathe; the bosses themselves are shapes (lotus.py), these are the small ones between."""
    A, m, X, Y = ground(n)
    no, off, edge, rng = cells(n, .20, 13, .10)
    r = np.linalg.norm(off, axis=2)
    dome = np.where(r < .046, .020 * np.sqrt(np.maximum(1 - (r / .046) ** 2, 0)), 0)
    ring = .0030 * (line(r - .058, .0045) + line(r - .076, .0022))
    h = gaussian_filter(dome + ring, 1.2, mode="wrap").astype(np.float32)
    fine = np.sin(r / .0034 * TAU / 2) * .035 * smooth(.098, .085, r) * smooth(.079, .083, r)
    w = np.clip(.52 + .08 * m + .30 * smooth(.012, 0, np.abs(r - .050)) - .30 * smooth(.040, .015, r), 0, 1)
    save(ME, "brass", mix(V(.91, .72, .34), V(.66, .41, .105), w), .28 + .18 * w, 1 - .95 * w, slope(h, SIDE / n, True) + fine[..., None] * off / np.maximum(r, 1e-4)[..., None] + A.slope("rub", .8, .6), (SIDE, SIDE), t)


def thread(t, n=2048 // SHRINK):
    """An open net of threads, each twisted of two; the evening stands in its meshes."""
    A, m, X, Y = ground(n)
    a, b = SIDE / 12, SIDE / 8
    p, q = X / a + Y / b, X / a - Y / b
    g = np.hypot(1 / a, 1 / b)
    d1, d2 = ((p + .5) % 1 - .5) / g, ((q + .5) % 1 - .5) / g
    along = np.hypot(a, b)
    half = .0165
    over = (np.floor(p + .5) + np.floor(q + .5)) % 2
    z1 = np.sqrt(np.maximum(1 - (d1 / half) ** 2, 0)) * (1 + .22 * np.sin(q * TAU * 6 + d1 / half * 2.2))
    z2 = np.sqrt(np.maximum(1 - (d2 / half) ** 2, 0)) * (1 + .22 * np.sin(p * TAU * 6 + d2 / half * 2.2))
    z = np.maximum(z1 * (1 + .35 * over), z2 * (1.35 - .35 * over))
    knot = np.hypot(d1, d2)
    z = np.maximum(z, 1.7 * np.sqrt(np.maximum(1 - (knot / .027) ** 2, 0)))
    on = np.maximum(np.maximum(half - np.abs(d1), half - np.abs(d2)), .027 - knot)
    h = gaussian_filter(.013 * z, 1.0, mode="wrap").astype(np.float32)
    w = np.clip(.85 - .42 * z + .08 * m, 0, 1)
    s = np.clip(slope(h, SIDE / n, True), -1.3, 1.3)
    save(ME, "thread", mix(V(.64, .53, .33), V(.40, .245, .095), w), .34 + .14 * w, 1 - .9 * w, s, (SIDE, SIDE), t, cut=smooth(-.0008, .0008, on))


def iron(t, n=2048 // SHRINK):
    """Forged sheet in lapped courses, held by rivets, no two struck alike."""
    A, m, X, Y = ground(n)
    s, no, ridge, rng = blows(n, .13, 21, 2.2, .075)
    c = SIDE / 3
    bend = .010 * np.sin(X * TAU / SIDE * 2) + .006 * np.sin(X * TAU / SIDE * 5 + 1)
    y = (Y + bend) % c
    h = .008 * smooth(c - .004, c, y) - .008 * y / c
    k = 20
    cx, cy = SIDE / k, .045
    i = np.floor(X / cx).astype(int) % k + 100 * np.floor(((Y + bend) % SIDE) / c).astype(int)
    jx, jy, jr = (np.random.default_rng(q).uniform(-1, 1, 400) for q in (1, 2, 3))
    r = np.hypot((X % cx) - cx / 2 - .006 * jx[i], y - cy - .004 * jy[i]) / (.0165 + .002 * jr[i])
    h = h + .0095 * np.sqrt(np.maximum(1 - np.minimum(r, 1) ** 2.4, 0))
    h = gaussian_filter(h, 1.3, mode="wrap").astype(np.float32)
    worn = np.maximum(smooth(1.0, .5, r), smooth(.030, .004, np.minimum(y, c - y)) * .55)
    w = np.clip(.84 + .14 * m - .55 * worn - .04 * ridge, 0, 1)
    save(ME, "iron", mix(V(.23, .215, .20), V(.047, .037, .035), w), .36 + .24 * w, 1 - .90 * w, s + np.clip(slope(h, SIDE / n, True), -1.4, 1.4) + A.slope("forge", 1.2, .16), (SIDE, SIDE), t)


def almond(p, q, long, wide):
    """A pointed leaf along p, as a distance."""
    return np.maximum(np.abs(q) - wide * (1 - (p / long) ** 2), np.abs(p) - long) * .8


def turn(x, y, at, by):
    c, s = np.cos(by), np.sin(by)
    return (x - at[0]) * c + (y - at[1]) * s, -(x - at[0]) * s + (y - at[1]) * c


def leaves(x, y, places):
    out = np.full(x.shape, 9.0, np.float32)
    for cx, cy, by, long, wide in places:
        p, q = turn(x, y, (cx, cy), by)
        out = np.minimum(out, np.maximum(almond(p, q, long, wide), .0011 - np.abs(q) + np.maximum(p - long * .5, 0) * .08))
    return out


def poppy(x, y):
    y = y - .012
    r, g = np.hypot(x, y), np.arctan2(x, y)
    petals = (r - (.066 + .013 * np.abs(np.cos(g * 2.5)))) * .8
    between = np.abs(np.cos(g * 2.5)) * r / 2.5                    # five petals, kept apart by black, a vein in each
    flower = np.maximum(np.maximum(petals, .0026 - between), .021 - r)
    flower = np.maximum(flower, .0016 - np.abs(np.sin(g * 2.5)) * r / 2.5 + np.maximum(r - .056, 0) * .2)
    heart = np.minimum(r - .010, np.abs(r - .0155) - .0012)
    stalk = np.maximum(np.abs(x) - .0028, np.maximum(y + .072, -y - .178))
    return np.minimum(np.minimum(flower, heart), np.minimum(stalk, leaves(x, y, [(e * .046, -.118, (np.pi - .75) if e < 0 else .75, .044, .017) for e in (-1, 1)])))


def lily(x, y):
    """Three petals up, two that hang, seen from the side."""
    up = leaves(x, y, [(0, .052, np.pi / 2, .056, .019), (-.040, .036, np.pi / 2 + .72, .052, .016), (.040, .036, np.pi / 2 - .72, .052, .016), (-.055, -.022, np.pi + .50, .038, .012), (.055, -.022, -.50, .038, .012)])
    cup = np.maximum(np.hypot(x, (y + .020) * .8) - .015, -np.hypot(x, (y + .020) * .8) + .004)
    stalk = np.maximum(np.abs(x - .010 * np.sin((y + .03) * 28)) - .0028, np.maximum(y + .034, -y - .175))
    return np.minimum(np.minimum(up, cup), np.minimum(stalk, leaves(x, y, [(-.034, -.112, np.pi / 2 + .42, .056, .0125), (.034, -.104, np.pi / 2 - .42, .056, .0125)])))


def spray(x, y):
    """A twig with buds and small leaves in pairs."""
    bend = x - .012 * np.sin((y + .05) * 20)
    out = np.maximum(np.abs(bend) - .0026, np.abs(y + .035) - .125)
    for h, size in ((-.115, 1.0), (-.062, .95), (-.010, .82), (.036, .66)):
        out = np.minimum(out, leaves(bend, y, [(e * .040 * size, h + .022 * size, (np.pi - .62) if e < 0 else .62, .037 * size, .0125 * size) for e in (-1, 1)]))
    for cx, cy, k in ((0, .112, 1.0), (-.048, .080, .72), (.048, .080, .72)):
        r = np.hypot(bend - cx, (y - cy) * .82)
        out = np.minimum(out, np.maximum(r - .019 * k, .0014 - np.abs(np.abs(bend - cx) - .007 * k) + np.maximum(cy - y, 0) * .2))
        out = np.minimum(out, np.maximum(np.abs(bend - cx * np.clip((y - .03) / max(cy - .03, .01), 0, 1)) - .0018, np.abs(y - (.03 + cy) / 2) - (cy - .03) / 2))
    return out


def vine(X, Y):
    """An ogee trellis; in its meshes three kinds of flowers, each a little larger, smaller or more bent than the next. Distances: how far a point lies from the silver, negative inside."""
    a, b = SIDE / 6, SIDE / 4
    rng = np.random.default_rng(31)
    out = np.full(X.shape, 9.0, np.float32)
    for half, o in enumerate((0, .5)):
        i, j = np.floor(X / a + o).astype(int) % 6, np.floor(Y / b + o).astype(int) % 4
        size, lean = rng.uniform(.98, 1.20, (4, 6)).astype(np.float32)[j, i], rng.uniform(-.13, .13, (4, 6)).astype(np.float32)[j, i]
        x, y = ((X / a + o) % 1 - .5) * a, ((Y / b + o) % 1 - .5) * b
        x, y = turn(x, y, (0, 0), lean)
        x, y = x / size, y / size + .012
        kind = (i + 2 * j + half) % 3
        for k, f in enumerate((poppy, lily, spray)):
            out = np.where(kind == k, np.minimum(out, f(x, y) * size), out)
    w = a / 2 * (.5 + .5 * np.cos(Y / b * TAU))
    d = np.abs(np.abs(((X / a + .5) % 1 - .5) * a) - w) * .72
    out = np.minimum(out, d - .0056)
    return np.minimum(out, np.maximum(np.abs(d - .0125) - .0012, .0095 - d))


def shaken(n, long, short, seed):
    """Soft unevenness that closes on itself."""
    f = np.hypot(np.fft.fftfreq(n, SIDE / n)[:, None], np.fft.rfftfreq(n, SIDE / n)[None])
    g = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(seed).standard_normal((n, n))) * ((f > 1 / long) & (f < 1 / short)), (n, n)).astype(np.float32)
    return g / g.std()


def bidri(t, n=4096 // SHRINK):
    """Silver wire and sheet hammered into black metal by hand: no line is quite even, the silver has dulled as on an old vessel."""
    A, m, X, Y = ground(n)
    small = n // 4
    big = lambda q: np.repeat(np.repeat(q, 4, 0), 4, 1)
    move = [gaussian_filter(big(shaken(small, .50, .09, k)), 2, mode="wrap") for k in (3, 4)]
    line = gaussian_filter(big(shaken(small, .08, .015, 5)), 2, mode="wrap")
    d = vine((X + .0014 * move[0]) % SIDE, (Y + .0014 * move[1]) % SIDE) + .00055 * line
    on = smooth(.0008, -.0008, d)
    old = np.clip(.45 + .22 * m + .16 * line + .35 * smooth(-.004, 0, d), 0, 1)
    h = gaussian_filter(.0006 * on, 1.0, mode="wrap").astype(np.float32)
    black = mix(V(.040, .037, .042), V(.022, .020, .024), .5 + .5 * m)
    save(ME, "bidri", mix(black, mix(V(.66, .64, .60), V(.27, .255, .235), old), on), (.36 + .05 * m) * (1 - on) + (.34 + .16 * old) * on, .25 + .45 * on, slope(h, SIDE / n, True) + A.slope("rub", .8, .9), (SIDE, SIDE), t)


def silver(t, n=4096 // SHRINK):
    """Chased: long lines drawn with the tracer, flowing round each other; between the bundles the ground is pricked with a ring punch."""
    A, m, X, Y = ground(n)
    k = TAU / SIDE
    f = 2 * Y / SIDE * 3 + .55 * np.sin(X * k * 2 + 1.1 * np.sin(Y * k)) + .30 * np.sin(X * k * 3 - Y * k * 2 + .6) + .16 * np.sin(Y * k * 4 + X * k * 5)
    px = SIDE / n
    gy, gx = (np.roll(f, -1, 0) - np.roll(f, 1, 0)), (np.roll(f, -1, 1) - np.roll(f, 1, 1))
    gy[[0, -1]], gx[:, [0, -1]] = gy[[1, -2]], gx[:, [1, -2]]
    G = np.maximum(np.hypot(gx, gy) / (2 * px), .4)
    band = f % 1
    lines = 9
    v = band / .62 * lines
    inside = smooth(0, .01, band) * smooth(.62, .61, band)
    d = np.abs((v + .5) % 1 - .5) * .62 / lines / G
    groove = smooth(.0052, .0008, d) * smooth(.66, .63, band)
    raised = smooth(0, .05, band) * smooth(.62, .57, band)
    g = SIDE / 150
    x, y = (X + (np.floor(Y / g) % 2) * g / 2) % g - g / 2, Y % g - g / 2
    r = np.hypot(x, y)
    dot = smooth(.0017, .0004, np.abs(r - .0042)) * (1 - smooth(.985, 1, band)) * smooth(.64, .67, band)
    h = gaussian_filter(.007 * raised - .0034 * groove - .0014 * dot, 1.0, mode="wrap").astype(np.float32)
    w = np.clip(.40 + .10 * m + .60 * groove + .45 * dot + .22 * (1 - inside), 0, 1)
    save(ME, "silver", mix(V(.96, .95, .92), V(.36, .335, .30), w), .26 + .24 * w, 1 - .85 * w, np.clip(slope(h, px, True), -1.3, 1.3) + A.slope("rub", .8, .5), (SIDE, SIDE), t)


def gold(t, n=2048 // SHRINK):
    """Beaten sheet with grains: small petals over each other, their edges set with rows of gold grains."""
    A, m, X, Y = ground(n)
    a, b = SIDE / 10, SIDE / 16
    best = np.full(X.shape, 9.0, np.float32)
    ang = np.zeros(X.shape, np.float32)
    top = np.full(X.shape, -1.0, np.float32)
    R = .150
    for j in range(3, -1, -1):                                      # lower rows lie over the higher ones
        row = np.floor(Y / b) + j - 1
        x = ((X / a + .5 * (row % 2)) % 1 - .5) * a
        y = Y - (row * b)
        r = np.hypot(x / (a / 2 * 1.02) * R, y - .02 + 0)
        inside = (r < R) & (y - .02 > -.02)
        best = np.where(inside, R - r, best)
        ang = np.where(inside, np.arctan2(x, np.maximum(y, 1e-4)), ang)
        top = np.where(inside, r / R, top)
    step = .0125
    e = best - .010
    q = (ang * (R - .010) / step) % 1 - .5
    grain = np.sqrt(np.maximum(1 - (e / .0055) ** 2 - (q * step / .0055) ** 2, 0))
    h = gaussian_filter(.0062 * grain + .012 * np.maximum(top, 0) ** 2 * 1.0, 1.0, mode="wrap").astype(np.float32)
    w = np.clip(.46 + .10 * m + .5 * smooth(.022, .002, best) * (grain <= 0) - .35 * grain, 0, 1)
    save(ME, "gold", mix(V(1.0, .78, .37), V(.80, .48, .13), w), .26 + .18 * w, 1 - .9 * w, np.clip(slope(h, SIDE / n, True), -1.3, 1.3) + A.slope("rub", .8, .6), (SIDE, SIDE), t)


ALL = (copper, bronze, brass, thread, iron, bidri, silver, gold)
