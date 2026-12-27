# The shared tools

**The crown of a bell is shut by the tool.** `Hall.finish` closes the small opening the shell leaves at the top with a lid and hangs a plain boss under it; a hidden band behind the joint of wall and cap covers the hairlines there. It lies 3 cm behind the wall; if your wall swells outwards there, set `H.band` larger. Give `"lid"` the tolerance .002 in `near`. To hang your own, set `H.crown = my_function` before `H.finish`; it is called in place of the boss, and the lid stays. `room-check.mjs` looks at the whole shell from inside and turns red when the sky is seen through it anywhere; the run on GitHub turns red too, with its pictures kept. `shell_test.py` proves the check on one shut and one open bell.

One copy for every room, kept by the maker of the Copper Bell. It comes from `scenes/bells2/make` (the present tool: lamps are data, not code) with the tile maker written anew, because the old tiles are not in git. All paths hang on one setting, `METAL_OUT`, the working folder (default `rooms/_work`, never in git). Places and sizes come only from `design/plan.json` and `design/works.json`.

## Your room

`rooms/<room>/build.py` draws the shapes and skins, `rooms/<room>/job.json` says what is baked and drawn. `rooms/copper/` is a small whole example. `room` in the job is the folder's name and the id of the room. Import from the tools by name (`from hall import Hall`).

- Loose pieces (rivets, punched holes, small dishes) leave the middle list in `H.finish(..., middle=[...], skip_middle=("heads", "holes"))`: names that begin so stay out of `middle.glb`; paint them in the relief picture of the wall that carries them. A piece added with `only="middle"` goes into `middle.glb` alone, for what relief cannot show (a glowing rivet as one flat face) or for a copy of the wall with another skin; give it the `chart` of the piece it stands for. Hidden outer shells (`only="far"`) stay out of the middle list; `only="near"` stays in it unless named in `skip_middle`.
- `form.py` places from the plan, `solid.py`, `parts.py`, `hall.py` shapes (`Hall` is for bells), `kit.py` ornament as vectors, `paint.py` skins, `tiles.py` the common tiles (beat, forge, plan, rub, stain), `web.py` `room.glb`, `far.glb` and, with `middle=` rules, `middle.glb`.
- `build.py` must leave `shapes/<room>/info.json` (centre, lights, lamps, works, tops), `room.web` and `next/*.glb` (all from `web.export`), `skins/<room>/table.json` and the pictures of the skins (from `paint.save`). `Hall.finish` writes the info.
- `finish.py` is for bells. Any other room keeps its own `finish.py` in its folder, copying `next/` to `METAL_OUT/rooms/<room>/` and calling `web.room(...)`.
- Rings: the gates of the shaft are lined in bronze from radius 11.10 to 11.30, with a threshold to 11.36. A ring's floor may begin at 11.30, under the threshold (the plan's inner radius is 11.30 too). The raised arch stands out to 11.33: keep walls and ornament clear of it.
- Openings meant in a shell (the four slits of the Silver Bell): `finish.main("silver", ..., openings=[{"az": 0, "from": 3.42, "to": 11.25, "half": [[3.42, .5], [4.4, .29], [10.3, .29], [11.25, .5]]}, ...])`. `az` counts from the bell's own bearing in the plan, `half` is half the width in metres, one number or pairs of height and half width. The check writes them down and stays red for every other hole, for an opening that is shut, and when they take more than 5 % of the shell.
- **The sides of every skin are multiples of 16**, because the museum loads each picture in steps and its half and quarter must divide by four. `paint.save` rounds up by itself and keeps the metres; a picture you save yourself goes through `paint.whole(im)`. `room-check.mjs` does not hold with any other size.
- **`beams` writes itself.** After your `finish.py`, `beams.py` puts every lamp of `info.json` into `room.json`: all of them, there is no limit any more, so a list of "live" lamps in your `finish.py` has no effect. Metal shows only the panorama and the gleam of `beams`; a lamp missing in both leaves the walls dull. A light with `seen` stands in the panorama instead. `lamps` only says where lanterns and flames hang; the page takes no light from it, so those lamps stand in `beams` too. A light built with `dark=True` (it lights, but no metal mirrors it) gets `"gleam": false`. `lamps.txt` beside the check says how much of the light on the room's faces comes from each name. At its end, and in `check.txt`, stands how much of the light the metal misses against the drawing. Above a tenth it reads THE METAL LOSES ITS LAMPS and the run shows an error: put that right before you bake again, it needs no new bake.
- **New lamps go to the end of a list.** The shadow maps of the program name a lamp by its number in `beams`. In a list that follows a bake, keep every lamp at its number, change only its strength or cone, and write lamps that come later after the last one. Never sort such a list anew and never take a lamp out: give it no power instead.
- **Shadows on bare metal.** A gleam does not know what stands before its lamp. Name the large bare skins on which works stand in `job.json`, `"shadows": ["dishin", "bowlin"]`: `shadows.py` picks for each the up to four lamps that light it most and measures for every point how much of each lamp it sees, with the room and the works in the way. No bake is needed for it, a few minutes for each skin. A small lamp whose shadow matters most may not be among the four: `"shadowLamps": {"dishin": ["dance"]}` takes the lamps of that name first.
- Lights with `seen` show in the panoramas. A capture with `"strips": false` in `job.json` leaves them out: for walls, floors and railings, where a strip would mirror as a bright patch with straight sides.
- `arm(parts, at, reach, to, ...)`: `to` is the way the lamp leans, its foot stands on the other side. For a visitor in the middle of a bell let it lean inwards and to one side, or the pole stands in front of the work.
- `outside.py` draws what is seen under the rim of a bell: clouds, the core, the crossings and the other bells. A hidden light under a cornice of the core washes its wall (`"coreLight"` in the job, 5). `core.py` paints that wall once for all bells: cast bronze plates under riveted straps, with a thin crust of verdigris in the joints; small lamps hang on it left and right of each bell (`"coreLamps"`, 90, is the light they give; their glass looks the same at any value). `python core.py x.jpg 5 90` reckons the wall without Blender. The workflow calls it for every bell; `"without": ["clouds"]` in the job leaves parts away.
- Works: `works.py` takes the scans of your room from the release `metal-works-1` of this repository, if it is there (the archive `<room>.zip` with files `<id>.glb`; of `<room>-2.zip`, `<room>-3.zip` and so on the newest that holds a work wins; `<room>-3-draw.zip`, for drawing only, counts as 3 as well; read as data only, nothing in it is run). What is missing or cannot be read is drawn as a plain stand-in of true size; the log says which. Those lines begin with `works:`. Files known to be damaged stand in `DAMAGED` in `works.py` by their SHA-256: `full` takes the closest step of the same work instead, `out` a stand-in; a mended file has another sum and is taken by itself.

