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

## The coppersmith's stock

Two curved banks of boards on both sides of the way from the door at 66 carry the stock of a coppersmith, highest at the outer ends: water jars, cooking pots, handi, lota, a kalsa, trays and cups. They stand in groups that touch, some leaning or lying, with gaps between the groups; a tray and ladles hang on the front. At the inner end of the one bank stands a pile of cooking pots, at the other a pile of trays under a water jar. They are drawn, not yet baked.

- **One sign for the whole group: "Modelled for this museum after everyday forms".** None of these vessels is a historic work, and none gets a label of its own. On the sign only names that a photograph bears out are used: lota, handi, kalsa, paraat (tray); all others are called by plain words: water jar, cooking pot, cup, ladle.
- **Five spots are kept for works,** each on a low copper disc: `wait-W1`, `-W2`, `-W4` on the upper step, `wait-W3`, `-W5` on the lower. Until a work comes, a piece of our own stands there; it goes when the work arrives.
- **W4 is for a shield with an owl** (met315119): a holder carries it by its bare edge alone, a plain plate stands 6 mm behind it, and a lamp from the visitor's upper left strikes it almost level with its face. No game with it.
- **W5 is for a copper ingot** of 28.6 kg (met248493): a rest with two feet and a bar, leaning back by 15 degrees.
- **The high bracket is for a prayer wheel** (b4528bbe, sacred): a plain round shelf on a curved arm on the bare wall at bearing 207, far from both doors. Its foot is at 4.75 m, because the floor runs to the wall and 3.5 m would let a visitor's eyes come within 2 m; at 4.75 m they stay 3 m away even straight below. Nothing hangs above it and no vessel stands under it. No game.
- Shapes in `group.py`, about 44,900 triangles near. Two skins of its own: `hammered`, one picture with three coppers in fields one above the other (`bright`, `beaten`, `fired`), and `board`.
- Way: 1.5 m or more on both sides of the line from the door to the middle, 1.88 m to the great vessels.

Photographs looked at for the forms; none is used in the room:

- lota: [Walters 54.563](https://commons.wikimedia.org/wiki/File:Indian_-_Lota_(Water_Jar)_-_Walters_54563.jpg), public domain; [brass lota](https://commons.wikimedia.org/wiki/File:Vintage_brass_lota_3.jpg), CC BY-SA 4.0
- cooking pot with a broad band: [copper pot](https://commons.wikimedia.org/wiki/File:A_pure_copper_water_storer_pot_2.jpg), CC BY-SA 4.0
- handi: [copper handi](https://commons.wikimedia.org/wiki/File:Handi_cooking_vessel.jpg), CC BY 3.0; [handi of clay](https://commons.wikimedia.org/wiki/File:Handi_1.JPG), CC0
- kalsa, a jar with straight walls and a conical shoulder: [Kalsa, copper jar](https://commons.wikimedia.org/wiki/File:Kalsa-_Copper_jar.jpg), CC BY-SA 4.0
- tray: [paraat with a lota](https://commons.wikimedia.org/wiki/File:Paraat_%E0%A4%AA%E0%A4%B0%E0%A4%BE%E0%A4%A4_06.jpg), CC BY 4.0
- water jars, round with a neck: [Bhaddu](https://commons.wikimedia.org/wiki/File:Brass_pot_Bhaddu_(%E0%A4%AD%E0%A4%A1%E0%A5%8D%E0%A4%A1%E0%A5%82)_2.jpg), CC BY-SA 4.0; [pot from Arakot](https://commons.wikimedia.org/wiki/File:View_of_traditional_pot_from_Arakot,_Uttarakhand.jpg), CC BY-SA 4.0; [women with water pots, Udaipur](https://commons.wikimedia.org/wiki/File:Udaipur,_kvinner_henter_vann_i_skinnende_messingkar_(5257468872).jpg), no known restrictions
- large cooking pots: [brass cooking pot](https://commons.wikimedia.org/wiki/File:Vintage_brass_cooking_pot,1.jpg), CC BY-SA 4.0, for the shoulder and the collar; a much smaller pot

For the cup and the ladle no photograph has been compared.
