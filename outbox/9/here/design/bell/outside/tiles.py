import json
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from finish import read_exr

Image.MAX_IMAGE_PIXELS = None


def home(rel):
    for q in (HERE, *HERE.parents):
        if (q / rel).exists():
            return q / rel
    raise SystemExit("not found: " + rel)


SKINS = home("web") / "skins"
smooth = lambda t: t * t * (3 - 2 * t)
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)


def layer(e, name):
    keys = [next(k for k in e if k.endswith(f"{name}.{c}")) for c in "RGB"]
    return np.stack([e[k] for k in keys], -1)[::-1]


def round_(a, w, h):
    m = a.shape[1] - w
    if m > 0:
        t = smooth((np.arange(m) + .5) / m)[None, :, None]
        a = np.concatenate([a[:, w:w + m] * (1 - t) + a[:, :m] * t, a[:, m:w]], 1)
    m = a.shape[0] - h
    if m > 0:
        t = smooth((np.arange(m) + .5) / m)[:, None, None]
        a = np.concatenate([a[h:h + m] * (1 - t) + a[:m] * t, a[m:h]], 0)
    return a


def grey(a, f):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)[::-1]).save(f, compress_level=2)


def write(name, colour, rough, metal, slope, metres, hollow=None, glow=None, cut=None, folder=None, **more):
    out = (folder or SKINS) / name
    out.mkdir(parents=True, exist_ok=True)
    c = np.concatenate([(np.clip(srgb(np.clip(q, 0, 1)), 0, 1) * 255 + .5).astype(np.uint8) for q in np.array_split(colour, 16)])[::-1]
    if cut is not None:
        c = np.dstack([c, (np.clip(cut, 0, 1) * 255 + .5).astype(np.uint8)[::-1]])
    Image.fromarray(c).save(out / "colour.png", compress_level=2)
    grey(rough, out / "rough.png")
    k = float(np.clip(np.percentile(np.abs(slope[::3, ::3]), 99.9) / .9, .004, 4))
    parts = []
    for q in np.array_split(slope, 16):
        n = np.dstack([-q / k, np.ones(q.shape[:2], np.float32)])
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        parts.append(((n * .5 + .5) * 255 + .5).astype(np.uint8))
    Image.fromarray(np.concatenate(parts)[::-1]).save(out / "normal.png", compress_level=2)
    q = {"metres": [round(float(m), 5) for m in metres], "colour": "colour.png", "rough": "rough.png", "normal": "normal.png", "normalScale": round(k, 4)}
    if metal.std() < .004:
        q["metal"] = round(float(metal.mean()), 3)
    else:
        grey(metal, out / "metal.png")
        q["metal"] = "metal.png"
    if hollow is not None:
        grey(hollow, out / "hollow.png")
        q["hollow"] = "hollow.png"
    if glow is not None:
        light = glow.max(-1)
        top = float(np.percentile(light[light > light.max() * .02], 99)) if light.max() > 0 else 1
        tint = glow[light > top * .3].mean(0)
        tint = tint / tint.max()
        grey(light / top, out / "glow.png")
        q |= {"glow": "glow.png", "glowColour": [round(float(v * top), 3) for v in tint]}
    if cut is not None:
        q["cut"] = .5
    q |= more
    (out / "skin.json").write_text(json.dumps(q, indent=1), encoding="utf-8")
    print(name, colour.shape[1], "x", colour.shape[0], "metres", q["metres"], "relief", q["normalScale"], "rough", np.percentile(rough[::7, ::7], [5, 50, 95]).round(2).tolist(), "metal", q["metal"], "glow", q.get("glowColour"), flush=True)


def rolls(name, s0, h):
    from outer import ROLLS, S
    keep = np.ones(h, bool)
    y = s0 + (np.arange(h) + .5) * JOBS[name]["high"] / h
    for v, w, _ in ROLLS:
        keep &= np.abs(y - float(S(v))) > w * .8 + .02
    return ~keep


