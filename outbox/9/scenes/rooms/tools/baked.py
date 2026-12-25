"""Packs the bake of a room: python baked.py <room> <commit> <folder>. Only files of our own room, chosen by name; works never lie among them.
`<room>-<commit>.zip` when the check holds, `<room>-<commit>-check-open.zip` when it does not, each with its SHA-256 beside it."""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

NAMES = {"light.npy", "room.glb", "far.glb", "middle.glb", "room.json", "steps.json", "motion.json", "check.txt"}


def pack(work, me, commit, to):
    d, o = work / "rooms" / me, work / "out" / me
    files = {p.name: p for p in d.glob("*") if p.name in NAMES or re.fullmatch(r"cap-[\w-]+\.npy", p.name)}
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
    s = hashlib.sha256(z.read_bytes()).hexdigest()
    (to / f"{z.name}.sha256").write_text(f"{s}  {z.name}\n", encoding="utf-8", newline="\n")
    print(f"{me}: {z.name}, {z.stat().st_size / 1e6:.1f} MB, sha256 {s}, {len(files)} files")
    return z


def proof():
    import tempfile
    with tempfile.TemporaryDirectory() as t:
        w = Path(t)
        d = w / "rooms" / "x"
        d.mkdir(parents=True)
        for n in ("light.npy", "room.glb", "cap-1.npy", "work-123.glb"):
            (d / n).write_bytes(b"1")
        (d / "room.json").write_text('{"captures": [{"file": "cap-1.npy"}]}')
        (d / "check.txt").write_text("x: 2 to put right\n- a\n")
        assert pack(w, "x", "abc", w / "a").name == "x-abc-check-open.zip"
        (d / "check.txt").write_text("x: holds\n\n")
        z = pack(w, "x", "abc", w / "a")
        assert z.name == "x-abc.zip" and not any("work" in n for n in zipfile.ZipFile(z).namelist())
        (d / "cap-1.npy").unlink()
        assert pack(w, "x", "abc", w / "a") is None
    print("baked.py: good")


if __name__ == "__main__":
    if len(sys.argv) == 1:
        proof()
    else:
        from form import BELLS
        pack(BELLS, sys.argv[1], sys.argv[2], Path(sys.argv[3]))
