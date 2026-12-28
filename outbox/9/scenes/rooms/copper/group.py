"""The coppersmith's stock: two curved banks round the way from the door at 66 to the water vessel, laden with everyday Indian vessels, each modelled for this museum after the form in use; no historic works.
Five spots, W1 to W5, are kept for works; until one comes, a vessel of our own stands there. See README.md for the photographs the forms were taken from."""
import math

import numpy as np

from parts import TAU, curve, faces, soft, spun, top, tube, turned

DOOR, AHEAD, R = 66.0, 6.9, 2.75                     # bearing of the door, middle of the ring on the way to it, radius of the lower edge
ARC, END = (52.0, 127.0), 142.0                      # one bank, counted from the door to either side; the pile behind its end
LOW, HIGH, D0, D1 = .40, .70, .44, .46               # heights and depths of the two steps
up = lambda a: np.array([math.sin(a), 0, -math.cos(a)])

# outlines from the foot over the rim and a little way inside: (radius, height) in metres
FORMS = {
    "lota": [(.030, 0), (.044, .006), (.066, .040), (.078, .080), (.070, .104), (.046, .119), (.037, .126), (.039, .134), (.048, .143), (.050, .146), (.047, .149), (.036, .138), (.032, .126), (.050, .108)],
    "jar": [(.052, 0), (.054, .008), (.044, .016), (.075, .038), (.115, .095), (.118, .130), (.095, .172), (.060, .192), (.050, .205), (.050, .232), (.074, .252), (.076, .257), (.068, .256), (.045, .232), (.046, .200)],
    "waterjar": [(.075, 0), (.130, .018), (.185, .080), (.208, .160), (.200, .225), (.150, .285), (.085, .318), (.062, .335), (.060, .372), (.088, .402), (.095, .406), (.093, .412), (.080, .405), (.054, .372), (.056, .330)],
    "kalsa": [(.100, 0), (.176, .012), (.198, .050), (.196, .130), (.202, .222), (.206, .234), (.182, .268), (.078, .402), (.068, .420), (.072, .446), (.092, .470), (.095, .477), (.089, .478), (.062, .440), (.062, .405)],
    "widejar": [(.095, 0), (.165, .022), (.212, .085), (.218, .130), (.196, .190), (.160, .222), (.090, .240), (.070, .254), (.068, .290), (.100, .318), (.106, .321), (.104, .327), (.090, .320), (.062, .290), (.064, .250)],
    "handi": [(.060, 0), (.125, .018), (.170, .046), (.185, .088), (.176, .140), (.148, .186), (.136, .200), (.140, .214), (.172, .226), (.176, .231), (.172, .236), (.140, .226), (.128, .204), (.140, .184), (.166, .150)],
    "cookpot": [(.130, 0), (.250, .035), (.345, .140), (.372, .245), (.350, .345), (.296, .410), (.270, .432), (.268, .462), (.312, .480), (.322, .488), (.314, .497), (.268, .482), (.255, .450), (.262, .425), (.330, .345)],
    "pot": [(.090, 0), (.112, .006), (.124, .024), (.126, .150), (.128, .160), (.150, .165), (.152, .169), (.148, .172), (.124, .168), (.119, .150), (.118, .030)],
    "tray": [(0, 0), (.160, 0), (.262, .066), (.270, .070), (.268, .077), (.256, .074), (.155, .010), (0, .010)],
    "cup": [(.028, 0), (.032, .003), (.036, .060), (.044, .100), (.046, .102), (.043, .102), (.034, .060), (.030, .008)],
}
LID = [(1.04, 0), (1.05, .010), (1.0, .022), (.80, .075), (.42, .125), (.13, .145), (.09, .160), (.09, .185), (.17, .205), (.17, .235), (.09, .255), (0, .258)]
# to the right hand and to the left hand of the visitor, from the outer end inwards: upper step, lower step; in each the groups whose pieces touch.
# a piece: how far it stands forward, form, size, height factor, skin, what else; "lean" is a tray against the back of the step
STOCK = {
    1: ([[(0, "kalsa", 1.22, 1.0, "beaten", "lota 1.35 fired"), (.09, "jar", .95, 1.06, "bright", "")],
         [(0, "W1", 0, 0, 0, ""), (-.02, "handi", 1.05, 1.0, "bright", "lid"), (.13, "lota", 1.3, .96, "fired", "tilt .30 1.1")],
         [(0, "widejar", 1.0, 1.0, "beaten", ""), (.08, "jar", 1.25, 1.0, "bright", ""), (0, "waterjar", 1.05, 1.06, "fired", "")],
         [(0, "W2", 0, 0, 0, ""), (0, "handi", 1.08, .92, "bright", "pair"), (.08, "jar", 1.1, 1.06, "beaten", "")]],
        [[(0, "pot", 1.05, 1.0, "beaten", "nest"), (.10, "lota", 1.15, .94, "bright", ""), (.06, "lota", .9, 1.05, "fired", "tilt .16 -1.2")],
         [(0, "W3", 0, 0, 0, ""), (0, "tray", .62, 1, "bright", "lean"), (.08, "handi", .70, 1.0, "fired", "tilt .72 .5")],
         [(.02, "jar", .95, .96, "beaten", "tilt .10 1.9"), (.06, "cup", 1.15, 1.0, "bright", "trio")],
         [(0, "tray", .56, 1, "beaten", "lean"), (.11, "lota", 1.2, 1.0, "bright", "")]]),
    -1: ([[(0, "widejar", 1.12, 1.04, "fired", "waterjar .84 beaten"), (.05, "jar", 1.45, 1.12, "beaten", "")],
          [(0, "W4", 0, 0, 0, ""), (0, "pot", 1.3, .95, "bright", "lid"), (.13, "lota", 1.3, 1.0, "fired", "")],
          [(0, "kalsa", .96, .92, "bright", ""), (.03, "handi", 1.05, 1.0, "beaten", "lid")],
          [(.03, "pot", 1.0, 1.0, "bright", "jar 1.0 beaten"), (0, "widejar", 1.05, .95, "beaten", "")]],
         [[(0, "tray", .60, 1, "beaten", "lean"), (.11, "lota", 1.1, 1.0, "bright", ""), (.06, "handi", .75, 1.05, "beaten", "")],
          [(.08, "lota", 1.0, 1.0, "bright", "tilt .55 -.6"), (0, "jar", 1.0, 1.0, "fired", "tilt .10 -1.8")],
          [(0, "W5", 0, 0, 0, ""), (0, "tray", .58, 1, "bright", "lean"), (.11, "cup", 1.2, 1.0, "beaten", "trio")],
          [(0, "pot", .85, 1.0, "bright", "nest"), (.10, "lota", 1.05, 1.04, "fired", "")]]),
}
WAIT = {"W1": ("pot", 1.15, .95, "bright"), "W2": ("jar", 1.15, 1.0, "fired"), "W3": ("lota", 1.45, .92, "bright"), "W4": ("shield", 1, 1, "bright"), "W5": ("ingot", 1, 1, "fired")}
SIDES = {"lota": 22, "cup": 14, "tray": 32, "cookpot": 36}


