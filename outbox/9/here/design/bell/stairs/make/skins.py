import json
import math
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parents[1]
WORN = {"fire": (.76, .10), "mouth": (.76, .20), "house": (.84, .06), "market": (.78, .12), "field": (.80, .18), "voice": (.84, .14), "body": (.80, .16), "sky": (.76, .20)}
sys.path.insert(0, str(HERE.parent / "bells2/make"))
sys.dont_write_bytecode = True
import paint
from paint import F0, V, smooth

SKINS = HERE / "trial/skins"
paint.ROOMS = SKINS
paint.BELLS = HERE / "shapes/paint"
TAU = 2 * math.pi
EAST = False
clip = lambda x: np.clip(x, 0, 1)


def mix(a, b, t):
    t = np.asarray(t, np.float32)
    return a + (b - a) * (t[..., None] if t.ndim == 2 and {np.ndim(a), np.ndim(b)} & {1, 3} else t)


class Sheet:
    def __init__(self, wide, high, w, h, seed):
        self.w, self.h, self.px, self.seed = w, h, wide / w, seed + (5000 if EAST else 0)
        self.wide, self.high = wide, high
        self.x = np.broadcast_to(((np.arange(w, dtype=np.float32) + .5) * wide / w)[None], (h, w))
        self.y = np.broadcast_to(((np.arange(h, dtype=np.float32) + .5) * high / h)[:, None], (h, w))

    def n(self, long, short, beta=1.0):
        self.seed += 1
        return paint.noise(self.h, self.w, self.px, long, short, beta, self.seed)

    def strokes(self, wide, thin, pull):
        self.seed += 1
        n = max(8, round(self.h / pull))
        a = paint.noise(n, self.w, self.px, wide, thin, .5, self.seed)
        q = (np.arange(self.h) + .5) * n / self.h - .5
        i = np.floor(q).astype(int)
        f = smooth(0, 1, q - i)[:, None]
        return (a[i % n] * (1 - f) + a[(i + 1) % n] * f).astype(np.float32)

    def cell(self, a, b, shift=0.0):
        j = np.floor(self.y / b)
        u = self.x / a + shift * (j % 2)
        i = np.floor(u)
        n = round(self.wide / a)
        return (u - i - .5) * a, (self.y / b - j - .5) * b, (i % n).astype(int), j.astype(int)

    def beaten(self, size, deep, soft=14.0):
        rng = np.random.default_rng(self.seed + 99)
        nx, ny = max(2, round(self.wide / size)), max(2, round(self.high / size))
        J = rng.uniform(-.42, .42, (ny, nx, 2))
        K = rng.uniform(.6, 1.0, (ny, nx))
        fx, fy = self.x / self.wide * nx, self.y / self.high * ny
        i, j = np.floor(fx).astype(int), np.floor(fy).astype(int)
        near = np.zeros(self.x.shape, np.float32)
        for dj in (-1, 0, 1):
            for di in (-1, 0, 1):
                a, b = (i + di) % nx, (j + dj) % ny
                d = (fx - (i + di) - .5 - J[b, a, 0]) ** 2 + (fy - (j + dj) - .5 - J[b, a, 1]) ** 2
                near += np.exp(-soft * (d * K[b, a] + .08 * (1 - K[b, a])))
        return (-np.log(near) / soft - .22) * deep

    def save(self, name, colour, rough, metal, h, **more):
        t = {}
        ring, part = name.split("-")[1], name.split("-")[-1]
        if part in ("wall", "tread", "riser") and ring in WORN:
            k, more_ = WORN[ring]
            colour, rough = np.maximum(colour, 0) ** k, np.minimum(np.asarray(rough) + more_ * (1 if part == "wall" else .5), .78)
        if EAST:
            name += "-east"
        folder = SKINS / name
        paint.save(name, name, colour.astype(np.float32), clip(rough), metal if np.ndim(metal) == 0 else clip(metal), paint.slope(h, self.px, True), (self.wide, self.high), t, **more)
        (folder / "skin.json").write_text(json.dumps(t[name], indent=1), encoding="utf-8")


dome = lambda r, R, H: H * np.sqrt(np.clip(1 - (r / R) ** 2, 0, 1))
edge = lambda d, w: smooth(0, w, d)
IRON, COPPER, BRASS, BRONZE, SILVER = (V(*F0[k]) for k in ("iron", "copper", "brass", "bronze", "silver"))
VERD, SOOT, RUST = V(.16, .30, .24), V(.030, .027, .025), V(.19, .085, .042)


def star(r, a, n, R, q=.45):
    k = np.abs(((a / TAU * n) % 1) - .5) * 2
    return R * (q + (1 - q) * k ** 1.6) - r


HI = 4.0
band = lambda y, a, b, w=.004: smooth(a - w, a + w, y) * smooth(b + w, b - w, y)
line = lambda y, a, w: np.exp(-((y - a) / w) ** 2)


def rivets(s, y0, pitch, R, H):
    return dome(np.hypot(((s.x / pitch) % 1 - .5) * pitch, s.y - y0), R, H)


def soft(s, long=1.4):
    return .55 * s.n(long, .25, 1.0) + .30 * s.n(.25, .02, .8) + .15 * s.n(.03, .004, .4)


