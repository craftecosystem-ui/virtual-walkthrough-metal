import json
import math
import re
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

from form import BELLS
from kit import SKETCH
from web import ROOMS

Image.MAX_IMAGE_PIXELS = None
F0 = {"copper": (.955, .638, .538), "brass": (.910, .760, .425), "bronze": (.850, .640, .410), "bell": (.840, .690, .470), "silver": (.965, .950, .915), "gold": (1.0, .766, .336), "iron": (.500, .495, .490)}
K = {"beat": .5, "forge": .5, "plan": .5, "rub": .05}
V = lambda *c: np.array(c, np.float32)
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * (t[..., None] if np.ndim(a) == 1 or np.ndim(b) == 1 or max(np.ndim(a), np.ndim(b)) == np.ndim(t) + 1 else t)
RAW = {}


def raw(name, shrink):
    if (name, shrink) not in RAW:
        a = np.asarray(Image.open(BELLS / f"skins/common/{name}.png"), np.float32)[::-1] / 255
        n = a.shape[0] // shrink
        RAW[(name, shrink)] = a.reshape(n, shrink, n, shrink, 3).mean((1, 3))
    return RAW[(name, shrink)]


class Area:
    def __init__(self, wide, high, px, u0=0.0, v0=0.0, scale=1.0, py=None, fold=False, calm=2.2):
        self.calm = calm
        self.w, self.h, self.px, self.u0, self.v0, self.k, self.py, self.fold = wide, high, px, u0, v0, scale, py or px, fold

    def uv(self, a, b):
        x = self.u0 + (np.arange(self.w, dtype=np.float32) + .5) * self.px
        y = self.v0 + (np.arange(a, b, dtype=np.float32) + .5) * self.py
        return np.meshgrid((np.abs(x) if self.fold else x) * self.k, y * self.k)

    def read(self, name, size, turn=0.0, move=(0, 0), channels=(0, 1, 2)):
        n = 2048 if name in ("beat", "plan") else 1024
        shrink = 1
        while size * self.k / (n / shrink) < max(self.px, self.py) * self.calm * (.35 if name in ("beat", "plan") else 1) and shrink < 64:
            shrink *= 2
        q = raw(name, shrink)
        out = np.empty((self.h, self.w, len(channels)), np.float32)
        c, s = math.cos(turn), math.sin(turn)
        for a in range(0, self.h, 512):
            b = min(self.h, a + 512)
            x, y = self.uv(a, b)
            X, Y = (x * c - y * s) / size + move[0], (x * s + y * c) / size + move[1]
            at = [(Y % 1) * q.shape[0] - .5, (X % 1) * q.shape[1] - .5]
            for i, k in enumerate(channels):
                out[a:b, :, i] = map_coordinates(q[..., k], at, order=1, mode="grid-wrap")
        return out

    def stain(self, size, turn=0.0, move=(0, 0), channels=(0, 1)):
        return self.read("stain", size, turn, move, channels)

    def slope(self, name, size, amp=1.0, turn=0.0, move=(0, 0)):
        q = (self.read(name, size, turn, move, (0, 1)) - .5) * 2 * K[name] * amp
        c, s = math.cos(turn), math.sin(turn)
        q = np.stack([q[..., 0] * c + q[..., 1] * s, q[..., 1] * c - q[..., 0] * s], -1)
        if self.fold:
            q[:, self.u0 + (np.arange(self.w) + .5) * self.px < 0, 0] *= -1
        return q

    def relief(self, h):
        gy, gx = np.gradient(h, self.py, self.px)
        return np.stack([gx, gy], -1).astype(np.float32)


def inlay(A, mask, k=0, polish=.20, ground=.40, deep=.0022, wild=1.0, age=1.0):
    silver, brass, tag = (mask[..., i].astype(np.float32) / 255 for i in range(3))
    on = np.minimum(silver + brass, 1)
    tag = tag / np.maximum(on, .25)
    big, mid, fine = A.stain(6.7, .3 + k, (.13 + k * .37, .41)), A.stain(1.13, 1.1 + k * .7, (.53, .07 + k * .21)), A.stain(.33, .4 + k, (.2, .3))
    s = np.stack([np.sin(tag * 37.7), np.cos(tag * 61.3)], -1) * .085 * wild
    s += A.slope("beat", .92, .34 * wild, .4 + k) + A.slope("rub", .5, 1.0, .7)
    s = s * on[..., None] + A.slope("plan", 5.1, .09, k * .8)
    s += A.relief(gaussian_filter(on, .55) * deep)
    dull = smooth(.42, .92, big[..., 1] * .55 + mid[..., 0] * .45) * age
    metal = np.where((brass > silver)[..., None], mix(V(*F0["brass"]), V(.50, .34, .16), dull), mix(V(*F0["silver"]), V(.58, .57, .555), dull))
    black = mix(V(.0095, .0092, .0105), V(.024, .022, .023), mid[..., 1])
    rough = (ground + (fine[..., 1] - .5) * .16) * (1 - on) + (polish + .16 * dull + (fine[..., 0] - .5) * .06) * on
    return mix(black, metal, on[..., None]) if False else black + (metal - black) * on[..., None], rough, on, s


