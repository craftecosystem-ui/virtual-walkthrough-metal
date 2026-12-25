import math
import sys
import time

import numpy as np

from form import Wall
from paint import V, Area, Field, mix, save, slope, smooth, table

ME = "bronze"
F = Wall("bronze", cap=6.5, cusps=(90, 270))
LONG = (1.12, .896)
STRIKE = [(0.0, 3.32), (math.radians(50), 3.32)]
TAU = 2 * math.pi
DARK, WARM, RUB, FINE, CUT = V(.036, .034, .029), V(.112, .084, .052), V(.545, .425, .265), V(.880, .735, .520), V(.93, .81, .62)
PIECE = math.radians(15)
LEVELS = (4.55, 7.35, 10.55, 13.3)
RND = np.random.default_rng(7).standard_normal((16, 8, 6)).astype(np.float32)
CUTS = np.random.default_rng(90).random((16, 8, 3)).astype(np.float32)
EDGE = -.06
RIMS = ((-.06, .0225, .0118),)


def local(a, y):
    r = F.factor(a) * F.r(y)
    return np.stack(np.broadcast_arrays(r * np.sin(a), np.asarray(y, float), r * np.cos(a)), -1).astype(np.float32)


S = [local(np.array(a), y) for a, y in STRIKE]


def crest(p, k=1.35):
    e = math.exp(-2 * k)
    return 2 * (np.exp(k * (np.cos(p) - 1)) - e) / (1 - e) - 1


def vents():
    rng = np.random.default_rng(31)
    out = []
    for i in range(-5, 6):
        for j, y in enumerate((5.95, 8.95, 11.95)):
            if (i + j) % 2 == 0:
                out.append((i * PIECE, y + rng.uniform(-.35, .35), rng.uniform(.066, .118), rng.uniform(0, math.pi), rng.random()))
    return out


VENTS = vents()


def waves(P, g=0):
    A, W, D = [], [], []
    for n, (c, l) in enumerate(zip(S, LONG)):
        q = np.linalg.norm(P - c, axis=-1) + (g[..., n] * .008 if np.ndim(g) else 0)
        A.append(np.sqrt(1.0 / (q + 1.0)) * (1 - .25 * smooth(9, 16, q)))
        W.append(crest(TAU * (q - .84) / l))
        D.append(q)
    T = A[0] + A[1]
    f = .58 * (A[0] * W[0] + A[1] * W[1]) / T + .42 * (.5 * (W[0] + W[1] + np.sqrt((W[0] - W[1]) ** 2 + .10)) - .05)
    disc = np.minimum(smooth(.60, .72, D[0]), smooth(.60, .72, D[1]))
    f = f * disc + (1 - disc) * .10
    return .104 * T * (f - .16 * np.maximum(0, -f - .15) ** 1.5), f, disc


def figure(P, i, j, px, scale, cloud, mist, swell, place):
    g = RND[np.clip(i, 0, 15), np.clip(j, 0, 7)]
    H, f, disc = waves(P, g)
    s = slope(f, px) / scale[..., None]
    k = np.maximum(np.hypot(s[..., 0], s[..., 1]), .55)
    fat = np.clip(1 + .17 * cloud + .13 * mist, .62, 1.45)
    short = smooth(.75, 2.35, mist + .30 * swell - .25 * cloud) ** 1.3
    cords = foot = np.zeros(f.shape, np.float32)
    for level, half, up in RIMS:
        x = np.abs(f - level) / k / (half * fat)
        c = (.5 + .5 * np.cos(np.pi * np.minimum(x / 1.28, 1))) ** .74 * disc * (1 - .74 * short) * place
        d = smooth(.95, 1.30, x) * smooth(2.5, 1.40, x) * disc * place
        H = H + up * fat ** .6 * c
        cords, foot = np.maximum(cords, c * 1), np.maximum(foot, d)
    return H, f, (f - EDGE) / k, cords, foot * (1 - cords), g, disc, np.abs(s[..., 0]) / np.maximum(np.hypot(s[..., 0], s[..., 1]), 1e-6)


class Clouds:
    def __init__(self, h, w, px, off):
        self.big, self.cloud, self.mist, self.swell = (Field(h, w, px, *q, k + off) for q, k in (((7.0, 1.6, 1.5), 14), ((2.6, .55, 1.6), 11), ((.80, .20, 1.6), 12), ((.34, .10, 1.2), 15)))


