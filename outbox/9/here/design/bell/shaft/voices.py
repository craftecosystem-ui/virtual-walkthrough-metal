import sys
import time

from scipy.ndimage import label

from shaft_skins import *

NAMES = ("house", "market", "field", "voice", "body", "sky")
PIT = math.radians(forms.PITCH) * forms.R0
SLOT = PIT / 8
LAMPS = {
    "house": [(0, 1.5), (-1, .75), (1, .75)],
    "market": [(-2.5, 1), (-1.5, 1), (1.5, 1), (2.5, 1)],
    "field": [(-3, 1), (0, 1), (3, 1)],
    "voice": [(-2, .7), (-1, 1), (0, 1.35), (1, 1), (2, .7)],
    "body": [(-3, .75), (-2, 1.3), (-1, .75), (1, .75), (2, 1.3), (3, .75)],
    "sky": [(-3, .7), (-2, .8), (0, 1.7), (2, .8), (3, .7)],
}
BODY = {
    "house": [(.022, 0), (.046, .014), (.056, .032), (.050, .050), (.036, .061), (.045, .072)],
    "market": [(.034, 0), (.010, .010), (.008, .046), (.040, .054), (.057, .062), (.058, .070)],
    "field": [(.028, 0), (.012, .010), (.008, .030), (.026, .054), (.036, .080), (.040, .086)],
    "voice": [(.012, 0), (.024, .010), (.028, .030), (.034, .052), (.050, .074), (.056, .080)],
    "body": [(.018, 0), (.040, .010), (.052, .032), (.044, .054), (.034, .062), (.042, .070)],
    "sky": [(.030, 0), (.012, .008), (.010, .036), (.032, .050), (.052, .064), (.056, .074)],
}
ARCH = {"house": ("oven", .30), "market": ("gable", .42), "field": ("lancet", .78), "voice": ("wave", .56), "body": ("beads", .52), "sky": ("round", .50)}


def disc(c, r, n=48, a0=0.0, a1=TAU):
    a = np.linspace(a0, a1, n)
    return np.stack([c[0] + r * np.sin(a), c[1] + r * np.cos(a)], 1)


def star(c, r, k, inner=.45, turn=0.0):
    a = np.arange(2 * k) * math.pi / k + turn
    q = r * np.where(np.arange(2 * k) % 2, inner, 1)
    return np.stack([c[0] + q * np.sin(a), c[1] + q * np.cos(a)], 1)


def box_(x0, y0, x1, y1):
    return np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], float)


def solid(half, at=(0, 0), k=1.0, smooth_=True):
    q = np.array(half, float)
    if smooth_:
        t = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        u = np.linspace(0, t[-1], 60)
        q = np.stack([PchipInterpolator(t, q[:, i])(u) for i in (0, 1)], 1)
    return np.concatenate([q, q[::-1] * [-1, 1]]) * k + np.array(at)


def blade(a, b, w, tip=.30):
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    L = np.hypot(*d)
    d /= L
    n = np.array([-d[1], d[0]])
    return np.array([a + n * w * .36, a + d * L * (1 - tip) + n * w * .5, b, a + d * L * (1 - tip) - n * w * .5, a - n * w * .36])


def moon(c, r, f):
    a = np.linspace(-math.pi / 2, math.pi / 2, 36)
    x, y = r * np.cos(a), r * np.sin(a)
    k = math.cos(TAU * f)
    if f < .5:
        q = np.r_[np.stack([x, y], 1), np.stack([k * x, y], 1)[::-1]]
    else:
        q = np.r_[np.stack([-x, y], 1), np.stack([-k * x, y], 1)[::-1]]
    return q + np.array(c)


def moons(at, r):
    n = len(at)
    on, off = [], []
    for i, c in enumerate(at):
        f = i / n
        on.append(disc(c, r) if i in (0, n / 2) else moon(c, r, f))
        if i == 0:
            off.append(disc(c, r * .74))
    return on, off


def coin(c, r):
    return disc(c, r), [leaf(PETAL, r * .15, r * .27, (c[0] + math.sin(a) * r * .17, c[1] + math.cos(a) * r * .17), turn=-a) for a in np.arange(8) * TAU / 8]


JAR = [(.060, 0), (.052, .014), (.092, .045), (.122, .105), (.108, .160), (.054, .205), (.048, .225), (.084, .258), (.086, .270)]
HANDI = [(.070, 0), (.118, .034), (.138, .088), (.126, .140), (.100, .160), (.128, .178), (.128, .190), (.080, .212), (.026, .232), (.014, .250), (.026, .268), (.012, .288), (0, .290)]
EWER = [(.050, 0), (.030, .020), (.070, .070), (.088, .120), (.060, .172), (.028, .210), (.030, .250), (.048, .272), (.020, .296), (0, .306)]
BELL = [(.088, 0), (.090, .012), (.070, .036), (.058, .090), (.052, .130), (.032, .158), (.012, .166), (.012, .190)]