def thin(p, off):
    """Only the points an outline needs to stay within `off` metres of its curve."""
    p = np.asarray(p, float)
    if len(p) < 3:
        return p
    d = p[-1] - p[0]
    L = np.linalg.norm(d)
    e = np.abs(d[0] * (p[:, 1] - p[0, 1]) - d[1] * (p[:, 0] - p[0, 0])) / L if L > 1e-6 else np.linalg.norm(p - p[0], axis=1)
    i = int(e.argmax())
    return p[[0, -1]] if e[i] < off else np.concatenate([thin(p[:i + 1], off)[:-1], thin(p[i:], off)])


def blows(q, name, skin, wide):
    """Small vessels are beaten with a small hammer: their blows shrink with their girth, and a whole number of them goes round."""
    v = q.p[(name, skin)][-1]
    T = v[2]
    k, round_ = min(2.2, max(1.0, .17 / wide)), float(np.ptp(T[:, 0]))
    T *= [max(1, round(round_ * k / .03)) * .03 / round_, k]


def form(q, what, size, tall, skin, at, name="stock", axis=None):
    p = np.array(FORMS[what]) * [size, size * tall]
    if what != "tray":                                # a tray is so thin that its outline stays as it is
        p = curve(p, 6)
        p = thin(p, .0021 + .0088 * p[:, 0].max())
    n = SIDES.get(what, 26)
    if axis is None:
        turned(q, name, skin, p, at, n, a0=SEAM[0])
        blows(q, name, skin, p[:, 0].max())
        return FORMS[what][-4][1] * size * tall
    k = int(p[:, 0].argmax()) + 1                              # leaning: its outside and its inside one after the other
    spun(q, name, skin, p[:k], at, axis, n)
    blows(q, name, skin, p[:, 0].max())
    spun(q, name, skin, p[k - 1:][::-1], at, axis, n, inside=True)
    blows(q, name, skin, p[:, 0].max())


