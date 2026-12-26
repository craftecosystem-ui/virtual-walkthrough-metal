"""The pictures of the three great vessels. Dish and bowl are drawn flat round the middle of their bottom, in true lengths along the wall; the pot is drawn unrolled."""
import math

import numpy as np

from base import BOWL, DISH
from paint import V, Area, flat, mix, save, smooth, wide
from parts import TAU, curve
from skins import DARK, dice
from vessels import POT_OUT, ROLL, arc, outline

FRESH, ROSE, SALMON, RED = V(.960, .650, .545), V(.955, .590, .50), V(.93, .43, .20), V(.62, .16, .060)
VIOLET, SCALE, SOOT = V(.20, .060, .150), V(.115, .050, .040), V(.050, .030, .030)
TIN = V(.93, .915, .885)
DEEP = V(.80, .235, .145)


def blows(a, s, r, S, R, w, seed, rim=.080, lean=.014, soft=26, lap=.32, even=1.0):
    """Courses of round, shallow blows; none lies in line with those of the course before. `w` is their width, `R` the radius along the way `S`."""
    i0 = np.floor(s / w)
    sa, sb, total, best, second = (np.zeros(a.shape, np.float32) for _ in range(5))
    for di in (-1, 0, 1):
        i = i0 + di
        mid = (i + .5) * w
        n = np.maximum(np.round(TAU * np.maximum(np.interp(mid, S, R), w * .3) / w), 1)
        x = a / TAU * n - .382 * i
        for dj in (-1, 0, 1):
            j = np.floor(x) + dj
            k = np.mod(j, n)
            dx = (x - j - .5 - (dice(i, k, seed + 1) - .5) * .36 * even) / n * TAU * r
            dy = s - mid - (dice(i, k, seed + 2) - .5) * .26 * even * w
            d2 = (dx * dx + dy * dy) / (w * w) / (1 - lap / 2 + lap * dice(i, k, seed + 7)) ** 2
            on = np.exp(-soft * d2 + 2 * dice(i, k, seed + 3)).astype(np.float32)
            h = 2 * rim * (.8 + .4 * dice(i, k, seed + 4)) / w
            sa += on * (dx * h + (dice(i, k, seed + 5) - .5) * 2 * lean)
            sb += on * (dy * h + (dice(i, k, seed + 6) - .5) * 2 * lean)
            total += on
            second = np.where(on > best, best, np.maximum(second, on))
            best = np.maximum(best, on)
    total = np.maximum(total, 1e-9)
    return sa / total, sb / total, smooth(.6, 1.0, second / np.maximum(best, 1e-9))


def dent(dx, dy, size, deep=.45):
    """One punched dent, or a boss with `deep` below nought."""
    d = np.hypot(dx, dy)
    on = 1 - smooth(size * .8, size, d)
    return dx / size * deep * on, dy / size * deep * on, on


def row(a, s, r, at, R, step, size, deep=.45, shift=0.0):
    n = max(1, round(TAU * R / step))
    x = np.mod(a / TAU * n + shift, 1) - .5
    return dent(x / n * TAU * r, s - at, size, deep)


def clouds(h, w, px, seed, wrap=False):
    f = lambda long, short, b, k: np.clip(wide(h, w, px, long, short, b, seed + k, wrap=wrap) * .22 + .5, 0, 1).astype(np.float32)
    return f(1.6, .08, 1.5, 0), f(.5, .02, 1.4, 1), f(.04, .003, .7, 2)


class Look:
    def __init__(self, c, rough, metal, sa, sb):
        self.c, self.rough, self.metal, self.sa, self.sb = c, rough, metal, sa, sb

    def lay(self, on, c, rough, metal=1.0, still=0.0):
        self.c = mix(self.c, c, on)
        self.rough = self.rough + (rough - self.rough) * on
        self.metal = self.metal + (metal - self.metal) * on
        self.sa, self.sb = self.sa * (1 - on * (1 - still)), self.sb * (1 - on * (1 - still))

    def dents(self, a, b, on, c=None, much=.4):
        self.sa, self.sb = self.sa * (1 - on) + a, self.sb * (1 - on) + b
        if c is not None:
            self.c = mix(self.c, c, on * much)


