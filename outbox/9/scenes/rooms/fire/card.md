# The Fire and The Ironworks: card

Rooms `fire-hall-north`, `fire-east`, `fire-hall-south`, `fire-west`; one file, `covers` all four. Idea in `idea.md`, claims with links in `sources.md`, elevation in `sheets/elevation.svg`.

- **Metal, ground, shape, trace.** Black iron, bright only where hands and work rub it; burnt brick and trodden moulding sand; a half ring under tapering girders; scale, coal dust, filings and tools left lying.
- **Nothing gilded.** Yellow brick only in arches.

## The lamp from below: what I changed, in writing

- Old: hidden lamp `at [0, -8.9, 0]`, 2340 / 1120 / 410 W, 15 x 15 m, spread 140. It is no longer in the fire's `beams`.
- New: a bed of embers one can see (r 1.86 to 10.9, 1.78 m under the floor) and one hidden lamp close over it: `at [0, -10.3, 0]`, 15 x 15 m, spread 180, its watts reckoned by `build.py` (now 3708 / 1798 / 669 W). It is in `beams`.
- Reckoned (`reckon.py`, straight paths, a million rays): the old lamp sends 1594 / 763 / 279 W through the mouth (r 10.8 at y 0). Bed and new lamp together send exactly that, in the same colour; the bed gives about 2.4 % of the red. If the bed alone gave all of it, it would be a flat white floor.
- Checked in Blender (run 3): only the formula for one area lamp under a white plate, at two spreads: reckoned 8.48 and 7.57, measured 8.44 and 7.54. **Old against new at the mouth is reckoned, not measured.** The new lamp lies deep in a brick pit and more than half of its light meets the lining, so what comes back from there makes the Round somewhat brighter than reckoned. The foot of the post hides a little of it.
- **For the makers of the Round and the shaft, exactly:** keep baking with the old lamp of `design/ROOMS.md` and keep it in your `beams`; change nothing in your light. Only the disc of lava one sees (r 10.2 at y -8.7) goes away when the fire is loaded; the pit's bed and its lining up to y -0.9 are mine. If the three are ever baked together as one, use my lamp instead of the old one, never both: `{ "at": [0, -10.3, 0], "to": [0, 0, 0], "power": [3708, 1798, 669], "size": [15, 15], "spread": 180 }`.
- With the gong docked (its rim reaches y -10.3) the two lamps are not alike; that state was not reckoned.

## Works and stands

- Six stands of making at r 13.4, tops 0.92 to 1.04 m (`stands` in `room.json`). The pots in the pictures are stand-ins.
- Eight beds of machines, tops 0.12 m, with eight models of ours. The trip hammer moves; the other seven (`cast.py`) stand still. They follow how such machines are built and are **not copies** of the seven scans in the plan, so a label must not name a maker or a works. When a scan and its true size come, leave out that machine: take its line out of `FORM` in `cast.py`; for the trip hammer the meshes ending in `@hammer` and `@drum` and the pieces round them.
- The seven take 38,668 triangles of the near list. They stand in for works, so they should count as works; with them in the room's own sum the room is over its budget of 228 thousand.
- Thirteen oil lamps on the piers and eight open fires light the walls; three small high windows and the slit give the cold light.
- First seen: the pit and post from the north door; the shaft of cold light across the pit from there; the furnace only from behind the shear.

## Parts that move

`motion.json` names them, `moving.js` moves them by matrix only, `sparks.js` draws 180 sparks in one draw in the vertex program. **Neither has been tried in the engine.** Parts: tail hammer and its drum of cams, bellows, lathe and flywheel, lid of the crucible hole, two line shafts. The belts themselves stand still. `embers` in `moving.js` lets the glow wander slowly.

## Numbers

