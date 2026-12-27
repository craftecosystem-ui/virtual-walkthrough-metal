"""Sky: a hollow in the iron that fell. East a wall of pallasite, west dark steel under a pierced star plate."""
import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy.interpolate import RegularGridInterpolator

sys.path.insert(0, str(Path(__file__).resolve().parent))
import form
import gola
import skins
import yantra
from ring import TAU, A0, A1, LOBBY, OUT, PICS, Room, plan, pt, r3, smooth, soften, unit
from slab import slab
from starplate import RIM, plate

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "rings-high"))
from parts import PASS, bow, dome_, gate_wall, grid, ground, pierced, reveal

ME, P_ = "sky", plan()
Y, EDGE = P_["floors"][ME], P_["lay"][ME]["edge"]
IN, KERB = 11.3, .13
outer = lambda a: (lambda c: 2.5 * c + np.sqrt(21 ** 2 - 2.5 ** 2 * (1 - c * c)))(-np.cos(np.radians(np.asarray(a, float))))
vault = lambda r: Y + 8.6 - 4.4 * (np.maximum(np.asarray(r, float) - IN, 0) / 12.2) ** 1.6
into = lambda a: unit(pt(1, a, 0))
DOOR = dict(w=1.5, spring=2.15, rise=1.45)
DOORS = {"north": float((IN + outer(13.6)) / 2), "south": float((IN + outer(166.4)) / 2)}
WARM, SOFT, COOL, MOON = (1, .80, .58), (1, .90, .78), (.82, .90, 1.0), (.88, .94, 1.0)
HIGH = 6.2      # the pallasite is laid out on a flat sheet this high; the wall itself is 5.3 m high in the south, 7.4 in the north
# colour and strength of the light in the stone: it reaches the eye through a hand's breadth of olivine
TINTS = {"honey": (4.00, 2.15, .20), "olive": (1.75, 2.45, .24), "amber": (3.30, 1.36, .10), "night": (.95, .86, .12)}


class Wall:
    """The outer wall that leans into the vault, as a sheet: s metres along, f from 0 at its foot to 1 where the vault takes over."""

    def __init__(self):
        self.a = np.linspace(A0 - .4, A1 + .4, 241)
        self.f = np.linspace(0, 1, 121)
        fine = np.linspace(0, 1, 721)
        ro = outer(self.a)
        r, y, self.long = np.zeros((241, 121)), np.zeros((241, 121)), np.zeros(241)
        for i, q in enumerate(ro):
            top = float(vault(q - 1.65)) - Y
            h = KERB + (top - KERB) * fine
            k = q - 1.65 * np.maximum(0, (h - (top - 1.875)) / 1.875) ** 2.6
            m = np.r_[0, np.cumsum(np.hypot(np.diff(k), np.diff(h)))]
            self.long[i] = m[-1]
            r[i], y[i] = np.interp(self.f * m[-1], m, k), np.interp(self.f * m[-1], m, h)
        d = np.linalg.norm(np.diff(pt(ro, self.a, 0), axis=0), axis=1)
        self.s = np.r_[0, np.cumsum(d)]
        self.wide = float(self.s[-1])
        P = pt(r, self.a[:, None], Y + y)
        ds, df = np.gradient(P, self.s, axis=0), np.gradient(P, axis=1)
        side, rise = unit(ds), unit(df)
        n = unit(np.cross(rise, side))
        n *= np.sign((n * -P * [1, 0, 1]).sum(-1, keepdims=True))
        self.at = RegularGridInterpolator((self.s, self.f), np.concatenate([P, side, rise, n], -1))
        self.len = lambda s: np.interp(s, self.s, self.long)

    def bearing(self, s):
        return np.interp(s, self.s, self.a)

    def place(self, a):
        return np.interp(a, self.a, self.s)

    def world(self, p, n, high=HIGH):
        q = self.at(np.stack([np.clip(p[:, 0], 0, self.wide), np.clip(p[:, 1] / high, 0, 1)], 1))
        P, side, rise, out = q[:, :3], q[:, 3:6], q[:, 6:9], q[:, 9:]
        return P + out * p[:, 2:], n[:, :1] * side + n[:, 1:2] * rise + n[:, 2:] * out

    def flat(self, p, high=HIGH):
        """True metres on the wall, for the pictures."""
        return np.stack([p[:, 0], p[:, 1] / high * self.len(p[:, 0])], 1)


WALL = Wall()
STAND = {s["id"]: s for s in P_["stands"] if s["level"] == ME}
CALM = [math.degrees(math.atan2(STAND[f"sky-east-{k}"]["x"], -STAND[f"sky-east-{k}"]["z"])) for k in range(8, 13)]
# the great window: a whole bay from the floor to the vault, sawn thin and held against the light; what is left of the river runs away from it to the north
BAY = (126.0, 163.0)
FROM, TO = (float(WALL.place(a)) for a in BAY)


def bay(s, y):
    """How far a place lies inside the window, in metres; its border goes its own way, as the stones do."""
    return min(s - FROM - .55 * math.sin(y * 1.5 + .6) - .30 * math.sin(y * 3.9), TO - s - .40 * math.sin(y * 1.8 + 2))


# where light stands behind the wall: one river in three arms, from the south door to the north; bearing, height, half width
DRIFTS = [[(127, 3.6, .60), (122, 3.9, .42), (116, 3.7, .30), (110, 3.2, .26), (104, 2.4, .30), (99.5, 1.9, .20)],
          [(70, 3.6, .20), (64, 3.1, .28), (58, 3.4, .22), (52, 3.9, .14)]]
RIVER = []
for d in DRIFTS:
    q = np.array(d, float)
    t = np.linspace(0, len(q) - 1, 80)
    RIVER.append(np.stack([WALL.place(np.interp(t, range(len(q)), q[:, 0])), *(np.interp(t, range(len(q)), q[:, i]) for i in (1, 2))], 1))
RIVER = np.concatenate(RIVER)


def light(s, y):
    d = np.hypot(RIVER[:, 0] - s, RIVER[:, 1] - y)
    i = int(np.argmin(d / RIVER[:, 2]))
    k = d[i] / RIVER[i, 2]
    if bay(s, y) > -.2:                              # the light stands behind the middle of the window
        return 1.3, math.atan2(2.4 - y, .5 * (FROM + TO) - s) + 1.1 * math.sin(s * 2.3 + y * 3.1)
    return float(np.exp(-.69 * k ** 2)), math.atan2(RIVER[i, 1] - y, RIVER[i, 0] - s)


def dense(s, y):
    if bay(s, y) > 0:
        return 2.0
    k = light(s, y)[0]
    near = .006 + .16 * math.exp(-max(0, -bay(s, y)) / .7)
    near +=  1.15 * float(smooth(.05, .62, k)) if k <= 1 else 0  # dark stones lie along the river; beyond it the iron is bare but for a few
    for a in CALM:                                   # behind every work nothing at all
        near *= min(1, (((s - WALL.place(a)) / 1.7) ** 2 + ((y - 1.45) / 1.6) ** 2) ** 2)
    return near * float(smooth(4.9, 4.0, y))          # none where the wall bends over: there they would be seen stretched


def big(s, y):
    if bay(s, y) > 0:                                # from the size of a hand to two metres
        return min(1.0, .16 + .85 * bay(s, y), .30 + .8 * y)
    return .34 if y > .8 else .24


