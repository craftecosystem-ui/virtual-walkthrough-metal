import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

HERE = Path(__file__).resolve().parent
WEB = HERE.parents[2] / "web"
Image.MAX_IMAGE_PIXELS = None
F0 = {"copper": (.955, .638, .538), "brass": (.910, .720, .400), "bronze": (.820, .590, .350), "bell": (.850, .660, .400), "silver": (.955, .945, .925), "gold": (1.0, .740, .320), "steel": (.560, .565, .570)}
V = lambda *c: np.array(c, np.float32)
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
four = lambda n: max(4, int(round(n / 4)) * 4)
LOOK = {
    "post": dict(base=(.275, .255, .245), old=(.064, .060, .062), dark=(.011, .011, .012), rough=(.21, .36, .50), beat=("beat", 1.6, .35), gild=(.30, .275, .26), age=(.30, .90), cave=(.26, .50)),
    "polish": dict(base=F0["brass"], old=(.42, .26, .11), dark=(.045, .028, .016), rough=(.10, .26, .45), beat=("beat", 2.4, .06), age=(.55, 1.15), cave=(.0, .2), rub=.8),
    "gong": dict(base=(.88, .83, .79), old=(.64, .585, .55), dark=(.13, .118, .114), rough=(.19, .33, .46), beat=("beat", 2.4, .62), age=(.40, 1.02), cave=(.18, .44), rub=1.6),
    "sun": dict(base=F0["gold"], old=(.46, .27, .11), dark=(.050, .030, .016), rough=(.20, .36, .50), beat=("beat", 2.4, .22), age=(.50, 1.10), cave=(.26, .50)),
    "shell": dict(base=F0["gold"], old=(.52, .32, .13), dark=(.040, .028, .020), rough=(.20, .34, .50), beat=("beat", 1.1, .34), age=(.46, 1.10), cave=(.04, .24)),
    "vault": dict(base=(.66, .36, .235), old=(.17, .075, .045), dark=(.020, .012, .009), rough=(.24, .42, .54), beat=("beat", 2.4, .45), age=(.26, .86), cave=(.28, .54), gild=(.5, .3, .2)),
    "rack": dict(base=(.30, .188, .098), old=(.068, .041, .025), dark=(.013, .009, .007), rough=(.30, .44, .56), beat=("beat", 2.4, .60), age=(.22, .84), cave=(.26, .52), gild=(.4, .25, .15)),
    "wallplain": dict(base=(.72, .48, .29), old=(.20, .105, .06), dark=(.030, .019, .013), rough=(.24, .46, .55), beat=("beat", 2.4, .70), age=(.25, .85), cave=(-.2, -.1), deep=.35),
    "brass": dict(base=F0["brass"], old=(.36, .21, .09)),
    "pale": dict(base=F0["silver"], old=(.46, .45, .45), beat=("beat", 1.6, .35)),
    "steel": dict(base=F0["steel"], old=(.16, .165, .185), beat=("forge", 2.4, .55), dark=(.016, .018, .024)),
    "gold": dict(base=F0["gold"], old=(.44, .26, .10), beat=("beat", 1.6, .40)),
    "copper": dict(base=F0["copper"], old=(.33, .13, .08), beat=("beat", 1.6, .55)),
    "night": dict(base=(.60, .60, .63), old=(.055, .060, .080), beat=("beat", 1.6, .35), dark=(.016, .018, .024), age=(.10, .55)),
    "flamed": dict(base=(.62, .58, .54), old=(.066, .061, .061), beat=("beat", 1.6, .40), age=(-.35, .15), gild=(.085, .078, .077), worn=.86),
    "coppered": dict(base=(.42, .280, .172), old=(.150, .094, .058), beat=("beat", 1.0, .16), rough=(.40, .50, .60), age=(.1, 1.3), cave=(-.10, .16)),
    "bidri": dict(base=(.080, .081, .088), old=(.042, .043, .048), dark=(.009, .009, .011), rough=(.34, .46, .58), beat=("beat", 1.6, .12), age=(.30, 1.0)),
    "blued": dict(base=(.150, .205, .350), old=(.060, .078, .130), dark=(.011, .013, .020), rough=(.15, .30, .46), beat=("forge", 2.4, .40), age=(.40, 1.05)),
    "green": dict(base=(.74, .52, .30), old=(.40, .27, .15), dark=(.045, .070, .055), rough=(.26, .40, .78), beat=("beat", 1.6, .40), patina=((.255, .455, .365), (.120, .290, .245))),
    "red": dict(base=(.955, .410, .255), old=(.62, .175, .100), dark=(.050, .020, .016), rough=(.13, .30, .46), beat=("beat", 1.6, .50), age=(.50, 1.15)),
    "tin": dict(base=(.880, .890, .900), old=(.62, .63, .65), dark=(.120, .122, .130), rough=(.20, .34, .48), beat=("beat", 1.6, .40), age=(.45, 1.10)),
    "iron": dict(base=F0["steel"], old=(.13, .13, .145), beat=("forge", 2.4, .60), dark=(.016, .018, .024)),
}
PLAIN = dict(dark=(.018, .017, .018), rough=(.18, .38, .50), beat=("beat", 1.6, .45), age=(.42, 1.0), cave=(.22, .48), gild=(.165, .150, .145), worn=.72, rub=1.0, deep=0.0)
RAW = {}