| What | Value | How known |
|---|---|---|
| Triangles, near list | 221 thousand (budget 228) | counted by the build |
| Triangles, middle list | 102 thousand | counted by the build |
| Triangles, far list | 18 thousand (budget 24) | counted |
| In view, before anything is left out behind walls | 54 thousand (shaft), 67 (west), 94 (east), all near list, run 5; 147 from the north door, run 2 | `count.py` |
| Draws in view | 40 to 45, of 61 meshes in run 5 | counted; more than I like, about half of the 61 are moving parts or small skins |
| Light picture | 2048, one third used, 5.3 cm a point near by | `room-check`, run 5 |
| Darkest tenth of the picture | brightness 15 of 255 (shaft), 10 (west), 14 (east), 9 (mouth); 5 to 9 % of the points lie under 8 | measured in the pictures of run 4, before the pier lamps |
| Black places | 3.4 % of the looks, nearly all under one brick hood; that hood has its own light since | run 5; the mend is not measured |
| Needle faces | 10 | `count.py` |
| T-joints | 1138, mostly inside timber joints and behind the string course | `count.py`; the places named were not looked at one by one |
| Same plane, under 5 mm | 1103 pairs, mostly the two sides of thin silver and copper ware; also brick behind the string course | `count.py`; same remark |
| Time on the Radeon | not timed yet | |
| Megabytes before the door | not measured; the skins are PNG and not yet packed | |

Materials: 33 skins, 61 meshes in run 5 (a moving part has its own mesh); two skins were added since. Mirrors: stored panoramas only, four of them (az 90, 270, 0, 180), no real mirror. Seen from: the two landings and their ways, and from above through the pit's mouth, from the Round and the shaft.

## Room-check, run 5: 11 open

- Four skins of small turned parts pulled more than 2 to 1 (`ironpipe@drum`, `leather@bellows`, `steel@lathe`, `wood@lathe`), two of them not in metres: discs and cones, small. To be mended.
- `flames`, both the same: one whole picture for each mouth, on purpose.
- Floor not at the plan's height on 4.0 %: runner under its gratings, benches.
- Head room under 2.1 m on 0.9 %: see below.
- Black places on 3.4 %: the brick hood over the melting holes.

`light.npy` of run 5 was made before the pier lamps and the hood's light: **it must be baked again.**

## Pictures

The names are those of the shots in `job.json`; the run keeps them for three days. Looked at in run 4: shaft, east, west, brick-near, embers-near, mouth, hammer, lathe. They are not in git.

## Rounds

Four drawings in Blender were looked at (runs 1 to 4). Run 5 baked the light and four panoramas, then was cancelled while drawing. **The sixth state has not been drawn**: lamps at the piers, tongues of flame between the pots, yellower embers, riveted lining over the pit, light under the hood. The colours of the embers and of the lining were looked at only as flat pictures.

## The three weakest things

1. Seven of eight machines are plain blocks until the scans stand there, and nobody knows the scans' size.
2. Nothing that moves has been seen moving, and the shimmer of hot air is not built at all.
3. The last state is not drawn, and the wood and clay of the places of work still look more like a model than like used things.

## Known, and why it stays

- `beams` holds every hidden lamp, also those behind the panes and before the fires: the panes and flames one sees are far weaker than the lamps that stand for them. Lanterns, bench and pier lamps are in `lamps`.
- The window at az 220 clears the rising way by 8 cm if that way's vault is 3.6 m high, which I assumed. If it is higher, the window moves to az 210.
- The runner lies 14 cm under open gratings: the check finds "floor not at the plan's height" there and at the benches of the eight places.
- A few mouths of fire use one whole picture (`flames`), so its metres are not true metres.
- `flames`, `licks` and some small turned parts (`@drum`, `@lathe`, `@bellows`) have pictures pulled more than 2 to 1; the pieces are small.
- Head room under 2.1 m on 0.9 % of the walk, for instance over the big bellows of "strike" (az 16, r 20.7), whose cross beam lies at 1.8 m. The places of work are not walked through.

## Needed from others

1. Engine: `licks` (tongues of flame) carries `blend: "add"` in its skin: add it to the picture and do not write its depth. Our pictures can only cut out (`cut` 0.5), so there the tongues are a fine grain.
1. Copper / engine: a key in `room.json` for `motion.json`, and the two small modules tried in the engine.
2. Round and shaft: the lava disc as above; their lamp stays.
3. Outer shell: the slit at az 200 (y -4.15 to -1.55) and three small windows at az 30, 150 and 220 (y -3.5 to -2.45) are panes with a surface of their own. If the outside has nothing there, they stay as they are; the rising way must not cross them.
4. If the scans are still wanted: files and true sizes of the seven machines (asked in issue 9).