def tint(q):
    if not q["lit"]:
        return "night"
    if q["much"] > 1:                                # honey in the heart of the window, green towards its border
        s, y = q["at"]
        v = q["dice"][0] + .22 * math.sin(s * .9 + 1.0) * math.cos(y * 1.1) + .10 * min(3, max(0, bay(s, y))) - .15
        return "amber" if q["dice"][1] < .13 else "honey" if v > .52 else "olive"
    v = q["dice"][0] + .25 * (q["much"] - .75)
    return "honey" if v > .45 else "olive" if v > .12 else "amber"


# a crystal's picture is drawn once on each stone; four sizes of the same pictures keep it true to scale: name, middle radius in metres
CLASSES = (("a", .085), ("b", .178), ("c", .370), ("d", .770))


def sized(q):
    """The skin of a stone and its places in the picture, in metres."""
    c, mid = min(CLASSES, key=lambda v: abs(math.log(q["r"] / v[1])))
    return f"{tint(q)}-{c}", q["T"] * mid / (skins.REACH * skins.CELL)


def stones(R, sheet, world, flat, u0=0.0, skin="iron"):
    """Hands a slab over: polished face, reveals, stones."""
    (P, N, I), (Q, M, T, J), S = sheet
    p, n = world(P, N)
    R.add(skin, p, n, flat(P) + [u0, 0], I, L=flat(P), dens=.9)
    p, n = world(Q, M)
    R.add("top", p, n, T, J, L=flat(Q) + Q[:, 2:] * [.8, .8], dens=.6)
    count = {}
    for q in S:
        k = tint(q)
        count[k] = count.get(k, 0) + 1
        p, n = world(q["P"], q["N"])
        name, T = sized(q)
        R.add(name, p, n, T, q["I"], L=q["P"][:, :2], dens=.5)
    if skin != "dark":
        pools(R, S, world)
    print(len(S), "crystals", count, "faces: iron", len(I) + len(J), "stone", sum(len(q["I"]) for q in S))


POOL = {"honey": (1, .55, .08), "olive": (.60, 1, .09), "amber": (1, .38, .05)}


def pools(R, S, world, most=40):
    """The stones throw their colour on the floor: each larger one a pool of its own size and tint, soft, for its lamp is as wide as the stone; bright at the foot of the wall, gone after two metres; the mirror picture of the stones beside it is the stronger one."""
    some = sorted((q for q in S if q["lit"] and q["r"] > .13 and .3 < q["at"][1] < 2.4), key=lambda q: -q["r"] * (1.25 - q["at"][1] / 5))[:most]
    for q in some:
        s, y = q["at"]
        p, n = world(np.array([[s, y, .16]]), np.array([[0., 0, 1]]))
        p, out = p[0], unit(n[0] * [1, 0, 1])
        h = p[1] - Y
        to = p + out * (.14 + .70 * h)
        power = 6.5 * (1 - h / 5.2) * math.pi * (q["r"] + .13 * h) ** 2 / .8
        beam(R, p, [to[0], Y, to[2]], power, POOL[tint(q)], (q["r"] * 1.1,) * 2, 24, gleam=False)
    print("pools", len(some), "radii", round(some[-1]["r"], 2), "to", round(some[0]["r"], 2), "metres,", round(sum(l["power"] for l in R.lamps[-len(some):])), "W")


# the great ones are rare, so that many sizes lie side by side; in the window the stones fill their room and leave only a web of iron
EAST = dict(seed=7, least=.092, most=1.0, tries=60000, step=lambda y: .15 if y < 2.8 else .20, rare=lambda r, s, y: 1 if r < .22 else .34 if r < .45 else .05 if bay(s, y) > 0 else 1,
            swell=lambda s, y, r: 1 if bay(s, y) <= 0 else 1.30 if r < .4 else 1.08)


def east_wall(R):
    stones(R, slab(WALL.wide, HIGH, dense, big, light, **EAST), WALL.world, WALL.flat)


# a few stones that strayed over from the east: bearing (mirrored), height, reach, and whether light stands behind them
STRAYS = [(165, 1.2, .8, 1), (160, 2.3, .6, 1), (149, 2.9, .5, 0), (137, 1.2, .5, 1), (116, 3.1, .4, 0), (77, 2.6, .45, 1), (48, 1.0, .5, 0), (36, 2.5, .5, 1), (18, 1.4, .8, 1)]


def west_wall(R):
    at = [(float(WALL.place(a)), y, w, k) for a, y, w, k in STRAYS]
    near = lambda s, y: max(at, key=lambda q: -math.hypot(q[0] - s, q[1] - y) / q[2])

    def there(s, y):
        q = near(s, y)
        return .5 * float(np.exp(-1.6 * ((q[0] - s) ** 2 + (q[1] - y) ** 2) / q[2] ** 2) * smooth(4.0, 3.4, y))

    def shine(s, y):
        q = near(s, y)
        return (.8 if q[3] and math.hypot(q[0] - s, q[1] - y) < q[2] else .3), math.atan2(q[1] - y, q[0] - s)
    stones(R, slab(WALL.wide, HIGH, there, lambda s, y: .30, shine, seed=12, step=lambda y: .20 if y < 2.8 else .30, tries=9000), WALL.world, WALL.flat, skin="dark")


def swept(R, skin, r, sign, prof, n=64, a0=A0 - .1, a1=A1 + .1, dens=.7, y=0.0):
    a = np.linspace(a0, a1, n + 1)
    C = pt(r(a), a, Y + y)
    d = unit(np.gradient(C, axis=0))
    S = np.stack([d[:, 2], 0 * a, -d[:, 0]], 1)
    S *= np.sign((S * pt(1, a, 0)).sum(1, keepdims=True)) * sign
    R.swept(skin, C, S, prof, dens=dens)


LEDGE = 3.55
inner = lambda a: IN + 0 * np.asarray(a, float)


def shaft_side(R):
    a = np.linspace(A0 - .3, A1 + .3, 49)
    for i in range(6):
        for y0, y1, k in ((KERB, LEDGE, 2), (LEDGE + .1, 8.7, 3)):
            R.surface("dark", lambda u, v: pt(IN, u, Y + y0 + (y1 - y0) * v), a[i * 8:i * 8 + 9], np.linspace(0, 1, k + 1), lambda P: P * [1, 0, 1], T=np.stack(np.meshgrid(np.radians(a[i * 8:i * 8 + 9]) * IN, y0 + (y1 - y0) * np.linspace(0, 1, k + 1)), -1))
    # one ledge the whole way: it hides the lamps that wash the wall below and the vault above
    swept(R, "steel", inner, 1, soften([(-.02, LEDGE - .005), (.20, LEDGE + .02, .008), (.215, LEDGE + .10, .008), (.19, LEDGE + .105, .004), (.17, LEDGE + .055), (-.02, LEDGE + .055)], .01), dens=.6)
    swept(R, "steel", inner, 1, soften([(.055, -.01), (.055, KERB, .012), (-.02, KERB + .004)], .012), dens=.6)


