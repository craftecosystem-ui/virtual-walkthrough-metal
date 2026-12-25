# The Fire and The Ironworks: card

**State of 26 December 2026: the room is being made anew (trees, bell, channel, works). It is not baked. The parts below on stands, numbers, pictures and the last room-check still describe bake fe7fca2 and will be written again with the next bake.**

## The room made anew, held against what the engine can show

- **Relief deeper than 3 mm is shape, not picture:** laps, seams and unevenness of the trees below 2.45 m, the sawn runners, the gates under the works, the broken rims of the moulds. The skin holds only the grain of the mould.
- **No large smooth metal at eye height:** the trees are round, uneven, roughness about .2 to .5.
- **Round things** seen from under 1 m have 44 to 64 corners.
- **Faces:** 369 thousand in the near file, 145 in the middle one, 23 in the far one; at most 148,537 at once from 108 stands on the walk (`finish.py` stops above 150,000).
- **Lamps:** 24 beams and 12 lamps. The lamp over the embers, the rim lamps and the light at the feet of the trees are only in the baked light.
- **Mirrors:** eight places for panoramas in `room.json` (`mirrors`).
- **Seen through:** where the four walls beside the doors stood, no sight line leaves the room except through the doors.

Rooms `fire-hall-north`, `fire-east`, `fire-hall-south`, `fire-west`; one file, `covers` all four. Idea in `idea.md`, claims with links in `sources.md`, elevation in `sheets/elevation.svg`.

- **Metal, ground, shape, trace.** Black iron, bright only where hands and work rub it; burnt brick and trodden moulding sand; a half ring under tapering girders; scale, coal dust, filings and tools left lying.
- **Golden are only the five casting trees and the shaft.** Yellow brick only in arches.

## The lamp from below: what I changed, in writing

- Old: hidden lamp `at [0, -8.9, 0]`, 2340 / 1120 / 410 W, 15 x 15 m, spread 140. It is no longer in the fire's `beams`.
- New: a bed of embers one can see (r 1.86 to 10.9, 1.78 m under the floor) and one hidden lamp close over it: `at [0, -10.3, 0]`, 15 x 15 m, spread 180, its watts reckoned by `build.py` (now 3469 / 1762 / 664 W); and fifteen low red-orange lamps (`rim`, together 610 W, 1 : .20 : .02) at the edge of the pit and round the foot of the post. They light the pit's wall, the ring of the post and the undersides of the beams from below. All are in `beams`.
- Reckoned (`reckon.py`, straight paths, a million rays): the old lamp sends 1594 / 763 / 279 W through the mouth (r 10.8 at y 0). Bed, new lamp and rim lamps together send exactly that, in the same colour; the bed itself gives only a small part of it. If the bed alone gave all of it, it would be a flat white floor.
- Checked in Blender (run 3): only the formula for one area lamp under a white plate, at two spreads: reckoned 8.48 and 7.57, measured 8.44 and 7.54. **Old against new at the mouth is reckoned, not measured.** The new lamp lies deep in a brick pit and more than half of its light meets the lining, so what comes back from there makes the Round somewhat brighter than reckoned. The foot of the post hides a little of it.
- **For the makers of the Round and the shaft, exactly:** keep baking with the old lamp of `design/ROOMS.md`; change nothing in your light. In `beams` it may stay for a package without the post (see "For the maker of the post"). Only the disc of lava one sees (r 10.2 at y -8.7) goes away when the fire is loaded; the pit's bed and its lining up to y -0.9 are mine. If the three are ever baked together as one, use my lamps instead of the old one, never both: the fifteen `rim` beams of my `room.json` and `{ "at": [0, -10.3, 0], "to": [0, 0, 0], "power": [3469, 1762, 664], "size": [15, 15], "spread": 180 }`.
- **For the maker of the post:** the lamp over the embers is hidden, yet bare metal mirrors it: the foot of the post was nearly white and lost its hammer marks. In our pictures that lamp (and the row at the edge of the pit, and three fifths of each cold window) is therefore `dark`: it lights, but is not seen in reflections. Only the five small red lamps at the foot are mirrored; they give the deep orange that fades out within about 4 m. The post in our pictures is a stand-in. The real one, lit by the old lamp, needs the same: `dark` in its bake, and that lamp not in the `beams` of the package that holds the post. This goes before the older wish to keep it there. What it costs: the gong's underside and the shaft's wall in that package lose their directed shine from below in the engine; their baked light stays. If the post is a package of its own, only that one leaves the lamp out.
- **The post's skin to take over:** `python fire/postskin.py` paints it alone (hammered bronze, 1024 points on 2.4 m) and writes `post.json`: numbers of the skin, hoops and rivets, and the five lamps of the orange foot.
- **The orange foot by height,** as measured on the lit bronze in the last picture from the rail (red, green, blue of 255; height above the floor, y -9): -0.5 m 162, 69, 1; 0 m 118, 56, 4; 0.5 m 135, 74, 13; 1 m 153, 92, 29; 1.5 m 166, 106, 44; 2.5 m 170, 117, 61; 4 m 119, 78, 34. So: deep orange under 0.5 m, passing into plain bronze by about 1.5 to 2.5 m; in the two wide pictures nothing over 76 % of white. **Close by it was too bright:** in `post-foot` single hammer marks reach 85 %, 0.35 % of the post lies over 75 %. The skin was mended after the last bake (bronze a sixth darker, roughness 0.30 to 0.40): by reckoning the peaks fall by about 0.16, to about 69 %, and the whole becomes about a tenth darker than the numbers above. Not drawn again. The light of the room does not hang on it; the bake stays.
- With the gong docked (its rim reaches y -10.3) the two lamps are not alike; that state was not reckoned.

