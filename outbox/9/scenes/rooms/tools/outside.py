import math

import numpy as np
from scipy.ndimage import map_coordinates

from form import BELLS, PLAN, Form
from solid import Outline, Parts, box, curve, faces, normals, soft, tube, turned
from core import skin
from tiles import common

OUT = BELLS / "shapes/outside"
CUTS = {"copper": [], "bronze": [90, 270], "brass": [k * 30 for k in range(12)], "thread": [k * 45 for k in range(8)], "iron": [], "bidri": [k * 45 for k in range(8)], "silver": [k * 90 for k in range(4)], "gold": [k * 15 for k in range(24)]}


def noise(n, beta, seed, lo=1, hi=None):
    rng = np.random.default_rng(seed)
    f = np.hypot(np.fft.fftfreq(n)[:, None] * n, np.fft.rfftfreq(n)[None] * n)
    s = np.where((f >= lo) & (f <= (hi or n / 2)), 1 / np.maximum(f, 1) ** beta, 0)
    g = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((n, n))) * s, (n, n))
    return (g - g.mean()) / g.std()


def clouds(q, deep=-46.0):
    r = np.r_[np.linspace(45, 90, 6, endpoint=False), np.geomspace(90, 15000, 230)]
    a = np.linspace(0, 2 * np.pi, 901)
    R, A = np.meshgrid(r, a, indexing="ij")
    X, Z = R * np.sin(A), -R * np.cos(A)
    N = 1024
    h = np.zeros_like(X)
    pick = lambda size, seed, beta=.9: map_coordinates(noise(N, beta, seed, 5, 40), [(Z / size * 24) % N, (X / size * 24) % N], order=1, mode="wrap")
    puff = lambda size, seed: np.minimum(np.abs(pick(size, seed)), 2.2) ** .8 - .8
    tower = np.clip((pick(4200, 11, 1.4) - .25) / 1.4, 0, 1.2) * np.clip((R - 500) / 900, 0, 1)
    for size, amp, seed, lift in ((2300, 22, 1, 70), (900, 20, 2, 44), (380, 13, 3, 24), (160, 7, 4, 9), (70, 3, 5, 2.5)):
        fade = np.clip(size / (R * 2 * np.pi / 900 * 3), 0, 1)
        h += (amp + lift * tower) * puff(size, seed) * fade
    P = np.stack([X, deep + h - 34 - np.maximum(R - 5000, 0) * .0060, Z], -1)
    q.add("clouds", "clouds", P, normals(P), np.stack([A * 100, R], -1), faces(*P.shape[:2]), out=np.array([0, 1, 0]))


def neighbour(q, me, fine=1):
    F = Form(me)
    O = Outline(F, CUTS[me], 144)
    y = np.linspace(F.lip, F.lip + F.high, 40)
    O.sweep(q, f"{me}-out", f"{me}-out", np.stack([F.r_out(y), y], 1))
    O.sweep(q, f"{me}-in", f"{me}-in", np.stack([np.maximum(F.r_out(y) - F.thick(y), .02), y], 1), inward=True)
    r0 = float(F.rin[0])
    O.sweep(q, f"{me}-out", f"{me}-out", [(r0, F.lip), (r0 + .1, F.lip - .05), (F.R - .05, F.lip - .05), (F.R, F.lip)])
    for h, w in ((.03, .035), (.24, .05), (.62, .035), (1.15, .06), (1.9, .035)):
        O.sweep(q, f"{me}-out", f"{me}-out", curve([(float(F.r_out(F.lip + h)) - .01, F.lip + h - w), (float(F.r_out(F.lip + h)) + w * .9, F.lip + h), (float(F.r_out(F.lip + h)) - .01, F.lip + h + w)], 4))
    O.plate(q, f"{me}-floor", f"{me}-floor", F.floor_r, 0.0, rings=3)
    R = F.floor_r
    O.sweep(q, f"{me}-out", f"{me}-out", curve([(R, 0), (R + .02, -.2), (R - .5, -.45), (R * .72, -.8), (R * .35, -1.02), (.02, -1.1)], 3))
    O.sweep(q, f"{me}-rail", f"{me}-out", [(R - .2, .92), (R - .16, .97), (R - .24, .97), (R - .28, .92)])
    from solid import around
    for p in around(O, 10.6, 1.05):
        turned(q, f"{me}-lights", "farflame", [(0, .03), (.012, .045), (.007, .07), (0, .09)], (p[0], 0, p[2]), 6)
    P = O.line(R - .2)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    for t in np.arange(0, s[-1], .42):
        p = [np.interp(t, s, P[:, i]) for i in range(3)]
        turned(q, f"{me}-rail", f"{me}-out", [(.03, 0), (.016, .1), (.022, .5), (.016, .85), (.03, .95)], p, 8)
    turned(q, f"{me}-glow", "farglow", curve([(0, 6.3), (.5, 6.6), (.7, 7.3), (.5, 8.0), (0, 8.4)], 4), (F.c[0], 0, F.c[1]), 24)
    turned(q, f"{me}-rail", f"{me}-out", [(.05, 8.3), (.05, F.lip + F.high - .4)], (F.c[0], 0, F.c[1]), 12)
    for w in F.stands:
        turned(q, f"{me}-rail", f"{me}-out", soft([(.26, 0), (.25, .06), (.19, .14), (.17, .5), (.20, .88), (.25, .96), (.25, 1.02), (0, 1.02)]), (w["x"], 0, w["z"]), 16)


