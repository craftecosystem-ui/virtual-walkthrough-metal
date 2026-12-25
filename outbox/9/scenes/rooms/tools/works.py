import json
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
import zipfile
from pathlib import Path, PurePosixPath

from form import BELLS, TOOLS, WORKS

MOST = 80 * 2 ** 20


def wanted(room):
    return {w["id"] for w in WORKS.get(room, {}).values()}


def pick(name, ids):
    f = PurePosixPath(name.replace("\\", "/"))
    if f.is_absolute() or ".." in f.parts or ":" in name:
        return None
    return f.name[:-4] if f.name.endswith(".glb") and f.name[:-4] in ids else None


def gather(folder, ids, to):
    seen = set()

    def keep(name, size, read):
        i = pick(name, ids)
        if not i or i in seen:
            return
        if size > MOST:
            print("works:", i, "is larger than", MOST, "bytes, left out")
            return
        (to / f"{i}.glb").write_bytes(read())
        seen.add(i)

    for f in sorted(folder.rglob("*")):
        if not f.is_file() or f.is_symlink():
            continue
        if zipfile.is_zipfile(f):
            with zipfile.ZipFile(f) as z:
                for q in z.infolist():
                    keep(q.filename, q.file_size, lambda: z.read(q))
        elif f.suffix != ".glb" and tarfile.is_tarfile(f):
            with tarfile.open(f) as z:
                for q in z:
                    if q.isfile():
                        keep(q.name, q.size, lambda: z.extractfile(q).read())
        else:
            keep(f.name, f.stat().st_size, f.read_bytes)
    return seen


def main(folder, rooms):
    ids = set().union(*(wanted(r) for r in rooms))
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
    print(f"works: {good} real of {len(ids)}, stand-ins for {', '.join(sorted(i for i in ids if not (BELLS / 'works' / i / 'info.json').exists())) or 'none'}")


def proof():
    ids = {"00263509"}
    bad = ["../00263509.glb", "/etc/00263509.glb", "C:/x/00263509.glb", "a\\..\\00263509.glb", "00263509.glb.sh", "other.glb"]
    if any(pick(b, ids) for b in bad) or pick("near/00263509.glb", ids) != "00263509":
        raise SystemExit("the works are not picked safely")


if __name__ == "__main__":
    proof()
    if len(sys.argv) > 2:
        main(sys.argv[1], sys.argv[2:])
