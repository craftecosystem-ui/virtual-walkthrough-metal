# The form of a finished room

Every maker hands over a room in this one form; the engine does the rest. Measures and places come from `plan.json`, never from a second list.

```
rooms/<room>/room.glb     the shape
rooms/<room>/light.npy    its stored light
rooms/<room>/cap-1.npy    what its metal mirrors (cap-2.npy in long or large rooms)
rooms/<room>/room.json    what belongs together
```

**room.glb.** Metres, in the museum's own coordinates: x east, y up, z south (in Blender: x, -z, y). One mesh for each skin, the material is named like the skin, no pictures inside. First texture coordinates in metres, for the tiled skins. Second ones from 0 to 1 for the light, without overlap, 4 pixels between islands. No tangents. Leave away what nobody can see: backs of walls, undersides, buried ends.

**light.npy.** 16-bit floats, height × width × 3, linear, lowest row first. It holds what a white, matt surface would show in that place: baked in Cycles, diffuse, direct and bounced, without colour. Metal has no diffuse light of its own, so the baked surface is white and matt for the first hit only, and itself for all later bounces (Mix Shader: the skin and a white Diffuse, factor "Is Camera Ray"). With stands, without works. 2,048 × 2,048 for a bell or the gate, 4,096 × 4,096 for the Round, the ring of lamps, the crown.

**cap-1.npy.** 16-bit floats, 2,048 × 1,024 × 3 (4,096 × 2,048 where polished metal is near), a panorama whose middle looks north, lowest row first. At eye height or a little higher, at least 1.5 m from any wall. Flames lit and visible, works hidden. Under another sky the panoramas alone are drawn again by the workflow `metal panoramas`, see `scenes/rooms/tools/README.md`.

**room.json.**

```json
{
  "id": "copper",
  "covers": ["copper"],
  "skins": { "hammered copper": { "colour": "copper-colour.png", "rough": "copper-rough.png", "normal": "copper-normal.png", "metal": 1, "metres": 1.6 } },
  "captures": [{ "file": "cap-1.npy", "at": [-14.6, 1.8, 35.3] }],
  "hull": { "axis": [-14.6, 35.3], "profile": [[12.4, 0], [11.7, 2.2], [9.4, 8.5], [7.3, 12], [0.7, 16]] },
  "lamps": [{ "at": [-14.6, 9, 35.3], "size": 0.9 }],
  "stands": { "copper-2": { "top": 1.3 }, "copper-3": { "top": 1.3 } },
  "beams": [
    { "at": [33.1, 0.4, -9.2], "to": [31.0, 4.0, -7.7], "power": [60, 44, 26], "size": [2.0, 0.1], "spread": 120 },
    { "at": [35.3, 15.0, -14.6], "to": [35.3, 0, -14.6], "power": [200, 190, 170], "cone": 38, "blend": 0.4 }
  ],
  "moves": {}
}
```

`covers` names the spaces of the plan that this room replaces. `metal` is a picture, or 0, or 1. The relief picture has green pointing up. `hull` is the simple outline used to put reflections in their right place: up to five points from the edge of the floor to the top round one axis, or a box. Every segment is taken as seen from inside and is carried on up and down: leave out any (the lip of a shaft, a wall that opens upwards) which at the floor would be narrower than nine tenths of the floor. `stands` says for each stand of the plan how high its top lies above the floor of the room; the works are put there. `beams` lists every lamp of the scene that the camera does not see (hidden area lamps and spots; not flames, lanterns, the sky or anything that shows in the capture), with Blender's energy times its colour in watts; the kit writes the list from the scene itself. `"gleam": false` marks a lamp that lights the room but that no metal may mirror. A skin with `"shadow": {"file", "box": [u0, v0, u1, v1], "beams": [7, 12]}` has a small file of whole numbers 0 to 255, rows x columns x lamps: how much of these lamps of `beams`, counted from 0, arrives at each point of that box of the light picture, first row at v0. Metal shows only what it mirrors, so without this list the lamps would brighten the floor and leave the silver dull. `moves` names parts that move: `"gong"`, or an axis and degrees in a second for the seven rings outside. A room that runs round the axis, such as the ways in the wall, needs one capture only: `"turns": [0, 0]` beside its `at`, and the engine turns it by the angle. Skins used by several rooms lie in `skins/<skin>/` and are only named.