def cast(P, a, y, px, A, C, rows, off, scale):
    t = smooth(2.4, 12.5, y)
    low = 1 - smooth(2.3, 6.0, y)
    big, cloud, mist, swell = (q(*rows) for q in (C.big, C.cloud, C.mist, C.swell))
    r = F.factor(a) * F.r(y)
    au = (a + math.pi / 2) / PIECE + (.011 * mist * low + .0045 * cloud) / (PIECE * r)
    edge = np.round(au).astype(np.int16)
    e = (au - edge) * PIECE * r
    i = np.clip(np.floor(au), 0, 11).astype(np.int16)
    j = np.zeros(y.shape, np.int16)
    lev, which = np.full(y.shape, 9.0, np.float32), np.zeros(y.shape, np.int16)
    for n, l in enumerate(LEVELS):
        v = y - l - (CUTS[i, n, 1] - .5) * .42 + .007 * mist
        j += (v > 0).astype(np.int16)
        q = np.abs(v) < np.abs(lev)
        lev, which = np.where(q, v, lev), np.where(q, n, which)
    up_, on_ = np.abs(e), np.abs(lev)
    seam = np.minimum(up_, on_)
    force = np.where(up_ < on_, .35 + .65 * CUTS[np.clip(edge, 0, 15), np.clip(j, 0, 7), 0], .20 + .60 * CUTS[i, np.clip(which, 0, 7), 2])
    place = np.exp(-(seam / .10) ** 2) * (force > .80)
    H, tone, away, net, foot, g, disc, lean = figure(P, i, j, px, scale, cloud, mist, swell, place)
    ground = (1 - smooth(-.045, .075, away)) * disc
    H = H + g[..., 2] * .0009 + .0011 * cloud * (1 - .5 * t) + .00050 * mist * (1 - .6 * t) + .00065 * swell * (.40 + .60 * ground) * (1 - .55 * t)
    ragged = np.clip(.66 + .30 * mist + .22 * swell, .10, 1.4)
    flash = np.maximum(0, 1 - seam / (.0060 + .0080 * low * ragged)) ** .7 * force * ragged
    keepseam = .20 + .80 * low
    H = H + flash * keepseam * .0110
    band = .021 * np.clip(.85 + .30 * mist + .22 * cloud, .30, 1.6)
    chased = smooth(band + .011, band - .003, seam) * smooth(3.6, 5.6, y) * (1 - .75 * smooth(10, 15, y)) * force
    H = H * (1 - .20 * chased) + chased * .00034 * (np.cos(TAU * (y * 58 + e * 38)) * .55 + np.cos(TAU * (y * 43 - e * 52)) * .45)
    cross = smooth(.50, .80, np.where(up_ < on_, np.sqrt(np.maximum(0, 1 - lean ** 2)), lean))
    lump = net * (.15 + .85 * cross) * np.exp(-(seam / (.013 + .009 * force)) ** 2) * (.45 + .75 * force)
    H = H + .0058 * lump
    stub = smooth(.62, .80, net) * smooth(.0135, .0105, seam) * (force > .66) * cross
    H = H - stub * .0022 + stub * .00030 * np.cos(TAU * (y * 71 + e * 44))
    bright, rimmed = stub.astype(np.float32), np.zeros(y.shape, np.float32)
    for (va, vy, vr, vt, vq) in VENTS:
        b = np.abs(y - vy) < vr * 2.2
        if not b.any():
            continue
        D = P[b] - local(np.array(va), vy)
        q = np.linalg.norm(D, axis=-1)
        if not (q < vr * 1.4).any():
            continue
        t1 = local(np.array(va + 1e-3), vy) - local(np.array(va - 1e-3), vy)
        X, Y = D @ (t1 / np.linalg.norm(t1)).astype(np.float32), D[:, 1]
        ang = np.arctan2(Y, X)
        R = vr * (1 + .045 * np.sin(3 * ang + vq * 9) + .025 * np.sin(7 * ang + vq * 20))
        face = smooth(R, R * .955, q)
        saw = np.cos(TAU * (X * math.cos(vt) + Y * math.sin(vt)) * (56 + 24 * vq)) * .6 + np.cos(TAU * (X * math.cos(vt + .42) + Y * math.sin(vt + .42)) * 40) * .4
        pit = smooth(R * .36, R * .20, np.hypot(X - vr * .15, Y + vr * .1)) * (vq > .62)
        H[b] = H[b] * (1 - face) + face * (float(waves(local(np.array(va), vy))[0]) + .0080 + .00036 * saw - .007 * pit)
        bright[b] = np.maximum(bright[b], face * (1 - pit))
        rimmed[b] = np.maximum(rimmed[b], np.maximum(smooth(R * 1.16, R * 1.02, q) * (1 - face), pit))
    H = H - rimmed * .0016
    worn = np.clip(.86 + .13 * cloud + .04 * mist, .40, 1.12)
    lit = 1 - ground
    edge_ = tone + .020 * swell + .026 * mist + .020 * cloud
    burnish = lit * (.10 * smooth(-.10, .40, tone) + .40 * smooth(.10, .50, edge_) * disc + .42 * smooth(.42, .94, tone)) * (.46 + .54 * t) * worn
    burnish = np.maximum(burnish, net ** 2.4 * (.40 + .32 * t) * worn)
    hand = (1 - smooth(F.lip + .18, F.lip + .85, y)) * np.clip(.62 + .30 * cloud + .16 * mist, .08, 1)
    burnish = np.maximum(burnish, hand * (.10 + .66 * np.maximum(net ** 1.6, lit * smooth(-.05, .55, tone))))
    burnish = burnish + (1 - burnish) * (.05 * smooth(.35, 1.0, t))
    burnish = np.maximum(burnish, chased * .50)
    burnish = np.clip(np.maximum(burnish, np.clip(flash, 0, 1) * keepseam * .45), 0, 1)
    skin = mix(DARK, WARM, np.clip(.16 + .52 * t + .15 * big + .10 * g[..., 3], 0, 1))
    skin = mix(skin, V(.074, .086, .076), smooth(.2, 1.9, cloud - .4 * big) * (1 - .60 * t) * .75)
    skin = mix(skin, V(.105, .052, .034), smooth(.7, 2.3, big + .35 * cloud) * low * .55)
    skin = skin * ((1 - .62 * smooth(.10, -.85, tone) * disc * (1 - .25 * t)) * (1 + .09 * g[..., 4]) * (1 + .05 * mist))[..., None]
    raw_ = mix(RUB, FINE, np.clip(t * .92 + .10 * big + .06 * g[..., 5], 0, 1)) * (1 - .09 * smooth(.2, 1.8, cloud))[..., None]
    skin = skin * (1 - .42 * foot * (1 - .4 * t))[..., None]
    c = mix(skin, raw_, burnish)
    c = mix(c, np.broadcast_to(CUT, c.shape), bright * .88)
    c = c * (1 - .70 * rimmed)[..., None]
    metal = np.maximum(np.clip(.42 + .58 * burnish + .25 * t, 0, 1), bright) * (1 - .5 * rimmed)
    rough = (.56 - .16 * t) * (1 - burnish) + (.300 - .125 * t) * burnish + .024 * cloud * (1 - .5 * burnish) + .008 * mist
    rough = rough * (1 - bright) + .25 * bright
    s = slope(H, px) / scale[..., None]
    s = s + A.slope("rub", 1.15, .80, .35 + off, (.31, .17)) * (.35 + .65 * burnish)[..., None]
    s = s + A.slope("plan", 4.3, .085, .9 + off, (.2, .6)) * lit[..., None]
    return np.clip(c, 0, 1).astype(np.float32), np.clip(rough, .13, .85).astype(np.float32), np.clip(metal, 0, 1).astype(np.float32), s


