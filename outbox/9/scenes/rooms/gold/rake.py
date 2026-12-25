import json
import sys

import numpy as np
from PIL import Image

from form import BELLS, ROOMS


def rake(name, box, wide=900, foot=False):
    q = json.loads((BELLS / "skins/gold/table.json").read_text(encoding="utf-8"))[name]
    at = ROOMS / "gold"
    im = lambda k, m: Image.open(at / q[k]).convert(m)
    W, H = q["metres"]
    c = im("colour", "RGB")
    k = c.size[0] / W
    cut = tuple(int(v * k) for v in (box[0], H - box[3], box[2], H - box[1]))
    size = (wide, int(wide * (box[3] - box[1]) / (box[2] - box[0])))
    get = lambda a, m: np.asarray(im(a, m).crop(cut).resize(size, Image.LANCZOS), np.float32) / 255
    F, r = get("colour", "RGB") ** 2.2, get("rough", "L")[..., None]
    n = get("normal", "RGB") * 2 - 1
    n[..., :2] *= q["normalScale"]
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    x, y = np.meshgrid(np.linspace(box[0], box[2], size[0]), np.linspace(box[3], box[1], size[1]))
    P = np.stack([x, y, 0 * x], -1)
    mid = np.array([(box[0] + box[2]) / 2, (box[1] + box[3]) / 2, 0])
    unit = lambda a: a / np.linalg.norm(a, axis=-1, keepdims=True)
    dot = lambda a, b: np.maximum((a * b).sum(-1, keepdims=True), 1e-4)
    v = unit(mid + ([0, -3.5, 12.0] if foot else [0, -2.2, 4.5]) - P)
    lamps = (([-1.2, -6.0, .9], 420.0), ([0, -6.0, .9], 420.0), ([1.2, -6.0, .9], 420.0)) if foot else (([.3, -2.6, 1.0], 5.0), ([-1.5, 3.0, 5.0], 9.0))
    out = F * .10
    for o, p in lamps:
        d = mid + o - P
        l = unit(d)
        h = unit(l + v)
        a = r ** 2
        D = a ** 2 / (np.pi * (dot(n, h) ** 2 * (a ** 2 - 1) + 1) ** 2)
        g = (r + 1) ** 2 / 8
        G = 1 / ((dot(n, l) * (1 - g) + g) * (dot(n, v) * (1 - g) + g) * 4)
        S = F + (1 - F) * (1 - dot(v, h)) ** 5
        out = out + D * G * S * dot(n, l) * p * np.array([1, .86, .66]) / (d ** 2).sum(-1, keepdims=True)
    return Image.fromarray((np.clip(1 - np.exp(-1.6 * out), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))


if __name__ == "__main__":
    rake(sys.argv[2], [float(v) for v in sys.argv[3].split(",")], foot="foot" in sys.argv).save(sys.argv[1], quality=90)
