import json
import sys

import numpy as np
from PIL import Image

from form import BELLS
from web import ROOMS

Image.MAX_IMAGE_PIXELS = None


def shade(me, name, box=None, wide=700):
    q = json.loads((BELLS / "skins" / me / "table.json").read_text())[name]
    def get(k, mode):
        im = Image.open(ROOMS / me / q[k])
        W, H = im.size
        b = [int(v * s) for v, s in zip(box or (0, 0, 1, 1), (W, H, W, H))]
        im = im.crop(b).convert(mode)
        return np.asarray(im.resize((wide, int(wide * (b[3] - b[1]) / (b[2] - b[0]) * (q["metres"][1] / H) / (q["metres"][0] / W))), Image.LANCZOS), np.float32) / 255
    c = get("colour", "RGBA")
    a, c = c[..., 3], np.where(c[..., :3] > .04045, ((c[..., :3] + .055) / 1.055) ** 2.4, c[..., :3] / 12.92)
    n = get("normal", "RGB") * 2 - 1
    n[..., :2] *= q["normalScale"]
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    r = get("rough", "L")
    ref = 2 * n[..., 2:] * n - [0, 0, 1]
    m = get("metal", "L") if isinstance(q["metal"], str) else np.full(r.shape, float(q["metal"]))
    env = np.full((*r.shape, 3), .05)
    s = 2 / np.maximum(r, .1) ** 2.6
    for d, col, wide_ in (((-.55, .62, .56), (1.5, 1.35, 1.1), 1), ((.75, .1, .6), (.28, .34, .5), .4), ((-.1, -.7, .6), (.55, .34, .2), .5)):
        d = np.array(d) / np.linalg.norm(d)
        k = np.clip(ref @ d, 0, 1) ** (s * wide_ * .5 + 1) * (s * .5 * wide_ + 2) * .16
        env += np.minimum(k, 14)[..., None] * col
    dif = np.clip(n @ (np.array([-.55, .62, .56]) / np.linalg.norm([-.55, .62, .56])), 0, 1)[..., None] * [1.2, 1.1, .95] + .12
    o = c * env * m[..., None] + (1 - m[..., None]) * (c * dif + .04 * env)
    o = o / (1 + o * .55)
    o = np.where(o > .0031308, 1.055 * np.maximum(o, 1e-9) ** (1 / 2.4) - .055, o * 12.92)
    o = o * a[..., None] + np.array([.10, .13, .22]) * (1 - a[..., None]) if q.get("cut") else o
    return (o.clip(0, 1) * 255).astype(np.uint8)


if __name__ == "__main__":
    me, out, *q = sys.argv[1:]
    row, rows, high = [], [], 0
    for s in q:
        if s == "+":
            rows.append(row)
            row = []
            continue
        name, *b = s.split("@")
        wide = int(b.pop()) if len(b) in (1, 5) else 700
        row.append(shade(me, name, [float(v) for v in b] if b else None, wide))
    rows.append(row)
    ims = []
    for r in rows:
        h = max(a.shape[0] for a in r)
        ims.append(np.concatenate([np.pad(a, ((0, h - a.shape[0]), (0, 8), (0, 0))) for a in r], 1))
    w = max(a.shape[1] for a in ims)
    Image.fromarray(np.concatenate([np.pad(a, ((0, 8), (0, w - a.shape[1]), (0, 0))) for a in ims])).save(BELLS / "see" / out)
