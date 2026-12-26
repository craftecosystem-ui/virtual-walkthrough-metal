# The three low rings: House, Market, Field

Shapes, skins, light and pictures of three ring galleries, one room each (`house`, `market`, `field`); each room holds both halves and the two halls before the gong. All sizes come from `design/plan.json`.

## Ideas

**House, a home at evening.** The works lie on fourteen great swings, on cushions, as things lie at hand in a house. Seven bays a side, each under half a beaten bowl whose scales are the fans of the shaft's own panel; the fires in the hearths are the light of the room, on a floor of polished red oxide.
At each of the four doors one looks first at a whole swing with its works, hung across the ring from a beam between a pillar and a post; behind it the others follow, each with its own chains and its own board.
Held back: before the great fire of the west hangs a thirteenth swing in its true size, empty, still moving.

**Market, a lane of metal sellers.** Blued steel on cream. Seven open booths a side with a raised roller of steel slats, a counter and a steel awning; six closed shop fronts of locks and bolts stand between them. The lowest ceiling of the whole museum, broken by slits of daylight.
At the door one sees awning behind awning, cut off by the bend.
Held back: the round clearing in the middle, where the great balance hangs from the roof and is level.

**Field, arms laid down.** Tin on red. Walls folded like a blade: eight folds a side, tall, quiet, matt red with tinned ridges. Nothing is crossed, raised or stacked; a blade lies, a helmet rests, and one cold line of light runs along each fold.
At the door one sees one ridge of light after another, never the hall.
Held back: the deepest fold, where red gives way to plain tin and there is only one thing to look at.

## Joints

| Where | What meets | How |
|---|---|---|
| r 11.08 to 11.30, az 0 and 180 | the shaft's gate | the arch of `forms.gate` (half angle 8.5 degrees, spring 2.65, apex 3.32, five lobes), carried 5 cm past the joint |
| r 11.08 | the shaft's bridge | the floor starts under the bridge, 4 mm below it |
| r 21.9 to 22.5 (Field 25.6 to 26.5) | the landing | a door 3 m wide, 3.1 m high, carried 5 cm past the joint |

## Order

`rooms/house/build.py` makes skins and shape (`shape` alone skips the skins), `rooms/house/finish.py` closes the room; the same for `market` and `field`. The machines on GitHub run both and draw the pictures when `job.json` changes. Here: `python skins.py house` (set `SMALL=1` for half size), `python contact.py house`, `python glance.py house x y z tx ty tz`, `python sheets.py house` draws the elevations from the shape, `python faults.py house` tells joints, needles and faces in one plane by the part they belong to, `python budget.py house` tells what is drawn from the heaviest stand with the far half as far copy, `python proposals.py` lists works for the stands. The works of the House and their measured sizes stand in `house-works.json`; `python places.py` hands their places on the swings to `design/plan.mjs`.

Market's cases for coins are frames and felt only: `stands[...].case` in `room.json` gives width, height and depth of the glass box on the stand (0.008 m below `top`), which the page has to draw.