def tilted(q, what, size, tall, skin, p, lift, toward):
    """A vessel that leans or lies on the step: `lift` is how far its mouth looks up (1 upright, 0 on its side), `toward` the bearing it falls to."""
    o = np.array(FORMS[what]) * [size, size * tall]
    flat = math.sqrt(1 - lift * lift)
    low = (o[:, 1] * lift - o[:, 0] * flat).min()
    axis = up(toward) * flat + np.array([0, lift, 0])
    o = curve(o, 6)
    spun(q, "stock", skin, thin(o, .0021 + .0088 * o[:, 0].max()), p - up(toward) * flat * o[:, 1].max() * .5 + [0, .002 - low, 0], axis, SIDES.get(what, 26))
    blows(q, "stock", skin, o[:, 0].max())


def lid(q, r, y, at, skin, name="stock"):
    turned(q, name, skin, thin(curve(np.array(LID) * r, 5), .0025), np.array(at) + [0, y, 0], 28, a0=SEAM[0])


def place(row, radius, a0, a1):
    """Bearings of one step's pieces: inside a group they touch, what is left over becomes the gaps between the groups."""
    def wide(p):
        if p[1] in WAIT:
            return .215 if WAIT[p[1]][0] in ("widejar", "handi", "pot", "shield", "ingot") else .165
        r = max(v[0] for v in FORMS[p[1]]) * p[2]
        return max(r, FORMS[p[1]][-5][1] * p[2] * .62) if p[5][:4] == "tilt" else 2.05 * r if p[5] == "trio" else r
    groups = []
    for g in row:
        x, at = 0.0, [0.0]
        for p, n in zip(g, g[1:]):
            both = wide(p) + wide(n) + .003
            step = .62 * both if "lean" in (p[5], n[5]) and not (p[1] in WAIT or n[1] in WAIT) else math.sqrt(max(both ** 2 - (p[0] - n[0]) ** 2, 0))
            x += step
            at.append(x)
        lo, hi = min(v - wide(p) for v, p in zip(at, g)), max(v + wide(p) for v, p in zip(at, g))
        groups.append((g, [v - lo for v in at], hi - lo))
    left = (a1 - a0) * radius - .06 - sum(w for *_, w in groups)
    gap, x, out = left / (len(groups) - 1), .03, []
    for g, at, w in groups:
        out += [(a0 + (x + v) / radius, p) for v, p in zip(at, g)]
        x += w + gap
    return out, gap


def boards(q, K, r0, r1, y0, y1, a0, a1, seed):
    """One face of a step in boards of uneven width: grooved joints between them, their edges worn; upright where r0 = r1, else lying."""
    even = np.random.default_rng(seed)
    n = round((a1 - a0) * r0 / .215)
    cut = a0 + (a1 - a0) * np.r_[0, np.cumsum(even.uniform(.75, 1.25, n))]
    cut = a0 + (cut - a0) * (a1 - a0) / (cut[-1] - a0)
    flat = r0 != r1
    long = r1 - r0 if flat else y1 - y0
    for i in range(n):
        b, d, sag = .009 / r0, .013, even.uniform(0, .0045)
        g = [(cut[i], d), (cut[i] + b, sag), (cut[i + 1] - b, sag), (cut[i + 1], d)]
        P = np.array([[K + (r1 if v and flat else r0) * up(a) + [0, (y1 if v or flat else y0), 0] + (np.array([0, -k, 0]) if flat else up(a) * k) for a, k in g] for v in (0, 1)])
        out = np.array([0, 1.0, 0]) if flat else -up((cut[i] + cut[i + 1]) / 2)
        side = up((cut[i] + cut[i + 1]) / 2 + math.pi / 2)
        N = np.stack([out - side * .7, out, out, out + side * .7])
        N = np.repeat((N / np.linalg.norm(N, axis=1, keepdims=True))[None], 2, 0)
        k = int(even.integers(8))
        u = [(k + v) * .18 for v in (.006, .050, .950, .994)]
        T = np.array([[(x, y) for x in u] for y in ((0, long) if flat else (.72 - long, .72))])
        q.add("bank", "board", P, N, T, faces(2, 4), out=np.broadcast_to(out, P.shape))