def doors(R):
    """The gallery's side of the two walls to the halls."""
    for a, s, c in ((A0, 1, DOORS["north"]), (A1, -1, DOORS["south"])):
        f = lambda r, y, a=a: pt(r, a, y + Y)
        n = unit(pt(1, a + 90 * s, 0))
        pierced(R, "dark", f, IN - .02, float(outer(a)) + .1, c, DOOR["w"], DOOR["spring"], DOOR["rise"], lambda x: vault(x) - Y + .30, n, side=3, rows=(2, 3), n=16)


def block(R, id_, high, r, sign, half):
    """A stand: a block sawn from the same iron, one corner cut off as the piece fell. All its sides are etched like the walls of the western half. Small things need three times the light points of a wall."""
    s = STAND[id_]
    x, z = abs(s["x"]) if "herald" not in id_ else s["x"], s["z"]
    R.stands[id_] = {"top": round(high, 3)}
    at = np.array([x, Y, z])
    if id_ not in GUEST and not ALL:                 # no work yet: its place is known, but nothing stands there
        return at + [0, high, 0]
    n = unit(np.array([x, 0, z])) * sign
    t = np.cross([0, 1.0, 0], n)
    rng = np.random.default_rng(sum(map(ord, id_)))
    (w, d), side = half, rng.choice([-1, 1])
    c = rng.uniform(.34, .56) * min(w, d)
    q = np.array([(w, d), (-w, d), (-w, -d + c), (-w + c * 1.4, -d), (w, -d)]) * [side, 1]      # the etched face first
    q = q if side > 0 else np.roll(q[::-1], -3, 0)
    return sawn(R, at, t, n, q, high, min(w, d))


def sawn(R, at, t, n, q, high, least):
    """A block of etched iron over an outline of any corners, given along t and n round its middle: bevelled edges, a dark top, a foot drawn in."""
    x, z, b = at[0], at[2], .007
    put = lambda p, y: at + p[..., :1] * t + p[..., 1:] * n + np.array([0, 1.0, 0]) * y
    m = len(q)
    e = unit(np.roll(q, -1, 0) - q)
    out = np.stack([e[:, 1], -e[:, 0]], 1)
    out *= np.sign((out * (q + np.roll(q, -1, 0))).sum(1, keepdims=True))
    A, B = q + e * b, np.roll(q, -1, 0) - e * b
    M = out[:, :1] * t + out[:, 1:] * n
    up, low, h = np.array([0, 1.0, 0]), .05, high - b
    for k in range(m):
        j, long2 = (k + 1) % m, float(np.hypot(*(B[k] - A[k])))
        face = "block"
        P = np.stack([put(np.stack([A[k], B[k]]), low), put(np.stack([A[k], B[k]]), h)])
        T = np.array([[(0, low), (long2, low)], [(0, h), (long2, h)]]) + [x * 1.7 + k, z * .3]
        R.add(face, P, np.broadcast_to(M[k], P.shape), T, look=M[k], dens=3.9)
        P = np.stack([put(np.stack([B[k], A[j]]), low), put(np.stack([B[k], A[j]]), h)])
        R.add("top", P, np.broadcast_to(np.stack([M[k], M[j]]), P.shape), np.array([[(0, low), (.01, low)], [(0, h), (.01, h)]]), look=np.broadcast_to(np.stack([M[k], M[j]]), P.shape), dens=1.8)
        for a, a2, n1, n2, g in ((A[k], B[k], k, k, long2), (B[k], A[j], k, j, .01)):
            P = np.stack([put(np.stack([a, a2]), h), put(np.stack([a - out[n1] * b, a2 - out[n2] * b]), high)])
            N = np.stack([np.stack([M[n1], M[n2]]), np.stack([up, up])])
            R.add("top", P, N, np.array([[(0, 0), (g, 0)], [(0, .01), (g, .01)]]), look=N, dens=1.8)
        s2 = 1 - .045 / least
        P = np.stack([put(np.stack([q[k], q[j]]) * s2, 0), put(np.stack([q[k], q[j]]) * s2, low + .002)])
        R.add("top", P, np.broadcast_to(M[k], P.shape), np.array([[(0, 0), (long2, 0)], [(0, low), (long2, low)]]), look=M[k], dens=1.5)
    ring = np.concatenate([np.stack([A[k] - out[k] * b, B[k] - out[k] * b]) for k in range(m)])
    k = np.arange(len(ring))
    P = np.r_[ring, [ring.mean(0)]]
    R.add("top", put(P, high), np.tile(up, (len(P), 1)), P + [x, z], np.stack([k, np.roll(k, -1), np.full(len(k), len(k))], 1), dens=4.0)
    return at + [0, high, 0]


# where the forks take the tube, measured on the model: along it from its middle, half its thickness there, how high its axis lies over its lowest point and how far behind the middle
FORKS = {"sky-east-7": ((-.05, .0422, .0523, -.0003), (.16, .0467, .0508, -.0028))}
RISE = .075


def cradle(R, id_, top, sign):
    """Two forged forks in the dark iron of the block's top. The work lies in them, level and along the face to the visitor. Gives the place of its lowest point."""
    n = unit(np.array([top[0], 0, top[2]])) * sign
    t = np.cross([0, 1.0, 0], n)
    up = np.array([0, 1.0, 0])
    for u, half, axis, back in FORKS[id_]:
        foot = top + t * u + n * back
        c = foot + up * (RISE + axis)
        w = half + .0065
        R.turned("top", soften([(.030, 0), (.030, .005, .002), (.012, .010, .004), (.0075, .024)], .002, 2), foot, 28, dens=4.5)
        R.tube("top", [foot + up * .008, foot + up * (RISE + axis - w) * .5, c - up * w], [.0080, .0062, .0075], 8, dens=3.6)
        for e in (-1, 1):                            # an arm goes round to a little over the middle and curls away from the work
            g = np.linspace(0, math.radians(100), 11)
            arc = c + w * (np.sin(g)[:, None] * n * e - np.cos(g)[:, None] * up)
            k = np.linspace(.35, math.radians(200), 7)
            tip = arc[-1] + .010 * ((1 - np.cos(k))[:, None] * n * e + np.sin(k)[:, None] * up)
            R.tube("top", np.r_[arc, tip], np.r_[np.linspace(.0070, .0046, 11), np.linspace(.0042, .0026, 7)], 8, dens=3.6)
    return top + up * RISE


# half the distance of the two wires, and their way from the front to the back as (forward, up), beside the sections of the two watches measured on their scans
WIRES = {"sky-west-5": (.015, ((.0084, .0085), (.0080, .0040), (.0064, .0024), (0, .0023), (-.0068, .0024), (-.0086, .0050), (-.0087, .016), (-.0087, .029))),
         "sky-west-6": (.012, ((.0149, .0085), (.0144, .0035), (.0120, .0013), (.0040, .0012), (-.0040, .0013), (-.0066, .0040), (-.0086, .0100), (-.0113, .0200), (-.0127, .0290)))}


# the pedometer has a sprung clip under its back. On it the case would lean by ten degrees, so it lies level on four pins beside the clip, whose tip hangs two millimetres over the block.
# Its turn (rows first), how high it is lifted, and the pins: to the work's right, to the visitor, and their height; measured on the model
LEVEL = {"sky-west-4": dict(pose=[[.98450, .17537, 0], [-.17534, .98435, -.01745], [-.00306, .01718, .99985]], lift=.0061, pins=[(-.042, -.0205), (-.042, .0205), (.056, -.0215), (.056, .0215)], high=.0140)}


