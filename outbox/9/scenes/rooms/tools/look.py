"""Light and dark of a picture, judged in seconds: does the eye find the works?

python look.py <folder>                 every <name>.png there that has its <name>.works.png and .works.json (scene.py writes them)
python look.py <picture> <places.json>  any picture, also one from the engine: {"works": [{"id": "gold-1", "poly": [[x, y], ...]}]}, x and y as shares of width and height
python look.py dark <picture> ...       only how dark they are: the median and the share of black, for any picture
python look.py test                     proves itself on made pictures

Brightness is L*: 0 black, 100 white, equal steps look equal. The measure is stone's Hall (look-stone.json), measured by this same file.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
SMALL, TOP = 24, .01
WHITE, DULL = 1.8, .6                                 # how much brighter or darker than its own file a work may look, linear; the aim is 1.2 to 1.6
MEDIAN, BLACK, SHARE = (32, 60), 16, .25               # the aim from the door, brightness 0 to 255 as the screen has it; stone's Hall: 54 and 15 %


def even(im, ids):
    """Every picture is judged 720 high, so that large and small ones give the same figures."""
    w = round(im.width * 720 / im.height)
    return im.convert("RGB").resize((w, 720), Image.Resampling.LANCZOS), np.asarray(Image.fromarray(ids).resize((w, 720), Image.Resampling.NEAREST))


def lightness(im):
    im = im.convert("RGB").filter(ImageFilter.GaussianBlur(1))
    a = np.asarray(im, np.float32) / 255
    a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4) @ np.array([.2126, .7152, .0722], np.float32)
    return np.where(a <= .008856, a * 903.3, 116 * np.cbrt(a) - 16)


def shade(im):
    """The median brightness, 0 to 255, and the share of the picture that is as good as black."""
    a = np.asarray(im.convert("RGB").resize((480, 270), Image.Resampling.LANCZOS), np.float32) @ np.array([.2126, .7152, .0722], np.float32)
    return float(np.median(a)), float((a < BLACK).mean())


def tell_shade(name, median, black):
    t = [f"{name}: median brightness {median:.0f} (aim {MEDIAN[0]} to {MEDIAN[1]}), {pct(black)} of the picture under {BLACK} (aim at most {pct(SHARE)})"]
    if round(median) < MEDIAN[0] or round(black, 2) > SHARE:
        t.append("  WARNING: too dark. Broad soft light on wall, roof and floor or lighter skins there, not more exposure; the works stay the brightest")
    elif round(median) > MEDIAN[1]:
        t.append("  WARNING: too bright. The works need calmer walls round them")
    return "\n".join(t)


def against(im, m, file):
    """How bright a work is in the picture, against the same part of it in its own file; both linear, 1 is alike."""
    a = np.asarray(im, np.float32)[m] / 255
    a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    k = np.array([.2126, .7152, .0722])
    return float(a.mean(0) @ k / max(float(np.asarray(file) @ k), .002))


def grown(m, r):
    """The mask, wider by r points on every side."""
    for axis in (0, 1):
        s = np.cumsum(np.insert(m.astype(np.int32), 0, 0, axis), axis)
        n = m.shape[axis]
        a, b = np.clip(np.arange(n) - r, 0, n), np.clip(np.arange(n) + r + 1, 0, n)
        m = np.take(s, b, axis) - np.take(s, a, axis) > 0
    return m


def where(m):
    y, x = np.nonzero(m)
    return f"{['left', 'middle', 'right'][int(x.mean() * 3 / m.shape[1])]} {['above', 'half way up', 'below'][int(y.mean() * 3 / m.shape[0])]}"


def judge(im, ids, info):
    """ids: 0 for no work, else its n in info (or its place there, from 1). info: id, and if known seen (0 to 1) and front, what stands before it."""
    im, ids = even(im, ids)
    L = lightness(im)
    h, w = L.shape
    every, out = ids > 0, []
    for i, q in enumerate(info):
        m = ids == q.get("n", i + 1)
        n, r = int(m.sum()), dict(id=q["id"], stand=q.get("stand", q["id"]), points=int(m.sum()), seen=q.get("seen"), front=q.get("front"))
        if n >= SMALL:
            y, x = np.nonzero(m)
            k = max(3, round(max(np.ptp(x), np.ptp(y)) * .5))
            y0, y1, x0, x1 = max(0, y.min() - k), min(h, y.max() + k + 1), max(0, x.min() - k), min(w, x.max() + k + 1)
            near, all_ = m[y0:y1, x0:x1], every[y0:y1, x0:x1]
            ring = grown(near, k) & ~grown(near, 1) & ~all_
            r["light"] = float(np.median(L[m]))
            if q.get("file"):
                r["against"] = against(im, m, q["file"])
            r["ground"] = float(np.median(L[y0:y1, x0:x1][ring])) if ring.any() else None
        out.append(r)
    lit = [r for r in out if "light" in r]
    level = float(np.median([r["light"] for r in lit])) if lit else None
    top = np.zeros(L.size, bool)
    top[np.argpartition(L.ravel(), -int(L.size * TOP))[-int(L.size * TOP):]] = True
    top = top.reshape(L.shape)
    on = top & grown(every, max(2, round(h * .006)))
    away = None
    if every.any():
        (y, x), (v, u) = np.nonzero(top), np.nonzero(every)
        y, x, v, u = y[::max(1, len(y) // 900)], x[::max(1, len(x) // 900)], v[::max(1, len(v) // 900)], u[::max(1, len(u) // 900)]
        away = float(np.median(np.hypot(x[:, None] - u, y[:, None] - v).min(1)) / w)
    soft = np.asarray(Image.fromarray(np.clip(L * 2.55, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)), np.float32) / 2.55
    rest, spots = top & ~on, []
    gh, gw = max(1, h // 9), max(1, w // 16)
    for a in range(0, h, gh):
        for b in range(0, w, gw):
            n = int(rest[a:a + gh, b:b + gw].sum())
            if n > top.sum() * .05:
                q = np.zeros_like(rest)
                q[a:a + gh, b:b + gw] = rest[a:a + gh, b:b + gw]
                spots.append((n / top.sum(), where(q)))
    joined = {}
    for n, s in spots:
        joined[s] = joined.get(s, 0) + n
    p = np.percentile(L, [10, 50, 90])
    return dict(level=level, darker=float((L < level).mean()) if lit else None, top=float(on.sum() / top.sum()), away=away, busy=float((np.abs(L - soft) > 5).mean()), spots=sorted(((round(v, 3), s) for s, v in joined.items()), reverse=True)[:4],
                dark=float(p[0]), middle=float(p[1]), bright=float(p[2]), works=out)


pct = lambda v: "none" if v is None else f"{v * 100:.0f} %"


def tell(name, r, stone):
    lit = [q for q in r["works"] if "light" in q]
    gap = [q["light"] - q["ground"] for q in lit if q["ground"] is not None]
    stands = {}
    for q in r["works"]:
        stands.setdefault(q["stand"], []).append(q)
    shown = [k for k, v in stands.items() if any("light" in q for q in v)]
    hidden = [k for k, v in stands.items() if k not in shown and all(q["seen"] is not None and q["seen"] < .5 for q in v)]
    ref = lambda k, f=pct: f"   (stone's Hall: {f(stone[k][0])} to {f(stone[k][1])})" if stone else ""
    num = lambda v: f"{v:+.0f}"
    t, bad = [f"{name}: {len(shown)} works to be seen, {len(hidden)} hidden, {len(stands) - len(shown) - len(hidden)} smaller than {SMALL} points; a work and its enlargement count as one"], []
    if lit:
        t.append(f"  darker than the works: {pct(r['darker'])} of the picture{ref('darker')}")
        if stone and r["darker"] < stone["darker"][0]:
            bad.append("too much is as bright as the works")
    if gap:
        t.append(f"  brighter than their ground: {sum(g > 0 for g in gap)} of {len(gap)} works; the middle one by {np.median(gap):+.0f}{ref('gap', num)}")
        if stone and np.median(gap) < stone["gap"][0]:
            bad.append("the works do not stand out from what is round them")
        main = max((q for q in lit if q["ground"] is not None), key=lambda q: q["points"])
        t.append(f"  the largest work, {main['id']}, by {main['light'] - main['ground']:+.0f}{ref('main', num)}")
        if stone and main["light"] - main["ground"] < stone["main"][0]:
            bad.append(f"the largest work, {main['id']}, does not stand out from what is round it")
    t.append(f"  brightest hundredth of the picture: {pct(r['top'])} of it on works" + ("; else " + ", ".join(f"{pct(n)} {s}" for n, s in r["spots"]) if r["spots"] else ""))
    if r["away"] is not None:
        t.append(f"  from there to the nearest work: {pct(r['away'])} of the width{ref('away')}")
        if stone and r["away"] > stone["away"][1]:
            bad.append("the brightest spots lead away from the works")
    t.append(f"  restless, small light beside small dark: {pct(r['busy'])} of the picture{ref('busy')}")
    if stone and r["busy"] > stone["busy"][1]:
        bad.append("too many small bright things everywhere")
    t.append(f"  brightness: a tenth is darker than {r['dark']:.0f}, half than {r['middle']:.0f}, nine tenths than {r['bright']:.0f}")
    for q in sorted(r["works"], key=lambda q: -q["points"]):
        a = f"    {q['id']}: {q['points']} points"
        if "light" in q:
            a += f", light {q['light']:.0f}" + (f" on {q['ground']:.0f} ({q['light'] - q['ground']:+.0f})" if q["ground"] is not None else "")
        if q["seen"] is not None and q["seen"] < .9:
            a += f", {pct(1 - q['seen'])} hidden" + (f" by {q['front']}" if q["front"] else "")
        if "against" in q:
            v = q["against"]
            a += f", {v:.2f} times its file" + (" TOO WHITE" if v > WHITE else " TOO DULL" if v < DULL else "")
        t.append(a)
    near = lambda bad_: ", ".join(f"{q['id']} {q['against']:.1f}" for q in sorted(bad_, key=lambda q: -q["points"]))
    white, dull = ([q for q in r["works"] if test_(q.get("against", 1))] for test_ in (lambda v: v > WHITE, lambda v: v < DULL))
    if white:
        bad.append(f"WARNING: {len(white)} works are brighter than {WHITE} times their own file (aim 1.2 to 1.6), their lamps are too strong ({near(white)})")
    if dull:
        bad.append(f"WARNING: {len(dull)} works are darker than {DULL} times their own file: too little light, or metal that mirrors something dark ({near(dull)})")
    if hidden:
        bad.append(f"{len(hidden)} works are hidden behind something")
    t.append("  TO LOOK AT: " + "; ".join(bad) if bad else "  nothing to say against it" if stone else "")
    return "\n".join(t).rstrip()


def sheet(im, ids, path):
    """The picture in grey with the works outlined: what the eye has to go by."""
    im, ids = even(im, ids)
    g = Image.fromarray(np.clip(lightness(im) * 2.55, 0, 255).astype(np.uint8)).convert("RGB")
    a, m = np.array(g), ids > 0
    r = 2
    a[grown(m, r * 3) & ~grown(m, r * 2)] = (255, 60, 40)
    Image.fromarray(a).save(path, quality=88)


def places(im, works):
    ids = Image.new("L", im.size)
    d = ImageDraw.Draw(ids)
    for i, w in enumerate(works):
        d.polygon([(x * im.width, y * im.height) for x, y in w["poly"]], fill=i + 1)
    return np.asarray(ids)


def test():
    a = np.full((360, 640, 3), 30, np.uint8)
    a[100:160, 100:160] = 200
    ids = np.zeros((360, 640), np.uint8)
    ids[100:160, 100:160] = 1
    one = [dict(id="a", seen=1.0)]
    good = judge(Image.fromarray(a), ids, one)
    assert good["darker"] > .98 and good["works"][0]["light"] > 75 and good["works"][0]["ground"] < 15 and good["top"] > .9, good
    b = np.full((360, 640, 3), 220, np.uint8)
    b[100:160, 100:160] = 60
    bad = judge(Image.fromarray(b), ids, one)
    assert bad["darker"] < .01 and bad["works"][0]["light"] < bad["works"][0]["ground"] and bad["top"] < .2, bad
    file = [((200 / 255 + .055) / 1.055) ** 2.4] * 3
    said = [tell("x", judge(Image.fromarray(a), ids, [dict(one[0], file=[v * k for v in file])]), None) for k in (1, .25, 4)]
    assert ["WARNING" in s for s in said] == [False, True, True] and "TOO WHITE" in said[1] and "TOO DULL" in said[2], said
    c = a.copy()
    c[300:340, 560:620] = 255
    r = judge(Image.fromarray(c), ids, one)
    assert r["top"] < .05 and r["spots"][0][1] == "right below", r
    r = judge(Image.fromarray(a), np.zeros_like(ids), [dict(id="a", seen=.1, front="rope")])
    assert r["level"] is None and "1 hidden" in tell("x", r, None) and "behind something" in tell("x", r, None)
    edge = np.indices((360, 640)).sum(0) // 8 % 2 * 160 + 30
    assert judge(Image.fromarray(np.repeat(edge[..., None], 3, 2).astype(np.uint8)), ids, one)["busy"] > .5 > .1 > good["busy"]
    assert (places(Image.fromarray(a), [dict(poly=[[0, 0], [.5, 0], [.5, .5], [0, .5]])]) > 0).mean() > .2
    grey = lambda v: Image.fromarray(np.full((270, 480, 3), v, np.uint8))
    half = np.full((270, 480, 3), 45, np.uint8)
    half[:, :240] = 4
    assert [("WARNING: too " + w in tell_shade("x", *shade(g))) for g, w in ((grey(20), "dark"), (Image.fromarray(half), "dark"), (grey(90), "bright"))] == [True] * 3
    assert "WARNING" not in tell_shade("x", *shade(grey(45))) and abs(shade(Image.fromarray(half))[1] - .5) < .01
    print("look.py: works brighter, works darker, a foreign bright spot and a hidden work are told apart, and so are a picture too dark, right and too bright")


def main(a):
    sys.stdout.reconfigure(encoding="utf-8")
    if a == ["test"]:
        return test()
    if a[0] == "dark":
        return print("\n".join(tell_shade(Path(f).stem, *shade(Image.open(f))) for f in a[1:]))
    f = HERE / "look-stone.json"
    stone = json.loads(f.read_text(encoding="utf-8"))["ranges"]
    p, text = Path(a[0]), []
    if p.is_dir():
        for q in sorted(p.glob("*.works.json")):
            name = q.name[:-11]
            info = json.loads(q.read_text(encoding="utf-8"))
            im, ids = Image.open(p / f"{name}.png"), np.asarray(Image.open(p / f"{name}.works.png").convert("L"))
            text.append(tell(name, judge(im, ids, info["works"]), stone))
            if info.get("kind") == "door":
                text.append(tell_shade(name, *shade(im)))
            sheet(im, ids, p / f"{name}.look.jpg")
        if not text:
            text = ["look.py: no picture with its works lies here"]
        (p / "look.txt").write_text("\n\n".join(text) + "\n", encoding="utf-8")
    else:
        im, info = Image.open(p), json.loads(Path(a[1]).read_text(encoding="utf-8"))
        ids = places(im, info["works"])
        text.append(tell(p.stem, judge(im, ids, info["works"]), stone))
        sheet(im, ids, p.with_name(p.stem + ".look.jpg"))
    print("\n\n".join(text))


if __name__ == "__main__":
    main(sys.argv[1:])