## Drawing on GitHub

Commit a changed `job.json` in your room and push `rooms/9-<name>`. The workflow has five parts, each on a machine of its own: `shapes` builds; `bake` draws light and captures (one job, or one for each when there are more than four captures; two run at a time); `join` writes the room's files, runs `count.py` and `room-check.mjs` and the trial if asked; `keep` stores the bake; `draw` makes the pictures in two jobs. If one job fails, `gh run rerun <run> --failed` repeats only that one, and the finished bakes stay. When a run bakes several rooms and one of them does not get finished, the others are kept; the unfinished one counts as not baked, and `check.txt` misses its light. In a ring, a look through one gate of the shaft that would end behind the ring's own wall on the far side counts as going out into the open: the wall of the shaft stands there, in a file of its own.

**Time.** One job of a bake may run for 200 minutes. Do not lower the samples to be quicker: if a bake needs longer, the limit is raised, not the quality lowered.

**Calm light on small metal.** `samples` in `bake` counts for the wide pieces. Metal pieces at most 64 points wide in the light picture always get 256 (another figure: `"fine"` in `bake`), because there one noisy point shows as a grey cloud. Measured on a part of the Brass Bell: with 20 samples 29 % of neighbouring points differed by more than 30 %, with 256 it was 9 %, with 1,024 still 8 %, most of it true shading. On all its metal the share fell from 21 to 10 %, on parts under a metre from 52 to 27 %; the mean light rose by 3 %, and the bake took 17 minutes instead of about 5. Rougher metal, a lower clamp and softer gleams did not help and took 5 % of the light. A room with far more small metal takes longer in proportion; the job ends after 90 minutes, so set `"fine": 128` there. Name a skin of stands or other small round parts in `"round"` in `bake`, with a number of points, and its pieces up to that width count as small too.