## The Fire seen from above

- While the gong rides, it closes the shaft below it (`design/COST.md`), so the Fire is **not** seen from the gong's stops. It is seen from the edge of the Round once the gong has risen, and through the open ring between r 10.15 and 10.80 while it is docked.
- For that view the far step is enough: `far.glb`, 24 thousand faces, with this room's own bed of embers in place of the lava disc.
- **For the engine:** `steps.js` measures the distance on the plan only. A visitor at the edge of the Round stands above the machines and would be given their near step. As long as the visitor is above y -2, show `far.glb` alone.

## Works and stands

- Six stands of making at r 13.4, tops 0.92 to 1.04 m (`stands` in `room.json`). The pots in the pictures are stand-ins.
- Eight beds of machines, tops 0.12 m, with eight models of ours. The trip hammer moves; the other seven (`cast.py`) stand still. They follow how such machines are built and are **not copies** of the seven scans in the plan, so a label must not name a maker or a works. Sources for each kind are in `sources.md`; what a "mumbling" hammer is no page told, ours is a heavy tail helve. When a scan and its true size come, the engine leaves out the meshes ending in `@mumbling`, `@hearth`, `@steam`, `@engine`, `@mill`, `@heavymill` or `@shear` in all three files, and that entry of `steps.json`; for the trip hammer those ending in `@hammer` and `@drum` and the pieces round them.
- They count as works. Each is a piece of its own in three steps: near, middle (a fifth of the faces, 7.9 thousand for all seven) and far (a twentieth, 2.1 thousand). The hearth, the smallest, keeps a ninth in its far step.
- Thirteen oil lamps on the piers and eight open fires light the walls; three small high windows and the slit give the cold light.
- First seen: the pit and post from the north door; the shaft of cold light across the pit from there; the furnace only from behind the shear.

## Steps by distance

