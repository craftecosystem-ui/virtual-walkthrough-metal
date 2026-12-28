"""What lies on the counters of the Market: coins on a small sloping desk, some with a copy ten times larger behind them, and heaps of plain vessels.

A booth is told by its side and its number (east 2 is ("e", 2)); x runs along the counter from the visitor's left, d out from the wall behind, y up from the floor.
The vessels are forms of every day, modelled for this museum, no copy of any one piece.
"""
import json

import swing
from lib import *
from rooms import moved

TOP = .94
COINS = json.loads((HERE / "market-coins.json").read_text(encoding="utf-8"))  # booth -> name, coins from left to right: size in metres, square or not, the side shown, a copy or none
SLOPE, STEP, LEAN_BACK, AWAY, FRONT = 22, .055, 10, 9, .635   # the desk leans to the visitor; coins this far apart; the copies lean back; the desk's lower edge from the wall

# booth -> middle of the desk, heaps with the place of their middle, 1 or -1 for their right and left, size
THINGS = {
    ("e", 0): (3.10, [("pots", .85, 1, 1.0), ("changer", 1.92, -1, 1.0)]),
    ("e", 2): (2.30, [("changer", 1.62, 1, 1.0), ("trays", 3.20, -1, 1.0)]),
    ("e", 4): (2.15, [("bowls", 1.35, 1, 1.1), ("pots", 2.95, -1, .95)]),
    ("e", 6): (2.45, [("trays", 1.60, 1, 1.05), ("changer", 3.10, 1, 1.05)]),
    ("e", 8): (2.35, [("changer", 1.70, -1, 1.0), ("bowls", 3.20, -1, 1.15)]),
    ("e", 10): (2.50, [("pots", 1.72, -1, 1.05), ("bowls", 3.25, 1, 1.0)]),
    ("e", 12): (1.45, [("trays", 3.40, 1, 1.0), ("changer", 2.15, 1, .95)]),
    ("w", 2): (2.35, [("bowls", 1.10, -1, 1.05), ("changer", 3.45, 1, 1.0)]),
    ("w", 8): (None, [("trays", .98, 1, 1.05), ("pots", 2.30, 1, 1.12), ("bowls", 3.60, -1, 1.1)]),
}


def on(line, s, x, d, y=TOP):
    """A point on the counter and how a thing turns there that looks to the lane."""
    u = x if s > 0 else line.L - x
    f = line.face(u)
    return line.put(np.array(float(u)), y, np.array(float(d))), math.atan2(-f[0], f[1])


def local(p, m, v):
    """From the thing's own axes (right, up, towards the visitor) into the room."""
    v = np.asarray(v, float)
    return np.stack([p[0] + v[..., 0] * math.cos(m) - v[..., 2] * math.sin(m), p[1] + v[..., 1], p[2] + v[..., 0] * math.sin(m) + v[..., 2] * math.cos(m)], -1)


def rows(a):
    """Leans back by a degrees about the axis to the right."""
    c, s = math.cos(rad(a)), math.sin(rad(a))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def side(a):
    """Tips over to the right by a degrees."""
    c, s = math.cos(rad(a)), math.sin(rad(a))
    return np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])


def slim(room, skin, L, r, n=4, name="dress, small"):
    room.add(skin, swing.tube(np.asarray(L, float), r, n), name, .5)


WARES = ("lota", "tamba", "thali")   # the brass, the copper and the steel of the walls, beaten and brushed in circles


def curved(q, fine=2):
    """A smooth line through the points of a profile."""
    q = np.asarray(q, float)
    e = np.concatenate([[2 * q[0] - q[1]], q, [2 * q[-1] - q[-2]]])
    t = np.linspace(0, 1, fine, endpoint=False)[:, None]
    out = [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(e, e[1:], e[2:], e[3:])]
    return np.concatenate([*out, q[-1:]])


