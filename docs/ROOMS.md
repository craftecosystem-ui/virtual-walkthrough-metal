# The rooms and where they stand

One line for each room of the plan. It is brought up to date with every room that is taken in.

## Works

"In the bake" are works that stand in the finished files of the room. "Missing" are places of the plan that are still without one.

| Room | Newest bake | Works in the bake | Missing |
|---|---|---|---|
| Gold | `gold-2f74940`, with the skins `gold-2f74940-skins`. 235,638 triangles near, at most 145,498 in one view; 33,036 far, to be made fewer when its outside is next touched | 11 | none |
| Copper | `copper-6ee3cbb-group`: the bake with a coppersmith's bank and a high bracket put in, whose vessels are modelled for the museum; with the skins `copper-6ee3cbb-skins`. 161,657 triangles near, 30,184 far | 14, 3 of them of the group | none |
| Brass | `brass-aa2724c`, with the panoramas `brass-aa2724c-panoramas` | 11 | none |
| Thread | `thread-7bdfe11-calm-check-open`: the bake with rounder parts and an even back wall; 154,900 triangles near, 22,344 far; with the skins `thread-7bdfe11-check-open-skins` | 15 | none |
| Bidri | `bidri-abd9947-group`: the bake with a maker's table put in; with the skins `bidri-abd9947-skins`. 115,376 triangles near | 12 | none |
| Bronze | `bronze-017c8ee-group`: the bake with a group of 22 stands on two flows of poured metal put in; with the skins `bronze-017c8ee-skins`. 98,627 triangles near | 35 | none |
| Iron | `iron-2007665-blade`: the bake with a forged rest for two arms of India put in, a readable back of the blade, and the enlarged hammer head clear of it; with the skins `iron-2007665-skins`. 134,647 triangles near, 23,414 far | 13, and a tulwar that is a computer model | none |
| Silver | `silver-d561fb5-group`: the bake with a low table in the shape of a new moon put in, for bowls, pieces and a plate. 127,137 triangles near, at most 93,358 in one view; 23,984 far | 22, 12 of them on the table | 1 (place 11, its bottle is on the way) |
| Fire | `fire-caa2140` | 9 | none |
| House | `house-6e36c45-north2`: the bake with the north hall put in, for two lions and the brass of a household; with the skins `house-6e36c45-skins` | 48 | none |
| Body | `body-18a7c43-eased`: the bake with a jeweller's bench put in, whose forms are modelled for the museum, and without the line of light on the east floor; with the skins `body-18a7c43-skins`. 333,281 triangles near, at most 147,261 in one view | 58, on 57 stands | 2 helmets (west 29 and 30, whose bases are being put in); the plan no longer has west 8, 10 and 12, for the room has no base there, nor east 29, whose hairpin was a double of the two on east 1 and 6. Its holder gets two modelled ear rings |
| Lamp | `lamp-a85d468-group`: the bake with a terrace, a quiet place and flames in brass cups put in; with the skins `lamp-a85d468-group-skins`. 200,609 triangles near, 18,489 far. It goes in only together with the museum's own places of its stands and with the list `rooms/lamp/beams.json`: the archive itself gives thirteen works a height that is 56 m too great; its `check.txt` still tells of the room before the group | 49, two of them on one stand | none |
| Crown | `crown-460a50e-warm`: the bake with a floor that mirrors a little more warmth, with the skins `crown-460a50e-skins` | 12 | 1 (the bo bell, held back) |
| Sky | `sky-bdaf7cb`, with the skins `sky-bdaf7cb-skins`; now with its south hall. 132,682 triangles near, at most 69,919 in one view | 31, two of them on one stand | none |
| Voice | `voice-8fb80bb-clock`: the bake with horns, bells and gongs by the east door put in, modelled for the museum, and a wider top for the clock at west 8; with the skins `voice-8fb80bb-skins`. 319,085 triangles near, 41,362 far; at most 138,797 in one view before the wider top | 48 | none |
| Market | `market-3661932-counters3`: the bake with hollow vessels, and nine counters with coins, their copies and vessels put in; a Tenpo coin with its copy and holders for two padlocks at west 8, 9 and 11; with the skins `market-3661932-skins` and the panoramas `market-3661932-panoramas`. 389,531 triangles near, 25,544 far; the sheet `check.txt` in the archive still tells of the room before the counters | 87: 47 on 28 stands, 40 small ones on the counters | none |
| Field | `field-83907fb`, with the panoramas `field-83907fb-panoramas` | 49 | none |
| Round | `round-d16d741`, with the skins `round-d16d741-skins`; opens when its works are proved | 0 | 12, three of them on two beds that are put in next |
| Lip | drawn | 0 | 34 |