- `steps.json` lists ten parts: the seven machines and three groups of loose things (`ne`, `se`, `w`: ware, tools, lanterns, rails, coals). Their meshes are called `skin@part` and lie in `room.glb` (near), `middle.glb` and `far.glb`; `steps.js` shows one step of each. Machines change at 7 m and 24 m, the groups at 8 m from their edge.
- The near list alone is 269,757 faces and is never drawn whole.
- **Most drawn in one picture: 213,305 faces** (limit 228 thousand), reckoned from the files by the engine's own rule (distance to the box of a part, view 62 degrees high, 16:9), from 504 stands of the walk, 144 at the edge of the Round (210,859) and both landings (212,040), looking in 24 directions. A mesh counts whole as soon as its box is in the picture; walls hide nothing. On a very wide screen with a view of 70 degrees it is 219,207. By the shorter rule of `steps.js` it is 201,476, with at most 115 meshes. What melt, coals, folds and porch cost: 2,304 faces for the yellow layer of the melt, the others nothing.
- The steps borrow the near surface's place in the light picture. Mean light they read, near / middle / far: mill 0.48 / 0.57 / 0.58, heavy mill 0.47 / 0.38 / 0.39, shear 1.96 / 2.07 / 2.53, steam hammer 0.44 / 0.36 / 0.32, engine 0.26 / 0.25 / 0.28, mumbling hammer 0.33 / 0.33 / 0.31, hearth 0.10 / 0.11 / 0.09. **At 7 m, the change a visitor crosses, the rolling mill reads a fifth lighter, the heavy mill and the steam hammer about a fifth darker**; the others stay within 8 %. Those three are to be looked at first.
- The middle and far steps were looked at as plain shapes only, not drawn in Blender, and the change from one to the next has not been seen in the engine. If it shows, move `near` further out: there is room for it.

## Parts that move

`motion.json` names them; the shared module in `tools/keys` (or our own `moving.js`) moves them by matrix only; 180 sparks are one draw. Tail hammer and its drum of cams, bellows, lathe and flywheel, lid of the crucible hole, two line shafts. The belts stand still. The trial page showed all of them moving, and all ten parts changing their step with distance; the museum's own engine has not been tried.

- **The big bellows** of "strike": the free end of its upper board travels about 30 cm, fills in 2.9 s and blows in 0.7 s; the leather follows.
- **Its coals** brighten with the blow (`coals` beside the bellows: part `blow`, from 0.4 to 2.4 times their light; dark red at rest, orange in the blow). With less motion everything stands and the coals keep their own light.

## Numbers

| What | Value | How known |
|---|---|---|
| Triangles near / middle / far | 269,757 / 120,025 / 23,619 (far budget 24 thousand) | counted by the build |
| In view, all near list | pit 113,873, east 97,161, west 75,312, shaft 59,023, furnace 27,215, lathe 19,074, mill 15,870, crucibles 4,874; draws in the same order 85, 74, 86, 73, 41, 29, 27, 20 | `count.py`, last run |
| Materials | 43 | counted by the build |
| Meshes | 165 in the near list; most drawn at once see above | counted. The price of the steps; it was 67 before |
| Light picture | 2048, 38.9 % used, 5.3 cm a point near by, mean seen 0.788; 0.03 % of the area has no light of its own | `room-check`, bake fe7fca2 |
| Darkest tenth, brightness of 255 | runner 19, door 12, mill 10 in the last run; earlier: lathe 21, east 19, shaft 17, west 16, pit 16, crucibles 14, furnace 13 | measured in the pictures |
| Points under 8 | pit 2.8 %, lathe 2.9, east 3.2, shaft 3.2, west 4.0, crucibles 5.3, furnace 5.6; last run: mill 7.0, door 5.6, runner 2.2 | same |
| Needle faces, T-joints, one plane | 46 needles (32 of them in the two mills), 1295 T-joints (none in the mills), mostly inside joints of timber, iron and brick, 1205 pairs under 5 mm (mostly the two sides of thin ware) | `count.py`; the places named were not looked at one by one |
| Time on the Radeon | not timed yet | |
| Megabytes | shapes near 13.6, middle 7.8, far 1.3, skins as PNG 272.5, light 25.2, panoramas 50.3. The skins are not packed yet | `finish.py` |