def holder(R, id_, top, sign):
    """What keeps a work from rolling or falling: a collar on three legs round the upright tube, two low arcs beside the round back of the watch."""
    n = unit(np.array([top[0], 0, top[2]])) * sign
    t, up = np.cross([0, 1.0, 0], n), np.array([0, 1.0, 0])
    way = lambda g, r: r * (np.sin(g)[:, None] * t + np.cos(g)[:, None] * n)
    if id_ == "sky-east-9":
        c, r = top + t * .0004 - n * .0065, .0255 + .0038
        R.tube("top", c + up * .118 + way(np.linspace(0, TAU, 33), r), .0028, 8, dens=3.6)
        for g in np.radians([60, 180, 300]):
            f = way(np.array([g]), 1.0)[0]
            R.tube("top", [c + f * .062 + up * .004, c + f * .040 + up * .060, c + f * r + up * .118], [.0042, .0032, .0028], 8, dens=3.6)
    if id_ == "sky-west-2" and second(id_):          # the socket behind the graphometer lies on a low bar
        c = top + n * (SECOND[id_][2] - .070)
        R.turned("top", soften([(.011, 0), (.011, .0022, .001), (.004, .0035)], .001, 2), c, 12, dens=3.6)
        R.tube("top", [c - t * .015 + up * .0068, c + up * .0068, c + t * .015 + up * .0068], .0034, 8, dens=3.6)
    for u, z in LEVEL.get(id_, {}).get("pins", ()):  # the west is built mirrored: the work's right is -t here
        R.turned("top", [(.0042, 0), (.0042, .0012), (.0024, .0024), (.0024, LEVEL[id_]["high"] - .0004), (.0018, LEVEL[id_]["high"]), (0, LEVEL[id_]["high"])], top - t * u + n * z, 10, dens=3.6)
    if id_ in WIRES:                                 # two bent wires under a watch that stands on its edge: a low tip before it, a long arm behind
        x, line = WIRES[id_]
        for e in (-1, 1):
            R.tube("top", [top + t * x * e + n * z + up * y for z, y in line], np.r_[.0009, np.full(len(line) - 2, .0012), .0009], 8, dens=3.6)
    if id_ == "sky-west-7":
        for g in (90, 270):
            R.tube("top", top + n * .006 + up * .0032 + way(np.radians(np.linspace(g - 42, g + 42, 13)), .0355), .0032, 8, dens=3.6)


def beam(R, at, to, power, colour, size=(.3, .3), spread=120, axis=None, gleam=True):
    R.lamps.append(dict(at=[float(v) for v in at], to=[float(v) for v in to], power=power, colour=list(colour), size=list(size), spread=spread, kind="beam", **({} if gleam else {"dark": True}), **({"long": [float(v) for v in axis]} if axis is not None else {})))


def for_work(R, top, high, power, sign=1, side=.8, wide=.1, n=None):
    """Two narrow lamps, hardly wider than the work, so that its metal is the brightest thing round it from ten metres too: one from above, one lower along the walk, whose light the metal throws back to who comes from afar and which leaves no bright spot on the wall behind. sign: 1 when the visitor stands farther out than the work."""
    q = top + [0, high / 2, 0]
    n = unit(np.array([q[0], 0, q[2]])) * sign if n is None else n
    t = np.cross([0, 1, 0], n)
    for off, share in ((n * 1.05 + t * side + [0, 2.1, 0], .75), (n * .75 - t * math.copysign(1.85, side) + [0, 1.05, 0], .55)):
        far = float(np.linalg.norm(off))
        spread = float(np.clip(1.9 * math.degrees(2 * math.atan((max(high, wide) / 2 + .03) / far)), 13, 40))
        beam(R, q + off, q, power * share * (far / 2.48 * math.tan(math.radians(spread / 2)) / math.tan(math.radians(18 if high < .6 else 30))) ** 2, SOFT, (.06, .06), spread)


# what is known of each stand: height of the drum for the work that is to come there, height of the work, its lamp
SIZES = {"east": {1: (1.12, .073), 2: (.98, .265), 3: (.95, .34), 4: (.98, .275), 5: (.92, .40), 6: (.90, .43), 7: (1.05, .20), 8: (.82, .49), 9: (.95, .40), 10: (.80, .51), 11: (.16, 1.79), 12: (.82, .38)},
         "west": {1: (1.12, .06), 2: (1.08, .01), 3: (1.10, .116), 4: (1.10, .034), 5: (1.12, .06), 6: (1.12, .055), 7: (1.10, .125), 8: (1.10, .08), 9: (.85, .51), 10: (.88, .19), 11: (.92, .35), 12: (1.10, .092)}}
# width and depth of the works as measured (issue 9, 8086672573, 8086744239, 8086928199); their blocks are cut to them. The sizes of works that are not packed yet come from their records
MEASURED = {"sky-east-1": (.13, .08), "sky-east-2": (.12, .12), "sky-east-5": (.385, .253), "sky-east-6": (.49, .48), "sky-east-7": (.46, .11), "sky-east-8": (.313, .305), "sky-east-9": (.07, .06),
            "sky-east-10": (.414, .304), "sky-east-11": (.76, .67), "sky-east-12": (.20, .26), "sky-east-3": (.332, .175), "sky-east-4": (.09, .08), "sky-west-1": (.042, .064), "sky-west-2": (.355, .30), "sky-west-9": (.17, .17), "sky-west-3": (.21, .19), "sky-west-4": (.151, .056),
            "sky-west-5": (.06, .02), "sky-west-6": (.05, .03), "sky-west-7": (.087, .051), "sky-west-8": (.13, .13), "sky-west-10": (.371, .369), "sky-west-11": (.18, .12), "sky-west-12": (.084, .109)}


def cut(id_, r):
    """Half the width and depth of a block: a hand's breadth more than its work, never thinner than a post."""
    if id_ not in GUEST and id_ not in MEASURED:
        return .72 * r, .72 * r
    w, _, d = GUEST[id_][1] if id_ in GUEST and id_ not in SECOND else (MEASURED[id_][0], 0, MEASURED[id_][1])
    return tuple(max(.13, v / 2 + .08) for v in (w, d))


LAMP = {"sky-west-12": 7.5, "sky-west-10": 19, "sky-west-9": 16, "sky-west-4": 5.6, "sky-east-2": 3.2, "sky-west-11": 7, "sky-west-5": 5.5, "sky-west-6": 5, "sky-west-3": 5, "sky-west-2": 5.6, "sky-east-3": 5.5, "sky-east-4": 5, "sky-east-5": 10, "sky-east-6": 8.5, "sky-east-7": 8.5, "sky-east-8": 8, "sky-east-9": 8, "sky-east-10": 5.2, "sky-east-11": 15}      # where the measured brightness asks for another lamp
# which work stands where
PLACE = {"sky-herald-south": "ef00e052", "sky-herald-north": "2ca7ae8b",
         **{f"sky-east-{k}": w for k, w in enumerate("45cf60e5 d15e8aac 526ba97f 0be9c38a 1cd8e324 47a8a79e bf69eb00 ec93d69f acefc3a7 41e23659 51fbdc98 37fd0d10".split(), 1)},
         **{f"sky-west-{k}": w for k, w in enumerate("c8c5919f 4c5a3594 c5d25a49 06da2877 73481300 943e853d b955b057 b607847a 677d8dac b7cc6215 12875262 98b148ff".split(), 1)}}
