"""The skins of The Crossings. The eight decks: each the metal of its bell, worn bright where people walk. A deck's picture lies across its whole breadth, 2.60 m, and repeats along it every 1.30 m."""
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

import shapes  # noqa: F401
from paint import V, flat, mix, save, smooth
from tiles import cloud, dents

ME = "crossings"
W, H = 2.60, 1.30
N = 2048
px = W / N
wrap = lambda a, s: gaussian_filter(a.astype(np.float32), s, mode="wrap")


def slope(h, p=px):
    return np.stack([(np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * p), (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * p)], -1).astype(np.float32)


X, Y = np.meshgrid((np.arange(N) + .5) * px, (np.arange(N // 2) + .5) * px)


def C(b, s, lo=1, hi=None):
    """A cloud that closes upwards after half its breadth."""
    q = cloud(N, b, s, lo, hi).astype(np.float32)
    k = np.clip((np.arange(N // 2) + .5) / (N // 2) * 5, 0, 1)[:, None]
    return q[:N // 2] * k + q[N // 2:] * (1 - k)


def seams(rows=2):
    """Plates of the deck: joints across every 0.65 m, rows of rivets beside them and along both edges."""
    v = Y % (H / rows)
    d = np.minimum(v, H / rows - v)
    joint = 1 - smooth(.0015, .004, d)
    e = np.abs(X - W / 2)
    a = (X % (H / 16)) - H / 32
    rivet = np.hypot(a, d - .032)
    b = (Y % (H / 20)) - H / 40
    side = np.hypot(b, e - 1.045)
    r = np.where(e < 1.02, rivet, 9)
    r = np.minimum(r, np.where(d > .05, side, 9))
    head = np.sqrt(np.clip(1 - (r / .0105) ** 2, 0, 1))
    return joint, head


def deck(t, me, base, old, bright, pattern, tall, seed, rough=(.52, .26), metal=.97, inlay=None, wear=1.0, tone=.25, hollow=.85, crest=(.35, .9)):
    """pattern(...) gives heights from 0 to 1. What stands high and lies where people walk is rubbed bright; the hollows keep the old skin."""
    big, mid, fine = C(1.6, seed, 2), C(1.2, seed + 1, 9), C(.7, seed + 2, 60)
    p = pattern(seed)
    joint, head = seams()
    keep = 1 - smooth(.012, .016, np.minimum(Y % .65, .65 - Y % .65)) * 0
    ring = smooth(.0, .3, head)
    h = tall * p * (1 - ring) * keep + .0030 * head - .0045 * joint + .0012 * (big - .5) + .00025 * (fine - .5)
    e = np.abs(X - W / 2 + .10 * (big - .5))
    path = np.exp(-(np.abs(e - .27) / .36) ** 2.4)
    high = np.maximum(smooth(*crest, p), head)
    rub = np.clip(wear * path * (.25 + .85 * high) * (.62 + .7 * mid) + .35 * high * mid, 0, 1)
    low = np.clip((1 - smooth(.05, .45, p)) * (.55 + .5 * mid) + joint, 0, 1) * (1 - .5 * rub)
    col = mix(V(*base) * (1 - tone + 2 * tone * mid)[..., None], V(*bright), rub * .9)
    col = mix(col, V(*old) * (.7 + .6 * big)[..., None], low * hollow)
    r = np.clip(rough[0] + (rough[1] - rough[0]) * rub + .16 * low + .09 * (fine - .5) + .05 * (big - .5), .16, .9)
    m = np.clip(metal - .45 * low, 0, 1)
    if inlay is not None:
        a = np.clip(inlay(seed), 0, 1)
        col = mix(col, V(.80, .79, .76) * (.80 + .3 * mid)[..., None], a * (.80 + .2 * rub))
        r = r * (1 - a) + a * np.clip(.34 - .12 * rub + .1 * (fine - .5), .16, .6)
        m = m * (1 - a) + a
        h = h + .0002 * a
    save(ME, "deck-" + me, col.astype(np.float32), r.astype(np.float32), m.astype(np.float32), slope(wrap(h, .6)), (W, H), t)


def hammered(s):
    """Copper: blow beside blow, as when a sheet is raised."""
    rng = np.random.default_rng(s)
    n = 58
    gx, gy = np.meshgrid(np.arange(n), np.arange(28))
    cx, cy = (gx + .5 * (gy % 2) + rng.normal(0, .16, gx.shape)) / n * W, (gy + .5 + rng.normal(0, .16, gx.shape)) / 28 * H
    P = np.stack([cx.ravel() % W, cy.ravel() % H], 1)
    deep = rng.uniform(.6, 1, len(P))
    d, i = cKDTree(P, boxsize=(W, H)).query(np.stack([X.ravel(), Y.ravel()], 1), k=4)
    b = (d / .034) ** 2 + (1 - deep[i]) * .5  # the hollows meet in ridges, no flat sheet is left between them
    k = 14.0
    return np.clip(-np.log(np.exp(-k * b).sum(1)) / k / 1.1, 0, 1).reshape(X.shape)


def lozenge(s, g=H / 20):
    i, j = np.floor(X / g), np.floor(Y / g)
    p, q = X / g - i - .5, Y / g - j - .5
    k = np.where((i + j) % 2 == 0, 1, -1)
    a, b = (p + k * q) * .7071, (p - k * q) * .7071
    return smooth(0, .4, 1 - np.sqrt((a / .52) ** 2 + (b / .14) ** 2))


def rosettes(s, g=H / 5):
    """Bronze: rounds of eight petals cast in low relief, small bosses between them."""
    def round_(x, y, R, n):
        r, a = np.hypot(x, y) / R, np.arctan2(y, x)
        w = np.abs(((a * n / (2 * np.pi)) % 1) - .5) * 2
        edge = .52 + .40 * np.sqrt(np.clip(1 - w ** 1.7, 0, 1))
        petal = smooth(.0, .09, edge - r) * smooth(.24, .30, r) * (.55 + .45 * (1 - w ** 2)) * (.7 + .3 * r)
        return np.maximum.reduce([petal, smooth(.0, .06, .19 - r), np.exp(-((r - 1.0) / .035) ** 2) * .9])
    u, v = X % g - g / 2, Y % g - g / 2
    a = round_(u, v, g * .43, 8)
    u2, v2 = (X + g / 2) % g - g / 2, (Y + g / 2) % g - g / 2
    return np.maximum(a, smooth(0, .4, 1 - np.hypot(u2, v2) / (g * .085)))


def turnings(s, g=H / 4):
    """Brass: rounds turned on the lathe, one ring inside the other, brass filed flat between."""
    u, v = X % g - g / 2, Y % g - g / 2
    r = np.hypot(u, v)
    a = (.5 + .5 * np.cos(2 * np.pi * r / .0135)) * smooth(0, .006, g * .47 - r)
    rim = np.exp(-((r - g * .475) / .004) ** 2)
    u, v = (X + g / 2) % g - g / 2, (Y + g / 2) % g - g / 2
    q = np.hypot(u, v)
    b = (.5 + .5 * np.cos(2 * np.pi * q / .0135)) * smooth(0, .004, g * .20 - q)
    return np.maximum.reduce([a, rim, b, .55 * smooth(0, .01, np.minimum(r - g * .485, q - g * .205))])


def threads(s, g=H / 5):
    """Thread: wax threads laid side by side, in turned fields of straight lines and coils."""
    k = 2 * np.pi / (g / 18)
    i, j = np.floor(X / g).astype(int), np.floor(Y / g).astype(int)
    u, v = X % g - g / 2, Y % g - g / 2
    r = np.hypot(u, v)
    coil = .5 + .5 * np.cos(k * r + np.arctan2(v, u))
    line = .5 + .5 * np.cos(k * np.where((i + j) % 2 == 0, u, v))
    d = np.minimum(g / 2 - np.abs(u), g / 2 - np.abs(v))
    p = np.where((i + j) % 2 == 0, np.where(r < g * .36, coil, np.maximum(.55 * smooth(0, .01, r - g * .37), np.exp(-((r - g * .39) / .004) ** 2))), line)
    return np.sqrt(np.clip(p, 0, 1)) * smooth(0, .006, d - .002) + .9 * np.exp(-((d - .002) / .003) ** 2)


def vine(s, g=H / 5):
    """Bidri: silver let in flush, a net of leaves on black."""
    u, v = X % g - g / 2, Y % g - g / 2
    out = np.zeros_like(X)
    for a in range(4):
        c, k = np.cos(a * np.pi / 2 + np.pi / 4), np.sin(a * np.pi / 2 + np.pi / 4)
        x, y = (u * c + v * k) / (g * .5), (-u * k + v * c) / (g * .5)
        leaf = (np.abs(y) < .17 * np.sqrt(np.clip(1 - ((x - .52) / .30) ** 2, 0, 1)) * (1.15 - .55 * x)) & (np.abs(y) > .018)
        out = np.maximum(out, leaf)
    r, a = np.hypot(u, v) / (g * .5), np.arctan2(v, u)
    out = np.maximum(out, (r < .17 * (.72 + .28 * np.cos(5 * a))) & (r > .045))
    d = np.abs(np.abs(u) + np.abs(v) - g / 2)
    out = np.maximum(out, d < .0032)
    u2, v2 = (X + g / 2) % g - g / 2, (Y + g / 2) % g - g / 2
    q = np.hypot(u2, v2)
    out = np.maximum(out, (q < .016) & (q > .007))
    return wrap(out.astype(np.float32), .7)


def scales(s, g=H / 13):
    """Silver: chased from above, scale over scale."""
    best = np.zeros_like(X)
    for k in (2, 1, 0):  # the free edge of a scale lies over the foot of the next
        j = np.floor(Y / g) - k
        x, y = (X / g + .5 * (j % 2)) % 1 - .5, Y / g - j
        r = np.hypot(x / .54, np.maximum(y - .75, 0) / .95)
        vein = .5 + .5 * np.cos(np.arctan2(x, y + .3) * 44)
        lay = np.where(r < 1, .14 + .62 * smooth(.2, 1.7, y) + .22 * np.exp(-((r - .90) / .07) ** 2) - .13 * vein * smooth(.98, .6, r) * smooth(.4, .8, y), 0)
        best = np.where(best > 0, best, lay)
    return np.clip(best, 0, 1)


def grains(s, g=H / 10):
    """Gold: grains set in threes and wire laid in rhombs."""
    a, b = (X + Y) / g, (X - Y) / g
    d = np.minimum(np.abs(a - np.round(a)), np.abs(b - np.round(b))) * g * .7071
    wire = np.sqrt(np.clip(1 - (d / .0030) ** 2, 0, 1))
    u, v = ((a % 1) - .5), ((b % 1) - .5)
    x, y = (u + v) * g / 2, (u - v) * g / 2
    out = wire
    for r, n in ((.0, 1), (.0105, 6), (.0205, 12)):
        for i in range(n):
            t = 2 * np.pi * i / n
            q = np.hypot(x - r * np.cos(t), y - r * np.sin(t))
            out = np.maximum(out, np.sqrt(np.clip(1 - (q / .0046) ** 2, 0, 1)))
    return out


def plate(t):
    """Cast bronze under one's feet between the metals: small raised points, worn."""
    n, wide = 1024, 1.0
    p = wide / n
    x, y = np.meshgrid((np.arange(n) + .5) * p, (np.arange(n) + .5) * p)
    big, mid, fine = cloud(n, 1.6, 71, 2), cloud(n, 1.2, 72, 8), cloud(n, .7, 73, 40)
    g = 1 / 28
    j = np.floor(y / g)
    r = np.hypot((x + g / 2 * (j % 2)) % g - g / 2, y % g - g / 2)
    dot = smooth(0, .45, 1 - r / (g * .30))
    rub = np.clip(dot * (.35 + .9 * mid) + .35 * smooth(.5, .8, big), 0, 1)
    col = mix(V(.085, .052, .034) * (.7 + .6 * mid)[..., None], V(.44, .29, .16), rub * .85)
    col = mix(col, V(.045, .085, .072), smooth(.62, .80, big * .5 + (1 - mid) * .5) * (1 - dot) * .5)
    save(ME, "plate", col.astype(np.float32), np.clip(.56 - .25 * rub + .1 * (fine - .5), .2, .9), np.clip(.94 - .2 * (1 - rub), 0, 1), slope(wrap(.0017 * dot + .0010 * big + .0002 * fine, .6), p), wide, t)


def plain(t, name, base, light, dark, rough, seed, scale=.0004, green=0.0, brush=0.0):
    n, wide = 1024, .8
    p = wide / n
    big, mid, fine = cloud(n, 1.6, seed, 2), cloud(n, 1.2, seed + 1, 8), cloud(n, .7, seed + 2, 50)
    if brush:
        q = np.random.default_rng(seed).random((n, n)).astype(np.float32)
        fine = fine * (1 - brush) + brush * (.5 + 9 * (gaussian_filter(q, (0, 60), mode="wrap") - .5))
    rub = smooth(.42, .74, mid * .6 + big * .4)
    col = mix(V(*base) * (.8 + .4 * mid)[..., None], V(*light), rub * .6)
    col = mix(col, V(*dark), smooth(.60, .86, 1 - big) * .7)
    if green:
        col = mix(col, V(.05, .13, .11), smooth(.66, .82, big * .5 + fine * .5) * green)
    save(ME, name, col.astype(np.float32), np.clip(rough[0] + (rough[1] - rough[0]) * rub + .08 * (fine - .5), .12, .9), .97, slope(wrap(scale * (mid + .5 * fine), .7), p), wide, t)


def draw():
    t = {}
    deck(t, "copper", (.42, .165, .10), (.10, .045, .035), (.86, .42, .28), hammered, .0020, 11, rough=(.40, .22), hollow=.22, crest=(-.3, 1.7))
    deck(t, "bronze", (.20, .125, .070), (.050, .038, .028), (.56, .38, .20), rosettes, .0030, 21, rough=(.52, .28))
    deck(t, "brass", (.52, .36, .135), (.13, .085, .035), (.88, .68, .33), turnings, .0011, 31, rough=(.36, .20))
    deck(t, "thread", (.30, .20, .090), (.050, .036, .022), (.66, .48, .23), threads, .0022, 41, rough=(.56, .32))
    deck(t, "iron", (.075, .076, .082), (.034, .026, .022), (.42, .41, .40), lozenge, .0030, 51, rough=(.56, .30))
    deck(t, "bidri", (.020, .020, .023), (.012, .012, .013), (.050, .050, .055), lambda s: .5 + 0 * X, .0004, 61, rough=(.50, .34), metal=.6, inlay=vine, tone=.12)
    deck(t, "silver", (.58, .57, .55), (.095, .088, .080), (.93, .91, .87), scales, .0026, 81, rough=(.40, .22))
    deck(t, "gold", (.66, .42, .125), (.20, .105, .030), (1.0, .76, .34), grains, .0024, 91, rough=(.40, .24))
    plate(t)
    plain(t, "bronze", (.125, .072, .046), (.30, .185, .105), (.045, .030, .024), (.50, .34), 101, green=.45)
    plain(t, "brass", (.56, .39, .155), (.84, .64, .31), (.22, .14, .055), (.30, .19), 111, scale=.00015, brush=.35)
    flat(ME, "lampglass", (.9, .8, .6), t, glow=(6.5, 4.1, 2.0), rough=.35)
    return t


if __name__ == "__main__":
    draw()
