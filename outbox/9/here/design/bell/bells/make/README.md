# Tools for the bells

One bell, from shape to finished room, in this order:

1. `<bell>_wall.py` draws the ornament as vectors (`kit.py`: `Sheet` with `poly`, `line`, flowers, leaves; red = first metal, green = second metal, blue = a tone per piece; kind `"e"` = engraved line, only seen in `svg(kinds=True)`).
2. `python <bell>.py web` builds the shapes (`form.py`, `solid.py`, `common.py`), writes the fine parts to `shapes/<bell>/` and, through `web.export`, `room.glb` and `far.glb` to `shapes/<bell>/next/`.
3. `python <bell>_web.py` paints the tiled skins with `paint.py` straight into the web room's folder and keeps the table `skins/<bell>/table.json`.
4. `bash run.sh bake-<bell>.json 7` bakes `light.npy` and renders `cap-1.npy` into `next/`; with `"shots"` it also renders pictures from exactly the web files.
5. `python finish.py <bell>` moves `next/` to the web room in one go and writes `room.json`. Then `room-check.mjs`.

Measured for the Bidri Bell: shapes and export 5 s, drawing eight walls 5 min on 8 threads, painting 1 min, bake 26 s and panorama 42 s at 64 and 96 samples, about 3 min each at final quality.

While a room's files are half old and half new, an empty file `hold` lies in its web folder; the packer leaves such a room alone. Take it away when the check holds and everything fits together.

For Bidri steps 4 and 5 and the final picture run together: `bash bidri-all.sh`. How to build the room from nothing: `shapes/bidri/REBUILD.md`. Other places for the programs: `PY`, `BLENDER`, `GATE`, `SMALL`.

## Traps

- **One look only.** With `"web": true` the scene takes every material from `table.json`. Do not build a second set of materials in Blender; `skin()` in `scene.py` is the old way and knows only the Bidri Bell.
- **Give the shapes fine, thin them later.** Every part is a grid; `web.export` drops rows and columns under a tolerance in metres (`near`, `far`) and an angle between normals. Budgets are set there, not in the shapes. A part whose normals turn quickly (lobes, beads) costs most.
- **Order of a profile.** `turned` and `Outline.sweep` want the profile from the bottom to the top; if the last point lies lower than the first, the sides are turned round for you. A flat ring (all points at one height) must run from outside to inside to look up. Look at `faces seen from behind` in the check.
- **Texture coordinates are metres**, u to the right, v up, seen from the side one looks at. Tiled skins divide by `metres` = [width, height]. A `scale` in `turned` is the radius the pattern is unrolled at; without it the mean radius is taken. On parts that go from thick to thin split the profile, or the pattern is pulled long.
- **Light coordinates** (`L`, in metres too, default = the texture coordinates) must not overlap inside one chart. A picture that is mirrored or repeated needs its own `L`. `dense` = points per metre before all charts are scaled to fit; the walls get 21, what stands near the path 40.
- `only="web"`, `"far"`, `"near"`, `"fine"` keeps a part out of the other outputs.
- **Pictures are stored lowest row last** (as usual for PNG), arrays in `paint.py` lowest row first; `save` turns them. The normal picture is stretched to use its whole range and `normalScale` brings it back: never set the scale by hand.
- `paint.inlay` expects the raster of a sheet (three channels), values 0 to 255.
- **Light.** Walls of polished metal show only what they mirror. In the Bidri Bell the floor carries flat lights ("wash" in `wash.json`) that the camera does not see. They need a body in the floor. Flames and lantern: keep the glow low (`flame` 95, `lanternGlow` 9), else they burn out white.
- **Hidden lamps go into `beams`.** Every area lamp and spot made with `lamp()` in `scene.py` is unseen by the camera and by the panorama; it is written to `next/beams.json` with the bake, and `finish.py` puts the list into `room.json`. Give a lamp that must not count there `dark=True`. The heights of the stands go into `stands` in the same way, from `info.json`.
- `"lowres": true` uses pictures of at most 1,024 for bake and panorama (5.9 GB at the peak instead of 8.6); leave it out for pictures that one looks at.
- `info.json` must hold `centre, lantern, lamps, stars (may be empty), works, spots, floor, lip, high, entrances`; `finish.py` and `scene.py` read it.
- `plan.json` and `works.json` are the only places for sizes and works; `form.STAND` and `common.WORKS` read them.
- After changing shapes, bake again: the light coordinates move with every change.

## Checks without the graphics card

- `bash one.sh joints.py <bell>` counts corners on edges, needles and faces in one plane, over all skins; `web.py` closes the joints at export (both from `bells2/make`).
- `bash one.sh where.py <bell> room` (or `far`) names each fault that is left, with place, size and gap.
- `bash one.sh look4.py <bell> <height of the sun> <width> name,bearing,metres,az,pitch,fov` draws a preview with sun and shadow into `see/`. `=5` puts work 5 on its stand, `:name,5,turn,up,metres,fov` looks at it.
- `bash one.sh shell.py <bell> shut` looks for the sky through the shell of the newest export, before light exists. `open <file>` must find a gap in another file, `open hole` plants one beside a meant opening and must find it.
- `bounds.mjs <web/pieces> <node tools> <id> ...` tells how far a work's files reach below zero.
