# Lamp

**Idea.** The room is one lamp. The floor is its oil, dark and still; the vessel's wall swings up on the outer side; and in its spouts, where the flames would be, stand the works.

**At the door.** Rows of flames run along the rim of a great brass vessel, one lighting the next. The second spout is the highest and has the most; there stands the goal, 7 m off, its outline before a sail of polished brass. A thin line of brass in the floor leads to it.

**St Fillan's Bell**, `11c7bd3d`, is a church's bell: raised, never struck, in no game, alone in a quiet niche, a dark shape before an even glow, with one light on its left flank.

**The goals.** East: Ganesha, `83f15d05`, turned half way towards the door. West: the Buddha enthroned on a naga, `de8310ea`. Behind them there is no soot: the wall is rubbed clean and mirrors softly. Behind the lamps the wall is black, as a flame leaves it. The label says that the museum made this difference.

| | |
|---|---|
| Floor, height | 56.00; 7.6 m at the shaft, 2.9 m at the outer wall |
| The vessel | foot at r 18.72, leans out by 1.95 m; rim from 1.1 to 2.9 m high; six spouts a half, 1.7 to 2.6 m wide; seams with rivets; tide lines of oil low down |
| Metals | brass beaten in broad planes, darker towards the oil and where the planes meet; rim and spouts polished by hands, full of fine scratches; soft soot above the flames; bronze straps; outside one calm green field, worn to brown in fine grains; the vault in broad unequal blows |
| Light | about 275 flames a half, each with a wick, a blue foot, a clear body and an orange tip (`l-blue`, `l-fire`, `l-flame`, `l-tip`), with soot and oil run down below it; none within half a metre of the Ganesha; they lean as by one breath of air; a few on the rails of the halls too. Live lamps: two for each work in a spout, one from above, at the same place, for each in a niche, one for the flames of the goal; and 471 broad soft ones for the rows of flames. All 526 stand in `beams`, each with a gleam of its own (`apart`) |
| Stands | eleven images in the inner niches of each half, one to a niche, nothing above or before them; six works in the spouts; places in `design/plan.mjs` |
| Holders | the plaque `07b33958` stands on a peg that goes up into its hollow foot, Miroku `60c29a8c` on a plain post where its lost seat was; both posts are baked with the room |
| Mirrors | the floor mirrors: `"polished": {"skins": ["l-floor"], "y": 56}`, written in `room.json`; all metal shows the stored panoramas |
| Halves | nothing is built across the line between the quarters; the meshes end in `@east`, `@west`, `@north` or `@south`, and `room.json` says from which distance a quarter comes from `far.glb` |
| Halls | the outer wall stands forward beside the door, with a lit niche on either hand; the fourth niche holds a bowl of oil with seven flames, no work |

Build: `rooms/lamp/job.json` on GitHub. `python rough_look.py door` draws the bare shapes in seconds.

**State.** Baked: `lamp-a85d468` in the release `metal-baked` (SHA-256 be397d499846c471bc90bc1b30d6a886eb2db9ac205f62735cd4dcef535bb1df), its skins beside it; the room check holds. It replaces `lamp-0c6c607`. Exposure 0. 131,864 triangles near (east 61,363, west 61,535, north 11,398, south 10,164), 14,876 far. The pictures in `pictures/` show this bake. Middle brightness of the drawings, 0 to 255: door 49, middle 54, west 49, Ganesha 58, Buddha 62, bell 54, south hall 33.

**With its group, in use.** `lamp-a85d468-group` (SHA-256 da358e7d374227b94848aa374613df0cf8d6f5974eb5e54e0d8df867c8af79ec) with the skins `lamp-a85d468-group-skins` (SHA-256 d5301f0ab4c127b7768b3ff6746ac5068fbc8efffa4ed2144039d4fa0bbe4484) is the same bake with a terrace, a quiet place and brass cups under the flames: 48 stands, 49 works, 552 lamps in `beams.json`. Its `room.json` gives thirteen stands a height with the floor's 56 m added; the museum's own places of the stands put that right, so the archive never goes in without them.

**Rounder stands.** `lamp-a85d468-round2` in the same release (SHA-256 6569fc352a744ace757d33be7695bd6dcc8c662aaf747950a14ae8555c5a08ce) is the same bake with rounder stands; only `room.glb` and the two check texts differ, the skins stay those of `lamp-a85d468`. The stands in the niches have 40 sides instead of 20, those in the halls 40 and more; the ones in the spouts keep their 32. 168,000 triangles near; the room check holds. Made with `rooms/tools/facets.py`, `--sides 36 --most 168000`, in four steps: in the halls, 0.6 m round each stand, `l-top l-dark l-stand l-brass` with `--upright`, then `l-rim` without it; in the niches, 0.45 m, `l-top l-dark` with `--upright`, then `l-rim` without it. No shaft is drawn in: measured at every new corner against the old surface. `pictures/rounder.jpg` shows four stands before and after, the bare shape alone.
Do not use `lamp-a85d468-round`: made without `--upright`, it draws the tall shafts in at half height by up to 21 mm.

**Works.** All 37 stands have a work, and the lock `98a093f6` lies beside the lamp `9f109d60`: 38 works. Place, turn and file of each stand in `stands.json`, the same as in `room.json`. At `lamp-herald-south` the kerosene lamp and the lock from the same house stand together and nothing else, in no game: show both or neither.

**For the engine.**
- `room.json` of this bake names all its 530 lamps itself, and `beams.json` has the same ones in the same order: the shadow maps name a lamp by its number, so a lamp keeps its number, new ones go to the end and none is taken out. Four of them, in the halls, have no gleam (`"gleam": false`). The lists of an older commit do not fit it. `beams.json` has since been mended by three lamps, without a bake: take it in place of the lamps in `room.json`. The Ganesha has less light (reckoned 1.5 times its own file from the middle of the walk, 1.4 from the door), the rushlight holder more (drawn 1.1 times).
- `flames.json`: 567 flames with foot, height, lean, bend and colours. The flames are no longer meshes of the room.
- The six panoramas stand where they stood before.

**Light on the stands.** Round stands have three times the points of light, and the border of their light picture lies on the side away from the visitor. At the two goals no jump above 1.3 is left in sight. The stands in the halls still have one, up to 2.5, on the side towards the wall of their niche.

## Small faults

- The Ganesha is small from the door: 50 cm at 7 m.
- Seen from half a metre the blue foot of a flame is a plain ring.
- In the halls only a few flames on the rail are seen from inside; a post hides the others.
- Six pairs of faces lie closer than 5 mm to each other, in the runs of oil below the flames.
- One point of the stored light is 3.8 cm wide near by, 6.5 cm for the coarsest tenth.
- The great rim is one strip with coarse light: beside the flames of the spouts it still jumps in short pieces, about 20 cm at each spout.
