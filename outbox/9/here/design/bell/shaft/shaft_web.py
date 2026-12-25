import sys

import flat
import voices
from coat import HERE, WEB
from rooms import *
from spy import forms

F, G, POST = forms.F, forms.GONG, forms.POST
FACE, R0, PITCH, SIDE = forms.FACE, forms.R0, forms.PITCH, forms.SIDE
AZ = list(forms.AZ) + [180 + z for z in forms.AZ]
LEVELS = {k: (a, b) for k, a, b in forms.levels}
W = rad(PITCH) * FACE - .25
FR = .08
HALF = rad(forms.GATE) * FACE
BACK = 11.25
LEAF = 10.8
WAY = HALF + .125
CLEAR = .30
EDGE = .08
SLOT = 10.74, 10.86
THROUGH = .60, .69
CUP = [(.021, -.004), (.036, .010), (.0445, .0225)]
BAYS = ("blued", "red", "bidri", "green", "tin", "blued", "red", "bidri", None, "green", "tin")
PAIR = {"blued": ("lamp", "lamp-close"), "red": ("field", "field-close"), "bidri": ("body", "star-close"), "green": ("house", "voice-close"), "tin": ("market", "lamp-close")}
ROW = {"lamp": "AAAAAAAAPAA", "house": "AAAAAAAAPAA", "market": "AAPAAAAAPAA", "field": "ABAABAABPBA", "voice": "ABABABABPBA", "body": "AAAAPAAAAAA", "sky": "ABAABAABPBA"}
MAIN = {("lamp", "A"): ("lamp", "lamp-close"), ("lamp", "B"): ("field", "field-close"), ("lamp", "C"): ("body", "star-close"), ("field", "A"): ("field", "field-close"), ("field", "B"): ("field-close", "field"), ("voice", "A"): ("voice", "voice-close"), ("voice", "B"): ("voice-close", "voice"), ("sky", "A"): ("sky", "star-close"), ("sky", "B"): ("star-close", "sky")}
SHELF = {"house": (0, 2.05, 4.1), "market": (0, 2.4), "field": (0, 3.2, 6.0), "voice": (0, 3.2, 6.4), "body": (0, 2.6), "sky": (0, 3.2, 6.2)}


def wall(c, r=FACE):
    def f(x, y, d=0.0):
        a = c + np.asarray(x, float) / FACE
        q = r + np.asarray(d, float)
        q, a, y = np.broadcast_arrays(q, a, np.asarray(y, float))
        return np.stack([q * np.sin(a), y, -q * np.cos(a)], -1), np.stack([-np.sin(a), 0 * a, np.cos(a)], -1)
    return f


def drum(c, r):
    def f(x, y, d=0.0):
        a = c - np.asarray(x, float) / POST["r"]
        q, a, y = np.broadcast_arrays(r - np.asarray(d, float), a, np.asarray(y, float))
        return np.stack([q * np.sin(a), y, -q * np.cos(a)], -1), np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
    return f


def facing(P, ref):
    n = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))
    n = unit(n)
    s = np.sign((n * ref).sum(-1, keepdims=True))
    return n * np.where(s == 0, 1, s)


def own(kind, w, spring, top):
    h = top - spring
    t = np.linspace(0, math.pi / 2, 800)
    few = lambda n, high: max(1, math.ceil(math.sqrt(high * n * n / max(Outline.tol, .0011))))
    if kind == "gable":
        q = np.array([(w / 2, spring), (w * .37, spring + h * .46), (0, top)])
        return [np.stack([np.linspace(a[i], b[i], 4) for i in (0, 1)], 1) for a, b in zip(q[:-1], q[1:])]
    if kind == "lancet":
        a = (h * h - w * w / 4) / w
        r = w / 2 + a
        f = np.linspace(0, math.asin(h / r), few(1, r * (1 - math.cos(math.asin(h / r) / 2))) + 1)
        q = np.stack([r * np.cos(f) - a, spring + r * np.sin(f)], 1)
        q[-1, 0] = 0
        return [q]
    if kind in ("round", "oven"):
        k = 1.0 if kind == "round" else .72
        b = np.stack([w / 2 * np.cos(t) ** k, spring + h * np.sin(t) ** k], 1)
    else:
        b = np.stack([w / 2 * np.cos(t), spring + h * np.sin(t)], 1)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(b, axis=0).T))]
    pick = lambda v: np.stack([np.interp(v, s, b[:, 0]), np.interp(v, s, b[:, 1])], 1)
    if kind in ("round", "oven"):
        q = pick(np.linspace(0, s[-1], 17 if not Outline.tol else 9))
        q[-1] = 0, top
        return [q]
    n, sag = {"wave": (8, .62), "beads": (4, .86)}[kind]
    c = pick(np.linspace(0, s[-1], n + 1))
    c[-1] = 0, top
    out = []
    for p, q in zip(c[:-1], c[1:]):
        e = q - p
        L = np.linalg.norm(e)
        m = np.array([e[1], -e[0]]) / L
        v = np.linspace(0, 1, (3 if kind == "wave" else 6) + 1 if not Outline.tol else (3 if kind == "wave" else 5))[:, None]
        out.append(p + e * v + m * L / 2 * sag * 4 * v * (1 - v) * (.5 if kind == "wave" else .6))
    return out


def storey_arch(id_, w, foot, top, limit, d):
    kind, k = voices.ARCH[id_]
    for _ in range(3):
        o = Outline(w, foot, max(foot + .22, top - w * k), top, 5, kind=kind)
        top -= max(0, float(o.out(d)[:, 1].max()) - limit)
    return Outline(w, foot, max(foot + .22, top - w * k), top, 5, kind=kind)


class Outline:
    tol = 0.0

    def __init__(self, w, foot, spring, top, lobes, sag=.34, tip=.30, n=6, kind=None):
        if kind:
            self.join(w, foot, spring, own(kind, w, spring, top))
            return
        b = ogee(w, spring, top, tip)
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(b, axis=0).T))]
        k = np.linspace(0, s[-1], lobes + 1)
        c = np.stack([np.interp(k, s, b[:, 0]), np.interp(k, s, b[:, 1])], 1)
        c[-1, 0] = 0
        parts = [np.array([[w / 2, foot], [w / 2, spring]])]
        for p, q in zip(c[:-1], c[1:]):
            e = q - p
            k = min(n, max(1, math.ceil(math.sqrt(np.linalg.norm(e) / 2 * sag / Outline.tol)))) if Outline.tol else n
            t = np.linspace(0, 1, k + 1)[:, None]
            m = np.array([e[1], -e[0]]) / np.linalg.norm(e)
            parts.append(p + e * t + m * np.linalg.norm(e) / 2 * sag * 4 * t * (1 - t))
        self.join(w, foot, spring, parts[1:])

    def join(self, w, foot, spring, parts):
        parts = [np.array([[w / 2, foot], [w / 2, spring]]), *parts]
        parts += [p[::-1] * [-1, 1] for p in parts[::-1]]
        self.parts = parts
        self.q = np.concatenate([p[:-1] for p in parts] + [parts[-1][-1:]])

    def out(self, d):
        ns = []
        for p in self.parts:
            t = np.diff(p, axis=0)
            t = np.stack([t[:, 1], -t[:, 0]], 1) / np.linalg.norm(t, axis=1, keepdims=True)
            m = np.concatenate([t[:1], t[:-1] + t[1:], t[-1:]])
            ns.append(m / np.linalg.norm(m, axis=1, keepdims=True))
        o = [p + d * m for p, m in zip(self.parts, ns)]
        for i in range(len(o) - 1):
            j, a, b = self.parts[i][-1], ns[i][-1], ns[i + 1][0]
            mid = (a + b) / (1 + a @ b)
            cr = lambda v: mid[0] * (v[..., 1] - j[1]) - mid[1] * (v[..., 0] - j[0])
            for k, p in ((i, self.parts[i]), (i + 1, self.parts[i + 1])):
                far = cr(p[0] if k == i else p[-1])
                bad = cr(o[k]) * far <= 0
                o[k][bad] = j + d * mid
            for k in (i, i + 1):
                o[k][np.linalg.norm(o[k] - j - d * mid, axis=1) < .004] = j + d * mid
            o[i][-1] = o[i + 1][0] = j + d * mid
        return np.concatenate([p[:-1] for p in o] + [o[-1][-1:]])


