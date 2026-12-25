import json
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import label

from coat import WEB

for d in sorted((WEB / "skins").iterdir()):
    f = d / "skin.json"
    q = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    if "deep" not in q:
        continue
    im = Image.open(d / q["deep"]).convert("L")
    k = max(1, max(im.size) // 1200)
    a = np.asarray(im)[::k, ::k] > 127
    n = label(np.tile(a, (3, 3)), np.ones((3, 3)))[0]
    h, w = a.shape
    size = np.bincount(n.ravel())
    size[0] = 0
    main = size.argmax()
    mid = n[h:2 * h, w:2 * w]
    loose = [i for i in np.unique(mid) if i and i != main and size[i] < .1 * size[main]]
    print(f"{d.name}: {len(loose)} loose pieces, {np.isin(mid, loose).mean():.2%} of the surface")
