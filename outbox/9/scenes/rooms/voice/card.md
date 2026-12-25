# Voice

**Idea.** The room is an instrument. The works stand and hang in the mouths and bends of horns that grow out of the floor in sheaves, and golden leaves in the shape of pipal leaves hang before a wall of dark blue-green patina.

**At the door.** East, The Struck: a gong beaten by hand, 4.8 m wide, free on the left; the leaves lead to it in a wave, the first sheaf stands on the right, a second one is seen beyond the gong. West, The Blown: a mouthpiece beside the door; its tube carries on along the wall above the leaves.

**The moment.** The gong is struck, and one wave runs through the leaves along the whole wall; the horns light up at their rims and answer softly as it passes, and the second gong answers last. In the west the breath of the great horn does the same.

| | |
|---|---|
| Floor, height | 29.80; 3.4 m at the shaft, 9.6 m at the outer wall |
| Sheaves | ten, five in each half, each with four or five horns: straight, crooked with a flat bell, wound like a ram's horn, the S that looks up, the great bend that bears a hanging work |
| Great horns | two in the west: a tube along the wall, wound round, mouth 3.7 m wide |
| Leaves | 846 in each half on four rails, 46 cm long |
| Metals | patina, golden brass, red bronze; tubes of the west in pale brass |
| Stands | every stand is the mouth of a horn; places in `design/plan.mjs` (`HORNS`), built by `scenes/rings-high/voice.py` |
| Works | only those whose size holds: east 1, 2, 3, 7, 13; west 9, 13, 17, 19, 21; the two heralds in the halls. Small ones stand in front with an enlargement behind. A mouth without a work is dark and only sings |
| For the engine | meshes `v-leaf.east/west`, `v-horn.*`, `v-garland.*` carry `TEXCOORD_2` and `TEXCOORD_3`, explained at `wave` in `voice.py`; speed and swing in `leaves.py` |
| Joints | hall floor starts at r 11.30 under the threshold of the shaft's gate; the wall there is open along the scallops that the shaft's arch laps, the same in all six rings; door to the landing 2.90 by 2.35 m, inside the passage of the stairs; edge r 25.9 |

Build: `bash scenes/rings-high/make.sh voice` (shapes only) or `rooms/voice/job.json` on GitHub.

**State, 26 December 2026.** Drawn, not yet baked. The bake `voice-bb0bc91` in the release `metal-baked` shows the room as it was before.