def dish_in(a, s, r, S, R, X, Y, big, mid, fine):
    """Dark from the fire, with the smith's circles scribed bright into it; round it a planished rim with a divided ring."""
    end = S[-1]
    sa, sb, edge = blows(a, s, r, S, R, .070, 300, .095, .010, 30, .14, .5)
    c = mix(mix(V(.085, .048, .044), V(.120, .058, .070), smooth(.3, .75, big)), V(.150, .066, .042), smooth(.6, .9, mid) * .6)
    warm = 1 - smooth(.30, .93, s + .10 * (big - .5))      # paler to the middle, so that the works stand out before it
    c = mix(c, mix(V(.17, .058, .036), V(.225, .085, .053), mid), warm * .9)
    k = Look(c * (.85 + .3 * fine)[..., None], .36 + .10 * mid, .35 + .45 * warm, sa * .6, sb * .6)
    k.lay(1 - smooth(.209, .215, s), mix(FRESH, ROSE, mid * .6) * V(.17, .125, .105), .36 + .05 * mid, 1.0, .8)
    bright = smooth(end - .400, end - .394, s)
    k.lay(bright, mix(FRESH, ROSE, mid * .7) * V(.41, .285, .235), .24 + .04 * edge, 1.0, 1.0)
    # scribed lines: narrow furrows cut through the scale; only where a side of the furrow meets the light do they shine
    w0 = .0030
    line, la, lb = (np.zeros(s.shape, np.float32) for _ in range(3))

    def cut(d, na, ns, w, where=1.0):
        nonlocal line, la, lb
        on = (1 - smooth(w * .7, w * 1.3, np.abs(d))) * where
        e = np.clip(d / w, -1, 1) * .75 * on
        line, la, lb = np.maximum(line, on), la * (1 - on) + e * na, lb * (1 - on) + e * ns

    for at, k_ in ((.215, 1), (.31, .8), (.62, 1.3), (.93, 1), (.99, .8), (1.035, 1.2)):
        cut(s - at, 0, 1, w0 * k_)
    P = .62
    sn, cs = np.sin(a), np.cos(a)
    for i in range(6):                                    # the compass kept at one width goes round its own circle six times
        b = TAU * i / 6
        dx, dy = X - P * math.sin(b), Y - P * math.cos(b)
        d = np.maximum(np.hypot(dx, dy), 1e-6)
        cut(d - P, (dx * cs - dy * sn) / d, (dx * sn + dy * cs) / d, w0, s < .93)
    for n, lo, hi, w in ((180, .99, 1.035, .7), (36, .945, 1.035, 1.0)):
        x = (np.mod(a / TAU * n + .5, 1) - .5) / n * TAU * r
        cut(x, 1, 0, w0 * w, (s > lo) * (s < hi))
    k.lay(line, FRESH * .62, .24)
    k.sa, k.sb = k.sa + la, k.sb + lb
    for at, step, size in ((end - .345, .046, .016), (end - .055, .046, .016)):
        k.dents(*row(a, s, r, at, float(np.interp(at, S, R)), step, size), DARK)
    n = 48                                                # hanging triangles of dents
    x = (np.mod(a / TAU * n, 1) - .5) / n * TAU * r
    for i, m in enumerate((5, 4, 3, 2, 1)):
        for j in range(m):
            k.dents(*dent(x - (j - (m - 1) / 2) * .030, s - (end - .305 + i * .028), .011), DARK)
    return k


def bowl_in(a, s, r, S, R, X, Y, big, mid, fine):
    """The colours of the fire, from the violet bottom to the rose rim; the uppermost courses are fresh."""
    end = S[-1]
    sa, sb, edge = blows(a, s, r, S, R, .056, 400, .095, .010, 44, .14, .45)
    way = (end - s) * 1.12 + .24 * (big - .5) + .07 * (mid - .5)
    c = mix(FRESH, ROSE, smooth(.40, .60, way))
    c = mix(c, SALMON, smooth(.55, .95, way))
    c = mix(c, RED, smooth(.95, 1.35, way) * .85)
    c = mix(c, VIOLET, smooth(1.25, 1.65, way))
    c = mix(c, SOOT * 2.2, smooth(1.7, 2.1, way))
    c = c * (1 - .42 * smooth(.35, .85, way))[..., None]  # the ground of the works stays deep
    c = mix(c, c * V(.70, .48, .40), edge * .45 * smooth(.4, .8, way))
    k = Look(c, .24 + .18 * smooth(.6, 1.5, way) + .10 * smooth(1.5, 2.0, way) + .03 * fine, 1 - .55 * smooth(1.05, 1.65, way), sa, sb)    # the dull colours of the bottom take the soft light too
    k.lay(smooth(end - .125, end - .120, s), FRESH, .23, 1, .12)
    for at in (end - .150, end - .030):
        k.dents(*row(a, s, r, at, float(np.interp(at, S, R)), .050, .017), DARK)
    return k


