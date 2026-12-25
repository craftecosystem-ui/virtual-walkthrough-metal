import sys

from coat import *
from rooms import *
from spy import forms, take

G, F = forms.GONG, forms.F
ME = "gong"
DIR = ROOMS / ME
RAIL = 9.78
WIDE = G["gate"]
ROOM = F["crown"] - G["dock"] - .03
LEAF = 1.0
TABLE = "sand"


def lean(q, tol):
    q = np.asarray(q, float)
    keep = np.zeros(len(q), bool)
    keep[[0, -1]] = True
    todo = [(0, len(q) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2:
            continue
        d = q[b] - q[a]
        L = np.hypot(*d)
        p = q[a + 1:b] - q[a]
        e = np.abs(p[:, 0] * d[1] - p[:, 1] * d[0]) / L if L > 1e-9 else np.hypot(*p.T)
        i = int(e.argmax())
        if e[i] > tol:
            keep[a + 1 + i] = True
            todo += [(a, a + 1 + i), (a + 1 + i, b)]
    return q[keep]


def deck(table, sheets):
    Rm, n = 7.0, 48
    s = Sheet(TAU * Rm / n, G["edge"] - G["table"], .0024, fine=2, y0=G["table"], ring=True)
    r = s.Y
    for c in (5.2, 6.1, 7.0, 7.9, 8.8):
        d = np.abs(r - c)
        s.H += np.where(d < .034, .006 * np.sqrt(np.maximum(0, 1 - (d / .034) ** 2)), 0) - .006 * np.exp(-((d - .046) / .007) ** 2) - .004 * np.exp(-((d - .070) / .004) ** 2)

    def lot(ra, rb, k, h, up=True, tones=(0, 0)):
        p = Rm * TAU / (n * k)
        for i, (off, sc, hh) in enumerate(((0, 1, .5), (.5, .84, 1))):
            t = np.abs(((s.X - s.x0) / p + off) % 1 - .5) * p * r / Rm
            v = (r - ra) / (rb - ra) / sc if up else (rb - r) / (rb - ra) / sc
            w_ = PETAL(np.clip(v, 0, 1)) * p * r / Rm * .48
            d = np.where((v > 0) & (v < 1), w_ - t, -1)
            z = dome(d, .012, h * hh) - .45 * h * hh * smooth(.012, .05, d) + .4 * h * hh * np.exp(-(t / .006) ** 2) * (d > 0)
            z = z - .0022 * np.exp(-((d - .026) / .0028) ** 2)
            s.H = np.where(d > 0, np.maximum(z, s.H if off == 0 else -9), np.where((d > -.010) & (off > 0), -.0045, s.H))
            s.K = np.where(d > .0, tones[i], np.where((d > -.010) & (off > 0), 0, s.K))
    lot(4.62, 5.08, 4, .0045, tones=(0, 1))
    lot(6.20, 6.90, 2, .0050, tones=(0, 3))
    lot(8.00, 8.70, 4, .0048, up=False, tones=(0, 1))
    with tone(s, 2):
        s.balls([(s.x0 + (k + .5) * s.w / 12, 8.905) for k in range(12)], .013, .006, 0)
        s.balls([(s.x0 + (k + .5) * s.w / 12, 7.12) for k in range(12)], .010, .005, 0)
    for k in range(3):
        q = s.sd(s.polys([leaf(FLAME, .075 * f, .42 * f, (s.x0 + (k + .5) * s.w / 3, 7.27 + .10 * (1 - f)), sway=.012 * (1 if k % 2 else -1)) for f in (1,)]))
        s.H = np.where(q > 0, .0045 * smooth(0, .006, q) - .003 * np.exp(-((q - .014) / .003) ** 2), np.where(q > -.006, -.004, s.H))
        s.K = np.where(q > 0, 1, s.K)
    for c in (5.2, 7.0, 8.8):
        s.K[np.abs(r - c) < .010] = 2
    for c in (6.1, 7.9):
        s.K[np.abs(r - c) < .034] = 1
    E = s.wear(.012, .05, 150, 40)
    W, h = 2832, 2944
    q = sheet(s, W // 6, h, 6, E)
    C = Cloth(W, h, TAU * 7 / 8, G["edge"] - G["table"], seed=1)
    save(DIR, "deck", coat(C, "gong", q["H"], q["E"], q["K"]), (TAU * 7 / 8, G["edge"] - G["table"]), table)


def noise(n, soft, seed):
    k = max(1, int(soft // 3))
    a = np.random.default_rng(seed).standard_normal((n // k + 1, n // k + 1)).astype(np.float32)
    a = gaussian_filter(a, soft / k, mode="wrap")
    a /= a.std()
    if k == 1:
        return a[:n, :n]
    g = (np.arange(n, dtype=np.float32) + .5) / k - .5
    Y, X = np.meshgrid(g, g, indexing="ij")
    return map_coordinates(a, [Y, X], order=1, mode="grid-wrap")


def figure(level):
    na, nr = 2880, 360
    a, r = np.linspace(0, TAU, na + 1), np.linspace(1.68, 4.36, nr)
    A, R = np.meshgrid(a, r)
    f = forms.sandfield(level, R, A) + 1e-6
    edges = {}

    def cut(p, q, i0, j0, i1, j1):
        k = (i0, j0, i1, j1)
        if k not in edges:
            t = f[p] / (f[p] - f[q])
            edges[k] = (r[i0] + (r[i1] - r[i0]) * t, a[j0] + (a[j1] - a[j0]) * t)
        return k
    s = f > 0
    mixed = s[:-1, :-1].astype(int) + s[1:, :-1] + s[:-1, 1:] + s[1:, 1:]
    segs = []
    for i, j in zip(*np.nonzero((mixed > 0) & (mixed < 4))):
        c = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
        hit = []
        for u, v in ((0, 1), (1, 2), (3, 2), (0, 3)):
            p, q = c[u], c[v]
            if s[p] != s[q]:
                hit.append(cut(p, q, *p, *q))
        for k in range(0, len(hit) - 1, 2):
            segs.append((hit[k], hit[k + 1]))
    wrap = lambda k: (k[0], k[1] % na, k[2], k[3] % na if k[3] != na or k[1] == na else na)
    near = {}
    for u, v in segs:
        u, v = [tuple([q[0], 0, q[2], 0]) if q[1] == na and q[3] == na else q for q in (u, v)]
        near.setdefault(u, []).append(v)
        near.setdefault(v, []).append(u)
    left, lines = set(near), []
    ends = [k for k in near if len(near[k]) == 1]
    for st in ends + list(near):
        if st not in left:
            continue
        line, at = [st], st
        left.discard(st)
        while True:
            nx = [k for k in near[at] if k in left]
            if not nx:
                break
            at = nx[0]
            left.discard(at)
            line.append(at)
        if st in near[at] and len(line) > 3:
            line.append(st)
        lines.append(np.array([edges.get(k) or edges[(k[0], na, k[2], na)] for k in line]))
    return [np.stack([q[:, 0] * np.sin(q[:, 1]), -q[:, 0] * np.cos(q[:, 1])], 1) for q in lines if len(q) > 6]


def ridge(level, x, z):
    r, a = np.hypot(x, z), np.arctan2(x, -z)
    d = 1e-3
    g = lambda r, a: forms.sandfield(level, r, a)
    f = g(r, a)
    gr, ga = (g(r + d, a) - g(r - d, a)) / (2 * d), (g(r, a + d) - g(r, a - d)) / (2 * d) / np.maximum(r, .1)
    k = np.hypot(gr, ga)
    calm = np.clip((1.5 / np.maximum(k, .4)) ** .55, .62, 1.45)
    return f, k, calm, gr, ga


def sand(table, level):
    n, w = 4096, 8.84
    q = ((np.arange(n, dtype=np.float32) + .5) / n - .5) * w
    dd, r = np.empty((n, n), np.float32), np.empty((n, n), np.float32)
    for i in range(0, n, 256):
        X, Z = np.meshgrid(q, -q[i:i + 256])
        f, g, _, _, _ = ridge(level, X, Z)
        dd[i:i + 256], r[i:i + 256] = np.abs(f) / np.maximum(g, .5), np.hypot(X, Z)
    px = w / n
    flat_ = lambda d: np.clip(.5 + d / px, 0, 1).astype(np.float32)
    field = flat_(np.minimum(4.30 - r, r - 1.74))
    white = flat_(.024 - dd) * field
    thread = flat_(np.minimum(dd - .031, .0365 - dd)) * field
    for c in (1.74, 4.30):
        thread = np.maximum(thread, flat_(.0055 - np.abs(r - c)))
    del r
    C = Cloth(n, n, w, w, wrap=(False, False), seed=4)
    wide, fine = C.read("stain", 2.9, (1,), (.2, 0))[..., 0], C.read("stain", .97, (0,), (.9, 0))[..., 0]
    old = ramp(wide * .7 + fine * .3, .30, .95)
    colour = mix(old, V(.300, .286, .290), V(.105, .100, .106))
    colour = mix(white, colour, mix(old * .55, V(.955, .945, .93), V(.55, .545, .55)))
    colour = mix(thread, colour, mix(old * .5, V(.94, .74, .40), V(.50, .34, .16)))
    joint = np.exp(-((dd - .0255) / .0018) ** 2) * (white + thread < .5) * field
    colour = colour * (1 - .55 * joint[..., None])
    rough = .17 + .15 * old + .02 * white
    slope = C.slope("rub", .5, .12)[0]
    save(DIR, "sand", (colour, rough, np.ones((n, n), np.float32), slope, np.ones((n, n), np.float32)), (w, w), table)


def drift(table, level, n=4096):
    w = 8.84
    q = ((np.arange(n, dtype=np.float32) + .5) / n - .5) * w
    dd, r = np.empty((n, n), np.float32), np.empty((n, n), np.float32)
    for i in range(0, n, 256):
        X, Z = np.meshgrid(q, -q[i:i + 256])
        f, g, calm, _, _ = ridge(level, X, Z)
        dd[i:i + 256], r[i:i + 256] = np.abs(f) / np.maximum(g, .5) / np.clip(calm, .8, 1.25), np.hypot(X, Z)
    px, k = w / n, n / 4096
    field = ramp(np.minimum(4.27 - r, r - 1.77), 0, .03)
    soft = noise(n, 26 * k, 2) * .16 + noise(n, 120 * k, 6) * .16
    lie = (np.exp(-(dd / (.040 * np.clip(1 + soft, .45, 1.6))) ** 2) * field).astype(np.float32)
    rng = np.random.default_rng(3)
    chance = np.clip(lie * 1.55 - .12, 0, 1) ** 1.5 + .030 * np.exp(-dd / .09) + .002
    grains = gaussian_filter((rng.random((n, n), dtype=np.float32) < chance).astype(np.float32), .55 * k + .1)
    cover = np.clip(np.maximum(ramp(lie, .42, .66), np.clip(grains * 1.6 - .1, 0, 1)), 0, 1) * (field > 0)
    line = np.zeros((n, n), np.float32)
    for c in (1.74, 4.30):
        line = np.maximum(line, np.clip(.5 + (.0055 - np.abs(r - c)) / px, 0, 1))
    del r, dd, chance, grains, field, soft
    C = Cloth(n, n, w, w, wrap=(False, False), seed=4)
    old = ramp(C.read("stain", 2.9, (1,), (.2, 0))[..., 0] * .7 + C.read("stain", .97, (0,), (.9, 0))[..., 0] * .3, .30, .95)
    colour = mix(old, V(.300, .286, .290), V(.105, .100, .106))
    colour = mix(line, colour, V(.90, .70, .37))
    speck = np.clip(.5 + .30 * noise(n, 1.1, 3), 0, 1)
    colour = mix(cover, colour, mix(speck, V(.27, .185, .105), V(.62, .475, .305)))
    heap = C.grad(gaussian_filter(lie * .0085, 2 * k)) + C.grad(gaussian_filter(rng.standard_normal((n, n), dtype=np.float32), .8) * .0006) * cover[..., None]
    slope = C.slope("rub", .5, .12)[0] * (1 - cover)[..., None] + heap
    save(DIR, "sand", (colour, (.17 + .15 * old) * (1 - cover) + .95 * cover, 1 - cover, slope, np.ones((n, n), np.float32)), (w, w), table)


def pics(which, level="lamp"):
    from weigh import peak
    f = HERE / "web-gong-skins.json"
    t = {}
    if which == "deck":
        deck(t, None)
    elif which == "sand":
        (drift if TABLE == "sand" else sand)(t, level)
    elif which == "side":
        s, _, E = take("gong", .34)[0]["table"]
        q = sheet(s, 512, 624, 4, E)
        save(DIR, "side", coat(Cloth(2048, 624, s.w * 4, s.h, seed=2), "post", q["H"], q["E"], q["K"]), (s.w * 4, s.h), t)
    elif which == "under":
        s, _, E = take("gong", .55)[0]["gong-under"]
        q = sheet(s, 384, 2816, 4, E)
        save(DIR, "under", coat(Cloth(1536, 2816, s.w * 4, s.h, seed=3), "sun", q["H"], q["E"], q["K"]), (s.w * 4, s.h), t)
    else:
        save(DIR, "polish", coat(Cloth(1024, 1024, 1.6, 1.6, wrap=(True, True), seed=5), "polish"), (1.6, 1.6), t)
        bars(t)
        leaf_(t)
    q = json.loads(f.read_text()) if f.exists() else {}
    f.write_text(json.dumps(q | t, indent=1))
    print("skin", which, peak(), flush=True)


def main(level="lamp"):
    room = Room(ME, 2048)
    t = room.table
    sheets, _, flames = take("gong", .55)
    side = sheets["table"][0]
    t.update(json.loads((HERE / "web-gong-skins.json").read_text()))
    e, b, h = G["walkTo"], G["edge"], G["tableHigh"]
    q = lean(np.concatenate([[(4.40, 0), (6.0, 0), (7.6, 0), (9.0, 0), (e, 0)], bevelled([(e + .08, 0), (e + .115, .022), (e + .18, .030), (e + .245, .022), (e + .28, 0)], .03, 5), [(b - .10, 0), (b - .055, -.012), (b - .025, -.030), (b - .008, -.050), (b, -.075)]]), .0012)
    P, N, T = ring(q, 128, size=7.0)
    N = -N
    T[..., 1] = q[:, :1] - G["table"]
    for i in range(0, 128, 32):
        s = np.s_[:, i:i + 33]
        m = grid(P[s], N[s], T[s])
        room.add("deck", "deck", m, chart="plan", L=np.stack([m[0][:, 0], -m[0][:, 2]], 1), name="deck")
    P, N, T = ring([(4.39, h), (3.0, h), (1.645, h)], 96)
    m = grid(P, N, np.stack([P[..., 0] + 4.42, 4.42 - P[..., 2]], -1))
    room.add("sand", "sand", m, chart="plan", L=np.stack([m[0][:, 0], -m[0][:, 2]], 1), name="plate")
    H = side.H.mean(1)
    prof = np.stack([G["table"] + np.minimum(H, .0), side.Y[:, 0]], 1)
    prof = lean(prof[prof[:, 1] < h - .072], .012)
    v = prof[:, 1].copy()
    P, N, T = ring(prof, 96, size=G["table"])
    T[..., 1] = v[:, None]
    dr, dy = np.abs(np.diff(prof, axis=0)).T
    way = np.r_[0, np.cumsum(np.hypot(dr, dy))]
    ledge = dr > 1.6 * dy
    cut = np.r_[0, np.flatnonzero(np.diff(ledge)) + 1, len(ledge)]
    runs = [(a, b, ledge[a]) for a, b in zip(cut[:-1], cut[1:])]
    print("table side", len(prof), "rows", [(round(v[a], 3), round(v[b], 3)) for a, b, k in runs if k])
    for i in range(0, 96, 16):
        for a, b, flat_ in runs:
            k = np.s_[a:b + 1, i:i + 17]
            U = T[k].copy()
            if flat_:
                U[..., 1] = way[a:b + 1, None]
            room.add("polish" if flat_ else "side", "polish" if flat_ else "side", grid(P[k], N[k], U), chart=f"side{i}", L=np.stack([T[k][..., 0], np.repeat(way[a:b + 1, None], 17, 1)], -1).reshape(-1, 2), name="table side")
    room.arcs("polish", "polish", np.array([(4.47, -.060), (float(prof[0, 0]), float(prof[0, 1]))]), 96, 6, dens=.4, name="table foot")
    q = lean(bevelled([(4.29, h - .077), (4.385, h - .075, .004), (4.418, h - .062, .008), (4.436, h - .030, .016), (4.436, h + .040, .014), (4.385, h + .040, .014), (4.385, h - .002)], .012, 5), .0012)
    room.arcs("polish", "polish", lean(q, .0022), 96, 6, dens=.8, name="table lip")
    q = lean(bevelled([(1.65, h - .002), (1.65, h + .040, .012), (1.602, h + .040, .012), (1.602, -.56)], .012, 5), .0012)
    room.arcs("polish", "polish", lean(q, .003), 60, 3, dens=.8, name="table eye")
    under(room, sheets["gong-under"][0])
    fence(room)
    lights(room, flames["rim"])
    hull = {"axis": [0, 0], "profile": [[10.62, 0], [10.62, 3.0], [10.62, 6.5], [9.0, 7.7], [1.5, 7.85]]}
    room.export(hull=hull, open=True, moves={"deck": "gong", "sand": "gong", "side": "gong", "polish": "gong", "under": "gong", "bars": "gong", "gate-north": "gong-gate", "gate-south": "gong-gate"}, covers=["gong"], captures=[{"file": "cap-1.npy", "at": [0, 1.75, 7.2], "turns": [0, 0]}], known=["covers names gong: the gong is a floor that moves, its measures are plan.gong"])


def under(room, s):
    pr = [(G["hole"], -.55), (G["table"] + .3, -.65), (G["walkTo"] - .1, -.55), (G["edge"] - .45, -G["rim"]), (G["edge"], -G["rim"]), (G["edge"], -.075)]
    pr = np.array(pr)
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(pr, axis=0).T))]
    v = np.r_[0, .3, 1.6, L[1], 4.4, 6.0, L[2], L[2] + .35, L[3], L[3] + .12, L[3] + .30, L[4], L[4] + .5, L[5]]
    q = np.stack([np.interp(v, L, pr[:, 0]), np.interp(v, L, pr[:, 1])], 1)
    q[9:11, 1] -= [.045, .045]
    P, N, T = ring(q, 96, size=6.0)
    T[..., 1] = v[:, None]
    for i in range(0, 96, 24):
        k = np.s_[:12, i:i + 25]
        m = grid(P[k], N[k], T[k])
        room.add("under", "under", m, chart="below", L=np.stack([m[0][:, 0], -m[0][:, 2]], 1), dens=.5, name="under")
        k = np.s_[11:, i:i + 25]
        room.add("under", "under", grid(P[k], N[k], T[k]), dens=.5, name="under")


def bars(table):
    w, h, k_ = TAU * RAIL / 160, .855, .9
    s = Sheet(w, h, .0014, fine=3, y0=.095, ring=True)
    p = np.array([(.0135, .09), (.0125, .30), (.019, .33), (.0125, .36), (.0100, .47), (.017, .525), (.027, .58), (.017, .635), (.0100, .69), (.0125, .80), (.019, .83), (.0125, .86), (.0125, 1.06)])
    p[:, 1] *= k_
    c = curve(p[:, ::-1], 8)[:, ::-1]
    r = np.interp(s.Y, c[:, 1], c[:, 0])
    x = np.abs(s.X)
    s.H = np.sqrt(np.maximum(0, r ** 2 - x ** 2))
    d = r - x
    X, Y = s.fine()
    o = arch(w * .80, .45, .805, .905, lobes=3, sag=.34, tip=.34, cx=0)
    hole = s.polys([o - [w / 2, 0], o + [w / 2, 0]])
    top = (Y > .826) & ~hole
    d2 = s.sd(top)
    s.H = np.maximum(s.H, dome(d2, .010, .008))
    drop = s.polys([leaf(FLAME, .046, .140, (k * w / 2, .690)) for k in (-1, 1)])
    d3 = s.sd(drop | s.discs([(k * w / 2, .681) for k in (-1, 1)], .011))
    link = np.minimum(np.minimum(s.Y - .670, .9 - s.Y), .0055 - np.abs(np.abs(s.X) - w / 2))
    s.H = np.maximum(s.H, np.maximum(dome(d3, .012, .010), dome(link, .005, .005)))
    s.K = np.where(d3 > 0, 2, 0)
    sd = np.maximum.reduce([d, d2, d3, link])
    W, H = 256, 628
    q = sheet(s, W, H, 1, s.wear(k1=120, k2=20), sd)
    pics = coat(Cloth(W, H, w, h, seed=6), "polish", q["H"], q["E"], q["K"])
    save(DIR, "bars", pics, (w, h), table, cut=edge(q["sd"], w / W))


def leaf_(table):
    w, h = WIDE, LEAF
    s = Sheet(w, h, .0022, fine=3, y0=.02)
    X, Y = s.fine()
    fr = np.minimum(np.minimum(X + w / 2, w / 2 - X), np.minimum(Y - s.y0, s.y0 + h - Y))
    c = (0, .52)
    rr = np.hypot(X - c[0], Y - c[1])
    p = .24
    m = bars_(X, Y, p, .30)
    cells = forms.cells_ogee(w, 0, h, p, .30, 0)
    a, b, k = forms.flames_in(cells, p, .30, .62, .82)
    solid = (fr < .055) | (rr < .40) | m | (s.polys(a) & ~s.polys(b)) | s.polys(k) | (np.abs(np.abs(X) - .62) < .022)
    s.lit = s.polys(a)
    sd = s.sd(solid)
    s.H = dome(sd, .010, .009) - .009
    s.K = np.where((s.sd(s.lit) > 0), 1, 0)
    f = np.minimum(np.minimum(s.X + w / 2, w / 2 - s.X), np.minimum(s.Y - s.y0, s.y0 + h - s.Y))
    s.H = np.where(f < .055, .012 * ramp(f, 0, .008) + .006 * np.exp(-((f - .040) / .006) ** 2), s.H)
    s.K = np.where(f < .055, 1, s.K)
    bar = np.abs(np.abs(s.X) - .62)
    s.H = np.where((bar < .022) & (f > .055), .004 + .012 * np.sqrt(np.maximum(0, 1 - (bar / .022) ** 2)), s.H)
    s.K = np.where((bar < .022) & (f > .055), 2, s.K)
    r = np.hypot(s.X - c[0], s.Y - c[1])
    s.H = np.where(r < .40, .004, s.H)
    s.K = np.where(r < .40, 0, s.K)
    for r0, hw, up, kk in ((.386, .015, .018, 1), (.205, .012, .014, 2)):
        z = np.abs(r - r0) < hw
        s.H = np.where(z, .004 + up * np.sqrt(np.maximum(0, 1 - ((r - r0) / hw) ** 2)), s.H)
        s.K = np.where(z, kk, s.K)
    for tw, up in ((0, .014), (math.pi / 20, .020)):
        sh = [leaf(PETAL, .054, .152, (c[0] + math.sin(q * TAU / 20 + tw) * .215, c[1] + math.cos(q * TAU / 20 + tw) * .215), turn=-(q * TAU / 20 + tw)) for q in range(20)]
        d = s.sd(s.polys(sh))
        s.H = np.where(d > 0, np.maximum(s.H, .004 + dome(d, .012, up)), s.H)
        s.K = np.where(d > 0, 1, s.K)
    s.H = np.where(r < .20, np.maximum(s.H, .006 + .060 * np.sqrt(np.maximum(0, 1 - (r / .20) ** 2))), s.H)
    s.K = np.where(r < .20, 0, s.K)
    s.H = np.where(r < .05, np.maximum(s.H, .058 + .022 * np.sqrt(np.maximum(0, 1 - (r / .05) ** 2))), s.H)
    s.K = np.where(r < .05, 2, s.K)
    W, H = 1360, 568
    q = sheet(s, W, H, 1, s.wear(k1=80, k2=12), sd)
    pics = coat(Cloth(W, H, w, h, wrap=(False, False), seed=7), "post", q["H"], q["E"], q["K"])
    save(DIR, "gate", pics, (w, h), table, cut=edge(q["sd"], w / W))


def bars_(X, Y, p, h):
    return forms.bars_ogee(X, Y, p, h, .014, 0)


def fence(room):
    half = math.asin((WIDE / 2 + .075) / RAIL)
    big = curve([(0, 0), (.052, 0), (.055, .03), (.040, .05), (.030, .075), (.038, .10), (.046, .16), (.040, .24), (.024, .33), (.021, .42), (.030, .47), (.022, .52), (.021, .62), (.030, .70), (.041, .78), (.044, .84), (.036, .90), (.026, .93), (.036, .96), (.036, .99), (.024, 1.0), (.024, 1.10), (.034, 1.12), (.030, 1.135), (.018, 1.15), (.030, 1.175), (.041, 1.21), (.036, 1.25), (.018, 1.29), (.006, 1.325), (0, 1.34)], 4)
    big = big[big[:, 1] > .02] * [1, min(1.05, ROOM) / 1.34]
    big = np.concatenate([[(big[0, 0], .0)], lean(big, .0056)])
    P, N, T = ring(big, 8, size=.034)
    post = grid(P, N, T)
    y = .030
    for c in (0, math.pi):
        a0, a1 = c + half, c + math.pi - half
        k = np.linspace(a0, a1, 12)
        for q in k:
            room.add("polish", "polish", moved(post, (RAIL * math.sin(q), y - .02, -RAIL * math.cos(q)), q), dens=.5, name="rail posts")
        g = np.linspace(a0, a1, 73)
        for yy, r, m in ((.955, .029, 7), (.105, .017, 4)):
            u = np.linspace(0, TAU, m + 1)
            rr, hh = RAIL + r * np.cos(u), yy + r * np.sin(u)
            P = np.stack([rr[:, None] * np.sin(g), np.repeat(hh[:, None], len(g), 1), -rr[:, None] * np.cos(g)], -1)
            N = np.stack([np.cos(u)[:, None] * np.sin(g), np.repeat(np.sin(u)[:, None], len(g), 1), -np.cos(u)[:, None] * np.cos(g)], -1)
            T = np.stack([np.repeat((g * RAIL)[None], m + 1, 0), np.repeat((u * r)[:, None], len(g), 1)], -1)
            for i in range(0, 72, 24):
                s = np.s_[:, i:i + 25]
                room.add("polish", "polish", grid(P[s], N[s], T[s]), dens=.7, name="rails")
        g = np.linspace(a0, a1, 49)
        for sg in (1, -1):
            P = np.stack([np.stack([RAIL * np.sin(g), np.full(49, v), -RAIL * np.cos(g)], -1) for v in (.095, .95)])
            N = np.stack([np.stack([-sg * np.sin(g), np.zeros(49), sg * np.cos(g)], -1)] * 2)
            T = np.stack([np.stack([g * RAIL, np.full(49, v)], -1) for v in (0, .855)])
            for i in range(0, 48, 24):
                s = np.s_[:, i:i + 25]
                room.add("bars", "bars", grid(P[s], N[s], T[s]), dens=.4, name="bars")
    for nm, c in (("gate-north", 0), ("gate-south", math.pi)):
        w = math.asin(WIDE / 2 / RAIL)
        g = np.linspace(-w, w, 7)
        for sg in (1, -1):
            r = RAIL - sg * .012
            P = np.stack([np.stack([r * np.sin(g + c), np.full(7, v), -r * np.cos(g + c)], -1) for v in (.02, .02 + LEAF)])
            N = np.stack([np.stack([-sg * np.sin(g + c), np.zeros(7), sg * np.cos(g + c)], -1)] * 2)
            T = np.stack([np.stack([(g / w * .5 + .5) * WIDE, np.full(7, v)], -1) for v in (0, LEAF)])
            room.add(nm, "gate", grid(P, N, T), dens=.8, name="gates")
        rr = np.array([[RAIL - .012], [RAIL + .012]])
        for v, up in ((.02, -1), (.02 + LEAF, 1)):
            P = np.stack([rr * np.sin(g + c), np.full((2, 7), v), -rr * np.cos(g + c)], -1)
            T = np.stack([np.repeat((g / w * .5 + .5)[None] * WIDE, 2, 0), LEAF * (.5 + up * .49) - up * np.repeat(rr - RAIL + .012, 7, 1)], -1)
            room.add(nm, "gate", grid(P, np.broadcast_to([0., up, 0], P.shape), T), dens=.4, name="gates")
        for sg in (-1, 1):
            b = c + sg * w
            P = np.stack([np.stack([rr[:, 0] * np.sin(b), np.full(2, v), -rr[:, 0] * np.cos(b)], -1) for v in (.02, .02 + LEAF)])
            T = np.stack([np.stack([(.5 + sg * .49) * WIDE - sg * (rr[:, 0] - RAIL + .012), np.full(2, v)], -1) for v in (0, LEAF)])
            room.add(nm, "gate", grid(P, np.broadcast_to([sg * np.cos(b), 0, sg * np.sin(b)], P.shape), T), dens=.4, name="gates")


def lights(room, rim):
    f = rim.copy()
    f[:, 1] -= F["lamp"]
    q = lean(curve([(0, -.004), (.018, -.002), (.032, .006), (.041, .017), (.0445, .0225)], 3), .005) * 1.9
    P, N, T = ring(q, 5, size=.055)
    cup = grid(P, N, T)
    for x, y, z, k in f:
        room.add("polish", "polish", moved(cup, (x, y, z)), dens=.3, name="rim lamps")
    room.flames.append(np.c_[f[:, 0], f[:, 1] + .026, f[:, 2], np.full(len(f), .076)])
    boss = curve([(.23, -.02), (.225, .012), (.20, .020), (.185, .014), (.172, .030), (.15, .075), (.105, .118), (.055, .140), (.045, .155), (.028, .172), (0, .178)], 3)
    P, N, T = ring(lean(boss, .005), 24)
    T = np.stack([P[..., 0], -P[..., 2]], -1) * (1 + .5 * P[..., 1:2] / .178)
    for a in (rad(90), rad(270)):
        r = (RAIL + G["edge"]) / 2 + .02
        room.add("polish", "polish", moved(grid(P, N, T), (r * math.sin(a), .004, -r * math.cos(a)), a, .62), dens=.8, name="bosses")


if __name__ == "__main__":
    if sys.argv[1:2] == ["pics"]:
        for k in sys.argv[2:]:
            pics(k)
        sys.exit()
    main()
    if "look" in sys.argv:
        t = json.loads((HERE / "web-gong-skins.json").read_text())
        for k in t:
            show(DIR, t, HERE / f"renders/w-gong-{k}.png", 1100, [k])
    check(ME)
