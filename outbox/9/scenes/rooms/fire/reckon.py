"""How bright must the bed of embers be, so that as much light goes up through the pit's mouth as from the hidden lamp of the shaft? Straight paths only; the radiance of the lamp is taken as power / (pi x area), spread as Cycles reckons it. Only the ratio of the two is used for the skins."""
import numpy as np

r, n = np.random.default_rng(1), 2_000_000
MOUTH, LAMP, POWER, SPREAD = 10.8, -8.9, np.array([2340, 1120, 410]), 140
BED, R0, R1 = -9 - 1.78, 1.86, 10.9
u, p = r.random(n), r.uniform(0, 2 * np.pi, n)
t = np.sqrt(u / (1 - u))


def through(x, z, h, w=1.0):
    return float((w * (np.hypot(x + h * t * np.cos(p), z + h * t * np.sin(p)) < MOUTH)).mean())


half = np.radians(SPREAD / 2)
w = np.maximum(np.tan(half) - t, 0) / (np.tan(half) - half)
lamp = through(*r.uniform(-7.5, 7.5, (2, n)), -LAMP, w)
d, a = np.sqrt(r.uniform(R0 ** 2, R1 ** 2, n)), r.uniform(0, 2 * np.pi, n)
bed = through(d * np.cos(a), d * np.sin(a), -BED)
area = np.pi * (R1 ** 2 - R0 ** 2)
print(f"lamp: {lamp:.3f} of its light goes through the mouth, {(lamp * POWER).round(0)} W")
print(f"bed: {bed:.3f}, {area:.0f} m2, mean radiance needed {(lamp * POWER / (bed * area * np.pi)).round(3)}")
