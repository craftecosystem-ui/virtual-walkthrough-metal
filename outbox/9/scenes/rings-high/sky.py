"""Sky: night of blued metal under hoops of brass; at the south the sun writes the hour."""
import math

import numpy as np

import skins
from parts import *
from ring import A0, A1, Room, plan, pt, r3, smooth, soften, unit

P_ = plan()
Y = P_["floors"]["sky"]
EDGE = P_["lay"]["sky"]["edge"]
inner = lambda a: 11.3 + 0 * np.asarray(a, float)
outer = lambda a: (lambda c: 2.5 * c + np.sqrt(21 ** 2 - 2.5 ** 2 * (1 - c * c)))(-np.cos(np.radians(np.asarray(a, float))))
vault = lambda r: Y + 8.6 - 4.4 * (np.maximum(np.asarray(r, float) - 11.3, 0) / 12.2) ** 1.6
mid = lambda a: (inner(a) + outer(a)) / 2
DOOR = dict(w=1.5, spring=2.35, rise=.95)
DOORS = {"north": float(mid(13.6)), "south": float(mid(166.4))}
WARM, COOL = (1, .72, .42), (.50, .70, 1.0)
into = lambda a: unit(pt(1, a, 0))


SPLIT = .79  # above it the wall wears the sheet that darkens: this strip must stay under that picture's height of 2.4 m
MILK = 3.4  # width of the milky band in its picture, metres


def horizon(R):
    """The outer wall leans into the ceiling without an edge: one night from the floor to the shaft."""
    def f(u, v):
        ro = outer(u)
        k = 1.5  # the wall turns into the vault within this height
        top = vault(ro - k * 1.1) - Y
        t = np.clip(v, 0, 1)
        y = .5 + (top - .5) * np.minimum(1, t * 1.0)
        bend = np.maximum(0, (y - (top - k * 1.25)) / (k * 1.25))
        return pt(ro - 1.65 * bend ** 2.6, u, Y + y)
    c = np.linspace(A0 - .3, A1 + .3, 9)
    for i in range(8):
        us, fine = np.linspace(c[i], c[i + 1], 11), np.linspace(0, 1, 241)
        P = f(*np.meshgrid(us, fine))
        arc = np.r_[np.zeros((1, 11)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), axis=0)]
        arc -= arc[-1:]  # measured downwards from the upper edge: there the sheet has turned as dark as the vault
        along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[120], axis=0), axis=1))]
        assert -np.array([np.interp(SPLIT, fine, arc[:, k]) for k in range(11)]).min() < 2.38
        for skin, vs in (("s-night", np.r_[0, .25, .5, .70, SPLIT]), ("s-dusk", np.linspace(SPLIT, 1, 7))):
            T = np.stack([np.broadcast_to(along, (len(vs), 11)), np.stack([np.interp(vs, fine, arc[:, k]) for k in range(11)], 1)], -1) + np.array([6.3 * i, 0])
            R.surface(skin, f, us, vs, lambda P: -P * [1, 0, 1], T=T)
    # the vault in three strips: night, the milky band that wanders over the hall, night
    lo, hi = lambda a: inner(a) - .03, lambda a: outer(a) - 1.65  # meets the wall corner on corner
    mid_ = lambda a: .71 + .04 * np.sin(np.radians(np.asarray(a, float) - 20) * 2.1)  # where the vault slopes down and takes the sheen of the lamps
    for v0, v1, skin, nr in ((lambda a: 0 * a, lambda a: mid_(a) - .25, "s-deep", 4), (lambda a: mid_(a) - .25, lambda a: mid_(a) + .25, "s-milk", 6), (lambda a: mid_(a) + .25, lambda a: 0 * a + 1, "s-deep", 3)):
        for i in range(8):
            g = lambda u, v: (lambda r: pt(r, u, vault(r)))(lo(u) + (hi(u) - lo(u)) * (v0(u) + (v1(u) - v0(u)) * v))
            us, vs = np.linspace(c[i], c[i + 1], 11), np.linspace(0, 1, nr + 1)
            T = None
            if skin == "s-milk":
                T = np.stack(np.meshgrid(np.radians(us) * 15.5, vs * MILK), -1)
            R.surface(skin, g, us, vs, (0, -1, 0), shift=(i * .71, i * .43), T=T)
    # the sheets are joined with folded seams, as a roof of metal is: across at every sheet, and along both edges of the milky band
    in_ = lambda a: float(lo(a)) + .05
    for a in c[1:-1]:
        w = f(np.full(12, a), np.r_[.03, .3, .6, np.linspace(.7, 1, 9)]) - into(a) * .008
        r = np.linspace(float(hi(a)), in_(a), 9)[1:]
        R.tube("s-night", np.concatenate([w, pt(r, a, vault(r) - .008)]), .014, 5, dens=.3)
    a = np.linspace(A0, A1, 65)
    for d in (-.25, .25):
        r = lo(a) + (hi(a) - lo(a)) * (mid_(a) + d)
        R.tube("s-night", pt(r, a, vault(r) - .010), .014, 5, dens=.3)