def wall_fire():
    s = Sheet(2.4, HI, 1024, 1708, 10)
    if EAST:
        s.y = s.y + .25
    big, mid, fine = s.n(1.2, .2, 1.2), s.n(.2, .03), s.n(.02, .005, .3)
    wob = .006 * s.n(.8, .1)
    flash = np.exp(-((((s.x + wob + 1.2) % 2.4) - 1.2) / .006) ** 2) * smooth(-1.1, .3, mid)
    y = s.y + .5 * wob

    rng = np.random.default_rng(23 if EAST else 17)
    top = .010 * np.exp(-((y - 2.75) / .014) ** 2)
    form = top
    for at, foot, W in zip(np.arange(9) * 2.4 / 9 + rng.uniform(-.09, .09, 9), rng.uniform(.55, 2.35, 9), rng.uniform(.045, .115, 9)):
        lean = .05 * np.sin(s.y * rng.uniform(1.5, 3.0) + rng.uniform(0, 6)) + .5 * wob
        dx = (s.x - at - lean + 1.2) % 2.4 - 1.2
        up = s.y - foot
        w = W * (.62 + .38 * np.exp(-up / .16)) * (1 + .9 * smooth(2.45, 2.75, s.y))
        body = np.where(up > 0, np.abs(dx) / w, np.hypot(dx / W, up / (W * .9)))
        tongue = (.0055 + .0045 * np.exp(-np.maximum(up, 0) / .10)) * np.sqrt(np.clip(1 - body ** 2, 0, 1)) * (s.y < 2.76)
        fold = .0006 * np.sin((up + 1.1 * dx ** 2 / W) * TAU / .030) * smooth(.95, .6, body) * smooth(.35, .05, np.abs(up - .05))
        form = np.maximum(form, tongue + fold * (tongue > 0))
    pit = smooth(1.7, 2.6, s.n(.08, .012, .6))
    h = .0020 * big + .0010 * mid + .0005 * fine + .008 * flash + form - .0035 * pit
    a = soft(s)
    c = mix(IRON * .27, mix(IRON * .27, RUST, .55), .55 * smooth(-.6, 1.4, a))
    c = mix(c, IRON * .40, clip(.8 * flash + smooth(.002, .008, form) * .55))
    s.save("stair-fire-wall", c * (1 - .5 * pit[..., None]), .58 + .05 * a - .16 * smooth(.001, .006, form), .82, h)


def wall_mouth():
    s = Sheet(1.6, HI, 1024, 2560, 20)
    seams = (1.22, 1.94, 3.0)
    j = np.digitize(s.y, seams)
    n = np.array([1, 4, 2, 1])[j]
    p = 1.6 / n
    u = ((s.x / p + .25 * (j % 2)) % 1 - .5) * p
    ident = (np.floor(s.x / p + .25 * (j % 2)).astype(int) % n) + 5 * j
    dv = np.min([np.abs(s.y - q) for q in (0,) + seams + (HI,)], 0)
    du = p / 2 - np.abs(u)
    d = np.minimum(du, dv)
    rivet = sum(rivets(s, q + e, .08, .0125, .0085) for q in seams for e in (-.030, .030))
    rivet = np.maximum(rivet, dome(np.hypot(((s.y / .08) % 1 - .5) * .08, du - .028), .0115, .0075) * (dv > .05))
    small = s.beaten(.028, .0050)
    big = s.beaten(.040, .0060)
    beat = np.where(j == (2 if EAST else 1), small, big)
    a = soft(s)
    hand = np.exp(-((s.y - 1.17) / .11) ** 2) * smooth(-1.0, .8, a)
    pan = smooth(-.0005, -.0022, beat)
    age = clip(.52 + .20 * a + .55 * np.exp(-d / .035) + .25 * smooth(1.0, .2, s.y) + .22 * pan - .60 * hand)
    h = beat * smooth(0, .05, d) + .0040 * smooth(0, .003, d) + rivet
    tone = np.random.default_rng(3).uniform(.84, 1.08, 40)[ident][..., None]
    c = mix(V(.56, .245, .130) * tone, V(.112, .040, .020), age)
    c = mix(c, VERD * .55, .35 * np.exp(-d / .008) * smooth(.2, 1.6, a))
    c = mix(c, V(.60, .285, .165), .55 * smooth(.003, .0075, rivet))
    s.save("stair-mouth-wall", c, .25 + .20 * age, 1.0, h)


def wall_house():
    s = Sheet(6.7, HI, 2048, 1220, 30)
    p = .67
    k = (s.x / p) % 1
    fold = np.minimum(np.abs(k - (.33 if EAST else .5)), np.minimum(k, 1 - k)) * p
    a, wide = soft(s, 3.0), s.n(3.0, .5, 1.4)
    oil = s.n(.7, .18, 1.4)
    seam = line(s.y, 1.28, .008) + line(s.y, 2.62, .008)
    pin = rivets(s, 1.245, .1675, .009, .005) + rivets(s, 1.315, .1675, .009, .005)
    h = .0014 * oil + .0035 * seam + pin
    hand = np.exp(-np.abs(s.y - 1.16) / .16)
    rub = clip(smooth(.020, .003, fold) * smooth(-1.6, .9, a + 1.1 * hand) + smooth(1.7, 2.9, a + 1.5 * hand + .7 * wide) + .7 * smooth(.002, .004, pin))
    col = mix(V(.135, .024, .018), V(.060, .012, .011), smooth(-1.2, 1.6, .7 * a + .8 * wide))
    col = mix(col, V(.030, .012, .010), .6 * smooth(.55, .05, s.y))
    if EAST:
        col = mix(col, V(.018, .050, .045), band(s.y, 1.28, 2.62))
    tin = mix(V(.40, .385, .355), V(.20, .175, .150), smooth(-.8, 1.4, a))
    s.save("stair-house-wall", mix(col, tin, rub * .88), mix(.34 + .05 * a, .32 + .05 * a, rub), rub, h)