def beaten(v, q):
    """The picture of such a skin starts at the middle of the vessel and runs outwards along the metal, as on the vessels of the walls."""
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q[::-1], axis=0).T))][::-1] + .6 * q[-1, 0]
    P = v[0]
    r_ = np.hypot(P[:, 0], P[:, 2])
    i = np.argmin((r_[:, None] - q[None, :, 0]) ** 2 + (P[:, 1][:, None] - q[None, :, 1]) ** 2, 1)
    k = s[i] / np.maximum(r_, 1e-6)
    return (v[0], v[1], np.stack([P[:, 0] * k, P[:, 2] * k], -1) + .5, *v[3:])


def spin(room, skin, q, n, p, m=0.0, lean=None, wall=None, name="dress, vessels", dens=1.0):
    """Turned on the lathe. With `lean` it is tipped and then rests on the counter by its lowest point; with `wall` its back touches the plane that far behind p."""
    q = np.asarray(q, float)
    M = turned(q, n, size=float(q[:, 0].max()) * .7)
    if skin in WARES:
        tall = np.hypot(*np.diff(q, axis=0).T).sum() > 1.9 * q[:, 0].max()  # a pot wears it round about, beside the bright middle of the picture; from one middle it would be pulled long
        M = [(*v[:2], v[2] + [0, .72], *v[3:]) if tall else beaten(v, q) for v in M]
    if lean is not None:
        M = [(v[0] @ lean.T, v[1] @ lean.T, *v[2:]) for v in M]
        P = np.concatenate([v[0] for v in M])
        go = np.array([0, -P[:, 1].min(), 0 if wall is None else wall - P[:, 2].min()])
        M = [(v[0] + go, *v[1:]) for v in M]
    room.add(skin, [moved(v, tuple(float(x) for x in p), m) for v in M], name, dens)


# ---- the vessels

POT = [[(.42, 0), (.78, .22), (.98, .56), (.97, .92), (.76, 1.24), (.46, 1.48), (.46, 1.62), (.72, 1.80)], [(.72, 1.80), (.67, 1.80), (.40, 1.52), (.74, .98), (0, .12)]]  # behind the throat one sees into the belly
LOTA = [[(.52, 0), (.84, .32), (1.0, .76), (.90, 1.16), (.64, 1.46), (.82, 1.80)], [(.82, 1.80), (.76, 1.80), (.56, 1.46), (.76, .80), (0, .10)]]


def whole(form, fine=2):
    """Outside and lip of a vessel as one line, bent smoothly; the inside only as far as one sees."""
    return np.concatenate([curved(form[0], fine), np.asarray(form[1], float)[1:]])


def pot(room, p, m, R, skin="lota", n=20, lean=None, form=POT):
    q = whole(form, 2 if R > .10 else 1) * R
    spin(room, skin, q if lean is None else np.concatenate([[[0, 0]], q]), n, p, m, lean)  # one that lies shows its bottom


def nest(room, p, m, R, n=4, skins=("lota", "thali", "tamba", "lota")):
    """Bowls set one in the other: of the inner ones only what is seen, the rim and the band under it."""
    h = .0
    for i in range(n):
        r = R * (1 - .035 * i)
        low = [(.34, 0), (.38, .05), (.72, .20), (.93, .46)] if i == 0 else [(.90, .42)]
        inside = [(.95, .60), (.80, .28), (.45, .10), (0, .08)] if i == n - 1 else [(.90, .50), (.74, .46)]
        spin(room, skins[i % 4], np.array(low + [(1.0, .64), (.965, .64)] + inside) * r, 32 if R > .13 else 24, p + [0, h, 0], m)
        h += R * .15


def tray(room, p, m, R, wall, skin="lota", a=78):
    """A flat tray with a raised rim, leaning at the wall."""
    spin(room, skin, [(R * .86, 0), (R, .023), (R * .985, .027), (R * .94, .020), (R * .85, .005), (0, .005)], 34, p, m, rows(a), wall)