JOBS = {}
LAP = {"walk": (.24, .085), "wall-low": (.08,)}
ramp = lambda v, a, b: smooth(np.clip((v - a) / (b - a), 0, 1))


def plates(name):
    from parts import METAL, PROFILE, S, SKIN
    q = json.loads((HERE / "flat/walls.json").read_text(encoding="utf-8"))[name]
    lying, standing, c = set(), [], 0
    for a, b, m in METAL:
        s0, s1 = S(a), S(min(b, PROFILE[-1, 0]))
        if m == "bidri":
            continue
        n = max(1, round((s1 - s0) / 2.9))
        for i in range(n):
            u, v = s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n
            k = 8 * max(1, round(2 * np.pi * SKIN.at(np.linspace(u, v, 4))[0].mean() / 3.7 / 8))
            lying |= {round(float(w - q["s0"]), 4) for w in (u, v)}
            at = (.5 * (c % 2) + .13 * c + np.arange(-k, k + 1)) * 360 / k
            standing += [("x", float(z / q["step"] * q["wide"]), float(u - q["s0"]), float(v - q["s0"])) for z in at if 0 <= z < q["step"]]
            c += 1
    high = q["s1"] - q["s0"]
    return [("y", w, 0, q["wide"]) for w in sorted(lying) if .3 < w < high - .3] + [v for v in standing if min(v[3], high) - max(v[2], 0) > .1]


