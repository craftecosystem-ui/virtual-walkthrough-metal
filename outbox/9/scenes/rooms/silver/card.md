# Card of the Silver Bell

State on 26 December 2026. The bake is `silver-7a00c0e.zip` in the release `metal-baked` (SHA-256 b9f4b366abf638d5e887f0242411321ed9290e842c958e51ad6b6f8331011a81), its skins are `silver-7a00c0e-skins.zip` (3b6f8bc1497b851f780ea366b163151eb7130da2e5036abd94b1480763e58c80). The two belong together; the older bake `silver-0c19645` is out of date.

| | |
|---|---|
| Metal, ground, shape | Silver, half bright and half tarnished blue; dark chased walls with goats and griffins; the bell is open by four slits and a gap over the railing |
| Furniture | The full moon hanging over the table fountain; three great hammered discs as moons, with small shelves for the works; two blue discs with the phases of the moon |
| Places | Eight works, silver-1 to silver-8, five of them with an enlargement; no stand-in, no empty stand |
| Triangles | near 118,156 of 120,000; middle step 40,626; far 23,559 |
| Meshes | 26 near |
| Seen from the door | 84,505 triangles, 25 draws |
| Lights | 81 are drawn; 60 stand in `beams`, 8 of them without gleam; the other 21 are in the panoramas |
| Light picture | 2048 x 2048; one point is 2.2 cm in the middle, 5.3 cm for the coarsest tenth |
| Room check | holds, with light and seven panoramas; no surface without its own light |
| Door | median brightness 45, 4 % of the picture under 16 |
| Blocked | five outlines, 3.4 % of the floor |
| Weight | shapes, light and panoramas 81.9 MB, skins 216.3 MB, as they lie in the release, not yet packed for the web |
| Time on the graphics card | not timed yet |

## The works, against their own files

Measured in the finished pictures from near, or from the middle for the fountain's side.

| Stand | Work | True size | Enlarged |
|---|---|---:|---:|
| silver-1 | Table fountain | 1.08 | 0.99 (3.5 times) |
| silver-2 | Plate with a winged griffin | 1.05 | |
| silver-3 | Rhyton | 0.72 | 0.54 (2.2 times) |
| silver-4 | Vase | 0.95 | 0.67 (3 times) |
| silver-5 | Woman and water buffalo rhyton | 0.57 | 0.65 (2.5 times) |
| silver-6 | Dish with King Hormizd | 1.26 | |
| silver-7 | Covered tureen | 0.75 | |
| silver-8 | Beaker | 1.19 | 0.66 (3.2 times) |

Polished metal mirrors the dark blue of the room; from half of its file upwards it holds as long as its ornament can be read, and it can. An enlargement is not a work: its label names the number of times and the true piece beside it. `room.json` gives `small` and `large` for each stand.

## For the engine

- **Exposure:** 0.
- **Panoramas:** seven, in `captures`; `for` names the skins each is meant for. 1 before the fountain: rims. 2, 3 and 4 before the three discs: their faces. 5 before the full moon. 6 up in the bell: walls and cap. 7 the floor and all that stands dark on it. 6 and 7 are taken without the sheets of soft light.
- **Lamps with `gleam: false`** light, but metal does not mirror them.
- **Bright line round the full moon:** skin `halo`, a light behind its rim, meant so.
- **Rings and rims:** even round the tube; the stains of the older skin ended in a hard line where the tube closes.
- **Labels of silver-2 and silver-6:** the place of finding is not known, and the label says so.

## Weakest now

1. The lamp of the vase leaves a visible pool of light on the blue half of its disc.
2. The horn (silver-3, enlarged) and the small rhyton of silver-5 are the darkest works, at 0.54 and 0.57 of their files.
3. No time on a graphics card.

## Pictures

From this bake: `look-door`, `look-second`, `look-middle`, `look-fountain`, `look-new`, `look-half`, `look-old`.