def scales(room, p, m, k):
    """A small balance on a foot of dark iron, at rest."""
    room.add("blue", box(tuple(p), (.25 * k, .022, .12 * k), m)[:5], "dress, boxes", 1)
    spin(room, "brass", np.array([(.020, .022), (.010, .040), (.0065, .075), (.0065, .285), (.012, .296), (.004, .322), (0, .330)]) * k, 8, p)
    t = np.linspace(-1, 1, 5)
    y, half = .292 * k, .145 * k
    room.add("brass", swing.tube(local(p, m, np.stack([half * t, y + .010 * k * (1 - t ** 2), np.full(5, .015 * k)], -1)), np.interp(np.abs(t), [0, 1], [.0058, .0028]) * k, 5), "dress, vessels", .8)
    R = .047 * k
    for x in (-1, 1):
        a, b = local(p, m, (half * x, y, .015 * k)), local(p, m, (half * x, .070 * k, .015 * k))
        spin(room, "brass", [(0, 0), (R * .55, .002), (R * .94, R * .20), (R, R * .30), (R * .9, R * .24), (0, .005)], 10, b)
        for j in range(3):
            g = TAU * j / 3 + .5
            slim(room, "steel", [a, b + [R * .97 * math.sin(g), R * .28, -R * .97 * math.cos(g)]], .0011, 3)


def chest(room, p, m, k):
    """The box of a money changer: dark, two straps of brass, a hasp."""
    w, h, d = .29 * k, .115 * k, .185 * k
    room.add("blue", box(tuple(p), (w, h, d), m)[:4], "dress, boxes", 1.4)
    room.add("blue", box(tuple(local(p, m, (0, h + .002, 0))), (w + .012, .024, d + .012), m), "dress, boxes", 1.4)
    for x in (-.31, .31):
        room.add("brass", box(tuple(local(p, m, (x * w, .0, 0))), (.018, h + .029, d + .0165), m)[:5], "dress, boxes", 1)
    room.add("brass", box(tuple(local(p, m, (0, h - .034, d / 2))), (.034, .052, .010), m)[:5], "dress, boxes", 1)
    return h + .029


def ledger(room, p, m, n):
    """Account books bound in cloth."""
    h = 0
    for i in range(int(n)):
        a = m + rad((-5, 9)[i % 2])
        w, t, d = .205 - .012 * i, .024, .165 - .012 * i
        c = p + np.array([0, h, 0])
        skin = ("felt", "wash")[i % 2]
        for y in (0, .004 + t):
            room.add(skin, box(tuple(c + [0, y, 0]), (w, .004, d), a)[:5], "dress, books", 1)
        room.add("cream", box(tuple(local(c, a, (.003, .004, 0))), (w - .012, t, d - .012), a)[:4], "dress, books", 1)
        room.add(skin, box(tuple(local(c, a, (-w / 2 + .002, .002, 0))), (.004, t + .004, d), a)[:4], "dress, books", 1)
        h += t + .008


# ---- the heaps: few forms, one before the other

