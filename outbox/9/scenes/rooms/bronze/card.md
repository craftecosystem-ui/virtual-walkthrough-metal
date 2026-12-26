# Card of the Bronze Bell

State on 26 December 2026. The bake is `bronze-d25af6c.zip` in the release `metal-baked` (SHA-256 6b27b459863ee8a890874411f724ebe60f503cbccf3817259af352447e2f9dd2), its skins are `bronze-d25af6c-skins.zip` (9d2abe5d37cf167e53f200bb5b5acb3b11d18565c07eaa041b829bbbcf95b37c), drawn and baked at exposure 0. Older bakes of this room are out of date.

| | |
|---|---|
| Metal, ground, shape | Bronze, cast: one great cloth of dark bronze hangs round the far half of the bell, 17 folds with patina in four hollows; dark polished floor |
| Furniture | A slim base for the Buddha, eleven risers like blocks sawn from a casting |
| Places | Twelve works, one of them with an enlargement (mirror); no stand-in |
| Triangles | near 57,278 of 120,000; middle step 23,711; far 10,373 of 24,000 |
| Lights | 45 in the list `beams` |
| Light picture | 2048 x 2048 |
| Room check | holds, with light and five panoramas |
| Mirrors | the floor mirrors: `"polished": {"skins": ["floor"], "y": 0}`; the metal shows five panoramas (middle, before the Nataraja, before the Buddha's base, before the risers, under the vault) |
| Shadows in the gleam | `clothn` (the field behind the Nataraja) and `floor` |
| Time on the graphics card | not timed yet |

## Works

- **Buddha (1)** in the middle, true size, on a slim base inside a ring of bronze. One line leads to the ring from each door. No feet on the ring, no game, no turning by the visitor.
- **Nataraja (10)** in a wide calm bay. A lamp low on the left throws his shadow large on the cloth; its lower edge ends at his feet, so the block throws none. The ring of flames is missing on the statue and is not invented.
- **Small works:** finials 2, bells 3, shengding 4, ding 5, mirror 6, gong 7, lion and bull 8, mule's head 9, wine ewer 11, kneeling man 12. The gong, the ding, the shengding and the lion with bull stand alone, raised, with nothing above them and no game.
- **Mule's head:** a dark plate cut to the opening closes its hollow back, where the scan shows a modern orange spot. No view from under it.
- **Wine ewer (11)** `d8c646aa` and **kneeling man (12)** `f27bf87f`: both stand on their own feet, no holder. Their files are in `bronze-1d-draw.zip` in `metal-works-2` and are not yet proven in the engine; a mended file changes nothing in this room. The kneeling man may have served in a tomb, says the museum: no game. The ewer and the gong of place 7 are both of the kind called gong; they stand 115 degrees apart.
- **Lion and bull:** four tangs go into the block.

## Light

- **Measured:** from the door median brightness 39, 12 % of the picture under 16; from the second door 42 and 8 %; from the middle 54 and 9 %.
- **Each work** was measured against its own file with `look.py` (aim 1.2 to 1.6 times as light, not above 1.8). Seen near, three lie above the limit: the Buddha 2.07, the kneeling man 2.15, the Nataraja 2.55. The Nataraja is so on purpose: he has to come before his shadow. The wine ewer has 1.74 near and 1.88 from the door. If the kneeling man or the ewer looks too light in the engine, lower their lamps in `beams`; no new bake is needed for that.
- The hoods of the lamps carry the light of the small works; their mouths glow and look at the works, so from the doors one sees their dark backs.

## Labels

- bronze-6: "Behind it the same mirror, 2.2 times as large."

## Small faults

- 182 pairs of faces lie closer than 5 mm to each other: the chaplets and the low seams on the cloth. If the cloth flickers from far away, look there first.
- The dancer's lamp gives only 5 % of the light on the whole field behind him. In the drawing his shadow is clear; in the museum itself it has not been seen yet.
- 7 T-joints, 8 needle faces.
- From the middle the lion and bull is very small.
- The mule's head, the gong, the lion with bull and the shengding were last seen near in a drawing before this bake.
- Behind the kneeling man the cloth is brighter than he is at some spots, on the fold to his right.

## Pictures

All ten show this bake: `door`, `second`, `middle`, `nataraja`, `bells`, `finials`, `buddha`, `mirror`, `ewer`, `kneeling`.
