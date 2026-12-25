# The Crossings: card

Rooms `cross-0` to `cross-7`; one file, `covers` all eight. Idea in `idea.md`, where things come from in `sources.md`.

- **What is ours:** eight rounds (r 2.30 m at 28.75 m from the axis), sixteen bridges up to 6 cm over the edge of each bell's floor, the rails, the shoe on the causeway's deck, and at `cross-0` and `cross-4` the porch between the core's outer door and the round.
- **The porch:** a low arch in a square moulded frame, 2.40 m wide, 2.11 m high at the sides, 2.42 m in the middle, from r 25.86 to 26.43, sill from r 25.86. The frame covers the core to 1.46 m on both sides and 2.68 m high over its whole width, and so laps the square end of the stairs' passage (2.63 x 2.55 m at r 25.90) by 13 cm. `joins/joins.py mouth <folder>` measures it.
- **Rails:** closed towards the core at `cross-1, 2, 3, 5, 6, 7`; open at the bridges, at the two core doors and at the causeway.

## For the engine

- `steps.json`: parts `c0` to `c7`, near under 6.4 m, middle under 17 m, far beyond. Most drawn from any stand: 27,883 faces in one picture 90 degrees wide, 48 meshes; `fire/steps.js` shows them.
- `treads`: for each bridge its outline on the floor, its metal and the round; `sounds` gives a name for the sound and the bell's note; everywhere else `plate`. The sounds are not made.
- `rises`: from, to, half breadth and height in the middle of each bridge; height = `high` x sin²(pi t).
- 152 small lamps in the rails and a hooded lamp over each of the two core doors, in `lamps`.

## Numbers

- **Final bake 3356738** (`crossings-3356738.zip` and its skins in the release `metal-baked`): room-check holds, 0.32 % of the surface without light of its own.
- Faces near / middle / far: 162,834 / 43,518 / 8,016; near and middle are never all drawn together.
- Kept in `pictures/`: `doorway`, `rail`, `down`. The dark field in the doorway is the bell's closed wall of the shared backdrop.

## Not done, not seen

- Not tried in the engine. The other rooms do not lie beside it yet: bells and core in the pictures are the shared backdrop.
- The backdrop still draws the rounds as plain discs; the pictures leave them out.
