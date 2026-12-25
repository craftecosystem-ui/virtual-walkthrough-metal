# The Crossings: card

Rooms `cross-0` to `cross-7`; one file, `covers` all eight. Idea in `idea.md`, where things come from in `sources.md`.

- **What is ours:** eight rounds (r 2.30 m at 28.75 m from the axis), sixteen bridges up to 6 cm over the edge of each bell's floor, the rails, the shoe on the causeway's deck, and at `cross-0` and `cross-4` the porch between the core's outer door and the round.
- **The porch:** 2.40 m wide, 2.10 m high at the sides, 2.42 m in the middle, from r 25.86 to 26.42, sill from r 25.86. Its casting covers the core's wall to 1.44 m on both sides and up to 2.66 m, so **the opening in the core must stay within 2.80 x 2.60 m**.
- **Rails:** closed towards the core at `cross-1, 2, 3, 5, 6, 7`; open at the bridges, at the two core doors and at the causeway.

## For the engine

- `steps.json`: parts `c0` to `c7`, near under 7 m, middle under 20 m, far beyond; `fire/steps.js` shows them.
- `treads`: for each bridge its outline on the floor, its metal and the round; `sounds` gives a name for the sound and the bell's note; everywhere else `plate`. The sounds are not made.
- `rises`: from, to, half breadth and height in the middle of each bridge; height = `high` x sin²(pi t).
- 158 small lamps in the rails, in `lamps`.

## Not done, not seen

- Not tried in the engine. The other rooms do not lie beside it yet: bells and core in the pictures are the shared backdrop.
- The backdrop still draws the rounds as plain discs; the pictures leave them out.