def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(t, a, b):
    if np.ndim(a) == 1 or np.ndim(b) == 1 or np.ndim(a) == 3 or np.ndim(b) == 3:
        t = np.asarray(t)[..., None]
    return a + (b - a) * t


def raw(name, shrink):
    if (name, shrink) not in RAW:
        a = np.asarray(Image.open(HERE / f"skins/{name}.png").convert("RGB"), np.float32)[::-1] / 255
        n = a.shape[0] // shrink
        RAW[(name, shrink)] = a.reshape(n, shrink, n, shrink, 3).mean((1, 3))
    return RAW[(name, shrink)]


class Cloth:
    def __init__(self, W, H, w, h, wrap=(True, False), seed=0):
        self.W, self.H, self.w, self.h, self.wrap, self.seed = W, H, w, h, wrap, seed
        self.px = (w / W + h / H) / 2

    def read(self, name, size, ch=(0, 1, 2), move=(0, 0)):
        kx, ky = self.w / size, self.h / size
        if self.wrap[0]:
            kx = max(1, round(kx))
        if self.wrap[1]:
            ky = max(1, round(ky))
        n = Image.open(HERE / f"skins/{name}.png").size[0]
        shrink = 1
        while n / shrink > max(self.W / kx, self.H / ky) * 1.5 and shrink < 64:
            shrink *= 2
        q = raw(name, shrink)
        n = q.shape[0]
        mx, my = move[0] + self.seed * .377, move[1] + self.seed * .619
        x = ((np.arange(self.W, dtype=np.float32) + .5) / self.W * kx + mx) % 1 * n - .5
        out = np.empty((self.H, self.W, len(ch)), np.float32)
        for a in range(0, self.H, 512):
            b = min(self.H, a + 512)
            y = ((np.arange(a, b, dtype=np.float32) + .5) / self.H * ky + my) % 1 * n - .5
            Y, X = np.meshgrid(y, x, indexing="ij")
            for i, c in enumerate(ch):
                out[a:b, :, i] = map_coordinates(q[..., c], [Y, X], order=1, mode="grid-wrap")
        return out

    def slope(self, name, size, amp, move=(0, 0)):
        q = self.read(name, size, (0, 1, 2), move)
        return (q[..., :2] - .5) * amp, q[..., 2]

    def grad(self, H):
        k = self.w / self.W, self.h / self.H
        if self.wrap[0]:
            gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * k[0])
        else:
            gx = np.gradient(H, k[0], axis=1)
        gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / (2 * k[1]) if self.wrap[1] else np.gradient(H, k[1], axis=0)
        return np.stack([gx, gy], -1).astype(np.float32)

    def blur(self, H, r):
        return gaussian_filter(H, (r / (self.h / self.H), r / (self.w / self.W)), mode=("wrap" if self.wrap[1] else "nearest", "wrap" if self.wrap[0] else "nearest"))