class Laps:
    def __init__(self, name, w, h, metres):
        self.reach, self.name = LAP[name], name
        self.w, self.h, self.kx, self.ky = w, h, w / metres[0], h / metres[1]
        self.all, self.on = plates(name), []

    def strip(self, a, seam):
        axis, at, lo, hi = seam
        if axis == "y":
            return np.moveaxis(a, 0, 1), at * self.ky, 0, self.w, self.ky, self.kx, False
        return a, at * self.kx, max(0, int(lo * self.ky)), min(self.h, int(hi * self.ky)), self.kx, self.ky, True

    def find(self, a):
        for reach in self.reach:
            for seam in self.all:
                self.look(a, seam, reach)

    def look(self, a, seam, reach):
        from scipy.ndimage import gaussian_filter1d, maximum_filter1d
        q, at, lo, hi, k, along, wrap = self.strip(a, seam)
        n = q.shape[1]
        light = lambda d: q[lo:hi, int(at + d * k) % n].mean(-1)
        line = light(0)
        one, two = light(-reach * 1.1), light(reach * 1.1)
        side = np.minimum(one, two)
        spots = np.arange(1.0, 2.01, max(.1, 1 / (reach * k)))
        on = (line < .5 * side) & (side > .012)
        plain = float(np.median(side[on])) if on.any() else 1.0
        dirty = [maximum_filter1d(np.mean([light(s * reach * v) for v in spots], 0) > 1.7 * plain, max(3, int(.03 * along))) for s in (-1, 1)]
        swap = [v & ~w & (self.name != "walk") for v, w in (dirty, dirty[::-1])]
        if reach != self.reach[-1]:
            on &= np.maximum(one, two) < 2.2 * side
        on = on.astype(np.float32)
        on = (gaussian_filter1d(on, .05 * along, mode="wrap" if not wrap else "nearest") > .5).astype(np.float32)
        on = gaussian_filter1d(on, .006 * along, mode="wrap" if not wrap else "nearest")
        self.on.append((seam, on, reach, swap))
        self.mend(q, at, lo, hi, k, on, wrap, reach, swap)

    def mend(self, q, at, lo, hi, k, on, wrap, R, swap):
        n = q.shape[1]
        i = np.arange(int(at - R * k), int(at + R * k) + 2)
        d = (i + .5 - at) / k
        j = i + np.where(d < 0, -1, 1) * int(round(R * k))
        other = np.round(2 * at - 1 - j).astype(int)
        i, j, other = (v % n if wrap else np.clip(v, 0, n - 1) for v in (i, j, other))
        turned = np.where(d[None] < 0, swap[0][:, None], swap[1][:, None])
        t = on[:, None] * (1 - ramp(np.abs(d), .80 * R, R))[None]
        t = t.reshape(t.shape + (1,) * (q.ndim - 2)).astype(np.float32)
        new = np.where(turned.reshape(turned.shape + (1,) * (q.ndim - 2)), q[lo:hi, other], q[lo:hi, j])
        q[lo:hi, i] = q[lo:hi, i] * (1 - t) + new * t

    def rivets(self, lo, hi, d, along):
        z = np.zeros((hi - lo, len(d)), np.float32)
        if self.name != "walk":
            return z
        y = (np.arange(lo, hi) + .5) / along
        v = (y / .1571 % 1 - .5) * .1571
        return .010 * np.sqrt(np.clip(1 - (np.hypot(v[:, None], d[None] - .055) / .021) ** 2, 0, 1)).astype(np.float32)

    def put(self, a, kind):
        fine = self.name == "walk"
        for seam, on, reach, swap in self.on:
            q, at, lo, hi, k, along, wrap = self.strip(a, seam)
            if kind != "colour":
                self.mend(q, at, lo, hi, k, on, wrap, reach, swap)
            n = q.shape[1]
            i = np.arange(int(at - .14 * k), int(at + .14 * k) + 2)
            d = (i + .5 - at) / k
            inside = np.ones(len(i), bool) if wrap else (i >= 0) & (i < n)
            i, d = i[inside] % n, d[inside]
            w = max(.0045, .8 / k)
            step = ramp(d, -w, w)
            shade = np.where(d < 0, np.exp(d / (.020 if fine else .030)), 1 - step)[None] * on[:, None]
            crest = (np.exp(-((d - w - .003) / max(.004, .6 / k)) ** 2))[None] * on[:, None]
            dome = self.rivets(lo, hi, d, along)
            clear = on.copy()
            if wrap:
                mid = (np.floor((np.arange(lo, hi) + .5) / along / .1571) + .5) * .1571
                clear *= (mid > lo / along + .12) & (mid < hi / along - .12)
            dome = dome * clear[:, None]
            ring = np.clip(np.exp(-((np.hypot(((np.arange(lo, hi) + .5) / along / .1571 % 1 - .5)[:, None] * .1571, d[None] - .055) - .023) / .005) ** 2), 0, 1) * clear[:, None] if fine else 0 * shade
            top = dome / .010
            if kind == "colour":
                f = (1 - .62 * shade) * (1 + .22 * crest) * (1 - .40 * ring) * (1 + .16 * top)
                q[lo:hi, i] *= f[..., None].astype(np.float32)
            elif kind == "relief":
                rise = .006 * (step[1:] - step[:-1]) * k
                across = np.r_[rise, 0][None] * on[:, None] + np.gradient(dome, axis=1) * k
                length = np.gradient(dome, axis=0) * along
                q[lo:hi, i, 0 if wrap else 1] += across.astype(np.float32)
                q[lo:hi, i, 1 if wrap else 0] += length.astype(np.float32)
            else:
                q[lo:hi, i, 0] += (.22 * shade + .12 * ring - .08 * crest - .06 * top).astype(np.float32)
                q[lo:hi, i, 2] *= (1 - .50 * shade - .25 * ring).astype(np.float32)


def peak():
    if sys.platform != "win32":
        import resource
        return round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6, 2)
    import ctypes
    b = (ctypes.c_size_t * 10)()
    f = ctypes.windll.kernel32
    f.GetCurrentProcess.restype = ctypes.c_void_p
    f.K32GetProcessMemoryInfo.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_uint32]
    f.K32GetProcessMemoryInfo(f.GetCurrentProcess(), b, ctypes.sizeof(b))
    return round(b[1] / 1e9, 2)


