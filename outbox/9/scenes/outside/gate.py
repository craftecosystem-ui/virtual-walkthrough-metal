import json
import math
import re
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter, zoom
from scipy.spatial import Delaunay, cKDTree

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from kit import *

OUT = HERE / "gate"
FIELD, FIT = 3.90, 3.70
SIDE = 2 * FIELD
N = 4096
CAP = .130


def home(rel):
    for q in (HERE, *HERE.parents):
        for r in (q, q / "virtual-walkthrough-metal"):
            if (r / rel).exists():
                return r / rel
    raise SystemExit("not found: " + rel)


def outline():
    t = home("src/metal/world/indiaGeometry.ts").read_text(encoding="utf-8")
    abc = re.search(r'ALPHABET = "([^"]+)"', t).group(1)
    scale = float(re.search(r"SCALE = (\d+)", t).group(1))
    load = "".join(re.findall(r'"([^"]*)"', t[t.index("const PAYLOAD"):t.index("export type Ring")]))
    v = [abc.index(c) for c in load]
    i, x, y, rings = 0, 0, 0, []

    def number():
        nonlocal i
        shift = r = 0
        while True:
            q = v[i]
            i += 1
            r |= (q & 31) << shift
            shift += 5
            if q < 32:
                return ~(r >> 1) if r & 1 else r >> 1
    while i < len(v):
        n, hole = number(), number()
        q = []
        for _ in range(n):
            x += number()
            y += number()
            q.append((x / scale, y / scale))
        rings.append((bool(hole), np.array(q)))
    return rings


RINGS = outline()
ALL = np.concatenate([r for _, r in RINGS])
MID = (ALL[:, 1].min() + ALL[:, 1].max()) / 2
LON = math.cos(math.radians(MID))


def enclosing(P):
    c = P.mean(0)
    for i in range(20000):
        d = np.hypot(*(P - c).T)
        c = c + (P[d.argmax()] - c) / (i + 2)
    return c, np.hypot(*(P - c).T).max()


C0, R0 = enclosing(ALL * [LON, 1])
K = FIT / R0
plane = lambda lon, lat: (np.stack([np.asarray(lon, float) * LON, np.asarray(lat, float)], -1) - C0) * K
SHAPES = [(h, plane(r[:, 0], r[:, 1])) for h, r in RINGS]


def inside(P, shapes=None):
    P = np.asarray(P, float)
    hit = np.zeros(len(P), bool)
    for _, r in shapes or SHAPES:
        a, b = r, np.roll(r, -1, 0)
        lo, hi = r.min(0) - 1e-9, r.max(0) + 1e-9
        k = np.nonzero((P[:, 0] <= hi[0]) & (P[:, 1] >= lo[1]) & (P[:, 1] <= hi[1]))[0]
        for s in range(0, len(k), 4000):
            q = P[k[s:s + 4000]]
            up = (a[None, :, 1] > q[:, None, 1]) != (b[None, :, 1] > q[:, None, 1])
            with np.errstate(divide="ignore", invalid="ignore"):
                x = a[None, :, 0] + (q[:, None, 1] - a[None, :, 1]) * (b[None, :, 0] - a[None, :, 0]) / (b[None, :, 1] - a[None, :, 1])
            hit[k[s:s + 4000]] ^= (up & (q[:, None, 0] < x)).sum(1) % 2 == 1
    return hit


def coast(step=.001):
    out = []
    for _, r in SHAPES:
        a, b = r, np.roll(r, -1, 0)
        n = np.maximum(1, np.ceil(np.hypot(*(b - a).T) / step).astype(int))
        i = np.repeat(np.arange(len(r)), n)
        t = np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n)
        out.append(a[i] + (b[i] - a[i]) * (t / n[i])[:, None])
    return np.concatenate(out)


