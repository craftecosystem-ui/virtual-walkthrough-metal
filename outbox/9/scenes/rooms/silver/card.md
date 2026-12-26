# Card of the Silver Bell

State on 27 December 2026. The bake is `silver-d561fb5.zip` in the release `metal-baked` (SHA-256 da3627e148c0d20b2cb8cf25265851a46862467b2118c8cf113fcfac2e512005), its skins are `silver-d561fb5-skins.zip` (99559924511ea2ba529af6c57e483f54e3c36271a65981156c579e5414a6d434). The two belong together; the older bakes `silver-7a00c0e` and `silver-0c19645` are out of date. The lamps were corrected after the bake: use `beams-d561fb5.json` in place of `beams` in `room.json`.

| | |
|---|---|
| Metal, ground, shape | Silver, half bright and half tarnished blue; dark chased walls with goats and griffins; the bell is open by four slits and a gap over the railing |
| Furniture | The full moon hanging over the table fountain; three great hammered discs as moons, with small shelves for the works; two blue discs with the phases of the moon, now with shelves too |
| Places | Ten works, silver-1 to silver-10, five of them with an enlargement; silver-11 has its shelf and waits for its work |
| Triangles | near 119,431 of 120,000; middle step 41,268; far 23,554 |
| Meshes | 26 near |
| Seen from the door | 85,780 triangles, 25 draws |
| Lights | 66 in `beams-d561fb5.json`, 8 of them without gleam |
| Light picture | 2048 x 2048; one point is 2.4 cm in the middle, 5.6 cm for the coarsest tenth |
| Room check | holds, with light and seven panoramas; no surface without its own light |
| Door | median brightness 45, 4 % of the picture under 16 |
| Blocked | five outlines, 3.1 % of the floor |
| Weight | shapes, light and panoramas 82.0 MB, skins 216.3 MB, as they lie in the release, not yet packed for the web |
| Time on the graphics card | not timed yet |

## The works, against their own files

Measured in the finished pictures from near, or from the middle for the fountain's side, with the lamps of the bake. Horn, tureen and goblet have more light in the corrected list, see below.

| Stand | Work | True size | Enlarged |
|---|---|---:|---:|
| silver-1 | Table fountain | 1.06 | 0.98 (3.5 times) |
| silver-2 | Plate with a winged griffin | 1.02 | |
| silver-3 | Rhyton | 0.69 | 0.53 (2.2 times) |
| silver-4 | Vase | 0.97 | 0.66 (3 times) |
| silver-5 | Woman and water buffalo rhyton | 0.60 | 0.66 (2.5 times) |
| silver-6 | Dish with King Hormizd | 0.99 | |
| silver-7 | Covered tureen | 0.73 | |
| silver-8 | Beaker | 1.25 | 0.67 (3.2 times) |
| silver-9 | Mug (390cf67a) | 0.71 | |
| silver-10 | Goblet with a lid (ae959a02) | 0.77 | |
| silver-11 | waits for the bottle 8181fe0d, 7.4 cm high | | |

Polished metal mirrors the dark blue of the room; from half of its file upwards it holds as long as its ornament can be read, and it can. An enlargement is not a work: its label names the number of times and the true piece beside it. `room.json` gives `small` and `large` for each stand; silver-9 and silver-10 have `small` only.

### The three works with new light

The files of all three are right: the tureen is warm silver and the goblet dark, tarnished silver, in the scan as on its page. They only lacked light from the visitor's side. Each got a narrow lamp there, the horn also a stronger one from above.

| Work | In the bake | Drawn with the front lamp | In the list |
|---|---:|---:|---|
| Rhyton, silver-3, enlarged | 0.53 | 1.09 | as drawn |
| the same, true size | 0.69 | 0.87 | as drawn |
| Tureen, silver-7 | 0.73 | 1.28, its top burnt white | lamp at 0.8 of that: 1.17, reckoned |
| Goblet, silver-10 | 0.77 | 1.87, too bright | lamp at 0.55 of that: 1.37, reckoned |

## Where the light jumped

Measured along the borders of the light picture within a metre of the works, on the same 13 places before (7a00c0e) and now. One point inside each border, dark side against bright side.

| | Before | Now |
|---|---:|---:|
| Metres of border over 1.3 times | 80.7 | 52.8 |
| over twice | 59.9 | 30.5 |
| over five times | 25.0 | 5.9 |
| Plate behind the dish, silver-6: metres over 1.3 times | 4.42 | 0.67 |
| the same, largest | 7.1 | 3.2 |

This is not the measure of the table on the page of the works, which told 19.6 along 1.1 m for the plate; the two cannot be set side by side. In the pictures from near the plate, the shelves and the feet of the discs show no seam. The rings high on the wall are as they were: 95 % of their borders under 3.7 times.

## For the engine

- **Exposure:** 0.
- **silver-11:** an empty shelf. `stands` gives it a `place` instead of a `small`. Show nothing there, and no label, until its work has come.
- **Panoramas:** seven, in `captures`; `for` names the skins each is meant for. 1 before the fountain: rims. 2, 3 and 4 before the three discs: their faces. 5 before the full moon. 6 up in the bell: walls and cap. 7 the floor and all that stands dark on it. 6 and 7 are taken without the sheets of soft light.
- **Lamps:** `beams-d561fb5.json` holds 66: the 63 of the bake in their order, number 46 (from 0) 2.14 times as strong, and the three front lamps 63 to 65.
- **Lamps with `gleam: false`** light, but metal does not mirror them.
- **Bright line round the full moon:** skin `halo`, a light behind its rim, meant so.
- **Rings and rims:** even round the tube; the stains of the older skin ended in a hard line where the tube closes.
- **Labels of silver-2 and silver-6:** the place of finding is not known, and the label says so.

## Weakest now

1. The lamps of the vase and of the dish leave pools of light on the blue halves of their discs; under the dish the shadows of shelf and plate cut them with a clear edge.
2. With the corrected lamps the small rhyton of silver-5 is the darkest work from near, at 0.60 of its file.
3. The shelf of silver-11 stands empty.
4. No time on a graphics card.

## Pictures

From this bake and with its own lamps, not the corrected ones: `look-door`, `look-second`, `look-middle`, `look-fountain`, `look-new`, `look-half`, `look-old`, `look-goblet`, `look-mug`, `look-dish`.
