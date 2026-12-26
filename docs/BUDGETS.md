# Budgets

The slowest machine decides: the small graphics chip of an ordinary notebook. One picture may take 33 ms there, which
gives 30 a second.

## Triangles

| Part | Budget |
|---|---:|
| A bell from inside | 120,000 |
| The same bell from its neighbours or from the bridge | 24,000 |
| Half a ring | 70,000 |
| The Round | 90,000 |
| Shaft wall, gong, post | 70,000, 30,000, 24,000 |
| Great bell from outside, its hollow, the seven outer rings | 90,000, 60,000, 56,000 |
| Crown | 120,000 |
| One view in all, with its works | 400,000, nowhere more than 650,000 |

With the works of 26 December two worst views are over the last limit: 739,000 in a bell, with one work
close before the eyes, and 685,000 at the chain and gate, where 66 works are counted from afar. That is still to be mended.

These are the design's figures. `room-check.mjs` turns red when a bell has more than 132,000 triangles or its far shapes
more than 27,000. For rooms made of several halves it has wider limits, written in the file.

## What the room check allows

| Measure | Limit |
|---|---:|
| Surface without light of its own | 1 % |
| Black places in the looks | 1 % |
| Floor taken by furniture | 15 % |
| Walk to a furniture outline | 0.45&nbsp;m |
| Meant openings in the shell of a bell | 5 % |

By the rule of the museum a room has at most 36 live lamps; all others are only in the baked light.

## Light and reflections

| File | Size |
|---|---|
| Light of a bell or the gate | 2,048 x 2,048 |
| Light of the Round, the lamps, the crown | 4,096 x 4,096 |
| Panorama | 2,048 x 1,024, or 4,096 x 2,048 near polished metal |

## Works

<!-- works:weight -->

| Shape of a work | Triangles on average | All works together |
|---|---:|---:|
| From afar | 4,776 | 28 MB |
| From near | 46,254 | 287 MB |
| Right before the eyes | 265,425 | 1,031 MB |

<!-- /works:weight -->

A visitor is meant to see nearly all works in their far shape, a few near ones in the near shape, and only the one work right
before the eyes in full.

## What it costs

Measured on the small Radeon chip of a notebook with the museum of stone: about 5 to 6 ms for each million triangles, and
about 20 ms for the points of the picture. For the views of this museum that means about 21 to 24 ms. **This is an estimate
until the rooms run in the museum**; no time is published here yet. The count for every place of the
walk is in [`COST.md`](../outbox/9/design/COST.md).

## The first rooms

Their light is finished; they are now being tuned in the walking museum, so these figures may still change.

| | Gold Bell | Brass Bell |
|---|---:|---:|
| Bake | `gold-9a7034b` | `brass-d26c9f4` |
| Triangles, inside | 119,798 | 119,465 |
| Triangles, middle distance | 102,152 | 102,710 |
| Triangles, from its neighbours | 22,038 | 23,972 |
| Live lamps | 32 | 31 |
| Surface without light of its own | 0.00 % | 0.00 % |
| Archive | 38.1 MB | 28.0 MB |

The archive holds the light in full precision. What a visitor loads is packed smaller.
