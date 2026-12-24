import json
import sys
import time

import numpy as np
from PIL import Image

import paint
from bidri import GARDEN, HEAVEN, HEM, RIB
from form import BELLS
from paint import Area, V, bidri, inlay, mix, save, smooth

S = BELLS / "skins/bidri"
ME = "bidri"


def pair(name, kind, origin, px0, window, size, tag):
    return paint.windows([(S / f"{n}.svg", *origin, px0, window, size, S / f"{tag}{i}.raw") for i, n in enumerate((name, kind))])


def hem(table):
    n, h = 3072, 960
    A = lambda: Area(n, h, HEM[0] / n, 0, 0, py=HEM[1] / h)
    parts = []
    for k in (0, 1):
        m, q = pair(f"hem{k}", f"hemkind{k}", (-4.6, -.05), .0012, (0, 0, *HEM), (n, h), "h")
        v = np.repeat(((np.arange(h) + .5) * HEM[1] / h)[:, None], n, 1).astype(np.float32)
        parts.append(bidri(A(), m, q, k, worn=.85 * (1 - smooth(.12, .75, v)), lift=.8))
    save(ME, "hem", *(np.concatenate([p[i] for p in parts]) for i in range(4)), (HEM[0], 2 * HEM[1]), table)


def garden(table):
    n, h = 1024, 2048
    parts = []
    for k in range(8):
        m, q = pair(f"wall{k}", f"kind{k}", (-4.8, 0), .0032, (0, GARDEN[2], GARDEN[0], GARDEN[1]), (2 * n, h), "g")
        c, r, e, s = bidri(Area(2 * n, h, GARDEN[0] / 2 / n, 0, GARDEN[2], py=GARDEN[1] / h), m, q, k, lift=1.6)
        half = lambda a: a.reshape(h, n, 2, *a.shape[2:]).mean(2)
        parts.append((half(c), half(r), half(e), half(s)))
    join = lambda i: np.concatenate([np.concatenate([parts[4 * r + c][i] for c in range(4)], 1) for r in range(2)])
    save(ME, "garden", join(0), join(1), join(2), join(3), (4 * GARDEN[0], 2 * GARDEN[1]), table)


def heaven(table):
    n, h = 1024, 1704
    parts = []
    for k in range(8):
        m, q = pair(f"wall{k}", f"kind{k}", (-4.8, 0), .0032, (-HEAVEN[0] / 2, HEAVEN[2], HEAVEN[0], HEAVEN[1]), (n, h), "s")
        parts.append(bidri(Area(n, h, HEAVEN[0] / n, -HEAVEN[0] / 2, HEAVEN[2], fold=True), m, q, k, lift=2.2))
    join = lambda i: np.concatenate([np.concatenate([parts[4 * r + c][i] for c in range(4)], 1) for r in range(2)])
    save(ME, "heaven", join(0), join(1), join(2), join(3), (4 * HEAVEN[0], 2 * HEAVEN[1]), table)


def floor(table):
    a = np.asarray(Image.open(S / "floor.png"))[::-1]
    g = np.asarray(Image.open(S / "floorglow.png"))[::-1].astype(np.float32) / 255
    n = a.shape[0]
    A = Area(n, n, 12.5 / n)
    c, r, m, s = inlay(A, a, 3, .15, .085, .0004, .16, .10)
    r = r + .07 * smooth(.45, .95, A.stain(2.3, .8)[..., 0])
    save(ME, "floor", c, r, m, s, (12.5, 12.5), table, glow=(g, V(1, .74, .44) * 7), f0=.085)


def lantern(table):
    w, h = 2048, 940
    a, g = paint.windows([(S / "lantern.svg", 0, 0, .0015, (0, 0, 7.2, 3.3), (w, h), S / "l.raw"), (S / "holes.svg", 0, 0, .0015, (0, 0, 7.2, 3.3), (w, h), S / "m.raw")])
    c, r, m, s = inlay(Area(w, h, 7.2 / w), a, 1, .20, .36, .0015, .4)
    save(ME, "lantern", c, r, m, s, (7.2, 3.3), table, glow=(g[..., 0].astype(np.float32) / 255, V(1, .72, .42) * 9))


