"""The four petals of the Brass Bell as vectors: one list for the drawn sheet, the relief picture and the shapes.
A petal is W wide and H high in the metres of the skin; upwards everything on it grows smaller with the bell."""
import math
import sys

import numpy as np

from pathlib import Path

from form import Wall

TAU = 2 * math.pi
F = Wall("brass", cusps=range(0, 360, 30))
W, H = F.round / 12 * F.ref, (F.q1 - F.Q[0]) * F.ref
ORDER = (0, 2, 1, 3, 0, 1, 2, 3, 1, 0, 2, 3)
NAMES = ("the sunflower", "the turned sun", "flutes", "strings of dishes")
FOOT, TIP = .98, 11.6
MOULD = ((.10, .055), (.235, .030), (.62, .030), (.755, .060), (.87, .022))
LOW = .428


def half(v):
    """Half the width of the petal's inner outline at height v."""
    t = np.clip((np.asarray(v, float) - FOOT) / (TIP - FOOT), 0, 1)
    return (W / 2 - .30) * np.minimum(1, (np.minimum(t / .10, 1) * (2 - np.minimum(t / .10, 1))) ** .5) * (1 - np.clip((t - .30) / .70, 0, 1) ** 1.9) ** .80


LOWS = 10


def low(n=LOWS):
    """The row above the rim, clear of the ridges at both ends."""
    return [((i / (n - 1) - .5) * (W - .82), LOW, .135, 1) for i in range(n)]


def dishes(kind):
    """x, y, radius, form: 1 stands out, -1 is hollow, 2 is the great disc."""
    out = []
    if kind == 0:
        # a sunflower: every dish turned by the golden angle from the last, small in the middle
        c, rho, n = 3.70, .12, 0
        while rho < 8:
            r0 = min(.036 + .066 * rho, .175)
            a = n * math.pi * (3 - math.sqrt(5))
            x, v = rho * math.sin(a), c + rho * math.cos(a)
            r = r0 * (1 - .42 * max(0, v - c - 1) / (TIP - c))
            if FOOT + r + .05 < v < TIP and float(half(v)) - abs(x) > r + .04:
                out.append((x, v, r, -1 if n % 13 == 5 else 1))
            rho += 4.55 * r0 * r0 / (TAU * rho)
            n += 1
    elif kind == 1:
        c = 4.15
        out.append((0, c, 1.30, 2))
        out += [(1.62 * math.sin(a), c + 1.62 * math.cos(a), .118 if i % 2 else .155, 1) for i, a in enumerate(np.arange(24) * TAU / 24)]
        v = c + 2.35
        for r in (.36, .30, .25, .205, .165, .135, .11, .09):
            out.append((0, v, r, 1 if r != .25 else -1))
            v += r * 2.15 + .19
    elif kind == 3:
        for i in range(-4, 5):
            x = i * .445
            v, r, n = FOOT + .30 + .17 * abs(i) + (.13 if i % 2 else 0), .150 if i % 2 else .185, 0
            while float(half(v)) > abs(x) + r + .03 and v < TIP - .4:
                out.append((x * (1 - .0 * v), v, r, -1 if n % 5 == 4 else 1))
                v += r * 2 + .10 + .022 * n
                r = max(.052, r * .945)
                n += 1
    return out


FLUTES = 9


