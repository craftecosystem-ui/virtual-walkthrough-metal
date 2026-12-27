# Card, House

Baked: `house-6e36c45.zip` (133.0 MB) and `house-6e36c45-skins.zip` (164.7 MB) in the release `metal-baked`; the room check holds.

- 268,085 triangles near in 57 meshes, 23,398 far; light picture 4096 × 4096, one point of it 2.2 cm in the middle; eight panoramas.
- At the door half of the picture is brighter than 45 of 255, and 14 % is darker than 16.
- SHA-256: `211ba494e83df154253e2f3d55115322c9237a07978fab16cb69abe99063ee9e` for the room, `90a194755f13c74f1d6efb83c96adc593f400e7fa5c74eaa302cb0b0663924ce` for the skins.

- **Idea:** a home at evening. The works lie on fourteen great swings, on cushions, as things lie at hand in a house. One of them carries nothing: it moves by itself, a few degrees, never twice the same.
- **Metal:** brass beaten into the pots of the pillars, cast brass for the chains, green bronze scales under the half bowls. **Ground:** ochre lime, polished red oxide with thin brass strips.
- **The first swing** (east, by the north door) is finished to be seen from half a metre: cast elephants with a chased cloth in chains of round links, a dark board with brass wire let into its edge, worn and in places sprung out; sewn cushions with folds, stitches and stripes; a chased betel box.
- **The other swings** each have chains, board and cloth of their own: rosettes, twisted bars, cast peacocks, turned balls, peepul leaves, bells, horses. A shawl over the edge, a cushion pushed aside or a dent tells that somebody has just got up.
- **Light:** all lamps of the house are lit: broad soft light on floor, wall and vault. Each work has a narrow lamp from the left and a weaker one from the right, more than 35 degrees apart. The pillars are lit by small round lamps in a row. Cool dusk comes through the pierced screens. Flat sheets of light are hidden from every mirror and panorama. The fires in six hearths give the red on wall and floor.
- **Works:** 41 of 47 are entered, by name in `design/works.json` and `scenes/rings/house-works.json`. Free: east 6, 8, 11 and 13, west 4 and the stand in the north hall. Nothing stands in for them: a swing shows an empty cushion there, and the hall has no stand.
- **How they lie:** the cloth gives under a work. What stands on feet has a small turned board, what is round below sits in a ring of wound cloth.
- **Mirrors:** none of the building's metal needs a true one. The floor is polished; it holds as a dull red floor as well.

## For the engine, in `room.json`

- `polished`: the skins of the lac floor and its strips, with the floor's height.
- `panoramas`: eight places, both halls and, on each side, the swing by the north door, the great fire and the swing by the south door.
- `beams.json` beside this card: the lamps the page lights the works by, written by `scenes/rings/aim.py`. It is the list of the bake with eleven more, for the four works on east 18, 22, 23 and 24 that came after it; the baked light stays. Reckoned, not yet drawn by the page.
- `shaded`: the 22 lamps under bowls, with their radius.
- `blocked`: the outlines of the swings, so that nobody walks through a board.
- `motion.json` and `swing.ts`: the empty swing. Its shadow is a soft patch that moves with it, not a baked one.

## Pictures

All five show the bake 6e36c45: `door` (from the north door, east side), `middle` (the first swing with the cast elephants), `west-north` and `west-south` (two swings of the west side) and `embers` (the kettle over its fire).