def hung(q, at, a, what):
    """A tray or a ladle on a copper hook at the front of the lower step; `at` is the hook, the way out is -up(a)."""
    out, side = -up(a), up(a + math.pi / 2)
    g = np.linspace(-.5 * math.pi, .9 * math.pi, 9)
    tube(q, "bank", "ring", np.stack([at + out * (.012 + .012 * math.sin(v + .5 * math.pi)) + [0, -.012 * math.cos(v), 0] for v in g]), .0035, 5)
    if what == "tray":
        o = np.array(FORMS["tray"]) * .52
        r = o[:, 0].max()
        t = np.linspace(0, TAU, 13)
        tube(q, "stock", "ring", np.stack([at + out * .016 + [0, -.022 + .020 * math.cos(v), 0] + side * .020 * math.sin(v) for v in t]), .003, 5, closed=True)
        spun(q, "stock", "bright", o, at + out * .010 + [0, -.040 - r, 0], out, 34)
        blows(q, "stock", "bright", r)
        return
    t = np.linspace(0, 1, 9)
    tube(q, "stock", "bright", np.stack([at + out * (.020 + .038 * v ** 3) + [0, .004 - .250 * v, 0] for v in t]), np.interp(t, [0, .1, .5, 1], [.006, .012, .008, .010]), 6)
    bowl = np.array([(0, 0), (.030, .006), (.048, .024), (.054, .046), (.051, .046), (.044, .026), (.026, .010), (0, .005)]) * 1.45
    lean = out * .80 + np.array([0, .60, 0])
    spun(q, "stock", "bright", bowl, at + out * .010 + [0, -.298, 0], lean, 16)
    blows(q, "stock", "bright", .078)


def pile(q, foot, right):
    """What stands on the floor behind a bank: great pots for a feast one on the other, or trays in a pile with a water jar on it."""
    turned(q, "stock", "wood", soft([(.40, 0), (.40, .10), (.38, .115)], .008), foot, 40)
    top(q, "stock", "woodend", .381, .115, foot, n=40)
    y = .115
    if right:
        for k, h, skin in ((1.0, 1, "beaten"), (.80, 1, "fired"), (.60, .96, "bright")):
            y += form(q, "cookpot", k, h, skin, foot + [0, y, 0]) - .018
            r = .372 * k
            for s in (0, math.pi):                    # two ring handles at the shoulder
                c, g = foot + [0, y - .135 * k, 0] + up(s) * (r - .012), np.linspace(0, TAU, 13)
                tube(q, "stock", "ring", np.stack([c + up(s) * .030 + up(s + math.pi / 2) * .055 * k * math.cos(v) + np.array([0, .055 * k * math.sin(v), 0]) + up(s) * .02 * math.sin(v) for v in g]), .009 * k + .002, 6, closed=True)
        lid(q, .200, y, foot, "beaten")
    else:
        for i, k in enumerate((1.36, 1.33, 1.27, 1.22, 1.13, 1.06, .97)):
            form(q, "tray", k, 1, ("beaten", "bright", "fired")[i % 3], foot + [.006 * math.sin(i * 2.4), y, .006 * math.cos(i * 2.4)])
            y += .045 + .004 * (i % 2)
        y += .034 - .009 - .012
        y += form(q, "widejar", 1.1, 1.05, "beaten", foot + [0, y - .025, 0]) - .05
        form(q, "lota", 1.3, 1.0, "bright", foot + [0, y, 0])


def frame(p, out, back):
    """From a work's own metres (x to its left as it looks at us, y up, z forward) into the room; it leans `back` radians."""
    x = np.cross([0, 1.0, 0], out)
    y, z = np.array([0, math.cos(back), 0]) - out * math.sin(back), out * math.cos(back) + np.array([0, math.sin(back), 0])
    return lambda a, b, c: p + x * a + y * b + z * c


def rod(q, at, points, r, n=6):
    tube(q, "bank", "ring", np.array([at(*v) for v in points]), r, n)


