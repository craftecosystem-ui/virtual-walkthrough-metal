import json
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from finish import read_exr

Image.MAX_IMAGE_PIXELS = None


def home(rel):
    for q in (HERE, *HERE.parents):
        if (q / rel).exists():
            return q / rel
    raise SystemExit("not found: " + rel)


SKINS = home("web") / "skins"
smooth = lambda t: t * t * (3 - 2 * t)
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)


def layer(e, name):
    keys = [next(k for k in e if k.endswith(f"{name}.{c}")) for c in "RGB"]
    return np.stack([e[k] for k in keys], -1)[::-1]


def round_(a, w, h):
    m = a.shape[1] - w
    if m > 0:
        t = smooth((np.arange(m) + .5) / m)[None, :, None]
        a = np.concatenate([a[:, w:w + m] * (1 - t) + a[:, :m] * t, a[:, m:w]], 1)
    m = a.shape[0] - h
    if m > 0:
        t = smooth((np.arange(m) + .5) / m)[:, None, None]
        a = np.concatenate([a[h:h + m] * (1 - t) + a[:m] * t, a[m:h]], 0)
    return a


def grey(a, f):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)[::-1]).save(f, compress_level=2)


def write(name, colour, rough, metal, slope, metres, hollow=None, glow=None, cut=None, folder=None, **more):
    out = (folder or SKINS) / name
    out.mkdir(parents=True, exist_ok=True)
    c = (np.clip(srgb(np.clip(colour, 0, 1)), 0, 1) * 255 + .5).astype(np.uint8)[::-1]
    if cut is not None:
        c = np.dstack([c, (np.clip(cut, 0, 1) * 255 + .5).astype(np.uint8)[::-1]])
    Image.fromarray(c).save(out / "colour.png", compress_level=2)
    grey(rough, out / "rough.png")
    k = float(np.clip(np.percentile(np.abs(slope[::3, ::3]), 99.9) / .9, .004, 4))
    n = np.dstack([-slope / k, np.ones(slope.shape[:2], np.float32)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    Image.fromarray(((n * .5 + .5) * 255 + .5).astype(np.uint8)[::-1]).save(out / "normal.png", compress_level=2)
    q = {"metres": [round(float(m), 5) for m in metres], "colour": "colour.png", "rough": "rough.png", "normal": "normal.png", "normalScale": round(k, 4)}
    if metal.std() < .004:
        q["metal"] = round(float(metal.mean()), 3)
    else:
        grey(metal, out / "metal.png")
        q["metal"] = "metal.png"
    if hollow is not None:
        grey(hollow, out / "hollow.png")
        q["hollow"] = "hollow.png"
    if glow is not None:
        light = glow.max(-1)
        top = float(np.percentile(light[light > light.max() * .02], 99)) if light.max() > 0 else 1
        tint = glow[light > top * .3].mean(0)
        tint = tint / tint.max()
        grey(light / top, out / "glow.png")
        q |= {"glow": "glow.png", "glowColour": [round(float(v * top), 3) for v in tint]}
    if cut is not None:
        q["cut"] = .5
    q |= more
    (out / "skin.json").write_text(json.dumps(q, indent=1), encoding="utf-8")
    print(name, colour.shape[1], "x", colour.shape[0], "metres", q["metres"], "relief", q["normalScale"], "rough", np.percentile(rough[::7, ::7], [5, 50, 95]).round(2).tolist(), "metal", q["metal"], "glow", q.get("glowColour"), flush=True)


def tile(name, to=None, **more):
    job = json.loads((HERE / f"flat/{name}.json").read_text(encoding="utf-8"))
    e = read_exr(HERE / f"flat/{name}.exr")
    w, h = job["px"]
    a = {k: layer(e, k).astype(np.float32) for k in ("colour", "relief", "rest", "glow")}
    n = a["relief"]
    n = n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-6)
    s = -n[..., :2] / np.maximum(n[..., 2:], .12)
    f = lambda v: round_(v, w, h)
    colour, slope, rest, glow = f(a["colour"]), f(s), f(a["rest"]), f(a["glow"])
    write(to or name, colour, rest[..., 0], rest[..., 1], slope, (job["wide"], job["high"]), hollow=np.clip(rest[..., 2], 0, 1) ** job.get("deepen", 1.0), glow=glow if glow.max() > .02 else None, **more)


if __name__ == "__main__":
    for q in sys.argv[1:]:
        t0 = time.time()
        a, _, b = q.partition("=")
        tile(a, b or None)
        print(round(time.time() - t0, 1), "s")
