# The Copper Bell

**The idea in three lines**

1. *How it is made:* a copper vessel grows from one flat sheet under the hammer. One walks round the room and follows the making: a dish that has been measured and cut, a bowl on its way up at the fire, a finished pot.
2. *At the door:* three vessels taller than a person stand on coppersmiths' blocks. On the left the bowl glows orange and violet over its embers, on the right circles are scribed into the dark middle of the dish, and beside the water vessel in the middle the red pot opens its tinned inside.
3. *Held back:* the works lie inside the vessels and are seen only from the front. Overhead the colours of the fire lead up through five burnished bands to a crown of bright tin, and under it hang the four small steps: sheet, dish, bowl, pot.

**One form:** the round blow. It is small in the vessels, a shallow breath in the wall, a dent in the rows and a ring in the floor.

## The three vessels

| Vessel | What the hammer has done | Works |
|---|---|---|
| Dish, 2.9 m wide | Planished rim with hanging triangles of dents, a divided ring, circles drawn with a compass kept at one width. The scale of the fire is worn paler to the middle | 2 globe (and twice as large), 3 axe blade (and 4.5 times), 12 folding mirror (and 3 times) |
| Bowl, 3.1 m wide | Courses of blows from a sooty bottom through violet and orange to the fresh rim; two riveted rings; embers under an iron trivet | 4 basin, 7 mess tin (and 2.4 times), 8 cauldron, 9 percolator, 10 still |
| Pot, 3.4 m high | Deep red under broad, shallow blows, bands of dents and a row of bosses; tinned inside, with a round window in its side | 5 vase, 6 two vases with cranes, 11 snuff bottle (and 3 times) |

An enlargement is not a work: it needs a label with its number of times. `room.json` gives for each stand `small` (the work, true size) and `large` (with `scale`).

## Wall and floor

- Lip at 2.2 m, top at 16.8 m. Five burnished bands with rows of dents or bosses; between them quiet, deep fields from red to brown and nearly black, and tin at the crown. The walls stay dark between their lamps, so that the works are the brightest things in the room.
- The blows in the wall begin .382 of a blow further in each course, so that they never stand in line and read as ribs. Above the belt they are half as deep.
- The floor is dark polished stone with rings of copper points round the middle, like water that a drop has touched.

## Light and mirrors, for the engine

- Every work has a lamp of its own from above and in front, and a second one from the side, which each vessel has once. The two lie more than 35 degrees apart. All live lamps are in `beams`.
- `captures` in `room.json` names seven places for panoramas; `for` says for which skins each is meant: the middle, inside the pot, before the bowl, before the dish, two at eye height on the walk, one in the dome.
- No smooth metal at eye height: pot, rims and lip carry blows and are not mirror-bright (roughness about .24 and more).
- The floor mirrors, but the room must also hold without that: the floor is lighter than black, and nothing is seen only in the mirror.

## Files

`base.py` bearings of the vessels and places of the works. `vessels.py` the three vessels, holders, lamps, embers. `greats.py` their pictures. `skins.py` wall, floor and water vessel. `build.py` puts the room together. `sheet.py` draws `elevation.svg`. The stands in `design/plan.mjs` (`COPPER`) are the places in `base.py`; if one changes, the other must follow.