def shield(q, H, p, out, name):
    """A holder for met315119: the work is carried by its bare edge alone, on two hooks from below and a clip above; a plain plate stands 6 mm behind it."""
    at = frame(p + [0, .115, 0], out, 0)
    for z, way in ((-.0245, 1), (-.0305, -1)):
        spun(q, "bank", "felt", [(.150, 0), (0, 0)], at(0, .1335, z), out * way, 40)
    spun(q, "bank", "ring", [(.150, -.0310), (.1525, -.0290), (.1525, -.0260), (.150, -.0240)], at(0, .1335, 0), out, 40)
    for x in (-.05, .05):
        rod(q, at, [(x, .004, -.028), (x, .0055, -.012), (x, .0055, .010), (x, .0065, .0145), (x, .0140, .0160)], .0026)
    rod(q, at, [(0, .2790, -.028), (0, .2715, -.010), (0, .2712, .009), (0, .2690, .0140), (0, .2625, .0150)], .0018, 5)
    rod(q, at, [(0, -.115, -.052), (0, .06, -.052), (0, .11, -.046), (0, .1335, -.032)], .0085, 8)
    PLACES[name] = at(0, 0, 0), out, 0
    if name not in GIVEN:
        spun(q, name, "bright", [(.1335, -.012), (.1335, .006), (.120, .010), (0, .014)], at(0, .1335, 0), out, 36)      # until the work comes, a plain round plate
    c = at(0, .1335, 0)
    H.light("group", "SPOT", tuple(c + (at(-.82, .57, .22) - at(0, 0, 0)) * 2.6), 85, (1, .93, .84), size=.03, to=tuple(c), wide=11, blend=.7)   # raking, from the visitor's upper left


def ingot(q, H, p, out, name):
    """A rest for met248493, 28.6 kg: two feet of uneven height under its two corners, a bar across the back 30 cm up; it leans back by 15 degrees."""
    at = frame(p + out * .075 + [0, .040, 0], out, math.radians(15))
    ground = p[1]
    for x, y in ((.14, 0), (-.16, .015)):
        rod(q, at, [(x, y - .009, -.046), (x, y - .009, .036), (x, y - .004, .043), (x, y + .012, .044)], .009, 8)
        rod(q, at, [(x, y - .009, -.046), (x, .16, -.046), (x, .325, -.046)], .008, 8)
        for a in (at(x, y - .009, .024), at(x, y - .009, -.040)):
            tube(q, "bank", "ring", np.array([a, [a[0], ground, a[2]]]), .008, 8)
        a = at(x, .300, -.046)
        tube(q, "bank", "ring", np.array([a, np.array([a[0], ground, a[2]]) - out * .035]), .007, 7)
    rod(q, at, [(-.175, .300, -.037), (.155, .300, -.037)], .0075, 8)
    PLACES[name] = at(0, 0, 0), out, 15
    if name in GIVEN:
        return
    g = np.linspace(0, TAU, 25)                       # until the work comes, a plain slab of its size
    ox = np.stack([.1935 * np.sign(np.cos(g)) * np.abs(np.cos(g)) ** .42, .2225 + .2225 * np.sign(np.sin(g)) * np.abs(np.sin(g)) ** .42], 1)
    way = at(0, 0, 1) - at(0, 0, 0)
    for z, k in ((.028, 1), (-.026, -1)):
        P = np.array([[at(x * m, .2225 + (y - .2225) * m, z) for x, y in ox] for m in (1, 0)])
        q.add(name, "fired", P, np.broadcast_to(way * k, P.shape), np.stack([ox + [.2, 0], np.repeat([[.2, .2225]], 25, 0)]), faces(2, 25), out=np.broadcast_to(way * k, P.shape))
    P = np.array([[at(x, y, z) for x, y in ox] for z in (-.026, .028)])
    N = P - np.array([at(0, .2225, z) for z in (-.026, .028)])[:, None]
    N = N / np.linalg.norm(N, axis=2, keepdims=True)
    q.add(name, "fired", P, N, np.stack([np.stack([g * .2, np.full(25, z)], 1) for z in (0, .054)]), faces(2, 25), out=N)


QUIET = (207, 4.75, 9.97)                             # bearing, height and distance from the middle of the bracket on the wall