class Net:
    def __init__(self, w, h):
        self.s = Tile(w, h, .0016, 2)
        self.w, self.h = w, h
        n = self.s
        self.m = np.zeros((n.n, n.m), bool)
        self.lit = {}
        self.line = []
        self.dots = []

    def rows(self, q):
        return [np.asarray(p) + [0, j * self.h] for p in q for j in (-1, 0, 1)]

    def put(self, shapes, off=(), k=0):
        a = self.s.polys(self.rows(shapes), self.rows(off))
        self.m |= a
        if k:
            self.lit[k] = self.lit.get(k, False) | a
        return a

    def wire(self, paths, w, k=0):
        a = self.s.lines(self.rows(paths), w)
        self.m |= a
        if k:
            self.lit[k] = self.lit.get(k, False) | a

    def chase(self, paths):
        self.line += self.rows(paths)

    def pearl(self, c, r):
        self.dots += [(x, y + j * self.h, r) for x, y in c for j in (-1, 0, 1)]

    def cut(self, shapes):
        a = self.s.polys(self.rows(shapes))
        self.m &= ~a

    def done(self, nodes=(), nr=.016):
        s = self.s
        q = label(np.concatenate([self.m, self.m], 1))[0]
        big = np.bincount(q.ravel()) > 400
        big[0] = False
        q = big[q]
        self.m = q[:, :s.m] & q[:, s.m:]
        d = s.sd(self.m)
        s.H = dome(d, .016, .011) - .011
        s.H = s.H + dome(d - .010, .055, .020) - .0016 * np.exp(-((d - .0088) / .0016) ** 2)
        if self.line:
            g = s.sd(s.lines(self.line, .0052))
            s.H = np.where(d > .004, s.H - .0030 * smooth(-.0012, .0022, g) + .0010 * np.exp(-((g + .0030) / .0014) ** 2), s.H)
        for k, a in self.lit.items():
            g = s.sd(a & self.m)
            s.H = np.where(g > 0, s.H + .0025 * smooth(0, .006, g), s.H)
            s.K = np.where(g > 0, k, s.K)
        for x, y, q in self.dots:
            i, j = int(round((y - s.y0) / s.h * (s.ny - 1))), int(round(((x - s.x0) % s.w) / s.w * (s.nx - 1)))
            if 0 <= i < s.ny:
                s.balls([(x, y)], q, q * .8, float(s.H[i, j]) - .001)
        c = [(x, y + j * self.h) for x, y in nodes for j in (-1, 0, 1)]
        s.balls(c, nr * 1.25, nr * .16, -.001)
        s.balls(c, nr, nr * .62, .001)
        return s, d


def pots():
    w, r = OPEN / 2, .40
    p = w / 3
    n = Net(w, 2 * r)
    n.wire([[(-w, j * r), (w, j * r)] for j in (0, 1)], .028)
    at = [(-p, 0, JAR), (0, 0, HANDI), (p, 0, JAR), (-p / 2, r, EWER), (p / 2, r, EWER), (1.5 * p, r, HANDI)]
    for x, y, q in at:
        n.put([solid(q, (x, y + .010))], k=3 if q is HANDI else 0)
        c, hh, ww = {id(JAR): (.106, .038, .036), id(HANDI): (.088, .034, .042), id(EWER): (.112, .030, .026)}[id(q)]
        n.cut([solid([(0, -hh), (.0085, 0), (0, hh)], (x + i * ww, y + .010 + c)) for i in (-1.5, -.5, .5, 1.5)])
        a = [(-.2, .2)[v] for v in (0, 1)]
        n.chase([[(x + a[0], y + .010 + v), (x + a[1], y + .010 + v)] for v in {id(JAR): (.020, .054, .160, .172, .206, .256), id(HANDI): (.024, .040, .134, .162, .196, .216), id(EWER): (.022, .068, .156, .170, .214, .256)}[id(q)]])
        n.pearl([(x + v * ww * .62, y + .010 + c + hh + .010) for v in range(-3, 4)], .0055)
        n.wire([[(x, y + .27), (x, y + r)]], .010)
    for x, y in [(-p / 2, 0), (p / 2, 0), (1.5 * p, 0), (-p, r), (0, r), (p, r)]:
        n.wire([[(x, y + r), (x, y + .13)]], .013)
        n.put([disc((x, y + .105), .036)], [disc((x, y + .105), .011)], k=1 if y else 0)
        n.wire([[(x, y + .10), (x, y)]], .010)
    return n.done([(x, y) for x, y in [(-p / 2, 0), (p / 2, 0), (1.5 * p, 0), (-p, r), (0, r), (p, r)]], .017)


def scales():
    p = OPEN / 5
    n = Net(2 * p, 2 * p)
    n.wire([[(i * p, -1), (i * p, 3)] for i in (-1, 0, 1)] + [[(-1, j * p), (1, j * p)] for j in (0, 1)], .024)
    for j in (0, 1):
        for i in (0, 1):
            c = np.array([(i - .5) * p, (j + .5) * p])
            if (i + j) % 2 == 0:
                n.put([disc(c, .47 * p)], [disc(c, .385 * p)])
                n.wire([[c + [math.sin(a) * .1 * p, math.cos(a) * .1 * p], c + [math.sin(a) * .42 * p, math.cos(a) * .42 * p]] for a in np.arange(16) * TAU / 16], .0085)
                n.chase([disc(c, .428 * p, 80)])
                n.put([disc(c, .29 * p)], k=1 if j else 2)
                n.cut(coin(c, .29 * p)[1])
                n.chase([disc(c, .245 * p), disc(c, .150 * p)])
                n.pearl([c + [math.sin(a) * .268 * p, math.cos(a) * .268 * p] for a in np.arange(40) * TAU / 40], .0045)
                e = [c + [math.sin(a) * .198 * p, math.cos(a) * .198 * p] for a in (np.arange(5) + .3 * j) * TAU / 5]
                n.chase([disc(e[0], .026 * p, 20), disc(e[0], .010 * p, 12), np.r_[star(e[1], .032 * p, 6), star(e[1], .032 * p, 6)[:1]], [e[2] - [.028 * p, 0], e[2] + [.028 * p, 0]], [e[2] - [0, .028 * p], e[2] + [0, .028 * p]], np.r_[box_(*(e[3] - .024 * p), *(e[3] + .024 * p)), [e[3] - .024 * p]], disc(e[4] + [0, -.01 * p], .030 * p, 16, -1.6, 1.6), disc(e[4], .012 * p, 12)])
                n.wire([[c + [math.sin(a) * .45 * p, math.cos(a) * .45 * p], c + [math.sin(a) * .70 * p, math.cos(a) * .66 * p]] for a in (np.arange(4) + .5) * TAU / 4], .012)
            else:
                n.wire([[c + [0, .5 * p], c + [0, -.5 * p]]], .014)
                n.put([solid([(0, .205), (.10, .235), (.37, .205), (.37, .235), (.10, .285), (0, .310)], c, p, False)])
                for sg in (-1, 1):
                    e = c + [sg * .335 * p, .21 * p]
                    n.wire([[e, e + [t * .135 * p, -.33 * p]] for t in (-1, 1)], .009)
                    n.put([disc(e + [0, -.33 * p], .150 * p, 24, math.pi / 2, 1.5 * math.pi)], k=2)
                    n.chase([[e + [-.2 * p, -.352 * p], e + [.2 * p, -.352 * p]], [e + [-.2 * p, -.40 * p], e + [.2 * p, -.40 * p]]])
                    n.wire([[e + [-.150 * p, -.33 * p], e + [.150 * p, -.33 * p]]], .014)
                    n.wire([[e, c + [sg * .5 * p, .21 * p]]], .010)
                n.put([box_(*(c + [-a * p, -.5 * p + b * p]), *(c + [a * p, -.5 * p + (b + .062) * p])) for a, b in ((.150, 0), (.110, .066), (.070, .132))])
    return n.done([(i * p, j * p) for i in (-1, 0) for j in (0, 1)], .022)