# Four true figures of the sky: right ascension and declination in degrees (J2000), brightness. Sources: rooms/sky/sources.md
FIGURES = {
    "Orion": [(88.793, 7.407, .42), (78.634, -8.202, .18), (81.283, 6.350, 1.64), (83.002, -.299, 2.20), (84.053, -1.202, 1.69), (85.190, -1.943, 1.88), (86.939, -9.670, 2.07), (83.785, 9.934, 3.47)],
    "Ursa Major": [(165.933, 61.751, 1.79), (165.460, 56.382, 2.37), (178.457, 53.695, 2.44), (183.856, 57.033, 3.31), (193.507, 55.960, 1.77), (200.981, 54.925, 2.23), (206.886, 49.313, 1.86)],
    "Cassiopeia": [(10.127, 56.537, 2.24), (2.292, 59.150, 2.28), (14.177, 60.717, 2.47), (21.453, 60.235, 2.68), (28.599, 63.670, 3.35)],
    "Scorpius": [(247.352, -26.432, .91), (263.402, -37.104, 1.62), (264.330, -42.998, 1.86), (240.083, -22.622, 2.29), (241.359, -19.805, 2.62), (239.713, -26.114, 2.89), (245.297, -25.593, 2.90), (248.971, -28.216, 2.82),
                 (252.543, -34.293, 2.29), (252.968, -38.047, 3.00), (253.646, -42.361, 3.62), (258.038, -43.239, 3.32), (266.896, -40.127, 2.99), (265.622, -39.030, 2.39)],
}
PLACES = {False: (("Ursa Major", 42, 14.4), ("Orion", 113, 14.0)), True: (("Scorpius", 60, 14.2), ("Cassiopeia", 112, 14.0))}  # in the dark strip between the shaft and the milky band
GLOBES = ((24, 15.4, 3.7, .17, 130), (40, 16.6, 4.3, .22, 190), (57, 15.0, 3.5, .14, 110), (73, 17.4, 3.9, .19, 150), (83, 18.9, 3.2, .16, 130), (107, 16.4, 4.4, .22, 190), (124, 15.2, 3.6, .15, 110), (140, 17.8, 3.4, .19, 150), (156, 16.4, 3.8, .17, 130))  # lamps like planets: bearing, radius, height, size, power
GLOBES = {w: tuple((g[0] + {(False, 5): -2, (True, 2): -3}.get((w, i), 0),) + g[1:] for i, g in enumerate(GLOBES)) for w in (False, True)}  # two stand a little aside, so that from no stand a globe covers a star of Orion or Scorpius
SCALE = .125  # metres on the vault for one degree of the sky


def figure(name, a, r, west):
    """A figure on the vault as it is seen from below: north away from the shaft, east to the left. Gives bearing, radius, brightness."""
    q = np.radians(np.array([v[:2] for v in FIGURES[name]]))
    ra, de = q[:, 0], q[:, 1]
    u = np.stack([np.cos(de) * np.cos(ra), np.cos(de) * np.sin(ra), np.sin(de)], 1)
    m = unit(u.mean(0))
    east = unit(np.cross([0, 0, 1], m))
    north = np.cross(m, east)
    d = u @ m
    x, y = (np.degrees(u @ v / d) * SCALE for v in (east, north))
    side = -1 if west else 1  # the west gallery is built as a mirror image: there the figure is laid the other way round first
    rr = r + y
    return a + side * np.degrees(x / rr), rr, np.array([v[2] for v in FIGURES[name]])


