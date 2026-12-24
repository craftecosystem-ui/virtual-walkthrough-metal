import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, uniform_filter

Image.MAX_IMAGE_PIXELS = None
HERE = Path(__file__).resolve().parents[1]
LUM = np.array([.2126, .7152, .0722], np.float32)
TABLE = (lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4))(np.arange(256) / 255.0).astype(np.float32)
enc = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
ramp = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, k: a + (b - a) * k


def inside(z, m, n=2048):
    from PIL import ImageDraw
    im = Image.new("1", (n, n)); d = ImageDraw.Draw(im)
    for t in (z["T"][z["I"][z["M"] == m]] % 1.0000001 * n).reshape(-1, 6):
        if max(t[0], t[2], t[4]) - min(t[0], t[2], t[4]) < n / 2:
            d.polygon(t.tolist(), fill=1, outline=1)
    return im


class Work:
    def __init__(self, key, m=0):
        self.d, self.m = HERE / "kit" / key, m
        z = np.load(self.d / "mesh.npz")
        self.c = self.colour("colour")
        self.n = self.c.shape[0]
        self.on = np.asarray(inside(z, m).resize((self.n, self.n)))
        self.key = key

    def colour(self, kind):
        return TABLE[np.asarray(Image.open(self.d / f"{self.m}_{kind}.png").convert("RGB"))]

    def grey(self, kind):
        return np.asarray(Image.open(self.d / f"{self.m}_{kind}.png").convert("L")).astype(np.float32) / 255

    def tone(self, c, to, gamma=1.0, vivid=1.0, lo=.08, hi=6.0):
        med = np.median(c[self.on][::37], 0)
        q = np.log(np.maximum(c / med, 1e-3)).astype(np.float32)
        g = q @ LUM
        return np.exp(np.clip(g[..., None] * gamma + (q - g[..., None]) * vivid, np.log(lo), np.log(hi))) * np.array(to, np.float32)

    def save(self, colour, rough, metal):
        k = distance_transform_edt(~self.on, return_distances=False, return_indices=True)
        b = (np.clip(enc(np.clip(colour, 0, 1)), 0, 1) * 255 + .5).astype(np.uint8)[k[0], k[1]]
        Image.fromarray(b).save(self.d / f"{self.m}_even.png", compress_level=2)
        for name, v in (("shine", rough), ("skin", metal)):
            v = np.broadcast_to(np.asarray(v, np.float32), self.on.shape)
            Image.fromarray((np.clip(v, 0, 1) * 255 + .5).astype(np.uint8)[k[0], k[1]]).save(self.d / f"{self.m}_{name}.png", compress_level=2)
        s = lambda v: np.percentile(np.broadcast_to(np.asarray(v, np.float32), self.on.shape)[self.on][::37], [5, 50, 95]).round(3).tolist()
        print(self.key, self.m, "colour", np.median(colour[self.on][::37], 0).round(3).tolist(), "rough", s(rough), "metal", s(metal), "covered", self.on.mean().round(3), flush=True)


def shiva(w):
    c = w.tone(w.c, (.104, .132, .080), 1.0, 1.35)
    red = ramp(c[..., 0] / np.maximum(c[..., 1], 1e-4), .95, 1.35)
    w.save(c, .30 + .62 * w.grey("rough"), .18 + .45 * red)


def somaskanda(w):
    c = w.tone(w.c, (.092, .088, .062), 1.2, 1.3, .1, 3.2)
    l = (c @ LUM) / .087
    w.save(c, .44 + .30 * ramp(l, .55, 1.8), .55 - .42 * ramp(l, .5, 1.4))


def buddha(w):
    w.save(w.tone(w.c, (.235, .162, .066), 1.0, 1.15), .04 + 1.0 * w.grey("rough"), 1.0)


def surya(w):
    w.save(w.tone(w.c, (.350, .236, .092), 1.0, 1.1), .02 + 1.0 * w.grey("rough"), 1.0)


def ewer(w):
    c = w.c
    l = c @ LUM
    white = ramp(c[..., 2] / np.maximum(c[..., 0], 1e-4), .47, .72) * ramp(l, .16, .34)
    q = np.minimum(w.tone(c, (.450, .300, .118), 1.45, 1.35, .05, 2.6), np.array([.90, .70, .36], np.float32))
    q = mix(q, np.clip(l * 1.75, .3, .86)[..., None] * np.array([1.0, .965, .90], np.float32), white[..., None])
    dark = 1 - ramp(q @ LUM, .05, .17)
    w.save(q, mix(.20 + .30 * w.grey("rough"), .62, dark), 1 - .75 * dark)