class Glass:
    SIZE = 1.25, 2.3

    def __init__(self, w, h, metres):
        from outer import LIP, OUT, S, arch
        q = json.loads((HERE / "flat/walls.json").read_text(encoding="utf-8"))["walk"]
        wide, high = self.SIZE
        self.kx, self.ky = w / metres[0], h / metres[1]
        real = float(OUT(LIP + high / 2)) * np.radians(q["step"]) / q["wide"]
        x = ((np.arange(w) + .5) / self.kx - q["wide"] / 2) * real
        y = (np.arange(h) + .5) / self.ky - float(S(LIP + .02) - q["s0"])
        self.cut = np.ix_(np.nonzero((y > 0) & (y < high))[0], np.nonzero(np.abs(x) < wide / 2)[0])
        X, Y = np.meshgrid(x[self.cut[1][0]], y[self.cut[0][:, 0]])
        a = arch(wide / 2, high * .62, high, 40)
        a = a[a[:, 0] <= 0]
        gap = np.interp(Y, a[:, 1], -a[:, 0]) - np.abs(X)
        up = np.abs(np.abs(X) - wide * .17)
        lie = np.min([np.abs(Y - high * v) for v in (.22, .42, .62, .80)], 0)
        d = np.minimum(up, lie)
        self.inside = gap > .004
        self.bar = self.inside & (d < .024)
        self.pane = self.inside & ~self.bar
        rng = np.random.default_rng(31)
        from scipy.ndimage import gaussian_filter
        k = (self.ky + self.kx) / 2

        def noise(size, along=1.0):
            v = gaussian_filter(rng.standard_normal(X.shape).astype(np.float32), (size * along * k, size * k))
            return v / v.std()
        wave = noise(.035, 1.8)
        self.wave = self.slope(.0011 * wave + .00022 * noise(.010, 3))
        bend = X + .007 * wave
        t = np.clip(Y / high, 0, 1)
        fold = .5 + .5 * np.sin(2 * np.pi * (bend / (.150 - .035 * t) + .22 * np.sin(2.9 * Y) + .35 * np.sin(8 * bend + 1)))
        u = bend + .014 * fold
        net = np.minimum(np.abs((u + Y) / .21 % 1 - .5), np.abs((u - Y) / .21 % 1 - .5)) * .21 / np.sqrt(2)
        width = .013 + .022 * t
        light = (.26 + 1.10 * np.exp(-t / .40)) * (.62 + .38 * fold ** 1.4) * (1 - .52 * np.exp(-(net / width) ** 2) * (1 - .45 * t))
        light *= (1 - .60 * np.exp(-np.maximum(gap, 0) / .055)) * (1 - .45 * np.exp(-np.maximum(d - .024, 0) / .016)) * (1 + .03 * noise(.05))
        self.light = np.where(self.pane, np.maximum(light, 0), 0).astype(np.float32)
        face = ramp(.024 - d, 0, .0065)
        dome = np.sqrt(np.clip(1 - (np.hypot(up, lie) / .017) ** 2, 0, 1))
        mark = noise(.0075)
        self.steel = self.slope(.0065 * face + .005 * dome + .00022 * mark * face)
        self.edge = np.exp(-((.024 - d - .0065) / .0022) ** 2) + .5 * dome
        self.mark = mark

    def slope(self, z):
        return np.stack([np.gradient(z, axis=1) * self.kx, np.gradient(z, axis=0) * self.ky], -1).astype(np.float32)

    def put(self, a, kind):
        q = a[self.cut]
        p, b, edge = self.pane, self.bar, np.clip(self.edge, 0, 1)[..., None]
        if kind == "colour":
            q[p] = (.016, .013, .011)
            c = np.array([.155, .118, .092]) * (1 + .10 * np.clip(self.mark, -2, 2))[..., None]
            q[b] = (c * (1 - edge) + np.array([.66, .54, .45]) * edge)[b]
        elif kind == "relief":
            q[p], q[b] = self.wave[p], self.steel[b]
        elif kind == "rest":
            q[p] = (.075, 0, 1)
            q[b] = np.concatenate([.34 - .16 * edge, 1 + 0 * edge, .80 + .20 * edge], -1)[b]
        else:
            old = q[p & (q.max(-1) > .02)]
            q[self.inside] = 0
            q[p] = (self.light[..., None] * np.median(old, 0) * 1.35)[p]
        a[self.cut] = q