class Storey(Room):
    def __init__(self, id_):
        super().__init__(f"shaft-{id_}", 2048)
        self.id_, self.power, self.metal, self.sides = id_, [], None, 8
        self.voice = id_ if id_ in voices.NAMES else None
        self.speak = False

    def add(self, mesh, skin, *a, **k):
        if self.metal and skin in ("shaft-frame", "shaft-mould", "shaft-spandrel"):
            mesh = skin = f"{skin}-{self.metal}"
        elif self.voice and (skin in ("shaft-bar", "shaft-band", "shaft-boss") or self.speak and skin in ("shaft-frame", "shaft-mould", "shaft-spandrel")):
            mesh = skin = f"{skin}-{self.voice}"
        super().add(mesh, skin, *a, **k)

    def plate(self, f, skin, loops, chart, uv=lambda x, y: (x, y), d=0.0, step=.56, name=None, y=0.0, at=(0, 0), dens=1.0, mesh=None):
        P, I = flat.fill(loops, step)
        X, Y = P.T
        Q, N = f(X, Y + y, d)
        self.add(mesh or skin, skin, (Q, N, np.stack(np.broadcast_arrays(*uv(X, Y)), -1).astype(float), I), chart=chart, L=P + np.array(at), name=name or skin, dens=dens)

    def mould(self, f, o, d, chart, y, k=1.0, high=.030, name="arches", at=(0, 0)):
        a, b, c = o.q, o.out(d * .42), o.out(d)
        s = np.r_[0, np.cumsum(np.hypot(*np.diff((a + c) / 2, axis=0).T))]
        G_ = np.stack([a, b, c])
        P, N = f(G_[..., 0], G_[..., 1] + y, np.array([0, -high, 0])[:, None])
        T = np.stack([np.repeat(s[None], 3, 0) / k, np.repeat(np.array([0, .42, 1])[:, None] * .125, len(s), 1)], -1)
        m = grid(P, facing(P, N), T)
        self.add("shaft-mould", "shaft-mould", m, chart=chart, L=(G_ + np.array(at)).reshape(-1, 2), name=name, cols=False)
        for i in (0, -1):
            if abs(G_[0, i, 1] - G_[2, i, 1]) > 1e-6:
                continue
            e = np.stack([[P[0, i], P[1, i]], [P[0, i], P[2, i]]])
            self.add("shaft-mould", "shaft-mould", grid(e, np.broadcast_to([0., -1, 0], e.shape), np.array([[[0, 0], [.03, .05]], [[0, 0], [0, .125]]]) + 0.0), dens=.4, name="portals" if name == "portals" else "arch ends", cols=False)

    def strip(self, f, x0, x1, y0, y1, chart, y, d=0.0, seg=1, up=False, name="frames", at=(0, 0), side=None, mesh=None):
        x = np.linspace(x0, x1, seg + 1)
        X, Y = np.meshgrid(x, [y0, y1])
        P, N = f(X, Y + y, d)
        u = (Y - y0, (X - x0) * FR / abs(x1 - x0)) if up else (X, (Y - y0) * FR / (y1 - y0))
        self.add(mesh or "shaft-frame", "shaft-frame", grid(P, N, np.stack(u, -1)), chart=chart, L=np.stack([X, Y], -1).reshape(-1, 2) + np.array(at), name=name)
        if side is not None:
            for e, sg in ((y1 if not up else x1, side),):
                q = (X[0] * 0 + e, np.array([y0, y1])) if up else None
                if up:
                    A, B = np.array([e, e]), np.array([y0, y1])
                    P0, N0 = f(A, B + y, d); P1, _ = f(A, B + y, .05)
                    n = np.cross(N0, [0, 1, 0]) * sg
                    m = grid(np.stack([P0, P1]), np.stack([n, n]), np.stack([np.stack([B, 0 * B], -1), np.stack([B, 0 * B + .062], -1)]))
                    self.add("shaft-frame", "shaft-frame", m, dens=.4, name="frame sides")

    def bar(self, f, x0, x1, ym, chart, y, d=-.012, at=(0, 0)):
        X, Y = np.meshgrid(np.linspace(x0, x1, 5), [ym - .10, ym + .10])
        P, N = f(X, Y + y, d)
        k = 4 * (W - .16) / 9
        n = max(1, round((x1 - x0) / (k / 4)))
        u = (X - x0) / (x1 - x0) * n * k / 4
        self.add("shaft-bar", "shaft-bar", grid(P, N, np.stack([u, Y - ym + .10], -1)), chart=chart, L=np.stack([X, Y], -1).reshape(-1, 2) + np.array(at), name="friezes")

    def bowl(self, f, w, sill, spring, apex, lobes, y, deep=.30, ky=1.0, dens=.8):
        w, sill, apex = w + .034, sill - .012, apex + .022
        b = ogee(w, spring, apex, .32)
        g = np.r_[0, np.cumsum(np.hypot(*np.diff(b, axis=0).T))]
        b = np.stack([np.interp(np.linspace(0, g[-1], 8), g, b[:, i]) for i in (0, 1)], 1)
        b[-1, 0] = 0
        o = np.concatenate([[(w / 2, sill)], b, (b[::-1] * [-1, 1])[1:], [(-w / 2, sill)]])
        s = np.array([1.0, .95, .66, .002])
        close = np.array([1.0, .95, .66, 0])
        d = np.array([.004 / deep, .55, .94, 1.0]) * deep
        c = np.array([0, sill])
        q = c + (o - c)[None] * s[:, None, None]
        P, N = f(q[..., 0], q[..., 1] * ky + y, d[:, None])
        heart, _ = f(0, (sill + .45 * (apex - sill)) * ky + y, .06)
        mid = np.array([0, sill + .42 * (apex - sill)])
        way = (o - np.stack([0 * o[:, 0], np.minimum(o[:, 1], spring) - .02], 1)) * [1, ky]
        way /= np.linalg.norm(way, axis=1, keepdims=True)
        T = (q - mid) * [1, ky] + way[None] * .92 * (deep - d)[:, None, None] + [.58, .78]
        n_ = facing(P, heart - P)
        q = c + (o - c)[None] * close[:, None, None]
        P, _ = f(q[..., 0], q[..., 1] * ky + y, d[:, None])
        self.add("shaft-bowl", "shaft-bowl", grid(P, n_, T), dens=dens, name="niches", cols=False)
        x = np.stack([-w / 2 * close, 0 * d, w / 2 * close], 1)
        P, N = f(x, sill * ky + y, d[:, None])
        T = np.stack([x + .58, .08 + np.repeat(d[:, None], 3, 1)], -1)
        self.add("shaft-bowl", "shaft-bowl", grid(P, np.broadcast_to([0., 1, 0], P.shape), T), dens=dens, name="niches", cols=False)

    def cups(self, at, k, high=.040, sides=5, few=False, name="lamps", power=1.0):
        q = np.array(CUP[1:] if few else CUP) * k
        P, N, T = ring(q, sides, size=float(q[:, 0].max()) * .62)
        cup = grid(P, N, T)
        P, N, T = ring([(CUP[-1][0] * k, CUP[-1][1] * k), (.0, .012 * k)], sides)
        in_ = grid(P, N, np.stack([P[..., 0], -P[..., 2]], -1))
        for x, y, z in at:
            self.add("shaft-polish", "shaft-polish", moved(cup, (x, y, z)), dens=.25, name=name)
            if not few:
                self.add("shaft-polish", "shaft-polish", moved(in_, (x, y, z)), dens=.25, name=name)
        at = np.asarray(at, float)
        rng = np.random.default_rng(len(at) + int(k * 100))
        self.flames.append(np.c_[at[:, 0], at[:, 1] + .014 * k, at[:, 2], high * k * rng.uniform(.84, 1.2, len(at))])
        self.power.append(np.full(len(at), power))