def land(first=.008, high=.085, wide=.080, rise=.030):
    tree = cKDTree(coast())
    lo, hi = np.concatenate([r for _, r in SHAPES]).min(0), np.concatenate([r for _, r in SHAPES]).max(0)
    inner = []
    s = first
    while s < .30:
        h = s * math.sqrt(3) / 2
        ny, nx = int((hi[1] - lo[1]) / h) + 1, int((hi[0] - lo[0]) / s) + 2
        g = np.stack(np.meshgrid(np.arange(nx) * s, np.arange(ny) * h), -1)
        g[1::2, :, 0] += s / 2
        g = g.reshape(-1, 2) + lo
        d = tree.query(g, distance_upper_bound=2.4 * s if s < .2 else np.inf)[0]
        g = g[(d >= 1.2 * s) & np.isfinite(d)]
        inner.append(g[inside(g)])
        s *= 2
    inner = np.concatenate(inner)
    B, edges, part, n = [], [], [], 0
    extra = []
    for i, (hole, r) in enumerate(SHAPES):
        B.append(r)
        edges += [(n + j, n + (j + 1) % len(r)) for j in range(len(r))]
        part += [i] * len(r)
        n += len(r)
        if not hole and len(r) < 60:
            c = r.mean(0)
            if inside(c[None], [(False, r)])[0] and np.hypot(*(inner - c).T).min() > .004:
                extra.append(c)
    first_ = np.concatenate(B)
    _, one, same = np.unique((first_ * 1e7).round().astype(np.int64), axis=0, return_index=True, return_inverse=True)
    n = len(one)
    P = np.concatenate([first_[one], inner, np.array(extra).reshape(-1, 2)])
    edge = np.zeros(len(P), bool)
    edge[:n] = True
    edges = same.ravel()[np.array(edges)]
    edges = np.unique(np.sort(edges[edges[:, 0] != edges[:, 1]], 1), axis=0)
    for turn in range(14):
        D = Delaunay(P, qhull_options="Qbb Qc Qz Q12")
        T = D.simplices
        have = set(map(tuple, np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1).tolist()))
        lost = np.array([tuple(sorted(e)) not in have for e in edges.tolist()])
        if not lost.any() or turn == 13:
            break
        a, b = edges[lost].T
        m = (P[a] + P[b]) / 2
        k = np.arange(len(P), len(P) + len(m))
        P, edge = np.concatenate([P, m]), np.r_[edge, np.ones(len(m), bool)]
        edges = np.concatenate([edges[~lost], np.stack([a, k], 1), np.stack([k, b], 1)])
    left = int(lost.sum())
    if left:
        a, b = edges[lost].T
        print("lost edges, longest", float(np.hypot(*(P[a] - P[b]).T).max()), "at", (P[a][:4] / K + C0).round(3).tolist())
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    area = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    T = T[np.abs(area) > 1e-10]
    T = np.where((area[np.abs(area) > 1e-10] < 0)[:, None], T[:, ::-1], T)
    T = T[inside(P[T].mean(1))]
    d = np.where(edge, 0, tree.query(P)[0])
    top = np.zeros(len(P))
    islands = np.zeros(len(P), int) - 1
    for i, (hole, r) in enumerate(SHAPES):
        if hole:
            continue
        l, h = r.min(0) - 1e-6, r.max(0) + 1e-6
        k = np.nonzero(((P >= l) & (P <= h)).all(1) & ~edge)[0]
        k = k[inside(P[k], [(False, r)])] if len(k) else k
        islands[k] = i
        if len(k):
            top[k] = d[k].max()
    w = np.minimum(wide, np.maximum(top, 1e-6))
    H = np.minimum(high, .9 * top + .008)
    q = np.clip(d / w, 0, 1)
    z = np.where(edge, 0, H * np.sqrt(np.maximum(1 - (1 - q) ** 2, 0)) + rise * (1 - np.exp(-(d / .8) ** 2)))
    used = np.unique(T)
    back = np.full(len(P), -1)
    back[used] = np.arange(len(used))
    print("outline points", n, "kept", len(np.intersect1d(used, np.arange(n))), "| points", len(used), "triangles", len(T), "| edges lost", left, "rounds", turn + 1)
    ring_area = sum((-1 if h else 1) * abs(np.sum(r[:, 0] * np.roll(r[:, 1], -1) - np.roll(r[:, 0], -1) * r[:, 1])) / 2 for h, r in SHAPES)
    a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    print("area of the outline", round(ring_area, 5), "area of the mesh", round(float(np.sum((b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])) / 2), 5))
    return np.concatenate([P[used], z[used][:, None]], 1), back[T]