def wall_market():
    s = Sheet(1.44, HI, 1024, 2844, 40)
    lo, hi, row = 1.06, 1.54 if EAST else 2.08, 1.90 if EAST else 2.55
    inb = band(s.y, lo, hi)

    q = 1.44 / 6 * 2
    U, W_ = (s.x + (s.y - lo)) / q * 2, (s.x - (s.y - lo)) / q * 2
    iu, iv = np.floor(U), np.floor(W_)
    fu, fv = U % 1 - .5, W_ % 1 - .5
    over = (iu + iv) % 2 == 0
    up = lambda f: np.cos(np.pi * np.clip(f, -.5, .5))
    A, B = edge(.34 - np.abs(fu), .04), edge(.34 - np.abs(fv), .04)
    ha, hb = A * (.0045 + .0035 * np.where(over, up(fv), -.6 * up(fv))), B * (.0045 + .0035 * np.where(over, -.6 * up(fu), up(fu)))
    weave = np.maximum(ha, hb) * inb
    r = np.hypot(fu, fv) * q / 2 / math.sqrt(2)
    nail = dome(r, .013, .009) * inb
    hoop = .006 * sum(edge(.035 - np.abs(s.y - c), .003) for c in (lo - .02, hi + .02, 3.05))
    nails = sum(rivets(s, c, .12, .014, .010) for c in (lo - .02, hi + .02, 3.05))
    coin = np.hypot(((s.x / .36) % 1 - .5) * .36, s.y - row)
    disc = .004 * edge(.055 - coin, .004) - .0025 * edge(.043 - coin, .003) + dome(np.maximum(np.abs(((s.x / .36) % 1 - .5) * .36), np.abs(s.y - row)), .016, .005)
    on = clip(smooth(.002, .006, nail) + smooth(.002, .006, nails) + smooth(.0008, .0025, disc))
    a = soft(s)
    h = weave + nail + np.maximum(hoop, 0) + nails + disc + s.beaten(.07, .0030) * (1 - inb)
    sheet = mix(IRON * .30, mix(IRON * .30, RUST, .5), .5 * smooth(-.6, 1.5, a))
    c = mix(sheet, BRASS * V(.30, .23, .17), inb * smooth(.002, .0005, weave))
    c = mix(c, IRON * .46, clip(smooth(.0015, .004, weave) + smooth(.002, .005, hoop)) * .8)
    c = mix(c, BRASS * V(.92, .78, .58), on * .92)
    s.save("stair-market-wall", c, .45 + .05 * a - .18 * on, 1.0, h)


def wall_field():
    s = Sheet(1.44, 3.96, 1024, 2816, 50)
    a, b = .18, .12
    h = np.full(s.x.shape, -1., np.float32)
    ident, rim, riv = (np.zeros(s.x.shape) for _ in range(3))
    tint = np.random.default_rng(5).random((33, 8))
    row0 = np.floor(s.y / b)
    for k in (0, 1, 2):
        j = row0 + k
        sh = .5 * (j % 2)
        i = np.floor(s.x / a + sh)
        u = (s.x / a + sh - i - .5) * a
        v = (j + 1) * b - s.y
        low = .205 * (1 - .55 * np.abs(u / (a / 2)) ** 2.4)
        d = np.minimum(low - v, a / 2 - np.abs(u))
        ri = dome(np.hypot(u, v - .100), .008, .005)
        z = np.where((d > 0) & (v > 0), .0125 * v / .205 + .0045 * np.exp(-(u / .012) ** 2) + .003 * (1 - (u / a * 2) ** 2) + .0018 * np.exp(-((low - v - .014) / .004) ** 2) + ri - .006 * edge(.004 - d, .004), -1)
        top = z > h
        h = np.where(top, z, h)
        ident = np.where(top, tint[(j % 33).astype(int), (i % 8).astype(int)], ident)
        gold = (j >= 9) & (j < 11) | (j >= 15) & (j < 17) if EAST else (j >= 10) & (j < 15)
        rim = np.where(top, smooth(.013, .008, low - v) * gold, rim)
        riv = np.where(top, smooth(.0005, .003, ri), riv)
    h = h.astype(np.float32)
    g = soft(s)
    c = mix(IRON * .50, V(.105, .118, .150), .30 + .55 * ident)
    c = mix(c, V(.175, .125, .085), .25 * smooth(.2, 1.8, g))
    c = mix(c, BRASS * V(.95, .76, .52), np.maximum(rim, riv * .7) * .9)
    s.save("stair-field-wall", c * (1 - .65 * smooth(.005, 0, h))[..., None], .30 + .08 * ident + .03 * g, 1.0, h)


def wall_voice():
    s = Sheet(2.0, HI, 1024, 2048, 60)
    row = np.arange(2048)[:, None] + 48
    course, k = row // 64, row % 64
    string, v = k // 8, (k % 8 - 3.5) / 4
    on = np.broadcast_to(k < 40, s.x.shape)
    iron = np.broadcast_to(course % 2 == (0 if EAST else 1), s.x.shape)
    low = 1 - s.y / 2.4
    thick = .32 + .20 * clip(low if not EAST else 1 - low)
    body = np.sqrt(np.clip(1 - (v / thick) ** 2, 0, 1)) * on
    seen = smooth(0, .35, body)
    tone = np.array([.10, -.06, .04, -.10, .02, 0, 0, 0])[string]
    a = soft(s)
    h = .0062 * thick * body
    if EAST:
        turn = .5 + .5 * np.sin(np.arange(1024)[None] * TAU / 8 + v * 1.6)
        h = h + .0005 * turn * seen
    brass = mix(BRASS * V(.98, .84, .60), BRASS * V(.62, .40, .22), clip(.30 + tone + .10 * a))
    steel = mix(IRON * V(.72, .67, .60), IRON * V(.42, .37, .32), clip(.35 + tone + .10 * a))
    string_ = np.where(iron[..., None], steel, brass)
    edge_ = np.where(k >= 40, np.minimum(k - 39.5, 64.5 - k), 0)
    shade = np.where(k < 40, .72 - .22 * smooth(.2, -1, v), .80 + .20 * smooth(0, 8, edge_))
    ground = mix(V(.105, .054, .030), V(.050, .026, .017), clip(.5 + .28 * a)) * shade[..., None]
    c = mix(ground, string_, seen)
    tone_of = lambda m: float((c[m] @ np.array([.2126, .7152, .0722])).mean())
    for m, want in ((on & iron, .125), (on & ~iron, .140), (~on, .078)):
        c = np.where(m[..., None], c * (want / tone_of(m)), c)
    print("tone of course and gap:", [round(tone_of(m), 4) for m in (on & iron, on & ~iron, ~on)])
    s.save("stair-voice-wall", c, mix(.34 + .05 * a, .17 + .02 * a, seen), .95, h + .00025 * a * (1 - seen))