SECOND = {"sky-west-2": ("7ecf05ed", .10, -.065)}       # a stand with two works: the second one, how far the first stands before the middle, and the second behind it
TURNED = {"sky-west-10": 0, "sky-herald-south": 180, "sky-herald-north": 0}     # all others turn their front to the visitor


JOB = json.loads((Path(__file__).resolve().parent / "job.json").read_text(encoding="utf-8"))
ALL, skip = JOB.get("all", False), JOB.get("skip", [])      # "all": also the blocks whose works are not here yet, for a drawing


def guests():
    """A stand and its lamps come by themselves with their work: its row in works.json and its file in the releases. "skip" in job.json holds one back. Where no works are unpacked at all, as on a desk, the rows are enough."""
    rows, box, out = {w["id"]: w for w in form.LISTED.get(ME, [])}, form.BELLS / "works", {}
    for id_, w in PLACE.items():
        if w in rows and w not in skip and (not box.exists() or (box / w / "info.json").exists()):
            if id_ in SECOND and (SECOND[id_][0] not in rows or box.exists() and not (box / SECOND[id_][0] / "info.json").exists()):
                print(id_, "without its second work", SECOND[id_][0])
            out[id_] = (w, tuple(round(rows[w][k], 3) for k in ("width", "height", "depth")), TURNED.get(id_))
    print("works here:", ", ".join(f"{k} {v[0]}" for k, v in out.items()), "| still to come:", ", ".join(k for k in STAND if k not in out))
    return out


GUEST = guests()


def second(id_):
    """The size of the second work of a stand, if it is here."""
    w = SECOND[id_][0]
    row = next((q for q in form.LISTED.get(ME, []) if q["id"] == w), None)
    box = form.BELLS / "works"
    return tuple(round(row[k], 3) for k in ("width", "height", "depth")) if row and w not in skip and (not box.exists() or (box / w / "info.json").exists()) else None


def gallery(R, west):
    side = "west" if west else "east"
    ground(R, lambda a: IN + 0 * a, lambda a: outer(a) + .06, A0 - .28, A1 + .28, Y, n=48, parts=8, skin="floor", rows=3)
    if west:
        west_wall(R)
    else:
        east_wall(R)
    dome_(R, "vault", vault, lambda a: 0 * a + IN - .02, lambda a: outer(a) - 1.62, A0 - .28, A1 + .28, 6, na=8, nr=8)
    shaft_side(R)
    evening(R, IN, 1, A0, A1, 8.36, 64)
    for a in np.linspace(24, 156, 7):
        beam(R, pt(IN + .06, a, Y + 8.30), pt(IN + 5, a, Y + 5.6), 12, COOL, (3.4, .04), 160, unit(pt(1, a + 90, 0)))
    swept(R, "steel", outer, -1, soften([(.07, -.01), (.07, KERB, .014), (-.03, KERB + .006)], .012), dens=.6)
    doors(R)
    for k, (high, tall) in SIZES[side].items():
        id_ = f"sky-{side}-{k}"
        top = block(R, id_, high, .36 if k <= 7 else .56, 1 if k <= 7 else -1, cut(id_, .36 if k <= 7 else .56))
        if id_ not in GUEST and not ALL:
            continue
        sign = 1 if k <= 7 else -1
        if id_ in GUEST:
            tall = GUEST[id_][1][1]
            holder(R, id_, top, sign)
        if id_ in FORKS:
            top = cradle(R, id_, top, 1 if k <= 7 else -1)
        for_work(R, top, tall, LAMP.get(id_, 4 if tall < .6 else 16), 1 if k <= 7 else -1, .8 if k % 2 else -.8, GUEST[id_][1][0] if id_ in GUEST and id_ not in SECOND else MEASURED.get(id_, (.1,))[0])
        if id_ in GUEST:
            w, size, turn = GUEST[id_]
            if turn is None:                         # its front to the visitor, who stands farther out before the inner stands, farther in before the outer ones
                e = 1 if k <= 7 else -1
                turn = round(math.degrees(math.atan2(e * STAND[id_]["x"], e * STAND[id_]["z"])), 1)
            n = unit(np.array([top[0], 0, top[2]])) * sign
            two = second(id_) if id_ in SECOND else None
            flat = LEVEL.get(id_)
            R.guests.append(dict(stand=id_, work=w, at=[float(v) for v in top + (n * SECOND[id_][1] if id_ in SECOND else 0) + (np.array([0, flat["lift"], 0]) if flat else 0)], size=size, turn=turn, **({"pose": flat["pose"]} if flat else {})))
            if two:
                R.guests.append(dict(stand=id_, work=SECOND[id_][0], at=[float(v) for v in top + n * SECOND[id_][2]], size=two, turn=turn))
    warm = .85
    for a in np.linspace(22, 158, 8):                # broad and soft, from under the vault: along the outer wall, and back to the shaft's
        ro = float(outer(a))
        t = unit(pt(1, a + 90, 0))
        mild = 1 if west else .35 if BAY[0] - 4 < a < BAY[1] + 4 else .8      # before the window the wall itself stays dark
        beam(R, pt(ro - 3.4, a, float(vault(ro - 3.4)) - .35), pt(ro, a, Y + 1.7), 95 * mild, MOON, (3.6, .5), 120 if west else 92, t)
        beam(R, pt(IN + .12, a, Y + LEDGE + .16), pt(IN + 2.2, a, Y + 8.0), 40 * warm, COOL, (2.6, .05), 150, t)
        beam(R, pt(IN + .15, a, Y + LEDGE - .03), pt(IN + .02, a, Y + 1.2), 9 * warm, SOFT, (2.6, .04), 130, t)
        beam(R, pt(15.8, a, float(vault(15.8)) - .4), pt(IN, a, Y + 1.8), 34 * warm, MOON, (2.8, .4), 110, t)
    if west:
        star_plate(R)
    else:
        for a in np.linspace(20, 160, 10):           # along the polished iron, close: every plate answers in its own way
            ro = float(outer(a))
            h = float(vault(ro - 1.65)) - Y
            beam(R, pt(ro - .85, a, Y + h - .9), pt(ro - .10, a, Y + 1.0), 13, SOFT, (3.6, .06), 110, unit(pt(1, a + 90, 0)))


def evening(R, r, sign, a0, a1, y, n):
    """A narrow pale line of evening under the vault: it tells how the room bends and where one is."""
    swept(R, "evening", lambda a: r + 0 * np.asarray(a, float), sign, [(.012, y - .013), (.012, y + .013)], n=n, a0=a0, a1=a1, dens=.3)


PLATE = dict(a=105.0, r=16.1, y=3.95, lean=28.0)


