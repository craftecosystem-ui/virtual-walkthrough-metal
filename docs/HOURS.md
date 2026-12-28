# The hours of the day

Every visit begins in the evening, unless the curators publish another hour (“The hour a visit begins in”) or a link names one. Day, evening and night, clear sky, rain and storm are a choice in the bar and in the settings; the keys 1, 2 and 3 choose the hour (beside the carillon they play its bells), and F takes up the lamp one carries. An hour or a weather appears there only when it has been seen at every open place on Low, Medium and High (`OPEN` and `SKIES` in `museum/src/metal/sky/sun.ts`). A link that names an hour begins at that hour. The film keeps the hour the visitor has.

The evening is the hour every room was baked in. Another hour is made from it: the evening's own sky and sun are baked once more, alone, on the packed shapes, taken out of the stored light, and the light of the other hour is put in their place. What the lamps give stays. That is right only if the same bodies stand round the room, and the same sky over it, as when its light was baked. This table is the one place where they are written down.

## Bodies and sky round each room

| Room | Archive | Round it by evening | The evening's sky and sun | Round it by day besides |
|---|---|---|---|---|
| Outside | `outside-2-rims.zip` (baked on `outside-2-wares`, which has the same light coordinates and light) | the eight inner bells, the seven rings | sky 1, two soft lights (222°, 40° high; 112°, 7° high), sun 292°, 3° high, 9° wide | The Hold: hull, decks, bridges |
| Lip | `lip-cdc7819-ledge.zip` | the outside | its painted clouds (`sky-1.npy`) at 2.55, sun 292°, 3° high, 9° wide | The Hold |
| Crown | `crown-460a50e-warm2.zip` | the great bell up to 67.2 m, without its closed shoulder; the rings; the thread petal is pierced | sky 1, sun 285°, 3° high, 3° wide | nothing |
| Crossings | `crossings-2-north3.zip` | the eight inner bells and the core | sky 1, sun 285°, 7° high, 3° wide | the outside; The Hold |
| The Hold: `hold-bridge`, `hold-east`, `hold-west` | `hold-bridge-bbae72c-forks.zip` (baked on `hold-bridge-bbae72c`; the light and panoramas are the same files), `hold-east-4a9dd8d.zip`, `hold-west-fd9d50a.zip` | the hull, the other decks and bridges, the works on the deck, a stand-in for the Lip, the inner bells and the core (simple shapes), a sea of clouds 46 m below | sky 1.516, sun 285°, 7° high, 3° wide, 0.758 strong | the outside |
| The hull from outside: `hold-out` | `hold-out-ec9c7fb-check-open.zip` | the decks and bridges, the inner bells and the core, the sea of clouds | sky 1.516, sun 285°, 7° high, 3° wide | the outside |

The eight inner bells are the far shapes of the archives in force on 27 December 2026: `copper-6ee3cbb-group`, `bronze-017c8ee-group4`, `brass-aa2724c-group2`, `thread-7bdfe11-calm-check-open`, `iron-2007665-blade`, `bidri-abd9947-lists`, `silver-d561fb5-group`, `gold-2f74940`. The crossings were baked with simpler stand-ins for them. That they stood round the outside too is concluded from its stored light: without them the evening's sky alone is brighter than what is stored on 8.6 % of the core, with them on none of it. The newest script of that bake that is kept does not name them.

- **The seven rings swing.** They throw no shadow in the sun of the day, because a stored shadow would stand still while its ring moves on. In the soft light of the sky they stay. The rings themselves have an even share of the sun on all sides. They keep the same course at every hour. Until 28 December 2026 they lay down flat at night, which took them out of the Crown's sky and did not fit the light, baked with the rings upright. The plan's one ring of fire behind the dancer is not built: it needs all seven tilted together about the east-west axis, and light baked for that.
- **The day's sun** stands at 140°, 42° high.
- **Not beside the Lip:** the furnaces and the steam engine on the decks of The Hold.

## Rooms whose light is the same at every hour

House, Market, Field, Voice, Body, Sky, Lamp and Fire lie in the closed core. No open air is seen from them, and their light stays. The eight inner bells are lit by their own lamps and keep their light as well. Through their doors, and from the Round, the steps, the treasury and the gong's hall, one sees the open air at its hour.

## The files of an hour