def bidri(A, mask, kinds, k=0, worn=0.0, wild=1.0, ground=.50, age=1.0, lift=1.0):
    silver, brass, tag = (mask[..., i].astype(np.float32) / 255 for i in range(3))
    wire, sun, cut = (kinds[..., i].astype(np.float32) / 255 for i in range(3))
    on = np.minimum(silver + brass, 1)
    tag = np.clip(tag / np.maximum(on, .3), 0, 1)
    px = max(A.px, A.py)
    sheet = np.clip(on - wire - sun, 0, 1)
    big, mid, fine = A.stain(6.7, .3 + k, (.13 + k * .37, .41)), A.stain(1.13, 1.1 + k * .7, (.53, .07 + k * .21)), A.stain(.33, .4 + k, (.2, .3))
    a, b, c = (tag * 7.3) % 1, (tag * 13.7) % 1, (tag * 23.1) % 1
    tilt = np.stack([np.sin(tag * 37.7), np.cos(tag * 61.3)], -1) * .085 * wild
    s = (tilt + A.slope("beat", .92, .46 * wild, .4 + k)) * sheet[..., None]
    s += A.slope("beat", .21, .40 * wild, 1.1 + k) * sun[..., None]
    s += A.slope("rub", .5, 1.0, .7) * on[..., None] + A.slope("plan", 5.1, .09, k * .8)
    soft = lambda v, m: gaussian_filter(v, (max(.45, m / A.py), max(.45, m / A.px)))
    s += A.relief(soft(on, .0018) * .0018 * lift + soft(np.maximum(wire - cut, 0), .0034) * .0042 * lift - soft(cut, .0012) * .0010 * lift)
    hollow = smooth(.08, .62, soft(1 - on, .0055)) * on
    dull = smooth(.42, .92, big[..., 1] * .50 + mid[..., 0] * .50) * age * (1 - worn)
    dirt = np.clip(.62 * hollow * (1 - .75 * np.asarray(worn)) + .62 * dull + .10 * c * sheet + .30 * sun, 0, .85)
    tone = (.80 + .20 * a) * (1 - .34 * sun) * (1 + .03 * wire)
    warm = np.stack([1 + (b - .5) * .035, np.ones_like(b), 1 - (b - .5) * .06], -1)
    base = np.where((brass > silver)[..., None], V(*F0["brass"]), V(*F0["silver"])) * np.minimum(tone, 1)[..., None] * warm
    old = np.where((brass > silver)[..., None], V(.36, .23, .10), V(.34, .315, .275))
    metal = mix(base, old, dirt)
    metal = metal * (1 - .80 * cut)[..., None]
    black = mix(V(.0098, .0093, .0104), V(.0215, .0200, .0200), mid[..., 1])
    rough = np.clip(sheet * (.21 + .07 * b) + wire * .15 + sun * .40 + (1 - np.clip(sheet + wire + sun, 0, 1)) * .24, 0, 1)
    rough = rough + .20 * dull + .14 * hollow + .22 * cut + (fine[..., 0] - .5) * .06 - .06 * np.asarray(worn)
    rough = rough * on + (ground + (fine[..., 1] - .5) * .15 + (mid[..., 0] - .5) * .06) * (1 - on)
    return black + (metal - black) * on[..., None], np.clip(rough, .08, .9), on * (1 - .5 * cut), s