def star_plate(R):
    """It hangs over the way between the vault and the visitor, turned a little to the one who comes from the south; one small lamp above it throws its stars on the floor."""
    q = PLATE
    c = pt(q["r"], q["a"], Y + q["y"])
    t, v = unit(pt(1, q["a"] + 90, 0)), unit(pt(1, q["a"], 0))
    up_ = unit(np.array([0, 1.0, 0]) * math.cos(math.radians(q["lean"])) - t * math.sin(math.radians(q["lean"])))
    e1 = v
    e2 = np.cross(up_, e1)                           # the west is built as a mirror image: there the stars lie on the floor as they stand in the sky
    plate(R, "steel", c, e1, e2)
    for g in (30, 150, 270):
        p = c + (e1 * math.cos(math.radians(g)) + e2 * math.sin(math.radians(g))) * (RIM - .01)
        R.tube("steel", [p, p + [0, .02, 0], [p[0], float(vault(math.hypot(p[0], p[2]))) + .03, p[2]]], .006, 6, dens=.2)
    g = np.linspace(0, TAU, 97)[:, None]
    R.tube("evening", c - up_ * .031 + (e1 * np.cos(g) + e2 * np.sin(g)) * (RIM - .012), .0045, 5, dens=.2)
    lamp = c + up_ * 3.9
    lamp[1] = min(lamp[1], float(vault(math.hypot(lamp[0], lamp[2]))) - .12)
    beam(R, lamp, c, 1150, (1, .88, .70), (.020, .020), 63)
    beam(R, c + up_ * .25, c + up_ * 3, 130, (1, .92, .80), (2.4, 2.4), 150, e1, gleam=False)      # and the vault over it is bright, so its stars shine from every side
    beam(R, c - up_ * 1.0 + t * 3.4 - [0, 1.2, 0], c, 34, COOL, (1.2, .5), 80)      # its underside is seen from the south


def halls(R):
    flat = lambda P: np.stack([P[..., 0], -P[..., 2]], -1)
    for part, z in (("north", 0), ("south", 180)):
        R.part, c = part, DOORS[part]
        a = np.linspace(z - LOBBY - .3, z + LOBBY + .3, 9)
        P = np.stack([pt(r, a, Y) for r in np.linspace(IN, EDGE + .05, 5)])
        R.add("floor", P, np.broadcast_to([0, 1, 0], P.shape), flat(P), look=(0, 1, 0))
        dome_(R, "vault", vault, lambda a: 0 * a + IN - .02, lambda a: 0 * a + EDGE + .1, z - LOBBY - .3, z + LOBBY + .3, 2, na=5, nr=10)
        for s in (-1, 1):
            b, b2 = z + s * LOBBY, z + s * A0
            f, g = (lambda r, y, b=b: pt(r, b, y + Y)), (lambda r, y, b2=b2: pt(r, b2, y + Y))
            n = unit(pt(1, b - 90 * s, 0))
            pierced(R, "dusk", f, IN - .02, EDGE + .1, c, DOOR["w"], DOOR["spring"], DOOR["rise"], lambda x: vault(x) - Y + .30, n, side=4, rows=(2, 3), n=16)
            a, x = np.linspace(b, b2, 3), np.linspace(c - DOOR["w"], c + DOOR["w"], 4)
            P = pt(x[:, None], a[None], Y + .001)            # the floor goes on through the thickness of the wall
            R.add("floor", P, np.broadcast_to([0, 1, 0], P.shape), flat(P), look=(0, 1, 0))
            reveal(R, "steel", f, g, c, DOOR["w"], DOOR["spring"], DOOR["rise"], n=16, rows=2)
            k = np.linspace(b - s * .02, b2 + s * .02, 4)
            for x0, x1 in ((IN + .02, c - DOOR["w"] - .02), (c + DOOR["w"] + .02, EDGE)):
                C = pt(np.linspace(x0, x1, 3), b, Y)
                R.swept("steel", C, np.repeat(n[None], 3, 0), soften([(.055, -.01), (.055, KERB, .012), (-.02, KERB + .004)], .012), dens=.6)
        arc = lambda r: (lambda x, y: pt(r, z + np.degrees(x / r), y + Y))
        n = pt(1, z, 0)
        gate_wall(R, "dusk", z, Y, float(vault(IN)) - Y + .3, math.radians(LOBBY + .2) * IN)
        x1 = math.radians(LOBBY + .2) * EDGE
        high = float(vault(EDGE)) - Y
        cut = 1.95 if part == "south" else x1
        # the river begins beside the way in: in the south the left part of the end wall is pallasite already
        pierced(R, "gate", arc(EDGE), -cut if part == "south" else -x1, x1, 0, *PASS, lambda x: 0 * x + high + .3, -n, side=3, rows=(2, 3), n=8)
        reveal(R, "steel", arc(EDGE), arc(EDGE + .05), 0, *PASS, n=8, rows=2)
        if part == "south":
            wide = x1 - cut
            river = lambda s, y: (1.45 * float(np.exp(-.69 * ((y - 1.35 - .35 * s) / .85) ** 2)), math.atan2(1.35 + .35 * s - y, .4))
            full = lambda s, y: min(1, .05 + .85 * river(s, y)[0]) * float(smooth(wide - .1, wide - 1.3, s) * smooth(3.6, 2.9, y))

            def world(p, n, a0=180 - math.degrees(x1 / EDGE)):
                a = a0 + np.degrees(p[:, 0] / EDGE)
                out, along = -pt(1, a, 0), pt(1, a + 90, 0)
                return pt(EDGE, a, Y + p[:, 1]) + out * p[:, 2:], n[:, :1] * along + n[:, 1:2] * [0, 1, 0] + n[:, 2:] * out
            stones(R, slab(wide, high + .1, full, lambda s, y: .42, lambda s, y: (max(1.02, river(s, y)[0]), river(s, y)[1]), seed=21, tries=7000), world, lambda p: p[:, :2], 1.3, skin="gate")
        evening(R, EDGE, -1, z - LOBBY + .2, z + LOBBY - .2, high - .07, 12)
        evening(R, IN, 1, z - LOBBY + .4, z + LOBBY - .4, 8.36, 8)
        for s in ("south", "north"):
            if s == part and f"sky-herald-{s}" in GUEST:
                top = block(R, f"sky-herald-{s}", .92 if s == "south" else .62, .36 if s == "south" else .50, -1, (.26, .22) if s == "south" else (.54, .25))
                w, size, turn = GUEST[f"sky-herald-{s}"]
                R.guests.append(dict(stand=f"sky-herald-{s}", work=w, at=[float(v) for v in top], size=size, turn=turn))
                for_work(R, top, size[1], 4.6 if s == "south" else 17, -1, .8, size[0])
        for r, to, y, p, col in ((15.0, 23.4, 1.6, 90, SOFT), (18.6, 11.4, 2.0, 80, SOFT)):
            beam(R, pt(r, z, float(vault(r)) - .4), pt(to, z, Y + y), p, col, (3.0, .5), 130)
        for q in (-1, 1):                            # the side walls with the ways to the galleries, and the vault from above the gates
            beam(R, pt(17.2, z - q * 3, float(vault(17.2)) - .5), pt(17.2, z + q * LOBBY, Y + 2.0), 45, SOFT, (3.0, .5), 140, pt(1, z, 0))
        for r, to in ((IN + .35, 15.5), (EDGE - .35, 18.5)):
            beam(R, pt(r, z, Y + 3.75), pt(to, z, float(vault(to))), 22, COOL, (2.4, .1), 165, unit(pt(1, z + 90, 0)), gleam=False)


