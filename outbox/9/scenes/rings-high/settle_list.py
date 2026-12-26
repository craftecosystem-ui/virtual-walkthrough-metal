"""Leads the works of a finished bake to 1.4 times their file by their own lamps in the program's list.
python settle_list.py <beams.json from lamps.py> <light.json> <drawn.json> <new list> [<the program's film> [<lamp>=<times> ...]]
light.json: from lights.mts, which asks the program itself; drawn.json (body-drawn.json): {"id" or "id x3": [times its file in a drawing, its file's brightness there]}
body-drawn.json leaves out what a drawing shows only small and from the side. The Body: 196=.6 197=1.9 (light from the side on the engraved mirror) 220=1.25 221=1.25.
Works that no drawing shows near are reckoned: painted or tarnished ones look as bright as the light that arrives over pi, bare metal half of that."""
import json
import math
import re
import sys
from pathlib import Path

import numpy as np

CURVE = [(-12, 0), (-5, .0122), (-4, .0360), (-3, .0980), (-2, .2520), (-1, .4760), (0, .696), (1, .853), (3, .97)]


def curve(path=None):
    """The program's film: stops against what the screen shows, linear."""
    if not path:
        return np.array(CURVE).T
    t = np.fromfile(path, np.uint8).reshape(48, 48, 48, 4)[..., :3].astype(float)
    v = np.array([t[i, i, i].mean() for i in range(48)]) / 255
    return np.arange(48) / 47 * 21 - 12, np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)


def main(beams, light, drawn, out, film=None, *more):
    S, V = curve(film)
    need = lambda t: float(2 ** np.interp(t, V, S))
    B, D, Q = (json.load(open(f, encoding="utf-8")) for f in (beams, light, drawn))
    known = json.loads(Path(__file__).with_name("works-light.json").read_text(encoding="utf-8"))
    k, rows = np.ones(len(B)), []
    for name, o in D.items():
        part = name.split()[-1]
        q = next((v for i, v in Q.items() if i.split(" ")[0] == o["file"] and (" x" in i) == (part == "large")), None)
        if o["file"] not in known:
            continue
        c, metal = known[o["file"]]
        w = math.radians(o["turn"])
        f = np.array([math.sin(w) * .94, .34, math.cos(w) * .94])
        e = np.zeros(len(B))
        for i, a, *v in o["each"]:
            v = np.array(v) / (np.linalg.norm(v) or 1)
            e[i] = a * max(.25, v @ f)
        own = np.array([math.dist(b["to"], o["at"]) < (.45 if part == "large" else .16) and e[i] > .02 * e.sum() for i, b in enumerate(B)])
        if q:
            c, now = q[1], need(q[0] * q[1]) / q[1]
        else:
            now = .15 + e.sum() / math.pi * (1 - .5 * metal)
        rows.append((name, o["file"], c, now, need(1.4 * c) / c, e, own, bool(q)))
    for _ in range(30):
        for name, _, c, now, want, e, own, sure in rows:
            if own.any():
                got = now * (e * k).sum() / e.sum()
                if not .88 < want / got < 1.12:
                    s = (e * k)[own].sum() / (e * k).sum()
                    k[own] = np.clip(k[own] * (1 + (want / got - 1) / s * .5), .5, 2.2 if sure else 1.6)
    show = lambda r, c: float(np.interp(math.log2(max(r * c, 1e-5)), S, V)) / c
    for name, i, c, now, want, e, own, sure in rows:
        print(f"{name:26s}{i:16s}{'drawn' if sure else 'reckoned':9s} {show(now, c):5.2f} -> {show(now * (e * k).sum() / e.sum(), c):5.2f} times its file; lamps {', '.join(f'{j} x{k[j]:.2f}' for j in np.flatnonzero(own))}")
    for v in more:  # by hand: 196=.6
        i, by = v.split("=")
        k[int(i)] *= float(by)
    for j, b in enumerate(B):
        b["power"] = [round(v * float(k[j]), 3) for v in b["power"]]
    open(out, "w", encoding="utf-8", newline="\n").write("[\n" + ",\n".join(json.dumps(b) for b in B) + "\n]\n")


if __name__ == "__main__":
    main(*sys.argv[1:])
