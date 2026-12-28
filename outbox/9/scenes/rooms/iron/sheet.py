"""The drawn elevation: python sheet.py -> elevation.svg (all four walls unrolled at the middle radius, the crown from below, the section)."""
import json
import math
from pathlib import Path

import numpy as np

import layout as Y
from form import Wall

F = Wall("iron", **Y.WALL)
K, HERE = 34.0, Path(__file__).resolve().parent
W, H = 53.2 * K + 160, 1290
g = []
hexa = lambda c: "#" + "".join(f"{int(round(255 * min(1, max(0, v)) ** (1 / 2.2))):02x}" for v in c)
GLOW = dict(white="#fff3c4", yellow="#ffd668", orange="#ff9a35", red="#e8511c", dull="#8e2c18", black="#16181c", hole="#cfe4ff")
put = g.append
poly = lambda p, **o: put("<path d='M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in p) + "Z'" + "".join(f" {k.replace('_', '-')}='{v}'" for k, v in o.items()) + "/>")
line = lambda p, **o: put("<path fill='none' d='M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in p) + "'" + "".join(f" {k.replace('_', '-')}='{v}'" for k, v in o.items()) + "/>")
dot = lambda x, y, r, c, **o: put(f"<circle cx='{x:.1f}' cy='{y:.1f}' r='{r:.2f}' fill='{c}'" + "".join(f" {k.replace('_', '-')}='{v}'" for k, v in o.items()) + "/>")
text = lambda x, y, s, z=15, c="#d8d2c6", a="start": put(f"<text x='{x:.0f}' y='{y:.0f}' font-family='Georgia,serif' font-size='{z}' fill='{c}' text-anchor='{a}'>{s}</text>")

X0, Y0 = 80, 560
side = F.round / 4 * F.ref
order = [3, 0, 1, 2]
sx = lambda k, f: X0 + (order.index(k) + f) * side * K
sy = lambda s: Y0 - float(F.q(F.y_of_s(min(s, F.s1)))) * F.ref * K - max(0, s - F.s1) * K
b = Y.course(F)
for k, (a0, x0, q) in enumerate(Y.walls(F)):
    for c in range(len(Y.COURSE)):
        e = Y.cuts(k, c)
        for i in range(len(e) - 1):
            tone = Y.rng(51, k, c, i).uniform(.8, 1.25)
            t = np.linspace(e[i], e[i + 1], 12)
            lo = [sy(float(Y.low_edge(F, k, c, x0 + f * q))) for f in t]
            up = sy(b[c + 1])
            m = 6
            for j in range(m):
                fa, fb = e[i] + (e[i + 1] - e[i]) * j / m, e[i] + (e[i + 1] - e[i]) * (j + 1) / m
                for h in range(4):
                    s0, s1 = b[c] + (b[c + 1] - b[c]) * h / 4, b[c] + (b[c + 1] - b[c]) * (h + 1) / 4
                    s = (s0 + s1) / 2
                    d = float(Y.heat(k, np.array((fa + fb) / 2))) * q * float(F.r(F.y_of_s(s)))
                    v = d / Y.reach(s, F.s1)
                    col = np.array([.062, .068, .078]) * tone
                    if v < 3.4:
                        w = max(0, 1 - v / 3.4) ** .35
                        col = col * (1 - w) + Y.temper(np.array(v)) * .8 * w
                    poly([(sx(k, fa) - .3, sy(s0) + .3), (sx(k, fb) + .3, sy(s0) + .3), (sx(k, fb) + .3, sy(s1)), (sx(k, fa) - .3, sy(s1))], fill=hexa(col))
            line([(sx(k, f), y) for f, y in zip(t, lo)], stroke="#9aa3ad", stroke_width=1.5)
            line([(x + 0, y + 2) for x, y in zip([sx(k, f) for f in t], lo)], stroke="#08090b", stroke_width=2)
            if i:
                line([(sx(k, e[i]), sy(b[c])), (sx(k, e[i]), up)], stroke="#737b85", stroke_width=1.2)
for g_ in Y.CORNER:
    for k, f in ((((g_ + 45) // 90) % 4, 0), (((g_ + 45) // 90 - 1) % 4, 1)):
        w = [Y.BAND / (side * float(F.r(F.y_of_s(s))) / F.ref) for s in (0, F.s1)]
        s = -1 if f else 1
        poly([(sx(k, f), sy(0)), (sx(k, f + s * w[0]), sy(0)), (sx(k, f + s * w[1]), sy(F.s1)), (sx(k, f), sy(F.s1))], fill="#2a2e35" if g_ != Y.HOT else "#3a3f4a", stroke="#8c949e", stroke_width=1)
for r in Y.rows(F):
    dot(sx(r["k"], r["f"]), sy(r["s"]), 1.9 if r["hole"] else 1.3, "#cfe4ff" if r["hole"] else "#a9afb6")
for r in Y.seam(F):
    if r["s"] > F.s1:
        continue
    k = ((r["g"] + 45) // 90) % 4 if r["side"] > 0 else ((r["g"] + 45) // 90 - 1) % 4
    f = .20 / (F.round / 4 * float(F.r(F.y_of_s(r["s"]))))
    x = sx(k, f if r["side"] > 0 else 1 - f)
    if r["what"] in ("white", "yellow", "orange", "red"):
        dot(x, sy(r["s"]), 5, GLOW[r["what"]], opacity=.28)
    dot(x, sy(r["s"]), 2.6, GLOW[r["what"]], stroke="#6d737b" if r["what"] == "black" else "none", stroke_width=.8)
for k, n in ((3, "wall 3: door behind, open seam ahead"), (0, "wall 0: the far wall, between the two seams"), (1, "wall 1: hot seam behind, door ahead"), (2, "wall 2: between the two doors")):
    text(sx(k, .5), Y0 + 34, n, 15, a="middle")
for k, f, n in ((0, 0, "open seam, 315&#176;"), (1, 0, "hot seam, 45&#176;"), (2, 0, "door, 135&#176;"), (3, 0, "door, 225&#176;")):
    text(sx(k, f), Y0 + 56, n, 14, "#a8c4e6" if k == 0 else "#f0a060" if k == 1 else "#a09a90", "middle")
text(X0, 44, "THE IRON BELL &#183; the four walls unrolled at the middle radius, lip below, crown above", 24)
text(X0, 70, "1 : 100 in height at the middle radius; the wall is wider at the lip and narrower at the crown than drawn. Pale dots: rivet heads. Blue dots: holes left open, all in line with one spot on the floor.", 14, "#a09a90")
for s in b:
    text(X0 - 8, sy(s) + 4, f"{float(F.y_of_s(s)):.1f} m", 12, "#a09a90", "end")

cx, cy, kk = X0 + 300, 930, 40
for i in range(4):
    a = np.radians(np.linspace(-45, 45, 30) + 90 * i)
    f = F.factor(a)
    p = [(cx + 6.45 * kk * h * math.sin(t), cy - 6.45 * kk * h * math.cos(t)) for h, t in zip(f, a)]
    poly(p + [(cx, cy)], fill=["#2b3038", "#343a44", "#262a31", "#30353e"][i], stroke="#9aa3ad", stroke_width=1.6)
for i, gg in enumerate(Y.CORNER):
    t = math.radians(gg)
    for d in np.arange(1.6, 6.6, .34):
        for e in (-.16, .16):
            x, y = cx + kk * (d * math.sin(t) + e * math.cos(t)), cy - kk * (d * math.cos(t) - e * math.sin(t))
            dot(x, y, 2.4, "#cfe4ff" if gg in (Y.OPEN, Y.HOT) else "#a9afb6")
poly([(cx + kk * 1.9 * math.sin(math.radians(q)), cy - kk * 1.9 * math.cos(math.radians(q))) for q in (0, 90, 180, 270)], fill="#4a515c", stroke="#c2c9d1", stroke_width=1.6)
dot(cx, cy, .42 * kk, "#14161a", stroke="#c2c9d1", stroke_width=1.4)
text(cx, 1258, "The crown from below: four flaps folded shut, one over the other", 15, a="middle")

ox, oy, m = X0 + 1130, 1210, 38
for e in (-1, 1):
    pts = [(ox + e * m * float(F.r(v)) * .86, oy - m * v) for v in np.linspace(F.lip, F.lip + F.high, 80)]
    line(pts, stroke="#aab2bb", stroke_width=5)
    line([(ox + e * m * (float(F.r_out(v))) * .86, oy - m * v) for v in np.linspace(F.lip, F.lip + F.high, 80)], stroke="#5c636c", stroke_width=2)
line([(ox - 10.6 * m, oy), (ox + 10.6 * m, oy)], stroke="#c9c2b4", stroke_width=4)
line([(ox, oy - 15 * m), (ox, oy - 8.7 * m)], stroke="#aab2bb", stroke_width=4)
for i in range(12):
    t = np.linspace(0, 1, 30)
    line([(ox + m * .52 * math.sin(math.pi * u) ** .8 * math.sin(u * 3.6 + i * math.pi / 6), oy - m * (6.4 + 2.3 * u)) for u in t], stroke="#c9ced6", stroke_width=2)
dot(ox, oy - 7.5 * m, 11, "#ffb05a")
dot(ox, oy - 6.0 * m, .30 * m, "#3b4048", stroke="#aab2bb", stroke_width=1.5)
# the great bar with its arms and branches, seen across the line from the back wall to the marked spot
from scipy.interpolate import PchipInterpolator
C0 = np.array([14.6185, -35.2922])
side_ = np.array([-math.sin(math.radians(22.5)), math.cos(math.radians(22.5))])
flat_ = lambda P: [(ox + m * float((p[[0, 2]] - C0) @ side_), oy - m * float(p[1])) for p in P]
ways = {k: np.array(v[0], float) for k, v in json.loads((HERE / "ways.json").read_text(encoding="utf-8")).items() if not k.endswith("start")}
for k, P in ways.items():
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    Q = PchipInterpolator(d, P)(np.linspace(0, d[-1], 40))
    wide = .24 if k in ("west", "east", "back west", "back east") else .16 if k.startswith("root") else .09
    line(flat_(Q), stroke="#77808b", stroke_width=round(wide * m, 1), stroke_linecap="round", stroke_linejoin="round")
bx = ox - 1.90 * m
poly([(bx - .37 * m, oy), (bx + .37 * m, oy), (bx + .37 * m, oy - 2.14 * m), (bx - .37 * m, oy - 2.14 * m)], fill="#77808b", stroke="#c2c9d1", stroke_width=1)
line([(bx, oy - 2.14 * m), (bx, oy - 2.02 * m)], stroke="#ff9a35", stroke_width=4)
poly([(ox - .5 * m, oy), (ox + .5 * m, oy), (ox + .42 * m, oy - .45 * m), (ox - .42 * m, oy - .45 * m)], fill="#24282e", stroke="#c2c9d1", stroke_width=1)
poly([(ox - .08 * m, oy - .45 * m), (ox + .08 * m, oy - .45 * m), (ox + .08 * m, oy - 1.75 * m), (ox - .08 * m, oy - 1.75 * m)], fill="#e2c98e")
sp = (ox + 3.0 * m, oy - 1.62 * m)
for r in Y.rows(F):
    if r["hole"] and r["k"] in (1, 3) and abs(r["f"] - .5) < .12:
        e = -1 if r["k"] == 3 else 1
        y = float(F.y_of_s(r["s"]))
        line([(ox + e * m * float(F.r(y)) * .86, oy - m * y), sp], stroke="#7fa6d8", stroke_width=.8, opacity=.8)
line([(sp[0], oy), (sp[0], sp[1] - 8)], stroke="#e8e0d0", stroke_width=5)
text(ox, 1258, "Section: every hole is punched in line with one spot; the clapper is a basket of twelve twisted bars with an ember in it; behind the work in the middle the great split bar", 15, a="middle")
(HERE / "elevation.svg").write_text(f"<svg xmlns='http://www.w3.org/2000/svg' width='{W:.0f}' height='{H}' viewBox='0 0 {W:.0f} {H}'><rect width='100%' height='100%' fill='#101215'/>" + "".join(g) + "</svg>", encoding="utf-8")
print("elevation.svg", (HERE / "elevation.svg").stat().st_size // 1000, "kB; rivets on laps", len(Y.rows(F)), "holes", sum(r["hole"] for r in Y.rows(F)), "seams", len(Y.seam(F)))