def blades():
    p, h = OPEN / 4, .84
    n = Net(2 * p, h)
    at = [(i * p, 0) for i in (-1, 0)] + [((i + .5) * p, h / 2) for i in (-1, 0)]
    for x, y in at:
        for sg in (-1, 1):
            n.wire([[(x, y), (x + sg * p, y + h)]], .014)
            a, b = np.array([x + sg * .10 * p, y + .10 * h]), np.array([x + sg * .47 * p, y + .47 * h])
            n.put([blade(a, b, .056, .34)])
            n.chase([[a + (b - a) * .12, a + (b - a) * .74]])
            t = np.array([-(h), sg * p]) / math.hypot(h, p)
            n.wire([[a - t * .040, a + t * .040]], .016, k=3)
        n.wire([[(x, y), (x, y + h)]], .010)
        c = (x, y + .50 * h)
        n.put([solid([(0, .20), (.024, .125), (.040, .060), (.012, .012), (.008, -.03)], (x, y + .5 * h - .075), smooth_=False)])
        n.chase([[(x, y + .42 * h), (x, y + .66 * h)]])
    for x, y in at:
        n.chase([disc((x, y), .038, 30), disc((x, y), .088, 50)])
        n.pearl([(x + .049 * math.sin(a), y + .049 * math.cos(a)) for a in np.arange(12) * TAU / 12], .0055)
        q = [(x + .052 * math.sin(a), y + .052 * math.cos(a)) for a in (np.arange(4) + .5) * TAU / 4]
        n.put([disc((x, y), .098)], [disc((x, y), .076, 14, a - .52, a + .52).tolist() + disc((x, y), .060, 14, a - .52, a + .52)[::-1].tolist() for a in np.arange(4) * TAU / 4], k=3)
    return n.done(at, .026)


def mail():
    a = DENSE / 14
    b = a * .84
    n = Net(4 * a, 4 * b)
    for j in range(4):
        for i in range(4):
            c = ((i - 2 + .5 + .5 * (j % 2)) * a, (j + .5) * b)
            n.put([disc(c, .66 * a)], [disc(c, .66 * a - .0175)])
    return n.done([((i - 2 + .5 * (j % 2)) * a, (j + .5) * b) for i in range(4) for j in range(4)], .0125)


def waves():
    w, r = OPEN / 2, .42
    p = w / 2
    n = Net(w, 2 * r)
    x = np.linspace(-w, w, 400)
    for j in (0, 1):
        f = np.sin(np.pi * x / p + (np.pi / 2) * j)
        for a, t in ((1.0, .026), (.80, .011)):
            n.wire([np.stack([x, j * r + sg * a * r * f], 1) for sg in (-1, 1)], t)
        n.wire([[(-w, j * r), (w, j * r)]], .010)
    at = [((i + .5) * p, 0) for i in range(-2, 2)] + [(i * p, r) for i in range(-2, 2)]
    for x_, y in at:
        n.wire([[(x_, y + r), (x_, y + .08)]], .010)
        n.put([solid(BELL, (x_, y - .095))], [box_(x_ + (i - .5) * .026 - .0065, y - .040, x_ + (i - .5) * .026 + .0065, y + .015) for i in (-1, 0, 1, 2)], k=2)
        n.chase([[(x_ - .12, y - .095 + v), (x_ + .12, y - .095 + v)] for v in (.012, .026, .040, .122, .136)])
        n.pearl([(x_ + v * .0135, y - .062) for v in range(-5, 6)], .0045)
        n.wire([[(x_, y - .10), (x_, y - r)]], .010)
        n.put([disc((x_, y - .118), .020)], k=2)
    return n.done([(x_, y + r) for x_, y in at], .019)


def beads():
    p, r = OPEN / 6, .30
    n = Net(2 * p, 2 * r)
    t = np.linspace(0, 1, 160)
    at = [((i - .5) * p, 0) for i in (0, 1)] + [(i * p, r) for i in (0, 1)]
    big, small = [], []
    for x, y in at:
        for dip, br, wide, out in ((.70 * r, .0185, .010, big), (.36 * r, .0115, .008, small)):
            q = np.stack([x + t * p, y - dip * 4 * t * (1 - t)], 1)
            n.wire([q], wide)
            c = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
            m = int(round(c[-1] / (br * 2.35)))
            out += [(np.interp(v, c, q[:, 0]), np.interp(v, c, q[:, 1])) for v in (np.arange(m) + .5) / m * c[-1]]
        n.wire([[(x + p / 2, y - .36 * r), (x + p / 2, y - r)]], .010)
        n.put([leaf(PETAL, .062, .105, (x + p / 2, y - .70 * r), up=-1)], k=1)
        for v in (.20, .36, .64, .80):
            e = np.array([x + v * p, y - .70 * r * 4 * v * (1 - v)])
            n.wire([[e, e - [0, .058]]], .0075)
            n.put([leaf(PETAL, .024, .044, tuple(e - [0, .036]), up=-1)])
        for v in (.30, .70):
            n.wire([[(x + v * p, y - .36 * r * 4 * v * (1 - v)), (x + v * p, y - .70 * r * 4 * v * (1 - v))]], .0075)
        n.put([disc((x, y), .046)], k=1)
        n.chase([disc((x, y), .036, 30)])
        n.pearl([(x + .036 * math.sin(a), y + .036 * math.cos(a)) for a in np.arange(10) * TAU / 10], .0055)
    n.put([disc(c, .0185, 20) for c in big])
    n.put([disc(c, .0115, 16) for c in small])
    return n.done(at, .026)


