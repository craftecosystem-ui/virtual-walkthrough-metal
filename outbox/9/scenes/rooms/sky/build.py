"""Sky: a hollow in the iron that fell. East a wall of pallasite, west dark steel under a pierced star plate."""
import json
import math
import sys
from pathlib import Path

import numpy as np
from scipy.interpolate import RegularGridInterpolator

sys.path.insert(0, str(Path(__file__).resolve().parent))
import skins
from ring import A0, A1, LOBBY, OUT, PICS, Room, plan, pt, r3, smooth, soften, unit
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
WARM, SOFT, COOL = (1, .80, .58), (1, .90, .78), (.82, .90, 1.0)
HIGH = 6.2      # the pallasite is laid out on a flat sheet this high; the wall itself is 5.3 m high in the south, 7.4 in the north
# colour and strength of the light in the stone: it reaches the eye through a hand's breadth of olivine
TINTS = {"honey": (.92, .47, .060), "olive": (.44, .39, .055), "amber": (.70, .30, .030), "night": (.32, .27, .045)}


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
# where light stands behind the wall: one river in three arms, from the south door to the north; bearing, height, half width
DRIFTS = [[(166, 1.1, .55), (161, 1.5, .75), (156, 2.7, .55), (150, 4.0, .40), (144, 2.9, .70), (138, 1.7, 1.00), (131, 1.3, .75), (127, 1.0, .35)],
          [(113, 1.0, .40), (108, 1.5, .85), (102, 2.3, .85), (96, 3.4, .50), (90, 4.3, .30)],
          [(81, 1.1, .45), (76, 1.7, .85), (70, 2.7, .60), (62, 4.0, .36), (52, 3.2, .42), (45, 2.0, .55), (39, 1.2, .35)]]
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
    return float(np.exp(-.69 * k ** 2)), math.atan2(RIVER[i, 1] - y, RIVER[i, 0] - s)


def dense(s, y):
    k = light(s, y)[0]
    near = .012 + 1.15 * float(smooth(.05, .62, k))  # dark stones lie along the river; beyond it the iron is bare but for a few
    for a in CALM:                                   # behind every work nothing at all
        near *= min(1, (((s - WALL.place(a)) / 1.7) ** 2 + ((y - 1.45) / 1.6) ** 2) ** 2)
    return near * float(smooth(4.9, 4.0, y))          # none where the wall bends over: there they would be seen stretched


def big(s, y):
    return .62 if y > .8 else .30


def tint(q):
    if not q["lit"]:
        return "night"
    v = q["dice"][0] + .25 * (q["much"] - .75)
    return "honey" if v > .42 else "olive" if v > .16 else "amber"


def stones(R, sheet, world, flat, u0=0.0):
    """Hands a slab over: polished face, reveals, stones."""
    (P, N, I), (Q, M, T, J), S = sheet
    p, n = world(P, N)
    R.add("iron", p, n, flat(P) + [u0, 0], I, L=flat(P), dens=.9)
    p, n = world(Q, M)
    R.add("iron", p, n, T, J, L=flat(Q) + Q[:, 2:] * [.8, .8], dens=.6)
    count = {}
    for q in S:
        k = tint(q)
        count[k] = count.get(k, 0) + 1
        p, n = world(q["P"], q["N"])
        R.add(k, p, n, q["T"], q["I"], L=q["P"][:, :2], dens=.5)
    print(len(S), "crystals", count, "faces: iron", len(I) + len(J), "stone", sum(len(q["I"]) for q in S))


def east_wall(R):
    stones(R, slab(WALL.wide, HIGH, dense, big, light, seed=7), WALL.world, WALL.flat)


def plain_wall(R, skin):
    c = np.linspace(0, WALL.wide, 9)
    for i in range(8):
        S, F = np.meshgrid(np.linspace(c[i], c[i + 1], 9), np.r_[np.linspace(0, .62, 4), np.linspace(.68, 1, 7)])
        p = np.stack([S.ravel(), F.ravel() * HIGH, 0 * S.ravel()], 1)
        P, N = WALL.world(p, np.tile([0., 0, 1], (len(p), 1)))
        R.add(skin, P.reshape(*S.shape, 3), N.reshape(*S.shape, 3), WALL.flat(p).reshape(*S.shape, 2) * [1, 1], look=N)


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
        pierced(R, "dark", f, IN - .02, float(outer(a)) + .1, c, DOOR["w"], DOOR["spring"], DOOR["rise"], lambda x: vault(x) - Y + .30, n, side=3, rows=(2, 3), n=8)