def save(me, name, colour, rough, metal, slope, metres, table, glow=None, cut=None, **more):
    out = ROOMS / me
    out.mkdir(parents=True, exist_ok=True)
    c = (np.clip(srgb(colour), 0, 1) * 255 + .5).astype(np.uint8)[::-1]
    grey = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)[::-1])
    if cut is not None:
        c = np.dstack([c, (np.clip(cut, 0, 1) * 255 + .5).astype(np.uint8)[::-1]])
    Image.fromarray(c).save(out / f"{name}-colour.png", compress_level=2)
    grey(rough).save(out / f"{name}-rough.png", compress_level=2)
    k = float(np.clip(np.percentile(np.abs(slope[::3, ::3]), 99.9) / .9, .004, 1))
    n = np.dstack([-slope / k, np.ones(slope.shape[:2], np.float32)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    Image.fromarray(((n * .5 + .5) * 255 + .5).astype(np.uint8)[::-1]).save(out / f"{name}-normal.png", compress_level=2)
    q = {"metres": [round(float(m), 5) for m in metres], "colour": f"{name}-colour.png", "rough": f"{name}-rough.png", "normal": f"{name}-normal.png", "normalScale": round(k, 4)}
    if np.ndim(metal) == 0:
        q["metal"] = metal
    else:
        grey(metal).save(out / f"{name}-metal.png", compress_level=2)
        q["metal"] = f"{name}-metal.png"
    if glow is not None:
        grey(glow[0]).save(out / f"{name}-glow.png", compress_level=2)
        q |= {"glow": f"{name}-glow.png", "glowColour": [round(float(v), 3) for v in glow[1]]}
    if cut is not None:
        q["cut"] = .5
    low = BELLS / "skins" / me / "low"
    low.mkdir(parents=True, exist_ok=True)
    for f in [v for v in q.values() if isinstance(v, str)]:
        im = Image.open(out / f)
        n = max(1, math.ceil(max(im.size) / 2048))
        (im.reduce(n) if n > 1 else im).save(low / f, compress_level=1)
    table[name] = q | more
    print(name, c.shape, "metres", q["metres"], "relief", q["normalScale"], "rough", np.percentile(rough[::7, ::7], [5, 50, 95]).round(3), flush=True)


def windows(jobs):
    todo = []
    for svg, x0, y0, px, window, size, out in jobs:
        t = Path(svg).read_text(encoding="utf-8")
        head, rest = t.split(">", 1)
        H = float(re.search(r'viewBox="[\d.\-]+ [\d.\-]+ [\d.]+ ([\d.]+)"', head).group(1))
        top = float(re.search(r'viewBox="[\d.\-]+ ([\d.\-]+) ', head).group(1))
        x, y, w, h = window
        head = f'<svg xmlns="http://www.w3.org/2000/svg" width="{size[0]}" height="{size[1]}" preserveAspectRatio="none" viewBox="{(x - x0) / px:.4f} {top + H - (y + h - y0) / px:.4f} {w / px:.4f} {h / px:.4f}"'
        f = Path(out).with_suffix(".svg")
        f.write_text(head + ">" + rest, encoding="utf-8")
        todo.append([str(f), str(out)])
    from kit import raster
    done = []
    for i in range(0, len(todo), 4):
        raster(todo[i:i + 4])
    for (svg, x0, y0, px, window, size, out), (f, _) in zip(jobs, todo):
        done.append(np.fromfile(out, np.uint8).reshape(size[1], size[0], 3)[::-1])
        Path(out).unlink()
        Path(f).unlink()
    return done


def black(me, table, name="black", tile=2.4, n=1024, warm=False):
    A = Area(n, n, tile / n)
    mid, fine = A.stain(tile / 2, 0, (.4, .1)), A.stain(tile / 8, 0, (.3, .7))
    c = mix(V(.010, .0097, .011), V(.028, .026, .026), mid[..., 1])
    save(me, name, c, .42 + .14 * fine[..., 0], .15 * mid[..., 0], A.slope("beat", tile / 2, .16) + A.slope("rub", tile / 4, 1.0), (tile, tile), table)


def polish(me, table, name="polish", tile=1.3, n=512):
    A = Area(n, n, tile / n)
    q = A.stain(tile, 0)
    save(me, name, np.broadcast_to(V(.010, .0098, .011), (n, n, 3)), .07 + .08 * q[..., 0], 0, A.slope("plan", tile, .01), (tile, tile), table)


def ring(me, table, name="ring", metal="silver", old=(.46, .42, .37), tile=1.0, n=1024, rough=(.16, .36)):
    A = Area(n, n, tile / n)
    m = smooth(.42, .95, A.stain(tile, 0, (.2, .3))[..., 1])
    save(me, name, mix(V(*F0[metal]), V(*old), m), rough[0] + (rough[1] - rough[0]) * m, 1, A.slope("rub", tile / 2, 1.0), (tile, tile), table)


def pearl(me, table, name="pearl", colour=(1, .78, .50), power=24):
    n = (16, 16)
    save(me, name, np.broadcast_to(V(.9, .8, .66), (*n, 3)), np.full(n, .35, np.float32), 0, np.zeros((*n, 2), np.float32), (.05, .05), table, glow=(np.ones(n, np.float32), V(*colour) * power))
