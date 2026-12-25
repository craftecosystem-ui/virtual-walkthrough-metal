import numpy as np

from paint import V, Area, flat, mix, ring, save, smooth, soft

ME = "thread"


def clay(t, name, a, b, tile=2.0, n=2048, rough=(.78, .95), deep=1.0, coil=0.0, seed=.1, crack=.0):
    A = Area(n, n, tile / n)
    m, f = A.stain(tile, 0, (seed, .3)), A.stain(tile / 5, 0, (.3, seed))
    c = mix(V(*a), V(*b), np.clip(.6 * m[..., 1] + .4 * f[..., 0], 0, 1))
    sl = A.slope("beat", tile / 2, .5 * deep) + A.slope("rub", tile / 4, 1.0)
    if coil:
        _, y = A.uv()
        x = y / coil
        d = 2 * (x - np.floor(x)) - 1                     # the hollow a thread has left
        sl[..., 1] += d * .55
        c = c * (.62 + .38 * d * d)[..., None]
    save(ME, name, c, rough[0] + (rough[1] - rough[0]) * f[..., 1], 0, sl.astype(np.float32), (tile, tile), t)


def strokes(h, w, px, seed, straws, husks, fingers):
    """Chopped straw, rice husks and the marks of fingers, as pictures: pale things, their height, hollows."""
    from PIL import Image, ImageDraw
    rng = np.random.default_rng(seed)
    a, b = Image.new("L", (w, h)), Image.new("L", (w, h))
    d, e = ImageDraw.Draw(a), ImageDraw.Draw(b)
    area = h * w * px * px
    for n, long, thick in ((straws, (.012, .045), .0018), (husks, (.006, .008), .0030)):
        for _ in range(int(n * area)):
            x, y, t, l = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(0, np.pi), rng.uniform(*long) / px / 2
            d.line([(x - l * np.cos(t), y - l * np.sin(t)), (x + l * np.cos(t), y + l * np.sin(t))], fill=int(rng.uniform(110, 255)), width=max(1, round(thick / px)))
    for _ in range(int(fingers * area)):                  # three or four fingers drawn along together
        x, y, t, l = rng.uniform(0, w), rng.uniform(0, h), rng.normal(0, .5), rng.uniform(.05, .16) / px
        for k in range(rng.integers(2, 5)):
            u, v = x - k * .021 / px * np.sin(t), y + k * .021 / px * np.cos(t)
            j = rng.uniform(-.2, .2) * l
            e.line([(u + j, v), (u + l * np.cos(t) + j, v + l * np.sin(t))], fill=int(rng.uniform(120, 230)), width=max(1, round(.015 / px)))
    f = lambda im, s: soft(np.asarray(im, np.float32) / 255, s / px)
    return f(a, .0005), f(b, .0040)


def earth(t, name, size, w, h, a, b, seed, straws=900, husks=1600, fingers=9, soot=None, rough=(.80, .96), f0=.025):
    px = size[0] / w
    A = Area(w, h, px)
    m, f = A.stain(2.1, 0, (seed * .07 % 1, .3)), A.stain(.45, 0, (.3, seed * .13 % 1))
    pale, dent = strokes(h, w, px, seed, straws, husks, fingers)
    c = mix(V(*a), V(*b), np.clip(.65 * m[..., 1] + .35 * f[..., 0], 0, 1)) * (1 - .30 * dent)[..., None]
    if soot is not None:
        X, Y = A.uv()
        k = np.clip(soot(X, Y) + .55 * (m[..., 0] - .5) + .30 * (f[..., 1] - .5), 0, 1)
        c = mix(c, V(.014, .011, .010), smooth(.35, .85, k))
        pale = pale * (1 - smooth(.35, .85, k))
    c = mix(c, c * 1.6 + V(.055, .040, .020), pale * .75)
    sl = A.slope("beat", .9, .45) + A.slope("rub", .5, .8) + A.relief((pale * .0011 - dent * .0038).astype(np.float32))
    save(ME, name, c, rough[0] + (rough[1] - rough[0]) * f[..., 1], 0, sl.astype(np.float32), (size[0], h * px), t, f0=f0)


def paint():
    from greats import BODY, CLAY, ROUND, arc, P_
    t = {}
    long = float(arc(P_)[-1])
    face = lambda X: np.minimum(X, 2 * np.pi * ROUND - X) / ROUND          # the angle from the middle of the opening
    at = lambda y: float(np.interp(y, P_[:, 1], arc(P_)))
    def smoke(X, Y):                                      # the fire stood below; it licked up the back and round the neck
        low = 1 - smooth(at(.5), at(1.25), Y)
        back = smooth(1.5, 2.6, face(X)) * (.75 - .25 * smooth(at(1.6), at(2.9), Y))
        return np.maximum(np.maximum(low * .85, back), smooth(at(3.05), at(3.4), Y) * .8)
    w = 4096
    earth(t, "mould", (2 * np.pi * ROUND, long), w, int(long / (2 * np.pi * ROUND) * w) + 1, (.235, .082, .036), (.120, .046, .025), 3, soot=smoke)
    earth(t, "clayin", (1.2, 1.2), 1024, 1024, (.300, .118, .052), (.180, .070, .034), 5, 600, 1800, 0)
    earth(t, "coat", (1.4, 1.4), 1024, 1024, (.105, .104, .076), (.058, .058, .044), 7, 200, 500, 10)
    earth(t, "earth", (2.0, 2.0), 2048, 2048, (.062, .040, .029), (.034, .023, .018), 9, 500, 1500, 12)
    clay(t, "wall", (.034, .022, .016), (.060, .037, .025), 2.4, coil=.12, rough=(.62, .85), deep=.4)
    clay(t, "soot", (.013, .011, .010), (.026, .020, .017), 1.8, 1024, deep=.6)
    clay(t, "floor", (.050, .034, .025), (.082, .055, .038), 3.0, rough=(.26, .42), deep=.12)
    ring(ME, t, "bronze", (.86, .60, .30), (.30, .165, .070), 1.0, 1024, (.24, .44), (.35, .95))
    ring(ME, t, "ring", (.86, .60, .30), (.30, .165, .070), 1.0, 512, (.24, .44), (.35, .95))
    ring(ME, t, "body", (.50, .33, .17), (.12, .070, .036), 1.0, 1024, (.30, .50))
    ring(ME, t, "deep", (.150, .088, .044), (.045, .027, .016), 1.0, 1024, (.40, .60))
    n = 1024
    A = Area(n, n, 1.0 / n)
    m = A.stain(1.0, 0, (.2, .6))
    save(ME, "wax", mix(V(.46, .20, .040), V(.24, .085, .018), m[..., 1]), .34 + .16 * m[..., 0], 0, A.slope("beat", .5, .35), (1, 1), t)
    flat(ME, "felt", (.020, .016, .014), t, rough=.85)
    flat(ME, "melt", (1, .5, .15), t, glow=(9, 3.4, .55))
    flat(ME, "hot", (1, .5, .15), t, glow=(6, 2.3, .38))
    flat(ME, "lampglow", (1, .7, .4), t, glow=(5, 3.2, 1.6))
    flat(ME, "trough", (1, .6, .3), t, glow=(.55, .29, .11))