def hide(a, s, r, S, R, X, Y, big, mid, fine, seed, fresh, w):
    """The outer side: fresh courses of blows below the rim, then the scale of the last fire, not beaten yet."""
    end = S[-1]
    sa, sb, edge = blows(a, s, r, S, R, w, seed, .095, .018)
    to = end - fresh + .42 * (big - .5) + .05 * edge       # the edge of the fresh blows wanders
    on = smooth(to - .010, to + .010, s)
    fire = mix(mix(SCALE, V(.30, .095, .055), smooth(.35, .70, mid)), VIOLET * .8, smooth(.5, .8, big) * .6)
    fire = mix(fire, SALMON * .75, smooth(.72, .86, .55 * mid + .45 * big) * .7) * (.85 + .3 * fine)[..., None]
    k = Look(fire, .46 + .12 * mid, .70 + 0 * s, sa * .30, sb * .30)
    k.lay(on, mix(mix(FRESH, ROSE, mid), RED, edge * .28), .20 + .06 * edge, 1, 3.3)
    k.lay(smooth(end - .130, end - .125, s), FRESH, .23, 1, .12)
    for at in (end - .155, end - .035):
        k.dents(*row(a, s, r, at, float(np.interp(at, S, R)), .050, .017), DARK)
    return k


def disc(t, name, b, look, n, seed, *more):
    p = outline(b, 200)
    S, R = arc(p), p[:, 0]
    # the mesh has fewer rings; its own way along the wall is what the picture lies on
    half = arc(outline(b))[-1] + .04
    S = S * (arc(outline(b))[-1] / S[-1])
    px = 2 * half / n
    big, mid, fine = clouds(n, n, px, seed)
    x = (np.arange(n) + .5) * px - half
    out = [np.empty((n, n, 3), np.float32), np.empty((n, n), np.float32), np.empty((n, n), np.float32), np.empty((n, n, 2), np.float32)]
    for i in range(0, n, 256):
        j = slice(i, i + 256)
        X, Y = np.meshgrid(x, x[j])
        s = np.hypot(X, Y)
        a = np.arctan2(X, Y) % TAU
        r = np.maximum(np.interp(s, S, R), 1e-3)
        k = look(a, np.minimum(s, S[-1]), r, S, R, X, Y, big[j], mid[j], fine[j], *more)
        ca, sn = np.cos(a), np.sin(a)
        out[0][j], out[1][j], out[2][j] = k.c, k.rough, k.metal
        out[3][j] = np.stack([k.sa * ca + k.sb * sn, k.sb * ca - k.sa * sn], -1)
    save("copper", name, out[0], out[1], out[2], out[3], (2 * half, 2 * half), t)


def pot_out(a, s, r, S, R, y, big, mid, fine):
    """Finished: planished smooth, with bands of dents and a row of bosses on the shoulder."""
    at = lambda h: float(np.interp(h, y, S))
    sa, sb, edge = blows(a, s, r, S, R, .120, 500, .095, .014, 18)
    k = Look(mix(DEEP * (.88 + .24 * big)[..., None], DEEP * V(.62, .45, .40), edge * .5), .24 + .04 * mid + .04 * edge, 1 + 0 * s, sa, sb)
    for lo, hi in ((.44, .62), (2.36, 2.66), (2.80, 2.93)):
        on = smooth(at(lo) - .004, at(lo) + .004, s) * (1 - smooth(at(hi) - .004, at(hi) + .004, s))
        k.lay(on, FRESH, .23, 1, .10)
        for h, e in ((lo, 1), (hi, -1)):
            q = at(h) + e * .024
            k.dents(*row(a, s, r, q, float(np.interp(q, S, R)), .042, .015), DARK, .6)
    q = (at(2.36) + at(2.66)) / 2
    Rq = float(np.interp(q, S, R))
    n = 40
    x = (np.mod(a / TAU * n, 1) - .5) / n * TAU * r
    k.dents(*dent(x, s - q, .058, -.55))
    for i in range(10):
        b = TAU * i / 10
        k.dents(*dent(x - .076 * math.sin(b), s - q - .076 * math.cos(b), .010), DARK)
    m = 64                                                # standing triangles above the foot
    x = (np.mod(a / TAU * m, 1) - .5) / m * TAU * r
    for i, j_ in enumerate((3, 2, 1)):
        for j in range(j_):
            k.dents(*dent(x - (j - (j_ - 1) / 2) * .030, s - at(.44) - .062 - i * .030, .011), DARK)
    return k