def heap(room, line, s, what, x, e, k):
    at = lambda dx, d: on(line, s, x + e * dx * k, d)
    main, other = ("tamba", "lota") if int(round(x * 20)) % 2 else ("lota", "tamba")
    if what == "pots":
        p, m = at(0, .225)
        pot(room, p, m, .155 * min(k, 1.05), main, 42)  # a hand's breadth of air under the pigeon holes
        p, m = at(.265, .200)
        pot(room, p, m, .118 * k, other, 26)
        for dx, d, R, skin, form in ((-.185, .345, .082, "thali", POT), (-.052, .455, .064, other, LOTA)):
            p, m = at(dx, d)
            pot(room, p, m, R * k, skin, 16, None, form)
        p, m = at(.150, .435)
        pot(room, p, m + rad(-24 * e), .090 * k, main, 24, side(e * 97))
    elif what == "bowls":
        p, m = at(0, .24)
        nest(room, p, m, .185 * k, 4, (main, "thali", other, main))
        p, m = at(.265, .33)
        nest(room, p, m, .110 * k, 3, (other, main, other, main))
        p, m = at(-.170, .455)
        pot(room, p, m, .066 * k, "thali", 16, None, LOTA)
        p, m = at(.085, .50)
        pot(room, p, m, .052 * k, other, 16, None, LOTA)
    elif what == "trays":
        for dx, R, skin, w in ((.02, .172, main, .012), (-.225, .158, "thali", .045), (.225, .150, other, .050)):
            p, m = at(dx, 0)
            tray(room, p, m, R * k, w, skin)
        p, m = at(-.060, .34)
        nest(room, p, m, .125 * k, 3, (other, main, "thali", main))
        p, m = at(.185, .37)
        pot(room, p, m, .082 * k, main, 18, None, LOTA)
    elif what == "changer":
        p, m = at(0, .235)
        h = chest(room, p, m + rad(7 * e), 1.05 * k)
        ledger(room, p + [0, h, 0], m + rad(-8 * e), 2)
        p, m = at(.265, .36)
        scales(room, p, m + rad(-10 * e), 1.05 * k)
        dx = -.16
        for i in range(4):
            R = .036 * .78 ** i
            p, m = at(dx, .43 + .012 * i)
            room.weight(p, R, 1, 8, 1)
            dx += 1.9 * R + .012
    # one warm lamp for each heap, low from before and from one side, so that every belly holds a light
    p, m = at(0, .30)
    aim = p + np.array([0, .13, 0])
    a = aim + local((0, 0, 0), m, (-.85 * e, 1.15, 1.05))
    room.light("works", "SPOT", [float(v) for v in a], 90, (1, .84, .62), .05, [float(v) for v in aim], wide=36, blend=.9)


SHOE = dict(id="247a63b2", size=(.087, .019, .035), at=("w", 8), x=1.66, d=.47)  # an ashtray in the shape of a shoe: it stands, and is seen from above


def single(room, line, s, q, trial=()):
    """One small work by itself on a counter, on a low block with dark cloth, between two heaps."""
    p, m = on(line, s, q["x"], q["d"])
    w, d, h = .170, .105, .030
    room.add("brass", box(tuple(p), (w, h, d), m)[:5], "dress, desk", 1)
    room.add("felt", moved((np.array([(-w / 2 + .005, h + .0006, d / 2 - .005), (w / 2 - .005, h + .0006, d / 2 - .005), (w / 2 - .005, h + .0006, -d / 2 + .005), (-w / 2 + .005, h + .0006, -d / 2 + .005)]), np.tile([0, 1.0, 0], (4, 1)), np.array([(-w / 2, d / 2), (w / 2, d / 2), (w / 2, -d / 2), (-w / 2, -d / 2)]), np.array([(0, 1, 2), (0, 2, 3)])), tuple(float(v) for v in p), m), "dress, desk", 3)
    aim = p + np.array([0, h + .01, 0])
    a = aim + local((0, 0, 0), m, (-.75, 1.05, .95))
    room.light("works", "SPOT", [float(v) for v in a], 70, (1, .92, .80), .04, [float(v) for v in aim], wide=16, blend=.7)
    room.more.setdefault("counters", {})["market-counter-shoe"] = {
        "at": [round(float(p[0]), 4), round(float(room.Y + TOP + h + .0008), 4), round(float(p[2]), 4)], "turn": round(-math.degrees(m) % 360, 2),
        "works": [{"file": q["id"], "size": list(q["size"]), "pose": None, "shift": None}], "copies": []}
    if trial:
        room.trial.append(dict(id=q["id"], x=float(p[0]), y=TOP + h + .0008, z=float(p[2]), turn=round(-math.degrees(m) % 360, 4), size=list(q["size"])))


# ---- the coins