def tile(name, to=None, small=1, **more):
    job = JOBS[name] = json.loads((HERE / f"flat/{name}.json").read_text(encoding="utf-8"))
    w, h = job["px"]

    out = SKINS / (to or name)
    out.mkdir(parents=True, exist_ok=True)

    def take(k):
        e = read_exr(HERE / f"flat/{name}.exr", lambda n: f"{k}." in n and n[-1] in "RGB", 1)
        a = np.empty((*next(iter(e.values())).shape, 3), np.float32)
        for q in list(e):
            a[..., "RGB".index(q[-1])] = e.pop(q)[::-1]
        a = round_(a, w, h)
        return a.reshape(a.shape[0] // small, small, a.shape[1] // small, small, -1).mean((1, 3)) if small > 1 else a

    def picture(a, k, f):
        q = np.concatenate([(np.clip(f(p), 0, 1) * 255 + .5).astype(np.uint8) for p in np.array_split(a, 24)])
        Image.fromarray(q[::-1]).save(out / f"{k}.png", compress_level=2)
    q = {"metres": [round(job["wide"], 5), round(job["high"], 5)], "colour": "colour.png", "rough": "rough.png", "normal": "normal.png"}
    laps = Laps(name, w // small, h // small, q["metres"]) if name in LAP else None
    a = take("colour")
    glass = Glass(w // small, h // small, q["metres"]) if name == "walk" else None
    if glass:
        glass.put(a, "colour")
    if laps:
        laps.find(a)
        laps.put(a, "colour")
    picture(a, "colour", lambda p: srgb(np.clip(p, 0, 1)))
    del a
    n = take("relief")
    s = np.empty((*n.shape[:2], 2), np.float32)
    for y in range(0, len(n), 256):
        p = n[y:y + 256] / np.maximum(np.linalg.norm(n[y:y + 256], axis=2, keepdims=True), 1e-6)
        s[y:y + 256] = -p[..., :2] / np.maximum(p[..., 2:], .12)
    del n
    r = rolls(name, json.loads((HERE / "flat/walls.json").read_text(encoding="utf-8"))[name]["s0"], len(s))
    s[r, :, 1] -= np.median(s[r, ::4, 1], axis=1)[:, None]
    if laps:
        laps.put(s, "relief")
    if glass:
        glass.put(s, "relief")
    k = float(np.clip(np.percentile(np.abs(s[::5, ::5]), 99.9) / .9, .004, 1.6 if glass else 4))

    def normal(p):
        v = np.dstack([-p / k, np.ones(p.shape[:2], np.float32)])
        return v / np.linalg.norm(v, axis=2, keepdims=True) * .5 + .5
    picture(s, "normal", normal)
    del s
    q["normalScale"] = round(k, 4)
    rest = take("rest")
    if laps:
        laps.put(rest, "rest")
    if glass:
        glass.put(rest, "rest")
    for c, x in enumerate(("rough", "metal")):
        picture(rest[..., c], x, lambda p: p)
    picture(rest[..., 2], "hollow", lambda p: np.clip(p, 0, 1) ** job.get("deepen", 1.0))
    q |= {"metal": "metal.png", "hollow": "hollow.png"}
    del rest
    glow = take("glow")
    if glow.max() > .02:
        if glass:
            glass.put(glow, "glow")
        light = glow.max(-1)
        top = float(np.percentile(light[light > light.max() * .02], 99.9 if glass else 99))
        tint = glow[light > top * .3].mean(0)
        tint = tint / tint.max()
        picture(light, "glow", lambda p: p / top)
        q |= {"glow": "glow.png", "glowColour": [round(float(v * top), 3) for v in tint]}
    (out / "skin.json").write_text(json.dumps(q | more, indent=1), encoding="utf-8")
    print(to or name, q, flush=True)


if __name__ == "__main__":
    for q in sys.argv[1:]:
        t0 = time.time()
        a, _, b = q.partition("=")
        b, _, k = b.partition(":")
        tile(a, b or None, int(k or 1))
        print(round(time.time() - t0, 1), "s", peak(), "GB")
