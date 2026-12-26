# Card of The Fire and The Ironworks

**State of 26 December 2026: baked as `fire-caa2140`** (both archives in the release `metal-baked`). The room check holds. It replaces `fire-974944d`; new in it are the horse-drawn fire engine and its lamp. Pictures of this bake are in `pictures/`.

Rooms `fire-hall-north`, `fire-east`, `fire-hall-south`, `fire-west`: one file, `covers` all four. The idea is in `idea.md`, every claim with its link in `sources.md`.

| | |
|---|---|
| Metal, ground, shape | Black iron, bright only where hands and work rub it; burnt brick, moulding sand, iron plates; a half ring under tapering girders |
| Golden | Only the five casting trees and the shaft |
| Places | Seven places of making in six open moulds on two trees, the field smithy on the floor beside the anvil, and the horse-drawn fire engine by the way in from the north door. No stand-in, no empty stand |
| Machines | Eight, shapes of our own after the way such machines are built, not copies: a label must not name a maker or a works |
| Triangles | near 363,382, middle 139,307, far 23,768 |
| Drawn at once | at most 149,507 without the works, counted every half metre along the walk, in 24 directions and three heights of the eyes, with the steps held on for 0.8 m; `finish.py` stops above 150,000 |
| Steps by distance | 38 parts in `steps.json`: trees, machines, the bell with ladle, stream and cup, three groups of loose things, and the gratings in twelve pieces |
| Lamps | 101, all in the bake's own `room.json`, the twelve lanterns too; `beams.json` beside this card is the same list. 33 of them carry `"gleam": false`, bare metal does not mirror those |
| Exposure | 0, in the bake and in the engine |
| Blocked | 35 outlines, 7.7 % of the floor |

## Numbers

| What | Value | How known |
|---|---|---|
| Door | median 44 of 255, 21 % under 16 | the drawing |
| Other views | median 35 to 56, the field smithy on its pale ground 85; the tapping hole 28 | the drawings |
| Works against their own files | from near and in the middle of the room 1.1 to 1.76 times as bright, linear | `look.txt` |
| Works above their ground | 13 to 47 steps of lightness; the field smithy is dark before a pale ground, 10 steps from the door and 21 from near | `look.txt` |
| Small light beside small dark | 26 % of the picture at the door, 24 and 25 % before the trees; stone's Hall 10 to 24 % | `look.txt` |
| Light picture | 2048, 37.4 % used, 5.3 cm a point near by; 0.03 % of the surface has no light of its own | room check |
| Samples | 64 on wide pieces, 256 on small metal; 22 minutes | the bake's own report |
| Needles, T-joints | 50 and 1,341, mostly inside joints of timber, iron and brick | `count.py`; not looked at one by one |
| Skins at half their side | `sootbrick`, `ironpipe`, `brass`, `leather`, `clayfired`, `licks`, `heat`; all others at full side | `skins.py` |

## For the engine

- **The near file is never drawn whole.** Show one step of each part of `steps.json`.
- **The pour.** `motion.json` has three parts that belong together, all of 48 s: `ladle` tilts by 5 degrees (ease `pour`), `stream` is drawn out from the lip of the ladle (ease `stream`), and the metal in the `cup` brightens with it. The two eases are in the shared `motion.ts`; an older copy does not know them.
- **Gratings.** Nearer than 5 m they are bars; beyond that one flat strip with the bars painted on it (`gridfar`), since a bar thinner than a point of the screen flickers. In the engine that strip is too bright and has a hard edge: put `glowColour` of the twelve skins `gridfar@g0` to `gridfar@g11` from [1.364, 0.341, 0.033] to [0.485, 0.121, 0.012]. `fire-caa2140.room.json` in `metal-baked` is the bake's `room.json` with that one change. The number is reckoned from a picture, not tried yet.
- **Flames.** `licks` and `heat` carry `blend: "add"`: add them to the picture and do not write their depth. Our own pictures can only cut them out, so the tongues look grainier there.
- **From above.** As long as the visitor is above y -2, `far.glb` alone is enough; the plan distance of the steps would give them the near one.
- **Floor.** No mirror for the iron plates: tried in the engine, nothing of it was to be seen and it took 4 to 5 ms on a Radeon. Our drawings show more shine on the plates than the engine does.
- **Panoramas.** Eight, all inside the hall; none looks at the sky.

## The mouth of the shaft

