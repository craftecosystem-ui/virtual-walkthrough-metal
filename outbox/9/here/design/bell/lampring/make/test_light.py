"""Does light.mjs answer rightly? One flame over a floor, against the value on paper; then the same with a plate between, and with one wrongly small flame."""
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np

from form import BELLS

HERE = Path(__file__).resolve().parent
MODS = BELLS.parents[2] / "virtual-walkthrough-metal/node_modules"


def run(plate, h=.08):
    with tempfile.TemporaryDirectory() as d:
        d = Path(d)
        sq = lambda y, s: [[[-s, y, -s], [-s, y, s], [s, y, s]], [[-s, y, -s], [s, y, s], [s, y, -s]]]
        t = np.array(sq(0, 5) + (sq(.5, .4) if plate else []), np.float32)
        t.tofile(d / "tri.f32")
        x = np.array([[0, 0, 0], [1.0, 0, 0], [3.0, 0, 0]], np.float32)
        np.c_[x, np.tile([0, 1, 0], (3, 1))].astype(np.float32).tofile(d / "points.f32")
        np.zeros(3, np.int32).tofile(d / "face.i32")
        np.array([[0, 1 - h / 2, 0, h]], np.float32).tofile(d / "flames.f32")
        subprocess.run(["node", str(HERE / "light.mjs"), str(MODS), str(d), "direct", "0", "1"], check=True, stdout=subprocess.DEVNULL)
        return np.fromfile(d / "direct.f32", np.float32)


r = np.array([0, 1.0, 3.0])
paper = 12.3 / np.pi * .08 ** 2 / (1 + r * r) ** 1.5
free, shut, small = run(False), run(True), run(False, .04)
near = lambda a: np.abs(a / paper - 1).max() < .03
print("on paper", paper.round(5), "| free", free.round(5), "right" if near(free) else "WRONG")
print("plate between", shut.round(5), "dark under it, light beside it:", shut[0] == 0 and shut[2] > 0)
print("broken case, flame half as high: found out" if not near(small) else "broken case NOT found")
