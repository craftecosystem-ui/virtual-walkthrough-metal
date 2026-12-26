# Voice

**Idea.** The room is an instrument. The works stand and hang in the mouths and bends of horns that grow out of the floor in sheaves, and golden leaves in the shape of pipal leaves hang before a wall of dark blue-green patina.

**At the door.** East, The Struck: a gong beaten by hand, 4.8 m wide, free on the left; the leaves lead to it in a wave, the first sheaf stands on the right, a second one is seen beyond the gong. West, The Blown: a mouthpiece beside the door; its tube carries on along the wall above the leaves.

**The moment.** The gong is struck, and one wave runs through the leaves along the whole wall; the horns light up at their rims and answer softly as it passes, and the second gong answers last. In the west the breath of the great horn does the same.

| | |
|---|---|
| Floor, height | 29.80; 3.4 m at the shaft, 9.6 m at the outer wall |
| Sheaves | ten, five in each half: straight horns, crooked ones with a flat bell, horns wound like a ram's, and great arches from which a work hangs or under which a figure stands; in the west also the S that looks up |
| Great horns | two in the west: a tube along the wall, wound round, mouth 3.7 m wide |
| Leaves | 846 in each half on four rails, 46 cm long |
| Metals | spun and hammered brass and red bronze, kept deeper than the works; patina in folded sheets; leaves with chased ribs; tubes of the west in pale brass |
| Stands | places in `design/plan.mjs` (`HORNS`), built by `scenes/rings-high/voice.py`. Figures stand on a round base of their own (`FIGURES`), never in a mouth |
| Works | taken over from the archives by `scenes/rings-high/take.py`; all 22 places of the east have theirs, and five of the west with one herald. What is chosen for the west but not there yet stands in `HOPED` in `voice.py`. Small ones stand in true size before an enlargement. What cannot stand has a holder: `PINS`, `HOOKS`, `SOCKET`, `LIFT` |
| Light on the works | one steep lamp and a weaker one from the side for each; the strength follows the measured brightness of its metal (`SHINE`, `LIGHT`), brown bronze gets a warmer lamp (`BROWN`) |
| For the engine | each half is cut in three pieces, `*.east-1` to `*.east-3` and the same for the west, bearings in `parts` of `room.json`: draw only what is in sight. `v-leaf.*`, `v-horn.*`, `v-garland.*` carry `TEXCOORD_2` and `TEXCOORD_3`, explained at `wave` in `voice.py`; speed and swing in `leaves.py`. Eight places for panoramas in `captures`, globes under a shade in `shades` |
| Where nobody walks | `blocked` in `room.json`: outlines round the feet and tubes of the sheaves, the gongs and the great horns, reckoned from the shapes |
| Joints | hall floor starts at r 11.30 under the threshold of the shaft's gate; the wall there is open along the scallops that the shaft's arch laps, the same in all six rings; door to the landing 2.90 by 2.35 m, inside the passage of the stairs; edge r 25.9 |

Build: `bash scenes/rings-high/make.sh voice` (shapes only) or `rooms/voice/job.json` on GitHub.

**State, 26 December 2026.** The east half is drawn with its real works and judged for light and dark (`tools/look.py`); a trial bake shows it in the engine before the west is built further. In the west places 4, 12 and 16 have gone to the House; 11 waits for a proof that its clock strikes; 20 has no work and is not built. 256,538 faces in all, 147,900 at most in one look 80 degrees wide. The bake `voice-bb0bc91` in the release `metal-baked` shows the room as it was before.