PLACES = [
    dict(name="Srinagar", at=[74.8061, 34.0911], side="r", craft="copper, engraved", source="handicrafts.gov.in, Copperware"),
    dict(name="Jandiala Guru", at=[75.0267, 31.5614], side="l", gap=.15, craft="beaten brass and copper", source="UNESCO, intangible heritage 00845"),
    dict(name="Moradabad", at=[78.7764, 28.8319], side="l", craft="brass", source="GI register, application 161"),
    dict(name="Varanasi", at=[83.0128, 25.3189], side="r", craft="repousse", source="varanasi.nic.in, Banaras Metal Repousse Craft"),
    dict(name="Tikamgarh", at=[78.85, 24.7472], side="l", dy=.03, craft="bell metal", source="GI list, Bell Metal Ware of Datia and Tikamgarh"),
    dict(name="Pratapgarh", at=[74.7797, 24.0317], side="r", dy=-.03, craft="thewa, gold on glass", source="GI register, application 244"),
    dict(name="Kutch", at=[69.6692, 23.2539], side="l", gap=.34, craft="bells of beaten iron with a skin of copper", source="aiacaonline.org, Bell Metal Craft (Ghantadi)"),
    dict(name="Bardhaman", at=[87.85, 23.25], side="l", craft="dokra, lost wax", source="india.gov.in, Bengal Dokra"),
    dict(name="Cuttack", at=[85.7881, 20.5236], side="l", craft="silver filigree", source="GI register, application 767"),
    dict(name="Bastar", at=[82.03, 19.07], side="l", craft="dhokra, lost wax, and wrought iron", source="GI list, Bastar Dhokra and Bastar Iron Craft"),
    dict(name="Bidar", at=[77.52, 17.912], side="l", craft="bidri", source="kalavigyan.vercel.app, Bidriware"),
    dict(name="Pembarthi", at=[79.1179, 17.6886], side="r", gap=.90, line=True, craft="sheet brass", source="GI register, application 194"),
    dict(name="Swamimalai", at=[79.3325, 10.9596], side="r", gap=.20, craft="bronze images, lost wax", source="GI list, Swamimalai Bronze Icons"),
    dict(name="Aranmula", at=[76.68, 9.33], side="l", gap=.15, craft="mirrors of cast metal", source="kalavigyan.vercel.app, Aranmula Kannadi"),
    dict(name="Sarthebari", at=[91.22, 26.35], text=[90.95, 28.75], side="l", craft="bell metal", source="handicrafts.nic.in, Sarthebari Bell Metal Craft"),
]
for p in PLACES:
    p["xy"] = [round(float(v), 4) for v in plane(*p["at"])]


def letters(size, weight=680):
    f = ImageFont.truetype(str(home("public/fonts/jakarta-latin-var.woff2")), size)
    f.set_variation_by_axes([weight])
    return f


def cap(f):
    b = f.getbbox("H", anchor="ls")
    return b[3] - b[1]


def sized(px, weight=680):
    f = letters(100, weight)
    return letters(round(100 * px / cap(f)), weight)


def west():
    s = 2
    n = N * s
    k = n / SIDE
    px = lambda P: [(float(x), float(y)) for x, y in (np.asarray(P) * [1, -1] + FIELD) * k]
    a = Image.new("L", (n, n), 0)
    g = ImageDraw.Draw(a)
    for hole, r in SHAPES:
        g.polygon(px(r), fill=0 if hole else 255)
    t = Image.new("L", (n, n), 0)
    g = ImageDraw.Draw(t)
    f = sized(CAP * k)
    for p in PLACES:
        x, y = p["xy"]
        side = p["side"]
        q = p.get("text")
        if q:
            u, v = plane(*q)
            g.line(px([[x, y + .07], [x, v - .02], [u + .03, v]]), fill=255, width=round(.010 * k), joint="curve")
        else:
            u, v = x + (1 if side == "r" else -1) * p.get("gap", .085), y + p.get("dy", 0)
        if p.get("line"):
            e = 1 if side == "r" else -1
            g.line(px([[x + e * .07, y], [u - e * .04, v]]), fill=255, width=round(.010 * k))
        g.text(px([[u, v - CAP / 2]])[0], p["name"], fill=255, font=f, anchor="ls" if side == "r" else "rs")
        w = g.textlength(p["name"], font=f) / k
        p["box"] = [round(v, 3) for v in ((u, v - CAP / 2, u + w, v + CAP / 2) if side == "r" else (u - w, v - CAP / 2, u, v + CAP / 2))]
    down = lambda im: np.asarray(im.resize((N, N), Image.BOX), np.float32) / 255
    return down(a), down(t)


def guilloche():
    c = (np.arange(N) + .5) / N * SIDE - FIELD
    x, y = np.meshgrid(c, -c)
    r, q = np.hypot(x, y), np.arctan2(x, y)
    a = r + .060 * (r / FIELD) ** .5 * np.sin(24 * q)
    b = r - .060 * (r / FIELD) ** .5 * np.sin(24 * q)
    h = (np.abs(np.sin(math.pi * a / .13)) ** .7 + np.abs(np.sin(math.pi * b / .13)) ** .7) / 2
    return h.astype(np.float32), r


