"""The painted skins under one plain lamp, to look at before anything is rendered: python see.py <folder>"""
import sys
from pathlib import Path

from PIL import Image

from paint import see

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
for k, w in (("make0", 2000), ("make1", 2000), ("garden0", 2000), ("garden1", 2000), ("chevron", 1000), ("dome0", 1000), ("dome1", 1000), ("jali", 500)):
    try:
        see("bidri", k, w).convert("RGB").save(out / f"{k}.jpg", quality=88)
    except (FileNotFoundError, KeyError) as e:
        print(k, "is not painted yet")