def bands(name, w, h, px, u0, v0, off, where, metres, t, step=512, pad=2):
    C = Clouds(h, w, px, off)
    c, r, m, s = np.empty((h, w, 3), np.float32), np.empty((h, w), np.float32), np.empty((h, w), np.float32), np.empty((h, w, 2), np.float32)
    for i in range(0, h, step):
        j = min(h, i + step)
        a, b = max(0, i - pad), min(h, j + pad)
        A = Area(w, b - a, px, u0, v0 + a * px)
        P, ang, y, scale = where(*A.uv())
        for out, q in zip((c, r, m, s), cast(P, ang, y, px, A, C, (a, b), off, scale)):
            out[i:j] = q[i - a:i - a + j - i]
    save(ME, name, c, r, m, s, metres, t)


def wall(t, shrink=1, which=(0, 1)):
    wide_, high_ = F.round / 4 * F.ref, F.q1 * F.ref
    h = 4096 // shrink
    w = int(round(h * wide_ / high_ / 4)) * 4
    for k in which:
        def where(u, v):
            a = F.angle(F.along(math.pi / 2 * (k - 1) + TAU) + u / F.ref) - TAU
            a = np.where(a < -math.pi, a + TAU, a).astype(np.float32)
            y = F.y_of_q(v / F.ref).astype(np.float32)
            return local(a, y), a, y, (F.r(y) / F.ref).astype(np.float32)

        bands(f"wall{k}", w, h, wide_ / w, 0, 0, 20 * k, where, (wide_, high_), t)


wall0 = lambda t, k=1: wall(t, k, (0,))
wall1 = lambda t, k=1: wall(t, k, (1,))


def cap_size(w=2688):
    end = F.top - F.s1
    W, H = 2 * end * 1.004, 2 * end * float(F.factor(0.0)) * 1.004
    h = int(round(H / (W / w) / 4)) * 4
    return W, h * W / w, w, h


def cap(t, shrink=1):
    W, H, w, h = cap_size()
    w, h = w // shrink, h // shrink

    def where(u, v):
        a = np.arctan2(-u, v)
        q = np.hypot(u, v) / F.factor(a)
        y = np.where(q < .5, F.lip + F.high, F.y_of_s(F.top - np.maximum(q, .5))).astype(np.float32)
        r = np.where(q < .5, q, F.r(y)).astype(np.float32) * F.factor(a)
        half = np.where(np.abs(a) > math.pi / 2, -1, 1).astype(np.float32)
        P = np.stack([r * np.sin(a) * half, y, r * np.cos(a) * half], -1).astype(np.float32)
        return P, np.where(half < 0, a - np.sign(a) * math.pi, a).astype(np.float32), y, np.ones_like(y)

    bands("cap", w, h, W / w, -W / 2, -H / 2, 50, where, (W, H), t)


if __name__ == "__main__":
    t = table(ME)
    z = time.time()
    k = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    for what in sys.argv[2:] or ["wall", "cap"]:
        globals()[what](t, k)
    print(round(time.time() - z, 1), "s")
