import json
import math
import sys
import time

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

import paint
from form import BELLS, Form
from paint import Area, V, mix, smooth, srgb
from thread_wall import spiral
from web import ROOMS
from yarn import Yarn

ME, SIZE, PIX, PAD, ROWS = "thread", 12.5, 4096, 48, 512
F = Form(ME, thin=.17, bow=0.0)
R0, R1 = 1.12, .955 * F.floor_r
TMP = BELLS / "skins" / ME / "floor-parts"


def arm(turn, r0=R0, r1=11.35, sweep=215, n=2400):
    r = np.linspace(r1, r0, n)
    a = math.radians(turn) - math.radians(sweep) * ((r1 - r) / (r1 - r0)) ** 1.55
    return np.stack([r * np.sin(a), r * np.cos(a)], 1)


def beside(P, off):
    d = np.gradient(P, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    return P + np.stack([-d[:, 1], d[:, 0]], 1) * np.asarray(off)[:, None]


def strokes():
    q = np.random.default_rng(7300)
    wax, brass, finger, dent, husk, crack = [], [], [], [], [], []

    def run(P, r, front, z=0.0):
        far = np.hypot(P[:, 0], P[:, 1])
        r, z = np.broadcast_to(r, len(P)).astype(float), np.broadcast_to(z, len(P)).astype(float)
        k = int(np.argmax(far < front)) if (far < front).any() else len(P)
        if len(P) < 9:
            k = 0 if far[0] < front else len(P)
        if k > 3:
            wax.append((P[:k + 6], r[:k + 6], z[:k + 6]))
        if k < len(P) - 3:
            brass.append((P[k:], r[k:] * 1.03, z[k:]))

    A = arm(0)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]
    t = np.linspace(0, s[-1], 4200)
    A = np.stack([np.interp(t, s, A[:, i]) for i in (0, 1)], 1)
    thin = np.interp(t, [0, t[-1]], [1.0, .62])
    p = 2 * np.pi * t / 1.18
    for j in range(3):
        run(beside(A, .118 * thin * np.sin(p + 2 * np.pi * j / 3)), .0445 * thin, (8.3, 6.9, 9.4)[j], .016 * np.sin(2 * (p + 2 * np.pi * j / 3)))
    for x in np.arange(.5, t[-1] - .2, .59):
        i = int(np.searchsorted(t, x))
        for e in (-1, 1):
            c = beside(A, np.full(len(A), e * .215 * thin[i]))[i]
            run(np.stack([c - [.004, 0], c - [.001, 0], c + [.001, 0], c + [.003, .001], c + [.004, .002]]), .026 * thin[i], 8.6)
    B = arm(45, r0=1.15)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(B, axis=0), axis=1))]
    t = np.linspace(0, s[-1], 4200)
    B = np.stack([np.interp(t, s, B[:, i]) for i in (0, 1)], 1)
    thin = np.interp(t, [0, t[-1]], [1.0, .55])
    run(beside(B, .20 * thin * np.sin(2 * np.pi * t / 1.52)), .031 * thin, 7.2)
    k = 0
    for x in np.arange(.38, t[-1] - .3, .76):
        i = int(np.searchsorted(t, x))
        w, side = thin[i], 1 if k % 2 else -1
        c = beside(B, np.full(len(B), -.052 * side * w))[i]
        d = B[min(i + 1, len(B) - 1)] - B[i - 1]
        run(spiral(c, .012, .178 * w, 3.1, math.atan2(d[1], d[0]) + math.pi / 2 * side, -side, 90), .0225 * w, 6.4 + 1.8 * q.random())
        k += 1
    for turn in (22.5, 67.5):
        P = arm(turn, r0=2.0, r1=11.2)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        w = .10 * np.sin(2 * np.pi * s / 2.6) + .03 * np.sin(2 * np.pi * s / .9 + turn)
        size = np.interp(np.hypot(P[:, 0], P[:, 1]), [2, 11], [.45, 1])
        for j in range(4):
            finger.append((beside(P, ((j - 1.5) * .034 + w) * size), .0155 * size))
        for x in np.arange(.4, s[-1] - .3, 1.3):
            i = min(len(s) - 1, int(np.searchsorted(s, x + .65)))
            for g in range(5):
                dent.append((beside(P, np.full(len(P), -(w[i] + (.20 if g % 2 else .165) * np.sign(w[i] + 1e-9)) * size[i]))[min(len(P) - 1, max(0, i + (g - 2) * 14))], .021 * size[i], q.uniform(0, 3.1)))
    b = np.radians(np.arange(0, 90, 90 / 34))
    for i, v in enumerate(b):
        r = R1 * float(F.factor((v - math.radians(F.az)) % (2 * np.pi)))
        dent.append((np.array([r * math.sin(v), r * math.cos(v)]), .034 if i % 2 else .022, v))
    for i in range(2600):
        c, a, l = q.uniform(0, SIZE, 2), q.uniform(0, np.pi), q.uniform(.006, .017)
        e = np.array([math.cos(a), math.sin(a)]) * l
        husk.append((np.stack([c - e, c - e * .3 + e[::-1] * [-.06, .06], c + e * .3 + e[::-1] * [-.06, .06], c + e]), q.uniform(.0030, .0052)))
    for i in range(46):
        far, a = q.uniform(6.5, 12.2) if i % 4 else q.uniform(2.5, 6), q.uniform(0, np.pi / 2)
        c, g = far * np.array([math.sin(a), math.cos(a)]), q.uniform(0, 2 * np.pi)
        for branch in range(q.integers(1, 4)):
            P, h = [c], g
            for _ in range(q.integers(14, 46)):
                h = g + q.normal(0, .52) + .4 * (h - g)
                P.append(P[-1] + q.uniform(.02, .06) * np.array([math.cos(h), math.sin(h)]))
            crack.append((np.array(P), np.linspace(.0046, .0020, len(P))))
            g += q.uniform(1.6, 2.6)
    turn = lambda P, k: np.stack([P[:, 0] * math.cos(k * np.pi / 2) - P[:, 1] * math.sin(k * np.pi / 2), P[:, 0] * math.sin(k * np.pi / 2) + P[:, 1] * math.cos(k * np.pi / 2)], 1)
    hit = lambda P: (P > -.3).all() and (P < SIZE + .3).all()
    out = {}
    for name, items in (("wax", wax), ("brass", brass), ("finger", finger), ("dent", dent), ("husk", husk), ("crack", crack)):
        bits = out[name] = []
        for n, item in enumerate(items):
            for k in range(4):
                if name == "dent":
                    c = turn(item[0][None], k)
                    if hit(c):
                        bits.append((c[0], item[1], item[2] + k * np.pi / 2, n))
                    continue
                P = turn(item[0], k)
                r = np.broadcast_to(item[1], len(P))
                z = item[2] if len(item) > 2 else np.zeros(len(P))
                for a in range(0, len(P) - 1, 60):
                    c = slice(a, a + 62)
                    if len(P[c]) > 1 and ((P[c].max(0) > -.2) & (P[c].min(0) < SIZE + .2)).all():
                        bits.append((P[c], r[c], z[c], n))
    return out


