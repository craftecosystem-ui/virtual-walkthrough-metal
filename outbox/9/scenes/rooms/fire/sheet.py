"""The drawn elevation: both outer walls unrolled, the pit's edge, one section. Vectors only. python sheet.py"""
import math
import subprocess
import sys

from layout import *

K = 40
INK, IRON, BRICK, SOOT, SAND, EMBER, COOL, PAPER = "#241a14", "#3a3633", "#8d4a30", "#54352a", "#b59a72", "#f08a34", "#a9c8e6", "#efe6d6"
out = []
R = lambda x, y, w, h, c, o=1, s=INK, sw=.03: out.append(f'<rect x="{x:.3f}" y="{-y - h:.3f}" width="{w:.3f}" height="{h:.3f}" fill="{c}" opacity="{o}" stroke="{s}" stroke-width="{sw}"/>')
P = lambda pts, c="none", s=INK, sw=.03, o=1, close=True: out.append(f'<path d="M{"L".join(f"{x:.3f} {-y:.3f}" for x, y in pts)}{"Z" if close else ""}" fill="{c}" stroke="{s}" stroke-width="{sw}" opacity="{o}" stroke-linejoin="round"/>')
C = lambda x, y, r, c, s=INK, sw=.03, o=1: out.append(f'<circle cx="{x:.3f}" cy="{-y:.3f}" r="{r:.3f}" fill="{c}" stroke="{s}" stroke-width="{sw}" opacity="{o}"/>')
T = lambda x, y, s, z=.32, a="middle", c=INK, w="normal": out.append(f'<text x="{x:.3f}" y="{-y:.3f}" font-family="Georgia,serif" font-size="{z}" text-anchor="{a}" fill="{c}" font-weight="{w}">{s}</text>')
arch = lambda x, w, y0, y1, rise, n=16: [(x - w / 2, y0), (x - w / 2, y1)] + [(x - w / 2 * math.cos(math.pi * i / n), y1 + rise * math.sin(math.pi * i / n)) for i in range(1, n)] + [(x + w / 2, y1), (x + w / 2, y0)]
deg = math.pi / 180 * OUTER


