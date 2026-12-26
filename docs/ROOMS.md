# The rooms and where they stand

One line for each room of the plan. It is brought up to date with every room that is taken in.

## Works

"In the bake" are works that stand in the finished files of the room. "Missing" are places of the plan that are still without one.

| Room | Newest bake | Works in the bake | Missing |
|---|---|---|---|
| Gold | `gold-9a7034b` | 11 | none |
| Copper | `copper-6ee3cbb` | 11 | none |
| Brass | `brass-aa2724c` | 11 | none |
| Thread | `thread-eb59a4a` | 15 | none |
| Bidri | `bidri-db6333e` | 9 | none |
| Bronze | `bronze-001209f` | 10 | 2 (places 11 and 12) |
| Iron | `iron-8a9852c` | 11 | 1 (the anchor in the middle, for the next bake) |
| Silver | `silver-7a00c0e` | 8 | 3 (places 9 to 11, for the next bake) |
| Fire | `fire-974944d` | 8 | 1 (the fire engine, for a later bake) |
| House | `house-6e36c45` | 37 | 10 |
| Body | `body-df96af4` | 24 | 34 |
| Lamp | `lamp-0c6c607` | 8 | 29 |
| Crown | `crown-460a50e` | 12 | 1 (the bo bell, held back) |
| Sky | `sky-8f84b51`, for trying | 6 | 20 (for the last bake, when their files are proven) |
| Voice | `voice-4c7f8e3` | 35 | 8 (west 3, 5, 8, 11, 15, 20 and 22, and the south place of the hall) |
| Market | not baked yet | 0 | 28 |
| Field | not baked yet | 0 | 48, and one more place reserved |
| Round | drawn | 0 | 6, and three more places waiting |
| Lip | drawn | 0 | 8 |

## Light on the metal

Metal shows only what it mirrors: the panoramas and the lamps in `beams` that are not marked `"gleam": false`. The table gives shares of
the light that the lamps themselves send to the metal of the room; light thrown back by walls is not counted.

- **Lost** is light that the drawing lets the metal mirror and the finished room does not. Above a tenth it is a fault.
- **Kept out** comes from lamps that the room's maker hides from the mirror, in the drawing as well as in the finished room. That is a choice and no fault,
  but where the share is large the metal lives from its panorama alone.

| Room | Lamps | In `beams`, mirrored | In the panoramas | Kept out | Lost | Lost lamps |
|---|---|---|---|---|---|---|
| **Lamp** | 499 | 24 | 0 | 9 % | **89 %** (of all faces) | 471 washes, 4,918 W; cured by the list `rooms/lamp/beams.json`, which holds in place of the one in the bake |
| **Fire** | 100 | 55 | 0 | 48 % | **18 %** | 9 wall lamps and 3 at the benches, 1,890 W; cured by the list `rooms/fire/beams.json` |
| **Market**, on trial | 362 | 72 | 0 | 83 % | **17 %** | 96 small lamps under the cloths, 3,264 W |
| Gold | 89 | 32 | 44 | 34 % | 0.5 % | 12 niche lamps, 11 W |
| Copper | 198 | 151 | 18 | 79 % | 0 | |
| Brass | 88 | 76 | 0 | 0.2 % | 0 | |
| Thread | 167 | 167 | 0 | 0 | 0 | |
| Bidri | 60 | 49 | 0 | 39 % | 0 | |
| Bronze | 39 | 39 | 0 | 0 | 0 | |
| Iron | 41 | 39 | 0 | 30 % | 0 | |
| Silver | 81 | 52 | 21 | 63 % | 0 | |
| House | 372 | 154 | 0 | 97 % | 0 | |
| Body | 179 | 175 | 0 | 16 % | 0 | |
| Sky | 154 | 110 | 4 | 29 % | 0 | |
| Voice | 507 | 491 | 0 | about 23 % in the bake, 0 with the list | 0 | the list `rooms/voice/beams.json` lets the 16 hall lamps gleam as well |
| Crown | 52 | 52 | 0 | 0 | 0 | |
| Field, on trial | 242 | 18 | 0 | almost all | 0 | |

A lost lamp needs no new bake: the light stored on the walls already holds it, and only the list of lamps is written anew.
Every new run reckons these figures itself and writes them at the end of `check.txt`.
