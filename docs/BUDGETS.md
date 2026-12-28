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

With the works of 26 December one worst view is still over the last limit: 727,000 in a bell, with one work
close before the eyes. The chain and gate, where 66 works are counted from afar, came down to 573,000.

These are the design's figures. `room-check.mjs` turns red when a bell has more than 132,000 triangles or its far shapes
more than 33,000 (the aim stays 24,000). The Iron may have 135,000 with its rest for two arms. Gold may have 240,000 near by as long as no view draws more than 150,000 of them. With their groups Copper may have 162,000 near by and Brass 170,000, and one view may draw all of it.
With their groups Silver may have 131,000 and Sky 150,000, and no single view there may draw more than 120,000. For rooms made of several halves it has wider limits, written in the file. The Field may
have 300,000 near by, the Voice 320,000 and the Body 335,000 with their groups, both halves together, as long as no view draws more than 150,000 of them at once. The Market may have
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

Measured on the small Radeon chip of a notebook with the museum of stone: about 5 to 6 ms for each million triangles, and
about 20 ms for the points of the picture. For the views of this museum that means about 21 to 24 ms. **This is an estimate
until the rooms run in the museum**; no time is published here yet. The count for every place of the
walk is in [`COST.md`](../outbox/9/design/COST.md).

## The first rooms

Their light is finished; they are now being tuned in the museum's program, so these figures may still change.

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
