"""The step after Thread's bake: rounder balls, lamp cups, bands and cord ends in the finished mesh; light.npy and all pictures of the skins stay.

    python build.py parts                       writes the places of all parts to shapes/thread/parts.npz
    python round.py <bake.zip> <new.zip>        a kept bake; needs that file
    "round": true in job.json                   the same step on the shapes just built, to draw it without a bake
"""
import sys
import zipfile
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

import facets
from form import BELLS

MOST = 154900
AT = BELLS / "shapes/thread"
CORDS = (50, 55, 60, 65, 70)                              # corners of the threads begun and not yet laid down
STEPS = [(10, dict(earth=lambda n, i, k: n == "lamps", clayin=lambda n, i, k: n == "lamps", lampglow=lambda n, i, k: True, strand=lambda n, i, k: n == "wound" and i == 0, wax=lambda n, i, k: n == "laid" and k in CORDS)),
         (14, dict(pad=lambda n, i, k: n == "pearls"))]


def note(q):
    AT.mkdir(parents=True, exist_ok=True)
    np.savez(AT / "parts.npz", **{f"{name}|{skin}|{i}": x[0] for (name, skin), rows in q.p.items() for i, x in enumerate(rows)})


def rounded(meshes, most=MOST, say=print):
    parts = [(*k.split("|"), v) for k, v in np.load(AT / "parts.npz").items()]
    for sides, wanted in STEPS:
        for skin, test in wanted.items():
            rows = [(name, int(i), p) for name, s, i, p in parts if s == skin]
            tree, of = cKDTree(np.concatenate([p for *_, p in rows])), np.concatenate([np.full(len(p), n) for n, (*_, p) in enumerate(rows)])
            good = np.array([bool(test(name, i, len(p))) for name, i, p in rows])
            was = sum(len(m[2]) for m in meshes)
            meshes = facets.rounder(meshes, {skin}, sides, most=most, near=lambda P, I: good[of[tree.query(P)[1]]][I].sum(1) > 1, say=lambda *_: None)
            now = sum(len(m[2]) for m in meshes)
            say(f"round: {skin}, to {sides} sides: {now - was} triangles more, {now} in all", flush=True)
    return meshes


def web():
    """On the shapes that were just built, as scene.py draws them."""
    keys = dict(POSITION="P", NORMAL="N", TEXCOORD_0="T", TEXCOORD_1="L")
    z = dict(np.load(AT / "room.web"))
    names = [str(n) for n in z["names"]]
    meshes = rounded([(n, {k: z[f"{n}/{v}"] for k, v in keys.items()}, z[f"{n}/I"].astype(np.int64)) for n in names])
    np.savez(AT / "round.npz", names=names, **{f"{n}/{v}": A[k] for n, A, _ in meshes for k, v in keys.items()}, **{f"{n}/I": I for n, _, I in meshes})
    (AT / "round.npz").replace(AT / "room.web")
    f = AT / "next/room.glb"
    f.write_bytes(facets.write(facets.read(f.read_bytes())[0], meshes))


def main(bake, new):
    if Path(new).exists():
        raise SystemExit(f"{new} is there already and stays as it is")
    with zipfile.ZipFile(bake) as z, zipfile.ZipFile(new, "w") as k:
        g, meshes = facets.read(z.read("thread/room.glb"))
        was = {n: len(I) for n, _, I in meshes}
        meshes = rounded(meshes)
        for i in z.infolist():
            k.writestr(i, facets.write(g, meshes) if i.filename == "thread/room.glb" else z.read(i), compress_type=i.compress_type)
    for n, _, I in meshes:
        if len(I) != was[n]:
            print(f"{n}: {was[n]} triangles before, {len(I)} now")
    print("room.glb:", sum(was.values()), "triangles before,", sum(len(m[2]) for m in meshes), "now")


if __name__ == "__main__":
    main(*sys.argv[1:3])
