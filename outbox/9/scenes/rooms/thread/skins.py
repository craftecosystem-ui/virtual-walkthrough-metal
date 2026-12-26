import numpy as np

from PIL import Image

from form import ROOMS
from paint import V, Area, flat, mix, ring, save, smooth, soft, wide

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


def grain(name, side=1.1, n=1024):
    """For a look from under a metre: grains of sand in the beaten earth, seamless, laid over the large picture. 128 in the roughness is no change."""
    px = side / n
    coarse, fine = (wide(n, n, px, long, short, b, seed, wrap=True) for long, short, b, seed in ((.045, .006, .6, 71), (.010, .0024, .2, 72)))
    A = Area(n, n, px)
    sl = sum((lambda s: s / s.std() * k)(A.relief(h, True)) for h, k in ((coarse, .030), (fine, .022)))
    k = float(np.percentile(np.abs(sl), 99.99) / .9)
    v = np.dstack([-np.clip(sl, -k, k) / k, np.ones((n, n), np.float32)])
    v /= np.linalg.norm(v, axis=2, keepdims=True)
    out = ROOMS / ME
    out.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.ascontiguousarray(((v * .5 + .5) * 255 + .5).astype(np.uint8)[::-1])).save(out / f"{name}-detail-normal.png")
    f = np.clip(20 * (.7 * coarse + .7 * fine), -90, 90)
    for _ in range(4):
        f += 128 - np.round(128 + f).clip(0, 255).mean()
    Image.fromarray(np.ascontiguousarray(np.round(128 + f).clip(0, 255).astype(np.uint8)[::-1])).save(out / f"{name}-detail-rough.png")
    d = {"metres": [side, side], "normal": f"{name}-detail-normal.png", "rough": f"{name}-detail-rough.png", "normalScale": round(k, 4)}
    return {"detail": d, "detailNormal": d["normal"], "detailRough": d["rough"]}