**Stands, plinths, cradles, cords.** Call `rounds.calm(q, back, names, dense)` just before `H.finish(...)`. It gives small round parts finer points by their size (96 points round the girth, at most 120 for each metre before the common scale) and lays the border of their light picture, with the seam of the skin, on the side that faces the wall; `back(p)` says where the wall is. Triangles stay the same. Parts that become wider than 64 points leave the pass with 256 samples, so give the job `"bake": {"samples": 256}` with it. `python rounds.py room.glb light.npy` says for every skin how far the light differs where two borders meet on one smooth surface: in the Bidri Bell of 26 December by more than half on 32 % of the pairs of the dark metal, in the Thread Bell on 55 % of the wax.

**Rounder shapes in a finished bake.** `facets.py <bake.zip> <new.zip> --mesh … --sides …` halves the edges that are seen as corners and keeps both pictures as they are, so nothing is baked anew. With the bake alone it only tells how coarse each mesh is. Give the new archive its own name; the old one stays. Stands, drums and vessels that stand upright need `--upright`: without it a tall straight side with soft end normals is drawn in like a waist, by up to 35 mm, and only a picture shows it. Thin rims, rings and tilted things go without it, in a step of their own. `waist.py <old.zip> <new.zip> <out.json>` measures afterwards how far the new corners lie inside the old surface.

**Light of its own.** `room-check.mjs` does not hold when more than 1 % of the surface has no point of its own in the light picture: such pieces are black or carry their neighbour's light. `joins/unlit.py <folder>` counts the same, also from the shapes alone; `shapes` prints it before any bake. `web.light` lays a chart from edge to edge of its own points, so that a strip one point wide has light too.

**Where a bake is kept.** `join` packs `light.npy`, the captures, `room.glb`, `far.glb`, `middle.glb`, `room.json`, `steps.json`, `motion.json` and the reports into `<room>-<commit>.zip` with its SHA-256, before any picture is drawn. When the check holds it goes to the release `metal-baked` of this repository and is never replaced; in any case it lies 14 days as the artifact `baked`, named `-check-open` when the check does not hold. No works are in it. `gh release download metal-baked --pattern '<room>-<commit>*'` fetches it. The pictures of its skins lie beside it as `<room>-<commit>-skins.zip`; both archives unpack into the same folder `<room>/`. For a bake that has none yet, the workflow `metal skins` paints them again at its commit and keeps them only if every skin is as in the bake's `room.json`: `gh workflow run metal-skins.yml -f bakes='<room>-<commit>'`, or without `-f` for the newest bake of every room.

**Only the panoramas again, under the same or another sky.** No whole bake is needed: `gh workflow run metal-panoramas.yml -f bake=<room>-<commit> -f sky=clouds-2.exr -f captures="cap-1 cap-3"` (without `captures` all of them). It builds the shapes and lamps of that bake at its own commit, stops if they are not the baked ones, draws the panoramas and keeps `<room>-<commit>-clouds-2.zip` in `metal-baked`; unpack it over the bake. The run's summary says for each panorama how much changed, looking down, level and up. Without `sky` the sky of the bake stays: `-f keep=true` keeps the result as `<room>-<commit>-panoramas.zip`, without it the two are only compared.

**White skins in panoramas.** Until this was mended, panoramas drawn in the same job as the stored light (rooms with up to four panoramas) could show skins that have both wide and narrow pieces as white plaster. The stored light and the pictures are not touched. Such a bake needs only its panoramas again. That was done for Brass aa2724c, Bidri abd9947, Market 3661932 and Field 83907fb; the Crown 460a50e came out the same as before.

The sky file lies in `metal-baked` too, with `<file>.sha256` beside it: `clouds-<name>.exr`, `.hdr` or `.npy`, linear light, twice as wide as high, laid like a capture (the middle looks north, east to the right; an `.npy` has its lowest row first). It brings its own clouds, so the modelled ones are left out. For a whole bake or for pictures with it, write `"skyFile": "clouds-2.exr"` in `job.json`.

Pictures, `check.txt`, `count.txt` and logs lie there for 3 days:

    gh run list --branch rooms/9-<name> --limit 1
    gh run download <run> --dir <folder outside git>

A new push stops your older run. A `job.json` that is the same as on `rooms/9` is left alone. An empty picture or a script that fails turns the run red; any other check that does not hold is written down but does not stop the pictures.

    {"room": "copper", "web": true, "samples": 24,
     "bake": {"samples": 16, "size": 1024},
     "captures": [{"file": "cap-1.npy", "at": [x, y, z], "samples": 12, "wide": 2048}],
     "shots": [{"name": "door", "eye": [x, y, z], "at": [x, y, z], "fov": 88}]}

