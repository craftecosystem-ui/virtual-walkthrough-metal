import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, "D:/agent/work/metal/design/bell/outside")
from forms import *

W, H = 1280, 720
COLOUR = {"house": (230, 130, 90), "market": (235, 200, 110), "field": (170, 185, 200), "voice": (215, 160, 80), "body": (235, 235, 235), "sky": (110, 140, 200), "lamp": (255, 215, 80)}


def camera(eye, pitch, wide, turn=0):
    f = W / 2 / math.tan(rad(wide) / 2)
    p, t = rad(pitch), rad(turn)
    d = np.array([math.sin(t) * math.cos(p), math.sin(p), -math.cos(t) * math.cos(p)])
    r = np.array([math.cos(t), 0, math.sin(t)])
    u = np.cross(r, d)
    def go(P):
        q = np.asarray(P, float) - eye
        z = q @ d
        z = np.where(z > .3, z, np.nan)
        return np.stack([W / 2 + f * (q @ r) / z, H / 2 - f * (q @ u) / z], -1)
    return go


def path(dr, go, P, c, w=1):
    q = go(P)
    for a, b in zip(q[:-1], q[1:]):
        if np.isfinite(a).all() and np.isfinite(b).all() and max(abs(a).max(), abs(b).max()) < 6000:
            dr.line([*a, *b], fill=c, width=w)


def sheet(name, eye, pitch, wide, tilts, turn=0):
    im = Image.new("RGB", (W, H), (22, 26, 40))
    dr = ImageDraw.Draw(im)
    go = camera(np.array(eye, float), pitch, wide, turn)
    t = np.linspace(0, 2 * np.pi, 361)
    deg = np.degrees(t)
    path(dr, go, np.stack([4000 * np.sin(t), 0 * t - 20, -4000 * np.cos(t)], -1), (90, 90, 110))
    for y in [13.2, 15.4, 20, 26, 32, 36.5, 43, 52.6, 61.2, 69.6]:
        path(dr, go, at(deg, 64.8 if y == 15.4 else float(OUT(y)), y), (150, 110, 60) if y != 15.4 else (255, 200, 120), 2 if y == 15.4 else 1)
    for az in range(0, 360, 15):
        ys = np.linspace(15, 69.6, 40)
        path(dr, go, at(az, OUT(ys), ys), (90, 66, 40))
        yd = np.linspace(69.6, 93.4, 30)
        path(dr, go, at(az, BUD(yd), yd), (190, 150, 80))
    for b in PLAN["bells"]:
        r = np.array(b["radius"])
        for i in (0, 25, 60, 90):
            path(dr, go, np.stack([b["centre"][0] + r[i, 1] * np.sin(t), r[i, 0] + 0 * t, b["centre"][1] + r[i, 1] * np.cos(t)], -1), (200, 120, 70), 2 if i == 0 else 1)
    for s in PLAN["stairs"]:
        L = np.array(s["line"])
        path(dr, go, at(L[:, 0], L[:, 2], L[:, 1]), (120, 220, 160), 2)
    for y in (-9, -.7):
        path(dr, go, at(deg, 25.6, y), (255, 120, 40), 2)
    g = PLAN["gate"]
    path(dr, go, np.stack([g["r"] * np.sin(t), 0 * t, g["z"] + g["r"] * np.cos(t)], -1), (255, 255, 255))
    for c in PLAN["cymbals"]:
        path(dr, go, np.stack([c["x"] + 0 * t, 5 + 4.5 * np.sin(t), g["z"] + 4.5 * np.cos(t)], -1), (255, 240, 180), 2)
    k = PLAN["chain"]
    for x in (-k["wide"] / 2, k["wide"] / 2):
        for y in (0, 1.05):
            z = np.linspace(k["from"], k["to"], 60)
            path(dr, go, np.stack([x + 0 * z, y + 0 * z, z], -1), (220, 200, 160))
    for o in ORBITS:
        n, e1, e2 = ring_axes(o["axis"], tilts[o["id"]])
        for r in (o["r"] - .45, o["r"] + .45):
            for s in (-1.2, 1.2):
                path(dr, go, CENTRE + r * (np.cos(t)[:, None] * e1 + np.sin(t)[:, None] * e2) + n * s, COLOUR[o["id"]])
    for i, o in enumerate(ORBITS):
        dr.text((8, 8 + 12 * i), f"{o['id']} {tilts[o['id']]}", fill=COLOUR[o["id"]])
    im.save(HERE / "renders" / f"{name}.png")


if __name__ == "__main__":
    parent = {"house": 26, "market": 12, "field": -44, "voice": -24, "body": 58, "sky": -52, "lamp": 8}
    b = {"house": -34, "market": -76, "field": 22, "voice": -58, "body": -14, "sky": -40, "lamp": 52}
    c = {"house": 62, "market": -76, "field": 40, "voice": -70, "body": 20, "sky": -64, "lamp": -6}
    d = {"house": -62, "market": -75, "field": -30, "voice": -48, "body": 30, "sky": -20, "lamp": 62}
    for n, q in zip("abcd", (parent, b, c, d)):
        sheet("look-" + n, (0, 1.62, 150), 15, 84, q)
    ims = [Image.open(HERE / "renders" / f"look-{n}.png") for n in "abcd"]
    s = Image.new("RGB", (W * 2, H * 2))
    for i, im in enumerate(ims):
        s.paste(im, (W * (i % 2), H * (i // 2)))
    s.save(HERE / "renders/look.png")
