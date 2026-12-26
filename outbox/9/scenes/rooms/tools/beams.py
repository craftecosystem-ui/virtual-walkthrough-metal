"""Writes `beams` of a finished room from the lamps of its scene, so that nobody keeps that list by hand.

python beams.py <room>     after finish.py: every lamp the scene shines with goes into room.json
python beams.py test       proves itself

Metal shows only what it mirrors: the panorama and the gleam of `beams`. So every lamp stands in exactly one place:
  in the panorama          the scene's light has "seen"
  in `beams`               all others; with `"gleam": false` where the scene lets no metal mirror the lamp ("dark" there: it lights, but gives no gleam)
`lamps` is only where lanterns and flames hang: the page draws small flames there and takes no light from it, so a lamp named there stands in `beams` as well.
The number is not limited: the museum melts them into one grid while loading.
At the end the finished room is held against the scene: where metal misses more than a tenth of the light that the drawing lets it mirror, it says so in capitals.
The table says how much of the lamps' own light on the room's faces comes from each name; shadows of the room count, light thrown back does not.
"""
import json
import math
import os
import re
import sys
from pathlib import Path

import numpy as np

OUT = Path(os.environ.get("METAL_OUT", Path(__file__).resolve().parents[1] / "_work")) / "out"
LUMA = np.array([.2126, .7152, .0722])


def lights_of(info, job):
    """The lamps as scene.py makes them: a job may turn a name down, off or to another colour."""
    out = []
    for q in info.get("lights", []):
        k = job.get("light", {}).get(q["name"], 1)
        if k and q["power"]:
            out.append({**q, "power": q["power"] * k, "colour": job.get("lightColour", {}).get(q["name"], q["colour"])})
    return out


def stands_in(q):
    return "panorama" if q.get("seen") else "dark" if q.get("dark") else "beams"


def beam(q):
    r = lambda v, k=3: [round(float(x), k) for x in v]
    b = {"at": r(q["at"]), "to": r(q.get("to") or [q["at"][0], q["at"][1] - 1, q["at"][2]]), "power": r([q["power"] * c for c in q["colour"]], 2)}
    if q["kind"] == "SPOT":
        b |= {"cone": q["wide"], "blend": q.get("blend", .5)}
    elif q["kind"] == "POINT":
        b |= {"cone": 360, "blend": 0}
    else:
        s = q.get("size", .1)
        b |= {"size": r(s if hasattr(s, "__len__") else [s, s]), "spread": q.get("spread", 180)}
    return {**b, "gleam": False} if q.get("dark") else b


def listed(lights):
    return [beam(q) for q in lights if stands_in(q) != "panorama"]


def skin_of(name, skins):
    """A mesh is named after its skin, with its part behind it: "wall.east" or "wall-east"."""
    fits = [k for k in skins if name == k or name.startswith((k + ".", k + "-"))]
    return skins[max(fits, key=len)] if fits else {}


def missed(lights, room, seen):
    """Which lamps the drawing lets metal mirror and the finished room does not; `seen` is how many lamps the panoramas have caught, None where nothing was baked; a panorama may leave them out on purpose (`strips`), so the fullest one counts."""
    key = lambda b: (*b["at"], *b["power"])
    have = {key(b) for b in room.get("beams", []) if b.get("gleam") is not False}
    short = seen is not None and seen < sum(bool(q.get("seen")) for q in lights)
    return np.array([short if q.get("seen") else not q.get("dark") and key(beam(q)) not in have for q in lights])


def verdict(me, lights, gone, E, metal):
    """One line, in capitals where metal misses more than a tenth."""
    part = E / np.maximum(E.sum(0), 1e-9)
    on = metal & (E.sum(0) > 0)
    share = lambda m: float(part[m][:, on].sum(0).mean()) if on.any() and m.any() else 0
    dark = np.array([bool(q.get("dark") and not q.get("seen")) for q in lights])
    a, b = share(gone), share(dark)
    names = ", ".join(sorted({q["name"] for q, g in zip(lights, gone) if g}))
    watts = sum(q["power"] for q, g in zip(lights, gone) if g)
    said = f"{me}: metal misses {a * 100:.1f} % of the lamps' light: {int(gone.sum())} of {len(lights)} lamps, {watts:.0f} W" + (f" ({names})" if names else "")
    note = f"{me}: {b * 100:.1f} % of the lamps' light on metal comes from lamps that the scene itself keeps out of the mirror (\"dark\"), as in the drawing"
    return a, [f"::error title=LAMPS LOST TO THE METAL::THE METAL LOSES ITS LAMPS. {said}" if a > .1 else f"lamps: {said}", f"lamps: {note}"]


