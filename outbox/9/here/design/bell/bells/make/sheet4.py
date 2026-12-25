import sys

from PIL import Image

from form import BELLS

out, n, *names = sys.argv[1:]
P = [Image.open(BELLS / "see" / f"{v}.png") for v in names]
n, w, h = int(n), P[0].width, P[0].height
S = Image.new("RGB", (w * n, h * ((len(P) + n - 1) // n)))
for i, p in enumerate(P):
    S.paste(p, (i % n * w, i // n * h))
S.save(BELLS / "see" / f"{out}.png")
