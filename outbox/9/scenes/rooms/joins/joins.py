"""Do two rooms made by two makers meet? Measures a built room against the passages of the stairs and the gates of the shaft.

    python joins.py <level> <folder with room.glb> [another folder ...]   one line for each joint; 0 when all hold
    python joins.py test                                                  shows on made-up walls that each fault is seen

It only reads. Straight looks go from inside the room outwards through the wall, 1.5 cm apart, and straight down along the way.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
from count import read
from scipy.ndimage import label

PLAN = json.loads((HERE.parents[2] / "design/plan.json").read_text(encoding="utf-8"))
HALF, HIGH = 1.50, 2.42           # the passage at the ring's edge, as the maker of the stairs gives it (issue 9)
GATE = 11.30                      # where a ring begins at the shaft
# outline of the shaft's raised arch at r 11.30: degrees from the gate's middle, metres above the floor; its outer edge runs 8 cm outside
ARCH = [(9.28, 0), (9.28, 2.80), (7.89, 3.05), (5.93, 3.18), (3.92, 3.28), (1.93, 3.38), (0, 3.52)]
DOOR = (1.313, 2.545)             # half width and height of the passage's square end at the core, r 25.90 (issue 9, 25 December)
RIM, LAP, STEP = .08, .05, .015


def faces(meshes):
    return np.concatenate([P[I] for _, P, I in meshes]) if meshes else np.zeros((0, 3, 3))


def first(V, O, D, most):
    """Way to the first face for rays from O along the one direction D."""
    e = np.array([0, 1.0, 0]) if abs(D[1]) < .9 else np.array([1.0, 0, 0])
    u = np.cross(D, e)
    u /= np.linalg.norm(u)
    v = np.cross(u, D)
    A = np.stack([V @ u, V @ v, V @ D], -1)
    o = np.stack([O @ u, O @ v, O @ D], -1)
    out = np.full(len(O), np.inf)
    lo, hi = o.min(0) - 1e-6, o.max(0) + 1e-6
    hi[2] += most
    A = A[(A.max(1) >= lo).all(1) & (A.min(1) <= hi).all(1)]
    for t in A:
        i = np.flatnonzero((o[:, 0] >= t[:, 0].min()) & (o[:, 0] <= t[:, 0].max()) & (o[:, 1] >= t[:, 1].min()) & (o[:, 1] <= t[:, 1].max()))
        if not len(i):
            continue
        a, b, c = t
        n = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(n) < 1e-14:
            continue
        x, y = o[i, 0] - a[0], o[i, 1] - a[1]
        s = (x * (c[1] - a[1]) - y * (c[0] - a[0])) / n
        w = ((b[0] - a[0]) * y - (b[1] - a[1]) * x) / n
        ok = (s >= -1e-9) & (w >= -1e-9) & (s + w <= 1 + 1e-9)
        z = a[2] + s * (b[2] - a[2]) + w * (c[2] - a[2]) - o[i, 2]
        ok &= (z > 0) & (z < most)
        out[i[ok]] = np.minimum(out[i[ok]], z[ok])
    return out


def wall(V, az, r, y, back, wide=2.4, high=3.9):
    """Which places of the wall at radius r are open: (across, up)."""
    a = math.radians(az)
    d, w = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
    s = 1 if back > 0 else -1
    X, Y = np.meshgrid(np.arange(-wide, wide + 1e-9, STEP), np.arange(.05, high, STEP))
    x, h = X.ravel(), Y.ravel()
    O = d * (np.sqrt(r * r - x * x) - back)[:, None] + w * x[:, None] + np.array([0, 1.0, 0]) * (y + h)[:, None]
    see = (~np.isfinite(first(V, O, d * s, abs(back) + .12))).reshape(X.shape)
    k, _ = label(see)  # above the ceiling one looks past the wall: what is not joined to the door counts only below 3.5 m
    way = k[(Y > 1) & (Y < 1.2) & (np.abs(X) < .2) & (k > 0)]
    see &= (Y < 3.5) | np.isin(k, way)
    return x, h, see.ravel(), X.shape


def inside(x, h, half, high):
    """How far each place lies within an upright opening; less than nothing is outside."""
    return np.minimum(half - np.abs(x), high - h)


def in_arch(x, h, r):
    p = np.array(ARCH)
    line = np.concatenate([p * [-1, 1], p[::-1][1:]])
    line = np.stack([r * np.sin(np.radians(line[:, 0])), line[:, 1]], 1)
    bow = [line[:2]]  # between two points of the scalloped part the edge swells outwards by 0.18 of the chord
    for p, q in zip(line[1:-2], line[2:-1]):
        s = np.linspace(0, 1, 9)[1:, None]
        n = np.array([-(q - p)[1], (q - p)[0]])
        bow.append(p + (q - p) * s + n * .18 * 4 * s * (1 - s))
    line = np.concatenate([*bow, line[-1:]])
    a, b = line[:-1], line[1:]
    q = np.stack([x, h], 1)[:, None]
    t = np.clip(((q - a) * (b - a)).sum(-1) / np.maximum(((b - a) ** 2).sum(-1), 1e-12), 0, 1)
    d = np.linalg.norm(q - a - t[..., None] * (b - a), axis=-1).min(1)
    X, Y = line[:, 0], line[:, 1]
    top = np.interp(x, X[1:-1], Y[1:-1])
    return np.where((np.abs(x) < X.max()) & (h < top), d, -d)


def floor(V, az, r0, r1, y, half):
    """Height of the floor along the way, in metres above the level."""
    a = math.radians(az)
    d, w = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
    R, X = np.meshgrid(np.arange(r0, r1 + 1e-9, .01), np.linspace(-half, half, 7))
    x = X.ravel()
    O = d * np.sqrt(R.ravel() ** 2 - x ** 2)[:, None] + w * x[:, None] + np.array([0, y + 1.0, 0])
    return R.ravel(), 1.0 - first(V, O, np.array([0, -1.0, 0]), 1.6)


def judge(name, x, h, open_, deep, need, half):
    bad = []
    if not (open_ & (np.abs(x) < .4) & (h < 2.1)).any():
        return [f"{name}: SHUT"]
    lap = float(deep[open_].min())
    if not np.isfinite(lap):
        return [f"{name}: nothing could be measured"]
    if lap < need - STEP * 1.01:
        i = np.flatnonzero(open_)[deep[open_].argmin()]
        area = float((open_ & (deep < 0)).sum() * STEP ** 2)
        bad.append(f"{name}: the wall {'laps only' if lap >= 0 else 'misses by'} {abs(lap) * 1000:.0f} mm at {x[i]:+.2f} m across, {h[i]:.2f} m up" + (f"; {area:.2f} m2 stand open" if area > 0 else ""))
    mid = open_ & (np.abs(x) < half - .35)
    head = min(h[(np.abs(x - c) < STEP / 2) & ~open_ & (h > .4)].min(initial=9) for c in np.unique(x[mid]))
    if head < 2.1:
        bad.append(f"{name}: headroom {head:.2f} m")
    return bad or [f"{name}: holds, lap {lap * 1000:.0f} mm or more, way {np.ptp(x[open_ & (h < 1.2)]) + STEP:.2f} m wide, headroom {head:.2f} m"]


def tread(name, R, H, a, b):
    m = (R >= a) & (R <= b)
    gone = m & ~np.isfinite(H)
    if gone.any():
        return [f"{name}: no floor from r {R[gone].min():.2f} to {R[gone].max():.2f}"]
    if np.abs(H[m]).max() > .02:
        return [f"{name}: the floor lies {H[m][np.abs(H[m]).argmax()] * 1000:+.0f} mm off at r {R[m][np.abs(H[m]).argmax()]:.2f}"]
    return [f"{name}: floor within {np.abs(H[m]).max() * 1000:.0f} mm"]


def room(level, meshes):
    y, edge = PLAN["floors"][level], PLAN["lay"][level]["edge"]
    V, said = faces(meshes), []
    if level == "mouth" and any("@c0" in n for n, _, _ in meshes):  # The Crossings
        return porch("cross-0, door of the core", V, 0) + porch("cross-4, door of the core", V, 180)
    for az, side in ((0, "north"), (180, "south")):
        x, h, o, _ = wall(V, az, edge, y, .6)
        said += judge(f"{level} {side}, landing", x, h, o, inside(x, h, HALF, HIGH), LAP, HALF)
        said += tread(f"{level} {side}, landing", *floor(V, az, edge - 1, edge, y, 1.3), edge - 1, edge - .02)
        if level not in ("fire", "mouth", "crown"):
            x, h, o, _ = wall(V, az, GATE, y, -.6, 1.88)
            said += judge(f"{level} {side}, gate of the shaft", x, h, o, in_arch(x, h, GATE) + RIM, .07, 1.5)
            said += tread(f"{level} {side}, gate of the shaft", *floor(V, az, GATE, GATE + 1, y, 1.3), GATE + .06, GATE + .98)
    return said


def porch(name, V, az, r0=25.91, r1=26.40):
    """The short way from the core's outer door to a round, 2.40 m wide: looks from its middle to both sides and up, 1.5 cm apart, all must end on something."""
    a = math.radians(az)
    d, w = np.array([math.sin(a), 0, -math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)])
    bad, wide, high = [], [], []
    A, B = (v.ravel() for v in np.meshgrid(np.arange(r0, r1, STEP), np.arange(.02, 2.40, STEP)))
    for s, side in ((1, "right"), (-1, "left")):
        f = first(V, d * A[:, None] + np.array([0, 1.0, 0]) * B[:, None], w * s, 1.6)
        if (~np.isfinite(f)).any():
            i = np.flatnonzero(~np.isfinite(f))
            bad.append(f"{name}: open to the {side}, {len(i) * STEP ** 2:.2f} m2, for instance at r {A[i[0]]:.2f}, {B[i[0]]:.2f} m up")
        wide.append(f[B < 2.0].min())
    A, B = (v.ravel() for v in np.meshgrid(np.arange(r0, r1, STEP), np.arange(-1.18, 1.18, STEP)))
    f = first(V, d * A[:, None] + w * B[:, None] + np.array([0, 1.0, 0]), np.array([0, 1.0, 0]), 2.2) + 1
    if (~np.isfinite(f)).any():
        bad.append(f"{name}: open above, {(~np.isfinite(f)).sum() * STEP ** 2:.2f} m2")
    if sum(wide) < 2.38 or f.min() < 2.08:
        bad.append(f"{name}: too narrow, {sum(wide):.2f} m wide, {f.min():.2f} m high at the sides")
    # seen from the round: whatever of the passage's square end, and 5 cm round it, is not the porch's own way must be covered
    X, Y = np.meshgrid(np.arange(-DOOR[0] - .045, DOOR[0] + .046, STEP), np.arange(.05, DOOR[1] + .05, STEP))
    g = first(V, d * 26.45 + w * X.ravel()[:, None] + np.array([0, 1.0, 0]) * Y.ravel()[:, None], -d, .60)
    see = (~np.isfinite(g)).reshape(X.shape)
    k, _ = label(see)
    loose = see & ~np.isin(k, k[(np.abs(X) < .2) & (Y > 1) & (Y < 1.2) & see])
    edge = see & ((np.abs(X) > DOOR[0] - LAP) | (Y > DOOR[1] - LAP))
    if (loose | edge).any():
        i = np.flatnonzero((loose | edge).ravel())
        bad.append(f"{name}: the passage's square end shows past the casting, {len(i) * STEP ** 2:.3f} m2, for instance {X.ravel()[i[0]]:+.2f} m across, {Y.ravel()[i[0]]:.2f} m up")
    bad = bad or [f"{name}: holds, laps the passage's square end by 5 cm, shut on both sides and above from r {r0:.2f} to {r1:.2f}, {sum(wide):.2f} m wide, {f.min():.2f} to {f.max():.2f} m high"]
    return bad + tread(name, *floor(V, az, r0, 28.0, 0, 1.15), r0, 28.0)