def wall_body():
    s = Sheet(1.2, HI, 1024, 3414, 70)
    lo, hi = 1.20, 1.40 if EAST else 1.80
    inb = np.maximum(band(s.y, lo, hi), band(s.y, 3.2, 4.0))
    u, v = ((s.x / .2) % 1 - .5) * .2, ((s.y - lo) / .2 % 1 - .5) * .2
    U = np.abs(u) + np.abs(v)
    al = np.where(u * v > 0, ((u - v) / .0125) % 1 - .5, ((u + v) / .0125) % 1 - .5)
    pearl = dome(np.hypot(al * .0125 / 1.414, np.abs(.1 - U) / 1.414), .0044, .0044)
    r, a = np.hypot(u, v), np.arctan2(v, u)
    rose = edge(star(r, a, 8, .060, .42), .006) * (.003 + .003 * np.cos(r / .062 * 1.5)) + dome(r, .014, .008)
    r2 = np.hypot(np.abs(u) - .1, np.abs(v) - .1)
    small = dome(r2, .010, .006) + .0025 * np.exp(-((r2 - .028) / .004) ** 2)
    f = np.maximum(np.maximum(pearl, rose), small) * inb
    rows = sum(rivets(s, y, .024, .010, .010) for y in (lo - .02, hi + .02, 3.18)) + sum(.004 * line(s.y, y, .006) for y in (lo - .045, hi + .045, 3.155))
    f = np.maximum(f, rows)
    beat = s.beaten(.034, .0050) * (1 - inb) + s.beaten(.011, .0026) * inb
    hi_ = smooth(.0012, .0036, f)
    g = soft(s)
    plain = mix(SILVER * V(.34, .315, .295), SILVER * V(.20, .175, .160), smooth(-1.2, 1.4, g))
    c = mix(mix(plain, V(.060, .054, .056), inb), SILVER * mix(V(.90, .88, .86), V(.58, .49, .41), .5 * smooth(-.4, 1.6, g)), hi_)
    s.save("stair-body-wall", c, mix(.40 + .05 * g, .24 + .04 * g, hi_), 1.0, f + beat * (1 - hi_))


def wall_sky():
    top = 6.4
    s = Sheet(2.4, top, 1024, 2732, 80)
    rng = np.random.default_rng(9 if EAST else 8)
    a = soft(s, 2.0)
    c = mix(V(.036, .058, .118), V(.020, .030, .072), smooth(1.4, 3.4, s.y))
    c = mix(c, V(.085, .062, .070), .45 * smooth(-.2, 1.6, a) * smooth(3.0, .6, s.y))
    h = .0008 * s.n(1.2, .2, 1.3) + .0028 * (line(s.y, 1.16, .007) + line(s.y, 1.22, .007))
    hole, ring = np.zeros(s.x.shape, np.float32), np.zeros(s.x.shape, np.float32)
    pts = []
    for _ in range(9000):
        q = np.array([rng.uniform(0, 2.4), rng.uniform(1.36, 6.3)])
        if rng.random() > .10 + .9 * ((q[1] - 1.36) / 4.94) ** 1.5:
            continue
        k = rng.choice([.011, .017, .032], p=[.66, .27, .07])
        if all(np.hypot((q[0] - p[0] + 1.2) % 2.4 - 1.2, q[1] - p[1]) > 2.1 * (k + z) + .02 for p, z, _ in pts):
            pts.append((q, k, rng.uniform(0, TAU)))
        if len(pts) > 250:
            break
    for q, k, t in pts:
        i0, i1 = max(0, int((q[1] - 3 * k) / s.px)), int((q[1] + 3 * k) / s.px) + 2
        dx, dy = (s.x[i0:i1] - q[0] + 1.2) % 2.4 - 1.2, s.y[i0:i1] - q[1]
        r = np.hypot(dx, dy)
        f = np.where(r < 2.2 * k, star(r, np.arctan2(dy, dx) + t, 8 if k > .03 else 6 if k > .015 else 5, k, .45), -1)
        hole[i0:i1] = np.maximum(hole[i0:i1], edge(f, .0035))
        if k > .015:
            ring[i0:i1] = np.maximum(ring[i0:i1], np.where(r < 2.2 * k, np.exp(-((r - 1.45 * k) / (.12 * k)) ** 2), 0))
    h = h + .0020 * ring - .006 * hole
    c = mix(c, BRASS * V(.95, .78, .55), clip(ring * .9 + (line(s.y, 1.16, .006) + line(s.y, 1.22, .006))))
    c = mix(c, V(1.0, .80, .52), hole)
    s.save("stair-sky-wall", c, .28 + .04 * a + .2 * hole, 1 - hole, h, glow=(hole, (1.15, .80, .42)))


W, G = 2.9, 1.45