A shot takes `eye` and `at`, or `eye` with `az` (0 north, 90 east) and `pitch`, or for bells `from: [bearing, metres from the middle]`. `size` 1280 by 720, `samples` 24 to 48, `seconds` 240 at most. Leave out `bake` and `captures` while only looking: much faster, and the check then says that they are missing. `"web": true` draws exactly the files of the web room.

Blender 5.2.0 comes from two public mirrors, because download.blender.org answers GitHub's machines with 403. The file is checked against `blender.sha256`, which was read from download.blender.org itself. For another version change both that file and `BLENDER_VERSION` in the workflow.

On a machine with a card: `BLENDER=<path> METAL_CARD=OPTIX ROOM=copper bash run.sh draw`.

## Light and dark, before any bake

A room can hold every check and still fail, because everything in it shines alike and the works are lost. `look.py` measures that on two pictures, `door` and `middle`. **Do this first, and bake only when it has nothing to say, or when you can say why it is wrong.**

1. Give your `job.json` two shots named `door` (standing in the door, looking in) and `middle` (from the middle to the works), add `"judge": true` at the top, and leave out `bake` and `captures`. Another shot takes part with `"judge": "door"` or `"judge": "middle"` of its own.
2. Push. Only these shots are drawn, 960 by 540, by the lamps themselves and without a bake. A picture takes about a minute, the judging three seconds, the whole run with building the shapes about eight minutes.
3. Read `look.txt` in the pictures' artifact or in the run's summary. `<shot>.look.jpg` shows the picture in grey with the works outlined.
4. Take `"judge": true` out again for the full pictures. The shots `door` and `middle` are judged there as well.

| It says | It means | What helps |
|---|---|---|
| darker than the works | share of the picture that is darker than the middle one of the works | wall, floor and furniture darker; fewer lamps, not more |
| brighter than their ground | each work against the ring round it, in steps of brightness from 0 to 100 | a dark ground behind the work, a lamp of its own |
| the largest work | the same for the one that takes most room | as above; no grey block under it |
| brightest hundredth, from there to the nearest work | where the eye goes first, and how far that is from a work | globes and lamp glass out of sight or dimmer; light on the way to the work |
| restless | share of the picture where small light stands beside small dark | fewer edges, strips and ropes that shine; calm faces between |
| hidden by | the skin that stands before a work, and how much of the work it hides | turn or open the furniture, move the eye's place at the door |

**Dark is not black.** For the door `look.txt` also gives the median brightness (aim 32 to 60 of 255) and the share of the picture under 16 (aim at most 25 %), and warns outside; nothing stops. Stone's Hall has 54 and 15 %. Light the wall, the roof and the floor broadly and softly, or give them lighter skins; **`exposure` stays 0**, in the drawing and in the museum alike; the tools refuse another figure for a room (raise the lamps by 2^exposure instead). Only the outside (body, crossings, field, sky) and a trial shot from afar with `"afar": true` keep their own. The works stay the brightest. For any picture: `python look.py dark picture.jpg`.

**A work keeps its own colour. Look before every bake.** Behind each work `look.txt` says how bright it is in the picture against the same part of it in its own file: linear, 1 is alike. **Aim at 1.2 to 1.6**, so that a work under its lamp is not dull. It warns above 1.8 (the lamps are too strong, bronze turns to white china) and under 0.6 (too little light). Metal shows what it mirrors: a dark mirrored wall can bring it under 0.6 without a fault, so look at the picture then. It comes by itself with every judged shot.

**The measure is stone's Hall,** five pictures of it from the walking museum, in `look-stone.json`. A figure on the wrong side of the Hall's own range comes under `TO LOOK AT`. Five pictures are few, so it is a hint and no law. In the Hall, too, the brightest spots are seldom the works: from the door they are the white way and the light behind the figure, and both lead to it.

Not covered: colour, sharpness, and whether the room is beautiful. Things that are only partly solid, such as pierced skins and beams of light, count as if one saw through them. Pictures from Blender are not the engine's: judge the engine's own pictures too.

    python look.py picture.jpg places.json

`places.json` holds the outlines of the works, as shares of width and height: `{"works": [{"id": "gold-1", "poly": [[0.49, 0.61], [0.51, 0.61], [0.51, 0.66]]}]}`.

## The count

`count.py <folder with room.glb> [job.json]`: T-joints, needle faces (lower than 2 mm), faces in one plane (closer than 5 mm), lists by distance, and for each shot triangles, draws and faces smaller than 4 points. It first proves itself on small broken shapes. Joints inside a wall or under a foot count too; judge by the places named.

