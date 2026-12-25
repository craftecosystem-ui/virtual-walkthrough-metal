# bells2: the tool for Bronze, Copper, Iron, Brass, Silver, Gold

It grew out of `bells/make` (read that README too, its traps still hold). New here: all lamps, seats of works and holders are written by the shapes' script into one `info.json`; joints are closed by the export; a room can be checked and looked at without the graphics card.

`<bell>` is the room's id in `plan.json`. Bronze is the worked example.

## Order of the steps

| | Step | Command (in `bells2/make`) | Card |
|---|---|---|---|
| 1 | Sizes and stands of the bell | `python form.py` | no |
| 2 | Works, once, pictures to 1,024 | `unpack.mjs <node tools> <web/pieces> <bells2/works> 1024 <id> ...` | no |
| 3 | Paint the skins | `python bronze_skins.py 1 wall0`, `wall1`, `cap`; `python bronze_more.py` | no |
| 4 | Build shapes, `info.json`, `room.glb`, `far.glb` | `python bronze.py web` | no |
| 5 | Count joints, needles, faces in one plane; ends with 1 when a count is not 0 | `python joints.py <bell>` | no |
| 6 | Trial room, then the room check | `python finish.py <bell> --trial`, then `room-check.mjs ../bells2/trial/rooms/<bell>` | no |
| 7 | Look, on the processor | `python look.py bronze-1.json [name of a shot]` writes `see/look-<shot>.png` | no |
| 8 | Test pictures | `bash run.sh bronze-1.json 13` | yes |
| 9 | Light and panorama | `bash run.sh bake-<bell>.json 10` | yes |
| 10 | Put the room in its place | `python finish.py <bell>` | no |
| 11 | The check on the real room | `room-check.mjs ../web/rooms/<bell>` from `virtual-walkthrough-metal` | no |

In step 6 two lines remain and are right: `light.npy is missing`, `cap-1.npy is missing`. Every other line is a fault to mend. The trial room holds empty pictures; never pack it.

`look.py` shows shape, seats of works, course of the ornament and gaps (open sky is pink). With `"lamps": 3.0` in a shot it adds the `work` lamps within 3 m of the eye, without shadows. It does **not** show true light, mirroring, shadows or true colours. Nothing may be judged finished by it.

## info.json

`Hall.finish(spots, extra, near, far, dense, skip, export, turn)` writes it to `shapes/<bell>/info.json`. Places are in the museum's metres: x east, y up, z south.

| Field | Read by | Holds |
|---|---|---|
| `centre` | scene, look | `[x, z]` of the bell. Shots count from here |
| `lamps` | scene, finish | flame points `[x, y, z]`, in Hall `H.flames`. **Not** the electric lamps |
| `lights` | scene, finish | lamps that light but are not seen themselves, one object each, see below |
| `works` | scene, finish, look | one for each work: `spot, id, x, y, z, turn`; also `size, sacred, title` for people. `y` is the seat of the work, with its holder |
| `tops` | finish | **required**: `{spot: height of the stand's top}`, also for stands without a work. Pass it in `extra` |
| `big` | finish, look | lanterns: `at`, `size`, in Hall `H.lamps`. May be empty |
| `ghosts` | scene | names of skins that throw no shadow, such as the glowing core round a lamp. May be empty |
| `moves` | finish | optional, passed on to `room.json`. Every name must be a mesh of `room.glb`, and meshes there are named by skin: a moving part needs a skin of its own. Not used by Bronze, not tried |
| `floor, lip, high, entrances, lantern` | nobody | notes for people |

The captures are **not** here: `finish.py` takes `captures` from `jobs/bake-<bell>.json`, so the place of the camera is written once.

**One lamp in `lights`** (`H.light(name, kind, at, power, colour, **more)`):

| Field | Holds |
|---|---|
| `name` | group; a job makes a group stronger or weaker by it |
| `kind` | `POINT`, `SPOT` or `AREA` |
| `at`, `to` | place, and the point it looks at |
| `power`, `colour` | watts as in Blender; three numbers |
| `size` | radius of the source (POINT, SPOT); a number or `[long, broad]` (AREA) |
| `wide`, `blend` | SPOT: whole angle in degrees; softness 0 to 1 |
| `spread` | AREA: whole angle in degrees |
| `shape` | AREA with one number as size: Blender's form, default `DISK` |
| `axis` | AREA: leave it out. The long side then lies across the way to `to`, level, as the page also reckons it. With another axis page and picture differ |
| `dark` | metal does not mirror it; it is left out of `beams` |
| `seen` | the panorama shows it; it is left out of `beams` |