def coat(C, look, H=None, E=None, K=None, strength=1.0, fresh=0.0):
    p = {**PLAIN, **LOOK[look]}
    shape = (C.H, C.W)
    H = np.zeros(shape, np.float32) if H is None else H.astype(np.float32)
    w = np.full(shape, .5, np.float32) if E is None else np.clip(E, 0, 1).astype(np.float32)
    K = np.zeros(shape, np.uint8) if K is None else K.astype(np.uint8)
    big, mid, fine = C.read("stain", 5.9, (0, 1), (.13, .41)), C.read("stain", 1.27, (0, 1, 2), (.53, .07)), C.read("stain", .33, (0, 1), (.21, .77))
    sr, _ = C.slope("rub", .5, .10 * p["rub"])
    name, size, amp = p["beat"]
    sb, sh = C.slope(name, size, amp)
    keep = 1 - ramp(w, .60, .80)
    s = sb * keep[..., None] + sr
    grime = (mid[..., 1] - .5) * .30 + (big[..., 0] - .5) * .20 + (fine[..., 1] - .5) * .16
    pit = 1 - ramp(w + grime, *p["cave"])
    if p["deep"]:
        pit = np.maximum(pit, ramp(mid[..., 0] + (big[..., 1] - .5) * .6, .35, .95) * p["deep"])
    old = ramp(big[..., 1] * .55 + mid[..., 0] * .45 + (sh - .5) * .35, *p["age"]) * (1 - fresh)
    old = old * (1 - ramp(w, .56, p["worn"]) * .85)
    c = mix(old, V(*p["base"]), V(*p["old"]))
    q = p["rough"][0] + (p["rough"][1] - p["rough"][0]) * old + (mid[..., 2] - .5) * .07
    c = mix(pit, c, V(*p["dark"]))
    q = q + (p["rough"][2] - q) * pit
    m = 1 - pit * .86
    if p.get("patina"):
        skin_ = (1 - ramp(w, .60, .78)) * (1 - .35 * ramp(fine[..., 0] * .5 + mid[..., 2] * .5, .62, .80))
        c = mix(skin_, c, mix(ramp(mid[..., 1] * .6 + fine[..., 1] * .4, .32, .68), V(*p["patina"][0]), V(*p["patina"][1])))
        c = mix(pit * .8, c, V(*p["dark"]))
        q = q + (p["rough"][2] - q) * skin_
        m = m * (1 - .92 * skin_)
    if K.any():
        sg, gh = C.slope("beat", 1.1, .38)
        go = ramp(mid[..., 1] * .7 + fine[..., 0] * .3 + (gh - .5) * .4, .42, 1.02) * (1 - ramp(w, .58, .74) * .8) * (1 - fresh)
        rim = (1 - ramp(w + grime * .6, .24, .46)) * .92
        g = p["gild"]
        for k, (lit, dull, r0, r1) in enumerate((((.99, .73, .33), (.46, .27, .10), .17, .36), ((.955, .945, .93), (.50, .495, .50), .16, .36), ((.93, .52, .38), (.33, .12, .075), .19, .40), (g, tuple(v * .42 for v in g), .24, .44)), 1):
            on = K == k
            if not on.any():
                continue
            cc, qq = mix(go[on], V(*lit), V(*dull)), r0 + (r1 - r0) * go[on]
            c[on] = mix(rim[on], cc, V(*p["dark"]))
            q[on] = qq + (p["rough"][2] - qq) * rim[on] + (mid[..., 2][on] - .5) * .06
            m[on] = 1 - rim[on] * .86
            s[on] = (sg[on] + sr[on]) * keep[on][:, None]
    s = s + C.grad(H) * strength
    low = np.maximum(0, C.blur(H, .030) - H) / .030 + np.maximum(0, C.blur(H, .010) - H) / .012
    return c, np.clip(q, .05, 1), np.clip(m, 0, 1), s, np.clip(1 - .75 * low, .12, 1)


def sheet(s, W, H, repeat=1, E=None, sd=None, y=None):
    E = s.wear() if E is None else E
    x = (np.arange(W * 1, dtype=np.float32) + .5) / W * (s.nx - 1)
    a, b = (s.y0, s.y0 + s.h) if y is None else y
    v = (a - s.y0) / s.h * (s.ny - 1) + (np.arange(H, dtype=np.float32) + .5) / H * (b - a) / s.h * (s.ny - 1)
    Y, X = np.meshgrid(v, x, indexing="ij")
    f = lambda q, o=1: np.tile(map_coordinates(np.asarray(q, np.float32), [Y, X], order=o, mode="nearest"), (1, repeat))
    out = dict(H=f(s.H), E=f(E), K=f(s.K, 0))
    if sd is not None:
        out["sd"] = f(sd)
    return out


