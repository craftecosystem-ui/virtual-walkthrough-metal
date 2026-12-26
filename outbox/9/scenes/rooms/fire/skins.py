"""The skins of the level. Every one is a tile in metres that closes on itself."""
import math

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, zoom
from scipy.spatial import cKDTree

import paint
from layout import LICK, LIGHT, MOUTH, WARM
from paint import F0, ROOMS, V, mix, smooth
from tiles import cloud, dents


# Painted at full size and stored at half: at the nearest the eye comes to them a screen of 1080 lines shows no point of what is left out; `heat` is a soft glow.
HALF = {"sootbrick", "ironpipe", "brass", "leather", "clayfired", "licks", "heat"}


def save(me, name, colour, rough, metal, sl, *a, glow=None, **k):
    """What glows is stored for exposure 0, see layout.LIGHT."""
    if name in HALF:
        size = sl.shape[:2]

        def half(v):
            v = np.asarray(v)
            if v.shape[:2] != size:
                return v
            v = v.astype(np.float32)
            return (v[::2, ::2] + v[1::2, ::2] + v[::2, 1::2] + v[1::2, 1::2]) / 4
        colour, rough, metal, sl = half(colour), half(rough) if np.ndim(rough) else rough, half(metal) if np.ndim(metal) else metal, half(sl)
        glow = glow and (half(glow[0]), glow[1])
        k = {q: half(v) if isinstance(v, np.ndarray) else v for q, v in k.items()}
    return paint.save(me, name, colour, rough, metal, sl, *a, glow=glow and (glow[0], np.asarray(glow[1], float) * LIGHT), **k)


def flat(*a, glow=None, **k):
    return paint.flat(*a, glow=glow and tuple(np.asarray(glow, float) * LIGHT), **k)

ME = "fire"
# The melt of the pit has two colours that are added: deep red wherever there is any heat, yellow only where it is hottest. One picture can glow in one colour only.
RED, HEAT = (.42, .030, .0009), (.50, .310, .005)
MELT = (.0598, .0093)  # the mean of the two pictures over the pit; bed() stops if they are no longer so
lin = lambda *c: V(*[(v / 255 / 12.92) if v / 255 < .04045 else ((v / 255 + .055) / 1.055) ** 2.4 for v in c])
wrap = lambda a, s: gaussian_filter(a, s, mode="wrap")


def slope(h, px, py=None):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px)
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * (py or px))
    return np.stack([gx, gy], -1).astype(np.float32)


def bricks(t, name, wide=2.0, n=2048, long=.25, tall=.0833, joint=.010, tones=(), mortar=(120, 104, 88), soot=0.0, worn=.5, seed=1, glaze=0.0, rise=None, plume=0.0, light=1.0, stain=.10):
    """Hand-made bricks in running bond with headers every fourth course: none like its neighbour. Some are chipped, some flaked over their whole face, a few were put in later and are cleaner. `rise` (from, to) in metres: soot thickens upwards; `plume`: soot of a fire that stands under the middle of the tile. Elsewhere it lies evenly, a little more or less from brick to brick; `stain` says how much it gathers in clouds."""
    rng = np.random.default_rng(seed)
    px = wide / n
    rows, y = round(wide / tall), (np.arange(n) + .5) * px
    x = (np.arange(n) + .5) * px
    X, Y = np.meshgrid(x, y)
    big, mid, fine = cloud(n, 1.6, seed + 1), cloud(n, 1.2, seed + 2, 6), cloud(n, .7, seed + 3, 30)
    wob = (cloud(n, 1.5, seed + 4, 4) - .5) * .007
    r = np.floor((Y + wob) / tall).astype(int) % rows
    head = r % 4 == 3
    L = np.where(head, long / 2, long)
    k = X + wob + (r % 2) * long / 2 + np.where(head, long / 4, 0)
    c = np.floor(k / L).astype(int) % np.where(head, round(2 * wide / long), round(wide / long))
    u, v = (k / L % 1) * L, ((Y + wob) / tall % 1) * tall
    ident = (r * 131 + c * 17 + head * 7) % 4096
    a, b, tilt = rng.random(4096)[ident], rng.random(4096)[ident], rng.normal(0, .022, (4096, 2))[ident]
    d = np.minimum(np.minimum(u, L - u), np.minimum(v, tall - v)) - joint * (.38 + .5 * cloud(n, 1.3, seed + 6, 3)) - (mid - .5) * .005 - (b > .86) * np.maximum(0, (fine - .55)) * .05
    face = smooth(0, .006, d)
    h = face * (.007 + .003 * (a - .5)) + face * ((u - L / 2) * tilt[..., 0] + (v - tall / 2) * tilt[..., 1]) + .0012 * (fine - .5) + .0022 * (mid - .5)
    pit = smooth(.80, .93, cloud(n, .9, seed + 5, 20, 220))
    h -= pit * .0022 * face
    old = smooth(.56, .74, cloud(n, 1.5, seed + 7, 3)) * smooth(.25, .5, b)
    crumb = cloud(n, .9, seed + 8, 14)
    h -= old * face * (.0035 + .004 * crumb)
    lost = smooth(.80, .90, cloud(n, 1.3, seed + 9, 6)) * (1 - face)
    h -= lost * .006
    T = np.array([lin(*q) for q in tones])
    T = T.mean(0) + .62 * (T - T.mean(0))  # from afar strong differences from brick to brick make a wall restless
    f = a * (len(T) - 1)
    i = np.minimum(f.astype(int), len(T) - 2)
    col = T[i] + (T[i + 1] - T[i]) * (f - i)[..., None]
    col = col * (.78 + .44 * mid)[..., None] * (1 - .35 * pit)[..., None]
    col = mix(col, col * 1.25 + .02, old * (.4 + .5 * crumb))
    new = (b > .955)[..., None]
    col = np.where(new, col * .80 + lin(150, 96, 74) * .20, col)
    burnt = (b < .08)[..., None]
    col = np.where(burnt, col * .72 + lin(46, 42, 48) * .28, col)
    col = mix(lin(*mortar) * ((.7 + .5 * fine) * (1 - .6 * lost))[..., None], col, face)
    s = soot + stain * (big - .5) * (soot > 0) + .10 * (mid - .5) + .20 * (rng.random(4096)[ident] - .5) * face * (soot > 0) - .15 * (b > .955)
    if rise:
        s = s + (.98 - soot) * smooth(*rise, Y + .5 * (big - .5)) ** .8
    if plume:
        away = np.abs(X - wide / 2 + .35 * (big - .5) + .10 * (mid - .5)) / (.34 + .30 * Y)
        s = s + plume * np.exp(-away ** 2) * smooth(-.1, .5, Y)
    s = np.clip(s, 0, .95)
    col = mix(col, V(.012, .0105, .0095) * (.8 + .5 * mid)[..., None], s)
    rough = np.clip(.86 - .10 * a * face + .06 * (fine - .5) - glaze * smooth(.5, .8, big) * .5 - .16 * s, .25, .97)
    save(ME, name, col.astype(np.float32), rough, 0, slope(wrap(h, .7), px), wide, t)


