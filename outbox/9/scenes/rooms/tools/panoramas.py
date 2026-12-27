"""The panoramas of a kept bake drawn again, under its own or another sky, nothing else: its shapes, lamps and stored light stay. The workflow `metal panoramas` calls this.
python panoramas.py list <bake.zip> <job.json> <cap-1 cap-3 ...|"">    which of the bake's panoramas, one line of JSON
python panoramas.py job <job.json> <sky file|"">                       the bake's own job.json, made ready for panoramas alone
python panoramas.py same <bake.zip> <room.glb>                         refuses shapes that are not those of the bake
python panoramas.py pack <bake.zip> <folder of cap-*.npy> <sky file|""> <folder> [anew]   "anew" also packs without a sky file, as <bake>-panoramas.zip"""
import hashlib
import io
import json
import struct
import sys
import zipfile
from pathlib import Path

if sys.argv[1:2] != ["job"]:                              # the machine that draws has no numpy and needs none
    import numpy as np


def inside(bake):
    k = zipfile.ZipFile(bake)
    at = {n.split("/")[-1]: n for n in k.namelist()}
    return json.loads(k.read(at["room.json"])), lambda n: k.read(at[n])


def choose(bake, job, want):
    room, _ = inside(bake)
    have = [q["file"] for q in job.get("captures", [])]
    held = [q["file"] for q in room["captures"]]
    names = [f"{w.removesuffix('.npy')}.npy" for w in want.split()] or [n for n in have if n in held]      # a bake may draw one more than its room keeps
    lack = [n for n in names if n not in have or n not in held]
    if lack or not names:
        raise SystemExit(f"{room['id']}: no such panorama in this bake: {', '.join(lack) or 'none at all'}; it has {', '.join(held)}")
    return list(dict.fromkeys(names))


def ready(job, sky):
    """Shots and light go, the exposure of the pictures is 0 whatever the bake's own sky.json says: it never reached a panorama."""
    q = {k: v for k, v in job.items() if k not in ("bake", "shots", "exposure", "judge", "skyFile", "trial")} | {"shots": [], "exposure": 0}
    return q | ({"skyFile": sky} if sky else {})


def frame(glb):
    n = struct.unpack("<I", glb[12:16])[0]
    q = json.loads(glb[20:20 + n])
    return {m.get("name", str(k)): [(q["accessors"][p["indices"]]["count"], *(q["accessors"][p["attributes"]["POSITION"]][e] for e in ("count", "min", "max"))) for p in m["primitives"]] for k, m in enumerate(q["meshes"])}


def same(bake, glb):
    room, read = inside(bake)
    old = read("room.glb")
    if old == glb:
        return f"{room['id']}: the shapes are those of the bake, to the last byte"
    a, b = frame(old), frame(glb)
    flat = lambda q: np.array([v for m in sorted(q) for p in q[m] for v in (p[0], p[1], *p[2], *p[3])], float)
    if sorted(a) != sorted(b) or flat(a).shape != flat(b).shape or np.abs(flat(a) - flat(b)).max() > 1e-3:
        raise SystemExit(f"{room['id']}: THESE ARE NOT THE SHAPES OF THE BAKE: {', '.join(sorted(n for n in {*a, *b} if a.get(n) != b.get(n))[:8])}")
    return f"{room['id']}: the shapes are those of the bake (same meshes, counts and bounds)"