def pot_in(a, s, r, S, R, y, big, mid, fine):
    """Tinned by wiping: pale, soft, the blows show through, and a breath of copper near the edges."""
    sa, sb, edge = blows(a, s, r, S, R, .115, 600, .090, .014)
    c = mix(TIN * .21, V(.16, .153, .144), smooth(.35, .85, mid) * .6)
    c = mix(c, V(.27, .185, .145), smooth(.80, .95, .6 * big + .4 * mid) * .25)
    return Look(c, .33 + .05 * mid + .02 * fine, 1 + 0 * s, sa, sb)


def roll(t, name, look, w, seed):
    p = curve(POT_OUT, 4)
    S, R = arc(p), p[:, 0]
    px = TAU * ROLL / w
    h = 16 * int(round(S[-1] / px / 16))
    big, mid, fine = clouds(h, w, px, seed, True)
    a = (np.arange(w) + .5) / w * TAU
    v = (np.arange(h) + .5) * S[-1] / h
    out = [np.empty((h, w, 3), np.float32), np.empty((h, w), np.float32), np.empty((h, w), np.float32), np.empty((h, w, 2), np.float32)]
    for i in range(0, h, 256):
        j = slice(i, i + 256)
        A, s = np.meshgrid(a, v[j])
        k = look(A, s, np.interp(s, S, R), S, R, p[:, 1], big[j], mid[j], fine[j])
        out[0][j], out[1][j], out[2][j], out[3][j] = k.c, k.rough, k.metal, np.stack([k.sa, k.sb], -1)
    save("copper", name, out[0], out[1], out[2], out[3], (TAU * ROLL, float(S[-1])), t)


def ember(t, n=768, size=1.0):
    """Charcoal under ash, with the glow only in the gaps."""
    rng = np.random.default_rng(9)
    from scipy.spatial import cKDTree
    q = rng.uniform(0, size, (420, 2))
    q = np.concatenate([q + [i * size, j * size] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    X, Y = np.meshgrid((np.arange(n) + .5) / n * size, (np.arange(n) + .5) / n * size)
    d, i = cKDTree(q).query(np.stack([X, Y], -1), k=2)
    gap = 1 - smooth(.002, .012, d[..., 1] - d[..., 0])
    mid = np.clip(wide(n, n, size / n, .4, .02, 1.2, 77, wrap=True) * .25 + .5, 0, 1)
    hot = gap * smooth(.46, .92, mid) ** 1.5
    h = -np.minimum(d[..., 0], .03) ** 2 * 6
    c = mix(V(.018, .014, .013), V(.17, .155, .145), smooth(.62, .30, mid) * .85)
    save("copper", "ember", c, .85, 0, Area(n, n, size / n).relief(h.astype(np.float32), True), (size, size), t, glow=(hot, V(4.85, .637, .053)))


def greats(t):
    disc(t, "dishin", DISH, dish_in, 3072, 701)
    disc(t, "dishout", DISH, hide, 1536, 711, 720, .62, .100)
    disc(t, "bowlin", BOWL, bowl_in, 3072, 731)
    disc(t, "bowlout", BOWL, hide, 2048, 741, 750, .95, .115)
    roll(t, "pot", pot_out, 4096, 761)
    roll(t, "tin", pot_in, 2048, 771)
    ember(t)
    flat("copper", "wire", (.955, .60, .46), t, rough=.28, metal=1)
    flat("copper", "isle", (.040, .032, .029), t, rough=.20)
    flat("copper", "felt", (.020, .016, .016), t, rough=.80)
    flat("copper", "ash", (.115, .105, .100), t, rough=.95)
    flat("copper", "coal", (.030, .025, .024), t, rough=.88)


if __name__ == "__main__":
    import sys
    from paint import see
    t = {}
    greats(t)
    for n in sys.argv[2:]:
        see("copper", n, 900).save(f"{sys.argv[1]}/{n}.jpg", quality=88)
