import json, sys
import numpy as np
from PIL import Image
D = sys.argv[1]
J = json.load(open(D + "/see.json")); w, h = J["size"]
Y = np.array([.2126, .7152, .0722])
def load(n):
    a = np.fromfile(f"{D}/{n}.f32", np.float32).reshape(h, w, 4)
    return a[..., :3], a[..., 3].astype(int)
if __name__ == "__main__":
    a, k = load("mid")
    ref = np.asarray(Image.open(sys.argv[2]).convert("RGB").resize((w, h), Image.BOX)).astype(float)
    x, y = np.log2(np.maximum(a @ Y, 1e-5)), ref @ Y
    q = np.quantile(x, np.linspace(0, 1, 41)); m = np.quantile(y, np.linspace(0, 1, 41))
    np.save(D + "/tone.npy", np.stack([q, m]))
    t = np.interp(x, q, m)
    print("log luminance", q[::5].round(1), "grey", m[::5].round(0), "correlation", np.corrcoef(t.ravel(), y.ravel())[0, 1].round(3))
    s = t.reshape(h // 15, 15, w // 15, 15).mean((1, 3)); r = y.reshape(h // 15, 15, w // 15, 15).mean((1, 3))
    print("blocks: correlation", np.corrcoef(s.ravel(), r.ravel())[0, 1].round(3))
    for i, n in enumerate(J["skins"]):
        z = k == i
        if z.sum() > 200: print(f"{n:10s} {z.mean():.3f}  reckoned {np.median(t[z]):.0f}  picture {np.median(y[z]):.0f}   tenth {np.percentile(t[z],10):.0f} {np.percentile(y[z],10):.0f}")
    Image.fromarray(np.concatenate([np.clip(t, 0, 255), y], 1).astype(np.uint8)).save(D + "/mid.png")
