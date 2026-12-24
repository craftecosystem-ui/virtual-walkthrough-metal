import json
import sys
import time

from coat import *
from relief import *
from spy import forms, take

SKINS = WEB / "skins"
W_ = math.radians(forms.PITCH) * forms.FACE - .25
OPEN, DENSE = W_ - .17, W_ - .16
REACH = .035
THICK = .055
HOUSES = {"house": "brass", "market": "pale", "field": "steel", "voice": "gold", "body": "copper", "sky": "night", "lamp": "flamed"}


def share(name, pics, metres, cut=None, sd=None, thick=THICK, **more):
    out, t = SKINS / name, {}
    if sd is not None:
        out.mkdir(parents=True, exist_ok=True)
        Image.fromarray((np.clip(.5 + sd / (2 * REACH), 0, 1) * 255 + .5).astype(np.uint8)[::-1]).save(out / f"{name}-deep.png", compress_level=2)
        more |= {"thick": thick, "deep": f"{name}-deep.png", "reach": REACH}
    save(out, name, pics, metres, t, cut=cut, **more)
    (out / "skin.json").write_text(json.dumps(t[name], indent=1), encoding="utf-8")


class Tile(Sheet):
    def __init__(self, w, h, px=.0015, fine=2, x0=None, margin=None):
        self.tile = h
        self.m_ = h if margin is None else margin
        super().__init__(w, h + 2 * self.m_, px, fine, x0, -self.m_, True)

    def picture(self, W, H, E, sd=None, extra=None):
        q = sheet(self, W, H, 1, E, sd, (0, self.tile))
        if extra is not None:
            q["X"] = sheet(self, W, H, 1, extra, None, (0, self.tile))["E"]
        return q


class As:
    def __init__(self, s, w):
        self.s, self.w = s, w

    def polys(self, *a):
        return self.s.polys(*a)


def field(kind, dense):
    w, h = {("lamp", 0): (OPEN / 5 * 2, .82), ("house", 0): (OPEN / 2, OPEN / 2), ("market", 0): (OPEN / 2, OPEN / 2), ("field", 0): (OPEN / 2, OPEN / 2), ("voice", 0): (OPEN / 2, 1.12), ("body", 0): (OPEN / 5 * 2, OPEN / 5 * 2), ("sky", 0): (OPEN / 2, OPEN / 2), ("lamp", 1): (DENSE / 9 * 4, .80), ("field", 1): (DENSE / 8 * 3, DENSE / 8 * 3), ("voice", 1): (DENSE / 10 * 4, .84), ("star", 1): (DENSE / 9 * 4, DENSE / 9 * 4)}[(kind, dense)]
    s = Tile(w, h, .0016, 2)
    X, Y = s.fine()
    lo, hi = s.y0, s.y0 + s.h
    lit, nodes, nr = None, [], .02
    if not dense:
        a = As(s, W_)
        m, nodes, nr = forms.lattice(a, kind, X, Y, lo, hi)
        lit = getattr(a, "lit", None)
    elif kind == "lamp":
        cw, ch = DENSE / 9, .40
        m = forms.bars_ogee(X, Y, cw, ch, .022, lo)
        c = forms.cells_ogee(w, lo, hi, cw, ch, lo)
        q, o, _ = forms.flames_in(c, cw, ch, .64, .80)
        lit = s.polys(q)
        m = m | (lit & ~s.polys(o))
        nodes = [(x, y - ch / 2) for x, y in c]
    elif kind == "field":
        p = DENSE / 8
        u, v = (X / p + .5) % 1 * p - p / 2, ((Y - lo) / p) % 1 * p - p / 2
        m = (np.abs(np.abs(u) + np.abs(v) - p / 2) < .017) | (np.abs(u) + np.abs(v) < p * .20) | (np.abs(u) < .006) | (np.abs(v) < .006)
        lit = np.abs(u) + np.abs(v) < p * .21
        nodes = [((i + .5) * p, lo + j * p) for i in range(-3, 3) for j in range(int(s.h / p) + 1)]
        nr = .016
    elif kind == "voice":
        p = DENSE / 10
        m = np.abs((X / p) % 1 - .5) * p < p * .5 - .018 - .022 * np.abs(np.sin((Y - lo) * np.pi / .42))
        m = ~m | (np.abs(((Y - lo) / .42 + .5) % 1 - .5) * .42 < .010)
        nodes = [(i * p, lo + j * .42) for i in range(-3, 4) for j in range(int(s.h / .42) + 1)]
        nr = .017
    else:
        p = DENSE / 9
        u, v = (X / p + .5) % 1 * p - p / 2, ((Y - lo) / p) % 1 * p - p / 2
        rho, th = np.hypot(u, v), np.arctan2(u, v)
        m = ~(rho < p * (.36 - .15 * (np.abs((th / (TAU / 8) + .5) % 1 - .5) * 2) ** .8))
        nodes = [((i + .5) * p, lo + j * p) for i in range(-3, 3) for j in range(int(s.h / p) + 1)]
        nr = .015
    if kind != "house":
        m = m | s.discs([((x - s.x0) % s.w + s.x0, y) for x, y in nodes], nr * 1.08)
    d = s.sd(m)
    s.H = dome(d, .016, .011) - .011
    s.H = s.H - .0016 * np.exp(-((d - .0088) / .0016) ** 2)
    if lit is not None:
        g = s.sd(lit)
        s.H = np.where(g > 0, s.H + .0035 * smooth(0, .006, g), s.H)
        s.K = np.where(g > 0, 1, 0)
    seen = {}
    for x, y in nodes:
        x = (x - s.x0) % s.w + s.x0
        j, i = int(round((y - s.y0) / s.h * (s.ny - 1))), int(round((x - s.x0) / s.w * (s.nx - 1)))
        if 0 <= j < s.ny and d[j, i] > -.004:
            seen[(round(x, 2), round(y, 2))] = (x, y)
    with tone(s, 2):
        s.balls(list(seen.values()), nr * 1.25, nr * .16, -.001)
        s.balls(list(seen.values()), nr, nr * .62, .001)
    return s, d