Mirrors: four stored panoramas (az 90, 270, 0, 180), no real mirror. Seen from: the two landings and their ways, and from above through the pit's mouth, from the Round and the shaft. New skins: `bed` and `heat` (the melt, each one picture for the whole pit, 22 m wide: deep red wherever there is heat, and over it, added, yellow only where it is hottest, in three slow warm fields round the post (`WARM` in `layout.py`); a skin glows in one colour only, so it takes two), `castiron`, `worn`, `rolled`.

## Room-check, last run: holds

- **Final bake fe7fca2** (`fire-fe7fca2.zip` and its skins in the release `metal-baked`): nothing to put right. The places of work are named in `blocked`; the walk between them has its floor at the plan's height and 2.1 m of headroom.
- Dark looks, counted on bake 393f410: 101 of about 39 thousand, 10 of them wholly black; before the new light rule 1,076 and 915.
- Joints with the stairs' passages: both landings lapped by at least 6 cm, way 2.90 m wide, floor within 1 cm (`joins/joins.py fire`).

## Pictures and rounds

The names are those of the shots in `job.json`; a run keeps them for three days; they are not in git. Of the first eleven runs the fifth and the tenth were not looked at in pictures (stopped; and wrong light, found by the count). Since then: mill, door, first look from the landing, runner and muffle; the wide views were last drawn in run eleven. In the last three: embers without rows, soft flames, machines of cast iron, smooth rolls, readable crust, steps by distance.

Kept in `pictures/`, all from bake fe7fca2: `pit`, `from-above`, `post-foot`, `from-landing`, `door`, `bellows`. In them the post and the passage behind the door are stand-ins.

- **The porch, lit by lamps of the landing (not ours, proposed):** on the two side walls 1.85 m from the axis, r 23.6, 1.50 m high, 85 W each; and one of 20 W under a hood over the opening, r 22.76, 2.56 m high; all 1 : .74 : .45. In `from-landing` the vault has a mean of 24 of 255, the lintel 70, the jamb 43, the hall's floor 76. The side wall right beside a lamp is as bright as the hall (75). Our bake holds the light of these lamps on our floor before the door.

## The three weakest things

1. Nothing was seen in the museum's engine: machines in motion, sparks, coals, the breathing melt and the steps by distance were seen on the trial page only. The shimmer of hot air is not built.
2. The landing before the doors is not clearly darker than the hall: the vault now reads (24 of 255), but the side wall right beside a lamp is as bright as the hall's floor (75 to 76). The lamp wants a shade towards the wall.
3. The forge corner is still very dark behind the bellows and under the hearth, and so are the insides and undersides of the black machines.

## Known, and why it stays

- `beams` holds every hidden lamp, also those behind the panes and before the fires: the panes and flames one sees are far weaker than the lamps that stand for them. Lanterns, bench and pier lamps are in `lamps`.
- The window at az 220 clears the rising way by 8 cm if that way's vault is 3.6 m high, which I assumed. If it is higher, the window moves to az 210.
- The runner's metal lies 5 cm under its open gratings. The places of work are named in `blocked` (22 outlines, 7.3 % of the floor), so nobody walks through them.

## Needed from others

1. Engine: `motion.json`, `steps.json` and `blocked` read by the shared modules. **The limit of 228 thousand holds only when the steps of `steps.json` are shown one at a time; without that the engine draws up to 269,757.**
2. Engine: `licks` (tongues of flame) and `heat` (the yellow of the melt, 3 cm over `bed`) carry `blend: "add"` in their skins: add them to the picture and do not write their depth. The melt's hottest places will be brighter and yellower there than in `pit.jpg`; only `bed` breathes, `heat` stands still. Our pictures can only cut out (`cut` 0.5), so there the tongues are a fine grain.
3. Round and shaft: the lava disc as above; their lamp stays.
4. Outer shell: the slit at az 200 (y -4.15 to -1.55) and three small windows at az 30, 150 and 220 (y -3.5 to -2.45) are panes with a surface of their own. If the outside has nothing there, they stay as they are; the rising way must not cross them.
5. If the scans are still wanted: files and true sizes of the seven machines (asked in issue 9).
