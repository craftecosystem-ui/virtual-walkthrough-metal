# The hours of the day

Every visit begins in the evening. Day, night and rain are a choice in the settings, and each appears there only when it has been seen at every open place on Low, Medium and High (`OPEN` and `SKIES` in `museum/src/metal/sky/sun.ts`). A link that names an hour begins at that hour.

The evening is the hour every room was baked in. Another hour is made from it: the evening's own sky and sun are baked once more, alone, on the packed shapes, taken out of the stored light, and the light of the other hour is put in their place. What the lamps give stays. That is right only if the same bodies stand round the room, and the same sky over it, as when its light was baked. This table is the one place where they are written down.

## Bodies and sky round each room

| Room | Archive | Round it by evening | The evening's sky and sun | Round it by day besides |
|---|---|---|---|---|
| Outside | `outside-2-round.zip` (baked on `outside-2-wares`, which has the same light coordinates and light) | the eight inner bells, the seven rings | sky 1, two soft lights (222°, 40° high; 112°, 7° high), sun 292°, 3° high, 9° wide | The Hold: hull, decks, bridges |
| Lip | `lip-cdc7819-ledge.zip` | the outside | its painted clouds (`sky-1.npy`) at 2.55, sun 292°, 3° high, 9° wide | The Hold |
| Crown | `crown-460a50e-warm2.zip` | the great bell up to 67.2 m, without its closed shoulder; the rings; the thread petal is pierced | sky 1, sun 285°, 3° high, 3° wide | nothing |
| Crossings | `crossings-2.zip` | the eight inner bells and the core | sky 1, sun 285°, 7° high, 3° wide | the outside; The Hold |

The eight inner bells are the far shapes of the archives in force on 27 December 2026: `copper-6ee3cbb-group`, `bronze-017c8ee-group4`, `brass-aa2724c-group2`, `thread-7bdfe11-calm-check-open`, `iron-2007665-blade`, `bidri-abd9947-lists`, `silver-d561fb5-group`, `gold-2f74940`. The crossings were baked with simpler stand-ins for them. That they stood round the outside too is concluded from its stored light: without them the evening's sky alone is brighter than what is stored on 8.6 % of the core, with them on none of it. The newest script of that bake that is kept does not name them.

- **The seven rings swing.** They throw no shadow in the sun of the day, because a stored shadow would stand still while its ring moves on. In the soft light of the sky they stay. The rings themselves have an even share of the sun on all sides.
- **The day's sun** stands at 140°, 42° high.
- **Not beside the Lip:** the furnaces and the steam engine on the decks of The Hold.

## Rooms whose light is the same at every hour

House, Market, Field, Voice, Body, Sky, Lamp and Fire lie in the closed core. No open air is seen from them, and their light stays. The eight inner bells are lit by their own lamps and keep their light as well. Through their doors, and from the Round, the steps, the treasury and the gong's hall, one sees the open air at its hour.

## How it is tested

- **The evening stays as it was.** `museum/scripts/look/hours.mjs` draws ten places on Low, Medium and High in the version before and the version now, with every picture held in the same size and every clock at rest, once with and once without reflections. Any difference at any point is a failure.
- **The bodies fit.** Where no lamp reaches, the stored light is the sky's share alone, so the lowest tenth of stored light over that share lies near 1 (0.85 to 1.25 holds). It says nothing where lamps reach every point, as at the crossings. Beside each picture a mask shows where the share is brighter than what is stored (blue) and where light is stored that the sky does not explain (red: a lamp, or a body too many).