- The bed of embers, its lining up to y -0.9 and the lamps over it are this room's. The lamp of the shaft's own bake sends the same light through the mouth, reckoned over a million paths, not measured. Use one of the two, never both.
- The post in our pictures is a stand-in for the real one. `python fire/postskin.py` paints its skin alone and writes `post.json` with hoops, rivets and the lamps of its orange foot.
- With the gong docked the light of the mouth was not reckoned.
- Two of the twelve light strips in the floor, before the casting trees, shine more steeply and narrowly, so that they do not light the moulds; they have 45 % of the power of the others. By reckoning, direct light only, the underside of the ring of the mouth gets 0.99 of what it had in `fire-fccb16f`, as a mean.

## The fire engine

The horse-drawn fire engine from Lviv, `57d0d360`: x -2.1, z -18.2 on the floor, turn 90, along the way in from the north door and west of it. With its pump handles it is 3.23 m long, 1.57 m high and 1.37 m deep. It has a lamp of its own. The scan's own colours were paler than the museum's photographs, the red a little pink and the iron grey. In `fire-10-draw.zip` they are corrected after those photographs: the red paint deeper, the iron darker, one even curve for each, and no marks added. The coupling's ring and the maker's plate are left alone. The shape and the picture of metal and roughness are the same as in `fire-9-draw.zip`. Drawn in its own place it is 1.20 to 1.59 times as bright as its file, linear. The lamp stays at 1,350 watts. Still to be seen: shadows of the day the scan was taken, on the box and the seat; the uneven pump handle; in strong light the wheels still look a little lighter than in the photographs. The lamp's patch on the plates has a visible edge.

## Works in reserve

Found on 26 December 2026 and not built. A work set on the finished floor without its shadow looks pasted on, so each of them waits for a later bake, after the opening, with its shadow and its light.

| Work | Holder, number, licence | Place thought of (x, z) | Still open |
|---|---|---|---|
| Wrought-iron dragon from the top of a crane, 15th to 16th century, `a8d0daf8` | Museu del Cau Ferrat, Sitges, MCF 31641; CC BY 4.0 | 2.0, -13.0, on a post of its own | its size is not told; the post must be drawn |
| Copper cauldron from Tarnów, first half of the 20th century, 25.5 by 43 cm, made in the traditional way of Roma coppersmiths, `521be39e` | District Museum in Tarnów, MT-E/3274; CC0; [record](https://muzea.malopolska.pl/en/objects-list/2339) | 14.0, -10.0, on a low block | the block must be drawn |
| Iron cooking stove on animal feet, late 19th century, `fe7595f3` | Museu Etnològic del Montseny, MEMGA 2587; CC BY 4.0 | -4.0, 20.0, on the floor | its size is not told |
| Iberian trivet with its pot, 300 to 200 BCE, trivet 150 by 225 mm, `99a54777` | MAC Ullastret, ULL-00339 and ULL-00338; CC BY 4.0; [record](https://arqueoxarxa.colleccions.cat/objecte/mac-ull-00339/) | 7.0, -10.5 | the record names the find place, Puig de Sant Andreu, not the kind of spot. That hill is [the town; the burial ground lies on another hill, Puig de Serra](https://www.enciclopedia.cat/gran-enciclopedia-catalana/ciutat-iberica-dullastret). So a grave is unlikely, but no page read says so in words: ask the museum before it is built |

## The labels of the eight machines

`machines.labels.en.json` holds an English label for each of the eight machines in the west of the hall. Each says first that the machine is a reconstruction of ours, and after which page it was built, then what it does. None names a holder, a maker or a works. The museum's catalogue has 3D models of real machines of these kinds; ours are not copies of them.

## Held against what the engine can show

- What is deeper than 3 mm is shape: laps, seams and drips of the trees below 2.45 m, sawn runners, broken rims of the moulds.
- No large smooth metal at eye height. The trees are round and uneven, roughness about .2 to .5.
- Round things seen from under 1 m have 44 to 64 corners; the small pots on the shelves have 16.
- The bell shines by itself: its base colour is nearly black, the glow is in the skin, and lamps beside it light its pit, the cope and the floor.

1. **The stream and the metal of the tapping hole** lean a little to a greenish brass yellow at their darker edges; real iron is more orange there. The colour is two numbers, `glowColour` of `pour@stream` and `tapmelt` in `room.json`; nothing else depends on them.
2. **The iron cover before the tapping hole** is still nearly white where the lamp is nearest; the stones beside it have their drawing.
3. **The drops beside the stream** are few and even in shape.
4. **The lumps of slag** at the furnace shine like wet stones.
5. **The benches** have sharp, even edges and one kind of grain; from under 1 m they look made by a computer.
6. **The vault near the ring of the mouth** shows, seen straight from below, that its rust and its bricks repeat.