def treads():
    D = 1.6
    for k, ring in enumerate(("fire", "mouth", "house", "market", "field", "voice", "body", "sky")):
        s = Sheet(W, 2 * D, 1536, 1696, 100 + 10 * k)
        X, two = s.x - W / 2, s.y >= D
        v = s.y % D
        Z = v - .80
        rim = np.minimum(1.36 - np.abs(X), np.minimum(v - .085, D - .10 - v))
        walk = np.exp(-(X / .62) ** 2) * (.85 + .15 * s.n(.6, .1))
        dirt = s.n(.5, .03, 1.0)
        r = np.hypot(X, Z)
        lit, low, stain = None, 0.0, 0.0
        if ring == "fire":
            a, b = (X + Z) / .30 % 1 - .5, (X - Z) / .30 % 1 - .5
            bar = np.where(two, np.minimum(np.abs(a), np.abs(b)) * .212, np.abs(np.where(np.floor(X / .36) % 2 == 0, a, b)) * .212)
            h = .006 * edge(.017 - bar, .003) * edge(rim, .006) + .006 * edge(.022 - np.abs(rim + .002), .003)
            h = h + .0007 * s.n(.012, .004, .5)
            low, top = IRON * .20, IRON * .62
        elif ring == "mouth":
            n = np.where(two, 3, 2)
            u = ((X + W / 2) / (W / n) % 1 - .5) * W / n
            d = W / n / 2 - np.abs(u)
            pin = dome(np.hypot(d - .035, (v / .10 % 1 - .5) * .10), .013, .007)
            h = s.beaten(.042, .0034) * smooth(0, .08, d) + .003 * smooth(0, .003, d) + pin
            lit = clip(smooth(.002, .006, pin) + .55 * walk)
            low, top = V(.155, .062, .032), V(.50, .235, .135)
        elif ring == "house":
            u = np.where(two, ((X / .29) % 1 - .5) * .29, ((X / .58) % 1 - .5) * .58)
            half = np.where(two, .055, .17)
            long_, fine = s.strokes(.10, .012, 14), s.strokes(.012, .0035, 40)
            worn = clip(.30 + .55 * np.exp(-(X / .62) ** 2) + .10 * long_ + .07 * fine)
            h = .006 * edge(half - np.abs(u), .012) * edge(rim - .03, .012)
            lit = edge(h, .0055) ** 2 * worn
            h = h - .00022 * clip(fine) * (h > .003)
            low, top = V(.085, .080, .074), V(.42, .405, .375)
        elif ring == "market":
            slat = np.where(two, (v / .16 % 1 - .5) * .16, (v / .1067 % 1 - .5) * .1067)
            half = np.where(two, .062, .038)
            tie = np.min([np.abs(X - q) for q in (-1.1, 0, 1.1)], 0)
            pin = dome(np.hypot(tie, slat), .016, .006)
            h = np.maximum(.008 * edge(half - np.abs(slat), .004), .003 * edge(.03 - tie, .003)) + pin
            stain = .75 * smooth(.003, 0, h)
            low, top = IRON * .26, IRON * .55
        elif ring == "field":
            h = np.zeros(s.x.shape, np.float32)
            n = np.where(two, 3, 5)
            for q in range(4):
                a = W / n
                u = ((X + W / 2) / a + .5 * (q % 2)) % 1 - .5
                y = v - .46 * (3 - q) + .10
                inside = np.minimum(y - .40 * np.abs(u) ** 2.2 * 1.6, (.5 - np.abs(u)) * a)
                lay = .002 + .0035 * edge(inside, .004) - .0025 * smooth(0, .5, y)
                h = np.where(inside > 0, lay + .0022 * np.exp(-((inside - .022) / .005) ** 2), h)
            low, top = V(.105, .115, .140), V(.42, .435, .46)
            lit = clip(smooth(.0052, .0075, h) * .8 + .22 * walk)
        elif ring == "voice":
            q = np.where(two, np.hypot(np.abs(X) - .72, Z), r)
            R = np.where(two, .60, .68)
            step = np.where(two, .15, .17)
            h = .0035 * edge(R - q, .004) + .0030 * np.exp(-(((q / step) % 1 - .5) * step / .008) ** 2) * (q < R) + dome(q, .055, .012)
            low, top = V(.20, .095, .034), BRASS * V(.80, .62, .40)
            lit = clip(.25 * smooth(0, .003, h) + .6 * smooth(.0045, .0065, h) + .30 * walk)
        elif ring == "body":
            pearl = dome(np.abs(rim - .03), .014, .006)
            a = np.arctan2(Z, X)
            q = np.where(two, np.hypot((X / .72 % 1 - .5) * .72, Z), r)
            t = np.where(two, np.arctan2(Z, (X / .72 % 1 - .5) * .72), a)
            f = np.where(two, star(q, t, 8, .24, .5), star(r, a, 16, .50, .72))
            h = .0055 * edge(f, .005) - .0035 * edge(f - .05, .005) + np.maximum(pearl, 0) + dome(q, .05, .010)
            low, top = V(.055, .050, .052), SILVER * V(.66, .61, .56)
        else:
            rng = np.random.default_rng(77)
            f = np.full(s.x.shape, -1., np.float32)
            pts = [np.array([rng.uniform(-1.2, 1.2), rng.uniform(.2, D - .2) + D * (i % 2)]) for i in range(26)]
            for i, q in enumerate(pts):
                dx, dy = X - q[0], s.y - q[1]
                R = (.10, .055, .035, .035)[i % 4]
                f = np.maximum(f, star(np.hypot(dx, dy), np.arctan2(dy, dx) + i, 8 if i % 4 == 0 else 6, R, .42))
            h = .0045 * edge(f, .005) + .0012 * np.exp(-((rim - .02) / .006) ** 2) + s.beaten(.09, .0018)
            low, top = V(.040, .055, .105), BRASS * V(.78, .62, .42)
            lit = clip(edge(f, .005) * .85 + .10 * walk)
        up = lit if lit is not None else clip(smooth(.0025, .0055, h) * (.30 + .60 * walk))
        c = mix(low * (.94 + .07 * dirt)[..., None], top, up) * (1 - stain)[..., None] if np.ndim(stain) else mix(low * (.94 + .07 * dirt)[..., None], top, up)
        s.save(f"stair-{ring}-tread", c, .50 + .05 * dirt - .18 * up - .06 * walk, .95, h * (1 - .30 * walk))