def stars(R, west, n=250):
    """Holes in the sheet with light behind them. Three sizes, none nearer than 40 cm to the next; two true figures in each gallery, with only the smallest round them."""
    rng = np.random.default_rng(6 if west else 4)
    lot, seen, true = [], np.zeros((0, 3)), np.zeros((0, 3))
    for q in PLACES[west]:
        for a, r, m in zip(*figure(*q, west)):
            lot.append((a, r, .056 if m < 2 else .046 if m < 2.75 else .036))
            true = np.vstack([true, pt(r, a, vault(r))])
    seen = true
    tries = 0
    while len(lot) < n:
        tries += 1
        assert tries < 40000
        a = rng.uniform(A0 + 1.5, A1 - 1.5)
        r = math.sqrt(rng.uniform(11.8 ** 2, (float(outer(a)) - 2.0) ** 2))  # as many for every square metre
        p = pt(r, a, vault(r))
        near = np.linalg.norm(true - p, axis=1).min()
        size = .018 if near < 1.1 else (.050, .033, .018)[int(np.searchsorted([.07, .34], rng.random()))]
        if np.linalg.norm(seen - p, axis=1).min() < (.40 if near > 1.1 else .55):
            continue
        lot.append((a, r, size))
        seen = np.vstack([seen, p])
    P, N, I = [], [], []
    for a, r, size in lot:
        p, e = pt(r, a, vault(r) - .020), 1e-3
        dr = unit(pt(r + e, a, vault(r + e)) - pt(r - e, a, vault(r - e)))
        t = unit(np.cross(dr, [0, 1, 0]))
        nn = np.cross(dr, t)
        nn = nn if nn[1] < 0 else -nn
        k = 8 if size > .045 else 6
        g = np.arange(2 * k if size > .045 else k) * TAU / (2 * k if size > .045 else k) + rng.uniform(0, 1)
        rr = np.where(np.arange(len(g)) % 2, .36, 1.0) if size > .045 else np.ones(len(g))
        b = len(P)
        P.append(p + nn * size * .22); N.append(nn)
        for q, w in zip(g, rr):
            P.append(p + (math.cos(q) * dr + math.sin(q) * t) * size * w); N.append(nn)
        I += [[b, b + 1 + j, b + 1 + (j + 1) % len(g)] for j in range(len(g))]
    P = np.array(P)
    R.add("s-star", P, np.array(N), np.stack([P[:, 0], P[:, 2]], -1), np.array(I), dens=.15)


def hoop(R, a_foot, a_top, wide=.085):
    """A divided ring of a great globe, from the foot of the outer wall over the hall to the wall of the shaft."""
    t = np.linspace(0, 1, 34)
    a = a_foot + (a_top - a_foot) * (t + .10 * np.sin(np.pi * t))
    ro = outer(a) - .24
    C = pt(11.42 + (ro - 11.42) * np.cos(t * np.pi / 2) ** .92, a, Y + 7.75 * np.sin(t * np.pi / 2) ** .96)
    d = unit(np.gradient(C, axis=0))
    inn = pt(11.42, a, Y) - C
    inn = unit(inn - d * np.einsum("ij,ij->i", inn, d)[:, None])
    S = unit(np.cross(d, inn))
    q = [(-wide, .0), (-wide, .022), (-wide + .014, .030), (wide - .014, .030), (wide, .022), (wide, 0), (wide, -.012), (-wide, -.012), (-wide, 0)]
    R.swept("s-scale", C, S, [(-wide + .012, .031), (wide - .012, .031)][::-1], up=inn, tile=.6, dens=.8)
    R.swept("s-brass", C, S, q[::-1][:6], up=inn, dens=.6)
    R.swept("s-brass", C, S, q[:3][::-1], up=inn, dens=.6)
    R.turned("s-bronze", soften([(.20, 0), (.20, .05, .02), (.13, .09, .02), (.10, .16), (1e-9, .17)], .02), C[-1] + [0, 0, 0] - into(a[-1]) * .13, 14, axis=into(a[-1]), dens=.5)