def sent(q, P):
    """Light that would reach the points P with nothing in the way, for a face turned straight to the lamp; and the way to the lamp."""
    d = np.asarray(q["at"], np.float32) - P
    D = np.maximum(np.linalg.norm(d, axis=1), 1e-3)
    d /= D[:, None]
    e = q["power"] / (4 * math.pi) / np.maximum(D * D, .01)
    if q["kind"] != "POINT":
        t = np.asarray(q.get("to") or [q["at"][0], q["at"][1] - 1, q["at"][2]], np.float32) - np.asarray(q["at"], np.float32)
        c = np.clip(-(d @ (t / max(np.linalg.norm(t), 1e-9))), -1, 1)
        if q["kind"] == "SPOT":
            h = math.cos(math.radians(q["wide"] / 2))
            x = np.clip((c - h) / max((1 - h) * q.get("blend", .5), 1e-6), 0, 1)
            e *= x * x * (3 - 2 * x)
        else:
            c = np.clip(c, 0, 1)
            e *= 4 * c
            half = math.radians(min(q.get("spread", 180), 179.9) / 2)
            if half < 1.55:
                e *= np.clip(math.tan(half) - np.sqrt(1 - c * c) / np.maximum(c, 1e-4), 0, None) / (math.tan(half) - half)
    return e, d, D


def cells(d, n):
    """The direction as a cell of a square map (octahedron)."""
    p = d / np.abs(d).sum(1, keepdims=True)
    x, y, z = p.T
    u, v = np.where(z < 0, (1 - np.abs(y)) * np.where(x < 0, -1, 1), x), np.where(z < 0, (1 - np.abs(x)) * np.where(y < 0, -1, 1), y)
    k = lambda a: np.clip(((a + 1) * n / 2).astype(np.int32), 0, n - 1)
    return k(v) * n + k(u)


def points(P, N, I, n, rng):
    """n points spread evenly over the faces."""
    a = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1).cumsum()
    t = I[np.searchsorted(a, rng.uniform(0, a[-1], n), side="right").clip(0, len(I) - 1)]
    u = rng.uniform(0, 1, (n, 2)).astype(np.float32)
    u[u.sum(1) > 1] = 1 - u[u.sum(1) > 1]
    w = np.stack([1 - u.sum(1), u[:, 0], u[:, 1]], 1)[..., None]
    q = (N[t] * w).sum(1)
    return (P[t] * w).sum(1), q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)


def reach(lights, P, N, block, n=128):
    """For each lamp the light on each point: turned to it or not, and in the shadow of the room or not."""
    out = []
    for q in lights:
        e, d, D = sent(q, P)
        e = e * np.clip((d * N).sum(1), 0, None)
        w = np.asarray(q["at"], np.float32) - block
        W = np.linalg.norm(w, axis=1)
        far = W > .25                                      # the lamp's own cup is not in its way
        near = np.full(n * n, np.inf, np.float32)
        np.minimum.at(near, cells(w[far] / W[far, None], n), W[far])
        out.append(np.where(D > near[cells(d, n)] * 1.08 + .15, 0, e) * float(np.dot(q["colour"], LUMA)))
    return np.array(out)


def table(lights, E, metal):
    names = {}
    for q, e in zip(lights, E / np.maximum(E.sum(0), 1e-9)):
        names.setdefault((q["name"], stands_in(q)), []).append(e)
    lit = E.sum(0) > 0                                    # at each point the share, then the mean: else a lamp's own cup outweighs the room
    mean = lambda v, m: float(np.sum(v, 0)[m & lit].mean()) if (m & lit).any() else 0
    rows = [(mean(v, metal | True), mean(v, metal), len(v), *k) for k, v in names.items()]
    say = {"panorama": "in the panorama", "beams": "in `beams`", "dark": "in `beams`, without gleam"}
    return [f"  {name:12} {n:4} lamps  {a * 100:5.1f} % of the lamps' light on all faces, {m * 100:5.1f} % on metal  {say[at]}" for a, m, n, name, at in sorted(rows, reverse=True)]


