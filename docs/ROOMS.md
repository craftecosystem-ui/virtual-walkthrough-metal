# The rooms and where they stand

One line for each room that is packed. It is brought up to date with every room that is taken in.

## What the next packing takes

The rooms as `museum/scripts/deploy/sources.json` names them. This table is written by `node scripts/deploy/table.mjs write` in `museum/`, and a test compares the two.
"Works entered" have a place and a label; a visitor sees a work only when its files are proven as well (`museum/scripts/deploy/proven.json`).
A room named in `museum/scripts/rooms/waiting.json` is packed but stays closed until its pictures are accepted. None waits now.

<!-- table of the packing: scripts/deploy/table.mjs -->
| Room | Archive in `metal-baked` | Sum (first 12 signs) | Uploaded (UTC) | Works entered | Places without a work |
|---|---|---|---|---|---|
| bidri | `bidri-abd9947-lists.zip` | `01973901ae20` | 2026-12-27 16:25 | 12 |  |
| body | `body-70b60ac-wash.zip` | `a18f189871af` | 2026-12-28 01:59 | 60 |  |
| body-up-east | `body-up-east-b41f90d.zip` | `187d39c08f04` | 2026-12-27 18:42 |  |  |
| body-up-west | `body-up-west-b41f90d.zip` | `e68731cc9aff` | 2026-12-27 18:42 |  |  |
| brass | `brass-aa2724c-group2.zip` | `63486078b50b` | 2026-12-27 16:52 | 14 |  |
| bronze | `bronze-017c8ee-group4.zip` | `2a6ebb829e66` | 2026-12-27 19:12 | 35 |  |
| copper | `copper-6ee3cbb-pots.zip` | `7cb6bd6a6527` | 2026-12-28 04:25 | 14 |  |
| crossings | `crossings-2-north2.zip` | `a1f1940548ed` | 2026-12-28 06:20 |  |  |
| crown | `crown-460a50e-warm2.zip` | `8289a1d8c6e7` | 2026-12-27 16:04 | 12 |  |
| field | `field-83907fb-beds.zip` | `6995c7bdade7` | 2026-12-28 05:59 | 50 |  |
| field-up-east | `field-up-east-b41f90d.zip` | `bfeaaf954348` | 2026-12-27 18:42 |  |  |
| field-up-west | `field-up-west-b41f90d.zip` | `4294c9f6897c` | 2026-12-27 18:42 |  |  |
| fire | `fire-caa2140-bowls2.zip` | `bef30853b3bc` | 2026-12-28 04:11 | 9 |  |
| fire-up-east | `fire-up-east-ec5a07d.zip` | `0255932445c9` | 2026-12-27 17:17 |  |  |
| fire-up-west | `fire-up-west-ec5a07d.zip` | `508a36b741f3` | 2026-12-27 17:17 |  |  |
| gold | `gold-2f74940-porch2.zip` | `973055123758` | 2026-12-27 20:54 | 11 |  |
| gong | `gong-458734c.zip` | `32dee9f793a7` | 2026-12-27 13:37 |  |  |
| hold-bridge | `hold-bridge-bbae72c-forks.zip` | `4e5344b6905b` | 2026-12-28 04:05 |  |  |
| hold-east | `hold-east-4a9dd8d.zip` | `cf3c7661c343` | 2026-12-28 02:13 |  |  |
| hold-engine | `hold-engine-2a8a625-1.zip` | `ae534e02bbfb` | 2026-12-28 06:26 |  |  |
| hold-hand | `hold-hand-5cbf358-held2.zip` | `91277781064d` | 2026-12-28 02:09 |  |  |
| hold-out | `hold-out-ec9c7fb-check-open.zip` | `391490285049` | 2026-12-28 02:05 |  |  |
| hold-quiet | `hold-quiet-af1c0b7-1.zip` | `e6c8abf5f67f` | 2026-12-28 06:28 |  |  |
| hold-steam | `hold-steam-24cdd7c-held.zip` | `231434bfba3c` | 2026-12-28 02:59 |  |  |
| hold-water | `hold-water-1815847-1.zip` | `ee48467f0a96` | 2026-12-28 06:27 |  |  |
| hold-west | `hold-west-fd9d50a.zip` | `ed1c1c5d94d2` | 2026-12-28 02:45 |  |  |
| house | `house-6e36c45-halls2.zip` | `38d99d8dd512` | 2026-12-28 04:04 | 48 |  |
| house-up-east | `house-up-east-7861554.zip` | `d1a4a0e85564` | 2026-12-27 23:25 |  |  |
| house-up-west | `house-up-west-7861554.zip` | `b3b026aeb46d` | 2026-12-27 23:25 |  |  |
| iron | `iron-2007665-blade.zip` | `f253bf53b19d` | 2026-12-27 18:02 | 14 |  |
| lamp | `lamp-a85d468-backs.zip` | `53a30355ac0e` | 2026-12-28 00:10 | 49 |  |
| last-steps | `last-steps-39b0b10-walls.zip` | `c5392ff788d4` | 2026-12-27 16:10 |  |  |
| lip | `lip-cdc7819-ledge.zip` | `0803c615a175` | 2026-12-27 20:33 | 26 | `lip-10`, `lip-12`, `lip-14`, `lip-16`, `lip-31`, `lip-32`, `lip-33`, `lip-34` |
| market | `market-3661932-halls.zip` | `3a21135a5cd1` | 2026-12-28 04:00 | 107 |  |
| market-up-east | `market-up-east-ec5a07d.zip` | `e34ce3736ed7` | 2026-12-27 17:17 |  |  |
| market-up-west | `market-up-west-ec5a07d.zip` | `fc9da6f1684b` | 2026-12-27 17:17 |  |  |
| mouth-up-east | `mouth-up-east-6deb5ea.zip` | `ed8f4e552c3e` | 2026-12-27 14:53 |  |  |
| mouth-up-west | `mouth-up-west-6deb5ea.zip` | `73a859d5df80` | 2026-12-27 14:53 |  |  |
| outside | `outside-2-rims.zip` | `601804962558` | 2026-12-27 23:54 |  |  |
| round | `round-d16d741-collars.zip` | `0e7d31c56ccb` | 2026-12-28 04:25 | 12 |  |
| shaft-body | `shaft-body-458734c-5.zip` | `0a03d51a6dfe` | 2026-12-28 03:14 |  |  |
| shaft-field | `shaft-field-458734c-5.zip` | `f20dd0bf6cdf` | 2026-12-28 03:42 |  |  |
| shaft-fire | `shaft-fire-89f7573-2.zip` | `031ee792f2e7` | 2026-12-27 17:00 |  |  |
| shaft-house | `shaft-house-458734c-4.zip` | `83bbd5d3aab9` | 2026-12-28 03:48 |  |  |
| shaft-lamp | `shaft-lamp-0ffc8b4-2.zip` | `aab5831db033` | 2026-12-28 03:34 |  |  |
| shaft-market | `shaft-market-458734c-5.zip` | `a6fa0c4170ce` | 2026-12-28 04:00 |  |  |
| shaft-mouth | `shaft-mouth-dd117a6-4.zip` | `1b610e04eee9` | 2026-12-28 04:56 |  |  |
| shaft-sky | `shaft-sky-458734c-4.zip` | `9e6dbfd5d3f7` | 2026-12-28 04:18 |  |  |
| shaft-voice | `shaft-voice-458734c-4.zip` | `054a083b17ae` | 2026-12-28 03:57 |  |  |
| silver | `silver-d561fb5-group.zip` | `eb1a08595e97` | 2026-12-27 13:26 | 23 |  |
| sky | `sky-d30fb7a-check-open.zip` | `9df72ff4ef68` | 2026-12-27 21:13 | 31 |  |
| sky-up-east | `sky-up-east-7861554.zip` | `0eff6889ae69` | 2026-12-27 23:25 |  |  |
| sky-up-west | `sky-up-west-7861554.zip` | `90875977f8b9` | 2026-12-27 23:25 |  |  |
| thread | `thread-7bdfe11-calm-check-open.zip` | `746af95df368` | 2026-12-27 18:02 | 15 |  |
| voice | `voice-8fb80bb-leaf.zip` | `cd3e0339627d` | 2026-12-28 03:29 | 48 |  |
| voice-up-east | `voice-up-east-b41f90d.zip` | `c04edc59350a` | 2026-12-27 18:42 |  |  |
| voice-up-west | `voice-up-west-b41f90d.zip` | `eb0f84dd49ef` | 2026-12-27 18:42 |  |  |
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
