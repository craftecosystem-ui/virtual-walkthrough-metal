# The Dancer

Eight crafts open into one flower. The great bell ends in a lip at 67.2 m, and out of it eight leaves lie open round the hall: iron, bidri, silver, gold, copper, bronze, brass and thread, each above the bell of its own craft. In the middle the dancer stands against the evening sky, in the light of a ring of small oil lamps: they answer the ring of flames he dances in.

- **Leaves**: 22 to 24 m long along their line, no two alike in length, height, belly, breadth and curl of the tip. Thin bright bead round the edge, nine veins raised as if chased from behind. Each foot stands in the low wall and rises steeply, clear of the roofs over the landings (`leaf-feet.json`).
- **Handwork** (`work.py`): each leaf is worked as its bell is. Copper: blow beside blow of the hammer. Bronze: raised lines and a rope, cast. Brass: bosses, great ones as shapes, small ones between. Thread: an open net of twisted threads, the sky stands in its meshes. Iron: lapped sheets with rivets. Bidri: silver flowers in black. Silver: chased lines on a pricked ground. Gold: scales edged with grains. `python see.py sheet.jpg` draws all eight side by side; with `SKETCH=4` it needs little memory.
- **Dark and bright**: iron and bidri stand towards the night in the north-east; the evening lies on copper, bronze and brass. Thread and iron, the two beside the dancer as one comes in from the south, are kept a third darker, so that he is the brightest thing in the room.
- **Hall**: dark floor, a ring of sand that comes up with the gong, a low wall at 12.24 m, two doors to the last steps.
- **Ring of lamps**: 72 small open oil lamps of brass at 4.72 m from the middle, on the fixed floor, 4 cm high: they stay when the gong comes. Inside them a dark polished band belongs to the gong's table, outside them the polished floor: in both the flames stand a second time. Lamps only, nothing is laid beside them.
- **Stands**: one slim foot, one disc, at most 1 m high; only the dancer stands higher, at 2.28 m, so that from the door his whole ring stands clear of the hood over the landing behind him. A stand is there only when its work is there (`COME` in `shapes.py`).
- **Above**: the seven great rings.

`shapes.py` also draws stand-ins for what other makers build (the great bell with its lowered shoulder, the roof over the last steps, the rings, the clouds). They serve the drawings only and are not part of the room.