def lattices(only=None):
    todo = [(k, 0, k, v) for k, v in HOUSES.items()] + [("lamp", 1, "lamp", "flamed"), ("field", 1, "field", "steel"), ("voice", 1, "voice", "gold"), ("star", 1, "sky", "night"), ("field", 0, "lamp", "flamed"), ("field", 1, "lamp", "flamed"), ("body", 0, "lamp", "flamed"), ("star", 1, "lamp", "flamed")]
    for i, (kind, dense, level, look) in enumerate(todo):
        name = f"screen-{level}-{kind}{'-close' if dense else ''}"
        if only and only not in name:
            continue
        s, d = field(kind, dense)
        px = .0009 if level == "lamp" else .001
        W, H = four(s.w / px), four(s.tile / px)
        q = s.picture(W, H, s.wear(k1=60, k2=10), d)
        C = Cloth(W, H, s.w, s.tile, wrap=(True, True), seed=20 + i)
        share(name, coat(C, look, q["H"], q["E"], q["K"]), (s.w, s.tile), cut=edge(q["sd"], px), sd=q["sd"])


def post():
    got = take("post", .5)[0]
    n = [got[f"post{k}"] for k in (0, 1)]
    w, h = n[0][0].w, n[0][0].h
    W, H = 848, 1296
    rows = []
    for k, (s, _, E) in enumerate(n):
        q = sheet(s, W, H, 2, E)
        rows.append({a: np.roll(b, W // 2, 1) if k else b for a, b in q.items()})
    q = {a: np.concatenate([rows[0][a], rows[1][a]]) for a in rows[0]}
    C = Cloth(2 * W, 2 * H, 2 * w, 2 * h, wrap=(True, True), seed=31)
    c, r, m, sl, hollow = coat(C, "post", np.maximum(q["H"], -.075), q["E"], q["K"])
    share("shaft-post", (c, r, m, sl, hollow), (2 * w, 2 * h))


def bowl():
    w, h = 1.16, 1.56
    s = Sheet(w, h, .003, fine=2, y0=-h / 2)
    r, th = np.hypot(s.X, s.Y * .78), np.arctan2(s.X, s.Y)
    s.H = .0075 * np.abs(np.cos(th * 10)) ** .8 * smooth(.07, .16, r) - .004 * np.exp(-((r - .165) / .008) ** 2)
    s.H += np.where(r < .15, .010 * np.sqrt(np.maximum(0, 1 - ((r - .125) / .016) ** 2)) * (np.abs(r - .125) < .016), 0)
    E = np.clip(s.wear(k1=90, k2=14) - .30 * smooth(.02, .30, s.Y) * np.exp(-(s.X / .10) ** 2), 0, 1)
    W, H = 580, 780
    q = sheet(s, W, H, 1, E)
    C = Cloth(W, H, w, h, wrap=(False, False), seed=32)
    c, r, m, sl, hollow = coat(C, "sun", q["H"], q["E"])
    x, y = np.meshgrid((np.arange(W) + .5) / W * w - w / 2, (np.arange(H) + .5) / H * h - h / 2)
    soot = np.exp(-(x / (.055 + .10 * np.clip(y + .15, 0, 1))) ** 2) * ramp(y, -.12, .10) * (.55 + .45 * C.read("stain", .33, (0,), (.2, .1))[..., 0]) * .9
    c = mix(soot, c, V(.020, .015, .012))
    share("shaft-bowl", (c.astype(np.float32), np.clip(r + soot * .30, 0, 1), np.clip(m * (1 - soot * .8), 0, 1), sl, hollow), (w, h))


def band():
    w, n = math.radians(forms.PITCH) * forms.R0, 8
    s = Sheet(w, .90, .0024, fine=3, y0=-.62, ring=True)
    s.H[:] = -.05
    s.H = np.where(s.Y < -.48, -.085 + .03 * smooth(-.62, -.48, s.Y), s.H)
    with tone(s, 1):
        forms.petals(s, -.615, -.485, n * 2, .024, -.075, up=False)
    forms.torus(s, -.462, .020, -.055, .045)
    forms.torus(s, -.432, .010, -.055, .020)
    p = w / n
    at = [s.x0 + (i + .5) * p for i in range(n)]
    for x in at:
        forms.niche(s, x, p * .60, -.392, -.215, -.092, -.05, .06, lobes=3, frame=.013, shell=0, pearls=False)
    hole = s.sd(~s.polys([arch(p * .60, -.392, -.215, -.092, 3, .5, cx=x) for x in at]))
    s.H = np.where(hole < 0, -.062, s.H)
    s.H = np.where((s.Y > -.405) & (s.Y < -.392), np.maximum(s.H, -.032), s.H)
    for i in range(n + 1):
        with tone(s, 2):
            forms.column(s, s.x0 + i * p, -.392, -.115, .016, -.05, rings=(.2, .8), flutes=5)
    for x in at:
        for sx in (-1, 1):
            with tone(s, 1):
                forms.flower(s, (x + sx * p * .335, -.135), .021, 8, .007, -.05)
    forms.torus(s, -.072, .010, -.055, .020)
    with tone(s, 2):
        s.balls([(s.x0 + (i + .5) * w / (n * 7), -.048) for i in range(n * 7)], .0115, .011, -.05)
    forms.torus(s, -.006, .030, -.05, .050)
    s.H = np.where(np.abs(s.Y + .006) < .024, s.H + .0028 * np.cos(TAU * (s.X / (w / 96) + s.Y / .07)), s.H)
    forms.torus(s, .036, .010, -.058, .020)
    with tone(s, 1):
        forms.petals(s, .046, .262, n * 2, .030, -.075)
    s.H = np.where(s.Y > .262, -.085, s.H)
    E = s.wear(k1=70, k2=9)
    E = np.where(s.H < -.07, .5 + .4 * E, E)
    W, H = 2560, 904
    q = sheet(s, W, H, 1, E, hole)
    C = Cloth(W, H, w, .90, seed=33)
    pics = coat(C, "post", q["H"], q["E"], q["K"])
    share("shaft-band", pics, (w, .90), cut=edge(q["sd"], w / W), sd=q["sd"], thick=.05)


def trough():
    p, h = math.radians(forms.PITCH) * forms.R0 / 8, .72
    s = Sheet(2 * p, h, .002, fine=2, ring=True)
    x = (s.X / p) % 1 - .5
    x, y = x * p, s.Y - .20
    r, th = np.hypot(x, y), np.arctan2(x, np.maximum(y, 1e-4))
    s.H = np.where(y > 0, .006 * np.abs(np.cos(th * 9)) ** .8 * smooth(.03, .08, r), 0)
    k = np.abs(np.abs(x) - p / 2)
    s.H = np.where(k < .016, .012 * np.sqrt(np.maximum(0, 1 - (k / .016) ** 2)), s.H)
    E = np.clip(s.wear(k1=80, k2=12) - .26 * np.exp(-(x / .035) ** 2) * smooth(.10, .40, s.Y), 0, 1)
    W, H = 640, 720
    q = sheet(s, W, H, 1, E)
    C = Cloth(W, H, 2 * p, h, seed=34)
    c, r, m, sl, hollow = coat(C, "sun", q["H"], q["E"])
    u = (((np.arange(W) + .5) / W * 2) % 1 - .5) * p
    X, Y = np.meshgrid(u, (np.arange(H) + .5) / H * h)
    soot = np.exp(-(X / (.018 + .10 * np.clip(Y - .20, 0, 1))) ** 2) * ramp(Y, .20, .42) * (.5 + .5 * C.read("stain", .33, (0,), (.6, .1))[..., 0])
    c = mix(soot, c, V(.018, .014, .011))
    share("shaft-trough", (c.astype(np.float32), np.clip(r + soot * .3, 0, 1), np.clip(m * (1 - soot * .85), 0, 1), sl, hollow), (2 * p, h))


def rib():
    w, h = .27, 1.155
    s = Tile(w, h, .0014, 2, margin=.33)
    s.ring = False
    dx = np.abs(s.X)
    kn = np.abs((s.Y / h + .5) % 1 - .5) * h
    s.H = -.055 + .018 * smooth(.135, .127, dx) - .006 * np.exp(-((dx - .112) / .004) ** 2)
    rr = .062 + .024 * np.sqrt(np.maximum(0, 1 - (kn / .034) ** 2)) + .012 * np.sqrt(np.maximum(0, 1 - ((kn - .060) / .016) ** 2)) + .008 * np.sqrt(np.maximum(0, 1 - ((kn - .088) / .010) ** 2))
    z = -.045 + np.sqrt(np.maximum(0, rr ** 2 - dx ** 2)) * .52
    tw = np.arcsin(np.clip(s.X / rr, -1, 1))
    z = z + np.where(kn > .105, .0052 * np.cos(tw * 7 + s.Y * TAU / (h / 4)), 0)
    s.H = np.where(dx < rr, np.maximum(s.H, z), s.H)
    with tone(s, 2):
        forms.rivets(s, [(x, (i + .5) * .165) for i in range(-3, 10) for x in (-.099, .099)], .0125, -.037)
    s.K = np.where((dx < rr) & (kn < .100), 1, s.K)
    E = s.wear(k1=70, k2=9)
    bulge = np.where(dx < .062, -.045 + np.sqrt(np.maximum(0, .062 ** 2 - dx ** 2)) * .52, -.045)
    s.H = s.H - gaussian_filter(bulge, 2)
    W, H = 272, 1156
    q = s.picture(W, H, E)
    share("shaft-rib", coat(Cloth(W, H, w, h, wrap=(False, True), seed=35), "post", q["H"], q["E"], q["K"]), (w, h))


def trims():
    s = Sheet(.64, .08, .0010, fine=2, ring=True)
    y = np.minimum(s.Y, .08 - s.Y)
    s.H = .006 * smooth(0, .006, y) + .004 * np.exp(-((s.Y - .060) / .005) ** 2) - .002 * np.exp(-((s.Y - .050) / .0018) ** 2) - .002 * np.exp(-((s.Y - .014) / .0018) ** 2)
    s.H += .0016 * np.cos(TAU * s.X / .032) * np.exp(-((s.Y - .036) / .008) ** 2) * (np.abs((s.X / .16) % 1 - .5) < .36)
    s.K[:] = 4
    with tone(s, 1):
        forms.rivets(s, [(s.x0 + k * .16, .036) for k in range(5)], .013, .006)
    W, H = 640, 80
    q = sheet(s, W, H, 1, s.wear(k1=90, k2=12))
    share("shaft-frame", coat(Cloth(W, H, .64, .08, wrap=(True, False), seed=36), "flamed", q["H"], q["E"], q["K"]), (.64, .08))

    p, h = DENSE / 9, .20
    s = Sheet(4 * p, h, .0012, fine=2, y0=-.10, ring=True)
    k = np.abs(s.Y)
    s.H = .010 * smooth(.10, .09, k) + .012 * np.exp(-((k - .076) / .008) ** 2)
    with tone(s, 1):
        forms.scrolls(s, [((s.x0 + (i + .5) * p + sx * .072, 0), .030, math.radians(200 if sx < 0 else -20), 1 if sx < 0 else -1) for i in range(4) for sx in (-1, 1)], .008, .008, .008)
    with tone(s, 2):
        for i in range(5):
            forms.flower(s, (s.x0 + i * p, 0), .050, 8, .016, .010)
        for i in range(4):
            forms.flower(s, (s.x0 + (i + .5) * p, 0), .026, 8, .010, .010)
    s.K = np.where(np.abs(k - .076) < .012, 1, s.K)
    W, H = 964, 200
    q = sheet(s, W, H, 1, s.wear(k1=70, k2=10))
    share("shaft-bar", coat(Cloth(W, H, 4 * p, h, wrap=(True, False), seed=37), "post", q["H"], q["E"], q["K"]), (4 * p, h))

    s = Sheet(.48, .125, .0008, fine=2, ring=True)
    v = s.Y
    s.H = roll(v, .050, .012) + .0045 * np.cos(TAU * (s.X / .030 + v / .055)) * smooth(0, .010, v) * smooth(.050, .040, v)
    s.H = np.where(v > .052, .004 * smooth(.125, .118, v), s.H)
    s.balls([(s.x0 + (i + .5) * .024, .069) for i in range(20)], .0112, .0095, .002)
    s.H = np.maximum(s.H, roll(v - .086, .026, .010))
    s.H = np.where((v > .088) & (v < .110), s.H - .0025 * (np.cos(TAU * s.X / .012) > .75), s.H)
    s.K[:] = 1
    W, H = 600, 156
    q = sheet(s, W, H, 1, s.wear(k1=90, k2=14))
    share("shaft-mould", coat(Cloth(W, H, .48, .125, wrap=(True, False), seed=38), "gold", q["H"], q["E"], q["K"]), (.48, .125))

    p = .118
    s = Tile(6 * p, 6 * p, .0014, 2, margin=p)
    X, Y = s.fine()
    u, v = (X / p) % 1 * p - p / 2, (Y / p) % 1 * p - p / 2
    d = s.sd(~(np.hypot(u, v) < p * (.27 + .10 * np.cos(4 * np.arctan2(u, v)))))
    s.H = dome(d, .012, .008) - .008 - .0014 * np.exp(-((d - .0075) / .0014) ** 2)
    s.K[:] = 3
    with tone(s, 1):
        s.balls([(s.x0 + i * p, j * p) for i in range(7) for j in range(-1, 8)], .011, .008, 0)
    W = 708
    q = s.picture(W, W, s.wear(k1=70, k2=10), d)
    share("shaft-spandrel", coat(Cloth(W, W, 6 * p, 6 * p, wrap=(True, True), seed=39), "post", q["H"], q["E"], q["K"]), (6 * p, 6 * p), cut=edge(q["sd"], 6 * p / W), sd=q["sd"])


JAMB = 2 * math.radians(forms.SIDE) * forms.FACE / 2 - math.radians(forms.GATE) * forms.FACE - .125
JAMB_HIGH = 1.70
NICHE = dict(jamb=(.50, .32, .909, 1.38), post0=(.54, .475, 1.03, 1.40), post1=(.54, .475, .98, 1.40))


def jamb():
    w, h = JAMB, JAMB_HIGH
    s = Tile(w, h, .0022, 3, margin=.30)
    s.ring = False
    a, b, c, d = NICHE["jamb"]
    for k in (-1, 0, 1):
        o = k * h
        if k == 0:
            forms.niche(s, 0, a, b, c, d, 0, .30, frame=.024)
        for q in (-.30, .30):
            with tone(s, 2):
                forms.column(s, q, o + b - .02, o + c, .020, 0, flutes=6)
        for sx in (-1, 1):
            with tone(s, 1):
                forms.vine(s, sx * .352, o + .34, o + h - .16, .026, .010, 0, .0065, sx)
            with tone(s, 1):
                forms.flower(s, (sx * .255, o + 1.345), .062, 8, .018, 0)
            with tone(s, 2):
                forms.flower(s, (sx * .155, o + 1.475), .034, 8, .011, 0)
        for yy, r in ((.02, .026), (.075, .012), (h - .055, .012)):
            q = np.clip(np.abs(s.Y - o - yy) / r, 0, 1)
            s.H = np.where(q < 1, np.maximum(s.H, r * .9 * np.sqrt(1 - q * q)), s.H)
        pw = w / 7
        sh = [leaf(PETAL, pw * .94, .17, (-w / 2 + (j + .5) * pw, o + .09)) for j in range(7)]
        dd = s.sd(s.polys(sh))
        with tone(s, 1):
            s.H = np.where(dd > 0, np.maximum(s.H, dome(dd, .012, .022) - .008 * smooth(.012, .04, dd)), s.H)
    E = s.wear(k1=60, k2=8)
    s.H = np.maximum(s.H, -.03)
    W, H = 712, 1544
    q = s.picture(W, H, E)
    share("shaft-jamb", coat(Cloth(W, H, w, h, wrap=(False, True), seed=40), "post", q["H"], q["E"], q["K"]), (w, h))


def reveal():
    w, h = .48, .96
    s = Tile(w, h, .0014, 2, margin=.48)
    s.ring = False
    k = np.abs(s.X)
    s.H = .010 * smooth(.24, .23, k) + .014 * np.exp(-((k - .205) / .010) ** 2) + .006 * np.exp(-((k - .178) / .004) ** 2)
    s.K = np.where(np.abs(k - .205) < .014, 1, s.K)
    with tone(s, 1):
        forms.vine(s, 0, -.96, 1.92, .105, .017, .008, .016)
    with tone(s, 2):
        s.balls([(sx * .205, i * .032) for i in range(-16, 48) for sx in (-1, 1)], .0085, .006, .020)
    W, H = 480, 960
    q = s.picture(W, H, s.wear(k1=70, k2=10))
    share("shaft-reveal", coat(Cloth(W, H, w, h, wrap=(False, True), seed=41), "post", q["H"], q["E"], q["K"]), (w, h))


def shutter():
    p = math.radians(forms.GATE) * forms.FACE / 4
    w, h = 2 * p, 2 * p * 1.25
    s = Tile(w, h, .0016, 2, margin=p * 1.25)
    X, Y = s.fine()
    ph = p * 1.25
    u, v = (X / p + .5) % 1 * p - p / 2, (Y / ph) % 1 * ph - ph / 2
    e = np.minimum(p / 2 - np.abs(u), ph / 2 - np.abs(v))
    r, th = np.hypot(u, v), np.arctan2(u, v)
    star = r < .118 * (.93 - .38 * (np.abs((th / (TAU / 8) + .5) % 1 - .5) * 2) ** .8)
    eye = r < .045
    ring = np.abs(r - .068) < .009
    petal = (r < .116) & (np.abs(np.sin((th - np.round(th / (TAU / 8)) * TAU / 8))) * r < .007)
    corner = np.hypot(np.abs(u) - .148, np.abs(v) - .190) < .014
    d = s.sd(~(star & ~(eye | ring | petal)) & ~corner)
    s.H[:] = 0
    x, y = (s.X / p + .5) % 1 * p - p / 2, (s.Y / ph) % 1 * ph - ph / 2
    k = np.minimum(p / 2 - np.abs(x), ph / 2 - np.abs(y))
    s.H = np.where(k < .030, .014 * smooth(0, .004, .030 - k), 0) + .006 * np.exp(-((k - .040) / .005) ** 2)
    q = np.hypot(x, y)
    s.H = np.maximum(s.H, np.where(np.abs(q - .134) < .011, .010 * np.sqrt(np.maximum(0, 1 - ((q - .134) / .011) ** 2)), 0))
    s.K = np.where((np.abs(q - .134) < .011) | (np.abs(k - .040) < .006), 1, s.K)
    s.H = np.minimum(s.H, s.H + dome(d, .010, .007) - .007)
    with tone(s, 2):
        s.balls([(i * p + s.x0, j * ph) for i in range(3) for j in range(-1, 4)], .026, .024, .012)
        s.balls([((i + .5) * p + s.x0, (j + .5) * ph) for i in range(2) for j in range(-1, 4)], .020, .014, 0)
    W, H = four(w / .0011), four(h / .0011)
    q = s.picture(W, H, s.wear(k1=60, k2=10), d)
    share("shaft-shutter", coat(Cloth(W, H, w, h, wrap=(True, True), seed=42), "post", q["H"], q["E"], q["K"]), (w, h), cut=edge(q["sd"], w / W), sd=q["sd"], thick=.045)


def boss():
    sys.argv = [a for a in sys.argv if a != "look"]
    forms.MESH.clear()
    s = Sheet(W_ - .16, W_ - .16, .0030, fine=2, y0=-(W_ - .16) / 2)
    rr = np.hypot(s.X, s.Y)
    s.H[:] = -.012
    ringed = lambda r0, hw, h: np.where(np.abs(rr - r0) < hw, -.012 + h * np.sqrt(np.maximum(0, 1 - ((rr - r0) / hw) ** 2)), -9)
    s.H = np.where(rr < .84, np.maximum(s.H, -.012 + .010 * smooth(.84, .80, rr)), s.H)
    with tone(s, 1):
        s.H = np.maximum(s.H, ringed(.79, .022, .022))
    for k, r0, r1, h, tn, tw in ((32, .56, .755, .030, 4, 0), (32, .56, .755, .036, 4, math.pi / 32), (16, .30, .545, .046, 1, 0), (16, .30, .545, .055, 1, math.pi / 16)):
        dd = s.sd(s.polys([leaf(PETAL, TAU * r1 / k * .90, r1 - r0, (math.sin(q * TAU / k + tw) * r0, math.cos(q * TAU / k + tw) * r0), turn=-(q * TAU / k + tw)) for q in range(k)]))
        with tone(s, tn):
            s.H = np.where(dd > 0, np.maximum(s.H, -.004 + dome(dd, .030, h) - .010 * np.exp(-((dd - .011) / .0035) ** 2)), s.H)
    with tone(s, 2):
        s.H = np.maximum(s.H, ringed(.295, .020, .060))
        s.balls([(.295 * math.sin(q * TAU / 40), .295 * math.cos(q * TAU / 40)) for q in range(40)], .017, .020, .040)
    with tone(s, 1):
        s.H = np.where(rr < .27, np.maximum(s.H, .015 + .11 * np.sqrt(np.maximum(0, 1 - (rr / .27) ** 2))), s.H)
        s.H = np.maximum(s.H, np.where(rr < .07, .125 + .05 * np.sqrt(np.maximum(0, 1 - (rr / .07) ** 2)), -9))
    E = s.wear(k1=60, k2=10)
    s.H = np.where(rr < .30, s.H - np.where(rr < .27, .11 * np.sqrt(np.maximum(0, 1 - (rr / .27) ** 2)), 0) * .92, s.H)
    n = 1448
    q = sheet(s, n, n, 1, E)
    share("shaft-boss", coat(Cloth(n, n, s.w, s.h, wrap=(False, False), seed=43), "coppered", q["H"], q["E"], q["K"]), (s.w, s.h))


def lid():
    s, _, E = take("lid", .5)[0]["lid"]
    W, H = 568, 2720
    q = sheet(s, W, H, 2, E)
    share("shaft-lid", coat(Cloth(2 * W, H, 2 * s.w, s.h, seed=44), "sun", q["H"], q["E"], q["K"]), (2 * s.w, s.h))


def walls():
    looks = {"house": ((.70, .40, .15), (.42, .20, .07)), "market": ((.80, .74, .62), (.52, .43, .30)), "field": ((.42, .105, .050), (.20, .045, .025)), "voice": ((.86, .60, .22), (.50, .28, .08)), "body": ((.62, .22, .17), (.34, .10, .08)), "sky": ((.055, .070, .150), (.020, .026, .060))}
    for i, (k, (a, b)) in enumerate(looks.items()):
        n, w = 1024, 2.4
        C = Cloth(n, n, w, w, wrap=(True, True), seed=50 + i)
        big, fine = C.read("stain", 2.4, (0, 1, 2), (.1, .3)), C.read("stain", .60, (0, 1), (.4, .2))
        t = ramp(big[..., 0] * .6 + fine[..., 0] * .4, .25, .85)
        c = mix(t, V(*a), V(*b)) * (.88 + .24 * fine[..., 1:2])
        s = C.slope("beat", 1.2, .10)[0] + C.slope("rub", .6, .20)[0]
        m = np.zeros((n, n), np.float32)
        r = .62 + .20 * t
        if k in ("voice", "sky"):
            rng = np.random.default_rng(i)
            if k == "voice":
                q = 2.4 / 12
                x, y = np.meshgrid((np.arange(n) + .5) / n * w, (np.arange(n) + .5) / n * w)
                e = np.minimum(np.abs((x / q) % 1 - .5), np.abs((y / q) % 1 - .5))
                m = ramp(big[..., 1] + fine[..., 1] * .5, .95, .55) * (e < .485)
                r = r - .34 * m
            else:
                im = np.zeros((n, n), bool)
                x, y = np.meshgrid(np.arange(n), np.arange(n))
                for px, py, pr in zip(rng.uniform(0, n, 90), rng.uniform(0, n, 90), rng.uniform(5, 13, 90)):
                    dx, dy = (x - px + n / 2) % n - n / 2, (y - py + n / 2) % n - n / 2
                    rr, th = np.hypot(dx, dy), np.arctan2(dx, dy)
                    im |= rr < pr * (1 - .62 * (np.abs((th / (TAU / 8) + .5) % 1 - .5) * 2) ** .7)
                m = gaussian_filter(im.astype(np.float32), .7)
                c = mix(m, c, V(1.0, .74, .34))
                r = r - .36 * m
        share(f"lime-{k}", (np.clip(c, 0, 1).astype(np.float32), np.clip(r, .1, 1), m, s, None), (w, w))


ALL = dict(lattices=lattices, post=post, bowl=bowl, band=band, trough=trough, rib=rib, trims=trims, jamb=jamb, reveal=reveal, shutter=shutter, boss=boss, lid=lid, walls=walls)

if __name__ == "__main__":
    t = time.time()
    for a in [a for a in sys.argv[1:] if a != "show"] or ALL:
        f, _, q = a.partition(":")
        ALL[f](*([q] if q else []))
        print(a, round(time.time() - t, 1), "s", flush=True)
