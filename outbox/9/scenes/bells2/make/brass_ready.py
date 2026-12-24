"""What the brass bell needs from a clean checkout. Fills in only what is missing."""
import json
import re
import shutil
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve()
SCENES, NINE = HERE.parents[2], HERE.parents[3]
BELLS = HERE.parents[1]


def plan():
    if (SCENES / "plan.json").exists():
        return
    if not (NINE / "design/plan.json").exists():
        subprocess.run(["node", "design/export.mjs"], cwd=NINE, check=True)
    shutil.copyfile(NINE / "design/plan.json", SCENES / "plan.json")


def works():
    if (SCENES / "works.json").exists():
        return
    size = {}
    for row in (NINE / "design/works.md").read_text(encoding="utf-8").splitlines():
        a, b = re.search(r"\]\((\S+?)\)", row), re.search(r"\| (\d+\.\d) × (\d+\.\d) × (\d+\.\d) \|", row)
        if a and b:
            size[a[1]] = [float(v) / 100 for v in b.groups()]
    out = []
    for w in json.loads((NINE / "museum/src/metal/world/collection.json").read_text(encoding="utf-8")):
        room, _, spot = w["slot"].rpartition("-")
        if not spot.isdigit():
            continue
        h, x, z = size.get(w["source"], (w["real"], w["real"] * .7, w["real"] * .7))
        k = w["height"] / h
        out.append(dict(id=w["id"], room=room, spot=int(spot), title=w["title"], height=h * k, width=x * k, depth=z * k, sacred=bool(w.get("sacred"))))
    (SCENES / "works.json").write_text(json.dumps({"works": out}, ensure_ascii=False), encoding="utf-8")
    print("works.json", len(out))


def noise(n, long, short, beta, seed):
    f = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None])
    s = np.where((f >= 1 / (long * n)) & (f <= 1 / (short * n)), np.maximum(f, 1e-9) ** -beta, 0)
    g = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(seed).standard_normal((n, n))) * s, (n, n))
    return g / g.std()


def common():
    d = BELLS / "skins/common"
    d.mkdir(parents=True, exist_ok=True)
    put = lambda name, q: Image.fromarray((np.clip(q, 0, 1) * 255 + .5).astype(np.uint8)[::-1]).save(d / f"{name}.png")
    for name, n, short, amp in (("beat", 2048, .02, .18), ("plan", 2048, .03, .12), ("forge", 1024, .02, .2), ("rub", 1024, .002, .16)):
        if not (d / f"{name}.png").exists():
            h = noise(n, .25, short, 1.6 if name != "rub" else .6, 7)
            gy, gx = np.gradient(h)
            k = amp / max(gx.std(), gy.std())
            put(name, np.stack([gx * k * .5 + .5, gy * k * .5 + .5, h * .16 + .5], -1))
    if not (d / "stain.png").exists():
        put("stain", np.stack([noise(1024, .6, s, 1.5, 11 + i) * .2 + .5 for i, s in enumerate((.02, .01, .005))], -1))


if __name__ == "__main__":
    plan()
    works()
    common()