def diya(s, at, power=1.0, k=1.3):
    sides = s.sides
    foot = np.array([(.034, -.003), (.013, .012), (.013, .024), (.040, .038), (.056, .058)]) * k
    lip = np.array([(.056, .058), (.059, .062), (.054, .064)]) * k
    well = np.array([(.054, .064), (.0, .048)]) * k
    if s.tol:
        lip = lip[[0, 2]]
    if sides < 8:
        foot = foot[[0, 2, 4]]
    rows = []
    for q, skin, flat_ in ((foot, "shaft-reveal", 0), (lip, "shaft-polish", 0), (well, "shaft-reveal", 1)):
        P, N, T = ring(q, sides, size=float(q[:, 0].max()) * .62)
        if flat_:
            T = np.stack([P[..., 0], -P[..., 2]], -1)
        rows.append((skin, grid(P, N, T)))
    for x, y, z in at:
        for skin, m in rows:
            s.add(skin, skin, moved(m, (x, y, z)), dens=.35, name="lamps")
    at = np.asarray(at, float)
    rng = np.random.default_rng(int(abs(at).sum() * 1000) % 9973)
    s.flames.append(np.c_[at[:, 0], at[:, 1] + .052 * k, at[:, 2], .082 * k * rng.uniform(.86, 1.16, len(at))])
    s.power.append(np.full(len(at), power * (.24 if s.id_ == "sky" else .12)))


def band(s, y, door=True):
    pr = np.array([(-.62, .16), (-.62, .10), (-.600, .072), (-.485, .056), (-.455, .022), (-.425, .055), (-.10, .055), (-.036, .046), (-.006, .002), (.022, .048), (.046, .060), (.250, .056), (.28, .10), (.28, .16)])
    low = s.id_ == "house" and door and y == F["house"]
    if low:
        pr[5] = -.145, .100
    n = 4
    u8 = rad(PITCH) * R0
    for c, w, tiles, open_ in [(z, rad(PITCH), 1, 0) for z in AZ] + [(q, rad(2 * SIDE), 2, door) for q in (0, 180)]:
        x = np.linspace(-.5, .5, n * tiles + 1)
        if open_:
            g = (HALF + .125) / FACE / w
            x = np.unique(np.r_[x[np.abs(np.abs(x) - g) > .02], -g, g])
        a = rad(c) + x * w
        for i0, i1, rows in ([(0, len(x), slice(None))] if not open_ else [(0, int(np.argmin(np.abs(x + g))) + 1, slice(None)), (int(np.argmin(np.abs(x + g))), int(np.argmin(np.abs(x - g))) + 1, slice(0, 9)), (int(np.argmin(np.abs(x - g))), len(x), slice(None))]):
            q, b = pr[rows], a[i0:i1]
            if len(b) < 2:
                continue
            r = R0 + (np.where(q[:, 1:] < .10, np.where(q[:, :1] < -.12, .100, q[:, 1:]), q[:, 1:]) if low else q[:, 1:])
            P = np.stack([r * np.sin(b), np.repeat(y + q[:, :1], len(b), 1), -r * np.cos(b)], -1)
            ref = np.stack([-np.sin(b), 0 * b, np.cos(b)], -1)
            v = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
            T = np.stack([np.repeat(((x[i0:i1] + .5) * tiles * u8)[None], len(q), 0), np.repeat(q[:, :1] + .62 + np.select([q[:, 1:] < .15, q[:, :1] < 0], [0, -.06], .06), len(b), 1)], -1)
            L = np.stack([np.repeat((b * R0)[None], len(q), 0), np.repeat(v[:, None], len(b), 1)], -1)
            s.add("shaft-band", "shaft-band", grid(P, facing(P, ref), T), L=L.reshape(-1, 2), name="bands")
            if open_ and rows == slice(None):
                sg = 1 if i0 == 0 else -1
                e = b[-1] if i0 == 0 else b[0]
                r2 = np.stack([r[7:-1, 0], np.full(len(q) - 8, R0 + .16)])
                yy = y + np.repeat(q[None, 7:-1, 0], 2, 0)
                P2 = np.stack([r2 * np.sin(e), yy, -r2 * np.cos(e)], -1)
                s.add("shaft-frame", "shaft-frame", grid(P2, np.broadcast_to([sg * np.cos(e), 0, sg * np.sin(e)], P2.shape), np.stack([yy - y + .1, r2 - R0], -1)), dens=.4, name="band ends", cols=False)
        lip_ = .1015 if low else .0565
        q = np.array([(-.395, lip_), (-.395, .20), (-.36, .225), (-.20, .225), (-.10, .17), (-.075, .0565)])
        a = rad(c) + x * w
        r = R0 + q[:, 1:]
        P = np.stack([r * np.sin(a), np.repeat(y + q[:, :1], len(a), 1), -r * np.cos(a)], -1)
        ref = np.stack([0 * a, 0 * a, 0 * a], -1) + np.array([0, y - .24, 0]) + np.stack([(R0 + .12) * np.sin(a), 0 * a, -(R0 + .12) * np.cos(a)], -1) - P
        v = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        T = np.stack([np.repeat(((x + .5) * tiles * u8 + (u8 / 16 if s.voice and s.id_ != "market" else 0))[None], len(q), 0), np.repeat(v[:, None] + .05, len(a), 1)], -1)
        s.add("shaft-trough", "shaft-trough", grid(P, facing(P, ref), T), dens=.6, name="troughs")
        deep = R0 + (.160 if low else .13)
        if s.voice:
            if door or c not in (0, 180):
                singers(s, [(rad(c) + ((q + .5) / tiles - .5 + p / 8 / tiles) * w, z) for q in range(tiles) for p, z in voices.LAMPS[s.voice]], deep, y)
            continue
        k = rad(c) + ((np.arange(8 * tiles) + .5) / (8 * tiles) - .5) * w
        s.cups([(deep * math.sin(q), y - .385, -deep * math.cos(q)) for q in k], 1.25, sides=4, few=True, name="band lamps")


def singers(s, at, r, y):
    body = np.array(voices.BODY[s.voice])
    total = sum(z for _, z in voices.LAMPS[s.voice])
    whole = body
    for i, (a, z) in enumerate(at):
        big = z > 1.2
        n = 5 if s.sides < 8 else (8 if s.voice == "sky" else 7) if big else {"sky": 8, "body": 5}.get(s.voice, 6)
        body = whole[[0, 2, 5]] if s.sides < 8 else whole if big and s.voice != "body" else whole[[0, 1, 3, 5]] if s.voice in ("house", "body") else whole[[0, 2, 4, 5]]
        k = .86 + .16 * min(z, 1.5)
        high = (.062 if s.voice in ("body", "sky") else 0) if z < 1.2 else 0
        P, N, T = ring(body * k, n, size=float(body[:, 0].max()) * k * .62)
        if s.voice == "sky":
            m = np.where(np.arange(P.shape[1]) % 2, .70, 1.0)[None, :, None]
            P = np.where(np.arange(len(body))[:, None, None] >= len(body) - 2, P * [1, 0, 1] * m + P * [0, 1, 0], P)
        p = np.array([r * math.sin(a), y - .397 + high, -r * math.cos(a)])
        s.add("shaft-polish", "shaft-polish", moved(grid(P, N, T), p), dens=.35, name="band lamps")
        P, N, T = ring([tuple(body[-1] * k), (.0, (body[-1, 1] - .014) * k)], n)
        s.add("shaft-polish", "shaft-polish", moved(grid(P, N, np.stack([P[..., 0], -P[..., 2]], -1)), p), dens=.35, name="band lamps")
        if high:
            P, N, T = ring([(.014, 0), (.014, high + .004)], 3, size=.012)
            s.add("shaft-polish", "shaft-polish", moved(grid(P, N, T), p - [0, high, 0]), dens=.35, name="band lamps")
        h = .050 * (.8 + .35 * z) * (1 + .12 * math.sin(i * 2.4 + a * 7))
        s.flames.append(np.array([[p[0], p[1] + (body[-1, 1] - .006) * k, p[2], h]]))
        s.power.append(np.array([8 * z / total]))


