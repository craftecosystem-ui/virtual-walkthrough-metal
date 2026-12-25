# Card of the Silver Bell

State after the seventh round, 25 December 2026. Light and pictures are previews.

| | |
|---|---|
| Metal, ground, shape | white silver; black silver behind the fronts, which ends above in one drawn line of bows; pale silver with pitch behind the backs; pitch on the floor; slim stands of black metal with inlaid silver; four lobes, four slits |
| Maker's trace | drawn lines, matting punches, planishing blows, pitch in the hollows, rolled wire over the joints, tarnish at the slits |
| Works | real: the Table Fountain (1), the plate with a winged griffin (2), the dish with the king hunting lions (6). Plain bodies of true size on 3, 4, 5, 7, 8 and 9 until those works are cleared. 10 and 11 have no work |
| Triangles | near 106,000, middle 44,500, far 23,300 (budget 120,000 and 24,000); without the works |
| In a view | 62,801 at the door, 14 draws; about 26,000 when drawn all from the middle list; counted without what walls hide, without works |
| Materials | 15, one a point; looks per point: colour, rough, metal, relief, light, capture |
| Wall pictures | four at 3,072 x 2,612, 4.6 mm a point; packed weight not measured yet |
| Mirrors | none real; one stored panorama |
| Light | 2,048 x 2,048, 24 samples; 1.9 cm a point near by, 4.6 cm in the coarsest tenth |
| `room-check` | three lines about skins, explained in `room.json` under `known`. One line about the sky through the shell: these are the four slits. `slits_test.py` finds 1,403 open looks, none of them outside a slit, and fails as it should with one sheet taken away |
| Joints, needles, one plane | about 27, 141, 37 pairs. Joints lie under the wires between wall and crown; needles on the underside of the floor, unseen; pairs are mostly crossings of the silver lines in the floor |
| Darkest tenth (linear) | 0.021 at the door, 0.045 looking back, 0.033 looking up |
| Is it white? (`white.py`) | the walls yes: red over blue -0.31 stops at the door, -0.25 looking up, -0.32 looking back, nothing brown. The test does not fit pictures with the evening sky in them |
| Seen from | the Round, the bells beside it, the outside: from the plan, not looked at |
| Time on the Radeon | not timed yet |

## The three weakest things

1. The light does not move: the pellet and the four blades stand still. `ROOMS.md` promises `moves` by degrees in a second, but `house.ts` turns such a part once, like a leaf, and stops. The pellet is a mesh of its own and ready for it.
2. The far half of the black floor still takes some red from the evening sky.
3. The outside of the bell has its slits but bare metal round them, and nobody has looked at it from a bell beside it.

## Pictures

`1-griffin`: first round. `2-pitch`: second. `4-lip`: fourth. `5-back`, `5-edge`: fifth. `6-door`, `6-up`, `6-slit`: sixth. The number is the round.