def small(table):
    for name, svg, size, px, wh, tile in (("stand", "diaper", (720, 1008), .0004, (.4, .56), None), ("standb", "vines", (720, 1008), .0004, (.4, .56), None), ("standc", "sprays", (720, 1008), .0004, (.4, .56), None), ("trim", "trim", (1200, 160), .001, (1.2, .16), None)):
        a = paint.windows([(S / f"{svg}.svg", 0, 0, px, (0, 0, *wh), size, S / "s.raw")])[0]
        k = 4 if svg != "trim" else 2
        c, r, m, s = inlay(Area(*size, wh[0] / size[0]), a, k, .20, .34 if k == 4 else .36, .0009 if k == 4 else .0012, .5)
        save(ME, name, c, r, m, s, wh, table)
    table["tail"] = {**table["stand"], "metres": [.44, .616]}
    a = paint.windows([(S / "rosette.svg", -.68, -.68, 1.36 / 1024, (-.68, -.68, 1.36, 1.36), (1024, 1024), S / "s.raw")])[0]
    c, r, m, s = inlay(Area(1024, 1024, 1.36 / 1024), a, 5, .16, .10, .0006, .3, .3)
    save(ME, "rosette", c, r, m, s, (1.36, 1.36), table)
    a = paint.windows([(S / "jali.svg", 0, 0, .0015, (0, 0, 1.6, .8), (1024, 512), S / "s.raw")])[0][..., 0].astype(np.float32) / 255
    A = Area(1024, 512, 1.6 / 1024)
    q = A.stain(.8)
    from scipy.ndimage import distance_transform_edt
    d = np.minimum(distance_transform_edt(np.tile(a, (3, 3)) > .5)[512:1024, 1024:2048] * A.px, .006)
    save(ME, "jali", np.broadcast_to(mix(V(.012, .0115, .013), V(.030, .028, .028), q[..., 1]), (512, 1024, 3)), .30 + .12 * q[..., 0], .25 * q[..., 0], A.relief(np.sqrt(np.maximum(.006 ** 2 - (.006 - d) ** 2, 0)) * .7), (1.6, .8), table, cut=np.clip((np.maximum(distance_transform_edt(np.tile(a, (3, 3)) > .5), 0) - distance_transform_edt(np.tile(a, (3, 3)) <= .5))[512:1024, 1024:2048] * .25 + .5, 0, 1))


def rib(table):
    w, h = 384, 624
    A = Area(w, h, RIB[0] / w)
    x, y = A.uv(0, h)
    x, y = x - RIB[0] / 2, y - RIB[1] / 2
    b = .0252
    bead = np.sqrt(np.maximum(b * b - x * x - y * y, 0))
    e = np.abs(np.abs(y) - .072)
    wire = np.sqrt(np.maximum(.0115 ** 2 - e * e, 0))
    on = ((bead > 0) | (wire > 0)).astype(np.float32)
    shade = np.clip(np.minimum(np.abs(np.hypot(x, y) - b), np.abs(e - .0115)) / .005, 0, 1)
    q, f = A.stain(.15 * 4), A.stain(.15)
    m = smooth(.42, .95, f[..., 1]) * .5 + .5 * (1 - shade)
    c = mix(V(.012, .0115, .013), V(.026, .024, .024), f[..., 1])
    c = c + (mix(V(*paint.F0["silver"]), V(.30, .28, .25), np.clip(m, 0, 1)) - c) * on[..., None]
    save(ME, "rib", c, np.where(on > 0, .18 + .18 * m, .34 + .1 * f[..., 0]), on, A.relief(np.maximum(bead, wire)).clip(-2.2, 2.2), RIB, table)


if __name__ == "__main__":
    f = BELLS / "skins/bidri/table.json"
    table = json.loads(f.read_text()) if f.exists() else {}
    t = time.time()
    for w in sys.argv[1:] or ["hem", "garden", "heaven", "floor", "lantern", "small", "rib", "plain"]:
        if w == "plain":
            paint.black(ME, table)
            paint.polish(ME, table)
            paint.ring(ME, table)
            paint.pearl(ME, table)
        else:
            globals()[w](table)
        f.write_text(json.dumps(table, indent=1))
    print(round(time.time() - t, 1), "s")
