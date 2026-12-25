# The Gold Bell

**The idea in three lines**

1. *How gold is worked here:* a goldsmith melts scraps of gold into grains and sets them in rows between twisted wires; nothing is painted on, every line is a row of grains.
2. *At the door:* the whole bell glows: beaten gold sheet whose broad facets each mirror another piece of the room, and on it brighter rows of grains and twisted wire. Before the dark hem hangs a curtain of 192 small drops that trembles as one passes; twelve drop-shaped niches lined in deep lac red hold one jewel each.
3. *Held back:* only from the middle one looks up into the dome, where rows of grains fall like golden rain from a lotus of 24 petals, and a second, smaller ear-bell hangs as the lamp.

**One form:** the drop. Fringe, niches, jewels, the ends of the rain and the lines in the floor are all the same drop at five sizes.

## The wall from below to above

| Height | What | Gold |
|---|---|---|
| 0 | Floor of polished dark stone, a neutral brown, 24 thin gold lines that end as drops, a ring of small flames | under 3 % |
| 2.15 to 2.4 m | The lip: two real twisted wires and between them a row of grains in relief. Nothing hangs from it on the inside, heads pass below | nearly all |
| 2.4 to 3.9 m | Dark hem with triangles of grains, in relief | 15 % |
| 3.95 m | A projecting rope; from it hang the drops, 0.7 to 1.2 m long, longest in the middle of each petal, never lower than 2.7 m | small parts |
| 4.6 to 9 m | Every second petal a niche lined with deep red cloth, 25 cm deep, with a jewel; every other petal has the same drop in rows of grains round a darker, older gold | all but the niches |
| 9 to 16.6 m | Dome of gold sheet with falling rows of grains, five in each petal, of different length, each ending in a drop (`base.py` holds every measure, `elevation.svg` the section) | all |
| 16.4 to 17 m | Lotus of 24 petals of smooth gold | all |

24 ribs of twisted wire stand on the 24 inner edges of the petals and run from the lip to the lotus. They also hide every joint of the wall.

## Four golds

So that much gold does not look cheap, it has four tones: bright round grains and wires; beaten sheet; smooth burnished borders; old brown gold inside the outlined drops. Dark stays only in the seams beside wires and grains, in the hem, on the stands and the floor. Red stays only in the twelve niches. Grains under 1 cm are relief in the pictures; real shapes are the wires, the frames, the jewels and the drops.

## Trembling

All drops are one mesh named `drops`, one draw. The position of a point alone tells the vertex program what to do: every string hangs from 3.90 m, and its moment in the swing follows from its angle round the axis. No instance, no extra numbers in the file. `tremble.glsl` holds the function.

What the engine must give: `uTime` in seconds, `uAxis` (14.6185, 0, 35.2922), `uVisitor` with the place of the visitor and, in `w`, 0 to 1 for how lately they moved (falling to 0 in about four seconds). Points are in the room's own metres. At most 2.6 cm at the end of the longest string; at `w` = 0 only 3 mm of air. With reduced motion set, leave the function out.

`room.json` names the part under `moves` as `"drops": "tremble"`, a word the engine passes over until it knows it. The light is baked at rest.