def ribs(s, y, h):
    x = np.array([-.135, -.135, -.072, -.062, -.036, 0, .036, .062, .072, .135, .135])
    z = np.array([.13, .040, .045, .043, .019, .013, .019, .043, .045, .040, .13])
    v = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(z)))]
    for c in [s0 + SIDE + k * PITCH for s0 in (0, 180) for k in range(12)]:
        X, Y = np.meshgrid(x, [.24, h - .58])
        f = wall(rad(c), R0)
        P, ref = f(X, Y + y, z)
        n2 = np.stack([-np.gradient(z), np.gradient(x)], 1)
        n2 /= np.linalg.norm(n2, axis=1, keepdims=True)
        n2[0], n2[-1] = (-1, 0), (1, 0)
        side = np.cross(ref[0], [0, 1, 0]) * -1
        rt = np.array([math.cos(rad(c)), 0, math.sin(rad(c))])
        N = np.stack([rt * a + ref[0][0] * b for a, b in n2])
        U = np.clip(x, -.134, .134) + .135
        U[0], U[-1] = .012, .258
        U[1], U[-2] = .001, .269
        T = np.stack([np.repeat(U[None], 2, 0), Y], -1)
        for v_, up in ((.24, -1), (h - .58, 1)):
            q = np.stack([z[1:10], np.full(9, .13)])
            P2, _ = f(np.repeat(x[None, 1:10], 2, 0), v_ + y, q)
            s.add("shaft-frame", "shaft-frame", grid(P2, np.broadcast_to([0., up, 0], P2.shape), np.stack([np.repeat(x[None, 1:10], 2, 0) + .14, q], -1)), dens=.4, name="rib ends")
        for i in (slice(1, 10),):
            s.add("shaft-rib", "shaft-rib", grid(P[:, i], np.repeat(N[None, i], 2, 0), T[:, i]), L=np.stack([np.repeat(v[None, i], 2, 0), Y[:, i]], -1).reshape(-1, 2), name="ribs")
        for i, sg in ((slice(0, 2), -1), (slice(9, 11), 1)):
            t = np.stack([np.repeat(np.array([[0, .08]]), 2, 0), Y[:, i]], -1)[..., ::-1]
            s.add("shaft-frame", "shaft-frame", grid(P[:, i], np.broadcast_to(rt * sg, P[:, i].shape), t), dens=.4, name="rib sides")


def bays(s, id_, y, h):
    lo, hi = .24, h - .58
    span = W - 2 * FR
    for i, c in enumerate(AZ):
        f, ch = wall(rad(c)), f"bay{i}"
        kind = ROW[id_][i % 11]
        s.metal = BAYS[i % 11] if id_ == "lamp" else None
        s.speak = True
        x = span / 2
        cuts = (3.2, 3.4) if hi - lo > 6 and kind != "P" else ()
        for x0, x1, sd in ((-W / 2, -x, 1), (x, W / 2, None)):
            for y0, y1 in zip((lo, lo + FR, *cuts, hi - FR), (lo + FR, *cuts, hi - FR, hi)):
                s.strip(f, x0, x1, y0, y1, ch, y, -.012, up=True)
        for y0, y1 in ((lo, lo + FR), (hi - FR, hi)):
            s.strip(f, -x, x, y0, y1, ch, y, -.012, 4)
        edges(s, f, -x, x, lo + FR, hi - FR, y, cuts=cuts)
        if kind == "P":
            closed(s, f, ch, x, lo + FR, hi - FR, y)
            continue
        a, b = PAIR[s.metal] if id_ == "lamp" else MAIN.get((id_, kind), (id_, None))
        own = s.metal if id_ == "lamp" else id_
        yy = lo + FR
        if hi - lo > 6:
            s.plate(f, f"screen-{own}-{b}", [np.array([(-x, yy), (x, yy), (x, 3.2), (-x, 3.2)])], ch, lambda X, Y: (X + x, Y - lo - FR), y=y, name="screens")
            s.bar(f, -x, x, 3.3, ch, y)
            edges(s, f, -x, x, 3.4, 3.2, y, across=False)
            yy = 3.4
        top = hi - FR - .13
        w = span - 2 * .165
        spring = top - w * (.62 if hi - yy > 3.2 else .50)
        o = Outline(w, yy, spring, top, 5) if id_ == "lamp" else storey_arch(id_, w, yy, top, hi - FR - .03, .08)
        spring = o.q[1][1]
        s.plate(f, f"screen-{own}-{a}", [o.q], ch, lambda X, Y: (X + x, Y - yy), y=y, name="screens")
        s.mould(f, o, .08, ch, y, .64)
        arch_field(s, f, o, .08, w / 2 + .08, x, yy, spring, hi - FR, ch, y)


def edges(s, f, x0, x1, y0, y1, y, seg=4, d=-.012, back=.03, across=True, cuts=(), out=False):
    x = np.linspace(x0, x1, seg + 1)
    for v, up in ((y0, 1), (y1, -1)):
        P = np.stack([f(x, np.full(len(x), v + y), k)[0] for k in (d, back)])
        T = np.stack([np.repeat(x[None] - x0, 2, 0), np.repeat(np.array([[.0], [back - d]]), len(x), 1)], -1)
        s.add("shaft-frame", "shaft-frame", grid(P, np.broadcast_to([0., up, 0], P.shape), T), dens=.4, name="frame sides", cols=False)
    if not across:
        return
    for e, sg in ((x0, 1), (x1, -1)):
        B = np.array([y0, *cuts, y1])
        P0, N0 = f(0 * B + e, B + y, d)
        P1, _ = f(0 * B + e, B + y, back)
        n = unit(np.cross([0, 1, 0], -N0[0])) * sg
        n = n if ((f(x0 + x1, y, d)[0] - f(2 * e, y, d)[0]) @ n >= 0) != out else -n
        s.add("shaft-frame", "shaft-frame", grid(np.stack([P0, P1]), np.broadcast_to(n, (2, len(B), 3)), np.stack([np.stack([B - y0, 0 * B], -1), np.stack([B - y0, 0 * B + back - d], -1)])), dens=.4, name="frame sides")


def lip(s, f, w, sill, spring, apex, lobes, y, ky=1.0, deep=.022):
    o = Outline(w, sill, spring, apex, lobes, .5, .32, 4).out(.002) * [1, ky]
    o = np.concatenate([o, o[:1]])
    P, _ = f(o[None, :, 0], o[None, :, 1] + y, np.array([.001, deep])[:, None])
    mid, _ = f(0, (sill + .45 * (apex - sill)) * ky + y, deep / 2)
    t = np.r_[0, np.cumsum(np.hypot(*np.diff(o, axis=0).T))]
    T = np.stack([np.repeat(t[None], 2, 0), np.repeat(np.array([[.040], [.040 + deep]]), len(t), 1)], -1)
    s.add("shaft-mould", "shaft-mould", grid(P, facing(P, mid - P), T), dens=.5, name="niche edges")


