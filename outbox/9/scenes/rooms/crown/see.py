"""One sheet with a piece of each leaf's skin: python see.py <file.jpg>"""
import sys

from PIL import Image

import work
from paint import see

t = {}
sheet = Image.new("RGB", (2400, 1200))
for i, f in enumerate(work.ALL):
    f(t)
    sheet.paste(see("crown", f.__name__, 600, (0, 0, .5, .5)).resize((600, 600)), (600 * (i % 4), 600 * (i // 4)))
sheet.save(sys.argv[1], quality=88)
