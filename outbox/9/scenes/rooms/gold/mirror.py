import json
import math
import sys

import numpy as np
from PIL import Image

from base import BAY, F, FRINGE, V0
from form import BELLS, ROOMS

TAU = 2 * math.pi
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
Y = np.linspace(2.2, 16.4, 60)
R = np.interp(Y, F.y, F.rin) * .97
GOLD = np.array([1.0, .77, .34])
LIGHT = np.array([1, .94, .84])


def agx(x):
    A = np.array([[.842479, .0784336, .0792237], [.0423282, .878469, .0791661], [.0423756, .0784336, .879142]])
    B = np.array([[1.19688, -.0980209, -.0990297], [-.0528969, 1.15190, -.0989612], [-.0529716, -.0980434, 1.15107]])
    v = np.clip((np.log2(np.maximum(x @ A.T, 1e-10)) + 12.47393) / 16.5, 0, 1)
    v = 15.5 * v ** 6 - 40.14 * v ** 5 + 31.96 * v ** 4 - 6.868 * v ** 3 + .4298 * v ** 2 + .1191 * v - .00232
    v = np.maximum(v, 0)
    y = (v @ [.2126, .7152, .0722])[..., None]
    v = y + (v ** 1.25 - y ** 1.25) * 1.12 + y ** 1.25 - y
    return np.clip(v @ B.T, 0, 1)


COOL = np.array([.70, .92, 1.0])


def band(P, D, r, y0, y1, inward, n, fill):
    a = (D[..., [0, 2]] ** 2).sum(-1)
    b = (P[..., [0, 2]] * D[..., [0, 2]]).sum(-1)
    c = (P[..., [0, 2]] ** 2).sum(-1) - r * r
    d = np.maximum(b * b - a * c, 0)
    t = (-b + np.where(inward, 1, -1) * np.sqrt(d)) / np.maximum(a, 1e-9)
    X = P + D * t[..., None]
    g = (np.arctan2(X[..., 0], -X[..., 2]) / TAU * n) % 1
    return (b * b > a * c) & (t > .05) & (X[..., 1] > y0) & (X[..., 1] < y1) & (np.abs(g - .5) < fill / 2)


def seen(P, D, wash, pearl, low=0.0, high=0.0, floor=(.050, .030, .018)):
    out = np.zeros_like(D)
    t = np.full(D.shape[:-1], 60.0)
    for _ in range(9):
        X = P + D * t[..., None]
        r = np.hypot(X[..., 0], X[..., 2])
        out_ = (r > np.interp(X[..., 1], Y, R, left=11.5, right=0)) | (X[..., 1] < 0) | (X[..., 1] > 16.4)
        t = np.where(out_, t * .62, t)
    X = P + D * t[..., None]
    r, y, a = np.hypot(X[..., 0], X[..., 2]), X[..., 1], np.arctan2(X[..., 0], -X[..., 2])
    bay = (a / TAU * 24) % 2
    red = (bay > 1.18) & (bay < 1.82) & (y > 4.7) & (y < 8.6)
    wall = GOLD ** 2.6 * LIGHT * (.30 - .20 * smooth(6, 12, y))[..., None]
    wall = np.where(red[..., None], [.030, .0018, .0025], wall)
    wall = np.where((y < FRINGE)[..., None], [.035, .024, .016], wall)
    sky = np.where((np.cos(a) > -.2)[..., None], np.array([.85, .46, .26]), np.array([.060, .034, .018]))
    wall = np.where((y < 2.45)[..., None], sky, wall)
    ground = np.array(floor) * (1 + 1.5 * np.exp(-(r / 4) ** 2))[..., None]
    out = np.where((y < .25)[..., None], ground, wall)
    k = -P @ [0, 1, 0] / np.minimum(D[..., 1], -1e-6)
    Q = P + D * k[..., None]
    a, r = np.arctan2(Q[..., 0], -Q[..., 2]), np.hypot(Q[..., 0], Q[..., 2])
    s = ((a / TAU * 24) % 1 - .5) * TAU / 24 * r
    c = -D @ unit(np.array([0, 7.8, .6]))
    out = np.where(((np.abs(r - 9.9) < .05) & (np.abs(s) < .5) & (D[..., 1] < 0))[..., None], LIGHT * wash * 150 * np.clip((c - .848) / .10, 0, 1)[..., None], out)
    O = np.array([0, 6.17, 0]) - P
    b = (O * D).sum(-1)
    d = np.sqrt(np.maximum((O * O).sum(-1) - b * b, 0))
    out = np.where(((d < .46) & (b > 0))[..., None], np.array(pearl), out)
    m = (O - [0, -1.3, 0])
    b = (m * D).sum(-1)
    d2 = np.sqrt(np.maximum((m * m).sum(-1) - b * b, 0))
    out = np.where(((d2 < 1.2) & (b > 0) & (d >= .46))[..., None], GOLD * .20, out)
    out = out + band(P, D, 10.1, 2.45, 3.75, True, 8, .8)[..., None] * COOL * low
    return out + band(P, D, 1.9, 6.4, 10.2, False, 6, .85)[..., None] * COOL * high