Each open room has one more archive, `<room>-<bake>[-<form>]-hours.zip` (without the `-check-open` that the hull's own archive has in its name), with a folder `night` and a folder `day`. Each holds the light picture and the panoramas under the evening's own names and in the evening's sizes; there are no shapes in it. Its sum stands as `hours` beside the room in `museum/scripts/deploy/sources.json`. A visitor loads only the hour that is chosen.

- **Night** is as bright as the evening, in the colour of the moon. The lamps stay as they are, so floors, ways and works lose no light.
- **Day** is what the lamps give, with the sky and the sun of the day added.
- **The panoramas** take their shapes from the evening's picture, with the light those shapes have at the hour, and their sky from the hour itself. Round the great bell the evening's pictures also hold three soft lights that its metals mirror: 222°, 40° high; 112°, 7° high; 131°, 8° high. At night they stay, in the moon's colour.
- **The drum of the great bell** mirrors the evening's glow at the horizon, which the night does not have. By night the engine gives it a glow of the same strength in a warm colour (`DUSK` in `museum/src/metal/engine/metal.ts`); its brightness at five places then lies within 10 % of the evening's.
- **By day the air is clear and the eye narrower.** 85 % of the evening's haze is gone (`CLEAR_DAY` in `glsl.ts`), and the open air is shown at 0.8 of the exposure (`DAY_EYE` in `hours.ts`), the crown darker again, each skin by its own share (`SUNNY`): its deck, its dark leaves and the two with their back to the sun (gold, silver) 0.84, copper 0.75, bronze and thread 0.56, brass 0.37. The brass leaf turns its inner side to the sun and has four times the evening's light there; only so is it gold and no cream.
- **By night the deck of the Lip is shown at 2.5 of its exposure** (`MOONLIT` in `hours.ts`, by the names of its two places, `lip-east` and `lip-west`). Its baked light is as bright as by evening, but it is dark metal and mirrored the glow in the west; without this its median fell from 15 to 4 of 255. The floors of the two decks of The Hold have 1.3 for the same reason: the lamps under the great bell reach them, so they lose less.
- **Single points of the hull's night panoramas** (at most 0.17 %) had lost all their red where the evening's glow was taken out, and stood there as teal dots at edges. They have the mean of their sound neighbours.
- **The floors of the crossings by day** keep the share of the open sky that they have by evening, in the colour of a clear sky (`zenith` in `rooms.json`, branch `day-trial`). The evening was baked without the great bell overhead; with it the lamps alone would light the floor by day, and it would look olive beside the evening and the night. This is chosen for the look and is a little brighter than a strict reckoning.
- **High on the drum at the crossings** the evening's panorama mirrors blue sky where the great bell now hangs. What is bluer than red there takes the colour of the bell's hollow at the same brightness (`under_bell` in `caps.py`, branch `day-trial`). It is 1 to 2 % of each picture.
- **A bolt** fades over its last tenth and lights the cloud in which it ends.
- **Lightning** lights the sky alike just above and just below the horizon, and by day rain fills the air less than half as thickly, so that the great bell is seen through it (`wet.ts`).
- **The packer refuses an hour** in which a lamp or a soft light of the evening's panorama is missing (`museum/scripts/rooms/hourly.mjs`).

## How it is tested

- **The evening stays as it was.** `museum/scripts/look/hours.mjs` draws ten places on Low, Medium and High in the version before and the version now, with every picture held in the same size and every clock at rest, once with and once without reflections. Any difference at any point is a failure.
- **The bodies fit.** Where no lamp reaches, the stored light is the sky's share alone, so the lowest tenth of stored light over that share lies near 1 (0.85 to 1.25 holds). It says nothing where lamps reach every point, as at the crossings.
  - **Exception "lamps reach every point": `hold-bridge`, `hold-east`, `hold-west`.** The limits do not apply there. On the east deck the lamps give 97 % of the light (a coarse bake of 28 December 2026), and the lowest tenth lies at 2.86. Asked instead: the lamps give more than 90 % of the light, and the sky alone is brighter than what is stored on less than 0.5 % of the points. `weigh.py` stops where either fails.
  Beside each picture a mask shows where the share is brighter than what is stored (blue) and where light is stored that the sky does not explain (red: a lamp, or a body too many).