def plates(t, name="plate", n=2048, wide=2.68, tall=1.34):
    """Two cast floor plates: raised lozenges worn flat in the middle, a chipped rim, scale and rust in the hollows."""
    m = n // 2
    px = wide / n
    X, Y = np.meshgrid((np.arange(n) + .5) * px, (np.arange(m) + .5) * px)
    N = lambda b, s, lo=1, hi=None: cloud(n, b, s, lo, hi)[:m]
    # clouds close over n x n; the half closes only sideways, so mix it with itself turned over
    ramp = np.clip((np.arange(m) + .5) / m * 4 - 0, 0, 1)[:, None]
    C = lambda b, s, lo=1, hi=None: (lambda q: q[:m] * ramp + q[m:] * (1 - ramp))(cloud(n, b, s, lo, hi))
    big, mid, fine = C(1.6, 31, 2), C(1.2, 32, 8), C(.8, 33, 40)
    w = wide / 2
    u, v, k = X % w, Y, (X // w).astype(int)
    d = np.minimum(np.minimum(u, w - u), np.minimum(v, tall - v)) - .004 - np.maximum(0, mid - .72) * .02
    edge = smooth(0, .005, d)
    g = .067
    i, j = np.floor(u / g), np.floor(v / g)
    p, q = u / g - i - .5, v / g - j - .5
    s = np.where((i + j) % 2 == 0, 1, -1)
    a, b = (p + s * q) * .7071, (p - s * q) * .7071
    loz = 1 - np.sqrt((a / .50) ** 2 + (b / .13) ** 2)
    inner = smooth(.05, .07, d)
    foot = np.clip(.30 + .9 * (1 - np.abs(v / tall - .5) * 2) * (.45 + .9 * big), 0, 1)
    bump = smooth(0, .35, loz) * inner * (1 - .62 * foot)
    bolt = np.minimum.reduce([np.hypot(u - x, v - y) for x in (.10, w - .10) for y in (.10, tall - .10)])
    flatb = smooth(.034, .037, bolt)
    h = edge * .005 + bump * .0034 * flatb + (1 - smooth(.021, .024, bolt)) * .0030 - (np.abs(bolt - .029) < .004) * .002 + .0007 * (fine - .5) + .0016 * (mid - .5)
    polish = np.clip(foot * smooth(.2, .9, bump + .25 * inner) * .9 + (foot * .35), 0, 1) * edge
    rust = smooth(.55, .85, mid * .6 + big * .4) * (1 - foot * .85)
    col = mix(V(.052, .050, .050), V(.25, .245, .24), polish)
    col = mix(col, lin(98, 58, 36), rust * .62)
    col = col * (.86 + .22 * (k == 1) + .2 * (fine - .5))[..., None]
    col = mix(lin(24, 20, 18), col, edge)
    dust = smooth(.6, .9, big) * (1 - foot) * .35
    col = mix(col, lin(120, 98, 72), dust)
    save(ME, name, col, np.clip(.60 - .30 * polish + .22 * rust + .12 * dust + .10 * (fine - .5), .20, .95), np.clip(.92 - .75 * rust - .8 * dust, 0, 1) * edge, slope(wrap(h, .7), px), (wide, tall), t)


def iron(t, name, tile=1.2, n=1024, base=(.050, .050, .054), light=(.13, .128, .126), rust=.25, rough=(.42, .20), rivets=None, seed=50, dent=.35, metal=.85, scale=1.0):
    """Forged or rolled iron: scale in patches, blows, a breath of rust where water stood."""
    px = tile / n
    big, mid, fine = cloud(n, 1.5, seed), cloud(n, 1.1, seed + 1, 8), cloud(n, .7, seed + 2, 40)
    sx, sy, hh = dents(n, 16, tile, .5, seed + 3)
    flake = smooth(.52, .56, mid) * scale
    h = flake * .0006 + .0005 * (fine - .5)
    s = slope(wrap(h, .7), px) + np.stack([sx, sy], -1) * dent
    r = smooth(.62, .92, big * .55 + mid * .45) * rust * 2
    if rivets:
        X, Y = np.meshgrid((np.arange(n) + .5) * px, (np.arange(n) + .5) * px)
        step, lines, rad = rivets
        q = np.full((n, n), 9.0)
        for y in lines:
            q = np.minimum(q, np.hypot((X + step / 2) % step - step / 2, (Y - y + tile / 2) % tile - tile / 2))
        dome = np.sqrt(np.maximum(0, 1 - (q / rad) ** 2)) * rad * .62
        s = s * (q > rad)[..., None] + slope(wrap(dome, .8), px)
        r = np.maximum(r, smooth(rad * 1.7, rad, q) * (q > rad) * .5 * mid)
    col = mix(V(*base), V(*light), np.clip(.25 * fine + .75 * (1 - flake) * mid, 0, 1))
    col = mix(col, lin(104, 56, 32) * (.6 + .7 * fine)[..., None], np.clip(r, 0, .8))
    save(ME, name, col, np.clip(rough[0] + rough[1] * mid + .25 * r, .12, .95), np.clip(metal - r, 0, 1), s, tile, t)


def castplate(t, n=1024, tile=1.0):
    """Cast wall plate with a sunk field, a bead and a bolt at every corner."""
    px = tile / n
    X, Y = np.meshgrid((np.arange(n) + .5) * px, (np.arange(n) + .5) * px)
    d = np.minimum(np.minimum(X, tile - X), np.minimum(Y, tile - Y))
    mid, fine, big = cloud(n, 1.2, 71, 6), cloud(n, .7, 72, 50), cloud(n, 1.6, 73)
    h = smooth(.002, .006, d) * .008 - smooth(.085, .10, d) * .010 + np.sqrt(np.maximum(0, 1 - ((d - .125) / .010) ** 2)) * .008
    b = np.minimum.reduce([np.hypot(X - x, Y - y) for x in (.045, tile - .045) for y in (.045, tile - .045, tile / 2)])
    h += np.sqrt(np.maximum(0, 1 - (b / .017) ** 2)) * .011
    c = np.hypot(X - tile / 2, Y - tile / 2)
    for r in (.20, .235):
        h += np.sqrt(np.maximum(0, 1 - ((c - r) / .009) ** 2)) * .006
    th = np.arctan2(Y - tile / 2, X - tile / 2)
    pet = .16 * np.abs(np.cos(3 * th)) ** .6
    h += smooth(0, .03, pet - c) * .010 * (c > .03) + np.sqrt(np.maximum(0, 1 - (c / .034) ** 2)) * .016
    h += .0008 * (fine - .5) + .0010 * (mid - .5)
    r = smooth(.5, .85, .5 * mid + .5 * big)
    hi = smooth(-.001, .010, h)
    col = mix(V(.034, .033, .035), V(.115, .112, .110), hi * .8)
    col = mix(col, lin(96, 55, 34), r * .42)
    save(ME, "castplate", col, .56 - .16 * hi + .2 * r, np.clip(.85 - r * .7, 0, 1), slope(wrap(h, .8), px), tile, t)


def sand(t, n=2048, tile=2.5):
    """Moulding sand: tamped, raked in places, trodden, dark with burnt oil."""
    px = tile / n
    big, mid, fine = cloud(n, 1.6, 81), cloud(n, 1.2, 82, 6), cloud(n, .35, 83, 90)
    x = np.arange(n) / n * 2 * np.pi
    X, Y = np.meshgrid(x, x)
    rake = np.sin(42 * X + 5 * np.sin(Y) + 3 * (mid - .5)) * smooth(.45, .75, big)
    rng = np.random.default_rng(8)
    tread = np.zeros((n, n), np.float32)
    yy, xx = np.meshgrid(np.arange(n) * px, np.arange(n) * px, indexing="ij")
    for i in range(9):
        cx, cy, a = *rng.uniform(0, tile, 2), rng.uniform(0, 6.28)
        dx, dy = (xx - cx + tile / 2) % tile - tile / 2, (yy - cy + tile / 2) % tile - tile / 2
        p, q = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
        w = .046 - .012 * np.exp(-((p + .02) / .04) ** 2)
        tread = np.maximum(tread, smooth(1.05, .80, np.sqrt((p / .135) ** 2 + (q / w) ** 2)))
    h = .010 * (mid - .5) + .0045 * rake * (1 - tread) + .0022 * (fine - .5) - .007 * tread + .012 * (big - .5)
    col = mix(lin(98, 82, 64), lin(142, 122, 95), mid)
    col = mix(col, lin(58, 47, 38), smooth(.35, .9, 1 - big) * .75)
    col = col * (.8 + .4 * fine)[..., None] * (1 - .25 * tread)[..., None]
    dust = smooth(.50, .80, cloud(n, 1.4, 84, 2)) * (.55 + .45 * mid)
    col = mix(col, V(.016, .015, .015), dust * .82)
    grit = smooth(.80, .86, cloud(n, .3, 85, 60, 330))
    scale = smooth(.86, .90, cloud(n, .5, 86, 40, 160)) * smooth(.35, .65, cloud(n, 1.4, 87, 2))
    col = mix(col, V(.020, .019, .020), grit * .7)
    col = mix(col, V(.10, .105, .12), scale * .85)
    h += .0016 * grit + .0018 * scale
    col = col * .78  # burnt oil and soot in all of it
    sl = slope(wrap(h, .8), px)
    save(ME, "sand", col, .93 - .05 * fine, 0, sl, tile, t)
    return col.astype(np.float32), sl, tile


def ash(t, sand_, n=2048):
    """Coal dust and ash trodden together round the field smithy: black, grey where the ash lies thicker, with crumbs of coal and clinker. One picture for this one place: towards its rim the sand under it comes through, grain by grain, until only sand is left."""
    from tree import ASH, ashfield, ashplace
    wide, tall = ASH["front"] + ASH["back"] + 2 * ASH["more"], 2 * (ASH["side"] + ASH["more"])
    px, py = wide / n, tall / n
    big, mid, fine = cloud(n, 1.6, 581, 5), cloud(n, 1.2, 582, 22), cloud(n, .5, 583, 180)
    col = mix(V(.011, .010, .010), V(.030, .028, .026), smooth(.52, .85, .6 * big + .4 * mid)) * (.75 + .5 * fine)[..., None]
    crumb = smooth(.79, .86, cloud(n, .4, 584, 120, 600))
    clinker = smooth(.84, .89, cloud(n, .4, 585, 80, 330))
    col = mix(mix(col, V(.007, .007, .008), crumb), V(.060, .042, .034), clinker * .8)
    sl = slope(wrap(.006 * (mid - .5) + .0016 * (fine - .5) + .0030 * crumb + .0034 * clinker, .8), px, py)
    under, us, tile = sand_
    m = len(under)
    b, a = np.meshgrid((np.arange(n) + .5) * py - tall / 2, (np.arange(n) + .5) * px - ASH["front"] - ASH["more"], indexing="ij")
    _, d, e = ashplace()
    grain, dust = cloud(n, .7, 586, 60, 700), cloud(n, 1.2, 587, 9)
    rough = np.clip(.94 - .30 * crumb, .5, .97)
    for k in range(0, n, 256):
        w = slice(k, k + 256)
        P, off, plates = ashfield(a[w], b[w])
        # the same point of the floor in the picture of the sand, as level.floors lays it
        A, R = np.degrees(np.arctan2(P[..., 0], -P[..., 2])), np.hypot(P[..., 0], P[..., 2])
        U, V_ = (A / 360 * 50 + .37) * tile, R - 17.0
        at = [V_ / tile * m - .5, U / tile * m - .5]
        look = lambda q: map_coordinates(q, at, order=1, mode="grid-wrap")
        S = np.stack([look(under[..., c]) for c in range(3)], -1)
        gu, gv, g = look(us[..., 0]), look(us[..., 1]), np.radians(A)
        world = np.stack([gu * np.cos(g) + gv * np.sin(g), gu * np.sin(g) - gv * np.cos(g)], -1)  # x and z
        ss = np.stack([world @ d[[0, 2]], world @ e[[0, 2]]], -1)
        thick = smooth(1.12, .50, off + .30 * (dust[w] - .5)) * smooth(0, .45, plates)
        much = smooth(-.16, .16, thick * 1.24 - .12 - grain[w])
        col[w] = mix(S, col[w], much)
        sl[w] = ss + (sl[w] - ss) * much[..., None]
        rough[w] = .905 + (rough[w] - .905) * much
    save(ME, "ash", col, rough, 0, sl, (wide, tall), t)


def loam(t, name="loam", n=1024, tile=1.0, a=(118, 82, 55), b=(168, 126, 86), seed=90, f=1.0):
    px = tile / n
    mid, fine, big = cloud(n, 1.2, seed, 4), cloud(n, .6, seed + 1, 40), cloud(n, 1.6, seed + 2)
    q = np.random.default_rng(seed).random((70, 2)) * tile
    X, Y = np.meshgrid((np.arange(n) + .5) * px, (np.arange(n) + .5) * px)
    dd, _ = cKDTree(q, boxsize=tile).query(np.stack([X.ravel(), Y.ravel()], 1), k=2)
    crack = (dd[:, 1] - dd[:, 0]).reshape(n, n) + (mid - .5) * .02
    c = smooth(.0045, .001, crack) * smooth(.45, .6, big) * f
    h = .006 * (mid - .5) + .0010 * (fine - .5) - .003 * c
    col = mix(lin(*a), lin(*b), mid) * (.85 + .3 * fine)[..., None] * (1 - .7 * c)[..., None]
    col = mix(col, V(.02, .017, .015), smooth(.6, 1, big) * .5)
    save(ME, name, col, .90, 0, slope(wrap(h, .8), px), tile, t)


def cells(n, tile, count, seed):
    rng = np.random.default_rng(seed)
    q = rng.random((count, 2)) * tile
    x = (np.arange(n) + .5) / n * tile
    X, Y = np.meshgrid(x, x)
    wx, wy = (cloud(n, 1.4, seed + 1, 3) - .5) * .06 * tile / 3, (cloud(n, 1.4, seed + 2, 3) - .5) * .06 * tile / 3
    d, i = cKDTree(q, boxsize=tile).query(np.stack([(X + wx).ravel() % tile, (Y + wy).ravel() % tile], 1), k=2)
    return d.reshape(n, n, 2), i[:, 0].reshape(n, n), rng.random((count, 3))


def coals(n, tile, seed=0, big_=330, small_=1900, warm=0.0):
    """A bed of charcoal in lumps of all sizes. Heat lies in patches; a hot lump glows over its whole face, brightest at its edges, a cold one is black under grey ash."""
    big, mid, fine = cloud(n, 1.5, 104 + seed, 1, 12), cloud(n, 1.1, 105 + seed, 10), cloud(n, .7, 106 + seed, 50)
    da, ia, ta = cells(n, tile, big_, 101 + seed)
    db, ib, tb = cells(n, tile, small_, 107 + seed)
    small = smooth(.44, .52, cloud(n, 1.3, 109, 4))
    gap = np.where(small > .5, db[..., 1] - db[..., 0], da[..., 1] - da[..., 0])
    wide = np.where(small > .5, .030, .075)
    a = np.where((small > .5)[..., None], tb[ib], ta[ia])
    lump = smooth(0, 1, gap / wide)
    h = wide * .6 * np.sqrt(lump) + .012 * a[..., 0] + .004 * (mid - .5) + .0012 * (fine - .5)
    patch = smooth(.52, .92, big * .8 + mid * .2 + warm)
    heat = np.clip(patch + .55 * (a[..., 1] - .72), 0, 1)
    face = .34 * heat ** 2.0 * (.25 + .75 * mid) * (1 - .5 * lump)
    crack = smooth(.94, 1, 1 - np.abs(cloud(n, 1.0, 110, 12) - .5) * 2) * smooth(.15, .7, heat) * lump * .5
    deep = smooth(.30, 0, gap / wide) * (.05 + .95 * smooth(.02, .55, heat + .25 * (mid - .5))) * (.25 + .75 * mid)
    hot = np.clip(np.maximum(np.maximum(face, crack), deep), 0, 1) ** 1.5
    ash = smooth(.22, .62, .55 * mid + .45 * a[..., 2]) * smooth(.12, .6, lump) * (1 - smooth(.08, .35, hot))
    col = mix(V(.012, .0115, .012), V(.165, .160, .158), ash * .85) * (.7 + .6 * fine)[..., None]
    return hot, col, h


def ember(t, n=2048, tile=3.0):
    hot, col, h = coals(n, tile)
    save(ME, "ember", col, .96, 0, slope(wrap(h, 1), tile / n), tile, t, glow=(hot, V(1.0, .24, .014) * 1.1))


def bed(t, m=512, k=8, wide=22.0):
    """The whole ember bed as one picture, 22 m across, so that nothing in its heat comes twice: a few large hot fields near the column, wide dark crust, thin glowing cracks between. The lumps themselves repeat every 2.75 m; cold, one sees no order in them."""
    n, tile = m * k, wide / k
    mid, fine = cloud(m, 1.1, 305, 10), cloud(m, .7, 306, 50)
    da, ia, ta = cells(m, tile, 290, 301)
    db, ib, tb = cells(m, tile, 1600, 307)
    little = smooth(.44, .52, cloud(m, 1.3, 309, 4)) > .5
    gap = np.where(little, db[..., 1] - db[..., 0], da[..., 1] - da[..., 0])
    w = np.where(little, .030, .075)
    a = np.where(little[..., None], tb[ib], ta[ia])
    lump = smooth(0, 1, gap / w)
    h = w * .6 * np.sqrt(lump) + .012 * a[..., 0] + .004 * (mid - .5) + .0012 * (fine - .5)
    ash = smooth(.22, .62, .55 * mid + .45 * a[..., 2]) * smooth(.12, .6, lump)
    # the heat, once for the whole pit
    c = n // 4
    x = ((np.arange(c) + .5) / c * wide + wide / 2) % wide - wide / 2
    X, Y = np.meshgrid(x, x)
    r = np.hypot(X, Y)
    big, sub, rag = cloud(c, 1.6, 310, 2, 9), cloud(c, 1.2, 311, 9, 40), cloud(c, 1.0, 312, 40)
    # three slow warm fields of different size round the post, so that from the Round the whole bed is alive and not one island in it
    lean = np.full_like(r, -.15)
    for g, d, broad, more in WARM:
        far = np.hypot(X - d * math.sin(math.radians(g)) + 2.2 * (sub - .5), Y - d * math.cos(math.radians(g)) + 2.2 * (rag - .5))
        lean = np.maximum(lean, -.15 + more * np.exp(-(far / broad) ** 2))
    lean = lean - .10 * smooth(9.6, 10.9, r)
    field = smooth(.54, .92, .50 * big + .30 * sub + .12 * rag + .06 + lean)
    # the crust breaks in plates of a metre or so; the heat below shows only in the joints between lumps along their edges
    lines = np.zeros((c, c), np.float32)
    for seed, count, broad in ((313, 330, .085), (314, 1500, .05)):
        q = np.random.default_rng(seed).random((count, 2)) * wide
        wx, wy = (cloud(c, 1.3, seed + 5, 12, 90) - .5) * .5, (cloud(c, 1.3, seed + 7, 12, 90) - .5) * .5
        d = cKDTree(q, boxsize=wide).query(np.stack([(X + wx).ravel() % wide, (Y + wy).ravel() % wide], 1), k=2)[0].reshape(c, c, 2)
        lines = np.maximum(lines, smooth(broad * 1.6, broad * .3, d[..., 1] - d[..., 0]) * (1 if count < 500 else smooth(.02, .4, field)))
    lines = lines * smooth(.27, .62, .55 * cloud(c, 1.4, 315, 3, 16) + .45 * sub + .9 * lean)
    up = lambda q: np.asarray(Image.fromarray(np.pad(q, 2, mode="wrap").astype(np.float32)).resize((n + 16, n + 16), Image.BICUBIC))[8:-8, 8:-8]
    halo = gaussian_filter(lines, .055 / (wide / c), mode="wrap")
    halo = np.clip(halo * 1.5, 0, 1)
    wave = smooth(.30, .72, .7 * big + .3 * sub + .6 * lean)  # whole parts of the pit are hotter than others
    field, lines, slow, halo, wave = (np.clip(up(q), 0, 1) for q in (field, lines, sub, halo, wave))
    hot, col = np.empty((n, n), np.float32), np.empty((n, n, 3), np.float32)
    T = lambda q: np.concatenate([q] * k, 1)
    for i in range(k):
        s = np.s_[i * m:(i + 1) * m]
        f, l = field[s], lines[s]
        heat = np.clip(f + .50 * f * (T(a[..., 1]) - .72), 0, 1)
        face = .30 * heat ** 2.2 * (.25 + .75 * T(mid)) * (1 - .55 * T(lump))
        deep = smooth(.30, 0, T(gap / w)) * smooth(.05, .75, heat + .2 * (T(mid) - .5)) * (.25 + .75 * T(mid))
        thin = l * smooth(.55, .05, T(gap / w)) * (.30 + .70 * T(mid)) * .95
        far = smooth(.12, 0, T(gap / w)) * (.10 * smooth(.55, .85, slow[s]) + .34 * wave[s])  # a last red deep down, more of it in the hotter parts
        core = np.clip(np.maximum.reduce([2.2 * face, deep, thin]), 0, 1)
        edge = np.maximum(halo[s] * (.55 + .45 * T(mid)) * (1 - .45 * T(lump)), .55 * f ** .7 * (.6 + .4 * T(mid)) * (1 - .35 * T(lump)))  # the crust beside a crack is still dull red
        hot[s] = np.clip(np.maximum.reduce([core ** .8, .62 * edge, far]) * (.62 + .50 * wave[s]), 0, 1)
        cold = T(ash) * (1 - smooth(.06, .30, hot[s]))
        col[s] = mix(V(.020, .019, .019), V(.20, .194, .19), cold * (.30 + .70 * slow[s]) * (1 - .55 * wave[s])) * (.7 + .6 * T(fine))[..., None]
    disc = (np.hypot(*np.meshgrid(*[((np.arange(n) + .5) / n * wide + wide / 2) % wide - wide / 2] * 2)) < 10.9)
    red, heat = hot ** 1.4, smooth(.46, 1.0, hot)
    mean = float(red[disc].mean()), float(heat[disc].mean())
    print("bed: mean red and heat", np.round(mean, 4))
    if np.abs(np.array(mean) / MELT - 1).max() > .05:
        raise SystemExit(f"the melt has changed, set MELT to {np.round(mean, 4)}: the lamp over it is reckoned from it")
    sl = np.tile(slope(wrap(h, 1), tile / m), (k, k, 1))
    save(ME, "bed", col, .96, 0, sl, wide, t, glow=(red, V(*RED)))
    # the yellow of the hottest places lies over it and is added; where only a cut-out can be drawn, a fine grain does it, as with the flames
    small = heat.reshape(n // 2, 2, n // 2, 2).mean((1, 3))
    grain = np.random.default_rng(316).random((n // 2, n // 2))
    save(ME, "heat", np.zeros((n // 2, n // 2, 3), np.float32) + V(.004, .003, .002), 1.0, 0, np.zeros((n // 2, n // 2, 2), np.float32), wide, t, glow=(small, V(*HEAT)), cut=(grain < small).astype(np.float32), blend="add")
    # only the glow needs every point; the rest is halved
    for f in ("colour", "rough", "normal"):
        p = ROOMS / ME / f"bed-{f}.png"
        Image.open(p).reduce(2).save(p, compress_level=2)


def flames(t, n=1024):
    """What stands in the mouth of a fire: coals below, flame over them, orange to yellow, white in one spot only, soot above. One picture for one mouth, not a tile."""
    y, x = np.meshgrid((np.arange(n) + .5) / n, (np.arange(n) + .5) / n, indexing="ij")
    hc, cc, _ = coals(n, 1.0, 200, 46, 260, warm=.22)
    mid, big = cloud(n, 1.2, 204, 4), cloud(n, 1.5, 205, 2)
    # noise pulled long upwards: tongues, leaning on a slow wave
    f = np.fft.fftfreq(n) * n

    def streak(seed, k, lo):
        r = np.hypot(f[:, None] * k, np.fft.rfftfreq(n)[None] * n)
        w = np.where(r >= lo, 1 / np.maximum(r, 1) ** 2.1, 0)
        g = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(seed).standard_normal((n, n))) * w, (n, n))
        a, b = np.percentile(g, [1, 99])
        return np.clip((g - a) / (b - a), 0, 1)
    lean = (.035 * np.sin(y[:, 0] * 9) * y[:, 0] * n).astype(int)
    tongue = np.stack([np.roll(q, k) for q, k in zip(streak(206, 2.6, 3), lean)])
    lick = np.stack([np.roll(q, k) for q, k in zip(streak(207, 4.0, 9), lean)])
    bed = .27 + .08 * (big - .5) - .25 * (x - .5) ** 2 + .03 * (mid - .5)
    coal = smooth(bed + .015, bed - .015, y)
    up_ = (y - bed) / (.18 + .52 * tongue * (1 - 2.2 * (x - .5) ** 2))
    fl = smooth(1.0, .15, up_) * smooth(-.10, .10, y - bed) * (.25 + .75 * lick)
    core = np.exp(-(((x - .46) / .10) ** 2 + ((y - bed - .05) / .06) ** 2))
    hot = np.clip(hc * coal * .55 + fl * .50 * (1 - .8 * coal) + .40 * core * (.5 + .5 * lick) + .006, 0, 1)
    dark = mix(V(.012, .010, .009), V(.004, .004, .004), smooth(.2, .9, y))
    save(ME, "flames", mix(dark, cc * .6, coal), 1.0, 0, np.zeros((n, n, 2), np.float32), MOUTH, t, glow=(hot ** 1.25, V(1.0, .33, .05) * 5))


def licks(t, n=1024):
    """Four single tongues of flame side by side, cut out along their own ragged edge; they stand between the things in a fire."""
    y, x = np.meshgrid((np.arange(n) + .5) / n, (np.arange(n) + .5) / n, indexing="ij")
    rng = np.random.default_rng(231)
    k = np.minimum((x * 4).astype(int), 3)
    u = x * 4 - k - .5
    f = np.fft.fftfreq(n) * n
    r = np.hypot(f[:, None] * 3.4, np.fft.rfftfreq(n)[None] * n)
    g = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((n, n))) * np.where(r >= 10, 1 / np.maximum(r, 1) ** 1.9, 0), (n, n))
    a, b = np.percentile(g, [1, 99])
    g = np.clip((g - a) / (b - a), 0, 1)
    ph, tall = rng.uniform(0, 6.28, 4)[k], np.array([.95, .74, .86, .62])[k]
    v = y / tall
    mid = .10 * np.sin(v * 4.2 + ph) * v + .05 * np.sin(v * 9 + 2 * ph) * v
    wide = .34 * np.sqrt(np.clip(v * 7, 0, 1)) * np.clip(1 - v, 0, 1) ** .8
    e = 1 - np.abs(u - mid) / np.maximum(wide, 1e-3) + .9 * (g - .5)
    e = np.where(v < 1, e, -1) - smooth(.42, .5, np.abs(u)) * 2
    glow = np.clip(smooth(0, 1.15, e) * (.35 + .65 * g) * (1.08 - .70 * v), 0, 1)
    # flame is no sheet: it lets through what stands behind it. In the engine it is added to the picture ("blend"); where only a cut-out can be drawn, a fine grain does it
    see = np.clip(1.25 * glow ** .8, 0, .88) > np.random.default_rng(232).random((n, n))
    save(ME, "licks", np.zeros((n, n, 3), np.float32) + V(.004, .003, .002), 1.0, 0, np.zeros((n, n, 2), np.float32), LICK, t, glow=(glow, V(1.0, .31, .035) * 3.2), cut=see.astype(np.float32), blend="add")


def lining(t, n=2048, tile=2.4):
    """Riveted plates of the round lining over the pit, black with the smoke of the fire below: seams, rivets, runs of soot and rust."""
    px = tile / n
    X, Y = np.meshgrid((np.arange(n) + .5) * px, (np.arange(n) + .5) * px)
    big, mid, fine = cloud(n, 1.6, 241), cloud(n, 1.2, 242, 6), cloud(n, .7, 243, 40)
    row = (Y // 1.2).astype(int)
    U = (X + .6 * row) % 1.2
    W = Y % 1.2
    dome = np.zeros((n, n), np.float32)
    lap = np.zeros((n, n), np.float32)
    for q, o in ((U, W), (W, U)):
        for at in (.045, .115):
            d = np.hypot(q - at, (o + .05) % .10 - .05)
            dome = np.maximum(dome, np.sqrt(np.maximum(0, 1 - (d / .014) ** 2)) * .009)
        lap += smooth(.158, .154, q) * .006
    h = lap + dome + .0010 * (mid - .5) + .0005 * (fine - .5)
    f = np.fft.fftfreq(n) * n
    r = np.hypot(f[:, None] * 6, np.fft.rfftfreq(n)[None] * n)
    run = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(244).standard_normal((n, n))) * np.where(r >= 5, 1 / np.maximum(r, 1) ** 1.6, 0), (n, n))
    a, b = np.percentile(run, [1, 99])
    run = np.clip((run - a) / (b - a), 0, 1)
    rust = smooth(.62, .92, .5 * run + .5 * mid) * .55
    soot = np.clip(.35 + .9 * (big - .4) + .35 * (run - .5), 0, .95)
    col = mix(V(.085, .083, .084), lin(92, 56, 38), rust) * (.8 + .4 * fine)[..., None]
    col = mix(col, V(.013, .012, .012), soot)
    save(ME, "lining", col, np.clip(.50 + .3 * soot + .15 * rust, .3, .95), np.clip(.8 - .8 * soot - rust, 0, 1), slope(wrap(h, .8), px), tile, t)


def molten(t, n=1024, tile=1.2):
    """Metal in a runner: bright skin, darker rafts of dross drifting on it."""
    px = tile / n
    d, i, tag = cells(n, tile, 90, 111)
    gap = d[..., 1] - d[..., 0]
    mid, fine, big = cloud(n, 1.3, 112, 3), cloud(n, .9, 113, 25), cloud(n, 1.6, 114, 2)
    raft = smooth(.004, .034, gap) * (tag[i][..., 0] > .52) * smooth(.3, .5, mid)
    g = .74 + .26 * mid - .10 * fine
    g = g * (1 - raft * (.72 + .2 * fine))
    h = .006 * raft + .002 * (mid - .5)
    save(ME, "molten", mix(V(.030, .018, .010), V(.022, .019, .018), raft), .30 + .5 * raft, 0, slope(wrap(h, 1), px), tile, t, glow=(np.clip(g, 0, 1) ** 1.6, V(1.0, .27, .030) * 1.35))


def tapmelt(t, w=256, n=768, wide=.40, long=1.2):
    """The metal fresh from the hole: whitest in the middle, where it runs fastest, orange to the clay; the thin crusts drift only along its edges."""
    u, y = np.meshgrid((np.arange(w) + .5) / w * 2 - 1, (np.arange(n) + .5) / n, indexing="xy")
    turn = 2 * np.pi * y
    wind = .10 * np.sin(turn + 1) + .05 * np.sin(3 * turn + 2)
    off = np.abs(u - wind * (1 - u ** 2))
    thread = .5 + .5 * np.sin(2 * np.pi * (4.5 * u + .55 * np.sin(turn + 2 * u) + .18 * np.sin(4 * turn)))  # it is drawn out along the run
    soft, crumbled = cloud(n, 1.3, 591, 4)[:, :w], cloud(n, 1.2, 593, 16)[:, :w]
    fade = np.clip((1 - np.abs(u)) / .02, 0, 1)
    g = 1 - .60 * smooth(.25, 1.0, off) - .10 * thread * smooth(.1, .6, off) - .08 * soft
    rng = np.random.default_rng(592)
    c = np.zeros((n, w))
    X, Y = (u + 1) / 2 * wide, y * long
    for i in range(46):  # crusts: drawn out along the run, the larger the nearer to the clay, with a glowing rim
        s = rng.choice([-1, 1])
        e = rng.uniform(.66, 1.02)
        x0, y0 = (s * e + 1) / 2 * wide, rng.uniform(0, long)
        a, b = rng.uniform(.006, .020) * (.4 + e), rng.uniform(.018, .060)
        dy = (Y - y0 + long / 2) % long - long / 2
        r = np.sqrt(((X - x0 + .12 * s * dy) / a) ** 2 + (dy / b) ** 2) + .5 * (soft - .5) + 1.1 * (crumbled - .5) + .25 * np.sin(60 * dy + i)
        c = np.maximum(c, smooth(1.10, .55, r) * rng.uniform(.55, .95))
    g = g * (1 - c * .88)
    h = .0035 * c + .0012 * thread
    save(ME, "tapmelt", mix(V(.020, .013, .009), V(.020, .017, .016), c), .45 + .4 * c, 0, slope(gaussian_filter(h, .8, mode=("wrap", "nearest")), wide / w, long / n), (wide, long), t, glow=(np.clip(g, 0, 1) ** 2.0, V(1.0, .42, .085) * 3.0))


def pour(t, n=256, tile=(.10, .1885)):
    """The falling stream: bronze ready for casting shines yellow by itself, a little darker where a skin of oxide is drawn out into threads."""
    y, x = np.meshgrid(np.arange(n) / n, np.arange(n) / n, indexing="ij")
    bend = .05 * np.sin(2 * np.pi * y + 1) + .02 * np.sin(6 * np.pi * y)
    a = .5 + .5 * np.sin(2 * np.pi * (5 * (x + bend)) + 1.4 * np.sin(2 * np.pi * (2 * x + y)))
    b = .5 + .5 * np.sin(2 * np.pi * (11 * (x + bend) + y) + 2)
    g = 1 - .50 * a ** 3 - .20 * b ** 2
    save(ME, "pour", V(.010, .008, .007), .6, 0, slope(.0004 * wrap(g, 2), tile[0] / n, tile[1] / n), tile, t, glow=(np.clip(g, 0, 1), V(1.0, .50, .022) * 4.6))


def pouredge(t, name="pouredge", colour=(.30, .030, .0009), round_=.20, n=256):
    """The rim of the stream, yellow and outside orange. It is added to the picture; where only a cut-out can be drawn, a fine grain does it."""
    y, x = np.meshgrid(np.arange(n) / n, np.arange(n) / n, indexing="ij")
    g = .62 + .20 * np.sin(2 * np.pi * (3 * x + .12 * np.sin(2 * np.pi * y))) + .12 * np.sin(2 * np.pi * (7 * x + y) + 1)
    grain = np.random.default_rng(77).random((n, n))
    save(ME, name, V(.004, .003, .002), 1.0, 0, np.zeros((n, n, 2), np.float32), (round_, .1885), t, glow=(np.clip(g, 0, 1), V(*colour)), cut=(grain < .55).astype(np.float32), blend="add")


def gridfar(t, n=256, tile=.4):
    """The channel under its bars, from afar: four bars and the metal between them. The bars take more than their width, as one sees their flanks too."""
    y, x = np.meshgrid((np.arange(n) + .5) / n, (np.arange(n) + .5) / n, indexing="ij")
    bar = smooth(.27, .33, np.abs((x * 4) % 1 - .5))  # they stand at 0, 1, 2, 3
    mid, fine = cloud(n, 1.3, 118, 2), cloud(n, .9, 119, 20)
    g = (.70 + .30 * mid - .10 * fine) * (1 - .6 * smooth(.62, .78, mid)) * (1 - bar)
    save(ME, "gridfar", mix(V(.12, .06, .03), V(.05, .046, .044) * (.8 + .4 * fine)[..., None], bar), .62, 0, np.zeros((n, n, 2), np.float32), tile, t, glow=(np.clip(g, 0, 1) ** 1.6, V(1.0, .25, .024) * .9))


def charcoal(t, name="charcoal", lit=.8, n=512, tile=.6):
    px = tile / n
    mid, fine = cloud(n, 1.1, 121, 3), cloud(n, .6, 122, 20)
    g = np.abs(np.sin(np.arange(n) / n * 2 * np.pi * 34 + 0))[None] * .5
    h = .003 * mid + .0008 * fine + .0008 * g
    ash = smooth(.55, .85, mid)
    glow = smooth(.80, .97, cloud(n, 1.3, 123, 3)) * (1 - ash) * lit
    save(ME, name, mix(V(.012, .0115, .012), V(.22, .21, .20), ash * .4), .62 + .25 * ash, 0, slope(wrap(h, .7), px), tile, t, glow=(glow, V(1.0, .20, .012) * 1.1) if lit else None)


def livecoal(t, n=512, tile=.6):
    """Coal in a blown forge fire: dark, with broad heat in it. Its own glow must be what one sees, so that a blow of the bellows shows; pale ash would only show the lamp above it."""
    px = tile / n
    mid, fine, wide = cloud(n, 1.1, 121, 3), cloud(n, .6, 122, 20), cloud(n, 1.3, 124, 3)
    hot = (.06 + .94 * smooth(.22, .92, wide) ** 1.6) * (.45 + .55 * fine) * (.6 + .4 * mid)
    save(ME, "livecoal", mix(V(.010, .0095, .010), V(.055, .050, .048), smooth(.7, .95, mid)), .80, 0, slope(wrap(.003 * mid + .0008 * fine, .7), px), tile, t, glow=(hot, V(1.0, .21, .010) * .40))


def slag(t, n=512, tile=.8):
    px = tile / n
    d, i, tag = cells(n, tile, 60, 131)
    mid, fine = cloud(n, 1.2, 132, 4), cloud(n, .7, 133, 30)
    hole = smooth(.035, .015, d[..., 0]) * (tag[i][..., 0] > .55)
    h = .006 * mid - .008 * hole + .0006 * fine
    col = mix(V(.020, .021, .026), lin(74, 66, 62), mid) + (tag[i][..., 1:2] * V(.012, .018, .030))
    save(ME, "slag", col * (1 - .6 * hole)[..., None], .22 + .45 * mid, .05, slope(wrap(h, .8), px), tile, t)


def wood(t, name, a, b, n=1024, tile=1.0, seed=141, burn=.3):
    """Planks along v... grain runs along u; joints every 14 cm."""
    px = tile / n
    rng = np.random.default_rng(seed)
    y = (np.arange(n) + .5) * px
    k = np.floor(y / (tile / 7)).astype(int)
    off = rng.integers(0, n, 7)[k]
    g = gaussian_filter(rng.standard_normal((n, n)), (1.6, 90), mode="wrap")
    g2 = gaussian_filter(rng.standard_normal((n, n)), (6, 160), mode="wrap")
    g, g2 = g / g.std(), g2 / g2.std()
    r = np.arange(n)
    take = lambda q: np.stack([np.roll(q[i], off[i]) for i in r])
    g, g2 = take(g), take(g2)
    v = y % (tile / 7)
    gap = smooth(.0035, .001, np.minimum(v, tile / 7 - v))[:, None]
    big = cloud(n, 1.5, seed + 3)
    tone = rng.random(7)[k][:, None]
    crack = take(gaussian_filter(rng.standard_normal((n, n)), (1.1, 55), mode="wrap"))
    crack = smooth(2.3, 3.1, crack / crack.std()) * smooth(.35, .65, cloud(n, 1.3, seed + 4, 3))  # it splits along the grain as it dries
    fine = cloud(n, .7, seed + 5, 30)
    m = np.clip(.5 + .13 * g + .2 * g2 + .35 * (tone - .5), 0, 1)
    col = mix(lin(*a), lin(*b), m)
    soot = np.clip(smooth(.45, .95, .8 * big + .2 * fine) * burn * 2, 0, .9)
    col = mix(col, V(.012, .010, .009), soot)
    col = col * ((1 - .85 * gap) * (1 - .8 * crack) * (.84 + .32 * fine))[..., None]
    h = .0007 * g + .0005 * g2 - .004 * gap - .0035 * crack + .0003 * (fine - .5)
    save(ME, name, col, np.clip(.72 + .05 * g - .08 * m + .12 * soot, .4, .95), 0, slope(wrap(h, 1.6), px), tile, t)


def metalware(t, name, metal, old, rough=(.20, .24), blows=.6, tile=.6, n=1024, across=26, seed=161, age=(.45, .95)):
    px = tile / n
    sx, sy, h = dents(n, across, tile, .30, seed)
    mid, fine, big = cloud(n, 1.2, seed + 1, 3), cloud(n, .8, seed + 2, 30), cloud(n, 1.6, seed + 4)
    m = smooth(*age, .6 * big + .4 * mid)
    c = V(*(F0[metal] if isinstance(metal, str) else metal))
    save(ME, name, mix(c * (.82 + .18 * fine)[..., None], V(*old), m), rough[0] + rough[1] * m + .06 * fine, 1 - .25 * m, np.stack([sx, sy], -1) * blows + slope(wrap(.00012 * fine, .7), px), tile, t)


def plain(t, name, col, rough, n=512, tile=.6, seed=181, deep=.002, metal=0, dark=.5):
    px = tile / n
    mid, fine = cloud(n, 1.2, seed, 3), cloud(n, .7, seed + 1, 24)
    save(ME, name, lin(*col) * (dark + (1.5 - dark) * (.7 * mid + .3 * fine))[..., None], np.clip(rough + .16 * (mid - .5), .05, .97), metal, slope(wrap(deep * (.7 * mid + .3 * fine), .8), px), tile, t)


def castgold(t, n=2048, tile=1.2):
    """Bronze as clay leaves it: the fine grain of the mould, a few pits and beads, brown and dull where it lies deep, golden where hands and files have been. The larger unevenness is in the shape itself (tree.skinned)."""
    px = tile / n
    big, mid, fine, grain = cloud(n, 1.7, 441, 2, 40), cloud(n, 1.2, 442, 7, 34), cloud(n, .4, 443, 150, 420), cloud(n, 0, 444, 420)
    d, i, tag = cells(n, tile, 900, 445)
    size = .0010 + .0042 * tag[i][..., 0] ** 5
    dome = np.sqrt(np.maximum(0, 1 - (d[..., 0] / size) ** 2)) * size
    sign = np.where(tag[i][..., 1] > .62, .5, -.8) * (tag[i][..., 2] > .77)
    h = .0016 * mid + .000075 * (fine - .5) + .000030 * (grain - .5) + gaussian_filter(.45 * dome * sign, 1.2, mode="wrap")
    # cold laps: the metal stopped, froze at its edge, and the next came over it; tongues with a round lower edge, in patches
    Y, X = np.meshgrid((np.arange(n) + .5) / n, (np.arange(n) + .5) / n, indexing="ij")
    for k, (many, much, edge) in enumerate(((5, .0016, .075), (8, .0009, .09))):
        side = .16 * (cloud(n, 1.8, 449 + k, 1, 4) - .5)
        s = (many * Y + 1.1 * (cloud(n, 2.0, 460 + k, 1, 3) - .5) + .34 * np.abs(np.sin(np.pi * (4 + 3 * k) * (X + side))) + .05 * mid) % 1
        here = smooth(.42, .72, cloud(n, 1.8, 452 + k, 2, 6))
        h = h + much * here * s ** 1.6 * smooth(1, 1 - edge, s)
    # runs: a little metal that ran down and stopped as a drop
    rng = np.random.default_rng(454)
    for _ in range(7):
        x0, y0, long, w = rng.random(), rng.random(), rng.uniform(.10, .28), rng.uniform(.0045, .0085)
        u = ((X - x0 - .010 * np.sin(2 * np.pi * (2 * Y + x0)) - .003 * np.sin(2 * np.pi * (7 * Y + 3 * x0)) + .5) % 1 - .5) * tile
        v = ((Y - y0) % 1) * tile  # 0 at the drop
        fat = w * (1 + .7 * np.exp(-((v - .012) / .014) ** 2))
        body = np.sqrt(np.clip(1 - (u / fat) ** 2, 0, 1)) * np.sqrt(np.clip(v / .010, 0, 1)) * np.clip((long - v) / (.5 * long), 0, 1)
        h = h + .0015 * gaussian_filter(body * (.75 + .5 * mid), 3, mode="wrap")
    tone = .34 * mid + .26 * big + .40 * cloud(n, 1.45, 448, 3)  # the skin follows the relief, but not to the letter
    deep = smooth(.60, .18, tone)  # 1 in the hollows
    rub = smooth(.42, .82, tone)  # 1 where it stands out
    pit = gaussian_filter(((dome > 0) * (sign < 0)).astype(float), 1.6, mode="wrap")
    col = mix(V(.62, .345, .125), V(.88, .575, .240), rub)
    col = mix(col, V(.190, .085, .034), .85 * deep)
    col = mix(col, V(.040, .024, .014), np.clip(.38 * pit + .30 * deep * smooth(.6, .9, fine), 0, 1))
    save(ME, "castgold", col, np.clip(.31 - .10 * rub + .20 * deep + .07 * (fine - .5) + .25 * pit, .17, .8), 1 - .35 * np.clip(deep * .6 + pit, 0, 1), slope(wrap(h, .5), px), tile, t)


def beaten(t, n=1024, tile=.36):
    """Copper under the planishing hammer: small flat faces beside and over each other, each struck once; fire has left brown and a little violet, hands have rubbed the edges bright."""
    px = tile / n
    big, mid, fine = cloud(n, 1.7, 571, 2, 12), cloud(n, 1.1, 572, 8, 50), cloud(n, .3, 573, 130)
    d, i, tag = cells(n, tile, 760, 574)
    size = tile / math.sqrt(760)
    a = tag[i][..., 0] * 2 * np.pi
    edge = smooth(0, .30 * size, d[..., 1] - d[..., 0])  # 0 on the ridge between two blows
    h = .00010 * (d[..., 0] / size) ** 2 + .000006 * (fine - .5) + .00012 * mid
    tone = .55 * big + .30 * mid + .15 * tag[i][..., 1]
    fire = smooth(.56, .34, tone)
    col = mix(V(.72, .315, .170), V(.88, .470, .290), (1 - edge) * .7 + .3 * tag[i][..., 2])
    col = mix(col, V(.235, .090, .060), .80 * fire)
    col = mix(col, V(.30, .11, .13), .35 * smooth(.62, .80, tone))
    save(ME, "beaten", col * (.94 + .12 * fine)[..., None], np.clip(.27 + .22 * fire + .05 * tag[i][..., 1] + .05 * (fine - .5), .2, .7), 1 - .25 * fire, slope(wrap(h, .5), px), tile, t)


def filed(t, n=1024, tile=.24):
    """Bronze under the file: short strokes in bundles, each bundle its own way, brown again in the hollows and worn bright on what stands out."""
    px = tile / n
    big, mid, fine = cloud(n, 1.6, 541, 2, 14), cloud(n, 1.1, 542, 9, 60), cloud(n, .3, 543, 120)
    d, i, tag = cells(n, tile, 60, 544)
    x = (np.arange(n) + .5) / n * tile
    X, Y = np.meshgrid(x, x)
    h, all_ = np.zeros((n, n)), np.random.default_rng(545)
    for k in range(4):  # four ways the hand held it
        a = (.35, .95, 2.3, 1.6)[k]
        across = X * np.cos(a) + Y * np.sin(a) + .00012 * mid
        line = np.interp((across * 5200) % 4096, np.arange(4096), gaussian_filter(all_.standard_normal(4096), 1.4, mode="wrap") * 1.6)
        h = np.where((tag[i][..., 0] * 4).astype(int) == k, line, h)
    much = smooth(.25, .7, big) * (.35 + .65 * tag[i][..., 1])
    h = gaussian_filter(.000035 * h * much, .6, mode="wrap") + .00045 * mid
    deep = smooth(.55, .20, .6 * big + .4 * mid)
    col = mix(V(.52, .290, .110), V(.80, .520, .215), .8 * much)
    col = mix(col, V(.150, .070, .030), .85 * deep)
    save(ME, "filed", col * (.92 + .16 * fine)[..., None], np.clip(.40 + .16 * deep - .06 * much + .06 * fine, .28, .7), 1 - .3 * deep, slope(wrap(h, .5), px), tile, t)


def seatcut(t, n=512, tile=.12):
    """The seat under a work: rubbed smooth long ago and dark with age, without strokes, so that it stays quiet."""
    px = tile / n
    deep, fine = cloud(n, 1.5, 455, 3), cloud(n, .4, 456, 40)
    save(ME, "seatcut", mix(V(.058, .040, .028), V(.100, .062, .038), deep) * (.9 + .2 * fine)[..., None], np.clip(.40 + .16 * (1 - deep) + .06 * fine, .3, .7), .9, slope(wrap(.00025 * deep + .000015 * fine, .2), px), tile, t)


def clayrim(t):
    """Clay of a mould where its halves parted: one grey-buff lump, here and there burnt pinkish, smoked towards the hollow and black over its edge; chips show the coarser inside."""
    from tree import LIP, RIM, WIDE
    w, hh, long = 384, 2048, .768
    x, y = (np.arange(w) + .5) / w * RIM, (np.arange(hh) + .5) / hh * long
    X, Y = np.meshgrid(x, y)

    def soft(a, b, seed):
        q = gaussian_filter(np.random.default_rng(seed).standard_normal((hh, w)), (a / long * hh, b / RIM * w), mode=("wrap", "nearest"))
        return q / q.std()
    wide, mid, fine = soft(.022, .010, 471), soft(.0045, .0035, 472), soft(.0008, .0008, 473)
    u = X - LIP + .006 * wide + .002 * mid  # 0 at the outer edge, WIDE at the inner
    col = mix(V(*lin(118, 104, 88)), V(*lin(92, 78, 65)), np.clip(.5 + .28 * mid, 0, 1))
    col = mix(col, V(*lin(112, 78, 60)), .75 * smooth(.35, 1.5, soft(.045, .030, 475)))
    col = mix(col, V(*lin(52, 45, 40)), .85 * smooth(.35 * WIDE, .95 * WIDE, u))
    col = mix(col, V(*lin(17, 14, 14)), smooth(.90 * WIDE, 1.10 * WIDE, u))
    coarse = 1 - smooth(.60 * WIDE, 1.0 * WIDE, u)
    h = .00055 * mid + .00012 * fine * (.4 + coarse)
    rng = np.random.default_rng(474)
    dark = np.zeros((hh, w))
    for k in range(520):  # grit and the holes of straw
        cx, cy = rng.uniform(0, .110), rng.uniform(0, long)
        if rng.random() > 1 - cx / .125:
            continue
        straw = rng.random() < .16
        a, b, g = (rng.uniform(.0025, .0075), rng.uniform(.0006, .0014), rng.uniform(0, 3.14)) if straw else (rng.uniform(.0008, .0026),) * 2 + (0,)
        i0, i1 = int((cy - a) / long * hh) - 1, int((cy + a) / long * hh) + 2
        rows = np.arange(i0, i1)
        dx, dy = np.meshgrid(x - cx, (rows + .5) / hh * long - cy)
        q = np.clip(1 - ((dx * math.cos(g) + dy * math.sin(g)) / a) ** 2 - ((dy * math.cos(g) - dx * math.sin(g)) / b) ** 2, 0, 1)
        rows = rows % hh
        if straw:
            h[rows] -= .0010 * np.sqrt(q)
            dark[rows] = np.maximum(dark[rows], .6 * smooth(0, .8, q))
        else:
            h[rows] += .0007 * np.sqrt(q)
            col[rows] = mix(col[rows], V(*lin(*rng.choice([(118, 110, 98), (70, 63, 58), (100, 70, 54)]))) , .7 * smooth(0, .3, q))
    for k in range(7):  # cracks from shrinking
        cy, a, b = rng.uniform(0, long), *np.sort(rng.uniform(0, RIM, 2))
        way = cy + .006 * np.sin(x * 55 + k) + .0012 * np.sin(x * 240 + 2 * k) + .0005 * np.sin(x * 900 + k)
        dist = np.abs((Y - way + long / 2) % long - long / 2)
        c = smooth(.0006, .0001, dist) * smooth(a - .004, a + .004, X) * (1 - smooth(b - .004, b + .004, X))
        dark = np.maximum(dark, .9 * c)
        h -= .0009 * c
    col = col * (.88 + .10 * np.clip(fine, -2, 2) * .5)[..., None] * (1 - .8 * dark)[..., None]
    save(ME, "clayrim", col, np.clip(.92 - .30 * smooth(.9 * WIDE, 1.1 * WIDE, u), .5, .95), 0, slope(h, RIM / w, long / hh), (RIM, long), t)


def crumbs(w, hh, wide, high, seed):
    """Grains of burnt loam, 2 to 6 mm, closed from side to side: about -.3 to .3."""
    out = 0.0
    for size, much in ((.0030, .16), (.0012, .08)):
        a = np.random.default_rng(seed).standard_normal((hh, w))
        a = gaussian_filter(a, (size / high * hh, size / wide * w), mode=("nearest", "wrap"))
        out, seed = out + much * a / a.std(), seed + 1
    return out


def scale(w, hh, wide, high, seed, much=.42):
    """Scale on glowing bronze, closed from side to side: thin plates in two sizes, broken at sharp corners and a little lifted, some still beside each other, many fallen. Returns how much of the glow comes through, the height, and where loam clings."""
    from scipy.ndimage import distance_transform_edt
    rng = np.random.default_rng(seed)
    px = wide / w, high / hh
    X, Y = np.meshgrid((np.arange(w) + .5) * px[0], (np.arange(hh) + .5) * px[1])

    def near(count, x, y):
        q = rng.random((max(4, int(count * wide * high)), 2)) * [wide, high]
        all_ = np.concatenate([q - [wide, 0], q, q + [wide, 0]])
        i = cKDTree(all_).query(np.stack([x.ravel(), y.ravel()], 1))[1] % len(q)
        return i.reshape(x.shape), q

    def broad(size, k):  # changes over a third of a metre and more
        a = np.random.default_rng(seed + k).standard_normal((max(3, int(high / .02)), int(wide / .02)))
        a = gaussian_filter(a, size / .02, mode=("nearest", "wrap"))
        a = zoom(a, (hh / a.shape[0], w / a.shape[1]), order=1, mode="grid-wrap", grid_mode=True)[:hh, :w]
        return (a - a.mean()) / a.std()
    glow, h = np.ones((hh, w)), np.zeros((hh, w))
    loose = broad(.16, 1)
    for count, crumb, part, group, up in ((130, 9000, much, .18, .0017), (2100, 42000, .13, .07, .0009)):
        c, q = near(crumb, X, Y)  # scale breaks along small straight lines
        p, _ = near(count, q[:, 0], q[:, 1])
        tag = rng.random((p.max() + 1, 5))
        keep = tag[p, 0] < part + group * loose[np.minimum((q[:, 1] / px[1]).astype(int), hh - 1), np.minimum((q[:, 0] / px[0]).astype(int), w - 1)]
        label, there = p[c], keep[c]
        edge = np.zeros((hh, w), bool)
        for ax in (0, 1):
            n = np.roll(label, 1, ax) != label
            n |= np.roll(there, 1, ax) != there
            if ax == 0:
                n[0] = False
            edge |= n
        wrap_ = 24
        E = np.concatenate([edge[:, -wrap_:], edge, edge[:, :wrap_]], 1)
        d, (iy, ix) = distance_transform_edt(~E, sampling=px[::-1], return_indices=True)
        d, iy, ix = (v[:, wrap_:-wrap_] for v in (d, iy, ix))
        ix = ix - wrap_
        a = tag[label, 1] * 2 * np.pi  # the side on which the plate has come loose
        side = ((X - ix * px[0]) * np.cos(a) + (Y - iy * px[1]) * np.sin(a)) / np.maximum(d, 1e-6)  # 1 at that side, inside the plate
        lifted = np.clip(side, 0, 1)
        far = min(.030, .35 / math.sqrt(count))
        body = (.26 + .52 * tag[label, 2] ** 1.3) * (1 - .30 * lifted * np.exp(-d / (.35 * far)))
        gap = .0007 + .0009 * tag[label, 3]
        inside = there & (d > gap)
        glow = np.where(inside, np.minimum(glow, 1) * body if count > 1000 else body, glow)
        glow = np.where(there & ~inside, np.maximum(glow, .8) * (1.05 + .75 * lifted), glow)
        h = h + inside * up * (.45 + .55 * tag[label, 4] + 1.0 * lifted * np.exp(-d / far))
    # what lies between and on the plates is no even paint: a first thin film in small flakes, grains that stick, pores of it already gone
    film, small = [near(n, X, Y)[0] for n in (26000, 90000)]
    lot = rng.random((2, 1 + max(film.max(), small.max())))
    thick = np.clip(.5 + .5 * broad(.07, 6), 0, 1)
    skin = 1 - .34 * lot[0][film] * thick - .16 * lot[1][small]
    speck = crumbs(w, hh, wide, high, seed + 8)
    skin = skin * (1 - .55 * smooth(.24, .34, speck)) * (1 + .30 * smooth(.20, .32, -speck) * (glow < .8)) * (1 + .22 * speck)
    glow, h = glow * skin, h + .00012 * lot[0][film] * thick + .0011 * smooth(.24, .34, speck)
    return glow, h, broad(.05, 2) * .75 + broad(.025, 3) * .45 + broad(.16, 4) * .4 + crumbs(w, hh, wide, high, seed + 5)


def hotbell(t):
    """The bell freed from its mould while it still glows. All its light is its own: at 800 degrees, where the metal is thick, orange red; at 700, in the thin edge and the waist, dull cherry; the crown is nearly black. The change goes over metres. On it lie plates of scale, cooler and darker, with a brighter line where one has lifted; loam that still clings is black against it. The frieze of leaves is seen by its heat: what stands out has cooled, the hollows are hotter."""
    from tree import bell_line, hot_bands
    parts = hot_bands(bell_line()[0])
    whole, below = sum(p[3] for p in parts), 0.0
    heat = lambda v: np.interp(v, [0, .012, .05, .13, .22, .34, .48, .60, .70, .78, .85, .91, 1], [.11, .27, .60, .62, .46, .27, .15, .16, .26, .27, .12, .04, .02])
    hue = (.092, .070, .066, .040)  # how much green to the red: orange where it is hottest
    for k, (_, _, mid, high) in enumerate(parts):
        times = max(1, round(2 * math.pi * mid / 1.9))
        wide = 2 * math.pi * mid / times
        w = 2048
        hh = max(256, int(round(w * high / wide / 64)) * 64)
        y, x = (np.arange(hh) + .5) / hh * high, (np.arange(w) + .5) / w * wide
        X, Y = np.meshgrid(x, y)
        glow, h, clings = scale(w, hh, wide, high, 460 + 10 * k)
        g = heat((below + Y) / whole) * (1 + .20 * np.sin(2 * np.pi * X / wide + 2.1 * (below + Y) + k))
        if k in (1, 2):  # the frieze, between this part's lower ring and the row of points above it
            n = max(6, int(round(wide / .098)))
            u = (X / wide * n) % 1 - .5
            v = (Y - .052) / .125
            leaf = lambda u, v, b: smooth(0, .07, b * np.sin(np.pi * np.clip(v, 0, 1)) ** .75 * (1.15 - .75 * np.clip(v, 0, 1)) - np.abs(u))
            rel = leaf(u, v, .50) - .75 * leaf(u, (v - .10) / .74, .34) + .75 * leaf(u, (v - .16) / .55, .13)
            rel = np.maximum(rel, .7 * leaf((u + 1) % 1 - .5, (v - .30) / .62, .20) * (np.abs(u) > .25)) * ((v > 0) & (v < 1))
            rel = gaussian_filter(rel, .8, mode=("nearest", "wrap"))
            near = gaussian_filter(rel, 7, mode=("nearest", "wrap"))
            g = g * (1.12 - .62 * np.clip(rel, 0, 1) + .55 * np.clip(near - rel, 0, 1))
            h = h + .0026 * rel
        clay = smooth(1.62, 1.72, clings + (.15 if k == 0 else 0))
        h = h + clay * (.0026 + .0020 * crumbs(w, hh, wide, high, 520 + k))
        g = g * glow * (1 - clay)
        col = V(.0125, .0095, .0080) * np.where(glow < .8, 1.25, .8)[..., None]
        col = mix(col, V(.020, .016, .013), clay)
        save(ME, f"hotbell{k}", col, np.full((hh, w), .93), 0, slope(h, wide / w, high / hh), (wide, high), t, glow=(np.clip(g, 0, 1), V(1, hue[k], .06 * hue[k]) * .66))
        below += high
    n, tile = 512, .4
    glow, h, _ = scale(n, n, tile, tile, 560)
    save(ME, "bellring", V(.0125, .0095, .0080), np.full((n, n), .93), 0, slope(h * .5, tile / n), tile, t, glow=(np.clip(.12 * glow, 0, 1), V(1, .066, .004) * .66))


def claywarm(t, n=512):
    """The lining behind the work: black as the rest, but still warm; the glow is faint and gone before the edge."""
    from tree import WARMTH
    w, h = WARMTH["tile"]
    u, v = np.meshgrid((np.arange(n) + .5) / n * 2 - 1, (np.arange(n) + .5) / n * 2 - 1)
    mid, fine = cloud(n, 1.2, 501, 3), cloud(n, .7, 502, 24)
    g = np.clip(1 - np.sqrt((u / .72) ** 2 + ((v + .16) / .75) ** 2), 0, 1) ** 1.3 * (.75 + .5 * mid)
    save(ME, "claywarm", lin(13, 11, 11) * (.8 + .7 * mid)[..., None], .86 + .10 * (mid - .5), 0, slope(wrap(.0004 * (.7 * mid + .3 * fine), .8), w / n, h / n), (w, h), t, glow=(np.clip(g, 0, 1), V(1.0, .36, .10) * .14))


def leather(t, n=1024, tile=.6):
    """Oiled hide of a bellows: creased across the folds, rubbed pale on the creases, soot in the hollows."""
    px = tile / n
    big, mid, fine = cloud(n, 1.5, 181, 2), cloud(n, 1.2, 182, 7), cloud(n, .5, 183, 60)
    line = lambda seed, lo: smooth(.93, 1, 1 - np.abs(cloud(n, 2.2, seed, lo) - .5) * 2)
    crease = np.maximum(line(184, 5), .7 * line(185, 14))
    col = lin(86, 56, 38) * (.70 + .4 * mid + .15 * fine)[..., None]
    col = mix(col, V(.014, .011, .009), np.clip(.75 * smooth(.40, .85, big) + .6 * crease, 0, .85))
    col = mix(col, lin(138, 102, 74), .35 * smooth(.62, .85, mid) * (1 - crease) * (1 - smooth(.40, .85, big)))
    save(ME, "leather", col, np.clip(.50 + .22 * big + .15 * (fine - .5), .3, .9), 0, slope(wrap(.0030 * cloud(n, 2.0, 182, 4) - .0012 * crease + .00006 * fine, 1.2), px), tile, t)


def cloth(t, n=512, tile=.5):
    px = tile / n
    x = np.arange(n) / n * 2 * np.pi * 110
    weave = np.sin(x)[None] * np.sin(x)[:, None]
    mid = cloud(n, 1.3, 191, 2)
    burn = smooth(.72, .9, cloud(n, 1.0, 192, 5))
    save(ME, "cloth", mix(lin(150, 132, 104) * (.6 + .5 * mid)[..., None], V(.02, .014, .010), burn * .8), .92, 0, slope(.0005 * weave + .006 * wrap(mid, 3), px), tile, t)


def all_skins():
    t = {}
    red = [(92, 50, 39), (116, 62, 46), (134, 78, 58), (102, 56, 45), (146, 94, 72), (78, 48, 43)]
    bricks(t, "brick", tones=red, soot=.40, seed=1)
    bricks(t, "brickb", tones=red[1:] + [(98, 78, 68)], soot=.46, seed=41, mortar=(104, 94, 82))
    # behind a fire: 3.5 m square, its middle stands over the fire
    bricks(t, "brickfire", wide=3.5, tones=red, soot=.56, seed=61, plume=.75)
    # under the roof: 4 m wide and high, blackest at the top
    bricks(t, "sootbrick", wide=4.0, tones=[(92, 58, 47), (110, 70, 55), (80, 54, 47), (104, 68, 56)], mortar=(96, 88, 78), soot=.40, seed=11, rise=(1.2, 4.6))
    bricks(t, "vaultbrick", tones=[(92, 60, 50), (108, 72, 58), (84, 58, 50)], mortar=(90, 82, 74), soot=.42, seed=51)
    bricks(t, "firebrick", tones=[(138, 108, 84), (156, 126, 100), (122, 92, 72), (168, 140, 114), (108, 80, 66)], mortar=(98, 84, 70), soot=.36, seed=21, joint=.007)
    bricks(t, "slagged", wide=1.0, n=1024, tones=[(92, 62, 48), (120, 74, 52), (70, 52, 46)], mortar=(56, 44, 38), soot=.35, seed=27, joint=.007, glaze=.9)
    plates(t)
    castplate(t)
    iron(t, "blackiron", rust=.18)
    iron(t, "castiron", tile=1.0, base=(.040, .040, .043), light=(.092, .090, .088), rust=.12, rough=(.27, .26), seed=351, dent=.20, metal=.80, scale=.6)
    iron(t, "worn", tile=.7, base=(.050, .048, .048), light=(.30, .285, .27), rust=.10, rough=(.24, .24), seed=356, dent=.30, metal=.94, scale=1.0)
    castgold(t)
    hotbell(t)
    claywarm(t)
    metalware(t, "cutbronze", (.86, .56, .30), (.62, .36, .17), rough=(.20, .10), blows=.02, tile=.3, n=512, seed=411)  # where it was sawn off
    loam(t, "claycoat", a=(104, 80, 60), b=(150, 120, 92), seed=421, f=.6)
    filed(t)
    seatcut(t)
    beaten(t)
    clayrim(t)
    loam(t, "clayfired", a=(92, 40, 25), b=(122, 58, 36), seed=425, f=.2)
    plain(t, "claydark", (13, 11, 11), .88, tile=.8, seed=431, deep=.0004, dark=.8)
    flat(ME, "seam", (.05, .02, .01), t, glow=(2.2, .95, .30), rough=.8)
    iron(t, "ironweb", tile=1.2, rust=.30, rivets=(.12, (.06, 1.14), .013), seed=56, dent=.12)
    iron(t, "flange", tile=.34, n=512, rust=.25, rivets=(.34 / 3, (.05, .29), .014), seed=60, dent=.10)
    iron(t, "ironpipe", tile=1.2, rust=.55, seed=64, dent=.15)
    iron(t, "handiron", tile=.8, base=(.20, .195, .19), light=(.31, .30, .29), rust=.05, rough=(.26, .18), seed=68, dent=.25, metal=.96, scale=.12)
    metalware(t, "rolled", "iron", (.16, .155, .15), rough=(.20, .16), blows=.012, seed=371, age=(.60, 1.0))
    metalware(t, "steel", "iron", (.20, .19, .18), rough=(.14, .20), blows=.10, seed=161)
    metalware(t, "copper", "copper", (.22, .085, .05), seed=165)
    metalware(t, "brass", "brass", (.24, .14, .05), rough=(.18, .24), blows=.25, seed=170)
    metalware(t, "bronze", "bronze", (.16, .10, .05), rough=(.26, .22), blows=.12, seed=173)
    metalware(t, "postbronze", (.21, .13, .063), (.17, .102, .048), rough=(.40, .08), blows=.75, tile=2.4, across=28, seed=174, age=(.20, .90))  # the post of the gong, only for our pictures
    metalware(t, "silver", "silver", (.40, .37, .33), rough=(.14, .2), blows=.15, seed=176)
    metalware(t, "black", (.020, .019, .021), (.034, .031, .030), rough=(.34, .16), blows=.08, seed=179)
    ash(t, sand(t))
    loam(t)
    loam(t, "clay", a=(112, 74, 57), b=(146, 100, 78), seed=95, f=.3)
    loam(t, "wax", a=(92, 46, 14), b=(128, 68, 24), seed=98, f=0)
    ember(t)
    bed(t)
    flames(t)
    licks(t)
    lining(t)
    molten(t)
    gridfar(t)
    pour(t)
    tapmelt(t)
    pouredge(t)
    pouredge(t, "pourmid", (.80, .27, .009), .15)
    charcoal(t)
    charcoal(t, "coal", 0)
    livecoal(t)
    slag(t)
    wood(t, "wood", (92, 70, 50), (136, 108, 80), burn=.40)
    wood(t, "darkwood", (48, 36, 27), (84, 63, 46), seed=151, burn=.45)
    leather(t)
    plain(t, "water", (10, 16, 18), .05, deep=.0012, seed=185)
    cloth(t)
    flat(ME, "incandescent", (.3, .15, .05), t, glow=(4.4, 1.35, .20), rough=.8)
    flat(ME, "lampglass", (.4, .3, .2), t, glow=(7, 4.7, 2.5), rough=.4)
    flat(ME, "skylight", (.02, .03, .04), t, glow=(.8, 1.15, 1.6), rough=.9)
    alias(t)
    return t


def alias(t):
    """A moving part has its own mesh: its skin is called `skin@part` and uses the pictures of `skin`."""
    import json
    from form import BELLS
    f = BELLS / "skins" / ME / "table.json"
    names = json.loads((BELLS / "shapes" / ME / "info.json").read_text(encoding="utf-8"))["skins"]
    t = json.loads(f.read_text(encoding="utf-8"))
    lost = sorted(k for k in {k.split("@")[0] for k in names} - set(t) if not k.startswith("beam"))  # a ray of light is made in the scene itself
    if lost:
        raise SystemExit(f"no pictures for {lost}")
    t.update({k: t[k.split("@")[0]] for k in names if "@" in k})
    f.write_text(json.dumps(t, indent=1), encoding="utf-8")


if __name__ == "__main__":
    all_skins()