def flute(x, v):
    """For the third petal: place across a flute (-1 to 1) and whether one is inside."""
    m = np.maximum(half(v) - .02, 1e-3)
    q = x / m * FLUTES / 2 + FLUTES / 2
    foot = FOOT + .20 + .10 * np.abs(np.floor(q) - FLUTES // 2)
    return (q % 1) * 2 - 1, (np.abs(x) < m) & (v > foot) & (v < TIP - .04), v - foot


def sheet(path):
    k, gap = 74, .55
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {(4 * (W + gap) + 7.6) * k:.0f} {(H + 2.3) * k:.0f}" font-family="Georgia, serif">', '<rect width="100%" height="100%" fill="#f3ecdc"/>']
    X = lambda i, x: (gap + i * (W + gap) + W / 2 + x) * k
    Y = lambda v: (H + 1.0 - v) * k
    for i in range(4):
        out.append(f'<rect x="{X(i, -W / 2):.0f}" y="{Y(H):.0f}" width="{W * k:.0f}" height="{H * k:.0f}" fill="#8a6a35" stroke="#3b2a12" stroke-width="2"/>')
        v = np.linspace(FOOT, TIP, 60)
        h = half(v)
        p = " ".join(f"{X(i, x):.0f},{Y(y):.0f}" for x, y in [*zip(h, v), *zip(-h[::-1], v[::-1])])
        out.append(f'<polygon points="{p}" fill="#6b4e24" stroke="#f0d27c" stroke-width="3"/>')
        for y, r in MOULD:
            out.append(f'<rect x="{X(i, -W / 2):.0f}" y="{Y(y + r):.0f}" width="{W * k:.0f}" height="{2 * r * k:.1f}" fill="#d9b657" stroke="#5a4015" stroke-width=".6"/>')
        if i == 2:
            for j in range(FLUTES + 1):
                q = np.linspace(FOOT + .25, TIP - .35, 40)
                x = (j / FLUTES * 2 - 1) * (half(q) - .02)
                out.append(f'<polyline points="{" ".join(f"{X(i, a):.0f},{Y(b):.0f}" for a, b in zip(x, q))}" fill="none" stroke="#f0d27c" stroke-width="4"/>')
        for x, y, r, s in low() + dishes(i):
            for z, c in ((1, "#e9c866" if s > 0 else "#b98f3a"), (.78, "#f6dd8e" if s > 0 else "#8f6a26")) + (((.55, "#d9b657"), (.2, "#fff1bd")) if s == 2 else ()):
                out.append(f'<circle cx="{X(i, x):.1f}" cy="{Y(y):.1f}" r="{r * z * k:.1f}" fill="{c}" stroke="#4b3512" stroke-width=".7"/>')
        out.append(f'<text x="{X(i, 0):.0f}" y="{Y(-.42):.0f}" font-size="26" text-anchor="middle" fill="#2c1f0c">{NAMES[i]}</text>')
    cx, cy, R = (4 * (W + gap) + 3.8) * k, 4.3 * k, 3.1 * k
    a = np.radians(np.arange(0, 361, 2))
    for f, w in ((1.03, 4), (.88, 1.5), (.72, 1.5), (.2, 1.5)):
        out.append(f'<polygon points="{" ".join(f"{cx + R * f * F.factor(t) * math.sin(t + math.radians(F.az)):.0f},{cy - R * f * F.factor(t) * math.cos(t + math.radians(F.az)):.0f}" for t in a[:-1])}" fill="none" stroke="#3b2a12" stroke-width="{w}"/>')
    for n, kind in enumerate(ORDER):
        t = math.radians(n * 30 + 15 + F.az)
        out.append(f'<text x="{cx + R * .94 * math.sin(t):.0f}" y="{cy - R * .94 * math.cos(t) + 8:.0f}" font-size="24" text-anchor="middle" fill="#7a2e12">{kind + 1}</text>')
    for s in F.stands:
        out.append(f'<circle cx="{cx + (s["x"] - F.c[0]) * R / 12.4:.0f}" cy="{cy + (s["z"] - F.c[1]) * R / 12.4:.0f}" r="9" fill="#d9b657" stroke="#3b2a12"/>')
    for e in F.entrances():
        t = math.radians(e)
        out.append(f'<path d="M{cx + R * 1.18 * math.sin(t):.0f} {cy - R * 1.18 * math.cos(t):.0f}L{cx + R * .8 * math.sin(t):.0f} {cy - R * .8 * math.cos(t):.0f}" stroke="#7a2e12" stroke-width="6"/>')
    y0, by = (H + .9) * k, 1 / 14.5 * 6.6 * k
    ys = np.linspace(F.lip, F.lip + F.high, 60)
    for s in (-1, 1):
        out.append(f'<polyline points="{" ".join(f"{cx + s * float(F.r(y)) * by * .56:.0f},{y0 - y * by * .56:.0f}" for y in ys)}" fill="none" stroke="#3b2a12" stroke-width="4"/>')
    out.append(f'<path d="M{cx - 12.4 * by * .56:.0f} {y0:.0f}h{24.8 * by * .56:.0f}" stroke="#3b2a12" stroke-width="4"/><circle cx="{cx:.0f}" cy="{y0 - 8.9 * by * .56:.0f}" r="{.62 * by * .56:.0f}" fill="#d9b657"/><path d="M{cx - 1.5 * by * .56:.0f} {y0 - 8.1 * by * .56:.0f}h{3 * by * .56:.0f}" stroke="#b06a1a" stroke-width="5"/><path d="M{cx - 6 * by * .56:.0f} {y0}v{-1.7 * by * .56:.0f}" stroke="#7a2e12" stroke-width="4"/>')
    out.append(f'<text x="{gap * k:.0f}" y="{.55 * k:.0f}" font-size="34" fill="#2c1f0c">The Brass Bell: four petals unrolled (each {W:.2f} m wide at the middle, {F.s1:.2f} m up the wall), their order in the plan, and the section</text></svg>')
    open(path, "w", encoding="utf-8").write("\n".join(out))
    print(path, [len(dishes(i)) for i in range(4)], "dishes, petal", round(W, 3), round(H, 3))


if __name__ == "__main__":
    sheet(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parent / "elevation.svg")