def drum(R, id_, high, r):
    """A stand: a plain drum of dark steel, a polished edge, a shadow line at the foot."""
    s = STAND[id_]
    x, z = abs(s["x"]) if "herald" not in id_ else s["x"], s["z"]
    R.turned("steel", soften([(r * .93, 0), (r * .93, .045), (r, .05, .006), (r * .955, high - .03, .0), (r * .985, high - .022, .004), (r * .985, high, .006), (r * .96, high)], .008, 3), (x, Y, z), 32, dens=1.1)
    R.turned("steel", [(r * .965, high), (1e-9, high)], (x, Y, z), 32, dens=1.6, flat=True)
    R.stands[id_] = {"top": round(high, 3)}
    return np.array([x, Y + high, z])


def beam(R, at, to, power, colour, size=(.3, .3), spread=120, axis=None):
    R.lamps.append(dict(at=[float(v) for v in at], to=[float(v) for v in to], power=power, colour=list(colour), size=list(size), spread=spread, kind="beam", **({"long": [float(v) for v in axis]} if axis is not None else {})))


def for_work(R, top, high, power, sign=1, side=.8):
    """The main lamp comes from the visitor's side and above, a weak one from the other side. sign: 1 when the visitor stands farther out than the work."""
    q = top + [0, high / 2, 0]
    n = unit(np.array([q[0], 0, q[2]])) * sign
    t = np.cross([0, 1, 0], n)
    beam(R, q + n * 1.05 + t * side + [0, 2.1, 0], q, power, SOFT, (.06, .06), 36 if high < .6 else 60)
    beam(R, q + n * .8 - t * 1.2 + [0, 1.5, 0], q, power * .22, COOL, (.06, .06), 36 if high < .6 else 60)


# what is known of each stand: height of the drum for the work that is to come there, height of the work, its lamp
SIZES = {"east": {1: (1.1, .1), 2: (1.0, .4), 3: (1.0, .35), 4: (1.0, .35), 5: (.95, .40), 6: (.95, .43), 7: (1.0, .3), 8: (.80, .49), 9: (.60, 1.0), 10: (.60, 1.0), 11: (.16, 1.79), 12: (.80, .4)},
         "west": {1: (1.12, .06), 2: (1.08, .05), 3: (1.12, .12), 4: (1.12, .13), 5: (1.12, .06), 6: (1.12, .06), 7: (1.08, .15), 8: (.90, .3), 9: (.85, .35), 10: (.88, .19), 11: (.85, .35), 12: (.88, .3)}}
GUEST = {"sky-west-10": ("b7cc6215", (.371, .182, .369), 0)}


def gallery(R, west):
    side = "west" if west else "east"
    ground(R, lambda a: IN + 0 * a, lambda a: outer(a) + .06, A0 - .28, A1 + .28, Y, n=48, parts=8, skin="floor", rows=3)
    if west:
        plain_wall(R, "dark")
    else:
        east_wall(R)
    dome_(R, "dark", vault, lambda a: 0 * a + IN - .02, lambda a: outer(a) - 1.62, A0 - .28, A1 + .28, 6, na=8, nr=8)
    shaft_side(R)
    swept(R, "steel", outer, -1, soften([(.07, -.01), (.07, KERB, .014), (-.03, KERB + .006)], .012), dens=.6)
    doors(R)
    for k, (high, tall) in SIZES[side].items():
        id_ = f"sky-{side}-{k}"
        top = drum(R, id_, high, .36 if k <= 7 else .56)
        for_work(R, top, tall, 4 if tall < .6 else 16, 1 if k <= 7 else -1, .8 if k % 2 else -.8)
        if id_ in GUEST:
            w, size, turn = GUEST[id_]
            R.guests.append(dict(stand=id_, work=w, at=[float(v) for v in top], size=size, turn=turn))
    warm = 1.0 if not west else .85
    for a in np.linspace(22, 158, 8):                # broad and soft, from under the vault: along the outer wall, and back to the shaft's
        ro = float(outer(a))
        t = unit(pt(1, a + 90, 0))
        beam(R, pt(ro - 3.4, a, float(vault(ro - 3.4)) - .35), pt(ro, a, Y + 1.7), 46 if not west else 90, SOFT, (3.6, .5), 120, t)
        beam(R, pt(IN + .12, a, Y + LEDGE + .16), pt(IN + 2.2, a, Y + 8.0), 40 * warm, COOL, (2.6, .05), 150, t)
        beam(R, pt(IN + .15, a, Y + LEDGE - .03), pt(IN + .02, a, Y + 1.2), 9 * warm, WARM, (2.6, .04), 130, t)
        beam(R, pt(15.8, a, float(vault(15.8)) - .4), pt(IN, a, Y + 1.8), 34 * warm, SOFT, (2.8, .4), 110, t)
    if west:
        star_plate(R)
    else:
        for a in np.linspace(20, 160, 10):           # along the polished iron, close: every plate answers in its own way
            ro = float(outer(a))
            h = float(vault(ro - 1.65)) - Y
            beam(R, pt(ro - .85, a, Y + h - .9), pt(ro - .10, a, Y + 1.0), 13, WARM, (3.6, .06), 110, unit(pt(1, a + 90, 0)))