def arch_field(s, f, o, d, xi, x, yy, spring, top, ch, y, low=0):
    q = o.out(d)
    xi, spring = q[1]
    for sg in (-1, 1):
        a, b = sorted((sg * xi, sg * x))
        s.strip(f, a, b, yy, spring, ch, y, 0, up=True)
        if low:
            s.strip(f, a, b, yy - low, yy, ch, y, 0, up=True)
    q = q[2:-2]
    loop = np.concatenate([[(x, spring), (x, top), (-x, top), (-x, spring), (-xi, spring)], q[::-1], [(xi, spring)]])
    s.plate(f, "shaft-spandrel", [loop], ch, lambda X, Y: (X, Y), y=y, name="spandrels")


def closed(s, f, ch, x, a, b, y):
    m = a + (b - a) * (.64 if b - a > 5.4 else .5)
    t = np.linspace(0, TAU, 33)[:-1]
    s.plate(f, "shaft-quiet", [np.array([(-x, a), (x, a), (x, m - x), (-x, m - x)])], ch, lambda X, Y: (X + x, Y - a), y=y, name="closed bay")
    if b - m - x > .02:
        s.plate(f, "shaft-quiet", [np.array([(-x, m + x), (x, m + x), (x, b), (-x, b)])], ch, lambda X, Y: (X + x, Y - a), y=y, name="closed bay")
    hole = np.stack([.27 * np.cos(t), m + .27 * np.sin(t)], 1)
    s.plate(f, "shaft-boss", [np.array([(-x, m - x), (x, m - x), (x, m + x), (-x, m + x)]), hole], ch, lambda X, Y: (X + x, Y - m + x), y=y, name="closed bay")
    k = np.array([1, .93, .78, .55, .27, .0])
    z = np.array([0, -.045, -.078, -.104, -.120, -.125])
    G_ = np.stack([.27 * k[:, None] * np.cos(np.r_[t, t[:1]]), m + .27 * k[:, None] * np.sin(np.r_[t, t[:1]])], -1)
    P, N = f(G_[..., 0], G_[..., 1] + y, z[:, None])
    s.add("shaft-boss", "shaft-boss", grid(P, unit(N * .5 + facing(P, N)) * 1.0, G_ - [0, m] + x), chart=ch, L=G_.reshape(-1, 2), name="closed bay")


def gates(s, id_, y, h):
    hi = h - .58
    head = min(forms.TALL, h - 1.0)
    w = 2 * HALF - .16
    spr = head - .55
    jw = SIDE * math.pi / 180 * FACE - HALF - .125
    xe = HALF + .125
    for g in (0, 180):
        c = rad(g)
        f, ch = wall(c), f"gate{g}"
        o = Outline(w, .004, spr, head + .12, 5, .36, .34, 12)
        s.mould(f, o, .125, ch, y, 1.0, .050)
        arch_field(s, f, o, .125, w / 2 + .125, xe, .004, spr, head + .34, ch, y)
        s.bar(f, -xe - .055, xe + .055, head + .38, ch, y, -.014)
        edges(s, f, -xe - .055, xe + .055, head + .48, head + .28, y, d=-.014, back=.012, out=True)
        t0 = head + .48
        if hi - t0 > 1.4:
            ww = 2 * xe - .36
            top = hi - .10
            sp = max(t0 + .25, top - ww * .62)
            s.speak = bool(s.voice)
            q = Outline(ww, t0, sp, top - .06, 7, .30, .34) if id_ == "lamp" else storey_arch(id_, ww, t0, top - .06, hi - .03, .10)
            sp = q.q[1][1]
            a = MAIN.get((id_, "A"), (id_, None))[0]
            k = 2 if id_ != "x" else 1
            deep = q.q.copy()
            deep[[0, -1], 1] -= .06
            s.plate(f, f"screen-{id_}-{a}", [deep], ch, lambda X, Y: (X + (W - .17) / 2, Y - t0), y=y, name="screens")
            s.mould(f, q, .10, ch, y, .8, .040)
            arch_field(s, f, q, .10, ww / 2 + .10, xe, t0, sp, hi, ch, y, .06)
            s.speak = False
        else:
            s.speak = bool(s.voice)
            s.plate(f, "shaft-spandrel", [np.array([(-xe, t0 - .06), (xe, t0 - .06), (xe, hi), (-xe, hi)])], ch, y=y, name="spandrels")
            s.speak = False
        n = max(1, round((hi - .02) / 1.70))
        st = (hi - .02) / n
        ky = st / 1.70
        for sg in (-1, 1):
            cx = sg * (xe + jw / 2)
            for i in range(n):
                b = .02 + i * st
                low = b if i else .004
                box = np.array([(cx - jw / 2, low), (cx + jw / 2, low), (cx + jw / 2, b + st), (cx - jw / 2, b + st)])
                s.plate(f, "shaft-jamb", [box], ch, lambda X, Y: ((X - cx + jw / 2) * .7826 / jw if jw else X, (Y - b) / ky), y=y, name="jambs", step=.4)
                fj = lambda X, Y, D=0.0: f(np.asarray(X) + cx, Y, D)
                lip(s, fj, .50, .32, .909, 1.38, 4, y + b, ky)
                s.bowl(fj, .50, .32, .909, 1.38, 4, y + b, ky=ky)
                p, _ = f(cx, y + b + .308 * ky + .004, .10)
                diya(s, [p])
        reveal(s, f, o, c, y, .02 + 0 * h)
        sill(s, c, y)
        leaf_(s, c, y, "north" if g == 0 else "south", id_)
        if id_ != "lamp":
            side = "north" if g == 0 else "south"
            fs = wall(c, 10.98)
            sh = Outline(w + .02, .01, spr, head + .13, 5, .36, .34)
            p = HALF / 2
            s.plate(fs, "shaft-shutter", [sh.q], f"shutter{g}", lambda X, Y: (X + p, Y), y=y, name="shutters", mesh=f"shutter-{side}")
            r2 = wall(c, 10.955)
            s.strip(r2, -.04, .04, .01, head - .10, f"meet{g}", y, 0, up=True, name="shutters", mesh=f"meet-{side}")
            portal(s, f, o, c, y, head, f"portal{g}")
            slot(s, c, y)


def reveal(s, f, o, c, y, _):
    q = o.q
    k = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    d = np.array([0, .24, .48])
    P, N = f(q[None, :, 0], q[None, :, 1] + y, d[:, None])
    mid, _ = f(0, 1.6 + y, .24)
    T = np.stack([np.repeat(d[:, None], len(k), 1), np.repeat(k[None], 3, 0)], -1)
    s.add("shaft-reveal", "shaft-reveal", grid(P, facing(P, mid - P), T), name="reveals")


def ring_arch(head):
    """Where the outer moulding of the ring's side begins: 2 cm beyond the opening of the ring's wall; it is EDGE wide."""
    return Outline(2 * (WAY + .02), -.02, head - .40, head + CLEAR + .02, 5, .36, .34, 12)


