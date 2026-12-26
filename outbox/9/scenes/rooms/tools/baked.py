"""Packs the bake of a room: python baked.py <room> <commit> <folder>. Only files of our own room, chosen by name; works never lie among them.
`<room>-<commit>.zip` when the check holds, `<room>-<commit>-check-open.zip` when it does not, each with its SHA-256 beside it.
The pictures of the room's skins go into a second archive, `<room>-<commit>-skins.zip` (`-check-open-skins.zip`); both unpack into the same folder `<room>/`.
python baked.py skins <bake.zip> <work folder> <folder> does the same for a bake that is kept already, from pictures painted again at its commit."""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

NAMES = {"light.npy", "room.glb", "far.glb", "middle.glb", "room.json", "steps.json", "motion.json", "flames.npy", "check.txt"}


def pack(work, me, commit, to):
    d, o = work / "rooms" / me, work / "out" / me
    files = {p.name: p for p in d.glob("*") if p.name in NAMES or re.fullmatch(r"(cap|shadow)-[\w-]+\.npy", p.name)}
    files |= {n: o / n for n in ("count.txt", "bake.txt") if (o / n).exists()}
    told = json.loads((d / "room.json").read_text(encoding="utf-8")).get("captures", []) if "room.json" in files else []
    lack = [n for n in ["light.npy", "room.glb", "room.json", "check.txt", *(c["file"] for c in told)] if n not in files]
    if lack:
        print(f"{me}: no bake to keep, {', '.join(lack)} missing")
        return None
    holds = files["check.txt"].read_text(encoding="utf-8").split("\n")[0].strip() == f"{me}: holds"
    to.mkdir(parents=True, exist_ok=True)
    z = to / f"{me}-{commit}{'' if holds else '-check-open'}.zip"
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as k:
        for n, p in sorted(files.items()):
            k.write(p, f"{me}/{n}")
    sign(me, z, len(files))
    if "room.json" in files:
        skins(json.loads((d / "room.json").read_text(encoding="utf-8")), d, z, to, set(files))
    return z


def sign(me, z, n):
    s = hashlib.sha256(z.read_bytes()).hexdigest()
    (z.parent / f"{z.name}.sha256").write_text(f"{s}  {z.name}\n", encoding="utf-8", newline="\n")
    print(f"{me}: {z.name}, {z.stat().st_size / 1e6:.1f} MB, sha256 {s}, {n} files")


def skins(room, d, bake, to, kept):
    """The pictures that the skins in room.json name, and nothing else."""
    me = room["id"]
    entries = [e for q in room.get("skins", {}).values() for e in (q, q.get("detail")) if isinstance(e, dict)]    # a floor may carry a second, small picture under "detail"
    names = sorted({v for e in entries for v in e.values() if isinstance(v, str) and re.fullmatch(r"[\w@.-]+\.(png|jpg|webp)", v)})
    lack = [n for n in names if not (d / n).is_file()]
    if lack or not names:
        print(f"{me}: no archive of skins, {', '.join(lack) or 'room.json names no picture'}{' missing' if lack else ''}")
        return None
    other = sorted(n for n in set(re.findall(r'"([\w@.-]+\.(?:npy|glb|json|png|jpg|webp|bin|mp3|ogg|wav))"', json.dumps(room))) if n not in kept and n not in names)
    if other:
        print(f"{me}: ROOM.JSON ALSO NAMES {', '.join(other)}, which lie in neither archive")
    to.mkdir(parents=True, exist_ok=True)
    z = to / f"{Path(bake).stem}-skins.zip"
    with zipfile.ZipFile(z, "w", zipfile.ZIP_STORED) as k:
        for n in names:
            k.write(d / n, f"{me}/{n}")
    sign(me, z, len(names))
    return z


def again(bake, work, to):
    """Skins painted again must be the ones the bake was made with: every entry of its room.json has to be in the new table, to the last digit."""
    with zipfile.ZipFile(bake) as k:
        kept = {n.split("/")[-1] for n in k.namelist()}
        room = json.loads(k.read(next(n for n in k.namelist() if n.endswith("/room.json"))))
    me = room["id"]
    table = json.loads((work / "skins" / me / "table.json").read_text(encoding="utf-8"))
    # some makers keep one line for each mesh, "bell@east" or "bell.east", and others one for the picture, "bell"
    plain = {re.split("[@.]", n)[0]: q for n, q in table.items()}
    new = {n: table.get(n, plain.get(re.split("[@.]", n)[0])) for n in room["skins"]}
    off = [n for n, q in room["skins"].items() if new[n] != q]
    if off:
        print(f"{me}: NOT THE SKINS OF THIS BAKE: {', '.join(off)}")
        for n in off[:3]:
            print("  baked  ", json.dumps(room["skins"][n]), "\n  painted", json.dumps(new[n]))
        return None
    print(f"{me}: {len(room['skins'])} skins, each as in the bake")
    return skins(room, work / "rooms" / me, bake, to, kept)


def proof():
    import tempfile
    with tempfile.TemporaryDirectory() as t:
        w = Path(t)
        d = w / "rooms" / "x"
        d.mkdir(parents=True)
        for n in ("light.npy", "room.glb", "cap-1.npy", "work-123.glb"):
            (d / n).write_bytes(b"1")
        told = {"id": "x", "captures": [{"file": "cap-1.npy"}], "skins": {"x": {"colour": "x-colour.png", "metal": 1, "blend": "add", "detail": {"metres": [1.1, 1.1], "normal": "x-detail-normal.png"}}}}
        (d / "room.json").write_text(json.dumps(told))
        (d / "x-colour.png").write_bytes(b"2")
        (d / "x-detail-normal.png").write_bytes(b"4")
        (d / "work-1.png").write_bytes(b"3")
        (d / "check.txt").write_text("x: 2 to put right\n- a\n")
        assert pack(w, "x", "abc", w / "a").name == "x-abc-check-open.zip"
        (d / "check.txt").write_text("x: holds\n\n")
        z = pack(w, "x", "abc", w / "a")
        assert z.name == "x-abc.zip" and not any("work" in n for n in zipfile.ZipFile(z).namelist())
        assert zipfile.ZipFile(w / "a" / "x-abc-skins.zip").namelist() == ["x/x-colour.png", "x/x-detail-normal.png"] and (w / "a" / "x-abc-check-open-skins.zip.sha256").exists()
        (w / "skins" / "x").mkdir(parents=True)
        (w / "skins" / "x" / "table.json").write_text(json.dumps(told["skins"]))
        assert again(z, w, w / "b").name == "x-abc-skins.zip"
        (w / "skins" / "x" / "table.json").write_text(json.dumps({"x@east": told["skins"]["x"]}))
        assert again(z, w, w / "b")
        (w / "skins" / "x" / "table.json").write_text(json.dumps({"x.east": told["skins"]["x"]}))
        assert again(z, w, w / "b")
        (w / "skins" / "x" / "table.json").write_text(json.dumps({"x": {**told["skins"]["x"], "metal": .9}}))
        assert again(z, w, w / "b") is None
        (d / "x-colour.png").unlink()
        assert skins(told, d, z, w / "c", set()) is None
        (d / "cap-1.npy").unlink()
        assert pack(w, "x", "abc", w / "a") is None
    print("baked.py: good")


if __name__ == "__main__":
    if len(sys.argv) == 1:
        proof()
    elif sys.argv[1] == "skins":
        sys.exit(again(Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4])) is None)
    else:
        from form import BELLS
        pack(BELLS, sys.argv[1], sys.argv[2], Path(sys.argv[3]))
