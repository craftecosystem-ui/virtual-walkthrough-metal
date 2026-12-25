import json, sys
import numpy as np
from PIL import Image
from scipy.ndimage import median_filter
D = sys.argv[1]
q, m = np.load(D + "/tone.npy")
J = json.load(open(D + "/see.json")); w, h = J["size"]
sheet = []
print("view          under 8  under 16  tenth | parts under 8: share of the view, name")
for s in J["shots"]:
    a = np.fromfile(f"{D}/{s['name']}.f32", np.float32).reshape(h, w, 4)
    t = np.interp(np.log2(np.maximum(a[..., :3] @ [.2126, .7152, .0722], 1e-5)), q, m)
    t[a[..., 3] < 0] = 0
    f = median_filter(t, 3); k = a[..., 3].astype(int)
    z = {n: ((f < 8) & (k == i)).mean() for i, n in enumerate(J["skins"])}; z["open"] = (k < 0).mean()
    own = {n: ((f < 8) & (k == i)).sum() / max(1, (k == i).sum()) for i, n in enumerate(J["skins"])}
    print(f"{s['name']:13s} {(f < 8).mean():6.1%} {(f < 16).mean():6.1%}  {np.percentile(f, 10):4.0f}  | " + ", ".join(f"{n} {v:.1%} (of its own {own.get(n, 1):.0%})" for n, v in sorted(z.items(), key=lambda x: -x[1])[:4] if v > .004))
    sheet.append(np.clip(f, 0, 255))
while len(sheet) % 4: sheet.append(sheet[0] * 0)
Image.fromarray(np.concatenate([np.concatenate(sheet[i:i + 4], 1) for i in range(0, len(sheet), 4)]).astype(np.uint8)).save(D + "/views.png")
