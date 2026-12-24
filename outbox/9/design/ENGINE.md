# The engine of the first part

State: 24 December, 10:20 UTC. Rough hours; a second version follows when the material has been measured on the small chip.

## In short

- One engine, the stone museum's: walking, loading, menus, languages, VR, labels, passport and film are general and stay. The plan, the rooms, the works, the words and the shaders for stone go out.
- It carries the bell. All floors, both ways inside the wall, the spans, the landings and the curved stairs are walked by a robot on the plan itself, and the gong moves as a floor with two gates. 12 tests of 12 pass.
- Before a room is modelled it stands there as a plain one made from the plan, so the whole first part can be walked from the first hour and rooms are exchanged one by one.
- The metal of the hall comes in as one material: reflection from captures through a plain hull, patina from a stored light map, skins as tiled pictures. No tracing, no second drawing of the scene.
- The real queue is the large graphics card: every room bakes there, one at a time.

## Measured

| What | Number |
| --- | --- |
| Rooms and stands reached on foot, whole plan | 102 rooms, 415 stands |
| First part | 64 rooms of the plan, 35,507 places half a metre apart |
| One way up inside the wall, floor to lamps | 581 m each |
| Gong, floor to lamps | 24.1 s, feet 0.0 mm off its floor |
| Hall page as it is, small chip, 1,280 x 720 | 334 to 521 ms a frame, 3.6 million triangles |
| Goal of the engine on the same chip | under 25 ms with bloom and smoothing, at most 1.1 million triangles in view |
| A capture of 512 with all blurred steps, one byte a pixel | 2.1 MB; of 1,024: 8.4 MB |
| A light map of 4,096 x 4,096, one byte a pixel | 16.8 MB |

## What the engine is made of

| File or folder | What happens to it |
| --- | --- |
| `src/metal/world/{layout,outline,way,body,collide,before,along}.ts` | taken; rooms may have a middle line and a sloping roof, doors may open and shut, floors may move |
| `src/metal/world/drawn.json` | written by `scripts/plan/take.mjs` from `plan.json`; run again after every change of the plan |
| `src/metal/world/{plan,base,gong,rough}.ts` | new: which rooms belong to the part, names, slots, the gong, plain rooms |
| `src/metal/engine/{visitor,ahead,rooms,walkto,post,photo,hook,lean,steps,pixels}.ts` | taken, small changes |
| `src/metal/engine/engine.ts` | new and shorter, same face to the page |
| `src/metal/engine/{metal,light}.ts` | new: the material, light maps and captures |
| `src/metal/engine/{water,cloth,rain,lamps,carved,shaders}.ts` of stone | out |
| `src/metal/{ui,xr,aloft,closer,live-visitors,staff,market}` | taken; the map gets floors, the gong gets a card |
| `src/metal/{sound,tour,content,i18n}` | taken; words, stops and sounds are new |
| `src/metal/{games,making,trail}` of stone | out in the first part |
| `src/server`, `src/admin`, `app` | taken; nothing of it is needed to walk |
| `public/rooms/<room>/`, `public/skins/<skin>/`, `public/pieces/` | packed by scripts from what the makers hand over |

## How a room comes in

`web/rooms/<room>/`: `room.glb`, `light.npy`, `cap-<n>.npy`, `room.json`.

- **room.glb**: metres, coordinates of the plan (x east, y up, z south), one mesh a skin, material name = name of the skin, no pictures. `TEXCOORD_0` in metres for the skin, `TEXCOORD_1` from 0 to 1 for the light, without overlap, 4 texels between islands. At most 250,000 triangles, better 100,000.
- **light.npy**: 16-bit floats, lowest row first: what a white matt surface would show there (diffuse, direct and indirect, without colour). 2,048 a side; 4,096 for the Round, the lamps and the crown.
- **cap-n.npy**: panorama, 2,048 x 1,024, middle looks north, lowest row first; flames lit, works hidden. One a room, two in large ones.
- **room.json**: plan rooms it replaces, skins with their pictures and the size of a tile in metres, captures with their places, the hull (axis and up to five points of the profile, or a box), lamps, parts that move.
- **Ways in the wall**: one straight bay, both ends equal; the engine bends and repeats it along the middle lines.
- **Bells of the same shape** may share a light map and a capture, turned.

Works come as they are: `far`, near and `full` with colour, shade with roughness and metalness, relief, and the baked openness in the vertices.

## Pieces of work

Each piece owns its files; nobody else writes there. Hours are for one worker of our kind, with testing; time on the large card is given apart.