def uma(w):
    d, s = w.colour("colour"), w.colour("specular")
    l = s @ LUM
    gold = ramp(l, .13, .33) * ramp(s[..., 0] / np.maximum(s[..., 2], 1e-4), 1.35, 2.2)
    e = d @ LUM
    body = np.minimum(d * (np.array([1.75, 1.75, 1.75], np.float32) * (1 - .55 * ramp(e, .05, .20))[..., None]) + .006, .5)
    c = mix(body, np.minimum(s * np.array([1.55, 1.35, 1.05], np.float32), .95), gold[..., None])
    r = 1 - w.grey("gloss")
    w.save(c, np.clip(r * .85 + .02, .2, .75), .10 + .90 * gold)


def basin(w):
    d, s = w.colour("colour"), w.colour("specular")
    c = d * .6 + s
    l = c @ LUM
    k = w.n // 40
    mean = uniform_filter(np.where(w.on, l, 0), k) / np.maximum(uniform_filter(w.on.astype(np.float32), k), 1e-3)
    q = l / np.maximum(mean, 1e-3)
    white = ramp(q, 1.02, 1.42)
    warm = ramp(c[..., 0] / np.maximum(c[..., 2], 1e-4), 1.45, 2.1)
    on = np.maximum(white, warm * ramp(q, .72, 1.0))
    metal = mix(np.array([.86, .835, .79], np.float32), np.array([.80, .58, .27], np.float32), warm[..., None])
    old = np.clip(q, .5, 1.6)[..., None] / 1.35
    w.save(mix(np.array([.030, .029, .028], np.float32) * np.clip(q, .4, 2)[..., None], metal * np.minimum(old, 1), on[..., None]), mix(.44, .27, on), .15 + .85 * on)


def dabba(w):
    c = w.tone(w.c, (.300, .286, .262), 1.35, 1.5)
    r = w.grey("rough")
    dark = 1 - ramp(c @ LUM, .05, .16)
    w.save(c, mix(.22 + .42 * r, .7, dark), 1 - .6 * dark)


def persian(w):
    c = w.c
    l = c @ LUM
    copper = ramp(c[..., 0] / np.maximum(c[..., 2], 1e-4), 1.8, 3.4)
    q = np.minimum(c * np.array([1.0, .95, .88], np.float32) * .92, .9)
    q = mix(q, np.minimum(c * np.array([1.75, 1.35, 1.05], np.float32), .95), copper[..., None])
    dark = 1 - ramp(l, .02, .09)
    w.save(q, mix(mix(.46, .33, copper) + .10 * (1 - ramp(l, .1, .4)), .55, dark), 1 - .7 * dark)


def fangyi(w):
    c = w.tone(w.c, np.median(w.c[w.on][::37], 0) * .72, 1.1, 1.2)
    red = ramp(c[..., 0] / np.maximum(c[..., 1], 1e-4), 1.05, 1.5)
    w.save(c, .66 - .16 * red, .06 + .30 * red)


def bell(w):
    c = w.tone(w.c, (.128, .094, .057), 1.15, 1.2)
    l = (c @ LUM) / .098
    w.save(c, .36 + .22 * ramp(l, .5, 1.6), .80 - .35 * ramp(l, .8, 2.0))


ALL = {"ec12fc2c": shiva, "c4377b02": somaskanda, "dbdf5dff": buddha, "0f5e1ad4": surya, "6a04aa6f": ewer, "596a42bd": uma, "de059263": basin, "81441583": dabba, "42bbd99b": persian, "80446812": fangyi, "fc83df98": bell}
if __name__ == "__main__":
    f = HERE / "make/stands.json"
    st = json.loads(f.read_text(encoding="utf-8"))
    for k in sys.argv[1:] or ALL:
        n = len(json.loads((HERE / "kit" / k / "info.json").read_text(encoding="utf-8"))["materials"])
        for m in range(n):
            ALL[k](Work(k, m))
        st["look"][k] = {"files": {"colour": "even", "rough": "shine", "metal": "skin"}}
    f.write_text(json.dumps(st, indent=1), encoding="utf-8")