def mirror(name, box, eye, wide=300, samples=16, wash=1.0, pearl=(7, 5.6, 3.8), **k_):
    q = json.loads((BELLS / "skins/gold/table.json").read_text(encoding="utf-8"))[name]
    im = lambda k, m: Image.open(ROOMS / "gold" / q[k]).convert(m)
    W, high = q["metres"]
    k = im("colour", "RGB").size[0] / W
    cut = tuple(int(v * k) for v in (box[0], high - box[3], box[2], high - box[1]))
    size = (wide, int(wide * (box[3] - box[1]) / (box[2] - box[0])))
    get = lambda a, m: np.asarray(im(a, m).crop(cut).resize(size, Image.LANCZOS), np.float32) / 255
    f0, rough = get("colour", "RGB") ** 2.2, get("rough", "L")
    n = get("normal", "RGB") * 2 - 1
    n[..., :2] *= q["normalScale"]
    n = unit(n)
    u, v = np.meshgrid(np.linspace(box[0], box[2], size[0]) - BAY / 2, np.linspace(box[3], box[1], size[1]))
    y = np.asarray(F.y_of_q((v + V0) / F.ref))
    r = np.interp(y, F.y, F.rin)
    a = u / F.ref
    P = np.stack([r * np.sin(a), y, -r * np.cos(a)], -1)
    lean = np.arctan(-np.gradient(np.interp(F.y, F.y, F.rin), F.y))
    e = np.interp(y, F.y, lean)
    side = np.stack([np.cos(a), 0 * a, np.sin(a)], -1)
    N = np.stack([-np.sin(a) * np.cos(e), -np.sin(e), np.cos(a) * np.cos(e)], -1)
    up = np.cross(N, side)
    up *= np.sign(up[..., 1:2])
    M = unit(side * n[..., :1] + up * n[..., 1:2] + N * n[..., 2:])
    view = unit(np.array(eye, float) - P)
    rng = np.random.default_rng(1)
    total = np.zeros_like(P)
    t1 = unit(np.cross(M, [0, 1.0, .01]))
    t2 = np.cross(M, t1)
    for i in range(samples):
        x, z = (i + rng.random(a.shape)) / samples, rng.random(a.shape)
        al = rough ** 2
        th = np.arctan(al * np.sqrt(x / np.maximum(1 - x, 1e-4)))
        ph = TAU * z
        h = t1 * (np.sin(th) * np.cos(ph))[..., None] + t2 * (np.sin(th) * np.sin(ph))[..., None] + M * np.cos(th)[..., None]
        d = 2 * (view * h).sum(-1, keepdims=True) * h - view
        ok = (d * M).sum(-1) > 0
        fresnel = f0 + (1 - f0) * (1 - np.clip((view * h).sum(-1, keepdims=True), 0, 1)) ** 5
        total += np.minimum(seen(P, d, wash, pearl, **k_) * fresnel * ok[..., None], 12)
    return Image.fromarray((agx(total / samples) * 255).astype(np.uint8))


if __name__ == "__main__":
    box = [float(v) for v in sys.argv[3].split(",")]
    eye = [float(v) for v in sys.argv[4].split(",")]
    mirror(sys.argv[2], box, eye).save(sys.argv[1], quality=92)
