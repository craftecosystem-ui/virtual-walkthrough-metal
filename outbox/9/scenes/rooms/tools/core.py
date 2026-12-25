"""The skin of the core, seen from every bell: cast bronze plates under riveted straps. One tile of 10.21 by 5.20 m, in skins/common:
core.png (slope across, slope up, height), core-colour.png, core-more.png (roughness, metal, height)."""
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

from tiles import HERE, cloud, common

SIZE = (10.21, 5.20)
STEEP = 1.0


def bend(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def draw(w=4096):
    h, (W, H) = w // 2, SIZE
    x, y = (np.arange(w, dtype=np.float32) + .5) / w * W, (np.arange(h, dtype=np.float32) + .5) / h * H
    X, Y = np.meshgrid(x, y)
    rng = np.random.default_rng(4)
    row = np.floor(Y / (H / 4)).astype(int)
    across, up = W / 4, H / 4
    U, Vv = X + across * .5 * (row % 2), Y % up
    plate = (np.floor(U / across).astype(int) % 4) + 4 * row
    u, v = np.minimum(U % across, across - U % across), np.minimum(Vv, up - Vv)
    big = lambda s: np.asarray(Image.fromarray(cloud(1024, *s)).resize((w, h), Image.BICUBIC))
    a, b, c = big((1.7, 41, 2)), big((1.1, 42, 4)), big((.7, 43, 24))
    h_ = .010 * (a - .5) + .0016 * (b - .5) + .00012 * (c - .5)
    flat, tall = 1 - bend(.078, .085, v), 1 - bend(.052, .059, u)
    strap = np.maximum(flat, tall)
    h_ = h_ * (1 - .75 * strap) + .013 * strap + .004 * flat
    edge = np.maximum(np.exp(-((v - .092) / .009) ** 2), np.exp(-((u - .066) / .009) ** 2) * (1 - flat)) * (1 - strap)
    h_ -= .004 * edge
    rivet = np.zeros_like(X)
    for along, off, on in ((X, v - .045, 1.0), (Y, u - .028, 1 - flat)):
        n = round((W if along is X else H) / .1702)
        step = (W if along is X else H) / n
        d = np.hypot((along + step / 2) % step - step / 2, off) / .021
        rivet = np.maximum(rivet, np.sqrt(np.clip(1 - d ** 2, 0, 1)) * on)
    h_ += .012 * rivet
    sx = (np.roll(h_, -1, 1) - np.roll(h_, 1, 1)) / (2 * W / w)
    sy = (np.roll(h_, -1, 0) - np.roll(h_, 1, 0)) / (2 * H / h)
    tone = rng.uniform(-1, 1, 16).astype(np.float32)[plate]
    worn = np.clip(rivet * .9 + strap * .35 * bend(.45, .8, b) + .25 * bend(.62, .9, a), 0, 1)
    grime = np.clip(edge * .9 + .45 * bend(.5, .85, 1 - a) * (1 - strap), 0, 1)
    crust = edge * bend(.60, .64, c * .5 + b * .5)
    V = lambda *q: np.array(q, np.float32)
    t = lambda q: q[..., None]
    col = V(.33, .185, .085) * t(1 + .16 * tone) + V(.05, .02, .0) * t(b - .5)
    col = col + (V(.62, .40, .20) - col) * t(worn * .75)
    col = col + (V(.075, .045, .028) - col) * t(grime * .8)
    col = col + (V(.10, .26, .22) - col) * t(crust * .8)
    rough = .36 + .05 * tone + .10 * (b - .5) - .15 * worn + .22 * grime
    metal = .94 - .35 * grime - .5 * crust
    lo, hi = np.percentile(h_, [.5, 99.8])
    top = (h_ - lo) / (hi - lo)
    img = lambda q: Image.fromarray(np.clip(q * 255 + rng.random(q.shape) - .5, 0, 255).round().astype(np.uint8)[::-1])
    img(np.stack([sx / (2 * STEEP) + .5, sy / (2 * STEEP) + .5, top], -1)).save(HERE / "core.png", compress_level=1)
    img(np.where(col <= .0031308, col * 12.92, 1.055 * np.maximum(col, 1e-9) ** (1 / 2.4) - .055)).save(HERE / "core-colour.png", compress_level=1)
    img(np.stack([rough, metal, top], -1)).save(HERE / "core-more.png", compress_level=1)
    return sx, sy, col, rough


def skin(again=False):
    common()
    if again or not (HERE / "core-more.png").exists():
        draw()
        print("skin of the core in", HERE, flush=True)


if __name__ == "__main__":
    skin(True)
    if len(sys.argv) > 1:
        q = [np.asarray(Image.open(HERE / f"{n}.png").reduce(2), np.float32)[::-1] / 255 for n in ("core", "core-colour", "core-more")]
        n = np.stack([-(q[0][..., 0] - .5) * 2 * STEEP, -(q[0][..., 1] - .5) * 2 * STEEP, np.ones(q[0].shape[:2])], -1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        l = np.array([.25, .80, .55]) / np.linalg.norm([.25, .80, .55])
        k = l + [0, 0, 1]
        g = np.clip(n @ (k / np.linalg.norm(k)), 0, 1) ** (2 / q[2][..., 0] ** 4)
        s = q[1] ** 2.2 * (.25 + 1.1 * np.clip(n @ l, 0, 1)[..., None] + 1.4 * g[..., None])
        Image.fromarray((np.clip(s, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)[::-1]).save(sys.argv[1], quality=88)
