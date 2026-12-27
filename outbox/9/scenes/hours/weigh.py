"""How much of the evening's sky lies in the stored light, and what is left when it is taken out.
  python weigh.py tones <room> <folder>          the mean tone of each skin, from its pictures
  python weigh.py fit <room> <folder> <lights>   weighs the four lights of the evening against light.npy and writes day and night
The lamps only add light: a point where the sky alone would be brighter than what is stored shows that the shapes or the sky do not fit."""
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent


def tones(room, at):
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = None
    d = {}
    for f in sorted((at / "skins").rglob("*colour.png")):
        name = f.parent.name if f.name == "colour.png" else f.name.removesuffix("-colour.png")
        a = np.asarray(Image.open(f).convert("RGB").resize((64, 64), Image.BOX)).astype(np.float64) / 255
        d[name] = [round(float(x), 4) for x in np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).mean((0, 1)) * .8]
    (at / "tones.json").write_text(json.dumps(d))
    print(len(d), "skins", d)


def less(a, n):
    k = a.shape[0] // n
    return a[..., :3].astype(np.float32).reshape(n, k, n, k, 3).mean((1, 3)) if k > 1 else a[..., :3].astype(np.float32)


def fit(room, at, of):
    have = np.load(of / f"{room}-have.npy")
    old = less(np.load(at / "light.npy"), len(have))
    names = [k for k in ("sky", "cool", "warm", "sun") if (of / f"{room}-{k}.npy").exists()]
    B = np.stack([np.load(of / f"{room}-{k}.npy").astype(np.float32) for k in names], -1)
    core = have.copy()                                             # away from the edge of a piece, where the smaller picture mixes it with the ground
    for i, j in ((0, 1), (1, 0)):
        core &= np.roll(have, 1, (i, j).index(1)) & np.roll(have, -1, (i, j).index(1))
    ix = np.flatnonzero(core)
    ix = np.random.default_rng(1).choice(ix, min(len(ix), 400000), replace=False)
    w = np.zeros((3, len(names)))
    for ch in range(3):
        y, X = old[..., ch].ravel()[ix], B[..., ch, :].reshape(-1, len(names))[ix]
        r = np.full(len(names), .5)
        for _ in range(400):                                       # lamps add light: what lies above counts little, what lies below counts whole
            e = y - X @ r
            q = np.where(e > 0, 1 / (1 + (e / (.04 * y + .004)) ** 2), 1) / (y + .02) ** 2
            for i in range(len(names)):
                rest = y - X @ r + X[:, i] * r[i]
                r[i] = max(0, (q * rest * X[:, i]).sum() / max((q * X[:, i] ** 2).sum(), 1e-12))
        w[ch] = r
    a = np.einsum("yxcn,cn->yxc", B, w)
    left, lum = old - a, np.array([.2126, .7152, .0722])
    L, A, R = old @ lum, a @ lum, left @ lum
    print(room, "weights", {k: w[:, i].round(3).tolist() for i, k in enumerate(names)})
    print(f"mean stored {L[core].mean():.4f}, sky {A[core].mean():.4f}; sky brighter than stored by a tenth on {100 * (A[core] > 1.1 * L[core] + .003).mean():.1f} % of the points, by a third on {100 * (A[core] > 1.33 * L[core] + .003).mean():.1f} %")
    open_ = core & (A > .05)
    near = np.abs(R[open_]) / L[open_]
    print("open points", int(open_.sum()), "of", int(core.sum()), "left over in shares of the stored light, 10 25 50 75 90 %:", np.percentile(R[open_] / np.maximum(L[open_], 1e-4), [10, 25, 50, 75, 90]).round(3), f"within a tenth {100 * (near < .1).mean():.0f} %")
    lamps = np.maximum(left, 0)
    day = lamps + np.load(of / f"{room}-day-sky.npy").astype(np.float32) * .55 + np.load(of / f"{room}-day-sun.npy").astype(np.float32) * np.array([1.0, .93, .80]) * 1.5
    k = (a[core] @ lum).mean() / max((np.load(of / f"{room}-sky.npy").astype(np.float32)[core] @ lum).mean(), 1e-6)
    for n, v in dict(stored=old, sky=a, lamps=lamps, day=day).items():
        np.save(of / f"{room}-to-{n}.npy", v.astype(np.float16))
    print("share of the day in what is kept of the lamps", k.round(3))


{"tones": lambda r, a: tones(r, Path(a)), "fit": lambda r, a, l: fit(r, Path(a), Path(l))}[sys.argv[1]](*sys.argv[2:])
