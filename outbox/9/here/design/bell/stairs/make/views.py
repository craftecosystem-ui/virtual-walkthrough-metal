import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parents[1]
LUMA = np.array([.2126, .7152, .0722])
GOAL, POOL = .90, 4.0


def blocks(a, k=8):
    h, w = a.shape[0] // k * k, a.shape[1] // k * k
    return a[:h, :w].reshape(h // k, k, w // k, k).mean((1, 3))


def judge(name, light, shown):
    b = np.sort(blocks(light).ravel())
    n = len(b)
    pool, between = b[int(.95 * n):int(.99 * n)].mean(), b[int(.10 * n):int(.60 * n)].mean()
    share, ratio = float((shown > 12).mean()), float(pool / max(between, 1e-9))
    bad = [q for q, no in ((f"under {GOAL:.0%} over 12", share < GOAL), (f"pools under {POOL:g} times", ratio < POOL)) if no]
    print(f"{name}: {share:6.1%} of the points over 12 of 255, darkest tenth {np.percentile(shown, 10):5.1f}, middle {np.median(shown):5.1f}, pools {ratio:4.1f} times the space between: {'; '.join(bad) or 'holds'}", flush=True)
    return share, ratio


if __name__ == "__main__":
    lin, out = [], []
    for me in [a for a in sys.argv[1:] if a != "tone"]:
        for f in sorted((HERE / "renders").glob(f"{me}-*.png")):
            raw = f.with_suffix(".npy")
            if not raw.exists():
                continue
            shown = np.asarray(Image.open(f).convert("RGB"), float) @ LUMA
            light = np.load(raw).astype(float)[::-1] @ LUMA
            judge(f.stem, light, shown)
            if f.stem.endswith("window"):
                continue
            lin.append(blocks(light, 4).ravel()); out.append(blocks(shown, 4).ravel())
    if not lin or "tone" not in sys.argv:
        raise SystemExit
    lin, out = np.concatenate(lin), np.concatenate(out)
    e = np.geomspace(1e-5, 20, 60)
    i = np.digitize(lin, e)
    curve = [(float(np.median(lin[i == k])), float(np.median(out[i == k]))) for k in range(1, 60) if (i == k).sum() > 30]
    x, y = np.array(curve).T
    y = np.maximum.accumulate(y)
    (HERE / "shapes/tone.json").write_text(json.dumps([x.tolist(), y.tolist()]))
    print("light that shows as 12:", round(float(np.interp(12, y, x)), 5), " as 40:", round(float(np.interp(40, y, x)), 4), " as 128:", round(float(np.interp(128, y, x)), 3))
