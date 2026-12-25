"""Where the room is darkest, and whether each work can be read from three metres."""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
from scipy.ndimage import binary_dilation

import look
from form import *


def dark():
    q = np.fromfile(look.TMP / "points.f32", np.float32).reshape(-1, 6)
    cell, face = np.fromfile(look.TMP / "cell.i32", np.int32), np.fromfile(look.TMP / "face.i32", np.int32)
    E = np.fromfile(look.TMP / "direct.f32", np.float32) + np.fromfile(look.TMP / "bounce.f32", np.float32)
    names = json.loads((look.TMP / "names.json").read_text())
    x, z = q[:, 0], q[:, 2]
    r, y, a = np.hypot(x, z), q[:, 1] - FLOOR, np.degrees(np.arctan2(x, -z)) % 360
    m = (cell >= 0) & (r > 11.4)
    for k, i, n in names:
        if k in ("lime", "oil"):
            m[(face >= i) & (face < i + n)] = False
    lim = np.percentile(E[m], 10)
    print(f"light on the wide surfaces: darkest tenth under {lim:.3f}, middle {np.median(E[m]):.3f}, brightest tenth over {np.percentile(E[m], 90):.3f}")
    d = m & (E < lim)
    part = np.full(len(E), "", object)
    for k, i, n in names:
        part[(face >= i) & (face < i + n)] = k
    for k in sorted(set(part[m])):
        s = m & (part == k)
        print(f"  {k:7s} {s.sum() / m.sum():5.1%} of the surface, {(d & s).sum() / d.sum():5.1%} of the darkest tenth, middle {np.median(E[s]):.3f}")
    f = m & (part == "floor") & (r > 13) & (r < 20.5)
    print("  floor where one walks, middle light by bearing:", ", ".join(f"{b}: {np.median(E[f & (a >= b) & (a < b + 30)]):.2f}" for b in range(0, 360, 30)))
    h = [(b, int(100 * (d & (a >= b) & (a < b + 30)).sum() / d.sum())) for b in range(0, 360, 30)]
    print("  darkest tenth by bearing, in hundredths:", h)


def works(only):
    look.fresh()
    S, B = look.scene(), look.radiance()
    info = json.loads((BELLS / "shapes" / ME / "info.json").read_text())
    rows, low = [], []
    for w in info["works"]:
        if only and w["spot"] not in only:
            continue
        t = math.radians(w["turn"])
        mid = np.array([w["x"], w["y"] + w["size"][1] / 2, w["z"]])
        eye = mid + 3.0 * np.array([math.sin(t), 0, math.cos(t)])
        eye[1] = FLOOR + 1.62
        d = mid - eye
        size = max(w["size"][:2]) * 2.4
        shot = dict(eye=eye.tolist(), az=math.degrees(math.atan2(d[0], -d[2])), pitch=math.degrees(math.atan2(d[1], math.hypot(d[0], d[2]))), fov=2 * math.degrees(math.atan(size / 6)))
        im, lum, which, _, src = look.draw(S, B, shot, f"w{w['spot']}", 220, 220)
        me = np.isin(which, [i for i, (n, _) in enumerate(src) if n == f"work-{w['spot']}"])
        if me.sum() < 50:
            rows.append((w["spot"], 0, 0, 0, 0, w["title"])); continue
        g = im.astype(float) @ look.LUM
        ring = binary_dilation(me, iterations=9) & ~binary_dilation(me, iterations=2)
        on, by = g[me], g[ring]
        eyes = 60 * math.degrees(w["size"][1] / 3.0)
        rows.append((w["spot"], np.median(on), np.median(by), np.percentile(on, 90) - np.percentile(on, 10), eyes, w["title"]))
        look.Image.fromarray(im).save(BELLS / "see" / f"w{w['spot']:02d}.png")
        q = rows[-1]
        if np.percentile(on, 90) < 70:
            low.append(w["spot"])
        print(f"{q[0]:3d} brightest tenth over {np.percentile(on, 90):4.0f}  on it {q[1]:4.0f}  round it {q[2]:4.0f}  within it {q[3]:4.0f}  {q[4]:4.0f} minutes of arc  {q[5]}", flush=True)
    print("brightest tenth under 70:", low)
    bad = [q[0] for q in rows if q[1] < 40 or q[3] < 45 or (abs(q[1] - q[2]) < 12 and q[3] < 70)]
    print("not readable by light:", bad, " too small at three metres (under 150 minutes):", [q[0] for q in rows if q[4] < 150])


if __name__ == "__main__":
    dark() if sys.argv[1] == "dark" else works([int(v) for v in sys.argv[2:]])
