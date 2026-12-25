"""Measures of the finished room.glb against ROOMS.md, shaft-mouth.md and plan.json."""
import json
import numpy as np
import form as R
from eye import meshes
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
T, S = [], []
for s, P, N, _ in meshes(R.ROOMS / "round/room.glb"):
    T.append(P); S += [s] * len(P)
T, S = np.concatenate(T).astype(float), np.array(S)
V = T.reshape(-1, 3); r, y = np.hypot(V[:, 0], V[:, 2]), V[:, 1]
say = lambda n, v: print(f"{n:58s} {v}")
m = (y > 7.55) & (y < 8.36) & (r < 10.8)
say("rim: face and back, from and to", (r[m].min().round(4), r[m].max().round(4), round(float(y[(r < 10.6) & (y > 7)].min()), 3), y.max().round(3)))
say("nearest thing to the axis above the floor (gong 10.15)", r[y > .02].min().round(3))
say("nearest at the floor: sill", r[(y > -.05) & (y < .02)].min().round(3))
g = (y > .0) & (r > 10.17) & (r < 11.11) & (np.abs(V[:, 0]) < 1.15)
say("sill top", np.unique(y[g & (y < .02)].round(4)))
s = (np.abs(V[:, 0]) < 1.19) & (r > 10.745) & (r < 10.855) & (y < .1) & (y > -1.41)
say("corners inside the slot", int(s.sum()))
say("slot floor", V[(np.abs(V[:, 0]) < 1.2) & (r > 10.7) & (r < 10.9), 1].min().round(3))
b = (r < 10.4) & (y < -.03)
say("corners in the pit within r 10.4, lower than the plate", int(b.sum()))
d = (np.abs(V[:, 2]) > 21.97) & (y > .05) & (y < 1.86)
say("clear width of the ways out, 0.05 to 1.86 m high", (2 * np.abs(V[d, 0]).min()).round(3))
say("ways end at |z|", np.abs(V[:, 2]).max().round(3))
c = (y > 1.9) & (r > 11.2) & (r < 20.9)
say("lowest thing overhead between r 11.2 and 20.9", (y[c].min().round(3), "at r", r[c][y[c].argmin()].round(2)))
say("parapet: from, to, height", (r[(y > .2) & (y < .9) & (r < 11.4)].min().round(3), r[(y > .2) & (y < .9) & (r < 11.4)].max().round(3), y[(r < 11.2) & (y < 1.3) & (y > .5)].max().round(3)))
o = (r > 10.7) & (r < 11.2) & (y > .02) & (y < 2) & (np.abs(V[:, 0]) < 3)
say("clear width of the gates", (2 * np.abs(V[o, 0]).min()).round(3))
t = R.tops()
for q in R.STANDS:
    k = np.hypot(V[:, 0] - q["x"], V[:, 2] - q["z"])
    o = (k < 1.2) & (y < 2) & (y > .02)
    say(f"{q['id']}: top, foot (plan {q['r']})", (y[o].max().round(3), k[o & (k < .9)].max().round(3)))
j = json.loads((R.ROOMS / "round/room.json").read_text())
px = {n: Image.open(R.ROOMS / "round" / s["colour"]).size for n, s in j["skins"].items()}
maps = {n: sum(isinstance(v, str) for v in s.values()) for n, s in j["skins"].items()}
say("pictures, million points, all maps", round(sum(a * b * maps[n] for n, (a, b) in px.items()) / 1e6, 1))
