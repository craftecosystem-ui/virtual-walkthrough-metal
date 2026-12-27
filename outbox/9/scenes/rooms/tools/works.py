import contextlib
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import zipfile
from pathlib import Path, PurePosixPath

from form import BELLS, TOOLS

try:
    from form import LISTED
except ImportError:                                     # the form.py of an older bake whose panoramas are drawn again
    from form import WORKS
    LISTED = {r: list(v.values()) for r, v in WORKS.items()}

MOST = 80 * 2 ** 20
DAMAGED = {
    "98da94ca531a7dc40534886150c5fa7235ecf9d0286479bd407ce252bf76fdf8": "full",
    "0a2e1112c7dcfd85195a44b654f56ec50326f843fc549156b799e59d14d18c33": "out",
}


def wanted(room):
    """Both names of each work, the short one of the catalogue and the one of its file, and the short one it is kept under."""
    return {n: w["id"] for w in LISTED.get(room, []) for n in (w["id"], w.get("model")) if n}


def pick(name, ids):
    f = PurePosixPath(name.replace("\\", "/"))
    if f.is_absolute() or ".." in f.parts or ":" in name or f.suffix != ".glb":
        return None
    i = f.name[:-4]                                       # a name may hold points itself, as pit-1987.33.1
    if i in ids:
        return ids[i], "near"
    return (ids[i[:-5]], "full") if i.endswith(".full") and i[:-5] in ids else None


def edition(f):
    """copper.zip, copper-2.zip, silver-4a-draw.zip (a part, for drawing only): the later one first, and of the same number the proven one."""
    m = re.search(r"-(\d+)([a-z]?)(-draw)?$", f.name.split(".")[0])
    return (int(m[1]), m[2], not m[3]) if m else (1, "", True)


def files(f):
    if zipfile.is_zipfile(f):
        with zipfile.ZipFile(f) as z:
            for q in z.infolist():
                yield q.filename, q.file_size, lambda: z.read(q)
    elif f.suffix != ".glb" and tarfile.is_tarfile(f):
        with tarfile.open(f) as z:
            for q in z:
                if q.isfile():
                    yield q.name, q.size, lambda: z.extractfile(q).read()
    else:
        yield f.name, f.stat().st_size, f.read_bytes


def gather(folder, ids, to, damaged=DAMAGED):
    seen, off = {}, set()
    for f in sorted((f for f in folder.rglob("*") if f.is_file() and not f.is_symlink()), key=lambda f: (edition(f), f.name), reverse=True):
        full, here = {}, set()
        for name, size, read in files(f):
            i, step = pick(name, ids) or (None, None)
            if not i or i in seen or i in off:
                continue
            if size > MOST:
                print("works:", name, "is larger than", MOST, "bytes, left out")
                continue
            data = read()
            if step == "full":
                (to / f"{i}.full").write_bytes(data)
                full[i] = name
                continue
            here.add(i)
            why = damaged.get(hashlib.sha256(data).hexdigest())
            if why is None:
                (to / f"{i}.glb").write_bytes(data)
                seen[i] = name
            else:
                print("works:", name, "is damaged,", "its closest step instead" if why == "full" else "a stand-in until a mended file comes")
                if why != "full":
                    off.add(i)
        for i in here - set(seen) - off:
            if i in full:
                (to / f"{i}.full").replace(to / f"{i}.glb")
                seen[i] = full[i]
            else:
                off.add(i)
    return seen


def main(folder, rooms):
    ids = {n: i for r in rooms for n, i in wanted(r).items()}
    with tempfile.TemporaryDirectory() as t:
        seen = gather(Path(folder), ids, Path(t))
        good = 0
        for i in sorted(seen):
            out = BELLS / "works" / i
            r = subprocess.run(["node", str(TOOLS / "unpack.mjs"), str(Path(t) / f"{i}.glb"), str(out)], capture_output=True, text=True, timeout=120, env={k: v for k, v in os.environ.items() if k not in ("GH_TOKEN", "GITHUB_TOKEN")})
            if r.returncode:
                shutil.rmtree(out, ignore_errors=True)
                print("works:", i, "could not be read, a stand-in instead:", (r.stderr.strip().splitlines() or ["no reason given"])[-1][:200])
            else:
                good += 1
    print(f"works: {good} real of {len(set(ids.values()))}, stand-ins for {', '.join(sorted(i for i in set(ids.values()) if not (BELLS / 'works' / i / 'info.json').exists())) or 'none'}")