def shown(q):
    """Turns the side that is shown to the visitor; the coin still stands."""
    k = q.get("show", 1)
    return np.diag([k, 1.0, k])


def laid(q):
    """Lays it on its back: the shown side up, its head to the wall."""
    return np.array([[1.0, 0, 0], [0, 0, 1], [0, -1, 0]]) @ shown(q)


def prism(poly, y0, y1, bottom=False):
    """A flat piece with this outline (x, z), told from above against the clock as the visitor sees it."""
    o = np.asarray(poly, float)
    if (o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1]).sum() > 0:
        o = o[::-1]
    n, out = len(o), []
    P = np.stack([o[:, 0], np.full(n, y1), o[:, 1]], 1)
    out.append((P, np.tile([0, 1.0, 0], (n, 1)), o.copy(), np.array([(0, i, i + 1) for i in range(1, n - 1)])))
    for i in range(n):
        a, b = o[i], o[(i + 1) % n]
        P = np.array([(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])])
        l = float(np.linalg.norm(b - a))
        N = np.array([-(b - a)[1], 0, (b - a)[0]]) / max(l, 1e-9)
        out.append((P, np.tile(N, (4, 1)), np.array([(0, y0), (l, y0), (l, y1), (0, y1)]), np.array([(0, 1, 2), (0, 2, 3)])))
    # every face looks the way its normal tells
    good = []
    for P, N, T, I in out:
        g = np.cross(P[I[0, 1]] - P[I[0, 0]], P[I[0, 2]] - P[I[0, 0]])
        good.append((P, N, T, I if g @ N[0] > 0 else I[:, ::-1]))
    return good


def loupe(room, p, m):
    """A magnifying glass on a foot: a ring of brass on a bent arm. No pane is drawn."""
    spin(room, "brass", [(.036, 0), (.037, .004), (.030, .009), (.007, .014), (.005, .030), (.005, .120), (.008, .126), (0, .132)], 16, p)
    c = local(p, m, (-.052, .168, .022))
    slim(room, "brass", [local(p, m, (0, .124, 0)), local(p, m, (-.003, .150, .012)), c + local((0, 0, 0), m, (.038, 0, 0))], .0035, 5)
    a = np.linspace(0, TAU, 25)[:-1]
    ring = np.stack([.038 * np.cos(a), .038 * np.sin(a), 0 * a], -1) @ rows(-38).T
    room.add("brass", swing.tube(c + (local((0, 0, 0), m, ring)), .0036, 3, closed=True), "dress, small", .8)


