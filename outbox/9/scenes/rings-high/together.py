"""Several pictures on one sheet: python together.py out.jpg wide a.png b.png ..."""
import sys
from PIL import Image
ims = [Image.open(f).convert("RGB") for f in sys.argv[3:]]
w, h = ims[0].size
n = int(sys.argv[2])
s = Image.new("RGB", (n * w, -(-len(ims) // n) * h))
for i, m in enumerate(ims):
    s.paste(m, (i % n * w, i // n * h))
s.save(sys.argv[1], quality=88)