def orbits():
    w = OPEN / 2
    n = Net(w, w)
    c = np.array([0, w / 2])
    on = lambda a, r: c + [math.sin(a) * r * w, math.cos(a) * r * w]
    for r, t in ((.485, .036), (.415, .011), (.350, .016), (.215, .014)):
        n.put([disc(c, r * w + t / 2, 120)], [disc(c, r * w - t / 2, 120)])
    n.wire([[on(a, .10), on(a, .485)] for a in np.arange(12) * TAU / 12], .0095)
    n.wire([[on(a, .415), on(a, .485)] for a in np.arange(72) * TAU / 72], .0075)
    n.put([star(c, .165 * w, 12, .56)], k=1)
    n.cut([disc(c, .070 * w)])
    n.put([disc(c, .052 * w)], k=1)
    n.chase([disc(c, .485 * w - .008, 120), disc(c, .485 * w + .008, 120), disc(c, .040 * w, 40)] + [[on(a, .088), on(a, .150)] for a in np.arange(12) * TAU / 12])
    n.wire([[on(a + TAU / 24, .485), on(a + TAU / 24, .350)] for a in np.arange(12) * TAU / 12] + [[on(a + TAU / 24, .165), on(a + TAU / 24, .215)] for a in np.arange(12) * TAU / 12], .0075)
    n.pearl([on(a, .485) for a in np.arange(72) * TAU / 72 if (round(a / TAU * 72) % 6)], .0055)
    n.wire([[on(a, .04), on(a, .09)] for a in np.arange(6) * TAU / 6], .010)
    q = [on(i * TAU / 8 + TAU / 24, .350) for i in range(8)]
    n.put(*moons(q, .054 * w), k=2)
    for x in (-w / 2,):
        n.put([star((x, 0), .165 * w, 8, .42)], [disc((x, 0), .045 * w)], k=2)
        n.wire([[(x - .22 * w, 0), (x + .22 * w, 0)], [(x, -.22 * w), (x, .22 * w)]] + [[(x, 0), (x + a * .17 * w, b * .17 * w)] for a in (-1, 1) for b in (-1, 1)], .011)
        n.put([disc((x, 0), .108 * w, 60)], [disc((x, 0), .092 * w, 60)])
        n.chase([disc((x, 0), .060 * w, 40)])
        n.put([disc((x, 0), .030 * w)], k=1)
        n.wire([[(x - .05 * w, 0), (x + .05 * w, 0)]], .009)
    return n.done([tuple(on(a, .485)) for a in np.arange(12) * TAU / 12], .013)


SCREEN = {"house": (("house", pots),), "market": (("market", scales),), "field": (("field", blades), ("field-close", mail)), "voice": (("voice", waves),), "body": (("body", beads),), "sky": (("sky", orbits),)}


def screens(only):
    for i, id_ in enumerate(NAMES):
        for j, (kind, f) in enumerate(SCREEN[id_]):
            if id_ not in only:
                continue
            s, d = f()
            W, H = four(s.w / .001), four(s.tile / .001)
            q = s.picture(W, H, s.wear(k1=60, k2=10), d)
            C = Cloth(W, H, s.w, s.tile, wrap=(True, True), seed=120 + 7 * i + j)
            share(f"screen-{id_}-{kind}", coat(C, HOUSES[id_], q["H"], q["E"], q["K"]), (s.w, s.tile), cut=edge(q["sd"], .001), sd=q["sd"])
            print(f"    solid {float((q['sd'] > 0).mean()):.0%}")


def lay(s, mask, w, high, base, k=0, vein=0.0, vol=.0001):
    d = s.sd(mask)
    s.H = np.where(d > 0, np.maximum(s.H, base + dome(d, w, high) + vol * dome(d - w * .8, vol * 2.4, 1) - vein * np.exp(-((d - w) / (w * .35)) ** 2)), s.H)
    s.K = np.where(d > 0, k, s.K)


def motif(s, id_, at, k, base, high=.010, tone_=0, vol=.012):
    on, off, line, dots = [], [], [], []
    if id_ == "sky":
        on, off = moons(at, .12 * k)
    for i, (x, y) in enumerate(at):
        c = np.array([x, y])
        if id_ == "house":
            q = (JAR, HANDI, EWER)[i % 3]
            b = c - [0, .145 * k]
            on.append(solid(q, b, k))
            line += [[b + [-.2 * k, v * k], b + [.2 * k, v * k]] for v in {id(JAR): (.054, .078, .160, .206, .256), id(HANDI): (.040, .066, .134, .162, .196), id(EWER): (.068, .092, .156, .214, .256)}[id(q)]]
            dots += [(c[0] + v * .020 * k, b[1] + .108 * k) for v in (-3, -2, -1, 0, 1, 2, 3)]
        elif id_ == "market":
            a, b = coin(c, .13 * k)
            on.append(a); off += b
            line += [disc(c, .075 * k)]
            dots += [(c[0] + math.sin(v) * .108 * k, c[1] + math.cos(v) * .108 * k) for v in np.arange(20) * TAU / 20]
        elif id_ == "field":
            on.append(solid([(0, .16), (.030, .06), (.052, -.03), (.014, -.055), (.014, -.10), (.040, -.115), (.040, -.14), (0, -.15)], c, k, False))
            line += [[c + [0, .11 * k], c + [0, -.03 * k]]]
        elif id_ == "voice":
            b = c - [0, .075 * k]
            on += [solid(BELL, b, 1.25 * k), disc(c - [0, .10 * k], .026 * k)]
            line += [[b + [-.2 * k, v * k], b + [.2 * k, v * k]] for v in (.018, .036, .054, .150, .170)]
            dots += [(c[0] + v * .020 * k, b[1] + .084 * k) for v in (-3, -2, -1, 0, 1, 2, 3)]
        elif id_ == "body":
            on += [disc(c, .068 * k)] + [disc(c + [.108 * k * math.sin(a), .108 * k * math.cos(a)], .034 * k, 20) for a in np.arange(8) * TAU / 8]
            line += [disc(c, .046 * k)]
    m = s.polys(on, off)
    lay(s, m, .010 * max(.5, k), high, base, tone_, high * .15, vol)
    if line:
        g = s.sd(s.lines(line, max(.0045, .007 * k)))
        s.H = np.where(s.sd(m) > .004, s.H - .0032 * smooth(-.001, .0022, g), s.H)
    s.balls(dots, .0068 * max(.7, k), .0045, base + high + vol * .6)