def portal(s, f, o, c, y, head, ch):
    """The way through the wall behind a gate: lining, a face to each side, threshold. The ring's side ends in a scalloped moulding that laps the ring's wall."""
    near, far = THROUGH
    q = o.q
    k = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    d = np.array([.48, near, far])
    P, _ = f(q[None, :, 0], q[None, :, 1] + y, d[:, None])
    mid, _ = f(0, 1.6 + y, near)
    T = np.stack([np.repeat((d - far + .48)[:, None], len(k), 1), np.repeat(k[None], 3, 0)], -1)
    s.add("shaft-reveal", "shaft-reveal", grid(P, facing(P, mid - P), T), name="portals", cols=False)

    def back(x, h, e=0.0):
        P, N = f(x, h, far - np.asarray(e, float))
        return P, -N
    R, top, low = WAY + .05, head + CLEAR + .05, -.02
    uv = lambda X, Y: (X + R, Y - low)
    s.plate(f, "shaft-quiet", [np.concatenate([[(R, low), (R, top), (-R, top), (-R, low), (q[-1, 0], low)], q[::-1], [(q[0, 0], low)]])], ch + "in", uv, d=near, y=y, name="portals")
    s.mould(back, o, .10, ch + "out", y, .8, .030, name="portals")
    m = o.out(.10)
    b = ring_arch(head)
    s.plate(back, "shaft-quiet", [np.concatenate([b.q, [(-WAY, low), (-WAY, .004)], m[::-1], [(WAY, .004), (WAY, low)]])], ch + "out", uv, y=y, name="portals")
    s.mould(back, b, EDGE, ch + "out", y, .8, .030, name="portals")
    m = b.out(EDGE)
    k = np.r_[0, np.cumsum(np.hypot(*np.diff(m, axis=0).T))]
    P, _ = f(m[None, :, 0], m[None, :, 1] + y, np.array([far - .04, far])[:, None])
    T = np.stack([np.repeat(np.array([[.10], [.14]]), len(k), 1), np.repeat(k[None], 2, 0)], -1)
    s.add("shaft-reveal", "shaft-reveal", grid(P, facing(P, P - mid), T), dens=.4, name="portals", cols=False)
    a = np.linspace(c - WAY / FACE, c + WAY / FACE, 7)
    r0, r1 = 11.12, FACE + far + .05
    lift = {r0: .004, r1: .0065}
    ring_ = lambda r, h: np.stack([r * np.sin(a), np.full(7, y + h), -r * np.cos(a)], -1)
    P = np.stack([ring_(r0, .004), ring_(r1, lift[r1])])
    s.add("shaft-polish", "shaft-polish", grid(P, np.broadcast_to([0., 1, 0], P.shape), np.stack([P[..., 0], -P[..., 2]], -1)), name="portals", cols=False)
    P = np.stack([ring_(r1, -.045), ring_(r1, lift[r1])])
    s.add("shaft-polish", "shaft-polish", grid(P, np.stack([np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)] * 2), np.stack([np.stack([a * r1, 0 * a + h], -1) for h in (-.045, lift[r1])])), dens=.4, name="portals", cols=False)
    for i, sg in ((0, -1), (-1, 1)):
        P = np.stack([np.stack([ring_(r, -.045)[i] for r in (r0, r1)]), np.stack([ring_(r, lift[r])[i] for r in (r0, r1)])])
        T = np.stack([np.stack([np.array([r0, r1]), np.full(2, h)], -1) for h in (-.045, .004)])
        s.add("shaft-polish", "shaft-polish", grid(P, np.broadcast_to([sg * np.cos(a[i]), 0, sg * np.sin(a[i])], P.shape), T), dens=.4, name="portals", cols=False)


def parted(i, n, k):
    """The angles of one eighth of the round: those within k of a gate, and the others."""
    a = np.linspace(i, i + 1, n) * TAU / 8
    if i % 4 == 0:
        e = a[0] + k
        return np.r_[a[a < e - 1e-6], e], np.r_[e, a[a > e + 1e-6]]
    if i % 4 == 3:
        e = a[-1] - k
        return np.r_[e, a[a > e + 1e-6]], np.r_[a[a < e - 1e-6], e]
    return None, a


def sill(s, c, y):
    e = rad(forms.GATE) + .125 / FACE
    g = math.asin(G["gate"] / 2 / LEAF) + .002
    tile = lambda P: np.stack([P[..., 0], -P[..., 2]], -1)

    def slab(r0, r1, a0, a1, n):
        a = np.linspace(c + a0, c + a1, n + 1)
        for h, up_ in ((.004, 1), (-.045, -1)):
            r = np.array([r0, r1])[:, None]
            P = np.stack([r * np.sin(a), np.full((2, n + 1), y + h), -r * np.cos(a)], -1)
            s.add("shaft-polish", "shaft-polish", grid(P, np.broadcast_to([0., up_, 0], P.shape), tile(P)), dens=1.0 if up_ > 0 else .4, name="sills")

    def rim(r, sg, a0, a1, n, low=-.045):
        a = np.linspace(c + a0, c + a1, n + 1)
        P = np.stack([np.stack([r * np.sin(a), 0 * a + y + h, -r * np.cos(a)], -1) for h in (low, .004)])
        N = np.stack([np.stack([sg * np.sin(a), 0 * a, -sg * np.cos(a)], -1)] * 2)
        s.add("shaft-polish", "shaft-polish", grid(P, N, np.stack([np.stack([a * r, 0 * a + h], -1) for h in (low, .004)])), dens=.4, name="sills")
    for r0, r1 in ((10.16, 10.74), (10.86, 11.12)):
        for sg in (-1, 1):
            b = c + sg * e
            P = np.stack([np.stack([np.array([r0, r1]) * np.sin(b), np.full(2, y + h), -np.array([r0, r1]) * np.cos(b)], -1) for h in (-.045, .004)])
            s.add("shaft-polish", "shaft-polish", grid(P, np.broadcast_to([sg * np.cos(b), 0, sg * np.sin(b)], P.shape), np.stack([np.stack([np.array([r0, r1]), np.full(2, h)], -1) for h in (-.045, .004)])), dens=.4, name="sills")
    slab(10.16, 10.74, -e, e, 6); slab(10.86, 11.12, -e, e, 6)
    slab(10.74, 10.86, -e, -g, 1); slab(10.74, 10.86, g, e, 1)
    rim(10.16, -1, -e, e, 6); rim(11.12, 1, -e, e, 6)
    rim(10.74, 1, -g, g, 4, -.30); rim(10.86, -1, -g, g, 4, -.30)


def slot(s, c, y):
    """Bottom and ends of the groove in which the gate sinks; no limewash runs through it."""
    g, low, r = math.asin(G["gate"] / 2 / LEAF) + .002, -.12, np.array(SLOT)
    a = np.linspace(c - g, c + g, 5)
    P = np.stack([r[:, None] * np.sin(a), np.full((2, 5), y + low), -r[:, None] * np.cos(a)], -1)
    s.add("shaft-polish", "shaft-polish", grid(P, np.broadcast_to([0., 1, 0], P.shape), np.stack([P[..., 0], -P[..., 2]], -1)), name="slots", cols=False)
    for sg in (-1, 1):
        b = c + sg * g
        P = np.stack([np.stack([r * np.sin(b), np.full(2, y + v), -r * np.cos(b)], -1) for v in (low, .004)])
        T = np.stack([np.stack([r, np.full(2, v)], -1) for v in (low, .004)])
        s.add("shaft-polish", "shaft-polish", grid(P, np.broadcast_to([-sg * np.cos(b), 0, -sg * np.sin(b)], P.shape), T), dens=.4, name="slots", cols=False)


