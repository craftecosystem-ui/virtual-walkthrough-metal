import sys
from pathlib import Path
from PIL import Image
S = Path(__file__).resolve().parents[1] / "see"
out, cols, *names = sys.argv[1:]
im = [Image.open(S / f"look-{n}.png") for n in names]
w, h, c = 800, 450, int(cols)
A = Image.new("RGB", (w * c, h * -(-len(im) // c)))
for i, q in enumerate(im):
    A.paste(q.resize((w, h), Image.LANCZOS), (i % c * w, i // c * h))
A.save(S / f"{out}.jpg", quality=88)
