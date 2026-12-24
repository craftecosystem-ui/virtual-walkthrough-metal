# The Fire and The Ironworks: card

Rooms `fire-hall-north`, `fire-east`, `fire-hall-south`, `fire-west`; one file, `covers` all four. Idea in `idea.md`, claims with links in `sources.md`, elevation in `sheets/elevation.svg`.

## The lamp from below: what I changed, in writing

- Old: hidden lamp `at [0, -8.9, 0]`, 2340 / 1120 / 410 W, 15 x 15 m, spread 140. It leaves the fire's `beams`; no hidden lamp stands in for it.
- New: a real bed of embers in the pit, r 1.86 to 10.9, 1.78 m under the floor (y -10.78), same colour ratio 1 : .479 : .175.
- Reckoned (`reckon.py`, straight paths, 2 million rays): 68.1 % of the old lamp's light goes through the mouth (r 10.8 at y 0), 37.8 % of the bed's. For the same light through the mouth the bed needs a mean radiance of 3.70 / 1.77 / 0.65. `skins.py` measures its own glow picture and sets exactly that, so a new pattern of embers never changes the strength.
- Not in the reckoning: light that comes back from the pit's lining, the charcoal heaped on the bed (which hides a little of it), and Blender's own scale of area lamps.
- For the makers of the Round and the shaft: drop the lava disc (r 10.2 at y -8.7) and the hidden lamp once this room is loaded; the pit's bed and lining up to y -0.9 are mine. While this room is not loaded (seen from above only), keep the lamp.