| # | Piece | Files | Needs first | Hours | Card |
| --- | --- | --- | --- | --- | --- |
| 1 | Plan, walking, gong, robot | `world/*`, `tests/unit/metal-*` | plan.json | done | |
| 2 | Page starts: sky, plain rooms, gong, walking, menus without stone's parts | `engine/engine.ts`, `ui/session.ts`, `app` | 1 | 1.5 | |
| 3 | Metal material, packers for light, captures, skins, rooms; test on the crown hall | `engine/{metal,light}.ts`, `scripts/rooms` | 2 | 2.5 | |
| 4a | The Round, shaft, post, gong | `web/rooms/round`, `web/rooms/shaft` | yes to the drawings | 3 | 0.7 |
| 4b | Eight bells: one shape in four or five skins, then its differences | `web/rooms/<bell>` | the same | 4 | 1.5 |
| 4c | Arrival, chain bridge, gate with map of India and partners | `web/rooms/{chain,gate}` | the same | 3 | 0.7 |
| 4d | Ring of the lamps with images | `web/rooms/lamps` | the same | 3 | 1 |
| 4e | Way in the wall: one bay, and the ends | `web/rooms/way` | the same | 1 | 0.3 |
| 4f | Crown hall: the hall that exists, brought into the form | `web/rooms/crown` | hall finished | 1.5 | 1 |
| 4g | Outside: shell, seven rings, sky | `web/rooms/outside` | the same | 3 | 0.7 |
| 5 | 121 works: far, near, full, stands, credits | `public/pieces`, `content/pieces` | slots of 1 | running | |
| 6 | Words in three languages, landing page, about | `i18n`, `content`, `app/guide` | names of rooms and works | 2 | |
| 7 | Map with floors, card of the gong, passport | `ui/{Map,plan2d,GongCard}` | 2 | 1.5 | |
| 8 | Sound, short tour, arrival | `sound`, `tour`, `content/film.ts` | 2, better after 4 | 2 | |
| 9 | Speed and look on the small chip, robot over the finished meshes, every room side by side with its drawing | `scripts/look` | 3, 4 | 3 | 0.5 |
| 10 | Release | | all | coordinator | |

Pieces 4a to 4g, 5, 6, 7 and 8 run side by side. Longest chain: 2, 3, one large room, 9: about ten hours, so there is room for one round of corrections by the owner if the yes to the drawings comes tonight.

## Risks and the simplest way out

| Risk | Way out |
| --- | --- |
| The yes to the drawings comes late | Engine, material, works, words, map and sound do not wait for it. The part can be walked with plain rooms. |
| The small chip is too slow | The material has three steps: two captures, one capture, one capture without relief. Triangles come down by far copies of rooms. Sharpness is not lowered. |
| Captures show the wrong place in rooms full of stands | Two captures in the large rooms, light map dims the reflection near stands, metals on floors stay rough enough. |
| The large card is a queue: 7 hours of baking for all rooms | Looks with few samples, one final bake a room, finals during the night. |
| The plan changes | Taken by a script, tested in ten seconds; room meshes are made from the same file. |
| Passage of 581 m | The gong is the way up from the first hour; the passage is one repeated bay. |
| Memory of phones | Light maps and captures halve twice; the first part is made for laptops, phones are tested last. |

## From the coordinator

The empty repository and its hosting project, the address, the prefix in the file store for this museum, its id in the shared database, the sign-in address, the values for them, a backup before the first migration, and the first release. Without all of these the museum can still be walked on this machine.

## Not ready tomorrow evening

- More than one light. Day, evening and night would need every bake three times.
- The five rings between the floor and the lamps, the lip, the fire below: as closed doors, not as rooms.
- Games, workshops, trail, bazaar with real makers, studio and sign-in on a live address.
- VR with metal: the walking works, the speed with two eyes is not tested.
- The long film; one arrival and a short tour only.
- Rain, water and reflections of works in the floor.

## The crown's door

**1. A part of the finest light.** The door must open with the finest light on everything one sees on the way in, without loading all of it (11.5 MB). The packer writes one small file for each entrance, about 2.8 MB. It stands in the list of rooms:

```json
"lightParts": [{ "from": [[3.18, 57.62, -25.2], [0, 66.44, 14.8]], "file": "/rooms/crown/light-south.2232caaf.part" }]
```

*The file.* 24 bytes, then one block packed with zstd. The 24 bytes: `PART`, then five 32-bit numbers, low byte first: version 1, width and height of the finest level in texels, blocks in a tile along one side (4, so a tile is 16 texels), number of tiles held. Unpacked: first the mask, one byte for each tile of the whole picture, row by row, 255 = held, 0 = not held; then the held tiles in the same order, each 16 blocks of 16 bytes, row by row. The blocks are the very blocks of level 0 in `light.*.ktx2` (UASTC HDR 4 × 4). `readPart` in `scripts/rooms/part.mjs` reads the file.

*When.* While the room is `coming`: levels 1 and coarser of the light as now, then the part with the nearest point in `from`. These points follow the whole approach (`approach` in `room.json`), because the stair to the south door begins in the north. Only when both are on the card does the room become `here`. The whole level 0 follows first of all, as now, and replaces both.

*How.* One texture in full size. Level 0 holds the tiles of the part; any valid block fills the rest. Levels 1 and coarser as usual. The mask is a small texture of its own, one byte, nearest, clamped. Where the shader reads the stored light: with the mask at 1 as today, with the mask at 0 never finer than level 1, that is `textureLod(uLight, vL, max(1., own level))`. Rooms without a part, and the light once it is whole, get a mask of one white texel. No softening from level 1 to level 0 when the whole light replaces the part, or the fine places would blur for a moment.

*Good when* the picture from the landing and from the sill, doors open, does not differ from the one with the whole level 0, and when a look at places outside the part shows the light of level 1 and never a wrong colour.

**2. Doors that wait.** In `moves`, a door may carry `"waits": "crown"`. It opens only when that room is `here`. The outer faces of the crown's doors now belong to `last-steps`, with the light and the reflections of the stair, and the inner faces to `crown`. Both have the same hinge and must turn together, so the inner faces wait for `last-steps` in the same way: nobody opens a door onto a room that is not there. A name that is not in the list of rooms holds nothing back. In a room that is `turned`, the hinge turns with the place, as it does already.
