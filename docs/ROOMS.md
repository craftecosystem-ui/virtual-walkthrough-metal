# The rooms and where they stand

One line for each room that is packed. It is brought up to date with every room that is taken in.

## What the next packing takes

The rooms as `museum/scripts/deploy/sources.json` names them. This table is written by `node scripts/deploy/table.mjs write` in `museum/`, and a test compares the two.
"Works entered" have a place and a label; a visitor sees a work only when its files are proven as well (`museum/scripts/deploy/proven.json`).
`gong`, `mouth-up-east`, `mouth-up-west` and `shaft-mouth` are packed but stay closed until their pictures are accepted (`museum/scripts/rooms/waiting.json`).
The archives of the Lip, of the other storeys' shaft and of the flights of stairs are still being baked.

<!-- table of the packing: scripts/deploy/table.mjs -->
| Room | Archive in `metal-baked` | Sum (first 12 signs) | Uploaded (UTC) | Works entered | Places without a work |
|---|---|---|---|---|---|
| bidri | `bidri-abd9947-group.zip` | `92efc7d568be` | 2026-12-27 11:50 | 12 |  |
| body | `body-18a7c43-eased.zip` | `c0281f4f7cd0` | 2026-12-27 13:11 | 59 |  |
| brass | `brass-aa2724c.zip` | `5cb7ad237113` | 2026-12-26 07:52 | 11 |  |
| brass, newer panoramas | `brass-aa2724c-panoramas.zip` | `c2b127efeb30` | 2026-12-27 00:03 |  |  |
| bronze | `bronze-017c8ee-group.zip` | `1a0a5c9e732d` | 2026-12-27 11:25 | 34 | `bronze-14` |
| copper | `copper-6ee3cbb-group.zip` | `4c687097a85e` | 2026-12-27 12:49 | 14 |  |
| crossings | `crossings-2.zip` | `938c9a617c02` | 2026-12-26 05:20 |  |  |
| crown | `crown-460a50e-warm.zip` | `877696a8a5c5` | 2026-12-27 11:48 | 12 |  |
| field | `field-83907fb.zip` | `d7d303c3eb97` | 2026-12-26 19:36 | 49 |  |
| field, newer panoramas | `field-83907fb-panoramas.zip` | `2a4cb291c34e` | 2026-12-27 00:11 |  |  |
| fire | `fire-caa2140.zip` | `99a956250c2e` | 2026-12-26 12:52 | 9 |  |
| gold | `gold-2f74940.zip` | `f2b96623b330` | 2026-12-27 08:19 | 11 |  |
| gong | `gong-458734c.zip` | `32dee9f793a7` | 2026-12-27 13:36 |  |  |
| house | `house-6e36c45-north2.zip` | `f8b41449ef65` | 2026-12-27 12:36 | 48 |  |
| iron | `iron-2007665.zip` | `27e6a4a14e78` | 2026-12-26 16:08 | 12 |  |
| lamp | `lamp-a85d468-round2.zip` | `6569fc352a74` | 2026-12-26 20:16 | 38 |  |
| market | `market-3661932-counters2.zip` | `ac6f6535892b` | 2026-12-27 12:36 | 84 | `market-west-8`, `market-west-9`, `market-west-11` |
| market, newer panoramas | `market-3661932-panoramas.zip` | `805fbccdce3c` | 2026-12-27 00:09 |  |  |
| mouth-up-east | `mouth-up-east-69b74d6-door.zip` | `9c8ec1492d8d` | 2026-12-27 08:19 |  |  |
| mouth-up-west | `mouth-up-west-79eb221-door.zip` | `5b1e47241f5d` | 2026-12-27 08:19 |  |  |
| outside | `outside-2.zip` | `7d628afe6695` | 2026-12-26 05:19 |  |  |
| round | `round-d16d741.zip` | `7a4599152813` | 2026-12-26 23:18 | 9 |  |
| shaft-mouth | `shaft-mouth-dd117a6-2.zip` | `771977e379e0` | 2026-12-26 23:36 |  |  |
| silver | `silver-d561fb5-group.zip` | `eb1a08595e97` | 2026-12-27 13:26 | 22 | `silver-8` |
| sky | `sky-bdaf7cb.zip` | `ee29dff880a0` | 2026-12-27 09:41 | 31 |  |
| thread | `thread-7bdfe11-round-check-open.zip` | `d5071474382a` | 2026-12-27 00:16 | 15 |  |
| voice | `voice-8fb80bb-group.zip` | `396c15b14011` | 2026-12-27 11:46 | 48 |  |
<!-- end of the table -->

## Light on the metal

Measured on 26 December 2026 on the bakes of that day; lists of lamps that came later are not in these figures.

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