The traps are in `scenes/bells/make/README.md`.

## Keys in room.json for what moves and what changes with distance

`web.room` writes them by itself when the file lies beside `room.json`; `room-check.mjs` checks them.

- `"middle": "middle.glb"`: the shapes of the middle step.
- `"steps": "steps.json"`: a list of `{part, at | sector: [az0, az1, r0, r1], near, middle}`. The meshes of a part end in `@<part>` and lie in `room.glb`, in the middle file and in `far.glb`; one step of each is shown.
- `"thrown": {"share": .15, "floor": 46.4}` in the table of a skin that glows: the eye and the floor get its light whole, every other surface and the panoramas only that share, so that many coloured lights do not tint a room. `floor` is the height of the floor in the house. A skin without the key shines as ever.
- `"motion": "motion.json"`: `parts`, `sparks`, `embers` (the skin that breathes). A part is `{part, kind, at, axis, period}`: `turn` goes round without end, a slow one is only a long `period`; `swing` has `angle` and `ease`; `stretch` has `low` and `ease` (`sway`, `lift and fall`, and for a ladle `pour`, with the falling metal as `stream` of the same period). `part` is the end of the mesh's name after `@`, or the whole name. A part that blows by `lift and fall` may carry `"coals": {"part", "low", "high"}`: the meshes of that part glow so many times their own light, brightest as the board falls. A spark entry may carry `"during": [period, from, to]`: seconds, and two parts of that period between which its sparks fly, as with the pour; without it they always fly. A bell gives it along: `H.finish(..., dict(tops=tops, motion={"parts": [...]}), ...)`; any other room writes the file itself.
- `"moves": {"<mesh>": "tremble"}`: the mesh trembles like hanging drops, from its highest point down, more when somebody walks by.
- `"blocked": [{"what", "floor", "high", "poly": [[x, z], ...]}]`: outlines on the floor where a bench, forge, hood or heap stands and nobody walks, `high` in metres. The check leaves floor and headroom out inside them and says which share of the floor they take. It turns red when they take more than 15 %, when one touches a landing or a door, comes nearer than 0.45 m to the walk (`routes` in plan.json), stands where one looks at a stand or a place of work from, or holds something in less than a quarter of its places. The engine keeps visitors out of the same outlines (`keys/blocked.ts`).
- `"planted"`: outlines of the same form for what grows on the floor, grain or reeds. They may take any share of it. The check leaves floor height, headroom and looks out inside them. It turns red when a bed comes nearer than 0.75 m to the walk, to the way from the walk to a work or to the place one looks from (so each stays 1.5 m wide for a wheelchair), when something grows in less than a fifth of the outlines, or when there is no ground under them. The engine keeps visitors out by the outline itself, with `inside`; round posts (`discsOf`) would be thousands.
- In `stands`: `scale`, `pose` (3x3, rows first, a turn that sets the work upright) and `shift` (metres), in this order: scale, `pose`, `shift`, turn about y, place on the stand. In the makers' code both stand in the entry of `works` in `info.json`.
- A skin with `"blend": "add"` is added to the picture and writes no depth.
- `"detail": {"metres": [1.1, 1.1], "normal", "rough", "normalScale"}` in the skin of a floor: a second, small picture for what is near the eye. Both pictures are packed with the skins and `room-check.mjs` asks for them; the engine does not show them yet.

## Trial of what moves

A `"trial"` in `job.json` shows the finished room in Chrome on GitHub (`trial/page.js`, plain three.js, light and pictures simple) with the modules in `keys/`, the very files the museum's engine uses: `steps.ts`, `motion.ts`, `sparks.ts`, `tremble.ts`, `pose.ts`, `warm.ts`; `keys/tests` proves them one by one. A maker's own `steps.js`, `moving.js`, `sparks.js` or `tremble.glsl` is no longer used. `{"shots": [{"name", "eye", "at", "to", "fov", "frames", "gap"}]}`; instead of `eye` and `at` also `"part"` or `"sparks"` with a name from motion.json and `from`, `aside`, `high`, or `"work"` with the number of a stand and `from`. The results lie in the artifact `checks`, folder `trial`: a sheet of eight moments and a small film for each view; `trial.txt` tells what does not load, move or change. It is a trial of those files, not of the museum.

Works come from the releases named in `WORKS_RELEASE`, one after the other; the newer edition of an archive wins. A file may carry the catalogue's `id` or its `model`.
