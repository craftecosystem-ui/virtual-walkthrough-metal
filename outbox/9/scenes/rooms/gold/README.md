# The Gold Bell

**The idea in three lines**

1. *How gold is worked here:* a goldsmith melts scraps of gold into grains and sets them in rows between twisted wires; nothing is painted on, every line is a row of grains.
2. *At the door:* the whole bell glows, and the way lies open to the crown under a small pavilion of twisted wire. Round it stand three great collars of twisted gold wire, hung with red pendants that hold the works. In the wall twelve niches with a jewel each take turns with twelve panels, no two alike.
3. *Held back:* only from the middle one looks up into the dome, where rows of grains fall like golden rain from a lotus of 24 petals. And whoever stands still there for three breaths wakes the bell (see "The moment").

**One form:** the drop. Fringe, niches, jewels, the ends of the rain and the lines in the floor are all the same drop at five sizes.

## The wall from below to above

| Height | What | Gold |
|---|---|---|
| 0 | Floor of polished dark stone that mirrors; brass and dark stones laid in 24 rays, one for each petal, in four patterns. Under each group a plain dark inlay with one brass line | a tenth |
| 2.15 to 2.4 m | The lip: two real twisted wires and between them a row of grains in relief. Nothing hangs from it on the inside, heads pass below | nearly all |
| 2.4 to 3.9 m | Dark hem with triangles of grains, in relief | 15 % |
| 3.95 m | A projecting rope; from it hang the drops, 0.7 to 1.2 m long, longest in the middle of each petal, never lower than 2.7 m | small parts |
| 4.6 to 9 m | Every second petal a niche lined with deep red cloth, 25 cm deep, with a jewel; every other petal has a panel of the same form: granulation, raised work, filigree and open work, three of each | all but the niches |
| 9 to 16.6 m | Dome of gold sheet with falling rows of grains, five in each petal, of different length, each ending in a drop (`base.py` holds every measure, `elevation.svg` the section) | all |
| 16.4 to 17 m | Lotus of 24 petals of smooth gold | all |

24 ribs of twisted wire stand on the 24 inner edges of the petals and run from the lip to the lotus. They also hide every joint of the wall.

## Four golds

So that much gold does not look cheap, it has four tones: bright round grains and wires; beaten sheet; smooth burnished borders; old brown gold inside the outlined drops. Dark stays only in the seams beside wires and grains, in the hem and on the floor. Red stays only in the twelve niches, in the pendants and, as a dark stone, in the floor. Grains under 1 cm are relief in the pictures; real shapes are the wires, the frames, the jewels and the drops.

## The groups

| Group | Stands | Bearing from the middle |
|---|---|---|
| Worn | 3, 4, 8 | 337.5 |
| Struck or hoarded | 5, 10, 2 | 82.5 |
| Carried in the pocket | 6, 7, 9, 11 | 172.5 |

`positions.json` lists the places. Each group is one piece of jewellery: a great open collar of three twisted wires, 2.5 m high. It stands with its back on the dark inlay, rises and leans over towards the crown, and its two ends are lotus buds. From it hang the works, each in a pendant of dark red velvet in a corded rim, on a ring and a link; in the groups of three the middle one hangs on a chain between the buds. The back of each pendant is open work over the same red. No work stands on a post.

The work stands in the pendant on a small gold cup, its foot at 1.34 m, in its true size. What cannot stand alone leans on a fine wire easel, the badge hangs by its screw on a wire, the four coins in a wire rail, the ring in a wire cradle. The sceptre is over a metre long: its pendant is larger, the seat for its knob is at 0.84 m, and a wire ring holds the staff. Works of a few centimetres have an enlargement behind and above them: the coin 13 times, the two boxes 3, the badge 4, the watch 5, one coin of the four 12, the ring 6. The enlargement is not a work, is not counted and must carry a label with its scale. `room.json` gives both places for each stand: `small` with `at`, and `large` with `at` and `scale`. The low part of each collar is in `blocked`. `collar.py` holds all of it.

## The moment

Whoever stands still for three breaths (12 seconds) between the dais and the groups, 1.8 to 3.6 m from the axis, hears a very soft Sa. Beginning at the drops before their eyes, one drop after another round the rim begins to tremble, in both directions, until they meet behind. Meanwhile a glint climbs the rows of grains up to the lotus and goes out there. After 21 seconds the last drop hangs still. It comes again only after a few steps and a new stillness. Who walks off early lets it die away in under two seconds.

- `moment.ts` holds all of it: `Moment.step(x, z, pace, dt, calm)`, with x and z from the axis of the room in metres, pace in metres a second. While nothing happens it returns `null`: then nothing has to be set or drawn, and the shader part can stay switched off.
- `uMoment` is `(time, strength, from, 0)`. `MOMENT_DROPS` moves the drops together with `tremble`; `MOMENT_GOLD` gives what is added to the glow of the skins with grains, `grain` being 1 on a grain.
- The tone follows the museum's sound switch; `tone` is its loudness, risen in four seconds and fallen in seven.
- With reduced motion (`calm`) nothing swings and no glint climbs: only the tone and a brightening of at most 12 % that takes eight seconds.
- `node moment_test.ts` checks it.

## Trembling

All drops are one mesh named `drops`, one draw. The position of a point alone tells the vertex program what to do: every string hangs from 3.90 m, and its moment in the swing follows from its angle round the axis. No instance, no extra numbers in the file. `tremble.glsl` holds the function.

What the engine must give: `uTime` in seconds, `uAxis` (14.6185, 0, 35.2922), `uVisitor` with the place of the visitor and, in `w`, 0 to 1 for how lately they moved (falling to 0 in about four seconds). Points are in the room's own metres. At most 2.6 cm at the end of the longest string; at `w` = 0 only 3 mm of air. With reduced motion set, leave the function out.

`room.json` names the part under `moves` as `"drops": "tremble"`, a word the engine passes over until it knows it. The light is baked at rest.
