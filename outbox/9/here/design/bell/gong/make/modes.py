"""Bending modes of the sand table: a flat ring of bronze, both edges free (Kirchhoff plate).
   python modes.py check        a full disc against the published values for a free disc
   python modes.py list         the modes and, for some thicknesses, which one lies nearest to each ring's tone
   python modes.py write FILE   the table for figures.ts"""
import json, sys
import numpy as np
from scipy.special import jv, yv, iv, kv, jvp, yvp, ivp, kvp
from scipy.optimize import brentq

NU, E, RHO = .34, 1.05e11, 8700.
A, B = 1.68, 4.39
SA = 132.
RATIO = dict(mouth=1, house=9 / 8, market=5 / 4, field=4 / 3, voice=3 / 2, body=5 / 3, sky=15 / 8, lamp=2)
THICK = .050


def rows(n, k, r, nu, full):
    x = k * r
    out = []
    for f, d, s in ((jv, jvp, -1), (yv, yvp, -1), (iv, ivp, 1), (kv, kvp, 1)):
        if full and f in (yv, kv):
            continue
        w, w1, w2 = f(n, x), k * d(n, x), k * k * d(n, x, 2)
        out.append((w2 + nu * (w1 / r - n * n * w / r**2), s * k * k * w1 - (1 - nu) * n * n / r**2 * (w1 - w / r)))
    return np.array(out).T


def matrix(n, k, a, b, nu):
    m = rows(n, k, b, nu, True) if a == 0 else np.vstack([rows(n, k, a, nu, False), rows(n, k, b, nu, False)])
    return m / np.abs(m).max(0)


def roots(n, a, b, nu, top, step=.01):
    ks = np.arange(.15 if n else .3, top / b, step / b)
    ks = ks[ks * b > max(.6, .55 * n)]
    d = np.array([np.linalg.det(matrix(n, k, a, b, nu)) for k in ks])
    return [brentq(lambda q: np.linalg.det(matrix(n, q, a, b, nu)), ks[i], ks[i + 1], xtol=1e-12) for i in range(len(ks) - 1) if d[i] * d[i + 1] < 0]


def shape(n, k, a, b, nu, r):
    m = np.vstack([rows(n, k, a, nu, False), rows(n, k, b, nu, False)])
    s = np.abs(m).max(0)
    c = np.linalg.svd(m / s)[2][-1] / s
    w = c[0] * jv(n, k * r) + c[1] * yv(n, k * r) + c[2] * iv(n, k * r) + c[3] * kv(n, k * r)
    return w / w[-1]


def hertz(k, t):
    return k * k / (2 * np.pi) * t * np.sqrt(E / (12 * RHO * (1 - NU**2)))


def modes(top=30., most=14):
    r = np.linspace(A, B, 2001)
    out = []
    for n in range(most + 1):
        for k in roots(n, A, B, NU, top):
            w = shape(n, k, A, B, NU, r)
            out.append(dict(n=n, k=k, circles=int((np.diff(np.sign(w)) != 0).sum()), w=w, mass=float(np.trapezoid(w * w * r, r))))
    return r, sorted(out, key=lambda q: q["k"])


if __name__ == "__main__":
    what = sys.argv[1]
    if what == "check":
        for n in (2, 0, 3, 1):
            print(n, [round((k) ** 2, 3) for k in roots(n, 0, 1., .33, 8.)][:2])
    else:
        r, ms = modes()
        print(len(ms), "modes", *(f"({m['n']},{m['circles']})" for m in ms[:12]))
        if what == "list":
            for t in (.02, .025, .03, .035, .04, .05, .06):
                line = []
                for name, q in RATIO.items():
                    f = SA / 2 * q
                    m = min(ms, key=lambda m: abs(np.log(hertz(m["k"], t) / f)))
                    line.append(f"{name} {f:.1f}: ({m['n']},{m['circles']}) {hertz(m['k'], t):.1f}")
                print(t, "highest", round(hertz(ms[-1]["k"], t)), "|", " | ".join(line))
        else:
            q = np.linspace(A, B, 48)
            json.dump(dict(inner=A, outer=B, thick=THICK, samples=48, modes=[dict(n=m["n"], circles=m["circles"], hz=round(hertz(m["k"], THICK), 3), mass=round(m["mass"], 4), w=[round(float(v), 4) for v in np.interp(q, r, m["w"])]) for m in ms]), open(sys.argv[2], "w"), separators=(",", ":"))
