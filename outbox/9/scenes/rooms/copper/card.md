# Card of the Copper Bell

State on 26 December 2026. The bake is `copper-6ee3cbb.zip` in the release `metal-baked` (SHA-256 4313e5dc33b736f074232e7798b1ea4a879aee031ad55e9dda0f0b8d3c98e36e), its skins are `copper-6ee3cbb-skins.zip` (12fb3a32235dbff76d6df18d5b7f9654b52e149deb577f82e02f8b593997d156), its shadow maps for dish and bowl `shadow-copper-6ee3cbb.zip` (e006d73c332a70cc90db7255f28c3df90e255d9114754f65ed61e77dc341dc6d). The three belong together; every older bake of this room is out of date.

| | |
|---|---|
| Metal, ground, shape | Copper raised with the hammer; dark polished stone with rings of copper points; round pot |
| Furniture | Three vessels taller than a person: dish 2.9 m, bowl 3.1 m, pot 3.4 m high; the water vessel in the middle; sheet, dish, bowl and pot hanging over it |
| Places | Eleven works, copper-2 to copper-12, five of them with an enlargement; no stand-in, no empty stand |
| Triangles | near 117,693 of 120,000; middle step 67,064; far 21,565 |
| Meshes | 28 near |
| Seen from the door | 95,951 triangles, 27 draws |
| Lights | 198 are drawn; 180 stand in `beams`, 29 of them without gleam; the others are only in the light picture and the panoramas |
| Light picture | 2048 x 2048; one point is 2.1 cm in the middle, 5.1 cm for the coarsest tenth |
| Room check | holds, with light and eight panoramas; no surface without its own light |
| Light judged from the door | 11 of 11 works seen; the middle one 18 brighter than its ground; nothing to say against it |
| Joints | 63 T-joints, 50 needle faces (wires), 1,480 pairs of faces in one plane, nearly all between the flat discs under the vessels and the floor |
| Blocked | four outlines, the three vessels and the disc in the middle: 4.4 % of the floor |
| Weight | shapes, light and panoramas 91.2 MB, skins 144.4 MB, as they lie in the release, not yet packed for the web |
| Time on the graphics card | not timed yet |

## Enlargements

An enlargement is not a work. Its label names the number of times and the true piece beside it. `room.json` gives `small` and `large` for each stand.

| Stand | Work | Enlarged |
|---|---|---|
| copper-2 | Jagiellonian Globe | 2 times |
| copper-3 | Axe blade | 4.5 times |
| copper-7 | Mess tin | 2.4 times |
| copper-11 | Snuff bottle | 3 times |
| copper-12 | Folding mirror with two medallions of Nero | 3 times |

## For the engine

- **Exposure:** 0.
- **Shadow maps:** `shadow.json` in the shadow archive goes before the entries in `room.json`; the dish has six layers, lamps 160, 159, 156, 161, 162, 163, the bowl four, lamps 167, 168, 171, 155.
- **Panoramas:** eight, in `captures`; `for` names the skins each is meant for. 1 the middle: water vessel. 2 inside the pot: tin. 3 before the bowl: its inside. 4 before the dish: its inside. 5 by the door at 66: outsides of dish and bowl. 6 between bowl and pot: outsides of pot and bowl. 7 up in the dome: wall, crown, stands. 8 the middle again: floor and the low parts. The vessels mirror the sheets of soft light; 7 and 8 are taken without them.
- **Floor:** a second small pattern in `detail` (1.1 m, `normalScale` .0866) lies over the large picture.
- **Two doors:** from the door at 66 all three vessels are open to the visitor. From the door at 339 one sees the back of the dish, the closed side of the pot, and as the goal the water vessel with the glowing bowl behind it.

## Weakest now

1. From the inside of the pot one does not see the vessel: its tin is too dark (11 of 255 at the snuff bottle, 61 % nearly black).
2. The bucket on copper-8 is probably too dark.
3. The wall between the bands is a little restless and orange.
4. How bright each work is against its own file has not been measured yet.
5. No time on a graphics card.

## In a later round

- A soft grey light on the tin inside the pot.
- Lamps after the measured brightness of each work: 1.2 to 1.6 times its file, never above 1.8 or under 0.6.
- The wall between the bands darker and less orange.
- The pictures of the new sky.

## Pictures

From this bake: `look-door`, `look-second`, `look-vessel`, `look-dish`, `look-pot`, `look-still`, `look-mirror`.
