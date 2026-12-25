# The Fire and The Ironworks: card

Rooms `fire-hall-north`, `fire-east`, `fire-hall-south`, `fire-west`; one file, `covers` all four. Idea in `idea.md`, claims with links in `sources.md`, elevation in `sheets/elevation.svg`.

- **Metal, ground, shape, trace.** Black iron, bright only where hands and work rub it; burnt brick and trodden moulding sand; a half ring under tapering girders; scale, coal dust, filings and tools left lying.
- **Nothing gilded.** Yellow brick only in arches.

## The lamp from below: what I changed, in writing

- Old: hidden lamp `at [0, -8.9, 0]`, 2340 / 1120 / 410 W, 15 x 15 m, spread 140. It is no longer in the fire's `beams`.
- New: a bed of embers one can see (r 1.86 to 10.9, 1.78 m under the floor) and one hidden lamp close over it: `at [0, -10.3, 0]`, 15 x 15 m, spread 180, its watts reckoned by `build.py` (now 3708 / 1810 / 669 W). It is in `beams`.
- Reckoned (`reckon.py`, straight paths, a million rays): the old lamp sends 1594 / 763 / 279 W through the mouth (r 10.8 at y 0). Bed and new lamp together send exactly that, in the same colour; the bed gives about 3 % of the red. If the bed alone gave all of it, it would be a flat white floor.
- Measured against Blender (run 3, a lamp of 1000 W under a white plate): reckoned 8.48 and 7.57, measured 8.44 and 7.54. So the reckoning holds to half a percent.
- Not in it: light that comes back from the pit's lining, and the foot of the post, which hides a little of the lamp.
- For the makers of the Round and the shaft: drop the lava disc (r 10.2 at y -8.7) and the hidden lamp when this room is loaded. The pit's bed and its lining up to y -0.9 are mine. While this room is not loaded, keep the lamp.

## Works and stands

- Six stands of making at r 13.4, tops 0.92 to 1.04 m (`stands` in `room.json`). The pots in the pictures are stand-ins.
- Eight beds of machines, tops 0.12 m. Seven machines in the pictures are plain blocks of reckoned size: **no scan's true size is known**. The trip hammer is a true model of ours; if the scan is to stand there, leave out the meshes ending in `@hammer` and `@drum` and the pieces round them.
- First seen: the pit and post from the north door; the shaft of cold light across the pit from there; the furnace only from behind the shear.

## Parts that move

`motion.json` names them, `moving.js` moves them by matrix only, `sparks.js` draws 180 sparks in one draw in the vertex program. **Neither has been tried in the engine.** Parts: tail hammer and its drum of cams, bellows, lathe and flywheel, lid of the crucible hole, two line shafts. The belts themselves stand still. `embers` in `moving.js` lets the glow wander slowly.

## Known, and why it stays

- The runner lies 14 cm under open gratings: the check finds "floor not at the plan's height" there and at the benches of the eight places.
- A few mouths of fire use one whole picture (`flames`), so its metres are not true metres.
- Under two hoods the head room is less than 2.1 m; nobody walks there, they stand over hearths.

## Needed from others

1. Copper / engine: a key in `room.json` for `motion.json`, and the two small modules tried in the engine.
2. Round and shaft: the lamp and lava disc as above.
3. Outer shell: the slit at az 200 (y -4.15 to -1.55) and three small windows at az 30, 150 and 220 (y -3.5 to -2.45) are panes with a surface of their own. If the outside has nothing there, they stay as they are; the rising way must not cross them.
4. The true sizes of the seven machine scans.