PLATE = dict(a=105.0, r=15.9, y=4.0, lean=20.0)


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
    lamp = c + up_ * 3.2
    lamp[1] = min(lamp[1], float(vault(math.hypot(lamp[0], lamp[2]))) - .12)
    beam(R, lamp, c, 700, (1, .88, .70), (.022, .022), 50)
    beam(R, c - up_ * 1.0 + t * 3.4 - [0, 1.2, 0], c, 90, COOL, (1.2, .5), 80)      # its underside is seen from the south


def halls(R):
    flat = lambda P: np.stack([P[..., 0], -P[..., 2]], -1)
    for part, z in (("north", 0), ("south", 180)):
        R.part, c = part, DOORS[part]
        a = np.linspace(z - LOBBY - .3, z + LOBBY + .3, 9)
        P = np.stack([pt(r, a, Y) for r in np.linspace(IN, EDGE + .05, 5)])
        R.add("floor", P, np.broadcast_to([0, 1, 0], P.shape), flat(P), look=(0, 1, 0))
        dome_(R, "dark", vault, lambda a: 0 * a + IN - .02, lambda a: 0 * a + EDGE + .1, z - LOBBY - .3, z + LOBBY + .3, 2, na=5, nr=10)
        for s in (-1, 1):
            b, b2 = z + s * LOBBY, z + s * A0
            f, g = (lambda r, y, b=b: pt(r, b, y + Y)), (lambda r, y, b2=b2: pt(r, b2, y + Y))
            n = unit(pt(1, b - 90 * s, 0))
            pierced(R, "dark", f, IN - .02, EDGE + .1, c, DOOR["w"], DOOR["spring"], DOOR["rise"], lambda x: vault(x) - Y + .30, n, side=4, rows=(2, 3), n=8)
            reveal(R, "steel", f, g, c, DOOR["w"], DOOR["spring"], DOOR["rise"], n=8, rows=2)
            k = np.linspace(b - s * .02, b2 + s * .02, 4)
            for x0, x1 in ((IN + .02, c - DOOR["w"] - .02), (c + DOOR["w"] + .02, EDGE)):
                C = pt(np.linspace(x0, x1, 3), b, Y)
                R.swept("steel", C, np.repeat(n[None], 3, 0), soften([(.055, -.01), (.055, KERB, .012), (-.02, KERB + .004)], .012), dens=.6)
        arc = lambda r: (lambda x, y: pt(r, z + np.degrees(x / r), y + Y))
        n = pt(1, z, 0)
        gate_wall(R, "dark", z, Y, float(vault(IN)) - Y + .3, math.radians(LOBBY + .2) * IN)
        x1 = math.radians(LOBBY + .2) * EDGE
        high = float(vault(EDGE)) - Y
        cut = 1.95 if part == "south" else x1
        # the river begins beside the way in: in the south the left part of the end wall is pallasite already
        pierced(R, "iron", arc(EDGE), -cut if part == "south" else -x1, x1, 0, *PASS, lambda x: 0 * x + high + .3, -n, side=3, rows=(2, 3), n=8)
        reveal(R, "steel", arc(EDGE), arc(EDGE + .05), 0, *PASS, n=8, rows=2)
        if part == "south":
            wide = x1 - cut
            river = lambda s, y: (float(np.exp(-.69 * ((y - 1.35 - .35 * s) / .85) ** 2)), math.atan2(1.35 + .35 * s - y, .4))
            full = lambda s, y: min(1, .05 + 1.1 * river(s, y)[0]) * float(smooth(wide - .1, wide - 1.3, s) * smooth(3.6, 2.9, y))

            def world(p, n, a0=180 - math.degrees(x1 / EDGE)):
                a = a0 + np.degrees(p[:, 0] / EDGE)
                out, along = -pt(1, a, 0), pt(1, a + 90, 0)
                return pt(EDGE, a, Y + p[:, 1]) + out * p[:, 2:], n[:, :1] * along + n[:, 1:2] * [0, 1, 0] + n[:, 2:] * out
            stones(R, slab(wide, high + .1, full, lambda s, y: .42, river, seed=21, tries=7000), world, lambda p: p[:, :2], 1.3)
        for s in ("south", "north"):
            if s == part:
                top = drum(R, f"sky-herald-{s}", .92 if s == "south" else .62, .36 if s == "south" else .46)
                w, size, turn = ("ef00e052", (.324, .206, .209), 0) if s == "south" else ("2ca7ae8b", (1.0, .77, .332), 180)
                b = math.degrees(math.atan2(top[0], -top[2]))
                R.guests.append(dict(stand=f"sky-herald-{s}", work=w, at=[float(v) for v in top], size=size, turn=(180 if s == "south" else 0)))
                for_work(R, top, size[1], 4.2 if s == "south" else 17, -1, .8)
        for r, to, y, p, col in ((15.0, 23.4, 1.6, 90, SOFT), (18.6, 11.4, 2.0, 80, SOFT)):
            beam(R, pt(r, z, float(vault(r)) - .4), pt(to, z, Y + y), p, col, (3.0, .5), 130)
        for q in (-1, 1):                            # the side walls with the ways to the galleries, and the vault from above the gates
            beam(R, pt(17.2, z - q * 3, float(vault(17.2)) - .5), pt(17.2, z + q * LOBBY, Y + 2.0), 45, SOFT, (3.0, .5), 140, pt(1, z, 0))
        for r, to in ((IN + .35, 15.5), (EDGE - .35, 18.5)):
            beam(R, pt(r, z, Y + 3.75), pt(to, z, float(vault(to))), 40, COOL, (2.4, .1), 150, unit(pt(1, z + 90, 0)))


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
    return R


