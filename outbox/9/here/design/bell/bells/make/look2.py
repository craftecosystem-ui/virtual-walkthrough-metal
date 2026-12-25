import sys
import numpy as np
from PIL import Image
import paint
from form import BELLS
S = BELLS / "skins/bidri"


def tone(a, b):
    a, b = a[::-1] / 255., b[::-1] / 255.
    on = (a[..., :1] + a[..., 1:2]).clip(0, 1)
    t = .72 + .28 * a[..., 2:3] / np.maximum(on, .3)
    im = np.array([17, 16, 17.]) * (1 - on) + a[..., :1] * t * np.array([226, 223, 215.]) + a[..., 1:2] * t * np.array([214, 170, 92.])
    im = im * (1 - .6 * b[..., 2:3])
    im = im * (1 - .16 * b[..., 1:2]) + b[..., :1] * 18
    return Image.fromarray(im.clip(0, 255).astype(np.uint8))


if sys.argv[1] == "hem":
    q = []
    for k in (0, 1):
        w = (-.1, 0, 4.45, 1.4)
        size = (2400, 755)
        a, b = paint.windows([(S / f"{n}{k}.svg", -4.6, -.05, .0012, w, size, S / f"{n}.raw") for n in ("hem", "hemkind")])
        q.append(np.asarray(tone(a, b)))
    Image.fromarray(np.concatenate(q)).save("../see/hem.png")
else:
    x, y, w, h, pw = [float(v) for v in sys.argv[2:7]] if len(sys.argv) > 2 else (-4.35, 1.3, 8.7, 8.2, 780)
    q = []
    size = (int(pw), int(round(pw * h / w)))
    for k in [int(v) for v in sys.argv[1].split(",")]:
        a, b = paint.windows([(S / f"{n}{k}.svg", -4.8, 0, .0032, (x, y, w, h), size, S / f"{n}.raw") for n in ("wall", "kind")])
        q.append(np.asarray(tone(a, b)))
    n = 4 if len(q) > 4 else len(q)
    Image.fromarray(np.concatenate([np.concatenate(q[i:i + n], 1) for i in range(0, len(q), n)])).save("../see/walls.png")