def opening(id_, x, size):
    lo, hi = -.392, -.092
    if id_ == "house":
        w = .150 + .150 * (size > 1)
        t = np.linspace(0, math.pi / 2, 24)
        top = -.120 if size > 1 else -.205
        q = np.stack([w / 2 * np.cos(t) ** .6, top - w * .36 + w * .36 * np.sin(t) ** .8], 1)
        return solid(np.r_[[(w / 2, lo)], q], (x, 0), smooth_=False)
    if id_ == "market":
        return solid([(.082, lo), (.082, -.240), (.052, -.180), (0, -.135)], (x, 0), smooth_=False)
    if id_ == "field":
        t = np.linspace(0, 1, 16)
        return solid(np.r_[[(.068, lo)], np.stack([.068 * (1 - t ** 1.7), -.255 + .165 * t], 1)], (x, 0), smooth_=False)
    if id_ == "voice":
        return arch(.110 + .060 * size, lo, -.30 + .10 * (size - .7), -.225 + .20 * (size - .7), 3, .5, cx=x)
    if id_ == "body":
        r = .054 + .042 * (size > 1)
        return disc((x, -.245), r)
    if size > 1:
        return star((x, -.242), .150, 12, .70)
    return star((x, -.225 - .045 * (abs(x) > 2.5 * SLOT)), .072, 8, .52, .39)


def band_(id_):
    w = PIT
    s = Sheet(w, .90, .0024, fine=3, y0=-.62, ring=True)
    s.H[:] = -.05
    s.H = np.where(s.Y < -.48, -.085 + .03 * smooth(-.62, -.48, s.Y), s.H)
    tone_ = {"house": 3, "market": 2, "field": 2, "voice": 2, "body": 3, "sky": 2}[id_]
    n = {"house": 12, "market": 20, "field": 24, "voice": 16, "body": 28, "sky": 16}[id_]
    p = w / n
    X0 = [s.x0 + (i + .5) * p for i in range(n)]
    low, k = {
        "house": lambda: ([disc((x, -.505), p * .44, 30, math.pi / 2, 1.5 * math.pi) for x in X0], 0),
        "market": lambda: ([box_(x - p * .40, -.600 + .05 * (i % 2), x + p * .40, -.490) for i, x in enumerate(X0)], 0),
        "field": lambda: ([np.array([(x - p * .46, -.490), (x + p * .46, -.490), (x, -.612)]) for x in X0], tone_),
        "voice": lambda: ([solid(BELL, (x, -.605), .56) for x in X0], tone_),
        "body": lambda: ([leaf(PETAL, p * .72, .095 + .025 * (i % 2), (x, -.488), up=-1) for i, x in enumerate(X0)], 3),
        "sky": lambda: ([star((x, -.548), .052 if i % 2 else .034, 8 if i % 2 else 4, .42) for i, x in enumerate(X0)], tone_),
    }[id_]()
    lay(s, s.polys(low), .010, .012, -.070, k, .003, .014)
    forms.torus(s, -.462, .020, -.055, .045)
    if id_ in ("house", "voice"):
        s.H = np.where(np.abs(s.Y + .462) < .018, s.H + .0035 * np.cos(TAU * (s.X / (w / 72) + s.Y / .06)), s.H)
    forms.torus(s, -.432, .010, -.055, .020)
    at = [(i * SLOT, z) for i, z in LAMPS[id_]]
    holes = [opening(id_, x, z) for x, z in at]
    hole = s.sd(~s.polys(holes))
    out = np.where((s.Y > -.420) & (s.Y < -.080), hole, 9)
    s.H = np.where((out > 0) & (out < .024), np.maximum(s.H, -.05 + roll(out, .024, .018)), s.H)
    s.K = np.where((out > 0) & (out < .024), 1 if id_ in ("house", "body", "sky") else 2, s.K)
    s.H = np.where((out > .029) & (out < .040), np.maximum(s.H, -.05 + roll(out - .029, .011, .007)), s.H)
    s.H = np.where(hole < 0, -.062, s.H)
    s.H = np.where((s.Y > -.405) & (s.Y < -.392), np.maximum(s.H, -.032), s.H)
    s.K = np.where(s.Y < -.405, np.where(s.Y > -.44, 0, s.K), s.K)
    free = [i / 2 for i in range(-15, 16) if all(abs(i * SLOT / 2 - x) > .215 + .055 * (z > 1.2) for x, z in at) and abs(i * SLOT / 2) < PIT / 2 - .20]
    step = 2 if len(free) < 9 else 3
    free = [f for f in free if (round(abs(f) * 2) % step) == (round(abs(free[0]) * 2) % step)]
    if free:
        motif(s, id_, [(f * SLOT, -.245) for f in free], .72, -.05, .008, 0, .014)
    forms.torus(s, -.072, .010, -.055, .020)
    forms.torus(s, -.006, .030, -.05, .050)
    u = s.X / (w / 96)
    cut_ = {"house": np.cos(TAU * (u + s.Y / .07)), "market": 1.4 * (np.abs((u / 4) % 1 - .5) < .06) + .8 * (np.abs(u % 1 - .5) < .10), "field": np.abs(((u + np.abs(s.Y + .006) / .012) % 1) - .5) * 4 - 1, "voice": np.cos(TAU * (s.Y / .018 + .7 * np.sin(TAU * u / 6))), "body": np.cos(TAU * u / 1.5), "sky": 1.4 * (np.abs((u / 8) % 1 - .5) < .03) + .8 * (np.abs(u % 1 - .5) < .08)}[id_]
    s.H = np.where(np.abs(s.Y + .006) < .024, s.H + .0028 * cut_, s.H)
    forms.torus(s, .036, .010, -.058, .020)
    zone = (s.Y > .050) & (s.Y < .258)
    s.H = np.where(zone, -.064 + .003 * np.cos(TAU * s.X / (w / 48)) * smooth(.050, .075, s.Y) * smooth(.258, .235, s.Y), s.H)
    m = {"house": 9, "market": 15, "field": 18, "voice": 12, "body": 12, "sky": 8}[id_]
    p = w / m
    if id_ == "voice":
        t = np.linspace(s.x0 - .1, s.x0 + w + .1, 700)
        lay(s, s.lines([np.stack([t, .154 + a * np.sin(TAU * t / (w / 6) + f)], 1) for a, f in ((.082, 0), (.082, math.pi), (.045, 0), (.045, math.pi))], .011), .0055, .010, -.064, 2)
    if id_ == "body":
        t = np.linspace(0, 1, 30)
        c = [(s.x0 + (i + v) * p, .238 - .150 * 4 * v * (1 - v)) for i in range(m) for v in (np.arange(13) + .5) / 13]
        with tone(s, 1):
            s.balls(c, .0125, .016, -.062)
        lay(s, s.polys([disc((s.x0 + i * p, .232), .024) for i in range(m)] + [leaf(PETAL, .050, .100, (s.x0 + i * p, .205), up=-1) for i in range(m)]), .008, .010, -.064, 3, .002, .012)
    else:
        c = [(s.x0 + (i + .5) * p, .154) for i in range(m)]
        motif(s, id_, c, {"house": .64, "market": .66, "field": .62, "voice": .60, "sky": .74}[id_], -.064, .012, {"house": 3, "market": 2, "field": 2, "voice": 2, "sky": 2}[id_], .014)
        if id_ == "sky":
            lay(s, s.polys([star((s.x0 + i * p, .154), .030, 4, .30) for i in range(m)]), .005, .010, -.064, 1)
    s.H = np.where(s.Y > .262, -.085, s.H)
    E = s.wear(k1=70, k2=9)
    E = np.where(s.H < -.07, .5 + .4 * E, E)
    W, H = 2560, 904
    q = sheet(s, W, H, 1, E, hole)
    C = Cloth(W, H, w, .90, seed=130 + NAMES.index(id_))
    share(f"shaft-band-{id_}", coat(C, "post", q["H"], q["E"], q["K"]), (w, .90), cut=edge(q["sd"], w / W), sd=q["sd"], thick=.05)