def beside(old, new):
    """How far the new one is from the old, by thirds of the height: down, level, up."""
    h = old.shape[0]
    if new.shape != old.shape:
        return f"size {old.shape} is now {new.shape}"
    a, b = (np.asarray(q, np.float32).mean(2) for q in (old, new))
    a, b = (q[:h // 8 * 8, :q.shape[1] // 8 * 8].reshape(h // 8, 8, -1, 8).mean((1, 3)) for q in (a, b))
    off = np.abs(b - a) > .15 * np.maximum(a, b) + .01
    say = [f"{n} {100 * q.mean():.1f} %" for n, q in zip(("down", "level", "up"), np.array_split(off, 3))]
    return f"mean {a.mean():.3f} -> {b.mean():.3f}, changed: " + ", ".join(say)


def pack(bake, folder, sky, to, anew=""):
    room, read = inside(bake)
    me, caps = room["id"], sorted(Path(folder).rglob("cap-*.npy"))
    held = {q["file"] for q in room["captures"]}
    if not caps or any(p.name not in held for p in caps):
        raise SystemExit(f"{me}: nothing to pack, or a panorama that the bake does not have: {[p.name for p in caps]}")
    lines = []
    for p in caps:
        new = np.load(p, allow_pickle=False)
        if new.dtype != np.float16 or not np.isfinite(new).all() or new.max() <= 0:
            raise SystemExit(f"{me}: {p.name} is not a good panorama")
        lines.append(f"{p.name}: {beside(np.load(io.BytesIO(read(p.name)), allow_pickle=False), new)}")
    say = "\n".join(lines)
    if not sky and anew != "anew":
        return f"{say}\nthe old sky, so nothing is packed: this run only shows how near a second drawing comes to the bake"
    to = Path(to)
    to.mkdir(parents=True, exist_ok=True)
    z = to / f"{Path(bake).stem}-{Path(sky).stem if sky else 'panoramas'}.zip"
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as k:
        for p in caps:
            k.write(p, f"{me}/{p.name}")
        k.writestr(f"{me}/panoramas.json", json.dumps({"bake": Path(bake).stem, "sky": sky or "its own", "captures": [p.name for p in caps]}, indent=1))
    s = hashlib.sha256(z.read_bytes()).hexdigest()
    (to / f"{z.name}.sha256").write_text(f"{s}  {z.name}\n", encoding="utf-8", newline="\n")
    return f"{say}\n{z.name}, {z.stat().st_size / 1e6:.1f} MB, sha256 {s}"


def test():
    import tempfile
    def glb(x, name="wall"):
        q = json.dumps({"meshes": [{"name": name, "primitives": [{"indices": 0, "attributes": {"POSITION": 1}}]}], "accessors": [{"count": 3}, {"count": 3, "min": [0, 0, 0], "max": [x, 1, 1]}]}).encode()
        return b"glTF" + struct.pack("<II", 2, 20 + len(q)) + struct.pack("<I", len(q)) + b"JSON" + q
    def refused(f, *a):
        try:
            f(*a)
        except SystemExit:
            return True
    with tempfile.TemporaryDirectory() as t:
        t = Path(t)
        cap = np.ones((64, 128, 3), np.float16)
        np.save(t / "cap-1.npy", cap)
        with zipfile.ZipFile(t / "x-1234567.zip", "w") as k:
            k.write(t / "cap-1.npy", "x/cap-1.npy")
            k.writestr("x/room.glb", glb(1))
            k.writestr("x/room.json", json.dumps({"id": "x", "captures": [{"file": "cap-1.npy"}, {"file": "cap-2.npy"}]}))
        z, job = t / "x-1234567.zip", {"room": "x", "exposure": .5, "bake": {}, "shots": [1], "without": ["core"], "captures": [{"file": "cap-1.npy"}, {"file": "cap-2.npy"}]}
        assert choose(z, job, "") == ["cap-1.npy", "cap-2.npy"] and choose(z, job, "cap-2") == ["cap-2.npy"] and refused(choose, z, job, "cap-9")
        assert ready(job, "clouds-2.exr") == {"room": "x", "without": ["core"], "captures": job["captures"], "shots": [], "exposure": 0, "skyFile": "clouds-2.exr"} and "skyFile" not in ready(job, "")
        assert "last byte" in same(z, glb(1)) and "bounds" in same(z, glb(1.0004)) and refused(same, z, glb(1.1)) and refused(same, z, glb(1, "door"))
        new = cap.copy()
        new[-8:] = 3
        (t / "new").mkdir()
        np.save(t / "new/cap-1.npy", new)
        said = pack(z, t / "new", "clouds-2.exr", t / "to")
        assert "down 0.0 %, level 0.0 %" in said and "up 0.0" not in said and sorted(zipfile.ZipFile(t / "to/x-1234567-clouds-2.zip").namelist()) == ["x/cap-1.npy", "x/panoramas.json"]
        assert "nothing is packed" in pack(z, t / "new", "", t / "no") and not (t / "no").exists()
        assert "x-1234567-panoramas.zip" in pack(z, t / "new", "", t / "anew", "anew") and (t / "anew/x-1234567-panoramas.zip.sha256").exists()
        spare = job | {"captures": [*job["captures"], {"file": "cap-3.npy"}]}
        assert choose(z, spare, "") == ["cap-1.npy", "cap-2.npy"] and refused(choose, z, spare, "cap-3")
        np.save(t / "new/cap-9.npy", new)
        assert refused(pack, z, t / "new", "clouds-2.exr", t / "to")
    print("panoramas.py: other shapes and unknown panoramas are refused, the rest is packed beside its bake")


if __name__ == "__main__":
    do, *a = sys.argv[1:]
    told = lambda f: json.loads(Path(f).read_text(encoding="utf-8"))
    if do == "test":
        test()
    elif do == "list":
        print(json.dumps(choose(a[0], told(a[1]), a[2])))
    elif do == "job":
        Path(a[0]).write_text(json.dumps(ready(told(a[0]), a[1]), indent=1), encoding="utf-8")
    elif do == "same":
        print(same(a[0], Path(a[1]).read_bytes()))
    elif do == "pack":
        print(pack(*a))
