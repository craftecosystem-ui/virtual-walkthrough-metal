# Card of the Bronze Bell

State on 26 December 2026. The bake is `bronze-001209f.zip` in the release `metal-baked` (SHA-256 3fd6329b1ac3696600b8c9d539d9266544f8c1aa6d17e18dd59c5ccfaac97864), its skins are `bronze-001209f-skins.zip` (a80b18570576ecdfaf47171191f6549bb87df2cef9bbffcc2ee4c116d9452de1), drawn and baked at exposure 0. Older bakes of this room are out of date.

| | |
|---|---|
| Metal, ground, shape | Bronze, cast: one great cloth of dark bronze hangs round the far half of the bell, 17 folds with patina in four hollows; dark polished floor |
| Furniture | A slim base for the Buddha, nine risers like blocks sawn from a casting |
| Places | Ten works, one of them with an enlargement (mirror); no stand-in. The bake has no stands 11 and 12, see below |
| Triangles | near 55,928 of 120,000; middle step 23,244; far 10,275 of 24,000 |
| Lights | 39 in the list `beams` |
| Light picture | 2048 x 2048 |
| Room check | holds, with light and five panoramas |
| Mirrors | the floor mirrors: `"polished": {"skins": ["floor"], "y": 0}`; the metal shows five panoramas (middle, before the Nataraja, before the Buddha's base, before the risers, under the vault) |
| Shadows in the gleam | `clothn` (the field behind the Nataraja) and `floor` |
| Time on the graphics card | not timed yet |

## Works

- **Buddha (1)** in the middle, true size, on a slim base inside a ring of bronze. One line leads to the ring from each door. No feet on the ring, no game, no turning by the visitor.
- **Nataraja (10)** in a wide calm bay. A lamp low on the left throws his shadow large on the cloth; its lower edge ends at his feet, so the block throws none. The ring of flames is missing on the statue and is not invented.
- **Small works:** finials 2, bells 3, shengding 4, ding 5, mirror 6, gong 7, lion and bull 8, mule's head 9. The gong, the ding, the shengding and the lion with bull stand alone, raised, with nothing above them and no game.
- **Mule's head:** a dark plate cut to the opening closes its hollow back, where the scan shows a modern orange spot. No view from under it.
- **Lion and bull:** four tangs go into the block.

## Light

- **Measured:** from the door median brightness 39, 12 % of the picture under 16; from the second door 42 and 8 %; from the middle 53 and 10 %.
- **Each work** was measured against its own file with `look.py`: from the door every work is .8 to 1.6 times as light as its file (aim 1.2 to 1.6). Seen near, two lie above the limit of 1.8: the Buddha 2.07 and the Nataraja 2.56. His is on purpose: he has to come before his shadow.
- The hoods of the lamps carry the light of the small works; their mouths glow and look at the works, so from the doors one sees their dark backs.

## Stands 11 and 12: not in this bake

The bake is of commit 001209f. `base.py`, `build.py`, the plan and `works.json` have since then two more stands: 11 for the Buddha under the naga `cba029e2`, 12 for Hanuman `df8af5ab`. Their blocks and shadows come with the next bake, as soon as both files are proven. Until then both places stay empty and nothing is shown there.

## Labels

- bronze-6: "Behind it the same mirror, 2.2 times as large."

## Small faults

- 179 pairs of faces lie closer than 5 mm to each other: the chaplets and the low seams on the cloth. If the cloth flickers from far away, look there first.
- The dancer's lamp gives only 5 % of the light on the whole field behind him. In the drawing his shadow is clear; in the museum itself it has not been seen yet.
- 7 T-joints, 8 needle faces.
- From the middle the lion and bull is very small.
- The mule's head, the gong, the lion with bull and the shengding were last seen near in a drawing before this bake.

## Pictures

All eight show this bake: `door`, `second`, `middle`, `nataraja`, `bells`, `finials`, `buddha`, `mirror`.
