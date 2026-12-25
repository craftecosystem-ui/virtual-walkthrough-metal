# The rooms, to be built again

    design/bell    plan, checks, and one folder for each room
    design/hall    the crown and the last steps
    web, tools     small helpers for the preparation of models
    light.sh       runs a small program; gpu.sh runs one that needs the graphics card
    MODELS.md      every work, its author, its licence, its path

Lay the museum's code beside it as `virtual-walkthrough-metal`, with its packages installed, and the models as `MODELS.md` says.

| Variable | Meaning | Default |
|---|---|---|
| METAL | this folder | found from the script's own place |
| PY, PYTHON | Python 3 with numpy, scipy, Pillow | python |
| BLENDER | Blender 5.2 | blender |
| CHROME | full path of the browser, for the pictures only | none |

## A work from its raw file

1. `npm install` in `tools/sketch` and in `web`; the raw file at its path from `MODELS.md`.
2. Only for obj, ply and stl: `node tools/mesh_glb.mjs <raw> <out.glb> [yup | zup]`, and name the result as `source` in `web/more.json`.
3. `node --max-old-space-size=9000 --import ./web/hook.mjs web/build.mjs <work>` writes `web/pieces/<work>.glb`, `.full.glb` and `.far.glb`. It reads the turn and the size from `design/bell/works.json`, looks and exceptions from `web/more.json`, scales from `web/factor.json`; without those two the work comes out in another size or shine. Up to 9 GB of memory for the largest scans.
4. `unpack.mjs` of the room takes the prepared work apart for the pictures; `design/hall/kit.py` reads the raw files of the crown itself.

The label texts and the proposals for further works are not in this folder yet.

Order for a room: shapes, skins, export, `room-check.mjs`, bake, `room-check.mjs`. The README in its folder names the commands. The crown: `design/hall/make/room.py`, the last steps: `design/hall/make/steps.py`, afterwards `design/hall/settle.sh`.