def bracket(q, K):
    """One plain bracket high on the bare wall, opposite both doors, for a sacred work (b4528bbe): a round shelf on a curved arm, whole and finished when nothing stands on it."""
    b, y, r = math.radians(QUIET[0]), QUIET[1], QUIET[2]
    out, p = -up(b), K + r * up(b) + [0, y, 0]
    on = lambda h: 10.38 + (4.75 - h) * .36            # how far out the wall is at this height; it leans inwards
    n = np.array([0, -.36, 0]) + out
    n = n / np.linalg.norm(n)
    c = K + on(y - .20) * up(b) + [0, y - .20, 0]
    spun(q, "bank-high", "ring", [(.150, -.02), (.150, .010), (.142, .018), (.118, .020), (.110, .028), (.060, .034), (0, .036)], c, n, 32)
    t = np.linspace(0, 1, 13)[:, None]                 # the arm leaves the wall level and comes up under the shelf
    a, d = c + n * .02, p - [0, .055, 0]
    m = np.array([d[0], a[1] - .02, d[2]])
    tube(q, "bank-high", "ring", (1 - t) ** 2 * a + 2 * t * (1 - t) * m + t ** 2 * d, np.interp(t[:, 0], [0, .5, 1], [.030, .019, .026]), 12)
    turned(q, "bank-high", "ring", soft([(0, -.075), (.030, -.066), (.052, -.048), (.150, -.034), (.226, -.026), (.236, -.014), (.232, 0), (.216, .002)], .004, 2), p, 36)
    top(q, "bank-high", "stand", .217, .002, p, n=36)
    PLACES["high"] = p + [0, .002, 0], out, 0


SEAM = [0.0]                                          # the bearing where a turned vessel closes: always the side away from the visitor, for a step of light can show there
GIVEN = set()                                         # places whose work has come: their stand-in stays away
PLACES = {}                                           # where the works stand: foot, front, how far each leans back
COPPERS = ("bright", "beaten", "fired")               # three fields of one picture, one above the other
FIELD = 1.20


def fold(q):
    """The three coppers become one skin: every piece finds its own field; round the vessel the picture goes on repeating."""
    for name in {n for n, _ in q.p}:
        for i, skin in enumerate(COPPERS):
            if (name, skin) in q.p:
                part, more = q.p.pop((name, skin)), q.m.pop((name, skin))
                for v in part:
                    y = v[2][:, 1]
                    y -= y.min()
                    assert y.max() < FIELD - .06, (name, skin, float(y.max()))
                    y += .03 + FIELD * i
                q.p.setdefault((name, "hammered"), []).extend(part)
                q.m.setdefault((name, "hammered"), []).extend(more)


