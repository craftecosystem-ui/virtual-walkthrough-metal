"""Turns a drawing of the kit into pictures, with nothing but Pillow: silver, its own number for every piece, wire, and fine cuts."""
import numpy as np
from PIL import Image, ImageDraw

from kit import Sheet


def pixels(s, w, h, over=2, wrap=False):
    """Four pictures of h by w points, lowest row first: where silver lies, which piece it is, where it is wire, where it is cut."""
    W, H = w * over, h * over
    kx, ky = W / s.wide, H / s.high
    ims = [Image.new("L", (W, H), 0) for _ in range(4)]
    pens = [ImageDraw.Draw(i) for i in ims]
    shifts = (-W, 0, W) if wrap else (0,)
    for kind, P, k, tag, wide, mode in s.items:
        q = np.stack([(P[:, 0] - s.x0) * kx, (P[:, 1] - s.y0) * ky], 1)
        lo, hi = q[:, 0].min() - 9, q[:, 0].max() + 9
        for d in shifts:
            if hi + d < 0 or lo + d > W:
                continue
            e = [(float(x) + d, float(y)) for x, y in q]
            values = {"k": ((0, 0), (2, 0), (3, 0)), "e": ((3, 255),)}.get(k) or ((0, 255), (1, max(1, int(tag))), (2, 255 if mode == "wire" else 0), (3, 0))
            for i, v in values:
                if kind == "p":
                    pens[i].polygon(e, fill=v)
                else:
                    pens[i].line(e, fill=v, width=max(1, int(round(wide * kx))), joint="curve")
    out = []
    for i, im in enumerate(ims):
        out.append(np.asarray(im.resize((w, h), Image.NEAREST) if i == 1 else im.reduce(over), np.float32) / 255)
    return out


__all__ = ["Sheet", "pixels"]
