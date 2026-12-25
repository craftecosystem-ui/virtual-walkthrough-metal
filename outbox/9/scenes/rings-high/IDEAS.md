# Voice, Body, Sky: the ideas

**Voice** (gold, 9.6 m). *Made:* the Thatheras of Jandiala Guru in Punjab hammer heated plates of brass and copper into curved vessels, and decorate them with rows of tiny dents (source 1). The outer wall is imagined as a sheet with such dents, struck once and stopped in the middle of its wave.
*At the door:* a wall of gold swings away to the left and right, and the vault climbs over it like the inside of a horn; the edge of the first gong shows in the far swell.
*Held back:* two swells, each with its own gong and a scale of bells between them (east, The Struck), or its own sheaf of horns before a wall of pipes (west, The Blown). Footsteps are answered: rings of brass run out in the floor from every gong, and the engine may brighten them.

**Sky** (night blue metal with brass, 8.6 m falling to 4.2 m). *Made:* steel that is heated runs from straw through purple to blue (source 1). The outer wall is imagined as such a sheet, pierced with stars.
*At the door:* night under a low rim; six slender hoops of brass cross the dome like the hoops of a globe.
*Held back:* the hoops lead round the curve to the south, where the sunbeam falls on the great dial. East, The Heavens: two moons and a globe of rings. West, The Hours: two trains of wheels and a dial.

**Body** (every bead its own metal, 4.9 m). *Made:* the room is shaped like a bead: two cups that meet at a seam, strung on a wire. This is our own picture, not a claim about how any bead is made.
*At the door:* a small round room of copper, a single lit jewel, and the neck of the next bead.
*Held back:* every next bead; the middle one is the largest. East, The Necklace: granules and filigree. West, The Mirror: plain metal and enamel, and a round mirror in every bead.

# Joints, read from `scenes/shaft/forms.py` and `design/plan.mjs`

| | Voice | Body | Sky |
|---|---|---|---|
| Floor, next floor (y) | 29.80, 40.40 | 40.40, 46.40 | 46.40, 56.00 |
| Edge of hall, middle of ramp (r) | 25.9, 28.2 | 25.2, 28.0 | 23.5, 27.3 |
| Skin of the shaft's lattice | gold | copper | night |
| Glow behind it | 1.0 .60 .20 | 1.0 .22 .14 | .16 .32 1.0 |
| Vault over r | 3.4 + 6.2 ((r - 11.3) / 14.6)^2.1 | 4.9 | 8.6 - 4.4 ((r - 11.3) / 12.2)^1.6 |

- The shaft's gate is lined in bronze from r 11.10 to 11.30; its threshold runs to r 11.36, 4 mm above the floor; its raised arch stands out to r 11.33 and laps our wall. Our wall there is flat at r 11.30 and open along the same scallops as in the other three rings (`GATE` in `parts.py`), 9.17 degrees to each side and 3.5 m high. Our floor begins at r 11.30. In Voice the hall's vault is lifted to 3.8 m at the gate.
- The glowing shell behind the lattice stands at r 11.25; nothing of ours comes nearer than r 11.27.
- Halls run from r 11.3 to the edge, 11 degrees to each side of north and south. Galleries run from 13.4 to 166.6 degrees; the wall between is 0.62 m thick at every radius.
- The landings beyond r = edge belong to the ways. The passage from there to our edge is 3.00 m wide and 2.42 m high; the door in the hall's outer wall is 2.90 by 2.35 m, so that the wall laps the passage on every side (`PASS` in `parts.py`).