def add(q, H):
    b = math.radians(DOOR)
    K = np.array([H.C[0], 0, H.C[2]]) + AHEAD * up(b)
    at = lambda a, r, y=0.0: K + r * up(a) + [0, y, 0]
    out = []
    for side in (1, -1):                              # the visitor's right hand lies at the lower bearings
        on = lambda v: b - side * math.radians(v)
        a0, a1 = sorted(on(v) for v in ARC)
        more_light = 1.0 if side > 0 else 1.25        # the bank at the left hand has the darker air behind it
        n, R1, R2 = 28, R + D0, R + D0 + D1
        turned(q, "bank", "wood", [(R2, 0), (R2, HIGH)], tuple(K), n, share=(a1 - a0) / TAU, a0=a0)
        for k, (r0, r1, y0, y1) in enumerate(((R, R, 0, LOW), (R, R1, LOW, LOW), (R1, R1, LOW, HIGH), (R1, R2, HIGH, HIGH))):
            boards(q, K, r0, r1, y0, y1, a0, a1, 10 * k + side + 5)
        for v, what in ((68, "tray"), (75, "ladle"), (113, "ladle")) if side > 0 else ((70, "ladle"), (107, "ladle"), (114, "tray")):
            hung(q, at(on(v), R - .001, LOW - .075), on(v), what)
        for r, y in ((R + .004, LOW - .008), (R1 + .004, HIGH - .008), (R2 - .004, HIGH - .008)):
            tube(q, "bank", "ring", np.array([at(v, r, y) for v in np.linspace(a0, a1, n + 1)]), .012, 5)
        for a, s in ((a0, -1), (a1, 1)):
            t = np.array([math.cos(a), 0, math.sin(a)]) * s
            for r0, r1, h in ((R, R1, LOW), (R1, R2, HIGH)):
                P = np.array([[at(a, r, y) for r in (r0, r1)] for y in (0, h)])
                q.add("bank", "woodend", P, np.broadcast_to(t, P.shape), np.array([[(r, y) for r in (r0, r1)] for y in (0, h)]), faces(2, 2))
        for step, row in ((1, STOCK[side][0]), (0, STOCK[side][1])):
            r0, y0 = ((R1 + .25), HIGH) if step else ((R + .22), LOW)
            spots, gap = place(row, r0, math.radians(ARC[0]), math.radians(ARC[1]))
            assert gap > .08, (side, step, gap)
            for v, (front, what, size, tall, skin, more) in spots:
                a, name = b - side * v, "stock"
                SEAM[0] = a
                p = at(a, r0 - front, y0)
                if what in WAIT:
                    name, (what, size, tall, skin) = "wait-" + what, WAIT[what]
                    r = .21 if what in ("widejar", "handi", "pot", "shield", "ingot") else .16
                    turned(q, "bank", "ring", [(r, 0), (r, .016), (r - .006, .020)], p, 32)   # a low copper disc marks the spot
                    top(q, "bank", "stand", r - .006, .020, p, n=32)
                    p = p + [0, .020, 0]
                    H.light("group", "SPOT", tuple(at(a, R - 1.2, 3.9)), (18 if what == "shield" else 34) * more_light, (1, .93, .84), size=.05, to=tuple(p + [0, .12, 0]), wide=16, blend=.8)
                if what in ("shield", "ingot"):
                    (shield if what == "shield" else ingot)(q, H, p, -up(a), name)
                    continue
                if more == "lean":
                    form(q, what, size, 1, skin, at(a, R1 - .10, LOW + .262 * size + .004), axis=-up(a) * .96 + np.array([0, .28, 0]))
                    continue
                if more[:4] == "tilt":
                    tilted(q, what, size, tall, skin, p, float(more.split()[1]), a + float(more.split()[2]))
                    continue
                if more == "trio":                    # two that stand and one that has rolled over
                    k = .047 * size
                    form(q, what, size, tall, skin, p + up(a + math.pi / 2) * k + up(a) * .4 * k)
                    form(q, what, size, tall, "fired", p - up(a + math.pi / 2) * k + up(a) * .9 * k)
                    tilted(q, what, size, tall, skin, p - up(a) * 1.9 * k, .12, a + 1.2)
                    continue
                h = form(q, what, size, tall, skin, p, name)
                if len(more.split()) == 3:            # another one on its mouth, as they are carried
                    w, k, c = more.split()
                    form(q, w, float(k), 1.0, c, p + [0, h - .010, 0])
                if more == "lid":
                    lid(q, (.150 if what == "pot" else .172) * size, h + .001, p, "bright" if skin == "beaten" else "beaten")
                if more == "pair":
                    form(q, "handi", size * .74, 1.0, "fired", p + [0, h - .006, 0])
                if more == "nest":
                    for k in (.80, .62):
                        form(q, what, size * k, tall * 1.18 / k ** .5, "bright" if skin != "bright" else "beaten", p + [0, .012 + .01 / k, 0])
        foot = at(on(END), R + .52)
        pile(q, foot, side > 0)
        for v in np.linspace(ARC[0] + 6, ARC[1] - 6, 4):
            H.light("group", "SPOT", tuple(at(on(v), R - 1.6, 4.0)), 95 * more_light, (1, .91, .79), size=.12, to=tuple(at(on(v), R + .45, .65)), wide=36, blend=.9)
        H.light("group", "SPOT", tuple(foot + up(b) * 2.0 + [0, 3.9, 0]), 110 * more_light, (1, .91, .79), size=.08, to=tuple(foot + [0, .7, 0]), wide=32, blend=.9)
        ring = [at(v, r) for r, vs in ((R - .02, np.linspace(a0, a1, 9)), (R2 + .02, np.linspace(a1, a0, 9))) for v in vs]
        out.append(dict(what="the coppersmith's bank", floor=0, high=1.5, poly=[[round(float(p[0]), 3), round(float(p[2]), 3)] for p in ring]))
        out.append(dict(what="the coppersmith's pile", floor=0, high=1.4, poly=[[round(float(foot[0] + .42 * math.sin(t)), 3), round(float(foot[2] - .42 * math.cos(t)), 3)] for t in np.linspace(0, TAU, 12, endpoint=False)]))
    bracket(q, np.array([H.C[0], 0, H.C[2]]))
    fold(q)
    return out


