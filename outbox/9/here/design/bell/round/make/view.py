import sys
from PIL import Image
from form import BELLS
from paint import see
names = sys.argv[1].split(",")
win = [float(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 else None
ims = [see("round", n, 760 if len(names) > 1 else 1500, win) for n in names]
W = sum(i.width for i in ims); H = max(i.height for i in ims)
o = Image.new("RGB", (W, H))
x = 0
for i in ims:
    o.paste(i, (x, 0)); x += i.width
o.save(BELLS / "see" / "skins.png")
