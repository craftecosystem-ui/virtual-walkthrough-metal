import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE / "make"))
from stairs import Flight

AWAY = (1.0, 1.8, 3.0, 5.0)
SHINE = .16
BACK = .35
ROUND = 7.6


def tone(skin):
    f = HERE / "trial/skins" / f"stair-{skin}" / f"stair-{skin}-colour.png"
    a = np.asarray(Image.open(f).convert("RGB").resize((64, 32), Image.BOX), float) / 255
    a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    return float((a @ [.2126, .7152, .0722]).mean())


def look(f, lights, way):
    g = f.g
    at = np.array([q["at"] for q in lights], float)
    to = np.array([q["to"] for q in lights], float)
    ax = (to - at) / np.linalg.norm(to - at, axis=1, keepdims=True)
    P = np.array([q["power"] * float(np.dot(q["colour"], [.2126, .7152, .0722])) for q in lights])
    spot = np.array([q["kind"] == "SPOT" for q in lights])
    half = np.radians([q["wide"] / 2 if q["kind"] == "SPOT" else 90 for q in lights])
    flux = np.where(spot, P * (1 - np.cos(half)) / 2, P).sum()
    fill = flux * BACK / (1 - BACK) / (ROUND * float(g.s(1)))
    pts, nor, col = [], [], []
    colour = {k: tone(f"{f.ring}-{k}") for k in ("tread", "riser")} | {"nose": tone("nose")}
    edge = np.r_[g.land0, g.t_riser, 1 - g.land1]
    for k in range(g.n + 1):
        s0, s1 = g.s(edge[k]), g.s(edge[k + 1])
        for x in np.linspace(-1.1, 1.1, 5):
            for z in (.03, .2, .4, .6, .8, .95):
                t = float(g.t(s0 + (s1 - s0) * z))
                pts.append(g.place(t, x, g.floor[k])); nor.append([0, 1., 0])
                col.append(colour["nose" if k and (s1 - s0) * z < .055 else "tread"])
            if k and way > 0:
                a = math.radians(g.a0) + math.pi * edge[k]
                pts.append(g.place(edge[k], x, g.floor[k] - g.rise / 2)); nor.append([-math.cos(a), 0, -math.sin(a)]); col.append(colour["riser"])
    pts, nor, col = np.array(pts), np.array(nor), np.array(col)
    az = np.unwrap(np.arctan2(pts[:, 0], -pts[:, 2]) - math.radians(g.a0))
    t = np.mod(az + .5, 2 * math.pi) - .5
    t = t / math.pi
    d = at[None] - pts[:, None]
    r2 = (d ** 2).sum(-1)
    L = d / np.sqrt(r2)[..., None]
    nl = np.clip((L * nor[:, None]).sum(-1), 0, 1)
    c = -(L * ax[None]).sum(-1)
    fall = np.clip((c - np.cos(half)) / np.maximum(.1, 1 - np.cos(half)) * 2.2, 0, 1)
    power = np.where(spot, P / (4 * math.pi) * fall, P / math.pi * np.clip(c, 0, 1))
    E = power / np.maximum(r2, .01) * nl
    out, where = [], []
    for m in AWAY:
        u = t - way * m / float(g.s(1))
        ok = (u > .002) & (u < .998)
        eye = g.place(np.clip(u, 0, 1), 0, g.tread(np.clip(u, 0, 1)) + 1.62)
        v = eye - pts
        v /= np.linalg.norm(v, axis=1, keepdims=True)
        nv = (v * nor).sum(1)
        ok &= nv > .02
        h = L + v[:, None]
        h /= np.linalg.norm(h, axis=2, keepdims=True)
        nh = (h * nor[:, None]).sum(-1)
        D = SHINE ** 2 / (math.pi * (nh ** 2 * (SHINE ** 2 - 1) + 1) ** 2)
        k = SHINE / 2
        G = 1 / ((nl * (1 - k) + k) * (np.maximum(nv, .02)[:, None] * (1 - k) + k)) / 4
        seen = col * ((E * D * G).sum(1) + fill / math.pi)
        out.append(seen[ok]); where.append(t[ok])
    return np.concatenate(out), np.concatenate(where), fill


def main(me, proof=False):
    ring, _, side = me.split("-")
    f = Flight(ring, side).build()
    say = {}
    rows = []
    for way, name in ((1, "up"), (-1, "down")):
        a, t, fill = look(f, [q for q in f.lights if q["name"] != "ray"], way)
        ten, mid, mean = np.percentile(a, 10), np.median(a), a.mean()
        black = float((a < mean / 60).mean())
        low = [np.percentile(a[(t >= u) & (t < u + .1)], 10) for u in np.linspace(.03, .87, 9)]
        say[name] = {"tenth": round(float(ten), 5), "middle": round(float(mid), 5), "black": round(black, 4), "darkest stretch": round(float(np.min(low)), 5)}
        rows.append(f"going {name}: darkest tenth {ten:.4f}, middle {mid:.4f}, darkest tenth of its darkest stretch {np.min(low):.4f}, under a sixtieth of the mean {black * 100:.1f} %")
        if proof:
            half = [q for q in f.lights if q["name"] != "ray" and not (q["kind"] == "SPOT" and q["at"][0] * (1 if side == "west" else -1) > -5)]
            b, tb, _ = look(f, half, way)
            rows.append(f"  broken case, the hoods of a long stretch put out: darkest stretch {min(np.percentile(b[(tb >= u) & (tb < u + .1)], 10) for u in np.linspace(.03, .87, 9)):.4f}")
    up, down = say["up"], say["down"]
    bad = [n for n, q in say.items() if q["black"] > .01 or q["tenth"] < q["middle"] / 8 or q["darkest stretch"] < q["tenth"] / 3]
    if down["tenth"] < .6 * up["tenth"]:
        bad.append("down much darker than up")
    say["bad"] = bad
    (HERE / "shapes" / me).mkdir(parents=True, exist_ok=True)
    (HERE / "shapes" / me / "dark.json").write_text(json.dumps(say | {"rows": rows}, indent=1), encoding="utf-8")
    print(f"{me}: {'; '.join(bad) if bad else 'holds'}", *rows, sep="\n", flush=True)


if __name__ == "__main__":
    for a in sys.argv[1:]:
        if a != "proof":
            main(a, "proof" in sys.argv)
