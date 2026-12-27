# Card of Sky

State on 27 December 2026. The bake is `sky-7b4d315.zip` in the release `metal-baked` (SHA-256 105605c4411c4273b78fe02931cd6f57453c13851a44fade32797270087f77a8), its skins are `sky-7b4d315-skins.zip` (c2fbde6fe1269272a28c7052d22170654fbff3e01d341cdeb2745408d1508fbe). The two belong together. The older bakes `sky-8f84b51` and `sky-2bba301` are out of date.

**All 26 stands are built and all 27 works have their place.** The lamps of the works were corrected after the bake: use `beams-7b4d315.json` in place of `beams` in `room.json`.

**Idea.** Iron that fell from the sky. The walls are imagined as a cut and etched pallasite, the vault as the same iron, plain. In the east the wall opens into a window of olivine, lit from behind like a slice held against a lamp. In the west hangs a steel plate pierced where the bright stars stand; its lamp lays them on the floor, so that one walks in Orion.

| | |
|---|---|
| Metal, ground, shape | Etched meteoritic iron, dark steel, olivine in honey, green and amber; a ring round the shaft, the outer wall leans over into the vault |
| The window | East, from bearing 126 to 163 degrees, from the floor to the vault; stones from the size of a hand to two metres |
| Stands | 26 blocks of the same iron, each as high as its work needs; one carries two works |
| Triangles | near 100,368; no lists for middle and far, they are asked of the bells only |
| Meshes | 66 |
| Seen from the door | 10,211 triangles, 45 draws; the heaviest view 53,354 and 40 |
| Lights | 210 in `beams-7b4d315.json`, 59 of them without gleam |
| Light picture | 2048 x 2048; one point is 4.0 cm in the middle, 4.4 cm for the coarsest tenth |
| Room check | holds, with light and seven panoramas; no surface without its own light |
| Door | median brightness 43, 9 % of the picture under 16 |
| Weight | shapes, light and panoramas 82.8 MB, skins 44.7 MB, as they lie in the release, not yet packed for the web |
| Time on the graphics card | not timed yet |

## The works, against their own files

1 is as bright as the work's own file, linear, seen from near in the bake. The next column says how much stronger the corrected lamps are. The last one is measured in a drawing of the room with the corrected lamps. Imilac was drawn at 1.49.

| Stand | Work | In the bake | Lamps, times | Drawn |
|---|---|---:|---:|---:|
| sky-east-1 | Sextant for the pocket (45cf60e5) | not measured | 1.80 | 0.49 before the lamps were raised, so 0.9 reckoned |
| sky-east-2 | Magdeburg hemispheres (d15e8aac) | 0.37 | 3.60 | 1.12 |
| sky-east-3 | Pyrometer, to measure how metal expands (526ba97f) | 0.80 | 1.62 | 0.98 |
| sky-east-4 | Compound microscope (0be9c38a) | 0.74 | 1.76 | 1.18 |
| sky-east-5 | Inclinometer (1cd8e324) | 0.47 | 2.50 | 1.14 |
| sky-east-6 | Instrument with two circles (47a8a79e) | 0.68 | 1.91 | 1.27 |
| sky-east-7 | Telescope of an army, with three draw tubes (bf69eb00) | 0.68 | 1.91 | 1.14 |
| sky-east-8 | Model of the planet Saturn (ec93d69f) | 1.30 | 1.00 | as in the bake |
| sky-east-9 | Telescope with changing power (acefc3a7) | 1.02 | 1.27 | 1.30 |
| sky-east-10 | Armillary sphere with a hidden clock (41e23659) | 1.12 | 1.16 | 1.25 |
| sky-east-11 | Telescope for finding comets (51fbdc98) | 1.02 | 1.50 | 1.40 |
| sky-east-12 | Iron meteorite from Morasko (37fd0d10) | not measured | 2.60 | 0.55 before the last raise, so 1.1 reckoned |
| sky-west-1 | Folding sundial with a pope's portrait (c8c5919f) | not measured | 1.00 | not drawn |
| sky-west-2 | Compass for calculating (4c5a3594) | 1.43 | 0.70 | 1.37 |
| sky-west-2 | Graphometer (7ecf05ed) | 0.43 | 0.70 and one of its own | 0.97 |
| sky-west-3 | Table clock of Wolfgang Prenner (c5d25a49) | 0.56 | 2.32 | 0.98 |
| sky-west-4 | Pedometer (06da2877) | 0.61 | 2.13 | 1.09 |
| sky-west-5 | Pocket watch for the blind (73481300) | 0.66 | 1.97 | 1.21 |
| sky-west-6 | Pocket watch of John Arnold and Son (943e853d) | 0.62 | 2.10 | 0.80 |
| sky-west-7 | Clock for a journey by carriage (b955b057) | 1.12 | 1.16 | 1.25 |
| sky-west-8 | Table clock from Gdańsk (b607847a) | 0.54 | 2.41 | 0.91 |
| sky-west-9 | Wind gauge (anemometer) (677d8dac) | 0.53 | 3.00 | 0.86 |
| sky-west-10 | Hemispherical Sundial (b7cc6215) | 0.83 | 2.00 | 1.64 |
| sky-west-11 | Clock on lion’s paws (12875262) | 0.70 | 1.86 | 1.08 |
| sky-west-12 | Sundial that tells the minutes (98b148ff) | not measured | 1.00 | not drawn |
| sky-herald-north | Hatch, Crew, Apollo 11 (2ca7ae8b) | 0.90 | 1.44 | 1.23 |
| sky-herald-south | Imilac meteorite (ef00e052) | not measured | 1.30 | not drawn |

## For the engine

- **Exposure:** 0. No sky file is needed; the room is closed.
- **Lamps:** `beams-7b4d315.json` holds 210: the 209 of the bake in their order, 44 of them with another power, and at the end one narrow lamp for the graphometer alone.
- **Stands:** `stands` in `room.json` gives height and turn of all 26. `sky-west-2` has a `second` work; `sky-west-4` has a `pose`, three rows of a turning matrix, which lays the pedometer level on its four pins.
- **Panoramas:** seven, at the places given in `captures`; 3 stands before the window.
- **Lamps with `gleam: false`** light, but metal does not mirror them. They stand before the window and the olivine.
- **The olivine shines by itself** (`glow`, `glowColour` up to 4.0).
- **The stairs' landing** is not part of the room. A plain stand-in was drawn and baked for the light in the door; it is not handed over.

## Weakest now

1. One soft orange patch lies on the floor at the foot of the window's honey stones, a smaller one beside it. It is in the baked light.
2. In the view to the west the works are not the brightest thing. From ten metres they are a few points wide, and the sundial of dark bronze stays darker than the wall behind it (17 on 23), though from near it has 1.64 times the light of its file. Lamps do not cure this.
3. On the rounded edges and the holders of the blocks the light still jumps where two pieces of the light picture meet: over 1.3 times on 16.6 m, over twice on 5.2 m, all stands together. 540 of these 584 borders are under 10 cm, but the other 44 make 10.8 m of the length. Eight of the 44 fall into the near pictures that were searched for them; none shows as a seam. On walls, floors, vaults and the faces of the blocks the light is calm.

## Pictures

`pictures/`, all from this bake and with the lamps of the bake, not the corrected ones: door, window, far, across, west, and from near sphere, saturn, hatch, comet, refractor, sundial, n-west2 (compass and graphometer), n-west4 (pedometer), n-east5 (inclinometer). `sky-walls.svg`: the east wall unrolled.