def even(A, *a, **k):
    x, y = A.uv(0, A.h)
    w = np.abs(np.arctan2(y, x)) / (np.pi / 2)
    q = A.stain(*a, **k)
    B = Area(A.w, A.h, A.px, A.u0, A.v0, py=A.py)
    B.uv = lambda i, j: tuple(v for v in Area.uv(A, i, j)[::-1])
    p = B.stain(*a, **k)
    return q * (1 - w[..., None]) + p * w[..., None]


def strip(k):
    t0 = time.time()
    px = SIZE / PIX
    h, y0 = ROWS + 2 * PAD, (k * ROWS - PAD) * px
    all_ = strokes()
    w = PIX + 2 * PAD
    sheet = lambda base=-1.0: Yarn(w * px, h * px, w, h, -PAD * px, y0, base=base)
    top = y0 + h * px

    def fill(name, flat):
        Y = sheet()
        for item in all_[name]:
            if name == "dent":
                c, r, a, n = item
                if y0 - .1 < c[1] < top + .1:
                    e = np.array([math.cos(a), math.sin(a)]) * r * .35
                    Y.lay(np.stack([c - e, c, c + e]), r, -r * flat * .35, flat, key=n)
            else:
                P, r, z, n = item
                if P[:, 1].max() > y0 - .1 and P[:, 1].min() < top + .1:
                    Y.lay(P, r, z * .5, flat, key=n)
        return Y

    wax, brass, finger, dent, husk, crack = fill("wax", .45), fill("brass", .22), fill("finger", .22), fill("dent", .30), fill("husk", .5), fill("crack", 1.0)
    deep = lambda Y: np.maximum(Y.Z, 0) * (Y.Z > -.9)
    soft = lambda v, m: gaussian_filter(v, m / px)
    metal = (brass.Z > -.9).astype(np.float32)
    hollow = deep(wax) * (1 - metal)
    A = Area(w, h, px, -PAD * px, y0)
    big, mid, fine = even(A, 7.1, .3), even(A, 1.7, 1.1, (.5, .07)), even(A, .47, .4, (.2, .3))
    x, y = A.uv(0, h)
    far, way = np.hypot(x, y), np.arctan2(y, x) / (np.pi / 2)
    R_ = Area(w, h, px, -PAD * px, y0)
    R_.uv = lambda i, j: (way[i:j].astype(np.float32) * 2.4, far[i:j].astype(np.float32))
    stone = R_.stain(2.4, 0, (.3, .6))
    R_.uv = lambda i, j: (way[i:j].astype(np.float32) * 1.2, far[i:j].astype(np.float32))
    line = R_.stain(.6, 0, (.1, .2))
    chaff, split = (husk.Z > -.9) * (1 - metal), (crack.Z > -.9) * (1 - metal)
    clay = -.6 * deep(husk) - .9 * deep(crack) + .0012 * (stone[..., 0] - .5) + .0005 * (line[..., 0] - .5) - hollow - .75 * deep(finger) - deep(dent) + .0016 * (big[..., 0] - .5) + .0011 * (mid[..., 0] - .5)
    clay = np.maximum(clay, -.020)
    ridge = soft(((hollow > 0) | (finger.Z > -.9)).astype(np.float32), .010) * (1 - (hollow > 0)) * .0016
    Z = np.where(metal > 0, .0015 + np.maximum(brass.Z, 0), clay + ridge)
    Z = gaussian_filter(Z, .7)
    gy, gx = np.gradient(Z, px)
    slope = np.stack([gx, gy], -1).clip(-2, 2)
    near = np.clip(soft(metal, .035) * 2.2, 0, 1) * (1 - metal)
    void = np.clip(soft(Z, .02) - Z, 0, .012) / .012
    base = mix(V(.455, .335, .222), V(.325, .222, .140), np.clip(.25 + 1.3 * (mid[..., 1] - .4) + .7 * (big[..., 1] - .5), 0, 1))
    base = mix(base, V(.52, .415, .30), .35 * smooth(.45, .85, fine[..., 0]))
    base = base * (.80 + .46 * smooth(.25, .75, stone[..., 1]))[..., None] * (.90 + .20 * line[..., 1])[..., None]
    base = mix(base, V(.30, .195, .115), .50 * smooth(5.0, 11.8, far + 1.6 * (big[..., 0] - .5)))
    base = mix(base, V(.60, .49, .33) * (.55 + .5 * (np.sin(husk.I * 78.2) * .5 + .5))[..., None], .75 * chaff)
    base = mix(base, V(.085, .052, .032), .85 * split)
    base = mix(base, V(.070, .042, .028), .80 * near ** 1.3)
    base = mix(base, V(.052, .029, .017), np.clip(.97 * smooth(.0008, .0065, hollow), 0, 1))
    base = mix(base, V(.17, .105, .062), .60 * void * (hollow <= 0))
    hue = np.sin(brass.I * 12.9898 + 4.1) * 43758.5453
    hue = hue - np.floor(hue)
    low = smooth(.0045, .0005, brass.Z) * metal
    shine = mix(V(.88, .665, .365), V(.16, .086, .040), np.clip(.85 * low + .35 * smooth(.5, .95, mid[..., 1]), 0, 1)) * (.92 + .10 * hue)[..., None]
    c = base * (1 - metal[..., None]) + shine * metal[..., None]
    r = np.where(metal > 0, .20 + .22 * low + .10 * (mid[..., 0] - .5), .46 + .20 * (stone[..., 0] - .5) + .10 * (fine[..., 1] - .5) + .15 * chaff + .2 * split + .10 * (mid[..., 0] - .5) + .16 * smooth(0, .006, hollow) - .07 * smooth(9.0, 3.0, far))
    cut = (slice(PAD, PAD + ROWS), slice(PAD, PAD + PIX))
    TMP.mkdir(parents=True, exist_ok=True)
    byte = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    np.savez(TMP / f"{k}.npz", c=byte(srgb(c[cut])), r=byte(r[cut]), m=byte(metal[cut]), s=slope[cut].astype(np.float16))
    print("strip", k, round(time.time() - t0, 1), "s", flush=True)