def landing(R):
    """The stairs' landing behind each door, as a stand-in for drawing and bake only: it belongs to the stairs' maker, and so do its lanterns. Its light falls through our door."""
    ramp = P_["lay"][ME]["ramp"]
    for z in (0, 180):
        n, t = into(z), unit(pt(1, z + 90, 0))
        q = lambda r, x, y: n * r + t * x + np.array([0, Y + y, 0])
        for name, skin, c, look in (("floor", "floor", [(EDGE + .05, -1.95, 0), (EDGE + .05, 1.95, 0), (ramp + 2.4, 1.95, 0), (ramp + 2.4, -1.95, 0)], [0, 1., 0]),
                                    ("top", "vault", [(EDGE + .05, -1.95, 3), (EDGE + .05, 1.95, 3), (ramp + 2.4, 1.95, 3), (ramp + 2.4, -1.95, 3)], [0, -1., 0]),
                                    ("end", "vault", [(ramp + 2.4, -1.95, 0), (ramp + 2.4, 1.95, 0), (ramp + 2.4, 1.95, 3), (ramp + 2.4, -1.95, 3)], -n),
                                    ("left", "vault", [(EDGE + .05, -1.95, 0), (ramp + 2.4, -1.95, 0), (ramp + 2.4, -1.95, 3), (EDGE + .05, -1.95, 3)], t),
                                    ("right", "vault", [(EDGE + .05, 1.95, 0), (ramp + 2.4, 1.95, 0), (ramp + 2.4, 1.95, 3), (EDGE + .05, 1.95, 3)], -t)):
            P = np.array([q(*v) for v in c])
            I = np.array([[0, 1, 2], [0, 2, 3]])
            if np.cross(P[1] - P[0], P[2] - P[0]) @ np.asarray(look) < 0:
                I = I[:, ::-1]
            T = np.stack([(P - P[0]) @ unit(P[1] - P[0]), (P - P[0]) @ unit(P[3] - P[0])], 1)
            R.only[f"only-landing-{name}-{z}"] = dict(P=P, N=np.broadcast_to(np.asarray(look, float), P.shape), T=T, I=I, skin=f"{skin}.{'south' if z else 'north'}")
        for side in (-1, 1):
            R.lamps.append(dict(name="landing", kind="lamp", at=[float(v) for v in q(ramp + 1.1, side * 1.8, 1.5)], power=85, colour=[1, .74, .45], size=.08, seen=True))      # in the panorama only: the engine must not light them twice


def room():
    R = Room(ME)
    R.part = "east"
    gallery(R, False)
    W = Room("w")
    gallery(W, True)
    R.mirrored(W.rows, "west")
    R.stands |= W.stands
    flip = lambda v: [-v[0], v[1], v[2]]
    R.lamps += [{**l, **{k: flip(l[k]) for k in ("at", "to", "long") if k in l}} for l in W.lamps]
    R.guests += [{**g, "at": flip(g["at"])} for g in W.guests]
    halls(R)
    landing(R)
    after(R)
    if JOB.get("group"):
        group(R)
    faces(R)
    return R


def after(R):
    """"beams" in job.json names the list that takes the place of the bake's lamps in the program, so that a drawing shows what the program will: each lamp gets the power it has there, and a lamp that only the list knows is added."""
    if not JOB.get("beams"):
        return
    want = json.loads((Path(__file__).resolve().parent / JOB["beams"]).read_text(encoding="utf-8"))
    mine = [l for l in R.lamps if not l.get("seen")]
    for l, b in zip(mine, want):
        assert np.allclose([l["at"], l.get("to", b["to"])], [b["at"], b["to"]], atol=2e-3), (l, b)
        l["power"] = float(np.dot(b["power"], l["colour"]) / np.dot(l["colour"], l["colour"]))
    for b in want[len(mine):]:
        k = max(b["power"])
        beam(R, b["at"], b["to"], k, [v / k for v in b["power"]], b["size"], b["spread"])
    print("lamps after", JOB["beams"], len(mine), "and", len(want) - len(mine), "more")


# the instrument maker's bench in the southern hall: one long piece of the iron, sawn in three, which one can walk round. On it stands what we model ourselves (yantra.py).
# Of each piece: how far it reaches out from the shaft's axis, and its height. The cuts between them run aslant.
SOUTH, FACE = 62, -58                               # so far are the great sundial and the drum turned, that one looks into the quadrants and onto a dial
BENCH = dict(a=180 - LOBBY, back=1.62, deep=.74, cuts=(18.55, 19.84, 21.14, 22.05), high=(.62, .76, .88), slant=(-.16, .10, -.12, .20), gap=.012)
# model, piece of the bench, metres along it from its middle, metres before its middle, turn against the front, height, width, lamp
ON_BENCH = [("samrat", 0, -.31, 0, SOUTH, .36, .56, 13), ("jai_prakash", 0, .33, .06, 0, .18, .41, 9), ("rama", 1, -.30, .10, 0, .13, .54, 11), ("nadivalaya", 1, .30, -.06, FACE, .28, .30, 12), ("astrolabe", 2, 0, 0, 0, .28, .84, 15)]
# two blocks by the way to the shaft and a low one by the gate. Each is kept for a work that comes as a scan; until it is there, one of our models stands on it, so that no place looks empty.
# work, place in the house, height of its block, half its width and depth, place it looks to, lamp; then the model: name, height of the block, size against the bench, its height and width, lamp, half the width and depth of its block where they differ
LATER = [("385fa9f0", (1.98, 12.30), .84, (.45, .22), (0, 12.68), 69, ("bhitti", .84, 1.15, .43, .70, 16)),
         ("b57c5788", (-1.98, 12.27), .78, (.34, .34), (0, 12.65), 8, ("digamsa", .78, 1.75, .20, .56, 14)),
         ("4b8e1759", (-3.52, 21.95), .42, (.34, .34), (0, 20.6), 70, ("altitude_ring", .30, 1, .62, .5, 44, (.40, .20))),
         ("met450513", (-1.45, 21.35), .95, (.22, .22), (0, 24.5), 11, ("nadivalaya", .95, 1, .28, .30, 12))]      # the ewer with the signs of the zodiac: alone by the way in, seen from all sides


