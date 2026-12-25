import math

import numpy as np

import outer
from outer import *

lv = lambda: outer.LEVEL
COPPER, BRASS, IRON, TIN, SHEET, FOIL, BRONZE, WOOD = range(8)
BAND = .64
TRADES = ("pots", "bells", "locks", "lamps", "wire", "foil", "tools", "scales", "toys")
S_ = W("market")


def loc(x, y, z, yaw=0.0, size=1.0, roll=0.0, pitch=0.0):
    a, b, c = (math.radians(v) for v in (yaw, roll, pitch))
    Y = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
    Z = np.array([[math.cos(b), -math.sin(b), 0], [math.sin(b), math.cos(b), 0], [0, 0, 1]])
    X = np.array([[1, 0, 0], [0, math.cos(c), -math.sin(c)], [0, math.sin(c), math.cos(c)]])
    return np.concatenate([Y @ X @ Z * size, [[x], [y], [z]]], 1)


class Stall:
    def __init__(self, i, M):
        self.c, self.i, self.M, self.n = f"stall-{i}", i, M[0], 0

    def world(self, at):
        if at is None:
            return self.M[None]
        q = np.asarray(at if np.ndim(at) == 3 else [at], float)
        return np.concatenate([self.M[:, :3] @ q[:, :, :3], self.M[:, :3] @ q[:, :, 3:] + self.M[:, 3:]], 2)

    def dye(self, band, make):
        rows = outer.R.rows.setdefault(self.c, {}).setdefault(S_, [])
        k = len(rows)
        self.n += 1
        make(f"{self.c}-{self.n}")
        for j, q in enumerate(rows[k:]):
            t = q[2]
            if np.ptp(t[..., 1]) > .62 and np.ptp(t[..., 0]) < np.ptp(t[..., 1]):
                t[:] = np.stack([t[..., 1], -t[..., 0]], -1)
            low, tall = t[..., 1].min(), max(float(np.ptp(t[..., 1])), 1e-6)
            t[..., 1] = (t[..., 1] - low) * min(1, .61 / tall) + band * BAND + .015
            t[..., 0] += (self.n * .731 + j * .377 + self.i * 1.13) % 5.12

    def lathe(self, band, rows, sides, at=None, dense=8, ang=55):
        rows = [(0 if a <= .0021 else a, b) for a, b in rows]
        self.dye(band, lambda n: turn(self.c, S_, rows, span(0, 360, sides + 1), n, dense, M=self.world(at), ang=ang))

    def rod(self, band, path, r, sides, at=None, closed=False, dense=6):
        self.dye(band, lambda n: pipe(self.c, S_, path, r, sides, n, dense, M=self.world(at), closed=closed))

    def block(self, band, c, half, at=None, sides=(1, 1, 1, 1, 1, 1), dense=10):
        self.dye(band, lambda n: box(self.c, S_, c, half, chart=n, dense=dense, M=self.world(at), sides=sides))

    def orb(self, band, r, n, m, c=(0, 0, 0), squash=1.0, at=None):
        P, T = ball(r, n, m, c, squash)
        self.dye(band, lambda name: outer.R.grid(self.c, S_, P, T, name, None, 8, True, None, 80, self.world(at)))

    def run(self, band, section, x0, x1, dense=12, caps=True):
        q = np.array(section, float)
        fine = [q[:1]]
        for a, b in zip(q[:-1], q[1:]):
            k = max(1, math.ceil(float(np.hypot(*(b - a))) / .60))
            fine.append(a + (b - a) * (np.arange(1, k + 1) / k)[:, None])
        f = np.concatenate(fine)
        s, i = length(f)[0], 0
        while i < len(f) - 1:
            j = max(i + 1, int(np.nonzero(s <= s[i] + .61)[0][-1]))
            p = f[i:j + 1]
            P = np.stack([np.stack([np.full(len(p), x), p[:, 1], p[:, 0]], -1) for x in (x0, x1)], 1)
            T = np.stack(np.broadcast_arrays(np.array([[x0, x1]]), length(p)[0][:, None]), -1)
            self.dye(band, lambda n: outer.R.grid(self.c, S_, P, T, n, None, dense, False, None, 30, self.world(None)))
            i = j
        if caps:
            m = np.concatenate([q, q[:1]]).mean(0)
            for s, x in ((-1, x0), (1, x1)):
                X = np.concatenate([[[x, m[1], m[0]]], np.stack([np.full(len(f), x), f[:, 1], f[:, 0]], -1)])
                k = np.arange(1, len(f))
                F_ = np.stack([0 * k, k, k + 1], 1)
                self.dye(band, lambda n: outer.R.add(self.c, S_, X, F_, X[:, [2, 1]], n, None, dense, M=self.world(None), flip=s > 0))