## The check

```
node room-check.mjs <folder of the room>
```

Run it in the museum's own folder, after every export; it takes a second and writes `check.txt` beside the room. It looks from many places at eye height in 420 directions each and reports: floor missing or at the wrong height, less than 2.1 m of headroom, blocked doors, gaps to the open, faces seen from behind, black places, skins pulled long or not in metres, light coordinates lying on each other, light too coarse near by, budgets, missing files. A room is handed over when it says *holds*, or when each remaining line is explained in `room.json` under `"known"`.

## Budget

The small laptop chip decides. Measured on a notebook's small Radeon: 26 milliseconds for each million triangles as Chrome on Windows draws `flat` values by itself, about 5 to 6 with the first corner chosen or without `flat`. The metal museum is built the second way from its first day, and the whole frame has 33. So the budget below leaves room for the light, and it stays as it is: fewer triangles also mean less to load.

| | triangles |
|---|---:|
| A bell from inside | 120,000; Copper and Brass 150,000 with their groups, and no single view above 150,000 |
| The same bell seen from its neighbours or from the chain | aim 24,000, at most 33,000 for now, a second mesh `far.glb`; the Voice ring 40,000 |
| Half a ring | 70,000 |
| Shaft wall, gong, post | 70,000, 30,000, 24,000 |
| Great bell from outside, its hollow, the seven rings | 90,000, 60,000, 56,000 |
| Crown | 120,000 |
| One view in all, works counted | 400,000, nowhere more than 650,000 |

Relief smaller than about 1 cm belongs in the relief picture, not in triangles. Repeated parts are fine as separate meshes, but each copy counts.

## Where the Round, the shaft and the Fire meet

**The rim.** The Round's ceiling does not end at 7.60 m. Its lip goes on upwards all round the shaft, from y 7.50 to y 8.40, with its face at r 10.50 to 10.59. The first storey begins at y 7.98 with its inner edge at r 10.59, so the lip stands before it and covers the joint by 42 cm. The gong, r 10.15, passes with 35 cm to spare. Nothing of the first storey may stand further in than r 10.59 below y 8.45.

**The glow of the Fire.** One hidden lamp for all rooms that see it, until the Fire is built with its own lamps:

```json
{ "at": [0, -8.9, 0], "to": [0, 0, 0], "power": [2340, 1120, 410], "size": [15, 15], "spread": 140 }
```

It lies flat, 10 cm above the Fire's floor, faces up and has the colour of embers. Round, shaft mouth and Fire bake with this same lamp, and each lists it under `beams`. While the gong is docked, its light comes up only through the open ring between r 10.15 and the edge of the pit at r 10.80.

## For the outside: two night windows

The landing before each door of the crown has a window to the night, exactly opposite the door. From outside the building they are still missing.

| | South | North |
|---|---|---|
| Middle of the pane | x 0, z 16.19 | x 0, z -16.19 |
| Height | y 65.68 to 67.30 | the same |
| Widest place | 0.72 m, at y 66.41 | the same |

The outline is that of the crown's own high windows: a leaf, round below and pointed above. Half its width at each fraction of its height: 0 at 0, 0.15 at 0.06, 0.30 at 0.22, 0.36 at 0.45, 0.30 at 0.68, 0.18 at 0.84, 0.07 at 0.93, 0 at 1. A frame 6 cm thick, one upright bar and three cross bars at 0.24, 0.45 and 0.66 of the height.

Wanted from outside: the same leaf in the outer face, in line with the inner one, with a reveal as deep as the wall there, frame and bars alike, and behind it a warm glow of lamps, calm enough not to outshine the building. No opening is cut: inside, the pane is a surface of its own, so neither room has to wait for the other. The plan does not say what stands outside at this height, for the great bell's skin is at about y 59 at this distance from the axis. If nothing of the building is there, say so, and the window becomes a niche.

## Two that repeat

**The ways in the wall** are one straight bay, 2.8 m wide (x from -1.4 to 1.4, plus is outwards), floor at 0, along z from 0 to its length of 10 to 14 m, both ends alike, with its own light and one capture from the middle. The engine bends and repeats it: `"bend": { "along": "legs", "piece": 12 }`.

**Bells with the same shape and lamps** may share light and capture, turned: `"turned": [{ "covers": "gold", "az": 157.5, "centre": [14.6, 35.3] }]`.