def main(me):
    from form import BELLS, ROOMS
    at, p = BELLS / "shapes" / me, ROOMS / me / "room.json"
    job = Path(__file__).resolve().parents[1] / me / "job.json"
    if not (at / "info.json").exists() or not p.exists():
        return print(f"::error title=LAMPS NOT CHECKED::THE LAMPS ARE NOT CHECKED. {me} has no info.json or no room.json")
    info, room = (json.loads(f.read_text(encoding="utf-8")) for f in (at / "info.json", p))
    lights = lights_of(info, json.loads(job.read_text(encoding="utf-8")) if job.exists() else {})
    if not lights:
        return print(f"::error title=LAMPS NOT CHECKED::THE LAMPS ARE NOT CHECKED. {me} names no lamps in info.json")
    had, room["beams"] = len(room.get("beams", [])), listed(lights)
    p.write_text(json.dumps(room, indent=1), encoding="utf-8")
    print(f"beams.py: {me}: {len(lights)} lamps in the scene, {len(room['beams'])} in `beams` ({sum('gleam' in b for b in room['beams'])} of them without gleam), before {had}")
    z = np.load(at / "room.web")
    rng, P, N, I, M, k = np.random.default_rng(1), [], [], [], [], 0
    for s in [str(v) for v in z["names"]]:
        P.append(z[f"{s}/P"]), N.append(z[f"{s}/N"]), I.append(z[f"{s}/I"].reshape(-1, 3) + k)
        M.append(np.full(len(P[-1]), bool(skin_of(s, room["skins"]).get("metal"))))
        k += len(P[-1])
    P, N, I, M = np.concatenate(P).astype(np.float32), np.concatenate(N).astype(np.float32), np.concatenate(I), np.concatenate(M)
    a, b = points(P, N, I, 20000, rng), points(P, np.repeat(M[:, None], 3, 1).astype(np.float32), I, 20000, np.random.default_rng(1))
    E = reach(lights, *a, points(P, N, I, 300000, rng)[0])
    metal = b[1][:, 0] > .3
    if not metal.any():
        print(f"::error title=NO METAL FOUND::NO METAL IS FOUND IN {me}: the names of the meshes fit no skin of room.json; reckoned on all faces instead")
        metal[:] = True
    print("\n".join(table(lights, E, metal)))
    baked = OUT / me / "bake.txt"
    seen = [int(n) for n in re.findall(r"^CAP .*lights seen (\d+)", baked.read_text(encoding="utf-8", errors="replace"), re.M)] if baked.exists() else []
    print("\n".join(verdict(me, lights, missed(lights, json.loads(p.read_text(encoding="utf-8")), max(seen) if seen else None), E, metal)[1]))


def test():
    spot = dict(name="a", kind="SPOT", at=[0, 3, 0], to=[0, 0, 0], power=100, colour=[1, 1, 1], wide=60, blend=.5)
    strip = dict(name="b", kind="AREA", at=[0, 3, 0], to=[0, 0, 0], power=100, colour=[1, .5, 0], size=[1, .1], spread=120)
    lights = [spot, {**strip, "seen": True}, {**strip, "dark": True}, dict(name="c", kind="POINT", at=[5, 1, 0], power=9, colour=[1, 1, 1]), dict(name="off", kind="POINT", at=[0, 1, 0], power=9, colour=[1, 1, 1])]
    lights = lights_of(dict(lights=lights), {"light": {"off": 0, "a": .5}})
    b = listed(lights)
    assert len(b) == 3 and b[2]["at"] == [5, 1, 0] and b[0]["power"] == [50, 50, 50] and b[0]["cone"] == 60 and "gleam" not in b[0], b
    assert b[1]["gleam"] is False and b[1]["size"] == [1, .1] and b[1]["power"] == [100, 50, 0], b
    skins = {"l": {"metal": 0}, "l-wall": {"metal": "wall.png"}}
    assert skin_of("l-wall-east", skins)["metal"] and skin_of("l-wall.2", skins)["metal"] and not skin_of("l-floor", skins)["metal"] and skin_of("lead", skins) == {}
    n, on = len(lights), np.ones(4, bool)
    say = lambda room, seen: verdict("room", lights, missed(lights, room, seen), np.ones((n, 4)), on)
    assert not missed(lights, {"beams": b}, 1).any() and say({"beams": b}, 1)[0] == 0
    assert missed(lights, {"beams": b[:2]}, 1).tolist() == [False, False, False, True] and say({"beams": b[:2]}, 1)[1][0].startswith("::error")
    assert missed(lights, {"beams": b}, 0).tolist() == [False, True, False, False] and missed(lights, {}, None).tolist() == [True, False, False, True]
    P = np.array([[0, 0, 0], [0, 0, 2.5], [.2, 0, 0]], np.float32)
    up = np.repeat(np.array([[0, 1, 0]], np.float32), 3, 0)
    x = np.linspace(-.5, .5, 120)
    board = np.stack([np.repeat(x, 120) + 0, np.full(14400, 1.5), np.tile(x, 120)], 1).astype(np.float32)
    free, shut = reach([spot], P, up, P)[0], reach([spot], P, up, board)[0]
    assert free[0] > free[2] * .99 and free[0] > 0 and free[1] == 0 and shut[0] == 0, (free, shut)
    g = np.stack(np.meshgrid(np.linspace(-40, 40, 401), np.linspace(-40, 40, 401)), -1).reshape(-1, 2)
    P = np.stack([g[:, 0], np.zeros(len(g)), g[:, 1]], 1).astype(np.float32)
    for s in (180, 120, 60):                              # a narrower lamp sends the same light, only closer together
        e, d, _ = sent({**strip, "spread": s}, P)
        assert .93 < (e * d[:, 1]).sum() * .04 / 100 < 1.05, (s, (e * d[:, 1]).sum() * .04)
    print("beams.py: every lamp in one place only, those without gleam marked, those turned off left out, a lost one named aloud; shadow and spread reckoned right")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    test() if sys.argv[1:] == ["test"] else main(sys.argv[1])