The two landings between the Round and the first storey are `mouth-up-west-6deb5ea` and `mouth-up-east-6deb5ea`, with round ribs, both with the skins `mouth-up-9dfc062-skins`.
Their floors are accepted and they may open; they do not wait for the Lip. The last walk before the museum opens goes over both on foot and looks at their ends while the next room is still coming.

The last steps, both ways from the Lamp to the Crown, are `last-steps-39b0b10-walls`, with round ribs and gold scales, with the skins `last-steps-39b0b10-ribs-skins`. 32,402 triangles near, 2,640 far; no works.
The walls of its mirror reach over the whole height of the way, from 56 to 67.87 m; the last walk looks at them once more from the middle landing.

Archives of panoramas hold only the files `cap-*.npy`; they are laid over those of the bake, which showed some metal as white plaster.

## Decided for coming bakes

- **Outside, at its next bake:** the ring floor `lipfloor-0` to `lipfloor-7` lies 6 cm lower than now. It is not left out. An upright at radius 64.600, from y 15.340 to 15.400, closes the step (`outer.py`, line 638 when this was decided).
- **Lip:** its plate stands in the scene when the Outside is baked, so that the ring floor takes its light and shadow with it.
- **Two images move, so that nobody walks above them.** The list of works already has the new places; the finished rooms still show the old ones until both swaps are made. Both are made before the museum opens.
  - Krishna as a child (`00263509`) goes from `voice-east-2` to `lamp-east-6`, and St Fillan's bell (`11c7bd3d`) from there to `voice-east-2`.
  - The Naga-Enthroned Buddha (`de8310ea`) goes from `lamp-west-13` to `lamp-west-14`, on a base that brings its face to about 1.7 m, with the light it has now. The ding censer (`1034cd8e`) goes to `lamp-west-13`.
- **Groups in finished rooms:** a group of furniture may be put into a finished room without baking the room again (`scenes/rooms/add/`; its tool `graft.py` follows when the last fixes are joined). Bronze, the north hall of the House, Bidri, the Voice and the Body have theirs. One group per room, each only after its pictures are accepted.

## Light on the metal

Metal shows only what it mirrors: the panoramas and the lamps in `beams` that are not marked `"gleam": false`. A lamp marked `"gleam": false` and `"works": true` lights the works and nothing else. The table gives shares of
the light that the lamps themselves send to the metal of the room; light thrown back by walls is not counted.

- **Lost** is light that the drawing lets the metal mirror and the finished room does not. Above a tenth it is a fault.
- **Kept out** comes from lamps that the room's maker hides from the mirror, in the drawing as well as in the finished room. That is a choice and no fault,
  but where the share is large the metal lives from its panorama alone.