def counter(s, kind):
    top = [(.52, .97), (.53, 1.005), (.51, 1.04), (-.51, 1.04), (-.54, 1.015), (-.54, .985), (-.51, .96), (-.44, .93)]
    s.run(BRASS, top if lv() < 2 else [(.52, .96), (.52, 1.04), (-.53, 1.04), (-.53, .96)], -1.62, 1.62, 16)
    if kind == "sheet":
        s.run(SHEET, q3([(-.45, .93), (-.40, .86), (-.385, .60), (-.385, .20), (-.41, .12), (-.46, .07), (-.46, -.03)], [(-.45, .93), (-.385, .80), (-.385, .16), (-.46, .07), (-.46, -.03)], [(-.45, .95), (-.42, -.03)]), -1.5, 1.5, 16, caps=False)
        s.block(SHEET, (0, .45, .03), (1.5, .48, .42), sides=(1, 1, 0, 0, 0, 1))
        if lv() < 2:
            for x in (-1.46, -.74, 0, .74, 1.46):
                s.block(BRONZE, (x, .47, -.40), (.045, .41, .035), sides=(1, 1, 0, 0, 1, 0))
            if lv() == 0:
                s.lathe(BRASS, [(.022, 0), (.020, .010), (.010, .018), (.002, .020)], 6, [loc(x, y, -.434, pitch=-90) for x in (-1.46, -.74, 0, .74, 1.46) for y in (.16, .32, .48, .64, .80)])
    else:
        s.run(BRONZE, [(.30, .94), (-.36, .94), (-.38, .84), (.30, .84)], -1.42, 1.42, 10, caps=False)
        if lv() == 2:
            s.block(IRON, (0, .42, 0), (1.3, .45, .30), sides=(1, 1, 0, 0, 1, 1))
            return
        n = q3(13, 7, 3)
        t = span(0, 1, n)
        curl = np.stack([0 * t, .90 * (1 - t), -.34 - .13 * np.sin(2 * pi * t) + .06 * t], 1)
        for x in (-1.28, 0, 1.28):
            for g in (-1, 1):
                s.rod(IRON, curl * [1, 1, -g] + [x, 0, 0], np.interp(t, [0, .5, .9, 1], [.050, .034, .040, .062]), q3(7, 4, 3))
            s.rod(IRON, [(x, .46, -.36), (x, .40, 0), (x, .46, .36)], .024, q3(6, 4, 3))
        s.block(SHEET, (0, .24, 0), (1.40, .018, .33))