def round_(q):
    ang = np.radians(np.linspace(0, 360, 289))
    prof = lambda name, skin, pts, out=1: turned(q, name, skin, pts, (0, 0, 0), 288, outward=out > 0)
    prof("core", "core", [(26.3, -.2), (25.9, .1), (25.9, 7.2), (26.25, 7.5), (26.25, 7.9), (25.9, 8.2), (25.9, 14.0), (26.4, 14.4), (26.4, 15.3), (25.9, 15.6), (25.9, 40)])
    prof("core", "core", [(24.5, -14), (25.4, -9), (25.9, -1.4), (26.3, -1.1), (26.3, -.2)])
    prof("core", "core", [(25.9, 4.1), (26.45, 4.1), (26.45, 3.9), (26.5, 3.9), (26.5, 4.25), (25.9, 4.4)])
    prof("corewash", "corewash", [(26.0, 4.05), (26.4, 4.05)])
    for k in range(8):
        for d in (-14, -8, 8, 14):
            a = math.radians(22.5 + 45 * k + d)
            at = lambda r, y: (r * math.sin(a), y, -r * math.cos(a))
            tube(q, "corelamps", "coreiron", np.array([at(25.85, 2.14), at(26.10, 2.22), at(26.28, 2.22), at(26.30, 2.04)]), .014, 6)
            turned(q, "corelamps", "coreiron", [(0, 2.07), (.03, 2.06), (.11, 1.99), (.115, 1.97), (.09, 1.965)], at(26.30, 0), 16)
            turned(q, "corelamps", "corelamp", curve([(.05, 1.965), (.085, 1.89), (.075, 1.8), (.03, 1.75)], 3), at(26.30, 0), 16)
            turned(q, "corelamps", "coreiron", [(.05, 1.76), (.055, 1.745), (.02, 1.72), (0, 1.69)], at(26.30, 0), 12)
    for k in range(8):
        a = math.radians(k * 45)
        c = (28.75 * math.sin(a), -28.75 * math.cos(a))
        turned(q, "rounds", "way", soft([(0, 0), (2.28, 0), (2.3, -.03), (2.3, -.22), (2.0, -.34), (.4, -.5), (0, -.5)], .01), (c[0], 0, c[1]), 48)
    for d in PLAN["doors"]:
        if d["level"] == "mouth" and str(d["a"]).startswith("cross-") and d["b"] in CUTS:
            F = Form(d["b"])
            p, e = np.array(d["p"]), np.array(d["q"])
            u = (e - p) / np.linalg.norm(e - p)
            end = F.c - u * (F.floor_r * float(F.factor(math.radians(F.bearing(p) - F.az))) - .05)
            box(q, "rounds", "way", p, end, d["w"], .20, -.22, .02)
            n = np.array([-u[1], u[0]])
            for o in (-1, 1):
                a_, b_ = p + n * o * (d["w"] / 2 - .06), end + n * o * (d["w"] / 2 - .06)
                box(q, "rounds", "way", a_, b_, .06, .05, .93, .01)
                L = np.linalg.norm(b_ - a_)
                for t in np.arange(0, L + .01, .4):
                    g = a_ + (b_ - a_) / L * min(t, L)
                    turned(q, "rounds", "way", [(.022, 0), (.014, .1), (.014, .85), (.022, .94)], (g[0], 0, g[1]), 8)


if __name__ == "__main__":
    skin()
    if not any(OUT.glob("*.npz")):
        common()
        q = Parts()
        for me in CUTS:
            neighbour(q, me)
        round_(q)
        clouds(q)
        q.save(OUT)
