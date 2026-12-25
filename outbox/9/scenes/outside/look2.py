import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from look import *
opts = {
 "a": {"house": 4, "field": 70, "body": -34, "lamp": 18, "market": -76, "voice": -72, "sky": -68},
 "b": {"house": -5, "field": -66, "body": 30, "lamp": -12, "market": -74, "voice": -64, "sky": -54},
 "c": {"house": 6, "field": 72, "body": 48, "lamp": 24, "market": -76, "voice": -70, "sky": -64},
 "d": {"house": -8, "field": 64, "body": 40, "lamp": 16, "market": -70, "voice": -76, "sky": -58},
}
for n, q in opts.items():
    sheet("look-" + n, (0, 1.62, 150), 16.5, 80, q)
ims = [Image.open(HERE / "renders" / f"look-{n}.png") for n in "abcd"]
s = Image.new("RGB", (W * 2, H * 2))
for i, im in enumerate(ims):
    s.paste(im, (W * (i % 2), H * (i // 2)))
s.save(HERE / "renders/look2.png")