def desk(room, line, s, key, x, blanks=False, trial=()):
    """The sloping desk with its row of coins. The copies stand upright behind the row in the same order, and a thin line of brass leads from each coin to its copy."""
    told = COINS[key]["coins"]
    n = len(told)
    grand = [10 * q["size"][0] if q.get("copy") else 0 for q in told]
    fan = any(grand)
    deep = .190 if fan else .150
    small = (np.arange(n) - (n - 1) / 2) * STEP          # the coins in one close row
    w = [g + .022 if g else 0 for g in grand]            # the copies side by side behind them, in the same order
    big = np.cumsum([0] + w[:-1]) + np.array(w) / 2 - sum(w) / 2
    front = back = max(sum(w), n * STEP) / 2 + .018
    c, m = on(line, s, x, FRONT)
    R, rise, run = rows(SLOPE), deep * math.sin(rad(SLOPE)), deep * math.cos(rad(SLOPE))
    lay = lambda v: moved((v[0] @ R.T + [0, .012, 0], v[1] @ R.T, *v[2:]), tuple(float(q) for q in c), m)
    O = np.array([(-front, 0), (front, 0), (back, -deep), (-back, -deep)])
    b = .006
    slant = b * math.hypot(back - front, deep) / deep
    I = np.array([(-front + slant, -b), (front - slant, -b), (back - slant, -deep + b), (-back + slant, -deep + b)])
    room.add("blue", [lay(v) for v in prism(O, -.010, .0)[1:]], "dress, desk", 1)
    room.add("felt", lay(prism(I, 0, .0010)[0]), "dress, desk", 3)
    for i in range(4):
        j = (i + 1) % 4
        room.add("brass", [lay(v) for v in prism([O[i], O[j], I[j], I[i]], 0, .0045)], "dress, desk", 1)
    # what bears it: a wedge of dark wood, a little within the edge
    for e in (-1, 1):
        a, d = np.array([e * (front - .02), -.012]), np.array([e * (back - .03), -deep + .012])
        put = lambda q, y: (q[0], y, q[1] * math.cos(rad(SLOPE)))
        P = np.array([put(a, 0), put(d, 0), put(d, rise - .002), put(a, .008)])
        N = unit(np.cross(P[1] - P[0], P[2] - P[0])) * e * -1
        N = N if N[0] * e > 0 else -N
        J = np.array([(0, 1, 2), (0, 2, 3)])
        J = J if np.cross(P[1] - P[0], P[2] - P[0]) @ N > 0 else J[:, ::-1]
        room.add("blue", moved((P, np.tile(N, (4, 1)), P[:, [2, 1]], J), tuple(float(q) for q in c), m), "dress, desk", .8)
    H = rise + .014
    if fan:
        p = local(c, m, (0, 0, -run - .032))
        room.add("steel", box(tuple(p + [0, H - .008, 0]), (2 * back, .008, .056), m), "dress, desk", 1)
        for u in (-back + .05, back - .05):
            room.add("steel", box(tuple(local(p, m, (u, 0, 0))), (.014, H - .008, .040), m)[:4], "dress, desk", .8)
    works, larger = [], []
    for i, q in enumerate(told):
        a, h, t = q["size"]
        bed = np.array([small[i], .012, 0]) + R @ [0, .0010, -.062]
        around = max(a, t) / 2 if q.get("stands") else math.hypot(a, h) / 2 if q.get("square") or h > a * 1.2 else max(a, h) / 2
        r = around + .0022
        M = turned(np.array([(r + .0022, 0), (r + .0018, .0014), (r, .0014)]), 28, (0, 0, 0), size=r)
        room.add("brass", [moved((v[0] @ R.T + bed, v[1] @ R.T, *v[2:]), tuple(float(z) for z in c), m) for v in M], "dress, rings", 1)
        middle = np.array([0, h / 2, 0])
        lies, stands = shown(q) if q.get("stands") else laid(q), shown(q)   # a die stands, its struck face up
        mid = bed + R @ [0, (h if q.get("stands") else t) / 2 + .0004, 0]
        works.append({"id": q["id"], "pose": R @ lies, "shift": mid - R @ lies @ middle})
        if q.get("copy"):
            A, B = np.array([small[i], -.062 - r - .004]), np.array([big[i], -deep + b])
            K_ = np.array([A[0], A[1] - .010])             # straight out of the ring first, then to the foot of the copy
            for U, V in ((A, K_), (K_, B)):
                g = (V - U) / np.linalg.norm(V - U)
                o = np.array([-g[1], g[0]]) * .0008
                room.add("brass", [lay(v) for v in prism([U - o, U + o, V + o, V - o], .0010, .0018)], "dress, rings", 1)
            c8, s8 = math.cos(rad(AWAY)), math.sin(rad(AWAY))
            lean = np.array([[c8, 0, s8], [0, 1, 0], [-s8, 0, c8]]) @ rows(-LEAN_BACK)   # turned a little from the strong lamp, whose light then rakes across the relief
            up = np.array([big[i], H, -run - .022]) + lean @ [0, 5 * h, 0]
            larger.append({"id": q["id"], "pose": lean @ stands, "shift": up - lean @ stands @ (10 * middle)})
        if q["id"] in trial:
            for one, k in ((works[-1], 1),) + (((larger[-1], 10),) if q.get("copy") else ()):
                room.trial.append(dict(id=q["id"], x=float(c[0]), y=TOP, z=float(c[2]), turn=round(-math.degrees(m) % 360, 4), size=list(q["size"]), scale=k, pose=np.round(one["pose"], 6).tolist(), shift=np.round(one["shift"], 5).tolist()))
        elif blanks:  # for a drawing before the scans are here: blanks of the coins' true size
            for k, turn, to in ((1, R, mid),) + (((10, lean @ rows(90), up),) if q.get("copy") else ()):
                A, B, C_ = a * k, h * k, t * k
                if q.get("square"):
                    M = box((0, -C_ / 2, 0), (A, C_, B))
                else:
                    M = [(v[0] * [1, 1, B / A], *v[1:]) for v in turned(np.array([(0, -C_ / 2), (A / 2, -C_ / 2), (A / 2, C_ / 2), (0, C_ / 2)]), 32)]
                room.add("tin", [moved((v[0] @ turn.T + to, v[1] @ turn.T, *v[2:]), tuple(float(z) for z in c), m) for v in M], "blanks", 2 if k > 1 else 1)
    p, _ = on(line, s, x + back + .075, FRONT - .10)
    loupe(room, p, m)
    # one strong lamp from the left, before and above at 40 degrees, one weak from the right: what is struck into the metal throws a short shade
    aim = local(c, m, (0, H + .070, -run - .03) if fan else (0, .035, -.05))
    # the room gets little of it, so that the felt stays dark; `only` is the greater part, which the page gives to the coins and copies alone
    for dx, dz, power, only, warm in ((-1.15, 1.25, 55, 170, (1, .94, .84)), (1.35, 1.05, 16, 45, (1, .87, .72))):
        far = math.hypot(dx, dz)
        p = aim + local((0, 0, 0), m, (dx, far * math.tan(rad(40)), dz))
        whole = math.hypot(far, p[1] - aim[1])
        wide = round(2 * math.degrees(math.atan((back + .10) / whole)), 1)
        room.light("works", "SPOT", [float(v) for v in p], power, warm, .04, [float(v) for v in aim], wide=wide, blend=.7)
        room.more.setdefault("only", []).append({"at": [round(float(v) + (room.Y if i == 1 else 0), 3) for i, v in enumerate(p)], "to": [round(float(v) + (room.Y if i == 1 else 0), 3) for i, v in enumerate(aim)], "power": [round(only * c, 2) for c in warm], "cone": wide, "blend": .7, "gleam": False, "works": True})
    tell = lambda q: {"file": q["id"], "pose": np.round(q["pose"], 6).tolist(), "shift": np.round(q["shift"], 5).tolist()}
    room.more.setdefault("counters", {})[f"market-counter-{COINS[key]['name']}"] = {
        "at": [round(float(c[0]), 4), round(float(room.Y + TOP), 4), round(float(c[2]), 4)], "turn": round(-math.degrees(m) % 360, 2),
        "works": [tell(q) for q in works], "copies": [{**tell(q), "scale": 10} for q in larger]}
    return x - back, x + back + .13


def dressed(s, k):
    return ("e" if s > 0 else "w", k) in THINGS


def dress(room, line, s, k, blanks=False, trial=()):
    side_ = ("e" if s > 0 else "w", k)
    if side_ not in THINGS:
        return
    key, (x, heaps) = f"{side_[0]}{k}", THINGS[side_]
    a, b = desk(room, line, s, key, x, blanks, trial) if x else (0, 0)
    for what, u, e, size in heaps:
        if a - .24 < u < b + .24 and x or not .30 < u < line.L - .30:
            raise SystemExit(f"{key}: the heap of {what} at {u} m meets the desk ({a:.2f} to {b:.2f}) or an end of the counter ({line.L:.2f})")
        heap(room, line, s, what, u, e, size)
    if side_ == SHOE["at"]:
        single(room, line, s, SHOE, trial)
