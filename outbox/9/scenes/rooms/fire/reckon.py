"""How bright must the pit be, so that as much light goes up through its mouth as from the hidden lamp of the shaft? Straight paths only; radiance of a lamp is taken as power / (pi x area), its spread as Cycles reckons it. The bed one sees gives a part, a lamp just over it gives the rest."""
import numpy as np

r, n = np.random.default_rng(1), 1_000_000
MOUTH, LAMP, POWER, SPREAD = 10.8, -8.9, np.array([2340, 1120, 410]), 140
BED, R0, R1, OVER = -9 - 1.78, 1.86, 10.9, -10.30
u, p = r.random(n), r.uniform(0, 2 * np.pi, n)
t = np.sqrt(u / (1 - u))


def through(x, z, h, w=1.0):
    return float((w * (np.hypot(x + h * t * np.cos(p), z + h * t * np.sin(p)) < MOUTH)).mean())


half = np.radians(SPREAD / 2)
w = np.maximum(np.tan(half) - t, 0) / (np.tan(half) - half)
x, z = r.uniform(-7.5, 7.5, (2, n))
OLD = through(x, z, -LAMP, w) * POWER
d, a = np.sqrt(r.uniform(R0 ** 2, R1 ** 2, n)), r.uniform(0, 2 * np.pi, n)
SEEN = through(d * np.cos(a), d * np.sin(a), -BED) * np.pi * (R1 ** 2 - R0 ** 2) * np.pi
NEW = through(x, z, -OVER, np.hypot(x, z) > R0)


def strip(at, to, size):
    """Share of a long lamp's light that goes through the mouth."""
    at, d = np.asarray(at, float), np.asarray(to, float) - at
    d /= np.linalg.norm(d)
    side = np.cross([0, 1, 0], d)
    side /= np.linalg.norm(side)
    other = np.cross(d, side)
    s = np.sqrt(u)
    v = np.sqrt(1 - u)[:, None] * d + (s * np.cos(p))[:, None] * side + (s * np.sin(p))[:, None] * other
    q = np.random.default_rng(2).uniform(-.5, .5, (2, n))
    o = at + (q[0] * size[0])[:, None] * side + (q[1] * size[1])[:, None] * other
    up = v[:, 1] > 1e-3
    k = -o[up, 1] / v[up, 1]
    return float((np.hypot(o[up, 0] + k * v[up, 0], o[up, 2] + k * v[up, 2]) < MOUTH).sum() / n)


def lamp_for(radiance, strips=()):
    """Watts (red, green, blue) of the lamp over the embers, when the bed itself has this mean radiance and these long lamps lie at its edges."""
    more = sum((strip(q["at"], q["to"], q["size"]) * q["power"] * np.asarray(q["colour"]) for q in strips), np.zeros(3))
    return (OLD - np.asarray(radiance) * SEEN - more) / NEW


if __name__ == "__main__":
    print("through the mouth from the old lamp", OLD.round(0), "W")
    print("a bed alone would need a mean radiance of", (OLD / SEEN).round(3))
    print(f"share of the new lamp that goes through {NEW:.3f}")