def paint(t):
    """Three sheets of beaten copper: bright from the last hammer, darker with use, and as it came from the fire."""
    from paint import V, Area, mix, save, smooth
    w, S, m = 512, .60, 20                            # a tile of 60 cm with 20 rows of blows of 3 cm
    px, rng = S / w, np.random.default_rng(66)
    h = round(3 * FIELD / px)
    A = Area(w, h, px)
    X, Y = A.uv()
    jig = rng.uniform(-.5, .5, (6, m, m)).astype(np.float32)
    best = np.full((h, w), 9, np.float32)
    dx, dy, own = (np.zeros((h, w), np.float32) for _ in range(3))
    i0 = np.floor(Y / S * m)
    for di in (-1, 0, 1):
        i = (i0 + di)
        ii = i.astype(int) % m
        x = X / S * m - .5 * (ii % 2)
        for dj in (-1, 0, 1):
            j = np.floor(x) + dj
            jj = j.astype(int) % m
            u, v = (x - j - .5 - jig[0, ii, jj] * .34) * S / m, (Y / S * m - i - .5 - jig[1, ii, jj] * .30) * S / m
            d = np.hypot(u, v)
            near = d < best
            best, dx, dy, own = np.where(near, d, best), np.where(near, u, dx), np.where(near, v, dy), np.where(near, jig[2, ii, jj], own)
    far = np.clip(best / (S / m * .62), 0, 1)
    sl = np.stack([dx, dy], -1) / (S / m) * .25
    st = A.stain(.6, 0, (.1, .3))
    edge = smooth(.80, 1.0, far)
    C, R = np.zeros((h, w, 3), np.float32), np.zeros((h, w), np.float32)
    for i, (name, a, b, dirt, rough) in enumerate((("bright", V(.955, .640, .520), V(.90, .52, .39), .45, .20), ("beaten", V(.80, .44, .32), V(.62, .29, .19), .60, .28), ("fired", V(.40, .15, .10), V(.15, .062, .055), .50, .40))):
        on = slice(i * h // 3, (i + 1) * h // 3)
        c = mix(mix(a, b, smooth(.25, .85, st[..., 1])), V(.30, .11, .07) if name != "fired" else V(.06, .03, .03), edge * dirt)
        C[on], R[on] = (c * (1 + .10 * own)[..., None])[on], (rough + .08 * edge + .08 * st[..., 0])[on]
    save("copper", "hammered", C, R, 1, sl + A.slope("rub", .3, .4), (S, 3 * FIELD), t)
    # eight boards side by side, each 18 cm wide and 72 cm long: grain along the board, edges and the end at the nose of the step worn bright
    from skins import wave
    from paint import wide
    w, h, px = 2048, 1024, 1.44 / 2048
    y, x = np.mgrid[0:h, 0:w].astype(np.float32) * px
    k, u = np.floor(x / .18).astype(int), np.mod(x / .18, 1)
    own = np.random.default_rng(67).uniform(0, 1, 8)[k]
    warp = wide(h, w, px, 1.4, .09, 1.6, 68, wrap=True)
    line = wide(1, w, px, .10, .007, 1.0, 69, wrap=True)[0]
    g = np.clip(np.interp(np.mod(np.arange(w) + warp * 9 + 97 * k, w), np.arange(w), line) * .24 + .5, 0, 1).astype(np.float32)
    spot = np.clip(wide(h, w, px, .5, .012, .8, 70, wrap=True) * .22 + .5, 0, 1)
    rub = np.clip(wide(h, w, px, .06, .05, 1.2, 71, wrap=True) * .24 + .5, 0, 1)
    side, end = np.minimum(u, 1 - u) * .18, np.minimum(y, .72 - y)
    worn = np.clip(smooth(.026, .006, side + .020 * (rub - .5)) * .8 + smooth(.075, .010, end + .080 * (rub - .5) + .030 * (g - .5)), 0, 1)
    c = mix(mix(V(.120, .066, .037), V(.260, .158, .090), g), V(.070, .040, .026), smooth(.45, 1.0, spot) * .30) * (.70 + .95 * own)[..., None]
    c = mix(c, V(.44, .290, .175), worn * (.25 + .45 * g))
    c = mix(c, V(.012, .008, .005), smooth(.0060, .0030, side))
    nail = np.minimum(np.hypot(np.abs(u - .5) * .18 - .055, y - .045), np.hypot(np.abs(u - .5) * .18 - .055, y - .675))
    c = mix(c, V(.10, .045, .030), smooth(.0045, .0035, nail))
    save("copper", "board", c, .64 + .12 * g - .20 * worn, 0, wave(g * .0006 - smooth(.004, 0, side) * .001, px), (1.44, .72), t)