def leaf_(s, c, y, side, id_):
    a = math.asin(G["gate"] / 2 / LEAF)
    g = np.linspace(-a, a, 7)
    for sg in (1, -1):
        r = LEAF - sg * .012
        P = np.stack([np.stack([r * np.sin(g + c), np.full(7, y + v), -r * np.cos(g + c)], -1) for v in (.006, 1.006)])
        N = np.stack([np.stack([-sg * np.sin(g + c), 0 * g, sg * np.cos(g + c)], -1)] * 2)
        T = np.stack([np.stack([(g / a * .5 + .5) * G["gate"], np.full(7, v)], -1) for v in (0, 1.0)])
        s.add(f"leaf-{side}", "shaft-leaf", grid(P, N, T), dens=.8, name="leaves", cols=False)
    rr = np.array([[LEAF - .012], [LEAF + .012]])
    for v, up in ((.006, -1), (1.006, 1)):
        P = np.stack([rr * np.sin(g + c), np.full((2, 7), y + v), -rr * np.cos(g + c)], -1)
        e = .5 + up * .49
        T = np.stack([np.repeat((g / a * .5 + .5)[None] * G["gate"], 2, 0), e - up * np.repeat(rr - LEAF + .012, 7, 1)], -1)
        s.add(f"leaf-{side}", "shaft-leaf", grid(P, np.broadcast_to([0., up, 0], P.shape), T), dens=.4, name="leaves", cols=False)
    for sg in (-1, 1):
        b = c + sg * a
        P = np.stack([np.stack([rr[:, 0] * np.sin(b), np.full(2, y + v), -rr[:, 0] * np.cos(b)], -1) for v in (.006, 1.006)])
        T = np.stack([np.stack([(.5 + sg * .49) * G["gate"] - sg * (rr[:, 0] - LEAF + .012), np.full(2, v)], -1) for v in (0, 1.0)])
        s.add(f"leaf-{side}", "shaft-leaf", grid(P, np.broadcast_to([sg * np.cos(b), 0, sg * np.sin(b)], P.shape), T), dens=.4, name="leaves", cols=False)
    for sg in (-1, 1):
        b = np.linspace(a + .004, rad(forms.GATE) - .08 / FACE + .02, 3) * sg + c
        for w_ in (1, -1):
            r = LEAF - w_ * .03
            P = np.stack([np.stack([r * np.sin(b), 0 * b + y + v, -r * np.cos(b)], -1) for v in (0, 1.0)])
            N = np.stack([np.stack([-w_ * np.sin(b), 0 * b, w_ * np.cos(b)], -1)] * 2)
            T = np.stack([np.stack([np.linspace(.06, .42, 3), 0 * b + v], -1) for v in (0, .96)])
            s.add("shaft-reveal", "shaft-reveal", grid(P, N, T), dens=.6, name="gate posts")
        q = np.array([LEAF - .03, LEAF, LEAF + .03])
        P = np.stack([np.stack([q * np.sin(b[0]), y + v, -q * np.cos(b[0])], -1) for v in (np.zeros(3), np.array([1.0, 1.03, 1.0]))])
        T = np.stack([np.stack([q - LEAF + .10, v], -1) for v in (np.zeros(3), np.array([.93, .96, .93]))])
        s.add("shaft-reveal", "shaft-reveal", grid(P, np.broadcast_to([-sg * np.cos(b[0]), 0, -sg * np.sin(b[0])], P.shape), T), dens=.4, name="gate posts", cols=False)
        q = q[:, None]
        P = np.stack([q * np.sin(b), np.array([1.0, 1.03, 1.0])[:, None] + y + 0 * b, -q * np.cos(b)], -1)
        s.add("shaft-polish", "shaft-polish", grid(P, facing(P, np.broadcast_to([0., 1, 0], P.shape)), np.stack([np.repeat((b * LEAF)[None], 3, 0), np.repeat(np.array([[0], [.055], [.11]]), 3, 1)], -1)), dens=.4, name="gate posts")


def behind(s, id_, y, h):
    t = f"lime-{id_}"
    over = min(forms.TALL, h - 1.0) + CLEAR

    def face(a, q, v0=0.0, mesh=None):
        q = np.array(q)
        r, n = q[:, :1], len(a)
        P = np.stack([r * np.sin(a), np.repeat(q[:, 1:], n, 1) + y, -r * np.cos(a)], -1)
        ref = np.stack([-np.sin(a), 0 * a, np.cos(a)], -1) if q[0, 0] == q[1, 0] else np.broadcast_to([0., 1 if q[0, 1] < 1 else -1, 0], (n, 3))
        v = np.r_[0, np.hypot(*(q[1] - q[0]))] + v0
        T = np.stack([np.repeat((a * BACK * 1.0186)[None], 2, 0), np.repeat(v[:, None], n, 1)], -1)
        s.add(mesh or t, t, grid(P, np.broadcast_to(ref, P.shape), T), dens=.45, name="ground behind")
    for i in range(8):
        gate, rest = parted(i, 14, WAY / FACE)
        face(rest, [(BACK, -.02), (BACK, h - .56)])
        if gate is not None:
            face(gate, [(BACK, over), (BACK, h - .56)], over + .02)
            face(gate, [(BACK, -.02), (BACK, over)], mesh="wall-north" if i in (0, 7) else "wall-south")
        a = np.linspace(i, i + 1, 14) * TAU / 8
        face(rest, [(10.6, -.008), (BACK, -.008)])
        if gate is not None:
            face(gate, [(10.6, -.008), (SLOT[0], -.008)])
            face(gate, [(SLOT[1], -.008), (BACK, -.008)], SLOT[1] - 10.6)
        face(a, [(10.6, h - .58), (BACK, h - .58)])
    for j, e in enumerate(SHELF[id_]):
        if e:
            shelf(s, y + e, t, e - .05 < over + .05)
        n = 76 if len(SHELF[id_]) > 2 else 96
        a = (np.arange(n) + .5 * (j % 2)) * TAU / n
        a = np.array([q for q in a if abs((math.degrees(q) + 90) % 180 - 90) > SIDE * .98 or e > 3.2])
        s.cups([((11.08) * math.sin(q), y + (e + .008 if e else 0), -11.08 * math.cos(q)) for q in a], 2.3, name="lamps behind", power=1.3 if id_ == "sky" else 1.0)


def shelf(s, y, under, cut=False):
    q = np.array([(BACK, -.05), (10.93, -.05), (10.93, 0), (BACK, 0)])
    for i in range(8):
        a = parted(i, 12, (WAY + .045) / FACE)[1] if cut else np.linspace(i, i + 1, 12) * TAU / 8
        if cut and i % 4 in (0, 3):
            k, sg = (0, -1) if i % 4 == 0 else (-1, 1)
            P = np.stack([np.stack([r * np.sin(a[k]), y + v, -r * np.cos(a[k])], -1) for v in (-.05, 0) for r in (10.93, BACK)]).reshape(2, 2, 3)
            T = np.array([[[0, 0], [BACK - 10.93, 0]], [[0, .05], [BACK - 10.93, .05]]])
            s.add("shaft-mould", "shaft-mould", grid(P, np.broadcast_to([sg * np.cos(a[k]), 0, sg * np.sin(a[k])], P.shape), T), dens=.35, name="shelves", cols=False)
        for (r0, h0), (r1, h1), n in zip(q[:-1], q[1:], ((0, -1), (-1, 0), (0, 1))):
            skin = "shaft-mould" if n[0] else under
            r, hh = np.array([[r0], [r1]]), np.array([[h0], [h1]])
            P = np.stack([r * np.sin(a), hh + y + 0 * a, -r * np.cos(a)], -1)
            N = np.broadcast_to(np.stack([n[0] * np.sin(a), 0 * a + n[1], -n[0] * np.cos(a)], -1), P.shape)
            T = np.stack([np.repeat((a * 11.05)[None], 2, 0), np.repeat(np.array([[0], [math.hypot(r1 - r0, h1 - h0)]]), len(a), 1)], -1)
            s.add(skin, skin, grid(P, N, T), dens=.35, name="shelves")