`finish.py` turns this list into `beams`, times `light` and `lightColour` of the bake job. Left out: `POINT` (a lantern shows by its own glowing body), `dark`, `seen`, and groups set to 0. **Every lamp needs a body**: `lamp` (small lamp beside a work, forms `bell`, `ladle`, `disc`, `petal`; returns the light's place and the line of its stem), `arm` (the older bent arm), `bracket` / `H.toward` (lamp on the wall), `H.channel` (light strip in the floor) and `cup` (flame) make body and glow; the lamp itself is added by you, except in `H.toward`.

**Seats of works.** `works(F, tops, turns, hold)`: `hold` = metres the holder lifts the work above the stand's top. The page puts the work exactly at `stands.top`, so `finish.py` writes the lifted seat there and the turn beside it. `H.hold(spot, lines, plate=)` draws the holder in the work's own coordinates. Read `rest` and `below` in `works.json` for each work. A work with `below` gets no lift for it: its tangs go into the stand.

## Job files (`jobs/*.json`)

Always `bell`. `jobs/sky.json` (the dusk) is read first, the job overrides it.

- `web: true` builds exactly from `room.web`, the same faces as the page. Use it for every picture that is shown to anybody.
- `lowres: true` takes pictures up to 1,024: for bake and panorama only.
- `works: false` for bake and panorama.
- `shots`: `name, from [bearing, metres from the centre], high (1.62), az, pitch, fov, size, samples, exposure`; or `eye` with `at`.
- `bake: {samples, size}`; `captures: [{file, at, samples, wide, noise}]`.
- For trying: `light {name: factor}`, `lightColour {name: [r, g, b]}`, `glow {skin: factor}`, `relief {skin: factor}`, `flame`, `flameSize`, `hide []`, `without []` (neighbours), `skip []` (works). A factor in `glow` or `relief` is only in the picture, not in the page: put the final value into the skin. `light` and `lightColour` must stand in the bake job too.

## What the tool keeps from the stone museum's lessons

| Rule in `LEARNINGS-FROM-STONE.md` | Where |
|---|---|
| 3 two lists of faces, small detail in the relief | `near` and `far` in `H.finish`; `joints.py` counts faces under 5, 10, 20, 50 mm |
| 4 what depends on the place is stored | walls and crown are one picture each; stains are painted there, not asked in the shader |
| 8 few programs | no new material: colour, rough, metal, relief, glow or cut. Glow and cut cannot be one skin |
| 11 no corner in a neighbour's edge | `web.seam` cuts the edge at that corner, over all skins. Where parts were thinned apart by more than 2 mm it cannot help: give both the same division, as `H.wall` and `H.cap` |
| 12 no needles | `web.swap` turns the diagonal of thin faces after the cutting; `joints.py` counts under 1.5 mm high and over 50 mm long |
| 13 overlap by 5 cm | not automatic, see below |
| 14 nothing in one plane | `joints.py`: under 4.5 mm with the same direction. Inlay (`H.strip`) stands 5.5 mm proud with its sides sunk; do not cross two strips, break one |
| 16 light belongs to this shape | `finish.py` refuses light or panorama older than the shapes. A date, not a hash |
| 28 a broken case | `joints.py` first tests itself on a sound and a broken case |

The tool cannot keep these; look yourself: overlaps out of sight (13), hard light steps (17, 18), darkest tenth (19), readable works (20), rest and richness (25), time on the Radeon (1, 2).

## Lamps beside works

`beside` in `bronze.py` reads one line for each work from `LAMPS`: form, angle to the side (minus is the visitor's left), angle up, metres from the work, strength, colour, size. It finds the place of the foot itself, stops when there is no room or when the lamp comes nearer than 20 mm to the work, and needs `faced(s, spot)` to tell it which way the work looks. A work that fills its stand gets a lamp on the floor (`ON_FLOOR`). For another bell copy both and choose forms that belong to its metal.

`beside` also tries feet until the stem stands clear of the work's outline, seen from before the work and from the first entrance, and prints both distances. It takes the nearest it finds if none is clear: read the line.

## Rail and floor strips

- `rail(..., size=(W, H), pair=True)`: one picture for each panel, turned round in every second one, the same on both faces. Draw it so that what leaves at the left post belongs to the left post, and the same at the right: then it runs on through every post. Without `pair` the old way holds: the picture repeats inside the panel and the back face is mirrored, so a cut lattice shows double unless it is symmetrical.
- `H.strip(..., w=array, tone=array)`: width and tone may change along the strip. `tone` moves the skin across its own picture (`inlay`: 0 bright, .42 dull); keep it under .45 or it comes round to bright again.

## Traps

- Faces nobody can see behind a raised piece lie easily in one plane with the wall: leave them out, as `sheet(..., above=)` in `strikes`.

- Budgets: near 120,000, far 24,000. Rail, stands, cups and medallions cost most. Thin a fine part by taking every second row **after** the normals are made (`strikes` in `bronze.py`).
- A round disc made with `turned` or `spun` pulls its skin long: use `top(..., up=-1)` or `disc`.
- A flat piece on the wall must follow the wall's curve: 56 cm from its middle the wall is already 14 mm nearer.
- `H.wall` and `H.cap` take analytic normals; keep the same number of columns to the quarter in both.
- The crown's picture has its middle in the middle: pass `at=(width / 2, height / 2)` to `H.cap`.
- The crown is shut by `H.finish`: a lid, a hidden band behind the joint of wall and cap, and a plain boss, or your own by `H.crown = my_function`. Give `lid` the first place in `near`, `far` and `dense`; see `../CROWN.md`. `room-check.mjs` now turns red when the sky is seen through a shell; `shell_test.py` proves that on one shut and one open bell.
- Large pictures: work in bands (`bands` in `bronze_skins.py`), with `paint.Field` for clouds, or memory runs over.