def boss_(id_):
    a = W_ - .16
    s = Sheet(a, a, .0030, fine=2, y0=-a / 2)
    rr, th = np.hypot(s.X, s.Y), np.arctan2(s.X, s.Y)
    s.H[:] = -.012
    ringed = lambda r0, hw, h: np.where(np.abs(rr - r0) < hw, -.012 + h * np.sqrt(np.maximum(0, 1 - ((rr - r0) / hw) ** 2)), -9)
    s.H = np.where(rr < .84, np.maximum(s.H, -.012 + .010 * smooth(.84, .80, rr)), s.H)
    at = lambda n, r, f=0.0: [(math.sin((i + f) * TAU / n) * r, math.cos((i + f) * TAU / n) * r) for i in range(n)]

    def round_(shape, n, r, k=1.0, f=0.0):
        out = []
        for i in range(n):
            t = (i + f) * TAU / n
            q = np.asarray(shape, float) * k
            out.append(np.stack([q[:, 0] * math.cos(t) + (q[:, 1] + r) * math.sin(t), -q[:, 0] * math.sin(t) + (q[:, 1] + r) * math.cos(t)], 1))
        return out
    lay(s, s.polys(round_(leaf(PETAL, .128, .470), 32, .320)), .009, .007, -.002, 0, .003, .008)
    if id_ == "house":
        lay(s, s.polys(round_(solid(JAR), 8, .485, .92)), .012, .016, .002, 3, .003, .026)
        g = s.sd(s.lines([disc((0, 0), .485 + .92 * v, 200) for v in (.054, .078, .160, .206, .256)], .0075))
        s.H = np.where((s.K == 3) & (rr > .45), s.H - .004 * smooth(-.001, .003, g), s.H)
        lay(s, s.polys(round_(np.r_[box_(-.009, 0, .009, .22)], 8, .30, 1.0, .5) + [disc(c, .062) for c in at(8, .600, .5)], [disc(c, .036) for c in at(8, .600, .5)]), .010, .014, .004, 0, .002, .008)
        s.balls(at(48, .790), .017, .018, -.004)
        with tone(s, 1):
            s.H = np.maximum(s.H, ringed(.330, .030, .034))
    elif id_ == "market":
        lay(s, s.polys([disc(c, .104) for c in at(16, .665)], [q for c in at(16, .665) for q in coin(c, .104)[1]]), .012, .014, .002, 2, .003, .012)
        s.balls([(c[0] + math.sin(v) * .086, c[1] + math.cos(v) * .086) for c in at(16, .665) for v in np.arange(24) * TAU / 24], .0075, .006, .022)
        lay(s, s.polys([disc(c, .062) for c in at(16, .480, .5)]), .010, .012, .002, 3, .003, .010)
        s.balls([(c[0] + math.sin(v) * .036, c[1] + math.cos(v) * .036) for c in at(16, .480, .5) for v in np.arange(8) * TAU / 8], .010, .007, .018)
        lay(s, s.polys(round_(box_(-.004, 0, .004, .030), 120, .785)), .003, .008, -.004, 1)
        s.H = np.maximum(s.H, ringed(.375, .020, .026))
        s.H = np.maximum(s.H, ringed(.320, .024, .040))
    elif id_ == "field":
        d = solid([(0, .46), (.030, .36), (.046, .15), (.012, .13), (.062, .115), (.062, .095), (.012, .080), (.014, .02), (0, .0)], smooth_=False)
        lay(s, s.polys(round_(d, 16, .305)), .010, .014, .004, 2, .002, .018)
        g = s.sd(s.lines(round_(np.array([(0, .16), (0, .38)]), 16, .305), .007))
        s.H = np.where(s.K == 2, s.H - .005 * smooth(-.002, .003, g), s.H)
        for c in at(4, .42, .5):
            q = np.hypot(s.X - c[0], s.Y - c[1])
            s.H = np.where(q < .105, np.maximum(s.H, .012 + .060 * np.sqrt(np.maximum(0, 1 - (q / .105) ** 2))), s.H)
            s.K = np.where(q < .105, 3, s.K)
        s.H = np.maximum(s.H, ringed(.795, .022, .026))
    elif id_ == "voice":
        for r0, hh in ((.34, .020), (.40, .022), (.46, .024), (.52, .022)):
            s.H = np.maximum(s.H, ringed(r0, .026, hh))
        lay(s, s.polys(round_(solid(BELL)[:, :] * [1, -1], 14, .742, .95) + [disc(c, .020) for c in at(14, .775)]), .010, .014, .002, 2, .003, .024)
        g = s.sd(s.lines([disc((0, 0), .742 - .95 * v, 240) for v in (.014, .030, .046, .125, .142)], .0075))
        s.H = np.where((s.K == 2) & (rr < .745), s.H - .004 * smooth(-.001, .003, g), s.H)
        t = np.linspace(0, TAU, 900)
        lay(s, s.lines([np.stack([(.805 + g * .018 * np.sin(28 * t)) * np.sin(t), (.805 + g * .018 * np.sin(28 * t)) * np.cos(t)], 1) for g in (-1, 1)], .009), .0045, .008, -.012, 2)
    elif id_ == "body":
        for n, r, b, k in ((44, .335, .020, 1), (40, .455, .032, 3), (72, .520, .017, 2), (64, .770, .026, 3)):
            with tone(s, k):
                s.balls(at(n, r), b, b * 1.05, -.004)
        lay(s, s.polys(round_(leaf(PETAL, .110, .185), 20, .548)), .010, .014, .002, 1, .003, .022)
        s.balls(at(20, .405, .5), .022, .022, -.004)
    else:
        lay(s, s.polys(round_(np.array([(-.040, 0), (.040, 0), (0, .235)]), 12, .300)), .012, .018, .004, 1, .002, .014)
        lay(s, s.polys(round_(np.array([(-.022, 0), (.022, 0), (0, .150)]), 12, .300, 1.0, .5)), .008, .012, .004, 1, .001, .008)
        lay(s, s.polys(*moons(at(16, .660), .078)), .010, .014, .004, 2, .002, .020)
        lay(s, s.polys(round_(box_(-.0035, 0, .0035, .034), 144, .772) + round_(box_(-.006, -.012, .006, .040), 24, .772)), .003, .008, -.006, 2)
        s.H = np.maximum(s.H, ringed(.560, .012, .014))
    with tone(s, 1 if id_ in ("sky", "body") else 0):
        s.H = np.maximum(s.H, ringed(.292, .018, .052))
    dome_ = .11 * np.sqrt(np.maximum(0, 1 - (rr / .27) ** 2))
    face = {"house": .004 * np.exp(-((rr - .20) / .008) ** 2) + .004 * np.exp(-((rr - .12) / .008) ** 2), "market": .008 * smooth(.30, .55, np.abs(np.cos(th * 4))) * smooth(.045, .060, rr) * smooth(.150, .130, rr) + .006 * np.exp(-((rr - .205) / .006) ** 2) + .005 * smooth(.2, .6, np.cos(th * 40)) * np.exp(-((rr - .235) / .009) ** 2), "field": .006 * np.exp(-((rr - .215) / .007) ** 2) + .006 * np.exp(-((rr - .080) / .006) ** 2) + .006 * smooth(.1, .5, np.cos(th * 16)) * smooth(.090, .105, rr) * smooth(.205, .185, rr), "voice": .003 * np.cos(TAU * rr / .022), "body": .007 * np.abs(np.cos(th * 8)) * smooth(.05, .12, rr), "sky": .007 * np.abs(np.cos(th * 12)) ** 2 * smooth(.06, .13, rr)}[id_]
    s.H = np.where(rr < .27, .015 + dome_ + face, s.H)
    s.K = np.where(rr < .27, {"house": 3, "market": 2, "field": 0, "voice": 3, "body": 1, "sky": 1}[id_], s.K)
    border(s, a, -a / 2 + .03, a / 2 - .03)
    q = np.clip((s.w / 2 - np.abs(s.Y)) / .016, 0, 1)
    s.H = np.where(q < 1, np.maximum(s.H, .012 * np.sqrt(np.maximum(0, 1 - (2 * q - 1) ** 2))), s.H)
    s.K = np.where((np.abs(s.X) > a / 2 - .24) & (s.K == 1), 0, s.K)
    E = s.wear(k1=60, k2=10)
    s.H = np.where(rr < .27, s.H - dome_ * .92, s.H)
    n = 1448
    q = sheet(s, n, n, 1, E)
    share(f"shaft-boss-{id_}", coat(Cloth(n, n, a, a, wrap=(False, False), seed=140 + NAMES.index(id_)), "post", q["H"], q["E"], q["K"]), (a, a))