HULL = {"axis": [0, 0], "profile": [[23, round(Y, 2)], [22.5, round(Y + 4, 2)], [18, round(Y + 6.9, 2)], [IN, round(Y + 8.6, 2)]]}
CAPTURES = [{"file": f"cap-{i + 1}.npy", "at": [round(float(v), 2) for v in p]} for i, p in enumerate((pt(16.6, 52, Y + 2.2), pt(17.4, 118, Y + 2.2), pt(16.6, 308, Y + 2.2), pt(17.4, 242, Y + 2.2), pt(17.4, 0, Y + 2.4), pt(17.4, 180, Y + 2.4)))]


def table():
    t, n = {}, 1024 if "small" in sys.argv else 2048
    skins.olivine(ME, t, TINTS, n=n)
    skins.etched(ME, "iron", t, n=n, metal=.80, calm=.75)
    skins.etched(ME, "dark", t, n=n, seed=8, wide=6.4, big=1.7, tone=.80, dull=.10, metal=.60, calm=.5)
    skins.plain(ME, "steel", t, (.25, .24, .23), rough=.32, seed=22, n=512, wide=.8, metal=.6)
    skins.plain(ME, "floor", t, (.105, .099, .093), rough=.22, seed=23, metal=0.0, worn=.7)
    return t


if __name__ == "__main__":
    R = room()
    R.export(table(), 2048, covers=["sky-hall-north", "sky-hall-south", "sky-east", "sky-west"], captures=CAPTURES, hull=HULL)