def risers():
    H = .72
    for k, ring in enumerate(("fire", "mouth", "house", "market", "field", "voice", "body", "sky")):
        s = Sheet(W, H, 2048, 512, 200 + 10 * k)
        X = s.x - W / 2
        row = np.floor(s.y / .18).astype(int)
        v = s.y - row * .18 - .09
        h = np.zeros(s.x.shape, np.float32)
        for q in range(4):
            on = row == q
            n = [(58, 29, 20, 14), (36, 29, 24, 18), (29, 20, 40, 14), (22, 18, 29, 14), (40, 29, 20, 24), (58, 14, 29, 20), (40, 29, 22, 18), (24, 18, 30, 14)][k][q]
            p = W / n
            u = ((s.x / p) % 1 - .5) * p
            r, a = np.hypot(u, v), np.arctan2(v, u)
            m = {
                "fire": lambda: .008 * np.exp(-((v + .02 * np.sin(TAU * s.x / p + q)) / .012) ** 2) + dome(r, .016, .009) * (q % 2),
                "mouth": lambda: dome(r, .017, .011) + .004 * np.exp(-((np.abs(v) - .036) / .005) ** 2),
                "house": lambda: .007 * np.abs(((s.x / p + v / .09 * (q % 2) * .5) % 1) - .5) * 2 * edge(.043 - np.abs(v), .006),
                "market": lambda: .005 * edge(.040 - r, .005) - .003 * edge(.030 - r, .004) + dome(r, .012 + .004 * (q % 2), .008) if q < 2 else .006 * edge(.036 - np.maximum(np.abs(u), np.abs(v)), .005) - .004 * edge(.012 - r, .004),
                "field": lambda: .007 * edge(.012 - np.abs(((s.x + .75 * np.abs(v)) / p % 1) - .5) * p * .8, .006) * edge(.043 - np.abs(v), .005),
                "voice": lambda: .006 * (.5 + .5 * np.cos(TAU * (np.abs(((s.x / p) % 1) - .5) * 5 + v / .05))) * edge(.043 - np.abs(v), .008),
                "body": lambda: np.maximum(edge(star(r, a, 8 + 4 * (q % 2), .040, .45), .004) * .005 + dome(r, .011, .007), dome(np.hypot(((s.x / .0145) % 1 - .5) * .0145, np.abs(v) - .043), .0052, .005)),
                "sky": lambda: .006 * edge(star(r, a, (8, 6, 12, 16)[q], .042, .42), .004) + dome(r, .009, .005),
            }[ring]()
            if q % 2 and ring != "voice":
                m = m * smooth(.80, .74, np.abs(X)) + .004 * np.exp(-((np.abs(X) - .84) / .006) ** 2) * (np.abs(v) < .05)
            h = np.where(on, m, h)
        hi = smooth(.0015, .0045, h)
        low = {"fire": IRON * .30, "mouth": V(.13, .050, .030), "house": V(.030, .105, .088), "market": IRON * .34, "field": V(.085, .100, .130), "voice": V(.16, .070, .025), "body": V(.055, .050, .055), "sky": V(.032, .050, .110)}[ring]
        top = {"fire": IRON * .55, "mouth": COPPER, "house": V(.60, .585, .55), "market": BRASS * V(.95, .85, .70), "field": BRASS * V(1, .84, .62), "voice": BRASS, "body": SILVER, "sky": BRASS * V(1, .86, .66)}[ring]
        dirt = s.n(.4, .03, 1.0)
        c = mix(low * (.95 + .08 * dirt)[..., None], top * .92, clip(hi * (.86 + .1 * dirt)))
        s.save(f"stair-{ring}-riser", c, mix(.48, .27, hi) + .04 * dirt, .95, h + .0002 * s.n(.012, .004, .3))


def ribs():
    for k, (name, c0, c1, r0) in enumerate((("iron", IRON * .34, IRON * .80, .50), ("brass", BRASS * V(.60, .46, .30), BRASS * V(1, .88, .70), .30), ("tin", V(.36, .35, .33), V(.66, .645, .61), .34), ("bronze", BRONZE * V(.34, .28, .22), BRONZE * V(.92, .82, .70), .36), ("silver", V(.22, .20, .19), SILVER * .96, .30))):
        s = Sheet(.6, .6, 512, 512, 300 + 10 * k)
        a, b = s.n(.3, .03), s.n(.04, .005, .5)
        h = s.beaten(.045, .0004) + .00006 * b
        t = smooth(-2.2, 2.2, .5 * a + .5 * s.n(.12, .01) + .3 * b)
        s.save(f"stair-{name}", mix(c0, c1, .40 + .40 * t), r0 + .10 * (1 - t) + .02 * b, 1.0, h)

        if name in ("iron", "brass"):
            r = np.hypot(np.abs(s.x - .3) - .050, ((s.y / .1) % 1 - .5) * .1)
            q = dome(r, .0135, .0095)
            on = smooth(.002, .006, q)
            col = mix(mix(c0, c1, .40 + .40 * t), (BRASS * V(.95, .78, .55) if name == "iron" else IRON * .36), on)
            s.save(f"stair-strap-{name}", col, r0 + .10 * (1 - t) - .08 * on, 1.0, h + q)


