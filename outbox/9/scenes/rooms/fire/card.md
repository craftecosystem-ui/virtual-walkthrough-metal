# Card of The Fire and The Ironworks

**State of 26 December 2026: baked as `fire-15f0b6a`** (both archives in the release `metal-baked`). The room check holds. It replaces `fire-7835d9d`. Pictures of this bake are in `pictures/`.

Rooms `fire-hall-north`, `fire-east`, `fire-hall-south`, `fire-west`: one file, `covers` all four. The idea is in `idea.md`, every claim with its link in `sources.md`.

| | |
|---|---|
| Metal, ground, shape | Black iron, bright only where hands and work rub it; burnt brick, moulding sand, iron plates; a half ring under tapering girders |
| Golden | Only the five casting trees and the shaft |
| Places | Seven places of making in six open moulds on two trees, and the field smithy on the floor beside the anvil. No stand-in, no empty stand |
| Machines | Eight, shapes of our own after the way such machines are built, not copies: a label must not name a maker or a works |
| Triangles | near 363,184, middle 139,494, far 24,022: 22 more than the 24,000 allowed |
| Drawn at once | at most 149,549 without the works, counted every half metre along the walk, in 24 directions and three heights of the eyes, with the steps held on for 0.8 m; `finish.py` stops above 150,000 |
| Steps by distance | 38 parts in `steps.json`: trees, machines, the bell with ladle, stream and cup, three groups of loose things, and the gratings in twelve pieces |
| Lamps | 84 in `beams`, every lamp of the bake; 29 of them carry `"gleam": false`, bare metal does not mirror those. 12 more with a body one sees stand in `lamps` |
| Exposure | 0, in the bake and in the engine |
| Blocked | 35 outlines, 7.7 % of the floor |

## Numbers

| What | Value | How known |
|---|---|---|
| Door | median 44 of 255, 20 % under 16 | the drawing |
| Other views | median 38 to 57; the tapping hole 34 | the drawings |
| Works against their own files | from near and in the middle of the room 1.1 to 1.8 times as bright, linear | `look.txt` |
| Works above their ground | 13 to 48 steps of lightness; the field smithy only 2 from the door and 7 from near | `look.txt` |
| Small light beside small dark | 26 % of the picture at the door, 24 and 25 % before the trees; stone's Hall 10 to 24 % | `look.txt` |
| Light picture | 2048, 37.4 % used, 5.3 cm a point near by; 0.03 % of the surface has no light of its own | room check |
| Samples | 64 on wide pieces, 256 on small metal; 19 minutes | the bake's own report |
| Needles, T-joints | 50 and 1,341, mostly inside joints of timber, iron and brick | `count.py`; not looked at one by one |
| Skins at half their side | `sootbrick`, `ironpipe`, `brass`, `leather`, `clayfired`, `licks`, `heat`; all others at full side | `skins.py` |

## For the engine

- **The near file is never drawn whole.** Show one step of each part of `steps.json`.
- **The pour.** `motion.json` has three parts that belong together, all of 48 s: `ladle` tilts by 5 degrees (ease `pour`), `stream` is drawn out from the lip of the ladle (ease `stream`), and the metal in the `cup` brightens with it. The two eases are in the shared `motion.ts`; an older copy does not know them.
- **Gratings.** Nearer than 5 m they are bars; beyond that one flat strip with the bars painted on it (`gridfar`), since a bar thinner than a point of the screen flickers.
- **Flames.** `licks` and `heat` carry `blend: "add"`: add them to the picture and do not write their depth. Our own pictures can only cut them out, so the tongues look grainier there.
- **From above.** As long as the visitor is above y -2, `far.glb` alone is enough; the plan distance of the steps would give them the near one.
- **Floor.** `"polished": { "skins": ["plate"], "y": -9 }`: the iron plates are the one mirror worth its price.
- **Panoramas.** Eight, all inside the hall; none looks at the sky.

## The mouth of the shaft

- The bed of embers, its lining up to y -0.9 and the lamps over it are this room's. The lamp of the shaft's own bake sends the same light through the mouth, reckoned over a million paths, not measured. Use one of the two, never both.
- The post in our pictures is a stand-in for the real one. `python fire/postskin.py` paints its skin alone and writes `post.json` with hoops, rivets and the lamps of its orange foot.
- With the gong docked the light of the mouth was not reckoned.

## Held against what the engine can show

- What is deeper than 3 mm is shape: laps, seams and drips of the trees below 2.45 m, sawn runners, broken rims of the moulds.
- No large smooth metal at eye height. The trees are round and uneven, roughness about .2 to .5.
- Round things seen from under 1 m have 44 to 64 corners; the small pots on the shelves have 16.
- The bell shines by itself: its base colour is nearly black, the glow is in the skin, and lamps beside it light its pit, the cope and the floor.

## Weakest now

1. **The ground before the tapping hole is burnt out:** its lamp is too strong, the iron cover and the stones beside it are white without any drawing. The far end of the metal there looks like a rounded finger.
2. **The stream from the ladle** is bright and thick enough, but its orange edge is only a thin line and the core is cream rather than yellow. In our pictures the edge is a fine cut-out; in the engine it is added to the picture and should look softer. That has not been seen yet.
3. **The field smithy** hardly stands out from its ground when one comes in. Black iron on a dark floor: a stronger lamp would make it brighter than its file.
4. **The lumps of slag** at the furnace shine like wet stones.
5. **The benches** have sharp, even edges and one kind of grain; from under 1 m they look made by a computer.
6. **The far file** is 22 triangles over its limit.