def armillary(R, p, k=1.25):
    """Rings about one centre, each inclined to the next; a small globe within."""
    p = np.asarray(p, float)
    up_ = np.array([.0, 1, 0])
    e = pt(1, 90, 0)
    s = np.cross(up_, e)
    def ringed(axis, r, w=.030, h=.016, skin="s-brass", at=0.0, scale=False):
        prof = [(r - h, -w), (r + h, -w), (r + h, w), (r - h, w), (r - h, -w)]
        for j in range(4):
            if scale and j == 1:
                R.turned("s-scale", [prof[1], prof[2]], p + unit(axis) * at, 64, axis=axis, dens=.7)
            else:
                R.turned(skin, prof[j:j + 2], p + unit(axis) * at, 64, axis=axis, dens=.5)
    tilt = lambda deg, a=e, b=up_: math.cos(rad(deg)) * b + math.sin(rad(deg)) * a
    pole = tilt(22.5, s)
    ringed(up_, k * 1.10, .055, .020, scale=True)
    ringed(s * .92 + e * .39, k * 1.04, .035, .016, scale=True)
    ringed(pole, k, .032, .014)
    ringed(tilt(46, s), k * .965, .060, .012, scale=True)
    for d in (.40, -.40):
        ringed(pole, k * math.cos(math.asin(d)), .020, .012, at=k * d)
    ringed(e, k * .93, .022, .012)
    R.tube("s-bronze", [p - pole * k * 1.05, p, p + pole * k * 1.05], .016, 8, dens=.4)
    t = np.linspace(-np.pi / 2, np.pi / 2, 13)
    R.turned("s-lapis", np.stack([.24 * np.cos(t) + 1e-9, .24 * np.sin(t)], 1), p, 26, axis=pole, dens=1.2)
    r = math.hypot(p[0], p[2])
    R.tube("s-bronze", [p + up_ * k * 1.08, p + up_ * (k * 1.08 + .6), [p[0], float(vault(r)) + .05, p[2]]], .022, 8, dens=.3)
    R.turned("s-brass", half(.012, .05, 7), p + up_ * k * 1.12, 12, dens=.5)


