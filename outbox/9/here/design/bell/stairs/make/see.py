import json
import math
import sys
from pathlib import Path

import numpy as np

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE.parent / "bells2/make"))
sys.path.insert(0, str(HERE / "make"))
import look
from PIL import Image
from measure import Leg

TABLE, EYE, MIPS = {}, {}, HERE / "shapes/mips"

look.BELLS, look.ROOMS = HERE, HERE / "trial/skins"
(HERE / "see").mkdir(exist_ok=True)


def table(me):
    t = {}
    for d in look.ROOMS.iterdir():
        q = json.loads((d / "skin.json").read_text())
        for k in ("colour", "rough", "normal"):
            q[k] = f"../{d.name}/{q[k]}"
        if isinstance(q.get("glow"), str):
            del q["glow"]

        q["metres"] = np.array(q["metres"])
        for s in ("", ".0", ".1", ".2", ".3"):
            t[d.name + s] = q
        for k in range(1, 8):
            t[f"{d.name}~{k}"] = q | {w: str(MIPS / f"{d.name}-{k}-{w}.png") for w in ("colour", "normal")}
    TABLE.update(t)
    return t


def mip(name, k):
    MIPS.mkdir(parents=True, exist_ok=True)
    q = TABLE[name]
    for w in ("colour", "normal"):
        out, src = MIPS / f"{name}-{k}-{w}.png", look.ROOMS / name / q[w]
        if out.exists() and out.stat().st_mtime > src.stat().st_mtime:
            continue
        a = np.asarray(Image.open(src).convert("RGB"), np.float32) / 255
        a = a ** 2.2 if w == "colour" else a
        for _ in range(k):
            if min(a.shape[:2]) < 2:
                break
            a = a[:a.shape[0] // 2 * 2, :a.shape[1] // 2 * 2]
            a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
        a = a ** (1 / 2.2) if w == "colour" else a
        Image.fromarray((a * 255 + .5).astype(np.uint8)).save(out, compress_level=1)


def steps(path):
    for n, P, N, T in plain(HERE / "trial/rooms" / path.parts[-3] / path.name):
        name = n.rsplit(".", 1)[0] if n[-2:-1] == "." else n
        if name not in TABLE:
            yield n, P, N, T
            continue
        with Image.open(look.ROOMS / name / TABLE[name]["colour"]) as im:
            texel = TABLE[name]["metres"][1] / im.size[1]
        far = np.linalg.norm(P - EYE["at"], axis=2).mean(1)
        k = np.clip(np.floor(np.log2(np.maximum(far * EYE["pixel"] / texel, 1e-6)) + .5), 0, 7).astype(int)
        for v in np.unique(k):
            m = k == v
            if v:
                mip(name, v)
            yield (f"{name}~{v}" if v else n), P[m], N[m], T[m]


look.table = table
plain = look.uv
look.uv = steps
SHOTS = {
    "blind": (.018, .2, 1.62, -90, -4, 70), "land": (-.022, .95, 1.62, 82, -8, 82), "foot": (.036, 0, 1.62, 84, -3, 75), "mid": (.5, 0, 1.62, 84, -4, 75), "back": (.5, .2, 1.62, -84, -14, 75),
    "top": (.955, 0, 1.62, -84, -15, 75), "side": (.5, -.7, 1.62, 40, -28, 70), "tread": (.505, -.3, 1.35, 70, -38, 60), "window": (.5, -.9, 1.62, 25, -6, 75), "niche": (0, -.9, 1.62, 0, -10, 75),
}


def shot(me, name, t=None, wide=960, high=540, **more):
    ring, _, side = me.split("-")
    g = Leg(ring, side)
    q = SHOTS[name]
    t = q[0] if t is None else t
    t = {**{}, "t": t}["t"]
    e = g.place(t, q[1], float(g.tread(t)) + q[2])
    az = g.a0 + 180 * t
    f = HERE / "shapes" / me / "info.json"
    info = json.loads(f.read_text())
    w = az + q[3]
    ahead = np.array([math.sin(math.radians(w)), 0, -math.cos(math.radians(w))])
    info["big"] = [{"at": (e + ahead * 1.5 + [0, .35, 0]).tolist(), "size": .1}]
    f.write_text(json.dumps(info))
    EYE.update(at=e, pixel=2 * math.tan(math.radians(q[5]) / 2) / wide)
    look.draw(me, {"name": f"{me}-{name}", "from": [math.degrees(math.atan2(e[0], -e[2])), float(np.hypot(e[0], e[2]))], "high": float(e[1]), "az": w, "pitch": q[4], "fov": q[5], "lamps": 9}, wide, high)


if __name__ == "__main__":
    me = sys.argv[1]
    for a in sys.argv[2:]:
        n, _, t = a.partition("@")
        shot(me, n, float(t) if t else None)
