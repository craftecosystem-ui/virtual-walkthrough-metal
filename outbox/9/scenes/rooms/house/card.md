# Card, House

Not baked yet. What stands here is the shape, the skins and the light of the drawing; the figures of the packed room follow with the bake.

- **Idea:** a home at evening. The works lie on fourteen great swings, on cushions, as things lie at hand in a house. One of them carries nothing: it moves by itself, a few degrees, never twice the same.
- **Metal:** brass beaten into the pots of the pillars, cast brass for the chains, green bronze scales under the half bowls. **Ground:** ochre lime, polished red oxide with thin brass strips.
- **The first swing** (east, by the north door) is finished to be seen from half a metre: cast elephants with a chased cloth in chains of round links, a dark board with brass wire let into its edge, worn and in places sprung out; sewn cushions with folds, stitches and stripes; a chased betel box.
- **Light:** each work has a narrow lamp from the left and a weaker one from the right, more than 35 degrees apart. The pillars have one tall line of light. The fires in six hearths give the red on wall and floor.
- **Works:** 38 of 47 are entered, by name in `design/works.json` and `scenes/rings/house-works.json`. Open: east 6, 8, 11 and 13, west 4, the stand in the north hall, and the three new places east 22 to 24, whose works are not measured yet. These are plain stand-ins and must not be baked.
- **How they lie:** the cloth gives under a work. What stands on feet has a small turned board, what is round below sits in a ring of wound cloth.
- **Mirrors:** none of the building's metal needs a true one. The floor is polished; it holds as a dull red floor as well.

## For the engine, in `room.json`

- `panoramas`: eight places, both halls and, on each side, the swing by the north door, the great fire and the swing by the south door.
- `shaded`: the 22 lamps under bowls, with their radius.
- `blocked`: the outlines of the swings, so that nobody walks through a board.
- `motion.json` and `swing.ts`: the empty swing. Its shadow is a soft patch that moves with it, not a baked one.