| Room | Lamps | In `beams`, mirrored | In the panoramas | Kept out | Lost | Lost lamps |
|---|---|---|---|---|---|---|
| Gold | 141 in the list | 68 | not reckoned | not reckoned | not reckoned | the list is in the bake's own `room.json`; four lamps more (132, 133, 137, 138) light only works that were too dark |
| Copper | 198 | 151 | 18 | 79 % | 0 | use the list `rooms/copper/beams-6ee3cbb.json` (202 lamps): four that light only works are changed, three of them now on the visitor's side, reckoned and still to be measured; the lamps of the group stand at its end |
| Brass | 88 | 76 | 0 | 0.2 % | 0 | use the list `rooms/brass/beams-aa2724c.json`: six lamps on three pale works are weaker; not yet seen in the program |
| Thread | 167 | 167 | 0 | 0 | 0 | |
| Bidri | 77 | 66 | 0 | 39 % in the bake before the table | 0 | use the list `rooms/bidri/beams.json`: nine lamps more for the maker's table, and six that differ for the pandan, the guard and the Wade Cup; the table top does not mirror the lamps (`gleam` .03) |
| Bronze | 58 | 48 | 0 | not reckoned anew (0 before the group) | 0 | use the list `rooms/bronze/beams.json`: eight lamps are weaker than in the bake, and the eleven at its end belong to the group; ten of them light only works |
| Iron | 50 | 46 | 0 | 29 % in the bake, with the list not reckoned anew | 0 | use the list `rooms/iron/beams.json`: the 43 lamps of the archive, two of them at the rest of the two arms, and seven more; the last two light only works, the one the tulwar and the spear head, the other the enlarged hardy, both reckoned and still to be measured |
| Silver | 89 | 58 | 23 | 64 % in the bake | 0 | use the list `rooms/silver/beams-d561fb5.json` (87 lamps): horn and tureen were too dark in the bake; the lamps of the table, one for the fluted bowl and one for the beaker stand at its end, the last two reckoned and still to be measured |
| Fire | 101 | 68 | 0 | 48 % | 0 | |
| House | 372 | 154 | 0 | 97 % in the bake | 0 | use the list `rooms/house/beams.json` (405 lamps): seventeen more for the works on east 6, 8, 18, 22, 23 and 24, seven for the north hall and nine for the works on east 11 and 13 and west 4, all of which came after the bake; not yet seen in the program |
| Body | 289 | not reckoned anew (249 of 253 before the group) | 0 | 14 % in the bake, 0 with the list before the group | 0 | use the list `rooms/body/beams.json`, with the lamps of the bench at its end: 99 lamps have another strength than in the bake, set by reckoning after the drawings and not yet seen in the program |
| Sky | 214 | 151 | 4 | 9 % in the bake | 0 | for the bake `bdaf7cb` use the list `rooms/sky/beams-bdaf7cb.json` (237 lamps): the proved list, with the 27 lamps of the south hall at its end. The shares here were measured for `7b4d315` |
| Market | 364 | 170 | 0 | 83 % in the bake | 0 | use the list `rooms/market/beams.json` (419 lamps): weaker lamps on three works, and at its end the lamps of the counters. The shares here were measured before the counters |
| Lamp | 552 | not reckoned anew (526 of 530 before the group) | 0 | 9 % before the group | 0 | use the list `rooms/lamp/beams.json`: the lamps of the group stand at its end, and four that lit two changed places are almost out. The lamp of the small Vajrasattva is stronger than in the pictures and still to be seen in the museum |
| Voice | 563 | not reckoned anew (508 of 524 before the group) | 0 | about 23 % in the bake, 0 with the list before the group | 0 | the list `rooms/voice/beams.json` has the lamps of the group and one of the two for the clock, and at its very end two for two dark works alone, reckoned and still to be measured; it lets the 16 hall lamps gleam as well and is quieter on the iron bell of Celle |
| Crown | 52 | 52 | 0 | 0 | 0 | |
| Field | 329 | 105 | 0 | 99 % | 0 | use the list `rooms/field/beams.json`: 86 lamps have another strength than in the bake, set by reckoning; not final, it is measured again in the program |

A lost lamp needs no new bake: the light stored on the walls already holds it, and only the list of lamps is written anew.
Every new run reckons these figures itself and writes them at the end of `check.txt`.
