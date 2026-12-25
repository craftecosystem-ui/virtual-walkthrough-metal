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
    h_ = .0035 * (a - .5) + .00022 * (b - .5)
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
    rim = np.maximum(np.exp(-((v - .076) / .006) ** 2), np.exp(-((u - .050) / .006) ** 2) * (1 - flat))
    worn = np.clip(rivet * 1.1 + rim * bend(.25, .6, b) + strap * .10 * bend(.45, .8, b), 0, 1)
    grime = np.clip(edge * .9 + .5 * bend(.5, .85, 1 - a) * (1 - strap), 0, 1)
    polish = bend(.38, .72, big((1.5, 44, 3)) + .25 * (c - .5)) * (1 - strap) * (1 - grime)
    crust = edge * bend(.60, .64, c * .5 + b * .5)
    V = lambda *q: np.array(q, np.float32)
    t = lambda q: q[..., None]
    col = V(.080, .037, .036) * t(1 + .18 * tone) * t(.70 + .60 * b)
    col = col + (V(.118, .056, .050) - col) * t(polish * .7)
    col = col + (V(.40, .215, .165) - col) * t(worn * .85)
    col = col + (V(.022, .014, .012) - col) * t(grime * .8)
    col = col + (V(.060, .165, .145) - col) * t(crust * .8)
    rough = .47 + .04 * tone + .10 * (b - .5) - .19 * polish - .24 * worn + .12 * grime
    metal = .95 - .30 * grime - .5 * crust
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


def trial(out, wash=5.0, lamp=90.0, wide=11.0, eye=(0, 1.62, 11.0), n=760, aniso=.7, room=.85):
    """The wall as the eye in a bell sees it, reckoned without Blender: the strip under the cornice, four lamps, brushed metal."""
    read = [np.asarray(Image.open(HERE / f"{q}.png"), np.float32)[::-1] / 255 for q in ("core", "core-colour", "core-more")]
    y, x = np.meshgrid(np.linspace(.35, 2.95, int(n * 2.6 / wide), dtype=np.float32), np.linspace(-wide / 2, wide / 2, n, dtype=np.float32), indexing="ij")
    at = (((y + .4) / SIZE[1] % 1 * read[0].shape[0]).astype(int), ((x + 3.3) / SIZE[0] % 1 * read[0].shape[1]).astype(int))
    s, c, more = (q[at] for q in read)
    c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
    N = unit(np.stack([-(s[..., 0] - .5) * 2 * STEEP, -(s[..., 1] - .5) * 2 * STEEP, np.ones(x.shape)], -1))
    P = np.stack([x, y, 0 * x], -1)
    E = unit(np.array(eye) - P)
    U = unit(np.array([1.0, 0, 0]) - N * N[..., :1])
    W = np.cross(N, U)
    k = np.sqrt(1 - .9 * aniso)
    au, aw = np.maximum(more[..., 0] ** 2 * k, 1e-3), np.maximum(more[..., 0] ** 2 / k, 1e-3)
    dot = lambda a, b: (a * b).sum(-1)
    total = np.zeros((*x.shape, 3), np.float32)
    lights = [((q, 4.05, z), (0, -1, 0), wash * .2 * .8, (1, .74, .46)) for q in np.arange(-8, 8.1, .8) for z in (.2, .4)]
    lights += [((q, 1.87, .42), None, lamp * .155 * .20, (1, .50, .19)) for q in (-6.4, -3.7, 3.7, 6.4)]
    ne = np.clip(dot(N, E), 1e-3, 1)
    for p, face, power, tint in lights:
        L = np.array(p) - P
        d2 = (L ** 2).sum(-1)
        L /= np.sqrt(d2)[..., None]
        nl = np.clip(dot(N, L), 0, 1)
        H = unit(L + E)
        D = 1 / (np.pi * au * aw * ((dot(H, U) / au) ** 2 + (dot(H, W) / aw) ** 2 + dot(H, N) ** 2) ** 2)
        a2 = au * aw
        G = 1 / ((nl + np.sqrt(a2 + (1 - a2) * nl ** 2)) * (ne + np.sqrt(a2 + (1 - a2) * ne ** 2)))
        F = c + (1 - c) * (1 - np.clip(dot(H, E), 0, 1))[..., None] ** 5
        e = power * (np.clip(-dot(L, np.array(face)), 0, 1) if face else 1) / d2 * nl
        m = more[..., 1:2]
        total += (e[..., None] * (F * (D * G)[..., None] * m + (1 - m) * c / np.pi)) * np.array(tint, np.float32)
    total += c * room * np.array([1, .72, .18])
    v = total * 2 ** .6
    v = np.clip(1.25 * v / (1 + 1.05 * v), 0, 1)
    v = np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055)
    Image.fromarray((v * 255).astype(np.uint8)[::-1]).save(out, quality=90)


if __name__ == "__main__":
    skin(True)
    if len(sys.argv) > 1:
        trial(sys.argv[1], *map(float, sys.argv[2:4]))