def common():
    s = Sheet(.8, .8, 512, 512, 400)
    a, line = s.n(.4, .05), s.n(.8, .003, .1)
    long_ = paint.noise(512, 512, s.px, .1, .004, .3, 401).mean(1, keepdims=True)
    long_ = np.repeat(long_ / long_.std(), 512, 1)
    s.save("stair-wire", mix(BRONZE * V(.80, .66, .48), BRONZE * V(1.05, 1.02, .95), smooth(-.8, 1.2, a)), .22 + .05 * a + .03 * long_, 1.0, .00012 * long_)
    s = Sheet(.8, .8, 1024, 1024, 405)
    a = s.n(.4, .05)
    strand = np.abs(np.cos(math.pi * (s.x + s.y) / .04))
    s.save("stair-rope", mix(BRONZE * V(.30, .22, .16), BRONZE * V(1.02, .94, .82), clip(smooth(.05, .75, strand) - .08 * a)), .24 + .05 * a + .25 * smooth(.4, 0, strand), 1.0, .0035 * strand ** .7)
    s = Sheet(W, .20, 2048, 128, 410)
    X = s.x - W / 2
    walk = np.exp(-(X / .7) ** 2)
    g = .0016 * smooth(.35, .15, np.abs((s.y / .0166667) % 1 - .5)) * (1 - .7 * walk)
    a = s.n(.3, .02)
    s.save("stair-nose", mix(BRASS * V(.80, .64, .44), BRASS * V(1.05, 1.02, .92), clip(.45 + .55 * walk + .1 * a)), .34 - .12 * walk + .04 * a, 1.0, -g)
    s = Sheet(1.2, 1.2, 1024, 1024, 420)
    a, b = s.n(.6, .06), s.n(.05, .006, .5)
    h = s.beaten(.075, .0060) + .0004 * b
    scale = smooth(-2, 2.4, .5 * a + .5 * s.n(.1, .01) + .3 * b)
    s.save("stair-plate", mix(IRON * .24, V(.105, .080, .066), scale), .42 + .16 * scale, .95 - .3 * scale, h)
    s = Sheet(2.8, 2.8, 1024, 1024, 430)
    u, v, i, j = s.cell(.7, .7)
    d = .35 - np.maximum(np.abs(u), np.abs(v))
    cu, cv = np.abs(np.abs(u) - .29), np.abs(np.abs(v) - .29)
    bolt = dome(np.hypot(cu, cv), .015, .006)
    r = np.hypot(u, v)
    h = .004 * edge(d - .002, .006) + bolt + .0018 * np.exp(-((r - .17) / .006) ** 2) + .0004 * s.n(.3, .02)
    a = s.n(.9, .06, 1.1)
    c = mix(BRONZE * V(.34, .27, .20), BRONZE * V(.46, .37, .275), smooth(-2, 2, .5 * a + .5 * s.n(.12, .01)))
    c = mix(c, BRASS * .8, smooth(.002, .005, bolt) * .8)
    s.save("stair-floor", c * (.55 + .45 * edge(d, .008))[..., None], .40 + .07 * a, 1.0, h)
    s = Sheet(2.4, 2.4, 1024, 1024, 440)
    u, v, i, j = s.cell(.6, 1.2, .5)
    d = np.minimum(.3 - np.abs(u), .6 - np.abs(v))
    a = s.n(1.2, .1, 1.2)
    riv = dome(np.hypot(((s.y / .15) % 1 - .5) * .15, np.abs(.3 - np.abs(u)) - .025), .009, .005)
    h = .003 * edge(d - .001, .004) + riv + s.beaten(.06, .0028) * edge(d, .05)
    c = mix(BRONZE * V(.40, .31, .23), BRONZE * V(.56, .445, .335), smooth(-2, 2, .6 * a + .4 * s.n(.15, .01)))
    s.save("stair-calm", mix(c, BRONZE * .9, smooth(.001, .004, riv) * .6), .36 + .07 * smooth(-1, 1.4, -a), 1.0, h)
    s = Sheet(.5, .5, 256, 256, 450)
    s.save("stair-mirror", mix(V(.71, .69, .66), V(.76, .74, .71), smooth(-1, 1, s.n(.3, .05))), .055 + .012 * s.n(.2, .02), 1.0, 0 * s.x)
    for name, c, g in (("stair-glow", (1, .78, .5), (5.0, 3.1, 1.5)), ("stair-void", (.012, .011, .010), None)):
        t = {}
        paint.save(name, name, np.broadcast_to(V(*c), (8, 8, 3)), .5 if g else .9, 0, np.zeros((8, 8, 2), np.float32), (1, 1), t)
        q = t[name]
        q["normalScale"] = 1
        if g:
            q["glow"] = list(g)
        (SKINS / name / "skin.json").write_text(json.dumps(q, indent=1), encoding="utf-8")


