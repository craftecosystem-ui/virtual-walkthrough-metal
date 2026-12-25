import io
import json
from pathlib import Path

from PIL import Image

import shapes
import skins
from form import BELLS, ROOMS


def weigh():
    here, low = ROOMS / "gold", BELLS / "skins/gold/low"
    png = sum(f.stat().st_size for f in here.glob("*.png"))
    fine = coarse = 0
    for f in here.glob("*.png"):
        for folder in (here, low):
            b = io.BytesIO()
            Image.open(folder / f.name).save(b, "WEBP", quality=92 if "normal" in f.name else 86, method=4)
            if folder == here:
                fine += b.tell()
            else:
                coarse += b.tell()
    print(f"skins: {png / 1e6:.1f} MB as drawn, {fine / 1e6:.1f} MB packed at full size, {coarse / 1e6:.1f} MB packed up to 1,024 points", flush=True)


if __name__ == "__main__":
    skins.main()
    weigh()
    if json.loads(Path(__file__).with_name("job.json").read_text(encoding="utf-8")).get("patch"):
        import patch
    shapes.main()