def gear(R, a, y, r, teeth, turn=0.0, off=.16, thick=.05, spokes=5, skin="s-brass"):
    """A wheel on the wall of the shaft: rim with teeth, spokes that swell, a hub."""
    n = into(a)
    c = pt(11.3 + off, a, Y + y)
    up_, side = np.array([0, 1., 0]), np.cross([0, 1., 0], n)
    put = lambda q, z: c + q[..., :1] * side + q[..., 1:2] * up_ + n * z
    k = np.arange(teeth * 4 + 1)
    g = (k // 4 + np.array([.0, .22, .50, .72])[k % 4]) * TAU / teeth + turn
    ro = np.where((k % 4 == 1) | (k % 4 == 2), r * (1 + 2.0 / teeth), r * (1 - 2.0 / teeth))
    ri = r * (1 - 5.5 / max(teeth, 26)) - .03
    o = np.stack([ro * np.sin(g), ro * np.cos(g)], 1)
    i = np.stack([ri * np.sin(g), ri * np.cos(g)], 1)
    P = np.stack([put(i, thick), put(o, thick)])
    R.add(skin, P, np.broadcast_to(n, P.shape), np.stack([o * 0 + i, o]), look=n, dens=.7)
    for q, s in ((o, 1), (i, -1)):
        p0, p1 = q[:-1], q[1:]
        N = np.stack([-(p1 - p0)[:, 1], (p1 - p0)[:, 0]], 1) * -s
        Pq = np.stack([put(p0, thick), put(p1, thick), put(p1, -.02), put(p0, -.02)], 1).reshape(-1, 3)
        Nq = np.repeat(N[:, :1] * side + N[:, 1:] * up_, 4, 0)
        m = np.arange(len(p0)) * 4
        s_ = np.r_[0, np.cumsum(np.hypot(*(q[1:] - q[:-1]).T))]
        T = np.stack([np.stack([s_[:-1], s_[1:], s_[1:], s_[:-1]], 1), np.broadcast_to([0, 0, thick + .02, thick + .02], (len(p0), 4))], -1).reshape(-1, 2)
        Nq = Nq * np.sign(np.einsum("ij,ij->i", Nq, Pq - c) * s + 1e-12)[:, None]
        R.add(skin, Pq, Nq, T, np.concatenate([np.stack([m, m + 1, m + 2], 1), np.stack([m, m + 2, m + 3], 1)]), dens=.4)
    for j in range(spokes):
        b = j * TAU / spokes + turn
        d = math.sin(b) * side + math.cos(b) * up_
        C = np.stack([c + d * v + n * thick * .45 for v in np.linspace(.04, ri + .02, 6)])
        w = np.interp(np.linspace(0, 1, 6), [0, .5, 1], [.050, .030, .052]) * (.6 + r * .55)
        R.tube(skin, C, w, 7, dens=.4)
    R.turned("s-bronze", soften([(.10 * r + .05, -.02), (.10 * r + .05, thick + .02, .01), (.05 * r + .03, thick + .05, .01), (.03 * r + .02, thick + .09), (1e-9, thick + .10)], .01), c, 16, axis=n, dens=.6)


def train(R, a0, flip=1):
    """Each wheel drives the next: the distances between the hubs are the sums of their radii."""
    pitch = .118 / TAU  # one tooth takes 11.8 cm of the rim
    a, y = a0, 2.35
    for t, way, off in ((52, None, .16), (26, 62, .16), (40, 128, .16), (18, 40, .16), (70, 96, .16), (22, 8, .16)):
        r = t * pitch
        if way is not None:
            d = (last + r) * 1.0
            a, y = a + flip * math.degrees(d * math.cos(rad(way)) / 11.46), y + d * math.sin(rad(way))
            if way > 90:
                pass
        gear(R, a, y, r, t, turn=.11 * t, off=off, spokes=6 if t > 45 else 5 if t > 24 else 4)
        last = r


def dial(R, a, y=4.55, k=2.0):
    """A dial of twenty-four parts, two hands."""
    n = into(a)
    c = pt(11.3 + .10, a, Y + y)
    up_, side = np.array([0, 1., 0]), np.cross([0, 1., 0], n)
    R.turned("s-lapis", [(k * .97, .03), (k * .5, .035), (1e-9, .035)], c, 72, axis=n, dens=.9, wide=1)
    for r0, r1, skin in ((k * .97, k * 1.12, "s-brass"), (k * .70, k * .74, "s-brass"), (k * .38, k * .43, "s-brass")):
        R.turned(skin, soften([(r1, -.06), (r1, .06, .015), (r0, .06, .015), (r0, .02)], .015), c, 72, axis=n, dens=.7)
    for j in range(24):
        b = j * TAU / 24
        d = math.sin(b) * side + math.cos(b) * up_
        C = np.stack([c + d * v + n * .045 for v in (k * (.765 if j % 6 else .75), k * .93)])
        R.tube("s-silver", C, [.012, .026 if j % 6 else .042], 5, dens=.4)
    for b, long_, w, z in ((2.05, .90, .040, .10), (-.75, .60, .060, .13)):
        d = math.sin(b) * side + math.cos(b) * up_
        s = np.linspace(-.22, long_, 9) * k
        R.tube("s-gold", np.stack([c + d * v + n * z for v in s]), w * np.interp(s / k, [-.22, -.12, 0, long_ * .75, long_ * .82, long_], [1.3, .55, .8, .5, 1.2, .15]), 6, dens=.6)
    R.turned("s-gold", [(.11, .03), (.11, .14), (.095, .165), (.05, .19), (1e-9, .20)], c, 16, axis=n, dens=.7, cuts=(2, 3))


def moon(R, a, y=4.9, k=1.5):
    """A disc of silver, half beaten bright: the moon's phases stand round it."""
    n = into(a)
    c = pt(11.3 + .10, a, Y + y)
    up_, side = np.array([0, 1., 0]), np.cross([0, 1., 0], n)
    t = np.linspace(0, np.pi / 2, 9)
    R.turned("s-face", np.stack([k * .68 * np.cos(t) + 1e-9, .02 + .20 * np.sin(t)], 1)[2:], c, 44, axis=n, dens=1.1, flat=True)
    R.turned("s-brass", soften([(k * 1.12, -.06), (k * 1.12, .06, .02), (k * 1.02, .06, .02), (k * 1.02, -.04)], .02), c, 64, axis=n, dens=.6)
    R.turned("s-brass", soften([(k * .70, -.06), (k * .70, .07, .02), (k * .64, .07, .02), (k * .64, -.04)], .02), c, 48, axis=n, dens=.6)
    beam(R, pt(12.7, a, Y + 7.8), c, 16, (.90, .95, 1.0), (.5, .2), 50)  # from steeply above: rims and seas throw shadows, and the glare goes to the floor, not to the eye
    for j in range(12):
        b = j * TAU / 12
        p = c + (math.sin(b) * side + math.cos(b) * up_) * k * .86 + n * .02
        R.turned("s-silver" if 2 < j < 10 else "s-lapis", [(.125 * math.cos(v) + 1e-9, .06 * math.sin(v)) for v in np.linspace(0, np.pi / 2, 5)], p, 16, axis=n, dens=.7)


def planet(R, a, r, y, k, power):
    """A lamp: a globe of glass in two crossed hoops."""
    x, _, z = pt(r, a, 0)
    p = np.array([x, Y + y, z])
    t = np.linspace(-np.pi / 2, np.pi / 2, 8)
    R.turned("s-glow", np.stack([k * .62 * np.cos(t) + 1e-9, k * .62 * np.sin(t)], 1), p, 14, dens=.5)
    for ax in ((1, .25, 0), (0, .25, 1), (.3, 1, .2)):
        ax = unit(np.array(ax, float))
        q = half(k * 1.0 - .010, .012, 5, -90, 90)
        R.turned("s-brass", q, p, 24, axis=ax, dens=.4)
        R.turned("s-brass", [(k - .010, .012), (k - .010, -.012)], p, 24, axis=ax, dens=.3)
    R.tube("s-bronze", [p + [0, k, 0], p + [0, k + .3, 0], [x, float(vault(r)) + .04, z]], .008, 5, dens=.2)
    R.lamps.append(dict(at=r3(p), size=k * .62, power=1.35 * power, colour=[1, .76, .50], kind="lamp"))


def shaft_side(R):
    k = 12
    a = np.linspace(A0 - .3, A1 + .3, k * 6 + 1)
    for skin, y0, y1, n in (("s-moons", .5, 3.02, 3), ("s-night", 3.02, 8.7, 6)):
        f = lambda u, v: pt(inner(u), u, Y + y0 + (y1 - y0) * v)
        for i in range(k):
            R.surface(skin, f, a[i * 6:i * 6 + 7], np.linspace(0, 1, n + 1), lambda P: P * [1, 0, 1], shift=(.35 * i, .35 * (i % 3)))
    C, S = line(inner, A0 - .1, A1 + .1, 60, Y + 3.02, 0, 1)
    R.swept("s-brass", C, S, soften([(-.02, -.09), (.045, -.08, .02), (.06, 0, .03), (.045, .08, .02), (-.02, .09)], .02), dens=.7)
    C, S = line(inner, A0 - .1, A1 + .1, 60, Y + 8.6, 0, 1)
    R.swept("s-brass", C, S, soften([(-.02, -.34), (.06, -.33, .02), (.09, -.25, .03), (.05, -.20, .02), (.16, -.08, .04), (.17, .06), (.0, .10)], .02), dens=.7)


def ends(R):
    for a, s, c in ((A0, 1, DOORS["north"]), (A1, -1, DOORS["south"])):
        f = lambda r, y, a=a: pt(r, a, y + Y)
        n = unit(pt(1, a + 90 * s, 0))
        pierced(R, "v-bossed", f, 11.28, float(outer(a)) + .1, c, DOOR["w"], DOOR["spring"], DOOR["rise"], lambda x: vault(x) - Y + .30, n, side=4)
        frame(R, "v-brass", f, n, c, DOOR["w"], DOOR["spring"], DOOR["rise"])


def lines(R, west):
    """Hour lines run out from the axis of the bell, two circles hold them."""
    for a in np.arange(15, 166, 7.5):
        long_ = abs(a / 15 - round(a / 15)) < .01
        r0, r1 = (11.6, float(outer(a)) - .20) if long_ else (15.3, 16.15)
        C = pt(np.linspace(r0, r1, 3), a, Y)
        inlay(R, C, np.repeat(unit(pt(1, a + 90, 0))[None], 3, 0), .011)
    for r, w in ((15.15, .020), (16.3, .020), (15.72, .008)):
        C, S = line(lambda a, r=r: r + 0 * np.asarray(a, float), A0 + .1, A1 - .1, 90, Y + .0065)
        inlay(R, C, S, w)


def gallery(R, west):
    ground(R, lambda a: inner(a) - .06, lambda a: outer(a) + .06, A0 - .28, A1 + .28, Y)
    horizon(R)
    shaft_side(R)
    stars(R, west)
    skirting(R, outer, -1, Y, 80)
    skirting(R, inner, 1, Y, 60)
    lines(R, west)
    ends(R)
    for a, b in ((30, 47), (62, 44), (76, 100), (112, 90), (128, 146), (152, 134)):
        hoop(R, a, b)
    if west:
        train(R, 38), train(R, 142, -1)
        dial(R, 90)
    else:
        armillary(R, pt(15.6, 90, Y + 4.35))
        moon(R, 48), moon(R, 132)
    for a, r, y, k, p in GLOBES[west]:
        planet(R, a, r, y, k, p)
    troughs(R, outer, -1, Y + .66, 60, 7, WARM, lean=1.85, spread=60)  # into the wall and not past it: the bend above would mirror every one of these lamps as a grey sweep
    for q in R.lamps[-60:]:  # a third weaker towards both doors, where the wall is seen from near
        b = math.degrees(math.atan2(abs(q["at"][0]), -q["at"][2]))
        q["power"] *= 1 - .36 * math.exp(-(min(b - A0, A1 - b) / 26) ** 2)
    troughs(R, inner, 1, Y + .66, 18, 20, COOL, lean=.10)
    for a in (35, 63, 90, 117, 145):
        beam(R, pt(float(inner(a)) + .5, a, Y + 3.3), pt(18.6, a, Y + 6.4), 44, COOL, (4.6, .6), 120)  # up to the milky band, five metres off: no near sheet is burnt
    for a in np.linspace(24, 156, 9):  # moonlight from behind the cornice of the shaft: the far wall and the floor have something to mirror
        beam(R, pt(11.75, a, Y + 7.9), pt(20.5, a, Y + 2.2), 200, COOL, (3.6, .8), 120)
    side = "west" if west else "east"
    for s in P_["stands"]:
        if s["room"] == f"sky-{side}":
            k = int(s["id"].rsplit("-", 1)[1])
            x, z = abs(s["x"]), s["z"]
            stand(R, s["id"], x, z, Y, s["r"], .95 if k <= 7 else .75)
            R.guests.append(dict(stand=s["id"], at=[x, Y + R.stands[s["id"]]["top"], z], size=[.42, .46, .42] if k <= 7 else [.70, .95, .70]))
            q, m = np.array([x, Y + 1.25, z]), unit(np.array([x, 0, z])) * (1 if k <= 7 else -1)
            beam(R, q + m * 1.6 + [0, 2.9 if k <= 7 else 2.3, 0], q, 38 if k <= 7 else 50, (1, .82, .58), (.06, .06), 34)


def ceiling(R, a0, a1):
    dome_(R, "s-night", vault, lambda a: 0 * a + 11.27, lambda a: 0 * a + EDGE + .1, a0, a1, 2, na=6, nr=12)


SLOT = pt(22.3, 180, float(vault(22.3)) - .05)
DIAL_AT = pt(17.9, 180, Y)


def sun(R, part, z):
    """South: a slit in the vault lets the sun in; it falls on a great dial let into the floor."""
    c = pt(17.6, z, Y + .0065)
    g = np.linspace(0, TAU, 73)
    for q, w in ((1.55, .030), (1.36, .012), (.52, .020)):
        d = np.stack([np.sin(g), 0 * g, -np.cos(g)], 1)
        inlay(R, c + q * d, d, w)
    for j in range(24):
        b = j * TAU / 24
        d = np.array([math.sin(b), 0, -math.cos(b)])
        C = np.stack([c + d * v for v in (.56, .95, 1.33)]) - [0, .0060, 0]
        inlay(R, C, np.repeat(np.array([[math.cos(b), 0, math.sin(b)]]), 3, 0), .020 if j % 6 == 0 else .008)
    beam(R, pt(11.7, z, Y + 7.4), pt(20, z, Y + .5), 330, COOL, (3.0, .5), 150)
    beam(R, pt(EDGE - .5, z, Y + 4.05), pt(12, z, Y + 1.8), 120, WARM, (3.0, .25), 140)
    if part == "south":
        n = unit(DIAL_AT - SLOT)
        R.turned("s-sun", [(.17, .02), (1e-9, .02)], SLOT, 24, axis=n, dens=.5)
        R.turned("s-brass", soften([(.34, -.10), (.34, .05, .02), (.26, .08, .03), (.18, .02)], .02), SLOT, 28, axis=n, dens=.8)
        beam(R, SLOT + n * .06, DIAL_AT, 34, (1, .55, .20), (.12, .12), 23)  # late sun over the whole dial, weak enough that lines and metal keep their colour in the middle
    else:
        beam(R, pt(EDGE - .6, z, Y + 3.7), pt(17, z, Y), 60, COOL, (.8, .5), 110)


def room():
    R = Room("sky")
    R.pre = "s-"
    both(R, gallery)
    halls(R, P_, "sky", Y, EDGE, vault, DOORS, DOOR, ceiling, end="v-moons", post=(12.0, 20.2, 22.4), win=(1.05, 4.5, 6.2, 1.2), extra=sun)
    return R


HULL = {"axis": [0, 0], "profile": [[23, round(Y, 2)], [22.5, round(Y + 4, 2)], [18, round(Y + 6.9, 2)], [11.3, round(Y + 8.6, 2)]]}
W_ = np.array([-1, 1, 1])
SHOTS = {
    "orion": (pt(17.6, 104, Y + 1.62), pt(13.9, 113, Y + 8.0), 74),
    "scorpius": (pt(17.6, 48, Y + 1.62) * W_, pt(14.1, 61, Y + 7.9) * W_, 74),
    "gate": (pt(18.4, 4, Y + 1.62), pt(11.3, 0, Y + 2.3), 78),
    "door": (pt(15.0, 15.5, Y + 1.62), pt(16.4, 48, Y + 3.0), 80),
    "sphere": (pt(17.6, 64, Y + 1.62), pt(15.2, 92, Y + 3.7), 80),
    "moon": (pt(17.2, 36, Y + 1.62), pt(11.5, 58, Y + 3.7), 84),
    "west": (pt(16.6, 20, Y + 1.62) * W_, pt(13.6, 52, Y + 3.4) * W_, 82),
    "dial": (pt(19.4, 72, Y + 1.62) * W_, pt(11.5, 96, Y + 3.6) * W_, 82),
    "sun": (pt(12.6, 176, Y + 1.62), pt(20.4, 182, Y + 1.7), 84),
}
CAPTURES = [{"file": f"cap-{i + 1}.npy", "at": [round(float(v), 2) for v in p]} for i, p in enumerate((pt(16.6, 52, Y + 2.2), pt(17.4, 118, Y + 2.2), pt(16.6, 308, Y + 2.2), pt(17.4, 242, Y + 2.2), pt(17.4, 0, Y + 2.4), pt(17.4, 180, Y + 2.4)))]


def export():
    room().export(skins.table("sky"), covers=["sky-hall-north", "sky-hall-south", "sky-east", "sky-west"], captures=CAPTURES, hull=HULL,
                  shots=[dict(name=k, eye=r3(e), at=r3(a), fov=f) for k, (e, a, f) in SHOTS.items()])


if __name__ == "__main__":
    export()
