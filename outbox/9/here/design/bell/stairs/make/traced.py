import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from views import HERE, LUMA, blocks

x, y = (np.array(v) for v in json.loads((HERE / "shapes/tone.json").read_text()))
box = HERE / "shapes/trace"
tone = lambda v: np.interp(np.log(np.maximum(v, 1e-6)), np.log(x), y)
against = "against" in sys.argv
rows = []
for me in [a for a in sys.argv[1:] if a != "against"]:
    for f in sorted(box.glob(f"{me}-*.f32")):
        w, h = json.loads(f.with_suffix(".json").read_text())
        a = np.frombuffer(f.read_bytes(), np.float32).reshape(h, w, 3)
        L = a @ LUMA
        p = np.pad(L, 1, mode="edge")
        soft = np.mean(np.minimum(np.stack([p[1 + j:h + 1 + j, 1 + i:w + 1 + i] for j in (-1, 0, 1) for i in (-1, 0, 1)]), .3), 0)
        b = np.sort(blocks(L, 2).ravel())
        n = len(b)
        ratio = b[int(.95 * n):int(.99 * n)].mean() / b[int(.10 * n):int(.60 * n)].mean()
        s = tone(soft)
        print(f"{f.stem}: reckoned {(s > 12).mean():6.1%} over 12, darkest tenth {np.percentile(s, 10):5.1f}, middle {np.median(s):5.1f}, pools {ratio:4.1f}")
        if against and (HERE / f"renders/{f.stem}.npy").exists():
            r = np.load(HERE / f"renders/{f.stem}.npy").astype(float) @ LUMA
            print("   light at 10 25 50 75 90 95 99 %, card:", np.percentile(blocks(r), [10, 25, 50, 75, 90, 95, 99]).round(4), " here:", np.percentile(L, [10, 25, 50, 75, 90, 95, 99]).round(4))
        k = tone(L)[..., None] / 255 * (a / np.maximum(L, 1e-6)[..., None]) ** .6
        rows.append(Image.fromarray((np.clip(k, 0, 1) * 255).astype(np.uint8)).resize((640, 360), Image.BICUBIC))
if rows:
    c = 3 if len(rows) > 4 else 2
    A = Image.new("RGB", (640 * c, 360 * -(-len(rows) // c)))
    for i, q in enumerate(rows):
        A.paste(q, (i % c * 640, i // c * 360))
    A.save(HERE / "see/traced.jpg", quality=90)