def beaten(t, n=4096):
    """The floor: red earth beaten and rubbed by hand, one picture for the whole room, so nothing comes twice. The thread lies in a groove of its own."""
    from scipy.ndimage import distance_transform_edt
    from PIL import ImageDraw
    from base import C, F, inlay
    R = 2 * (F.floor_r + .06)
    px = R / n
    roll = lambda a: np.roll(a, (n // 2, n // 2), (0, 1))     # the picture begins in the middle of the room
    w = lambda long, short, b, seed: wide(n, n, px, long, short, b, seed)
    big, mid, fine, dents = w(9, 1.2, 1.2, 61), w(1.6, .22, 1.0, 62), w(.20, .02, .6, 63), w(2.6, .13, 1.1, 64)
    I = (inlay(1200) - [C[0], C[2]]) * [1, -1] / px + n / 2
    line = Image.new("L", (n, n), 255)
    ImageDraw.Draw(line).line([tuple(v) for v in I], fill=0, width=1)
    far = distance_transform_edt(np.asarray(line)) * px
    lip = np.exp(-((far - .075) / .030) ** 2) + .35 * np.exp(-((far - .15) / .07) ** 2)
    in_ = 1 - smooth(.040, .066, far)
    pale, dent = strokes(n, n, px, 65, 26, 0, 0)          # here and there a straw
    c = mix(V(.170, .102, .070), V(.275, .172, .122), np.clip(.5 + .20 * big + .15 * mid + .07 * fine, 0, 1))
    c = mix(c, c * 1.35 + V(.03, .022, .012), .5 * np.clip(pale * 2.2, 0, 1)) * (1 - .35 * in_ + .10 * lip)[..., None]
    h = .0022 * dents + .0011 * mid + .00022 * fine + .0022 * lip - .0035 * in_
    rough = np.clip(.62 + .05 * mid + .04 * fine - .06 * big + .05 * lip, .42, .85)
    A = Area(n, n, px)
    save(ME, "floor", roll(c), roll(rough), 0, roll(A.relief(h.astype(np.float32))).astype(np.float32), (R, R), t, **grain("floor"))


def cloud(n, across, along, rng):
    """Soft noise from 0 to 1 that repeats at the edges, with its own number of waves each way."""
    g = rng.uniform(0, 1, (along, across))
    def line(v, k):
        x = np.arange(n) / n * k
        i, f = x.astype(int), x % 1
        f = f * f * (3 - 2 * f)
        return i % k, (i + 1) % k, f
    a, b, f = line(g, across)
    c, d, h = line(g, along)
    G = g[:, a] * (1 - f) + g[:, b] * f
    return (G[c] * (1 - h)[:, None] + G[d] * h[:, None]).astype(np.float32)


def wax(t, name, strands, n=2048, tile=.96, light=(.56, .245, .024), dark=(.30, .105, .010), inside=.040):
    """Beeswax, honey yellow to amber, each strand its own tone, pressed by thumbs, clay dust in the grooves."""
    rng = np.random.default_rng(21 + strands)
    A = Area(n, n, tile / n)
    X = np.arange(n) / n
    big, fine = cloud(n, 6, 6, rng), cloud(n, 60, 60, rng)
    if strands:
        i = (X * strands).astype(int)
        tone = rng.uniform(0, 1, strands)[i][None] * .62 + cloud(n, strands, 5, rng) * .38
        dust = np.abs((X * strands) % 1 * 2 - 1)[None] ** 5 * (.45 + .9 * cloud(n, 40, 24, rng))
    else:
        tone = .55 * cloud(n, 9, 9, rng) + .45 * cloud(n, 26, 26, rng)
        dust = np.clip(cloud(n, 34, 34, rng) * 1.9 - 1.35, 0, 1) * .8
    dust = np.clip(dust, 0, 1)
    thumb = np.zeros((n, n), np.float32)
    G = (np.arange(-70, 71) / 70)
    gx, gy = np.meshgrid(G, G)
    for _ in range(70):                                   # shallow ovals, where a thumb has pressed the thread down
        x, y = rng.integers(0, n, 2)
        a = rng.uniform(0, np.pi)
        u, v = gx * np.cos(a) + gy * np.sin(a), gy * np.cos(a) - gx * np.sin(a)
        s = np.clip(1 - (u / .62) ** 2 - (v / .92) ** 2, 0, 1) ** .7 * rng.uniform(.5, 1)
        iy, ix = (y + np.arange(-70, 71)) % n, (x + np.arange(-70, 71)) % n
        thumb[np.ix_(iy, ix)] = np.maximum(thumb[np.ix_(iy, ix)], s)
    c = mix(V(*light), V(*dark), np.clip(tone * 1.05 + .25 * (big - .5) + .16 * (fine - .5), 0, 1))
    c = mix(c, c * 1.22, .8 * thumb)
    thin = np.zeros((n, n), np.float32)
    if strands:                                           # where a strand is thin, at both its edges, the light goes through it
        thin = smooth(.45, .92, np.abs((X * strands) % 1 * 2 - 1))[None] * (.6 + .4 * cloud(n, 30, 12, rng))
        c = mix(c, V(.78, .270, .022), .6 * thin)
    c = mix(c, V(.34, .20, .10), .45 * dust)
    rough = np.clip(.45 + .12 * fine + .08 * big - .07 * thumb + .28 * dust, 0, 1)
    sl = A.slope("beat", tile / 4, .55) + A.relief((-.0011 * thumb + .0007 * fine).astype(np.float32))
    save(ME, name, c, rough, 0, sl.astype(np.float32), (tile * (1.5 if strands else 1), tile), t, glow=(np.clip(.25 + .75 * thin, 0, 1), inside * V(1, .36, .035)) if inside else None)


def wound(t, n=2048, strands=32, tile=.96):
    """Wax threads laid side by side, 45 mm wide in the picture: their roundness is in the relief, their grooves are dark, no two have one tone."""
    rng = np.random.default_rng(77)
    A = Area(n, n, tile / n)
    X = np.arange(n) / n
    s = X[None] * strands + .22 * (cloud(n, 7, 4, rng) - .5) + .10 * (cloud(n, strands, 9, rng) - .5)
    i, u = np.floor(s).astype(int) % strands, s % 1
    e = np.abs(2 * u - 1)                                 # 0 on the back of a thread, 1 in the groove
    big, fine = cloud(n, 6, 6, rng), cloud(n, 70, 70, rng)
    tone = rng.uniform(0, 1, strands)[i] * .55 + cloud(n, strands, 6, rng) * .45
    c = mix(V(.60, .285, .040), V(.36, .145, .018), np.clip(tone + .20 * (big - .5) + .16 * (fine - .5), 0, 1))
    groove = smooth(.62, 1.0, e)
    c = c * (1 - .72 * groove + .10 * (1 - e))[..., None]
    c = mix(c, V(.30, .22, .15), .35 * groove * cloud(n, 40, 24, rng))   # clay dust in the grooves
    wide_ = tile * 1.5 / strands
    d = np.clip(-(2 * u - 1) / np.sqrt(np.maximum(1 - (2 * u - 1) ** 2, .16)) * .62, -1.4, 1.4)
    sl = A.relief((.0006 * fine + .0012 * cloud(n, strands, 14, rng)).astype(np.float32), True) + A.slope("beat", tile / 4, .35)
    sl[..., 0] += d
    save(ME, "wound", c, np.clip(.46 + .12 * fine + .25 * groove, 0, 1), 0, sl.astype(np.float32), (wide_ * strands, tile), t, hollow=1 - .55 * groove, glow=(np.clip(.20 + .25 * (1 - e), 0, 1), .030 * V(1, .36, .035)))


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
    earth(t, "coat", (1.4, 1.4), 1024, 1024, (.130, .112, .062), (.072, .062, .036), 7, 200, 500, 10)
    earth(t, "earth", (2.0, 2.0), 2048, 2048, (.300, .268, .212), (.195, .172, .134), 9, 500, 1500, 12)
    clay(t, "wall", (.128, .098, .086), (.196, .150, .128), 2.16, coil=.12, rough=(.62, .85), deep=.4)
    clay(t, "soot", (.038, .023, .015), (.062, .037, .024), 1.8, 1024, deep=.6)
    clay(t, "warm", (.074, .040, .022), (.112, .061, .034), 1.8, 1024, deep=.6)
    clay(t, "calm", (.128, .114, .094), (.165, .148, .122), 1.8, 1024, deep=.4)   # behind the works in the net
    beaten(t)
    ring(ME, t, "bronze", (.86, .60, .30), (.30, .165, .070), 1.0, 1024, (.24, .44), (.35, .95))
    ring(ME, t, "cast", (.86, .60, .30), (.30, .165, .070), 1.0, 1024, (.24, .44), (.35, .95))
    ring(ME, t, "ring", (.86, .60, .30), (.30, .165, .070), 1.0, 512, (.24, .44), (.35, .95))
    ring(ME, t, "body", (.50, .33, .17), (.12, .070, .036), 1.0, 1024, (.30, .50))
    ring(ME, t, "deep", (.150, .088, .044), (.045, .027, .016), 1.0, 1024, (.40, .60))
    wax(t, "strand", 16)
    wax(t, "wax", 0)
    wound(t)
    wax(t, "pad", 0, 1024, .48, (.250, .092, .017), (.070, .026, .009), 0)
    flat(ME, "felt", (.020, .016, .014), t, rough=.85)
    flat(ME, "melt", (1, .5, .15), t, glow=(13.7, 5.2, .84))
    flat(ME, "hot", (1, .5, .15), t, glow=(9.1, 3.5, .58))
    flat(ME, "lampglow", (1, .7, .4), t, glow=(7.6, 4.9, 2.4))
    flat(ME, "trough", (1, .6, .3), t, glow=(.84, .44, .17))
