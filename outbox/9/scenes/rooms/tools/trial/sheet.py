"""Puts the pictures of a trial together: for each view one sheet of eight moments, one small film, and how much changed."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

out = Path(sys.argv[1])
views = {}
for f in sorted(out.glob("*.jpg")):
    if f.stem[-3:].isdigit():
        views.setdefault(f.stem[:-4], []).append(f)
for name, files in views.items():
    q = [Image.open(f).convert("RGB") for f in files]
    a = [np.asarray(i.reduce(2), np.float32) for i in q]
    most = np.max([np.abs(b - a[0]).max(2) for b in a[1:]] or [np.zeros(a[0].shape[:2])], 0)
    print(f"{name}: {(most > 24).mean() * 100:.2f} % of the picture changes, brightness {np.mean(a):.0f} of 255")
    w, h = q[0].width // 2, q[0].height // 2
    pick = [q[i] for i in np.linspace(0, len(q) - 1, min(8, len(q))).round().astype(int)]
    s = Image.new("RGB", (w * 2, h * ((len(pick) + 1) // 2)))
    for i, p in enumerate(pick):
        s.paste(p.resize((w, h), Image.LANCZOS), (w * (i % 2), h * (i // 2)))
    s.save(out / f"{name}-sheet.jpg", quality=88)
    q[0].save(out / f"{name}.webp", save_all=True, append_images=q[1:], duration=125, loop=0, quality=72)
    q[len(q) // 2].save(out / f"{name}-one.jpg", quality=92)
    for f in files:
        f.unlink()
