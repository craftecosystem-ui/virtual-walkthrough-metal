# The opening film and the guided walk

## The film: one take, 59 s, golden hour
Positions are x, height, z in metres as in plan.json. `make-film.mjs` holds the course and writes `content/film.ts`.

| Seconds | Place and course | First seen, last seen | Sound | Words |
|---|---|---|---|---|
| 0-9 | (-21, 28.5, 53) to (-14, 25.7, 58), about 1 m/s, along the skin | A wall of metal, filling the picture; its seams | The open air | Title at 1-7 s; from 8 s "This wall is metal. It is the outside of a bell." |
| 9-22 | Turns away by the west, sinks over the lip to 5.6 m, up to 5.1 m/s | The edge of the wall, then low sun and clouds; the first links | | 15 s "From its lip a chain leads out over the clouds." |
| 22-37 | South along the chain, 5 m high, sinking to 2 m, about 4.5 m/s | Lanterns on both sides; the round floor at the end | 34 s: one great stroke from behind | 24.5 s "It is a bridge, seventy-three metres long." |
| 37-52 | On the last link at eye height, turns by the east, up to 19 degrees a second | Clouds, then the first ring | The stroke dies away | 37.5 s "This is its last link. Every visit begins here." |
| 52-59 | Stands still, 12 degrees upwards | The whole bell; it stays | | 51.5 s "The great bell. Seven rings turn round it. What hangs inside, you will see for yourself." |

The last picture is the visitor's own first view, so nothing jumps. The film never shows the works, the shaft, the faces of the gate discs or anything inside.
- **Leaving it.** On arrival: a tap, Esc, Enter, Space, any walking key, or the button, which has the focus. From the menu: Esc and "Back to where I stood", which does that.
- **Less motion.** Six pictures (0 s and at each line), each held until the next, joined through the dark in 0.35 s. Nothing moves.
- **Headset.** No flight. Two pictures on the last link, first with the bell behind, then, after a turn in the dark, before it: 18 s, ended by any button, trigger or stick.

## The guided walk
"Take a guided walk" opens a card that asks for the time and offers only lengths that differ. Times are worked out by the robot of the unit tests.

| Length | Stops | Way | Minutes |
|---|---|---|---|
| The short way | 11 | 283 m | 4.7 |
| With half of the bells | 30 | 493 m west, 505 m east | 13.5, 13.4 |
| The whole walk | 83 | 858 m | 36.8 |

- The middle one takes the half of the ring with more open bells, west when equal. The long one takes all eight, clockwise.
- A stop appears only if its room is open: a finished room in `public/rooms/index.json` covers its space. To hold a room back although it is there, put its plan name in `CLOSED` in `tour/guide.ts`. The gong needs `gong` and `shaft`. A way through a closed room, or one longer than 160 m, goes through the dark. With only bidri and crown the walk is those two rooms.
- "Wait for me at every stop" makes it go on only at the visitor's button. The choice has the focus when it opens; `[`, `]`, Space and Esc work as before.
- A stop at a work speaks that work's own label. The new texts have their sources in `sources.json`.

## Checks
`bash run-checks.sh <copy of the museum's folder> check-film [broken]`, and the same with `check-walk`. Use a copy: it lays the files over it. `broken` also plays the broken cases, 14 for the film and 15 for the walk; each must turn red.
The checks know plan.json, not the finished shapes: ornament that stands out farther than the plan says is not seen by them.