def awning(s, kind):
    n, m = q3(37, 17, 5), q3(13, 7, 3)
    u, v = span(-1, 1, n), span(0, 1, m)
    wide, lo, hi = 2.05, -1.18, 1.05
    rib = np.abs(np.sin((u + 1) * 2 * pi))
    ply = .022 * np.sin(u * 47 + 1.3 * s.i) + .014 * np.sin(u * 81 + s.i)
    Z = lo + (hi - lo) * v
    if kind == "lean":
        base = 3.02 - .50 * v
        sag = .10 * rib[None] * np.sin(pi * v)[:, None]
    elif kind == "barrel":
        base = 2.50 + .62 * np.sin(pi * np.clip(v, 0, 1)) ** .8
        sag = .05 * rib[None] * np.sin(pi * v)[:, None]
    else:
        base = 2.52 + .72 * (1 - np.abs(2 * v - 1))
        sag = .09 * rib[None] * np.abs(np.sin(2 * pi * v))[:, None]
    f = (.35 + .65 * np.abs(2 * v - 1))[:, None] * ply[None] * (lv() < 2)
    Y = base[:, None] - sag + f
    X = np.repeat(u[None] * wide, m, 0)
    P = np.stack([X, Y, np.repeat(Z[:, None], n, 1)], -1)
    run = length(np.stack([Z, base], 1))[0]
    move = s.i % 3 * 4.5 + 2.25 + .11 * (s.i // 3)
    T = np.stack(np.broadcast_arrays((u * wide * [1, -1, 1][s.i // 3])[None] + move, run[:, None] + .32), -1)
    for g in (False, True):
        outer.R.grid(s.c, W("cloth"), P - [0, .012 if g else 0, 0], T, f"{s.c}-cloth-{g}", None, 8, not g, None, 60, s.M[None])
    for nm, z, y, g in (("front", lo, base[0], 1), ("back", hi, base[-1], -1)):
        if lv() == 2 and nm == "back":
            continue
        k = q3(73, 33, 5)
        a = span(-1, 1, k)
        wave = .030 * np.sin(a * 58 + s.i) + .018 * np.sin(a * 31)
        drop = .20 + .075 * np.abs(np.sin(a * 5 * pi))
        ya = y + np.interp(a, u, f[0 if g > 0 else -1])
        rows = np.stack([np.stack([a * wide, ya - drop * q, np.full(k, z) - g * .012 + wave * q * (lv() < 2)], -1) for q in q3((0, .45, 1), (0, 1), (0, 1))])
        t = np.stack([np.stack([a * wide + move, .32 - drop * q], -1) for q in q3((0, .45, 1), (0, 1), (0, 1))])
        for b in (False, True):
            outer.R.grid(s.c, W("cloth"), rows + [0, 0, .010 if b else 0], t, f"{s.c}-fringe-{nm}-{b}", None, 8, b, None, 60, s.M[None])
    front, back = float(base[0]) - .045, float(base[-1]) - .045
    sides = q3(8, 5, 3)
    for x in (-1.78, 1.78):
        for z, y in ((-1.0, front), (.85, back)):
            s.rod(IRON if s.i % 2 else BRASS, [(x, -.05, z), (x, .10, z), (x, 1.2, z), (x, y, z)] if lv() < 2 else [(x, -.05, z), (x, y, z)], [.052, .036, .034, .030] if lv() < 2 else .035, sides)
            if lv() == 0:
                s.lathe(BRONZE, [(.10, -.02), (.10, .015), (.06, .035), (.045, .09)], 10, loc(x, 0, z))
        if lv() < 2:
            k = range(0, m, q3(2, 2, 1))
            s.rod(BRASS, [(x, float(base[j]) - .055, float(Z[j])) for j in k], .020, q3(6, 4, 3))
            for z, y, g in ((-1.0, front, 1), (.85, back, -1)):
                s.rod(IRON, [(x, y - .30, z), (x, y - .13, z + g * .12), (x, y - .03, z + g * .40)], .014, q3(5, 3, 3))
    for z, y in ((-1.0, front), (.85, back)):
        s.rod(BRASS, [(x, y, z) for x in q3((-2.0, 0, 2.0), (-2.0, 2.0), (-2.0, 2.0))], .022, q3(7, 4, 3))
    if kind != "lean" and lv() < 2:
        j = int(np.argmax(base))
        s.rod(BRASS, [(-2.0, float(base[j]) - .05, float(Z[j])), (2.0, float(base[j]) - .05, float(Z[j]))], .024, q3(7, 4, 3))
    return front


def rack(s, bars=(1.50, 1.92, 2.26)):
    if lv() == 2:
        return
    for x in (-1.45, 1.45):
        s.rod(IRON, [(x, 1.03, .36), (x, 2.36, .36)], .022, q3(7, 4, 3))
        if lv() == 0:
            s.orb(BRASS, .036, 8, 5, (x, 2.385, .36))
    for y in bars:
        s.rod(IRON, [(x, y, .36) for x in q3((-1.45, 0, 1.45), (-1.45, 1.45), (-1.45, 1.45))], .012, q3(6, 3, 3))


def hooks(xs, y, z=.335, size=1.0, wob=0.0):
    return [loc(x, y, z, yaw=wob * math.sin(7 * x + y), size=size) for x in xs]


POT = [(.05, 0), (.11, .012), (.165, .07), (.175, .12), (.15, .18), (.085, .225), (.075, .245), (.10, .275), (.112, .285), (.100, .283), (.066, .250)]
JAR = [(.075, 0), (.08, .02), (.125, .10), (.145, .22), (.12, .33), (.06, .39), (.055, .43), (.085, .46), (.078, .462), (.045, .43)]
BOWL = [(.05, 0), (.055, .015), (.12, .045), (.165, .10), (.175, .11), (.160, .106), (.10, .055), (.002, .03)]


def thin(p):
    return p if lv() == 0 else [p[j] for j in sorted({0, len(p) // 3, len(p) * 2 // 3, len(p) - 1})] if lv() == 1 else [p[0], p[len(p) // 2], p[-1]]


def pots(s):
    n = q3(18, 8, 4)
    s.lathe(COPPER, thin(POT), n, [loc(x, 1.04, z, 40 * x) for x, z in ((-1.32, -.22), (-.94, -.24), (-1.13, .10), (-.56, -.22), (-.75, .08))] + [loc(-1.13, 1.30, -.06, 20), loc(-.75, 1.30, -.08, 70)])
    s.lathe(TIN, thin(JAR), n, [loc(x, 1.04, .02 + .06 * math.sin(5 * x), size=k) for x, k in ((-.18, 1), (.16, .86), (.46, .72))])
    s.lathe(BRASS, thin(BOWL), n, [loc(.98, 1.04 + .034 * j, -.10, 30 * j, 1.35 - .05 * j) for j in range(q3(6, 4, 2))])
    if lv() < 2:
        pan = hooks((-1.2, -.72, -.25, .2, .68, 1.14), 1.90)
        s.lathe(COPPER, [(.002, .0), (.13, .0), (.155, .05), (.160, .052), (.135, .012), (.002, .010)] if lv() == 0 else [(.002, 0), (.13, 0), (.155, .05)], q3(18, 8, 3), [m @ np.vstack([loc(0, -.40, 0, pitch=-90), [0, 0, 0, 1]]) for m in pan])
        s.rod(IRON, [(0, -.25, -.02), (0, -.02, -.01), (0, .02, .02)], .011, q3(5, 3, 3), pan)
        s.lathe(BRASS, thin(BOWL), q3(14, 7, 3), [loc(x, 2.12, .30, pitch=-80, size=.72) for x in (-1.0, -.5, 0, .5, 1.0)])


COW = [(.095, 0), (.100, .010), (.088, .05), (.080, .13), (.062, .185), (.03, .205), (.002, .21)]
HAND = [(.085, 0), (.090, .010), (.064, .045), (.050, .10), (.042, .13), (.02, .145), (.016, .15), (.022, .19), (.016, .24), (.026, .27), (.002, .29)]


def bells(s):
    n = q3(16, 8, 4)
    flat = np.diag([1.0, 1, .62, 1])
    if lv() < 2:
        for y, k, m in ((1.50, .9, 11), (1.92, 1.25, 8), (2.26, 1.0, 10)):
            at_ = [loc(x, y - .235 * k, .36, yaw=8 * math.sin(9 * x), size=k) for x in span(-1.3, 1.3, m)]
            s.lathe((BRONZE, BRASS, IRON)[m % 3], thin(COW), n, [np.asarray(q) @ flat for q in at_])
            s.rod(IRON, [(-.03, .195, 0), (-.022, .245, 0), (.022, .245, 0), (.03, .195, 0)], .007, q3(4, 3, 3), at_)
            if lv() == 0:
                s.orb(IRON, .022, 6, 4, (0, .004, 0), at=at_)
    s.lathe(BRASS, thin(HAND), n, [loc(x, 1.04, z, size=k) for x, z, k in ((-1.3, -.25, 1.25), (-1.05, -.05, 1.0), (-.84, -.26, .85), (-.64, -.05, .75), (.72, -.25, .8), (.92, -.04, 1.0), (1.18, -.24, 1.35))])
    s.lathe(BRONZE, [(.21, 0), (.235, .015), (.19, .10), (.165, .24), (.14, .34), (.07, .39), (.05, .40), (.045, .45), (.002, .47)] if lv() < 2 else [(.23, 0), (.15, .32), (.002, .47)], q3(24, 10, 5), loc(.05, 1.04, -.04))


def padlock(s, at_, band=IRON):
    s.block(band, (0, -.14, 0), (.085, .075, .032), at_)
    t = span(0, pi, q3(8, 5, 3))
    s.rod(TIN, [(-.055, -.08, 0)] + [(-.055 * math.cos(a), -.01 + .05 * math.sin(a), 0) for a in t] + [(.055, -.08, 0)], .013, q3(6, 4, 3), at_)
    if lv() == 0:
        s.lathe(BRASS, [(.030, 0), (.028, .008), (.012, .010), (.002, .004)], 10, [np.asarray(m) @ np.vstack([loc(0, -.14, -.031, pitch=-90), [0, 0, 0, 1]]) for m in at_])


def locks(s):
    if lv() < 2:
        padlock(s, hooks(span(-1.25, 1.25, 9), 1.44, .34, .95, 10), IRON)
        padlock(s, hooks(span(-1.2, 1.2, 7), 1.86, .34, 1.35, 8), BRASS)
        t = span(0, 2 * pi, q3(12, 7, 5))[:-1]
        keys = hooks(span(-1.3, 1.3, 14), 2.17, .34, 1, 25)
        s.rod(IRON, [(.034 * math.sin(a), .034 * math.cos(a), 0) for a in t], .008, q3(5, 3, 3), keys, closed=True)
        s.rod(IRON, [(0, -.03, 0), (0, -.22, 0)], .009, q3(5, 3, 3), keys)
        s.block(IRON, (.026, -.195, 0), (.022, .022, .005), keys)
    big = [loc(-.95, 1.27, -.12, 12, 1.9), loc(-.30, 1.24, -.18, -8, 1.55)]
    padlock(s, big, BRONZE)
    s.block(SHEET, (.75, 1.14, -.05), (.34, .10, .22))
    s.block(IRON, (.75, 1.255, -.05), (.35, .018, .23))
    if lv() < 2:
        s.block(BRASS, (.75, 1.19, -.285), (.05, .06, .012))
        s.rod(BRASS, [(.42, 1.15, -.28), (.42, 1.19, -.32), (.50, 1.19, -.32), (.50, 1.15, -.28)], .010, q3(5, 3, 3))
        padlock(s, [loc(x, 1.11, -.30 + .1 * (j % 2), 25 * j, .8, pitch=0) for j, x in enumerate((-.02, .16))], BRASS)


def lamps(s):
    n = q3(16, 8, 4)
    base = [(.105, 0), (.11, .012), (.10, .05), (.06, .075), (.05, .10)]
    hood = [(.06, .30), (.095, .29), (.10, .30), (.06, .35), (.045, .40), (.02, .42), (.002, .425)]
    stand = [loc(x, 1.04, z, 30 * x, k) for x, z, k in ((-1.25, -.15, 1.1), (-.85, -.05, .85), (-.45, -.18, 1.0), (.10, -.10, 1.3), (.62, -.16, .9), (1.02, -.05, 1.1))]
    hung = [loc(x, y - .50 * k, .34, size=k) for y, k, xs in ((2.26, .85, (-1.1, -.55, 0, .55, 1.1)),) for x in xs] if lv() < 2 else []
    all_ = stand + hung
    s.lathe(BRASS, thin(base), n, all_)
    s.lathe(BRASS, thin(hood), n, all_)
    P, T = ball(.066, *q3((12, 7), (7, 4), (4, 3)), (0, .195, 0), 1.45)
    outer.R.grid(s.c, W("globe"), P, T, f"{s.c}-glass", None, 4, True, None, 80, s.world(np.array(all_)[[3, 6, 8, 10]] if lv() < 2 else np.array(all_)[[3]]))
    dim = [q for j, q in enumerate(all_) if j not in (3, 6, 8, 10)] if lv() < 2 else stand[:3]
    s.orb(TIN, .066, *q3((12, 7), (7, 4), (4, 3)), (0, .195, 0), 1.45, at=dim)
    if lv() < 2:
        for g in (-1, 1):
            s.rod(IRON, [(g * .085, .03, 0), (g * .115, .12, 0), (g * .105, .26, 0), (g * .075, .31, 0)], .008, q3(5, 3, 3), all_)
        s.rod(IRON, [(-.085, .30, 0), (-.07, .44, 0), (0, .50, 0), (.07, .44, 0), (.085, .30, 0)], .006, q3(4, 3, 3), all_)


def ringed(r, n):
    return [(r * math.sin(a), 0, r * math.cos(a)) for a in span(0, 2 * pi, n + 1)[:-1]]


def wire(s):
    n = q3(20, 10, 5)
    for band, x, z, r, k in ((COPPER, -1.18, -.06, .20, 6), (BRASS, -.66, -.10, .17, 8), (IRON, .98, -.04, .24, 5)):
        for j in range(q3(k, k // 2, 1)):
            t = q3(1, 2, k)
            s.rod(band, ringed(r + .012 * math.sin(3.1 * j), n), .024 * (1 if lv() == 0 else min(t, 2.2)), q3(6, 4, 3), loc(x + .006 * math.sin(5 * j), 1.064 + .042 * j * t, z), closed=True)
    spool = [(.10, 0), (.10, .018), (.055, .022), (.075, .05), (.078, .14), (.055, .172), (.10, .176), (.10, .194), (.002, .195)]
    s.lathe(FOIL, thin(spool), q3(16, 8, 4), [loc(x, 1.04 + y, z) for x, y, z in ((-.20, 0, -.2), (.04, 0, -.2), (.28, 0, -.2), (-.08, .196, -.2), (.16, .196, -.2), (-.18, 0, .06), (.10, 0, .06), (.36, 0, .06))])
    if lv() < 2:
        for j, (x, r, b) in enumerate(((-1.12, .17, BRASS), (-.66, .20, COPPER), (-.16, .15, TIN), (.30, .20, IRON), (.78, .16, COPPER), (1.18, .18, BRASS))):
            for i in range(q3(4, 2, 1)):
                s.rod(b, ringed(r - .010 * i, n), .011 * q3(1, 1.6, 2), q3(5, 3, 3), loc(x, 2.24 - r, .325 - .014 * i, roll=3 * i, pitch=88), closed=True)


def foil(s):
    n = q3(14, 7, 4)
    roll = [(.002, -.005), (.052, 0), (.055, .006), (.055, .554), (.052, .56), (.002, .565)]
    ways = [loc(-1.42 + .0, 1.095 + .098 * r, -.28 + .112 * c + .056 * r, yaw=90, pitch=90) for r in range(3) for c in range(4 - r)]
    s.lathe(FOIL, roll if lv() < 2 else roll[1::3], n, ways[::q3(1, 1, 3)])
    s.lathe(COPPER, roll if lv() < 2 else roll[1::3], n, [loc(.86, 1.095 + .098 * r, -.24 + .112 * c + .056 * r, yaw=90, pitch=90) for r in range(2) for c in range(3 - r)])
    for j in range(q3(7, 3, 1)):
        s.block((FOIL, TIN, COPPER)[j % 3], (0, .006, 0), (.21, .005, .17), loc(-.36 + .012 * math.sin(4 * j), 1.04 + .013 * j, -.08, 5 * math.sin(3 * j) + 8))
    s.lathe(WOOD, [(.14, 0), (.15, .02), (.15, .16), (.13, .18), (.002, .182)], q3(18, 9, 5), loc(.32, 1.04, -.08))
    s.lathe(BRONZE, [(.05, 0), (.058, .01), (.058, .07), (.045, .085), (.015, .09), (.014, .24), (.002, .245)], q3(12, 7, 4), loc(.32, 1.222, -.08, roll=0))
    if lv() < 2:
        k = q3(13, 6, 3)
        t = span(0, 1, k)
        for j, x in enumerate(span(-1.28, 1.28, 12)):
            long, w = .30 + .10 * math.sin(3.7 * j), .042
            a = t * (4.2 + math.sin(j)) + j
            c = np.stack([x + .012 * np.sin(a), 2.25 - long * t, .33 + .014 * np.cos(a)], 1)
            e = np.stack([w * np.cos(a * .8), 0 * a, w * np.sin(a * .8)], 1)
            P = np.stack([c - e, c + e], 1)
            T = np.stack(np.broadcast_arrays(np.array([[0, 2 * w]]), (long * t)[:, None]), -1)
            nrm = unit(np.cross(e, np.gradient(c, axis=0))) * .0025
            for g in (1, -1):
                s.dye((FOIL, COPPER, TIN)[j % 3], lambda m: outer.R.grid(s.c, S_, P + g * nrm[:, None], T, m, None, 8, g < 0, None, 60, s.world(None)))


def tools(s):
    n = q3(10, 6, 3)
    handle = [(.012, 0), (.018, .02), (.015, .12), (.012, .30), (.002, .31)]

    def hammer(at_, w=.075):
        s.lathe(WOOD, handle, n, at_)
        s.block(IRON, (0, .305, 0), (w, .024, .024), at_)
        if lv() == 0:
            s.block(IRON, (w + .012, .305, 0), (.014, .030, .030), at_)
    s.block(WOOD, (-.98, 1.115, -.06), (.24, .075, .20))
    s.run_ = None
    s.block(IRON, (-.98, 1.225, -.06), (.13, .035, .09))
    s.block(IRON, (-.98, 1.285, -.06), (.075, .030, .055))
    s.block(IRON, (-.98, 1.345, -.06), (.17, .034, .080))
    s.lathe(IRON, [(.034, 0), (.026, .08), (.012, .16), (.002, .185)], n, loc(-.81, 1.345, -.06, roll=-90))
    hammer([loc(-.45, 1.066, -.22, yaw=20, pitch=-90), loc(-.22, 1.066, -.20, yaw=8, pitch=-90), loc(.02, 1.066, -.22, yaw=-6, pitch=-90)], .085)
    for j, x in enumerate((.34, .44, .53, .61, .68)):
        s.rod(TIN if j % 2 else IRON, [(x, 1.052, -.30), (x + .03, 1.052, .06)], q3([.006, .012], [.006, .012], .010), q3(6, 4, 3))
    s.lathe(BRASS, [(.13, 0), (.14, .02), (.14, .24), (.13, .25), (.12, .24), (.12, .03), (.002, .02)] if lv() < 2 else [(.14, 0), (.14, .25)], q3(16, 8, 5), loc(1.12, 1.04, -.08))
    for j in range(q3(7, 4, 0)):
        a = j * 2.4
        s.rod((WOOD, IRON, TIN)[j % 3], [(1.12 + .05 * math.sin(a), 1.07, -.08 + .05 * math.cos(a)), (1.12 + .11 * math.sin(a), 1.44 + .05 * math.sin(3 * j), -.08 + .10 * math.cos(a))], .011, q3(6, 4, 3))
    if lv() < 2:
        hammer([m @ np.vstack([loc(0, -.30, 0, roll=0), [0, 0, 0, 1]]) for m in hooks(span(-1.25, -.05, 6), 2.24, .33)], .07)
        for x in (.22, .52, .82, 1.12):
            for g in (-1, 1):
                s.rod(IRON, [(x + g * .045, 1.70, .33), (x + g * .040, 1.90, .33), (x - g * .018, 2.10, .33 + g * .008), (x - g * .034, 2.18, .33), (x - g * .006, 2.26, .33)], [.007, .009, .013, .011, .008], q3(6, 4, 3))
        t = span(0, pi, q3(9, 5, 3))
        for x in (-1.1, -.6, -.1, .4, .9):
            s.rod(TIN, [(x - .10, 1.62, .33), (x + .10, 1.62, .33)], .010, q3(5, 3, 3))
            s.rod(WOOD, [(x + .10 + .03 * math.sin(a), 1.62 - .05 * (1 - math.cos(a)), .33) for a in t], .012, q3(5, 3, 3))


def scales(s):
    n = q3(18, 9, 4)

    def pair(x, y, k, z):
        at_ = loc(x, y, z, size=k)
        s.lathe(BRASS, [(.17, 0), (.175, .02), (.12, .045), (.035, .07), (.022, .12), (.026, .40), (.018, .80), (.034, .83), (.002, .87)] if lv() < 2 else [(.17, 0), (.02, .1), (.02, .87)], n, at_)
        s.rod(BRASS, [(-.44, .775, 0), (-.22, .80, 0), (0, .815, 0), (.22, .83, 0), (.44, .845, 0)], [.008, .013, .020, .013, .008], q3(7, 4, 3), at_)
        for x_, y_ in ((-.44, .775), (.44, .845)):
            s.lathe(BRASS, thin([(.002, 0), (.07, .012), (.135, .05), (.142, .056), (.132, .054), (.07, .020), (.002, .008)]), n, np.asarray(at_) @ np.vstack([loc(x_, y_ - .56, 0), [0, 0, 0, 1]]))
            if lv() < 2:
                for a in (0, 2.094, 4.189):
                    s.rod(TIN, [(x_, y_, 0), (x_ + .134 * math.sin(a), y_ - .507, .134 * math.cos(a))], .0045, 3, at_)
    pair(-.72, 1.04, 1.0, -.08)
    weight = [(.05, 0), (.052, .008), (.052, .075), (.045, .085), (.016, .092), (.014, .105), (.024, .118), (.018, .13), (.002, .134)]
    s.lathe(BRASS, thin(weight), q3(14, 7, 4), [loc(.02 + .155 * j, 1.04, -.28, size=1.45 - .16 * j) for j in range(6)])
    s.lathe(IRON, thin(weight), q3(12, 6, 4), [loc(.30 + .28 * j, 1.04, .08, size=1.9 - .15 * j) for j in range(4)])
    if lv() < 2:
        for x, k in ((-.95, .50), (0, .62), (.95, .50)):
            at_ = loc(x, 2.26 - .10, .34, size=k)
            s.rod(IRON, [(0, .15, 0), (0, 0, 0)], .010, q3(5, 3, 3), at_)
            s.rod(BRASS, [(-.40, -.02, 0), (0, 0, 0), (.40, -.02, 0)], [.008, .016, .008], q3(6, 4, 3), at_)
            for g in (-.40, .40):
                s.lathe(COPPER, [(.002, 0), (.11, .02), (.14, .055)], q3(14, 7, 4), np.asarray(at_) @ np.vstack([loc(g, -.58, 0), [0, 0, 0, 1]]))
                s.lathe(COPPER, [(.14, .056), (.10, .028), (.002, .010)], q3(14, 7, 4), np.asarray(at_) @ np.vstack([loc(g, -.58, 0), [0, 0, 0, 1]]))
                for a in (0, 2.094, 4.189):
                    s.rod(TIN, [(g, -.02, 0), (g + .135 * math.sin(a), -.525, .135 * math.cos(a))], .006, 3, at_)


def toys(s):
    n = q3(16, 9, 4)
    s.rod(WOOD, [(-1.35, 1.27, -.14), (-.35, 1.27, -.14)], .035, q3(8, 5, 3))
    for x in (-1.30, -.40):
        s.rod(WOOD, [(x, 1.04, -.14), (x, 1.27, -.14)], .022, q3(6, 4, 3))
    for j, x in enumerate(span(-1.22, -.48, q3(13, 6, 3))):
        s.rod((TIN, BRASS, TIN, COPPER)[j % 4], ringed(.062 + .005 * (j % 3), n), .010, q3(6, 4, 3), loc(x, 1.262, -.14, yaw=90, pitch=90, roll=4 * math.sin(j)), closed=True)
    if lv() == 0:
        t = span(0, 2 * pi, 13)[:-1]
        s.orb(BRASS, .011, 5, 3, at=[loc(x, 1.262 + .078 * math.cos(a), -.14 + .078 * math.sin(a)) for x in span(-1.22, -.48, 13)[::3] for a in t])
    bird = [loc(-.02, 1.14, -.12, -20, 1.0), loc(.36, 1.14, -.02, 15, .82)]
    s.orb(BRASS, .085, *q3((12, 7), (7, 5), (5, 3)), (0, .05, 0), .78, at=[np.asarray(m) @ np.diag([1.45, 1, 1, 1]) for m in bird])
    s.orb(BRASS, .042, *q3((10, 6), (6, 4), (4, 3)), (.12, .135, 0), at=bird)
    s.rod(BRASS, [(.07, .08, 0), (.115, .13, 0)], [.045, .030], q3(8, 5, 3), bird)
    s.rod(COPPER, [(.155, .135, 0), (.200, .122, 0)], [.014, .003], q3(6, 4, 3), bird)
    s.rod(COPPER, [(-.09, .06, 0), (-.17, .10, 0), (-.22, .15, 0)], [.040, .026, .010], q3(7, 4, 3), bird)
    wheel = [np.asarray(m) @ np.vstack([loc(x, -.035, z, pitch=90), [0, 0, 0, 1]]) for m in bird for x in (-.075, .075) for z in (-.062, .050)]
    s.lathe(COPPER, [(.002, 0), (.046, 0), (.048, .012), (.002, .012)], q3(14, 7, 5), wheel)
    s.block(WOOD, (0, -.022, 0), (.115, .010, .046), bird)
    top = [(.002, 0), (.010, .02), (.055, .065), (.062, .085), (.050, .10), (.012, .108), (.009, .16), (.002, .165)]
    s.lathe(WOOD, thin(top), q3(12, 7, 4), [loc(x, 1.045, z, roll=62, yaw=50 * j) for j, (x, z) in enumerate(((.66, -.26), (.84, -.10), (.70, .06)))])
    s.lathe(COPPER, thin(top), q3(12, 7, 4), [loc(x, 1.045, z, roll=62, yaw=50 * j + 25) for j, (x, z) in enumerate(((1.02, -.27), (1.18, -.06), (1.0, .08)))])
    if lv() < 2:
        for y, k in ((1.92, 1.0), (2.26, .85)):
            for j, x in enumerate(span(-1.25, 1.25, 11)):
                s.rod((TIN, BRASS, COPPER)[(j + int(y * 10)) % 3], ringed(.085 * k, n), .009, q3(5, 3, 3), loc(x, y - .080 * k, .342, pitch=86, roll=6 * math.sin(j)), closed=True)


WARES = dict(pots=pots, bells=bells, locks=locks, lamps=lamps, wire=wire, foil=foil, tools=tools, scales=scales, toys=toys)


def street(lights):
    for i, (x, z) in enumerate(PLAN["stalls"]):
        u = np.array([x, 0, z]) / math.hypot(x, z)
        s = Stall(i, orient([[x, LIP, z]], u[None]))
        counter(s, ("sheet", "cast", "sheet")[i % 3] if i != 5 else "cast")
        front = awning(s, ("lean", "barrel", "ridge")[(i * 2 + i // 3) % 3])
        if TRADES[i] != "tools" or lv() < 2:
            rack(s)
        WARES[TRADES[i]](s)
        g = loc(.0, front - .22, -.60)
        b, T = ball(.11, *q3((12, 8), (7, 5), (4, 3)))
        outer.R.grid(s.c, W("globe"), b, T, f"{s.c}-lamp", None, 6, True, None, 80, s.world(g))
        s.lathe(BRASS, [(.10, .055), (.115, .07), (.05, .125), (.012, .14), (.010, .26)] if lv() < 2 else [(.11, .06), (.002, .14)], q3(12, 7, 4), g)
        if lv() < 2:
            s.rod(BRASS, [(0, front + .02, -1.0), (0, front + .03, -.80), (0, front + .02, -.60)], .010, q3(5, 3, 3))
        if lv() == 1:
            lights.append(dict(kind="stall", at=s.world(g)[0, :, 3].tolist(), size=.11))