def group(R):
    """What fills the floor of the southern hall. The way through it stays free: from the gate to the shaft over two metres wide, and the two ways to the galleries."""
    R.part = "south"
    rows = {w["id"]: w for w in form.LISTED.get(ME, [])}
    up = np.array([0, 1.0, 0])
    c = gola.sphere(R, Y)
    gola.night(R, Y, IN, LOBBY, vault, lambda x, d: 3.72 if d == 0 else 3.95 if abs(d + IN - DOORS["south"]) < DOOR["w"] + .25 else 2.9)
    # one lamp from the vault, small, so that the rings draw themselves on the floor; one along the hall, so that they stand on the wall; two for the metal itself
    beam(R, c + [.9, 5.4, -.5], c - [0, .5, 0], 76, SOFT, (.10, .10), 38)
    beam(R, c + [2.35, .75, 2.5], c, 30, WARM, (.08, .08), 62)
    beam(R, c + [-2.2, 2.6, 2.6], c, 30, SOFT, (.5, .2), 56)
    beam(R, c + [.6, 2.4, -2.8], c, 24, COOL, (.5, .2), 58)
    # the stars are caught by lamps close to the wall
    beam(R, pt(12.9, 180, Y + 7.6), pt(IN, 180, Y + 5.0), 21.5, SOFT, (3.0, .12), 120, gleam=True)
    for s in (-1, 1):
        beam(R, pt(13.6, 180 + s * 4, Y + 7.0), pt(14.4, 180 + s * LOBBY, Y + 4.9), 6.3, SOFT, (1.4, .12), 120, pt(1, 180, 0))
    q = BENCH
    along = unit(pt(1, q["a"], 0))
    n = unit(pt(1, q["a"] + 90, 0))                   # from the wall to the way
    t = np.cross(up, n)
    e = float(np.sign(t @ along))
    mids = []
    for k, high in enumerate(q["high"]):
        r0, r1 = q["cuts"][k] + q["gap"] / 2, q["cuts"][k + 1] - q["gap"] / 2
        s0, s1, d, h = q["slant"][k], q["slant"][k + 1], q["deep"] / 2, (r1 - r0) / 2
        at = pt((r0 + r1) / 2, q["a"], Y) + n * (q["back"] + d)
        c = np.array([(-h - s0 / 2, -d), (h - s1 / 2, -d), (h + s1 / 2, d), (-h + s0 / 2, d)]) * [e, 1]
        sawn(R, at, t, n, c if e > 0 else c[::-1], high, min(h, d))
        mids.append(at + up * high)
    for i, (name, k, u, v, turn, high, wide, power) in enumerate(ON_BENCH):
        top = mids[k] + along * u + n * v
        getattr(yantra, name)(yantra.Seat(R, top + up * .0004, n, turn))
        for_work(R, top, high, power, 1, .8 if i % 2 else -.8, wide, n)

    def alone(x, z, to, high, half):
        at = np.array([x, Y, z])
        n = unit(np.array([to[0] - x, 0, to[1] - z]))
        (a, b), c = half, .45 * min(half)
        sawn(R, at, np.cross(up, n), n, np.array([(a, b), (-a, b), (-a, -b + c), (-a + c * 1.4, -b), (a, -b)]), high, min(a, b))
        return at + up * high, n

    for i, (w, at, high, half, to, power, own) in enumerate(LATER):
        if w not in rows or form.BELLS.joinpath("works").exists() and not (form.BELLS / "works" / w / "info.json").exists():
            name, high, k, tall, wide, power, *other = own
            top, n = alone(*at, to, high, *(other or [half]))
            getattr(yantra, name)(yantra.Seat(R, top + up * .0004, n, size=k))
            for_work(R, top, tall, power, 1, .8, wide, n)
            continue
        top, n = alone(*at, to, high, half)
        size, k = tuple(round(rows[w][k], 3) for k in ("width", "height", "depth")), f"sky-hall-{i + 1}"
        R.stands[k] = {"top": high}
        R.guests.append(dict(stand=k, work=w, at=[float(v) for v in top], size=size, turn=round(math.degrees(math.atan2(n[0], n[2])), 1)))
        for_work(R, top, size[1], power, 1, .8, max(size[0], size[2]), n)
        if w == "met450513":                          # its back is seen as much as its front
            for_work(R, top, size[1], power * .5, 1, .8, max(size[0], size[2]), -n)


def faces(R):
    """For the program, in the form that Bronze and the Lamp write: which work stands on a stand, the place of its lowest point in the house, and which way it looks (degrees about the upright; 0 to +z, 90 to +x). "second" is the other work of a stand; "pose" a turn of the work in its own axes before that, rows first."""
    for g in R.guests:
        q = R.stands[g["stand"]]
        say = {"file": g["work"], "at": [round(float(v), 4) for v in g["at"]], "turn": round(float(g["turn"]) % 360, 2), **({"pose": g["pose"]} if "pose" in g else {})}
        q.update({"second": {"small": say}} if "small" in q else {"turn": say["turn"], "small": say})
    lost = [k for k, q in R.stands.items() if "small" not in q]
    assert not lost, lost


HULL = {"axis": [0, 0], "profile": [[23, round(Y, 2)], [22.5, round(Y + 4, 2)], [18, round(Y + 6.9, 2)], [IN, round(Y + 8.6, 2)]]}
CAPTURES = [{"file": f"cap-{i + 1}.npy", "at": [round(float(v), 2) for v in p]} for i, p in enumerate((pt(16.4, 48, Y + 2.2), pt(16.8, 98, Y + 2.2), pt(17.2, 143, Y + 2.2), pt(16.6, 308, Y + 2.2), pt(17.4, 242, Y + 2.2), pt(17.4, 0, Y + 2.4), pt(17.4, 180, Y + 2.4)))]


SHARE = .15                                          # of the light of a stone that walls, vault and panoramas get; the eye and the floor get all of it


def table():
    t, n = {}, 1024 if "small" in sys.argv else 2048
    skins.olivine(ME, t, TINTS, n=n)
    for k in TINTS:
        q = t.pop(k)
        t.update({f"{k}-{c}": {**q, "glowColour": [round(v * (1.0 if k == "night" else {"c": 1.3, "d": 1.7}.get(c, 1.0)), 3) for v in q["glowColour"]], "thrown": {"share": SHARE, "floor": round(Y, 3)}, "metres": [round(m * mid / (skins.REACH * skins.CELL), 5) for m in q["metres"]]} for c, mid in CLASSES})
    skins.etched(ME, "iron", t, n=n, metal=.86, calm=1.15, paint=.16, rusty=.25, bars=((70, .35, 1.1, .009, .018), (260, .12, .5, .005, .009)))
    skins.etched(ME, "dark", t, n=n, seed=8, wide=6.4, tone=.80, dull=.06, metal=.72, calm=1.0, paint=.14, rusty=0, bars=((60, .8, 2.6, .013, .026), (150, .3, 1.2, .007, .012)))
    t["gate"] = {**t["iron"], "metres": [round(v * .6, 3) for v in t["iron"]["metres"]]}      # the same etched iron, finer, for the walls of the two halls
    t["dusk"] = {**t["dark"], "metres": [round(v * .5, 3) for v in t["dark"]["metres"]]}
    skins.etched(ME, "block", t, n=n // 2, seed=14, wide=2.4, tone=.46, dull=.06, metal=.78, calm=1.0, paint=.12, rusty=0, bars=((22, .4, 1.2, .005, .011), (60, .12, .5, .002, .005)))
    skins.etched(ME, "vault", t, n=n // 2, seed=11, wide=6.4, tone=.80, dull=.06, metal=.72, calm=.25, paint=.1, rusty=0, bars=((7, 1.6, 3.0, .026, .045),))
    skins.lit(ME, "evening", t, (.62, .74, 1.0), 1.2)
    skins.plain(ME, "steel", t, (.155, .150, .146), rough=.32, seed=22, n=512, wide=.8, metal=.6, cloud=.14, worn=.12)
    skins.plain(ME, "top", t, (.075, .073, .072), rough=.36, seed=24, n=512, wide=.8, metal=.75, cloud=.12, worn=.08)
    skins.plain(ME, "floor", t, (.108, .103, .098), rough=.22, seed=23, wide=4.8, n=2048, cloud=.30, metal=0.0, worn=.35)
    if JOB.get("group"):
        yantra.table(ME, t)
    return t


if __name__ == "__main__":
    R = room()
    R.export(table(), 2048, covers=["sky-hall-north", "sky-hall-south", "sky-east", "sky-west"], captures=CAPTURES, hull=HULL)