def made():
    s = Sheet(1.2, 1.2, 1024, 1024, 500)
    a, grit = s.n(.8, .06), s.n(.010, .0035, .3)
    u, v = np.abs(np.abs(s.x - .3) - .090), ((s.y / .30) % 1 - .5) * .30
    six = np.maximum(np.abs(u), np.maximum(np.abs(.5 * u + .866 * v), np.abs(-.5 * u + .866 * v)))
    on = (s.x < .62)
    bolt = (.013 * edge(.021 - six, .002) + .004 * edge(.030 - np.hypot(u, v), .002)) * on
    pit = smooth(2.0, 2.8, s.n(.05, .010, .5))
    h = .00055 * grit + bolt - .0025 * pit
    c = mix(IRON * .15, V(.105, .062, .040), .45 * smooth(-.2, 1.6, a))
    c = mix(c, IRON * .42, .75 * smooth(.006, .012, bolt))
    s.save("stair-cast", c * (1 - .5 * pit)[..., None], .70 + .04 * a - .22 * smooth(.006, .012, bolt), .90, h)
    for k, (name, c0, c1, r) in enumerate((("spun", BRASS * V(.44, .30, .17), BRASS * V(.95, .80, .58), .24), ("spun-iron", IRON * .16, IRON * .46, .34), ("spun-silver", V(.20, .185, .175), SILVER * V(.80, .76, .71), .24))):
        s = Sheet(.4, .4, 512, 512, 510 + 5 * k)
        turn = np.repeat(paint.noise(512, 512, s.px, .012, .0025, .2, 511 + k).mean(0, keepdims=True), 512, 0)
        turn = turn / turn.std()
        a = s.n(.2, .02)
        s.save(f"stair-{name}", mix(c0, c1, clip(.72 + .10 * a + .05 * turn)), r + .025 * a, 1.0, .000025 * turn)
    s = Sheet(3.6, 3.6, 1536, 1536, 530)
    X, Y = s.x - 1.8, s.y - 1.8
    r, a = np.hypot(X, Y), np.arctan2(Y, X)
    n = soft(s, 1.2)
    fine = np.sin(TAU * r / .021) * .5
    rings = sum(np.exp(-((r - q) / w) ** 2) for q, w in ((.32, .010), (.36, .006), (.92, .012), (.97, .007), (1.02, .012), (1.42, .010)))
    leaf = edge(.030 * (1 - np.abs(((a / TAU * 32) % 1) - .5) * 1.6) - np.abs(r - .97) + .02, .006) * (r > 1.02) * (r < 1.14)
    h = .00025 * fine + .0040 * rings + .0025 * leaf
    old = clip(.62 + .16 * n + .25 * smooth(.9, .2, r) - .30 * smooth(1.40, 1.62, r) - .5 * rings)
    s.save("stair-bell", mix(BRASS * V(.92, .72, .48), V(.150, .066, .026), old), .22 + .20 * old, 1.0, h)
    s = Sheet(.5, .5, 512, 512, 535)
    a = soft(s, .4)
    j = np.floor(s.y / .0625)
    X, Y = (s.x / .125 + .5 * (j % 2)) % 1 * .125 - .0625, (s.y / .0625 % 1 - .5) * .0625
    r = np.hypot(X, Y)
    pin = dome(r, .009, .008)
    score = line(s.y % .0625, 0, .0015) + line(s.y % .0625, .0625, .0015)
    on = smooth(.0005, .003, pin)
    c = mix(mix(V(.060, .036, .022), V(.115, .064, .034), clip(.5 + .25 * a)), IRON * .75, on)
    s.save("stair-pins", c * (1 - .5 * smooth(.016, .009, r) * (1 - on))[..., None], .38 + .04 * a - .16 * on, .95, pin - .0008 * score)
    s = Sheet(2.9, 2.32, 1024, 820, 540)
    n = soft(s)
    r = np.hypot(s.x - 1.45, s.y - 1.45)
    h = s.beaten(.055, .0028)
    s.save("stair-voice-soffit", mix(V(.36, .185, .066), V(.140, .062, .026), clip(.55 + .22 * n)), .36 + .05 * n, 1.0, h)
    s = Sheet(3.2, 3.2, 1024, 1024, 550)
    n = soft(s, 2.4)
    h = .0010 * s.n(1.0, .2, 1.4) + .0022 * line(s.y, 1.14, .006)
    s.save("stair-smooth", mix(IRON * .20, IRON * .34, smooth(-1.2, 1.8, n + 1.2 * np.exp(-((s.y - 1.14) / .16) ** 2))), .30 + .05 * n, 1.0, h)
    s = Sheet(.9, .9, 768, 768, 560)
    X, Y = s.x - .45, s.y - .45
    r = np.hypot(X, Y)
    gap = np.maximum(.41 - r, 0)
    wave, small = s.n(.16, .05, 1.3), s.n(.05, .02, .8)
    bend = X + .006 * wave
    t = clip((Y + .41) / .82)
    fold = .5 + .5 * np.sin(TAU * (bend / (.135 - .03 * t) + .22 * np.sin(2.9 * Y) + .35 * np.sin(8 * bend + 1)))
    light = (.42 + .95 * np.exp(-t / .45)) * (.70 + .30 * fold ** 1.4) * (1 - .50 * np.exp(-gap / .045)) * (1 + .05 * small)
    rng = np.random.default_rng(56)
    seed = np.zeros(s.x.shape)
    for _ in range(70):
        x, y, q = rng.uniform(-.38, .38), rng.uniform(-.38, .38), rng.choice([.0020, .0035, .006], p=[.6, .32, .08])
        seed = np.maximum(seed, smooth(1.0, .2, np.hypot(X - x, (Y - y) / rng.uniform(1.4, 3.0)) / q))
    s.save("stair-pane", mix(V(.030, .018, .010), V(.060, .036, .016), clip(light)), .075 + .02 * seed, 0, .0011 * wave + .00022 * small + .0008 * seed, glow=(clip(light * (1 + .25 * seed) / 1.4), (.95, .50, .17)))


if __name__ == "__main__":
    what = sys.argv[1:] or ["walls", "treads", "risers", "ribs", "common", "made"]
    for w in what:
        if w == "walls":
            for f in (wall_fire, wall_mouth, wall_house, wall_market, wall_field, wall_voice, wall_body, wall_sky):
                f()
        elif w.startswith("wall_"):
            name, _, side = w.partition("-")
            EAST = side == "east"
            globals()[name]()
            EAST = False
        else:
            {"treads": treads, "risers": risers, "ribs": ribs, "common": common, "made": made}[w]()
