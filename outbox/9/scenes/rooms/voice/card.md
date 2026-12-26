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
| Works | taken over from the archives by `scenes/rings-high/take.py`; every place has its work but west 8, which is kept for a clock. A place without a work stays empty; nothing stands in for it. Small ones stand in true size before an enlargement. What cannot stand has a holder: `PINS`, `HOOKS`, `SOCKET`, `LIFT` |
| Light on the works | one steep lamp and a weaker one from the side for each; the strength follows the measured brightness of its metal (`SHINE`, `LIGHT`), brown bronze gets a warmer lamp (`BROWN`) |
| For the engine | each half is cut in three pieces, `*.east-1` to `*.east-3` and the same for the west, bearings in `parts` of `room.json`: draw only what is in sight. `v-leaf.*`, `v-horn.*`, `v-garland.*` carry `TEXCOORD_2` and `TEXCOORD_3`, explained at `wave` in `voice.py`; speed and swing in `leaves.py`. Eight places for panoramas in `captures`, globes under a shade in `shades` |
| Where nobody walks | `blocked` in `room.json`: outlines round the feet and tubes of the sheaves, the gongs and the great horns, reckoned from the shapes |
| Joints | hall floor starts at r 11.30 under the threshold of the shaft's gate; the wall there is open along the scallops that the shaft's arch laps, the same in all six rings; door to the landing 2.90 by 2.35 m, inside the passage of the stairs; edge r 25.9 |

Build: `bash scenes/rings-high/make.sh voice` (shapes only) or `rooms/voice/job.json` on GitHub.

**State, 26 December 2026.** Baked whole, east and west, as `voice-8fb80bb`; its pictures are in `pictures/`. 262,271 faces; far model 39,836 of 40,000; the room check holds. Seven works are new in it: the monstrance clock (west 3), the tenora (5), the wall clock with a bell (11), the town crier's bell (15), the bell of the Mary Rose (20), the porcelain clock of a garniture (22) and the iron clock bell of Celle in the south of the hall.

- `beams.json` is the whole list of lamps for the engine, made from the bake by `lamps.py`: the 508 lamps of the bake in their order, then the 16 bell-shaped hall lamps as wide cones. Two lamps of the monstrance clock (268, 269) are 2.2 times and two of the telegraph key (279, 280) 1.4 times as strong as in the bake: in the drawn pictures the clock has a quarter of its file's brightness and the key just its file's.
- The iron bell of Celle (herald south): its file is pale, lichen and rust on iron, and the program drew it 1.85 times as bright as the file. Its own two lamps (506, 507) are down to 0.15 and the two uplights of the south hall (502, 504) to 0.4 of the bake's: reckoned 1.29 times its file. No other work's light changes by more than 3 %. The light stored on the walls stays; the metals of the south hall lose some gleam.
- `voice-8fb80bb-round` is the same bake with rounder drums and dishes: `python round.py voice-8fb80bb.zip voice-8fb80bb-round.zip --sides 48` in `rings-high` halves the sides of 37 of them, 274,777 faces, nothing else moved (`pictures/drums-before-after.jpg`, plain shading by `outline.py`, not the room's light).
- The telephone has no back in its scan: it hangs before a pale disc that shuts the throat of its horn. Its height of 35 cm is an estimate, and its label must say so.
- In the west only 8 has no work; 4, 12 and 16 have gone to the House.
- Round stands: `seams.py` measures how far the stored light jumps where the light picture of a round body begins and ends. In this bake three bodies jump about 1.5 times, all in dim light: west 7 (0.05 to 0.10), east 20 (0.13 to 0.23) and the empty west 8 (0.12 to 0.29); the others stay near 1.3 or below. The source already gives round stands three times the points of light and turns that border from the walk; it takes effect with the next bake, if there is one.