def wall(side, y0):
    a0, a1 = (0, 180) if side == "east" else (180, 360)
    X = lambda az: (az - a0) * deg
    out.append(f'<g transform="translate(0 {y0})">')
    W = X(a1)
    R(0, 0, W, 8, SOOT)
    R(0, 0, W, 4.9, BRICK)
    R(0, 0, W, 1.05, IRON)
    for g in [g for g in GIRDERS if a0 < g < a1] + ([] if side == "east" else []):
        x = X(g)
        R(x - .26, 0, .52, 5.75, BRICK)
        P([(x - .42, 5.75), (x + .42, 5.75), (x + .30, 6.55), (x + .16, 6.75), (x + .16, 7.95), (x - .16, 7.95), (x - .16, 6.75), (x - .30, 6.55)], IRON)
    for k in range(a0 // 10, a1 // 10 + 1):
        c = X(10 * k)
        n = 20
        P([(c - 1.75, 7.62)] + [(c - 1.75 + 3.5 * i / n, 7.62 + .35 * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(c + 1.75, 7.62)], "#6d4433")
        P(arch(c, 2.86, 1.05, 4.0, .62), "#7a3f2a", sw=.05)
    if side == "east":
        for i, q in enumerate(PLAY):
            x = X(q["az"])
            kind = ["forge", "holes", "forge", "shelf", "oven", "shelf", "muffle", "chest"][i]
            if kind == "forge":
                w = 1.25 if i == 0 else .85
                P([(x - w, 0), (x + w, 0), (x + w, .80), (x - w, .80)], BRICK, sw=.05)
                P([(x - w, 1.95), (x + w, 1.95), (x + w - .13, 2.3), (x + .34, 3.6), (x + .28, 7.4), (x - .28, 7.4), (x - .34, 3.6), (x - w + .13, 2.3)], IRON, sw=.05)
                C(x, .95, .30, EMBER, "none", o=.9)
            if kind == "holes":
                P([(x - 1.6, 0), (x + 1.6, 0), (x + 1.6, .42), (x - 1.6, .42)], BRICK, sw=.05)
                P([(x - 1.3, 2.2), (x + 1.3, 2.2), (x + .7, 5.2), (x + .7, 8), (x - .7, 8), (x - .7, 5.2)], "#a3603f", sw=.05)
                for j in (-1, 0, 1):
                    R(x + j - .28, .42, .56, .10, EMBER)
            if kind == "shelf":
                for y in (1.25, 1.95, 2.65):
                    R(x - 1.3, y, 2.6, .06, IRON)
                    for j in range(7):
                        C(x - 1.1 + .36 * j, y + .20, .13, INK if i == 5 else SAND)
            if kind == "oven":
                P(arch(x, 2.4, 0, .9, 1.2), "#a3603f", sw=.05)
                P(arch(x, .8, .45, .8, .4), EMBER)
            if kind == "muffle":
                P(arch(x, 1.9, 0, 1.25, .5), "#a3603f", sw=.05)
                P(arch(x, .7, .7, 1.0, .3), EMBER)
                P([(x - .15, 1.7), (x - .15, 7.4), (x + .15, 7.4), (x + .15, 1.7)], IRON)
            if kind == "chest":
                R(x - 1.0, 0, 2.0, .95, IRON, sw=.05)
                P([(x, 1.6), (x, 3.3)], s=IRON, sw=.06, close=False)
                P([(x - .8, 3.1), (x + .8, 3.1)], s=IRON, sw=.06, close=False)
                for j in (-.8, .8):
                    P([(x + j - .25, 1.9), (x + j, 3.1), (x + j + .25, 1.9)], s=IRON, sw=.03)
            T(x, -.55, q["name"], .42)
        for a in range(30, 160, 20):
            x = X(a)
            for j in range(9):
                u = x - 1.1 + .275 * j
                P([(u, 3.2), (u, 1.75 + .25 * (j % 3))], s=INK, sw=.06, close=False)
                R(u - .10, 1.65 + .25 * (j % 3), .20, .14, IRON)
            R(x - 1.3, 3.2, 2.6, .09, IRON)
        T(X(90), 9.1, "THE FIRE, outer wall from north to south: work by hand. Behind each place of work its own hearth, shelf or oven; tools and moulds between", .55)
    else:
        for q in MACHINES:
            x, r = X(bearing(q["x"], q["z"])), q["r"]
            P(arch(x, 2 * r * OUTER / 18.8, 0, 2.1, 1.0), IRON, o=.55, sw=.05)
            T(x, -.55, q["id"], .42)
        a, b = X(FURNACE["a"]), X(FURNACE["b"])
        m = (a + b) / 2
        P([(a, 0), (b, 0), (b - .35, FURNACE["high"]), (m + 1.5, FURNACE["high"] + .5), (m + 1.25, 8), (m - 1.25, 8), (m - 1.5, FURNACE["high"] + .5), (a + .35, FURNACE["high"])], "#a3603f", sw=.07)
        for y in (1.7, 3.1, 4.6):
            R(a + .1, y, b - a - .2, .13, IRON)
        x = X(RUN["start"])
        P(arch(x, 1.5, 0, .85, .55), INK)
        P(arch(x, .5, 0, .35, .2), EMBER)
        P(arch(m + .7, 1.0, 2.05, 2.6, .3), EMBER)
        s = X(SLIT["az"])
        R(s - SLIT["wide"] / 2, SLIT["y"][0], SLIT["wide"], SLIT["y"][1] - SLIT["y"][0], COOL, sw=.07)
        P([(s - .6, 4.85), (s + .6, 4.85), (s + 3.2, 0), (s + .4, 0)], COOL, "none", o=.28)
        P([(X(284), 4.95), (a + .2, 4.95)], s=IRON, sw=.42, close=False)
        T(X(300), 5.35, "wind pipe from the blowing engine", .34, c="#f4e8d4")
        T(X(270), 9.1, "THE IRONWORKS, outer wall from south to north: the same work by water and steam. The furnace stands behind the shear", .55)
        P([(X(180 + 180 / 30), WAY(6) - F + 3.2), (W, 9 + 3.2 - .9)], s="#f4e8d4", sw=.03, close=False, o=.0)
    for q0, q1 in WALLS:
        if a0 <= q0 < a1:
            R(X(q0), 0, X(q1) - X(q0), 8, INK)
    R(-.0, 0, W, 8, "none", sw=.06)
    for x in (0, W):
        P(arch(x, 3.0, 0, 2.7, .75), "#caa27a", sw=.05)
    P([(0, 0), (W, 0)], s=INK, sw=.12, close=False)
    out.append("</g>")


def section(y0, x0):
    out.append(f'<g transform="translate({x0} {y0})">')
    P([(-23, -3.2), (23, -3.2), (23, 0), (INNER, 0), (INNER, BED), (-INNER, BED), (-INNER, 0), (-23, 0)], "#6b5442")
    P([(-10.7, BED), (10.7, BED), (10.7, BED + .10), (-10.7, BED + .10)], EMBER)
    P([(-10.7, BED), (10.7, BED), (14, 8), (-14, 8)], EMBER, "none", o=.16)
    R(-1.5, BED, 3, 9.8 - BED, "#b98a45")
    for s in (-1, 1):
        P([(s * 10.9, 8.1), (s * 22.5, 8.1), (s * 22.5, 8.9), (s * 10.9, 8.9)], "#6b5442")
        P([(s * 10.98, 8.1), (s * 21.9, 8.1), (s * 21.9, 6.55), (s * 20.2, 6.9), (s * 11.1, 7.5)], IRON)
        P([(s * 21.9, 5.7), (s * 21.9, 5.2), (s * 18.2, 7.0), (s * 18.6, 7.0)], IRON)
        P([(s * 21.9, 0), (s * 22.5, 0), (s * 22.5, 8.9), (s * 21.9, 8.9)], BRICK)
        P([(s * 10.92, 0), (s * 11.14, 0), (s * 11.14, .46), (s * 10.92, .46)], BRICK)
        P([(s * 11.03, .46), (s * 11.03, 1.06)], s=IRON, sw=.06, close=False)
        R(s * RUN["r"] - .2, -.22, .4, .16, EMBER)
        P([(s * 22.5, 9), (s * 25.3, 9)], s=INK, sw=.08, close=False)
        x = s * 13.6
        P([(x - .2, 0), (x + .2, 0), (x + .24, 1.0), (x + .12, 1.45), (x, 1.72), (x - .12, 1.45), (x - .24, 1.0)], INK)
    P([(-10.15, 0), (-10.15, -1.3), (10.15, -1.3), (10.15, 0)], "none", "#caa95e", .06, close=False)
    P([(-26, 6.6), (-21.9, 6.2), (-13, 0), (-17, 0), (-21.9, 4.2)], COOL, "none", o=.35)
    T(0, -4.1, "Section west to east. The bed lies 1.78 m under the floor, so that the gong (thin gold line) can come down to it", .55)
    T(-24.2, 7.3, "sky", .4)
    out.append("</g>")


W = 180 * deg
wall("east", 0)
wall("west", 12.2)
section(26.2, W / 2)
svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.5 -11.6 {W + 3:.2f} 43.6" width="{(W + 3) * K:.0f}" height="{43.6 * K:.0f}"><rect x="-2" y="-12" width="{W + 4:.2f}" height="46" fill="{PAPER}"/>' + "".join(out) + f'<text x="0" y="-10.3" font-family="Georgia,serif" font-size=".95" fill="{INK}">The Fire and The Ironworks: walls unrolled at r 21.9 m, and a section</text><g transform="translate(0 31)"><path d="M0 0H10" stroke="{INK}" stroke-width=".12"/><text x="0" y="-.3" font-family="Georgia,serif" font-size=".4">0</text><text x="10" y="-.3" font-family="Georgia,serif" font-size=".4">10 m</text></g></svg>'
(HERE / "sheets").mkdir(exist_ok=True)
(HERE / "sheets/elevation.svg").write_text(svg, encoding="utf-8")
