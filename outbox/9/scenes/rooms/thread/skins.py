import numpy as np

from paint import V, Area, flat, mix, ring, save, smooth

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


def paint():
    t = {}
    clay(t, "wall", (.034, .022, .016), (.060, .037, .025), 2.4, coil=.12, rough=(.62, .85), deep=.4)
    clay(t, "clay", (.20, .072, .034), (.095, .040, .024), 2.2, deep=1.3)
    clay(t, "clayin", (.27, .105, .048), (.16, .062, .032), 1.2, 1024)
    clay(t, "coat", (.085, .088, .062), (.045, .046, .036), 1.6, 1024)
    clay(t, "sooty", (.040, .030, .025), (.075, .050, .036), 1.8, 1024)
    clay(t, "soot", (.013, .011, .010), (.026, .020, .017), 1.8, 1024, deep=.6)
    clay(t, "floor", (.050, .034, .025), (.082, .055, .038), 3.0, rough=(.26, .42), deep=.12)
    ring(ME, t, "bronze", (.86, .60, .30), (.30, .165, .070), 1.0, 1024, (.24, .44), (.35, .95))
    ring(ME, t, "ring", (.86, .60, .30), (.30, .165, .070), 1.0, 512, (.24, .44), (.35, .95))
    ring(ME, t, "body", (.50, .33, .17), (.12, .070, .036), 1.0, 1024, (.30, .50))
    n = 1024
    A = Area(n, n, 1.0 / n)
    m = A.stain(1.0, 0, (.2, .6))
    save(ME, "wax", mix(V(.46, .20, .040), V(.24, .085, .018), m[..., 1]), .34 + .16 * m[..., 0], 0, A.slope("beat", .5, .35), (1, 1), t)
    flat(ME, "felt", (.020, .016, .014), t, rough=.85)
    flat(ME, "melt", (1, .5, .15), t, glow=(9, 3.4, .55))
    flat(ME, "hot", (1, .5, .15), t, glow=(5, 2.0, .35))
    flat(ME, "lampglow", (1, .7, .4), t, glow=(12, 8, 4.4))
    flat(ME, "trough", (1, .8, .6), t, glow=(1.6, 1.02, .56))
