# Budgets

The slowest machine decides: the small graphics chip of an ordinary notebook. One picture may take 33 ms there, which
gives 30 a second.

## Triangles

| Part | Budget |
|---|---:|
| A bell from inside | 120,000; with their groups of furniture Copper 162,000 and Brass 170,000 |
| The same bell from its neighbours or from the bridge | aim 24,000, at most 33,000 for now; the Voice ring 41,400 |
| Half a ring | 70,000 |
| The Round | 150,000 with its group of furniture |
| Shaft wall, gong, post | 70,000, 30,000, 24,000 |
| Great bell from outside, its hollow, the seven outer rings | 90,000, 60,000, 56,000 |
| Crown | 120,000 |
| One view in all, with its works | 400,000, nowhere more than 650,000 |

These are the design's figures, and the museum draws more: many views count between one and two million triangles, for rooms
behind walls are drawn too ([release.md](../museum/docs/release.md#after-the-release), point 3). A view may draw up to 2,000,000. Each view above
a million that is watched has its own limit with its cause in [`heavy.json`](../museum/scripts/look/heavy.json); four of them are above two million. In the opening film up to 1,015,634 are allowed on Low. `room-check.mjs` turns red when a bell has more than 132,000 triangles or its far shapes
more than 33,000 (the aim stays 24,000). The Iron may have 135,000 with its rest for two arms. Gold may have 240,000 near by as long as no view draws more than 150,000 of them. With their groups Copper may have 162,000 near by and Brass 170,000, and one view may draw all of it.
With their groups Silver may have 131,000 and Sky 150,000, and no single view there may draw more than 120,000. For rooms made of several halves it has wider limits, written in the file. The Field may
have 300,000 near by, the Voice 320,000 and the Body 435,000 with their groups and, in the Body, the five great beads, both halves together, as long as no view draws more than 150,000 of them at once. The Market may have
390,000, for its rounder vessels and the group on its nine counters (at most 50,000 of them), and no single view more than 150,000. The House may have 292,000 with its
north hall, and no single view more than 150,000.

## What the room check allows

| Measure | Limit |
|---|---:|
| Surface without light of its own | 1 % |
| Black places in the looks | 1 % |
| Floor taken by furniture | 15 % |
| Walk to a furniture outline | 0.45&nbsp;m |
| Meant openings in the shell of a bell | 5 % |

The number of lamps is not limited: the museum melts all of them into one grid while loading. Every lamp of the scene therefore stands in `beams` or in the panorama; the kit writes the list, and the room check says aloud when metal misses more than a tenth of the light that the drawing gives it.

## Light and reflections

| File | Size |
|---|---|
| Light of a bell or the gate | 2,048 x 2,048 |
| Light of the Round, the lamps, the crown | 4,096 x 4,096 |
| Panorama | 2,048 x 1,024, or 4,096 x 2,048 near polished metal |

## Works

<!-- works:weight -->

| Shape of a work | Triangles on average | The 568 works of the design list together |
|---|---:|---:|
| From afar | 4,177 | 101 MB |
| From near | 80,453 | 1,287 MB |
| Right before the eyes | 252,602 | 3,959 MB |

<!-- /works:weight -->

A visitor is meant to see nearly all works in their far shape, a few near ones in the near shape, and only the one work right
before the eyes in full.

## What it costs

Measured on 29 December 2026 on the small Radeon chip of a notebook, on Low, the step that decides. The limits are 33 ms on average for one picture and
2,900 MB of memory.

| Place | One picture, on average | Memory, at most |
|---|---:|---:|
| The Body | at most 24.6 ms | 2,712 MB with the rides to it |
| Rides of the gong | 24.9 and 26.5 ms | 2,712 MB |
| The Lamp with its round bowls | 22.8 ms | not noted |

On Medium the dearest view measured is out of doors, from the bridge towards the Round: 33.8 ms.

How long a jump takes until one sees a picture, on the same chip, on Medium, one run each:

| Jump | Line | First release | Second release |
|---|---|---:|---:|
| Iron Bell, by its door | 20 Mbit/s | about 91 s, 4 of them black after the cover | 57.1 s, no black |
| Treasury | 20 Mbit/s | about 99 s, 5 of them black after the cover | 68.3 s, no black |
| Iron Bell, by its door | fast | not noted | 8.3 s, no black |
| Thread Bell, by its door | fast | not noted | 8.1 s, no black |

On a machine without a graphics card the same jumps can take minutes. The count for every place of the design's walk is in [`COST.md`](../outbox/9/design/COST.md).

## The first rooms

The figures of these four bakes when they were made. What is packed today, with the groups that came later, stands in the next table.

| | Gold Bell | Copper Bell | Brass Bell | Bidri Bell |
|---|---:|---:|---:|---:|
| Bake | `gold-9a7034b` | `copper-6ee3cbb` | `brass-aa2724c` | `bidri-abd9947` |
| Triangles, inside | 119,798 | 117,693 | 126,895 | 71,172 |
| Triangles, middle distance | 102,152 | 67,064 | 107,049 | none |
| Triangles, from its neighbours | 22,038 | 21,565 | 23,972 | 12,743 |
| Lamps that polished metal mirrors | 88 | 151 | 76 | 57 |
| Surface without light of its own | 0.00 % | 0.00 % | 0.00 % | 0.00 % |
| Archive | 38.1 MB | 91.2 MB | 28.1 MB | 23.0 MB |

The archive holds the light in full precision; that of the Copper Bell also eight panoramas for the reflections. What a visitor loads is packed smaller. The Fire (`fire-caa2140`) is a hall of many parts and is never drawn whole: 363,382 triangles near by in all, at most 149,507 of them at once, and 23,768 from its neighbours.

## The rooms as they are packed

All triangles of a room without its works, as the second and third release have them (`museum/public/rooms/index.json`). No view draws a large hall whole. The Sky is not drawn from its neighbours in a shape of its own.

| Room | Near | Middle distance | From its neighbours |
|---|---:|---:|---:|
| Copper Bell | 172,087 | 95,029 | 30,184 |
| Bronze Bell | 98,627 | 35,600 | 15,038 |
| Brass Bell | 169,144 | 134,045 | 31,288 |
| Thread Bell | 154,900 | none | 22,344 |
| Iron Bell | 134,647 | 92,757 | 23,414 |
| Bidri Bell | 118,964 | none | 15,443 |
| Silver Bell | 127,137 | 45,093 | 23,984 |
| Gold Bell | 235,638 | 136,748 | 33,036 |
| The Round | 155,912 | none | 25,932 |
| The Fire | 376,476 | 144,049 | 23,768 |
| House | 364,030 | 263,120 | 45,805 |
| Market | 459,605 | 340,983 | 34,708 |
| Field | 404,056 | 227,161 | 54,661 |
| Voice | 319,225 | 189,880 | 41,364 |
| Body | 425,924 | 279,953 | 33,509 |
| Sky | 185,447 | none | none |
| Lamp | 200,709 | none | 18,523 |
| The Dancer in the crown | 118,094 | none | 13,812 |
| The lip | 147,570 | 35,989 | 3,748 |
| Crossings between the bells | 162,720 | 43,356 | 8,088 |
| The bell from outside | 246,292 | none | 37,218 |
