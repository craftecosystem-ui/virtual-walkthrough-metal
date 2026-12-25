# Card of the Silver Bell

Final state, 25 December 2026. The bake is `silver-0c19645.zip` in the release `metal-baked`; its skins lie beside it as `silver-0c19645-skins.zip`.

| | |
|---|---|
| Metal, ground, shape | white silver; black silver behind the fronts, which ends above in one drawn line of bows; pale silver with pitch behind the backs; pitch on the floor; slim stands of black metal with inlaid silver; four lobes, four slits |
| Maker's trace | drawn lines, matting punches, planishing blows, pitch in the hollows, rolled wire over the joints, tarnish at the slits |
| Works | placed: the plate with a winged griffin (2) and the dish with the king hunting lions (6), from `silver-2.zip` in `metal-works-2`. Stand 1, in the middle, has no work now: the packed Table Fountain does not keep the limit for its light. Proposed for it: the Raft Cup (`a254ffe2`) from stand 9, hammered and chased silver that stands by itself; it still has to be packed and cleared. 3, 4, 5, 7, 8 and 9 wait for their works. 10 and 11 have none |
| Triangles | near 108,150, middle 44,379, far 23,300 (budget 120,000 and 24,000); without the works |
| In a view | 64,933 at the door, 15 draws; 25,926 when drawn all from the middle list; counted without what walls hide, without works |
| Materials | 15, one a point; looks per point: colour, rough, metal, relief, light, capture |
| Wall pictures | four at 3,072 x 2,612, 4.6 mm a point; packed weight not measured yet |
| Mirrors | none real; one stored panorama |
| Light | 2,048 x 2,048, 24 samples; 1.9 cm a point near by, 4.6 cm in the coarsest tenth |
| `room-check` | holds, with no line left to explain. 0.72 % of the surface has no light of its own (allowed 1 %). The shell is shut but for its four slits, which are named as openings (120,900 looks; the slits are 1.8 % of the shell). `slits_test.py` says the same by another way |
| Joints, needles, one plane | 27, 141, 39 pairs. Joints lie under the wires between wall and crown; needles on the underside of the floor, unseen; pairs are mostly crossings of the silver lines in the floor |
| Darkest tenth (linear) | 0.023 at the door, 0.027 looking back, 0.067 at the pellet |
| Is it white? (`white.py`) | the walls yes: red over blue -0.30 stops at the door, -0.32 looking back, -0.25 at the pellet, nothing brown. The test does not fit pictures with the evening sky in them |
| Seen from | the Round, the bells beside it, the outside: from the plan, not looked at |
| Time on the Radeon | not timed yet |

## The three weakest things

1. The light does not move: the four blades from the slits stand still. The pellet turns, once in 180 seconds (`motion.json`, meshes `pellet` and `pole`); its light is baked for the place where it stands at first.
2. The middle stand is empty until a work comes for it; its three lamps were set for the fountain and have to be looked at again with the new work.
3. The outside of the bell has its slits but bare metal round them, and nobody has looked at it from a bell beside it.

## Pictures

The number is the round: `4-lip`, `5-edge`, `6-slit`, `8-back`, `8-back-near`, `8-plate`, `8-up`, `9-fountain`, `10-door`, `10-core`, `10-dish`, `11-pellet`, `11-under`, `12-door`, `12-back`. `9-fountain`, `10-door` and `12-door` still show the Table Fountain, which will not be placed.

The lamps on the stands were set by plain grey balls, not by the works.
