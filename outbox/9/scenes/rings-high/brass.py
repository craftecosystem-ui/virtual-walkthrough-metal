"""Lift the roughness of smooth brass in the skins of the Body or the Voice; everything else is copied as it is.

On Medium and Low the engine takes the gleam of the lamps off metal smoother than .2 and gives it back in full from .3. The brass of the
Body lies across both: the mirrors turned blotchy, and the garland and the door's frame black. In the Voice it was the rim and the boss of the great gongs, the posts and the pillars. body-18a7c43-even-skins.zip is body-18a7c43-skins.zip with
    python brass.py body-18a7c43-skins.zip body-18a7c43-even-skins.zip .285
    python brass.py voice-8fb80bb-even-skins.zip voice-8fb80bb-gong-skins.zip .285
Nothing gets smoother, and what was rougher than about a third stays as it was.
"""
import sys, zipfile, io, hashlib
import numpy as np
from PIL import Image
SMOOTH = [f"body/b-{k}-rough.png" for k in "brass mirror gold line silver petals stand bronze top".split()], [f"voice/v-{k}-rough.png" for k in "gong boss bronze line".split()]
src, out, low = sys.argv[1], sys.argv[2], float(sys.argv[3])
a = zipfile.ZipFile(src); b = zipfile.ZipFile(out, "w"); names = set(a.namelist()); left = set(next(l for l in SMOOTH if names.issuperset(l)))
for i in a.infolist():
    d = a.read(i)
    if i.filename in left:
        left.discard(i.filename); r = np.asarray(Image.open(io.BytesIO(d)).convert("L")).astype(np.float32) / 255
        o = np.maximum(r, low + (r - .14) * .2); print(i.filename, np.percentile(r, [1, 50, 99]).round(2), "->", np.percentile(o, [1, 50, 99]).round(3))
        f = io.BytesIO(); Image.fromarray((o * 255 + .5).astype(np.uint8)).save(f, "PNG", compress_level=9); d = f.getvalue()
    b.writestr(i, d, i.compress_type)
b.close(); assert not left, left; print(hashlib.sha256(open(out, "rb").read()).hexdigest())