def proof():
    LISTED["proof"] = [{"id": "00263509", "model": "00263509ab", "spot": 3}, {"id": "88b3bd9c", "model": None, "spot": 3}]
    if wanted("proof") != {"00263509": "00263509", "00263509ab": "00263509", "88b3bd9c": "88b3bd9c"}:
        raise SystemExit("of several works at one spot not all are asked for")
    del LISTED["proof"]
    ids = {i: i for i in ("00263509", "88b3bd9c", "55a10e60")} | {"si-c7c58ff8": "si-c7c58", "si-c7c58": "si-c7c58", "pit-1987.33.1": "pit-1987.33.1"}
    bad = ["../00263509.glb", "/etc/00263509.glb", "C:/x/00263509.glb", "a\\..\\00263509.glb", "00263509.glb.sh", "00263509.far.glb", "other.glb", "pit-1987.33.19.glb", "pit-1987.33.1.far.glb"]
    if any(pick(b, ids) for b in bad) or pick("near/00263509.glb", ids) != ("00263509", "near") or pick("works/si-c7c58ff8.full.glb", ids) != ("si-c7c58", "full") or pick("works/pit-1987.33.1.glb", ids) != ("pit-1987.33.1", "near"):
        raise SystemExit("the works are not picked safely")
    sums = {hashlib.sha256(b"torn foot").hexdigest(): "full", hashlib.sha256(b"torn column").hexdigest(): "out"}

    def pack(at, **files):
        with zipfile.ZipFile(at, "w") as z:
            for k, v in files.items():
                z.writestr(k.replace("_", "works/", 1) + ".glb", v)

    def got(box, to):
        to.mkdir()
        with contextlib.redirect_stdout(io.StringIO()):
            seen = gather(box, ids, to, sums)
        return {i: (to / f"{i}.glb").read_bytes() for i in seen}

    with tempfile.TemporaryDirectory() as t:
        t = Path(t)
        (t / "box").mkdir()
        old = {"_00263509": b"old", "_88b3bd9c": b"torn foot", "_88b3bd9c.full": b"sound", "_55a10e60": b"torn column", "_55a10e60.full": b"whole"}
        pack(t / "box/copper.zip", **old)
        first = got(t / "box", t / "a")
        pack(t / "box/copper-2.zip", **{"_88b3bd9c": b"mended foot", "_55a10e60": b"mended column"})
        pack(t / "box/copper-10.zip", **{"_00263509": b"newest"})
        then = got(t / "box", t / "b")
        pack(t / "box/copper-11a-draw.zip", **{"_00263509": b"drawing"})
        pack(t / "box/copper-11b-draw.zip", **{"_88b3bd9c": b"drawing"})
        pack(t / "box/copper-10-draw.zip", **{"_00263509": b"older drawing", "_55a10e60": b"drawing"})
        draw = got(t / "box", t / "c")
    if draw != {"00263509": b"drawing", "88b3bd9c": b"drawing", "55a10e60": b"drawing"}:
        raise SystemExit(f"the archives for drawing are not taken in their order: {draw}")
    if first != {"00263509": b"old", "88b3bd9c": b"sound"} or then != {"00263509": b"newest", "88b3bd9c": b"mended foot", "55a10e60": b"mended column"}:
        raise SystemExit(f"the works are not taken from the right archive: {first} {then}")


if __name__ == "__main__":
    proof()
    if len(sys.argv) > 2:
        main(sys.argv[1], sys.argv[2:])
