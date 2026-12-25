"""A quick look at a sheet of lines: python svglook.py sheet.svg out.png [wide]"""
import re
import sys

from PIL import Image, ImageDraw

s = open(sys.argv[1], encoding="utf-8").read()
w, h = map(int, re.search(r'viewBox="0 0 (\d+) (\d+)"', s).groups())
k = int(sys.argv[3] if len(sys.argv) > 3 else 2400) / w
I = Image.new("RGB", (int(w * k), int(h * k)), "#f7f2e8")
D = ImageDraw.Draw(I)
for g in re.finditer(r'<g transform="translate\((\d+) (\d+)\)">(.*?)</g>', s, re.S):
    x0, y0 = int(g[1]), int(g[2])
    for p in re.finditer(r'<path d="([^"]+)" fill="none" stroke="([^"]+)"', g[3]):
        for q in re.finditer(r"M(-?\d+) (-?\d+)l(-?\d+) (-?\d+)", p[1]):
            x, y, a, b = map(int, q.groups())
            D.line([((x0 + x) * k, (y0 + y) * k), ((x0 + x + a) * k, (y0 + y + b) * k)], fill=p[2])
I.save(sys.argv[2])
