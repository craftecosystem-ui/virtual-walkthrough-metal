import sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
src, out = sys.argv[1], sys.argv[2]
a = np.asarray(Image.open(src))
r, g, t = a[..., 0:1] / 255., a[..., 1:2] / 255., .72 + .28 * a[..., 2:3] / 255.
s = np.array([14, 13, 15.]) * (1 - r - g).clip(0, 1) + r * t * np.array([232, 230, 224.]) + g * t * np.array([214, 170, 92.])
im = Image.fromarray(s.clip(0, 255).astype(np.uint8))
w, h = im.size
im.resize((w // 4, h // 4), Image.LANCZOS).save(out + ".png")
im.crop((w // 2 - 1100, h - 2500, w // 2 + 1100, h)).resize((1320, 1500), Image.LANCZOS).save(out + "-low.png")