def save(folder, name, pics, metres, table, cut=None, glow=None, limit=1.0, **more):
    colour, rough, metal, slope, hollow = pics
    out = Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    byte = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)[::-1]
    grey = lambda a, n: Image.fromarray(byte(a)).save(out / f"{name}-{n}.png", compress_level=2)
    c = byte(srgb(colour))
    if cut is not None:
        c = np.dstack([c, byte(cut)])
    Image.fromarray(c).save(out / f"{name}-colour.png", compress_level=2)
    grey(rough, "rough")
    k = float(np.clip(np.percentile(np.abs(slope[::3, ::3]), 99.7) / .9, .01, limit))
    n = np.dstack([np.clip(-slope / k, -4, 4), np.ones(slope.shape[:2], np.float32)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    Image.fromarray(((n * .5 + .5) * 255 + .5).astype(np.uint8)[::-1]).save(out / f"{name}-normal.png", compress_level=2)
    q = {"metres": [round(float(v), 5) for v in metres], "colour": f"{name}-colour.png", "rough": f"{name}-rough.png", "normal": f"{name}-normal.png", "normalScale": round(k, 4)}
    if metal is None or np.ndim(metal) == 0:
        q["metal"] = 0 if metal is None else metal
    else:
        grey(metal, "metal")
        q["metal"] = f"{name}-metal.png"
    if hollow is not None:
        grey(hollow, "hollow")
        q["hollow"] = f"{name}-hollow.png"
    if glow is not None:
        grey(glow[0], "glow")
        q |= {"glow": f"{name}-glow.png", "glowColour": [round(float(v), 3) for v in glow[1]]}
    if cut is not None:
        q["cut"] = .5
    table[name] = q | more
    print(f"  {name}: {c.shape[1]} x {c.shape[0]}, {metres[0]:.2f} x {metres[1]:.2f} m, {metres[0] / c.shape[1] * 1000:.2f} mm a point, relief {k:.2f}", flush=True)


def edge(sd, px):
    return np.clip(.5 + sd / (4 * px), 0, 1)


def show(folder, table, path, wide=1500, only=None):
    rows = []
    for name, q in table.items():
        if only and name not in only:
            continue
        a = np.asarray(Image.open(Path(folder) / q["colour"]).convert("RGBA"), np.float32) / 255
        n = np.asarray(Image.open(Path(folder) / q["normal"]), np.float32) / 127.5 - 1
        r = np.asarray(Image.open(Path(folder) / q["rough"]), np.float32) / 255
        m = np.asarray(Image.open(Path(folder) / q["metal"]), np.float32) / 255 if isinstance(q["metal"], str) else np.full(r.shape, q["metal"], np.float32)
        h = np.asarray(Image.open(Path(folder) / q["hollow"]), np.float32) / 255 if "hollow" in q else np.ones(r.shape, np.float32)
        k = max(1, a.shape[1] // wide)
        a, n, r, m, h = a[::k, ::k], n[::k, ::k], r[::k, ::k], m[::k, ::k], h[::k, ::k]
        n = n * [q["normalScale"], q["normalScale"], 1]
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        lin = np.where(a[..., :3] <= .04045, a[..., :3] / 12.92, ((a[..., :3] + .055) / 1.055) ** 2.4)
        out = np.zeros(lin.shape, np.float32)
        for l, c in (((-.5, .6, .62), (1.0, .85, .62)), ((.7, .15, .5), (.45, .55, .75)), ((0, -.4, .9), (.35, .30, .25))):
            l = np.array(l) / np.linalg.norm(l)
            hv = l + np.array([0, 0, 1])
            hv /= np.linalg.norm(hv)
            nh, nl = np.clip((n * hv).sum(-1), 0, 1), np.clip((n * l).sum(-1), 0, 1)
            al = np.clip(r, .18, 1) ** 2
            d = al ** 2 / (np.pi * (nh ** 2 * (al ** 2 - 1) + 1) ** 2)
            f = lin * m[..., None] + .04 * (1 - m[..., None])
            out += ((d * nl)[..., None] * f * .5 + (lin * (1 - m[..., None]) + f * .35) * nl[..., None]) * np.array(c)
        out *= h[..., None]
        if a.shape[2] == 4:
            out = np.where(a[..., 3:] > .5, out, np.array([1.0, .62, .25]) * .9)
        rows.append((np.clip(srgb(out / (1 + out * .35)), 0, 1) * 255).astype(np.uint8))
    w = max(r.shape[1] for r in rows)
    pad = [np.pad(r, ((0, 12), (0, w - r.shape[1]), (0, 0)), constant_values=30) for r in rows]
    Image.fromarray(np.concatenate(pad)).save(path)