def crisp(im, w):
    a = np.asarray(im.convert("RGBA"), np.float32) / 255
    f = w / a.shape[1]
    out = np.zeros((round(a.shape[0] * f), w, 4), np.float32)
    names = np.array([[1.0, .796, .02], [.0, .58, .86], [1, 1, 1], [.78, .09, .12]])
    rgb = a[..., :3]
    which = np.argmin(((rgb[:, :, None] - names[None, None]) ** 2).sum(-1), -1)
    solid = a[..., 3] > .9
    tone = [np.median(rgb[(which == i) & solid], 0) for i in range(4)]
    print("logo colours", [[round(float(v) * 255) for v in t] for t in tone])
    big = lambda m: np.clip(zoom(m, (out.shape[0] / m.shape[0], out.shape[1] / m.shape[1]), order=3, mode="nearest", grid_mode=True), 0, 1)
    shares = []
    for i in range(4):
        d = np.abs(rgb - tone[i]).sum(-1)
        shares.append(a[..., 3] * (which == i) * 1.0)
    A = big(a[..., 3])
    S = np.stack([big(s) for s in shares], -1)
    S /= np.maximum(S.sum(-1, keepdims=True), 1e-3)
    e = 2.2 / f
    S = np.clip((S - .5) / max(e, .12) + .5, 0, 1)
    S /= np.maximum(S.sum(-1, keepdims=True), 1e-3)
    out[..., :3] = (S[..., None] * np.array(tone)[None, None]).sum(2)
    out[..., 3] = np.clip((A - .5) / max(e, .12) + .5, 0, 1)
    return out


def east(ground=(.905, .880, .815), ink=(.235, .150, .095)):
    im = np.ones((N, N, 3), np.float32) * np.array(ground, np.float32)
    up = np.zeros((N, N), np.float32)
    k = N / SIDE

    def lay(q, cx, cy):
        h, w = q.shape[:2]
        x, y = round((cx + FIELD) * k - w / 2), round((FIELD - cy) * k - h / 2)
        a = q[..., 3:]
        im[y:y + h, x:x + w] = im[y:y + h, x:x + w] * (1 - a) + q[..., :3] * a
        up[y:y + h, x:x + w] = np.maximum(up[y:y + h, x:x + w], a[..., 0])
        return [round((x + w / 2) / k - FIELD, 3), round(FIELD - (y + h / 2) / k, 3), round(w / k, 3), round(h / k, 3)]
    dc = crisp(Image.open(home("public/brand/dc-handicrafts.png")), round(5.3 * k))
    q = Image.open(OUT / "iit.png").convert("RGBA")
    h = round(3.05 * k)
    iit = np.asarray(q.resize((round(q.width * h / q.height), h), Image.LANCZOS), np.float32) / 255
    where = dict(dc=lay(dc, 0, 1.50), iit=lay(iit, 0, -1.72))
    t = Image.new("L", (N * 2, N * 2), 0)
    g = ImageDraw.Draw(t)
    f = sized(.115 * k * 2, 500)
    for text, y in (("Presented by", 2.80), ("In collaboration with", .16)):
        g.text((N, (FIELD - y) * k * 2), text, fill=255, font=f, anchor="ms")
    t = np.asarray(t.resize((N, N), Image.BOX), np.float32)[..., None] / 255
    im = im * (1 - t) + np.array(ink, np.float32) * t
    return im, np.maximum(up, t[..., 0]), where


if __name__ == "__main__":
    t0 = time.time()
    OUT.mkdir(exist_ok=True)
    save = lambda a, name: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT / name, compress_level=4)
    print("metres in a degree of latitude", round(K, 4), "height of the country", round(K * (ALL[:, 1].max() - ALL[:, 1].min()), 3))
    P, T = land()
    np.savez(OUT / "land.npz", P=P.astype(np.float32), T=T.astype(np.int32))
    mask, text = west()
    g, r = guilloche()
    lift = gaussian_filter(text, .9)
    save(np.stack([mask, g, text], -1), "west.png")
    save(lift, "west-up.png")
    im, up, where = east()
    save(im, "east.png")
    save(np.stack([up, g, gaussian_filter(up, 1.2)], -1), "east-up.png")
    (OUT / "places.json").write_text(json.dumps(dict(what="Places of metal craft on the west disc of the gate: name, longitude and latitude, what is made there, and the source that says so. Coordinates: Wikipedia and Wikidata.", outline="Official Government of India depiction (DataMeet, india-osm), every point as it is", metresPerDegree=round(K, 5), centre=[round(float(C0[0] / LON), 4), round(float(C0[1]), 4)], places=PLACES, logos=where), ensure_ascii=False, indent=1), encoding="utf-8")
    print("logos (middle x, y, wide, high in metres)", where)
    B = [(p["name"], p["box"]) for p in PLACES]
    for i, (a, p) in enumerate(B):
        for b, q in B[i + 1:]:
            if p[0] < q[2] and q[0] < p[2] and p[1] - .02 < q[3] and q[1] - .02 < p[3]:
                print("names touch:", a, b)
        for q in PLACES:
            if q["name"] != a and p[0] - .06 < q["xy"][0] < p[2] + .06 and p[1] - .06 < q["xy"][1] < p[3] + .06:
                print("name over stone:", a, q["name"])
    print(round(time.time() - t0, 1), "s")