def trims_(id_):
    i = NAMES.index(id_)
    look = HOUSES[id_]
    s = Sheet(.64, .08, .0010, fine=2, ring=True)
    y = np.minimum(s.Y, .08 - s.Y)
    v = s.Y - .040
    s.H = .006 * smooth(0, .006, y) - .002 * np.exp(-((np.abs(v) - .026) / .0018) ** 2)
    c = lambda n, dy=0.0: [(s.x0 + (j + .5) * .64 / n, .040 + dy) for j in range(n)]
    if id_ == "house":
        s.H += .0035 * np.cos(TAU * (s.X / .040 + v / .050)) * smooth(.020, .014, np.abs(v))
    elif id_ == "market":
        s.H += .0035 * ((np.abs((s.X / .016) % 1 - .5) < .10) & (v < -.004)) + .0035 * ((np.abs((s.X / .080) % 1 - .5) < .03) & (np.abs(v) < .020))
    elif id_ == "field":
        s.H += .0040 * smooth(.0, .5, np.abs(((s.X / .032 + np.abs(v) / .026) % 1) - .5) * 2) * (np.abs(v) < .020)
    elif id_ == "voice":
        for g in (-1, 1):
            s.H += .0035 * np.exp(-((v - g * .014 * np.sin(TAU * s.X / .080)) / .0034) ** 2)
    elif id_ == "body":
        s.balls(c(20), .0125, .009, .005)
    else:
        s.H += .0030 * ((np.abs((s.X / .010667) % 1 - .5) < .10) & (v < -.010)) + .0030 * ((np.abs((s.X / .064) % 1 - .5) < .02) & (v < .004))
        lay(s, s.polys([star(q, .013, 8, .45) for q in [(x + .080, y) for x, y in c(4, .008)]]), .003, .005, .005, 2)
    s.balls(c(4, 0), .012 if id_ != "body" else .016, .008, .006)
    q = sheet(s, 640, 80, 1, s.wear(k1=90, k2=12))
    share(f"shaft-frame-{id_}", coat(Cloth(640, 80, .64, .08, wrap=(True, False), seed=150 + i), look, q["H"], q["E"], q["K"]), (.64, .08))

    s = Sheet(.48, .125, .0008, fine=2, ring=True)
    v = s.Y
    s.H = roll(v, .020, .007)
    s.H = np.maximum(s.H, roll(v - .104, .021, .008))
    c = lambda n, y0=.062: [(s.x0 + (j + .5) * .48 / n, y0) for j in range(n)]
    if id_ == "house":
        s.H = np.maximum(s.H, roll(v - .026, .072, .016) + .005 * np.cos(TAU * (s.X / .060 + v / .072)) * smooth(.026, .034, v) * smooth(.098, .090, v))
    elif id_ == "market":
        motif(s, id_, c(6), .28, .001, .006, 2, .007)
    elif id_ == "field":
        lay(s, s.polys([np.array([(x - .030, .030), (x + .010, .062), (x - .030, .094), (x + .002, .094), (x + .042, .062), (x + .002, .030)]) for x, _ in c(8)]), .007, .011, .001, 0, .002)
    elif id_ == "voice":
        t = np.linspace(s.x0 - .1, s.x0 + .58, 400)
        lay(s, s.lines([np.stack([t, .062 + g * .026 * np.sin(TAU * t / .16)], 1) for g in (-1, 1)], .010), .005, .009, .001, 2)
        s.balls(c(6), .011, .010, .002)
    elif id_ == "body":
        s.balls(c(6), .037, .026, .000)
        s.balls([(x + .040, y) for x, y in c(6)], .011, .012, .002)
    else:
        lay(s, s.polys(*moons(c(6), .031)), .005, .007, .001, 2, .001, .009)
        lay(s, s.polys([star((x + .040, y), .011, 4, .35) for x, y in c(6)]), .003, .007, .001, 1)
    q = sheet(s, 600, 156, 1, s.wear(k1=90, k2=14))
    share(f"shaft-mould-{id_}", coat(Cloth(600, 156, .48, .125, wrap=(True, False), seed=160 + i), look, q["H"], q["E"], q["K"]), (.48, .125))

    p = .118
    s = Tile(6 * p, 6 * p, .0014, 2, margin=p)
    X, Y = s.fine()
    J = np.floor(Y / p)
    u, v = ((X / p + .5 * (J % 2 if id_ not in ("market", "field") else 0)) % 1 - .5) * p, ((Y / p) % 1 - .5) * p
    r, t = np.hypot(u, v), np.arctan2(u, v)
    hole = {"house": (np.hypot(u, (v + .010) * 1.0) < p * .30) & (v < p * .12) | (np.hypot(u, v - p * .27) < p * .075),
            "market": np.maximum(np.abs(u), np.abs(v)) < p * .30,
            "field": np.abs(u) / .60 + np.abs(v) < p * .43,
            "voice": np.abs(v) < p * .30 * np.maximum(0, np.cos(np.pi * u / (p * .84))) * (np.abs(u) < p * .42),
            "body": r < p * .33,
            "sky": r < p * (.42 - .20 * (np.abs((t / (TAU / 8) + .5) % 1 - .5) * 2) ** .8)}[id_]
    if id_ == "market":
        hole &= ~(r < p * .13)
        hole &= ~((np.abs(u) < .005) | (np.abs(v) < .005))
    d = s.sd(~hole)
    s.H = dome(d, .012, .008) - .008 - .0014 * np.exp(-((d - .0075) / .0014) ** 2)
    if id_ in ("market", "field"):
        s.balls([(s.x0 + a * p, b * p) for a in range(7) for b in range(-1, 8)], .010, .007, 0)
    q = s.picture(708, 708, s.wear(k1=70, k2=10), d)
    share(f"shaft-spandrel-{id_}", coat(Cloth(708, 708, 6 * p, 6 * p, wrap=(True, True), seed=170 + i), look, q["H"], q["E"], q["K"]), (6 * p, 6 * p), cut=edge(q["sd"], 6 * p / 708), sd=q["sd"])

    p, h = DENSE / 9, .20
    s = Sheet(4 * p, h, .0012, fine=2, y0=-.10, ring=True)
    k = np.abs(s.Y)
    s.H = .010 * smooth(.10, .09, k) + .012 * np.exp(-((k - .080) / .007) ** 2)
    motif(s, id_, [(s.x0 + (j + .5) * p / 2, 0) for j in range(8)], .44, .008, .008, {"house": 3, "market": 2, "field": 2, "voice": 2, "body": 1, "sky": 2}[id_])
    q = sheet(s, 964, 200, 1, s.wear(k1=70, k2=10))
    share(f"shaft-bar-{id_}", coat(Cloth(964, 200, 4 * p, h, wrap=(True, False), seed=180 + i), "post", q["H"], q["E"], q["K"]), (4 * p, h))


if __name__ == "__main__":
    t = time.time()
    what = [a for a in sys.argv[1:] if a not in NAMES] or ["screens", "trims", "band", "boss"]
    ids = [a for a in sys.argv[1:] if a in NAMES] or NAMES
    for w in what:
        if w == "screens":
            screens(ids)
        else:
            for k in ids:
                {"trims": trims_, "band": band_, "boss": boss_}[w](k)
        print(w, round(time.time() - t, 1), "s", flush=True)