def test():
    """A flat wall with an opening, turned to the north at the edge of House."""
    r, y = PLAN["lay"]["house"]["edge"], PLAN["floors"]["house"]
    def made(half, high, ground=0.0):
        q = lambda a, b, c, d: np.array([[a, b, c], [a, c, d]], float)
        z = lambda x: -math.sqrt(r * r - x * x)
        P = lambda x, h: (x, y + h, z(x))
        out = [q(P(-3, -.1), P(-half, -.1), P(-half, 5), P(-3, 5)), q(P(half, -.1), P(3, -.1), P(3, 5), P(half, 5)), q(P(-half, high), P(half, high), P(half, 5), P(-half, 5))]
        out.append(q((-3, y + ground, -r - .1), (3, y + ground, -r - .1), (3, y + ground, -r + 2), (-3, y + ground, -r + 2)))
        return np.concatenate(out)
    ask = lambda V: judge("landing", *(lambda x, h, o, _: (x, h, o, inside(x, h, HALF, HIGH)))(*wall(V, 0, r, y, .6)), LAP, HALF) + tread("landing", *floor(V, 0, r - 1, r, y, 1.3), r - 1, r - .02)
    for name, V, want in (("right", made(1.44, 2.35), "holds"), ("as wide as the passage", made(1.50, 2.35), "laps only"), ("too high", made(1.44, 3.08), "misses by"), ("shut", made(.01, .02), "SHUT"), ("low", made(1.44, 1.9), "headroom"), ("floor 5 cm low", made(1.44, 2.35, -.05), "mm off"), ("no floor", made(1.44, 2.35)[:-2], "no floor")):
        got = ask(V)
        ok = any(want in g for g in got)
        print("seen" if ok else "NOT SEEN", "|", name, "|", "; ".join(got))
        if not ok:
            raise SystemExit(1)
    x, h = np.meshgrid(np.arange(-2.4, 2.4, STEP), np.arange(.05, 3.9, STEP))
    x, h = x.ravel(), h.ravel()
    for name, half, high, want in (("gate, right", 1.70, 2.80, "holds"), ("gate too wide", 1.95, 2.80, "misses by"), ("gate too high", 1.2, 3.70, "misses by")):
        got = judge("gate", x, h, (np.abs(x) < half) & (h < high), in_arch(x, h, GATE) + RIM, .07, 1.5)
        ok = any(want in g for g in got)
        print("seen" if ok else "NOT SEEN", "|", name, "|", "; ".join(got))
        if not ok:
            raise SystemExit(1)
    q = lambda *p: np.array([[p[0], p[1], p[2]], [p[0], p[2], p[3]]], float)
    a, b = -25.8, -28.2
    way = [q((-2, 0, a), (2, 0, a), (2, 0, b), (-2, 0, b)), q((-2, 2.42, a), (2, 2.42, a), (2, 2.42, b), (-2, 2.42, b)), *[q((s * 1.2, -.1, -26.3), (s * 1.5, -.1, -26.3), (s * 1.5, 2.7, -26.3), (s * 1.2, 2.7, -26.3)) for s in (-1, 1)], q((-1.5, 2.4, -26.3), (1.5, 2.4, -26.3), (1.5, 2.7, -26.3), (-1.5, 2.7, -26.3)), *[q((s * 1.2, -.1, a), (s * 1.2, -.1, b), (s * 1.2, 2.5, b), (s * 1.2, 2.5, a)) for s in (-1, 1)]]
    for name, keep, want in (("porch, right", way, "holds"), ("porch without a wall", way[:-1], "open to the"), ("porch without a ceiling", [way[0], *way[2:]], "open above"), ("porch with bare corners", [*way[:4], *way[5:]], "shows past"), ("porch without a floor", way[1:], "no floor")):
        got = porch("porch", np.concatenate(keep), 0)
        ok = any(want in g for g in got)
        print("seen" if ok else "NOT SEEN", "|", name, "|", "; ".join(got))
        if not ok:
            raise SystemExit(1)


if __name__ == "__main__":
    if sys.argv[1:] == ["test"]:
        test()
        raise SystemExit
    said = room(sys.argv[1], [m for d in sys.argv[2:] for m in read(next(p for p in (Path(d) / "room.glb", Path(d)) if p.is_file()))])
    print("\n".join(said))
    raise SystemExit(0 if all(": holds" in s or ": floor within" in s for s in said) else 1)
