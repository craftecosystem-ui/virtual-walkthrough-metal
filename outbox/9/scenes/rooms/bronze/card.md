# Card of the Bronze Bell

State on 26 December 2026. The bake is `bronze-017c8ee.zip` in the release `metal-baked` (SHA-256 a948b90ad4260a81886d706ca019d1efb1bfa6a9d390c636904636085a170cde), its skins are `bronze-017c8ee-skins.zip` (541d723223d3afb78246e1271556412a51e5b41f3d474a5cd2c381dc15326a20), drawn and baked at exposure 0. Older bakes of this room are out of date.

| | |
|---|---|
| Metal, ground, shape | Bronze, cast: one great cloth of dark bronze hangs round the far half of the bell, 17 folds with patina in four hollows; dark polished floor |
| Furniture | A slim base for the Buddha, twelve risers like blocks sawn from a casting |
| Places | Thirteen works, one of them with an enlargement (mirror); no stand-in |
| Triangles | near 57,968 of 120,000; middle step 23,994; far 10,454 of 24,000 |
| Lights | 47 in the bake, 58 with the group put in; the list `beams.json` beside this card holds in place of `beams` in the bake |
| Light picture | 2048 x 2048; the risers and the Buddha's base are set to 2.5 times the points along each length that they had before, and the borders of their light pictures look to the cloth |
| Room check | holds, with light and five panoramas |
| Mirrors | the floor mirrors: `"polished": {"skins": ["floor"], "y": 0}`; the metal shows five panoramas (middle, before the Nataraja, before the Buddha's base, before the risers, under the vault) |
| Shadows in the gleam | `clothn` (the field behind the Nataraja) and `floor` |
| Time on the graphics card | not timed yet |

## Works

- **Buddha (1)** in the middle, true size, on a slim base inside a ring of bronze. One line leads to the ring from each door. No feet on the ring, no game, no turning by the visitor.
- **Nataraja (10)** in a wide calm bay. A lamp low on the left throws his shadow large on the cloth; its lower edge ends at his feet, so the block throws none. The ring of flames is missing on the statue and is not invented.
- **Small works:** finials 2, bells 3, shengding 4, ding 5, mirror 6, gong 7, lion and bull 8, mule's head 9, wine ewer 11, kneeling man 12, owl 13. The gong, the ding, the shengding and the lion with bull stand alone, raised, with nothing above them and no game.
- **Mule's head:** a dark plate cut to the opening closes its hollow back, where the scan shows a modern orange spot. No view from under it.
- **Wine ewer (11)** `d8c646aa` and **kneeling man (12)** `f27bf87f`: both stand on their own feet, no holder. Their files are in `bronze-1d-draw.zip` in `metal-works-2` and are not yet proven in the engine; a mended file changes nothing in this room. The kneeling man may have served in a tomb, says the museum: no game. The ewer and the gong of place 7 are both of the kind called gong; they stand 115 degrees apart.
- **Owl (13)** `ca77ae13`: a dark bronze vessel, on its own feet and tail, no holder, no game. It stands to the right of the ewer, clear of the Buddha from the door and from the middle. Its file is in `bronze-2-draw.zip` in `metal-works-2` and is not yet proven in the engine.
- **Lion and bull:** four tangs go into the block.

## Light

- **Measured:** from the door median brightness 39, 12 % of the picture under 16; from the second door 42 and 8 %; from the middle 53 and 10 %.
- **Each work** was measured against its own file with `look.py` (aim 1.2 to 1.6 times as light, not above 1.8). Near, in the bake: finials 1.58, bells 1.63, mirror 1.77 (its enlargement 1.38), lion and bull 1.47, ewer 1.60. In a drawing after it: shengding 1.61, ding 1.38, gong 1.61, mule's head 1.52.
- **`beams.json`** is the list of the bake with seven lamps made weaker, same places and same order: the Buddha's three (0, 1, 2) to 0.38, the Nataraja's (33) to 0.67, and three that light the cloth behind the kneeling man and the owl (3 and 5 to 0.8, 9 to 0.69). Drawn with these lamps the Buddha has 1.73 (2.07 in the bake), the Nataraja 1.65 (2.51), the kneeling man 1.59 (1.68), the owl 1.41 (1.56); the door stays at 39 and 12 %. The light stored on the walls is still that of the bake, and the list has not been seen in the engine. `build.py` has the same powers for a next bake.
- The hoods of the lamps carry the light of the small works; their mouths glow and look at the works, so from the doors one sees their dark backs.

- **Borders on the stands:** no jump above 1.3 on a front. On the backs, which look to the cloth, six stands and the Buddha's base have stretches of 1.3 to 1.8, all of them dark (light 0.03 to 0.15 where the room's mean is 0.65). Single corners of 1 cm go higher: 3.0 at the top of the riser behind the Nataraja, 2.0 to 2.5 on the risers 6, 8 and 12. One sees them only from close beside a stand, near the cloth.

## Labels

- bronze-6: "Behind it the same mirror, 2.2 times as large."

## Small faults

- 182 pairs of faces lie closer than 5 mm to each other: the chaplets and the low seams on the cloth. If the cloth flickers from far away, look there first.
- The dancer's lamp gives only 5 % of the light on the whole field behind him. In the drawing his shadow is clear; in the museum itself it has not been seen yet.
- 7 T-joints, 8 needle faces.
- From the middle the lion and bull is very small.
- Behind the kneeling man, the owl and the lion with bull the cloth is brighter than the work at some spots.

## Pictures

All twelve show this bake with its own lamps, before `beams.json`: `door`, `second`, `middle`, `nataraja`, `bells`, `finials`, `buddha`, `mirror`, `ewer`, `kneeling`, `owl`, `lion`.