def post(s, low, high):
    R = POST["r"]
    u = TAU * R / 8
    turn = 12 if s.sides == 8 else 8
    pr = np.array([(-.264, .055), (-.235, .036), (-.075, .040), (-.052, .018), (-.030, .006), (-.004, .032), (.045, .0), (.092, .046), (.318, .040), (.343, .030), (.384, .055)])
    for m in range(42):
        y = POST["from"] + m * forms.RISE - .85
        if not low <= y + .6 < high:
            continue
        if m == 0:
            for k in range(4):
                a = np.linspace(k, k + 1, turn + 1) * TAU / 4
                yy = np.array([POST["from"], POST["from"] + .16, POST["from"] + .20, y + 1.536])[:, None]
                r = R + np.array([.06, .06, -.02, -.055])[:, None]
                P = np.stack([r * np.sin(a), yy + 0 * a, -r * np.cos(a)], -1)
                ref = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
                for i in range(3):
                    v = np.array([0, float(np.hypot(yy[i + 1] - yy[i], r[i + 1] - r[i])[0])])[:, None]
                    s.add("shaft-reveal", "shaft-reveal", grid(P[i:i + 2], facing(P[i:i + 2], ref), np.stack([v + 0 * a, np.repeat((a * R)[None], 2, 0)], -1)), name="post")
            continue
        last = y + 1.5 > forms.TOP + .3
        q = pr if not last else pr[pr[:, 0] < .39]
        for i in range(4):
            a = np.linspace(i, i + 1, turn + 1) * TAU / 4
            r = R - q[:, 1:]
            P = np.stack([r * np.sin(a), np.repeat(q[:, :1], turn + 1, 1) + y, -r * np.cos(a)], -1)
            ref = np.stack([np.sin(a), 0 * a, -np.cos(a)], -1)
            T = np.stack([np.repeat((u / 2 - a * R)[None], len(q), 0), np.repeat(q[:, :1], turn + 1, 1) + (m % 2) * forms.RISE], -1)
            s.add("shaft-post", "shaft-post", grid(P, facing(P, ref), T), name="post", cols=False)
        if last:
            for k in range(20):
                a = np.linspace(k, k + 1, 3) * TAU / 20
                r = np.full((2, 3), R - .055)
                yy = np.array([[y + .384], [64.80]])
                P = np.stack([r * np.sin(a), yy + 0 * a, -r * np.cos(a)], -1)
                N = np.broadcast_to(np.stack([np.sin(a), 0 * a, -np.cos(a)], -1), P.shape)
                s.add("shaft-reveal", "shaft-reveal", grid(P, N, np.stack([np.repeat(np.linspace(.48, 0, 3)[None], 2, 0), yy - y + 0 * a], -1)), chart="posthead", L=np.stack([a * r + 0 * yy, yy + 0 * a], -1).reshape(-1, 2), name="post")
            continue
        kind = m % 2
        for k in range(8):
            c = (k + .5 * kind) * TAU / 8
            f = drum(c, R - .055)
            sp, lb = ((1.03, 4), (.98, 5))[kind]
            box = np.array([(-u / 2, .384), (u / 2, .384), (u / 2, 1.536), (-u / 2, 1.536)])
            s.plate(f, "shaft-post", [box], f"post{m}-{k}", lambda X, Y: (X + (u / 2 if kind == 0 else 0), Y + kind * forms.RISE), y=y, step=u / (turn / 2), name="post")
            lip(s, f, .54, .475, sp, 1.40, lb, y)
            s.bowl(f, .54, .475, sp, 1.40, lb, y)
            p, _ = f(0, y + .467, .10)
            diya(s, [p], .45)


def lid(s):
    y = forms.TOP + .25
    q = [(4.56, y), (6.2, y), (8.0, y), (9.66, y), (9.68, y + .02), (9.68, y + .93), (9.88, y + .93), (9.88, y + .02), (9.90, y), (R0 + .12, y)]
    q = np.array(q)
    for i in range(8):
        a = np.linspace(i, i + 1, 13) * TAU / 8
        for (r0, h0), (r1, h1), v in (((4.456, 0), (4.56, 0), 0), ((4.456, .30), (4.456, 0), 1)):
            r, hh = np.array([[r0], [r1]]), np.array([[h0], [h1]])
            P = np.stack([r * np.sin(a), y + hh + 0 * a, -r * np.cos(a)], -1)
            ref = np.stack([-np.sin(a), 0 * a, np.cos(a)], -1) if v else np.array([0., -1, 0])
            s.add("shaft-frame", "shaft-frame", grid(P, np.broadcast_to(ref, P.shape), np.stack([np.repeat((a * 4.5)[None], 2, 0), np.repeat(np.array([[0], [.09]]), 13, 1)], -1)), dens=.4, name="ceiling", cols=False)
        for part, skin_, n in ((q[:4], "shaft-lid", -1), (q[8:], "shaft-lid", -1), (q[3:9], "shaft-frame", 0)):
            r = part[:, :1]
            P = np.stack([r * np.sin(a), np.repeat(part[:, 1:], 13, 1), -r * np.cos(a)], -1)
            ref = np.broadcast_to([0., -1, 0], P.shape) if n else np.stack([9.78 * np.sin(a), 0 * a + y - .1, -9.78 * np.cos(a)], -1) - P
            v = np.r_[0, np.cumsum(np.hypot(*np.diff(part, axis=0).T))]
            T = np.stack([np.repeat((-a * 7.0)[None], len(part), 0), np.repeat(part[:, :1] - 4.56, 13, 1)], -1) if n else np.stack([np.repeat((a * 9.78)[None], len(part), 0), np.repeat(v[:, None], 13, 1)], -1)
            L = np.stack([P[..., 0], -P[..., 2]], -1).reshape(-1, 2) if n else None
            s.add(skin_, skin_, grid(P, facing(P, ref) if not n else ref, T), chart="lid" if n else None, L=L, dens=1.0 if n else .3, name="ceiling")


def under(s, y):
    for i in range(8):
        a = np.linspace(i, i + 1, 13) * TAU / 8
        r = np.array([[R0 + (.10 if s.id_ == "house" and y == F["house"] else .09)], [11.1]])
        P = np.stack([r * np.sin(a), 0 * r * a + y - .61, -r * np.cos(a)], -1)
        s.add("shaft-frame", "shaft-frame", grid(P, np.broadcast_to([0., -1, 0], P.shape), np.stack([np.repeat((a * 10.8)[None], 2, 0), np.repeat(np.array([[0], [.48]]), 13, 1)], -1)), dens=.4, name="underside")


LISTS = (("room.glb", 0.0, 8), ("distant.glb", .0085, 6))


def make(id_):
    lay = None
    for name, tol, sides in LISTS:
        s = one(id_, name, tol, sides, lay)
        lay = s.lay
    return s


def one(id_, name, tol, sides, lay):
    s = Storey(id_)
    s.file, s.tol, s.sides, s.lay = name, tol, sides, lay
    Outline.tol = tol
    if id_ == "mouth":
        post(s, -99, F["house"] - .62)
        for g, n in ((0, "north"), (180, "south")):
            leaf_(s, rad(g), 0.0, n, id_)
        y, top = 0.0, F["house"]
    else:
        y, top = LEVELS[id_]
        h = top - y
        band(s, y)
        if id_ == "house":
            under(s, y)
        ribs(s, y, h)
        bays(s, id_, y, h)
        s.metal, s.speak = None, False
        gates(s, id_, y, h)
        if id_ != "lamp":
            behind(s, id_, y, h)
        else:
            band(s, top, False)
            lid(s)
        post(s, y - .62, top - .62 if id_ != "lamp" else 99)
    hull = {"axis": [0, 0], "profile": [[10.62, y], [10.62, top - .1], [10.5, top], [1.5, top + .2]]}
    s.export(covers=["shaft"], hull=hull, open=True, moves={"leaf-north": f"gate:{id_}", "leaf-south": f"gate:{id_}"} | ({f"{p}-{q}": f"shut:{id_}" for p in ("shutter", "meet", "wall") for q in ("north", "south")} if id_ in SHELF else {}), captures=[{"file": "cap-1.npy", "at": [0, y + 1.75, 7.2], "turns": [0, 0]}], known=["covers names shaft, which the plan keeps under plan.shaft and not among the voids: agreed with the engine"])
    Outline.tol = 0.0
    if name == "room.glb":
        np.save(HERE / f"web-shaft-{id_}-power.npy", np.concatenate(s.power).astype(np.float32) if s.power else np.zeros(0, np.float32))
    return s


if __name__ == "__main__":
    for k in [a for a in sys.argv[1:] if a != "check"] or ["mouth", *LEVELS]:
        make(k)
        if "check" in sys.argv:
            check(f"shaft-{k}")