def join():
    parts = [np.load(TMP / f"{k}.npz") for k in range(PIX // ROWS)]
    out, low = ROOMS / ME, BELLS / "skins" / ME / "low"
    low.mkdir(parents=True, exist_ok=True)
    k = float(np.clip(max(np.percentile(np.abs(p["s"][::3, ::3].astype(np.float32)), 99.9) for p in parts) / .9, .004, 1))

    def bend(p):
        s = p["s"].astype(np.float32) / k
        n = np.dstack([-s, np.ones(s.shape[:2], np.float32)])
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        return ((n * .5 + .5) * 255 + .5).astype(np.uint8)

    for name, get in (("colour", lambda p: p["c"]), ("rough", lambda p: p["r"]), ("metal", lambda p: p["m"]), ("normal", bend)):
        im = Image.fromarray(np.concatenate([get(p) for p in parts])[::-1])
        im.save(out / f"floor-{name}.png", compress_level=2)
        im.reduce(2).save(low / f"floor-{name}.png", compress_level=1)
    f = BELLS / "skins" / ME / "table.json"
    table = json.loads(f.read_text())
    table["floor"] = {"metres": [SIZE, SIZE], "colour": "floor-colour.png", "rough": "floor-rough.png", "normal": "floor-normal.png", "normalScale": round(k, 4), "metal": "floor-metal.png"}
    f.write_text(json.dumps(table, indent=1))
    for p in parts:
        p.close()
    print("floor joined, relief", round(k, 3))


if __name__ == "__main__":
    for v in sys.argv[1:]:
        join() if v == "join" else strip(int(v))
