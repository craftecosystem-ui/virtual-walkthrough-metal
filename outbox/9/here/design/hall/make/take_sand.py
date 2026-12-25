import json
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from png16 import write as png16

Image.MAX_IMAGE_PIXELS = None
HERE = Path(__file__).resolve().parents[1]
WIDE, K = 8.84, 1.5


def take(source, tiles, table):
    q = json.loads((source / "room.json").read_text(encoding="utf-8"))["skins"]["sand"]
    if any(abs(v - WIDE) > .001 for v in q["metres"]):
        sys.exit(f"the picture is {q['metres']} m wide, the crown's table takes {WIDE}")
    names = {k: v for k, v in q.items() if isinstance(v, str)}
    lack = [v for v in names.values() if not (source / v).exists()]
    if lack or not {"colour", "rough", "normal"} <= set(names):
        sys.exit(f"missing: {lack or 'colour, rough or normal in room.json'}")
    size = {v: Image.open(source / v).size for v in names.values()}
    if len(set(size.values())) != 1 or min(next(iter(size.values()))) < 4096:
        sys.exit(f"sizes differ or lie under 4,096: {size}")
    table.mkdir(parents=True, exist_ok=True)
    for v in names.values():
        shutil.copyfile(source / v, table / v)
    (table / "skin.json").write_text(json.dumps(q, indent=1), encoding="utf-8")
    n = next(iter(size.values()))[0]
    grey = lambda k, other: np.asarray(Image.open(source / names[k]).convert("L")) if k in names else np.full((n, n), round(255 * float(q.get(k, other))), np.uint8)
    shutil.copyfile(source / names["colour"], tiles / "sand-colour.png")
    Image.fromarray(np.dstack([grey("rough", 1), grey("metal", 0), np.full((n, n), 255, np.uint8)])).save(tiles / "sand-shine.png", compress_level=1)
    out = np.empty((n, n, 3), np.float32)
    im = Image.open(source / names["normal"]).convert("RGB")
    for y in range(0, n, 512):
        a = np.asarray(im.crop((0, y, n, y + 512)), np.float32) / 127.5 - 1
        s = -a[..., :2] / np.maximum(a[..., 2:], .05) * q.get("normalScale", 1)
        out[y:y + 512] = np.dstack([.5 + s / (2 * K), np.full(s.shape[:2], .5, np.float32)])
    png16(tiles / "sand-slope.png", np.clip(out, 0, 1))
    meta = json.loads((tiles / "tiles.json").read_text())
    meta["sand"] = {"tile": [WIDE, WIDE], "size": [n, n], "slope": K, "deep": meta.get("sand", {}).get("deep", .003)}
    (tiles / "tiles.json").write_text(json.dumps(meta, indent=1))
    print("taken:", names, "size", n)


if __name__ == "__main__":
    source = Path(sys.argv[1])
    base = Path(sys.argv[2]) if len(sys.argv) > 2 else HERE / "skins"
    if base == HERE / "skins":
        keep = base / "sand-before"
        if not keep.exists():
            keep.mkdir()
            for f in (base / "tiles").glob("sand-*.png"):
                shutil.copyfile(f, keep / f.name)
    take(source, base / "tiles", base / "table")
