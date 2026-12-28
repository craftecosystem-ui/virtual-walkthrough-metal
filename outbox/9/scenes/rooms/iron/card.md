# Card of the Iron Bell

State on 26 December 2026. The bake is `iron-2007665.zip` in the release `metal-baked` (SHA-256 27e6a4a14e78f36322251471817111b3d79b02854a5400fe7f7418f6adf74c6d), its skins are `iron-2007665-skins.zip` (acf7e21737efa68ee6d52630d4c72f7ffa52a06fa1ee8f949ad268eebb83756c). The two belong together; `iron-29e252b`, `iron-8a9852c` and every older bake of this room are out of date.

**In use.** `iron-2007665-blade.zip` (SHA-256 f253bf53b19d2b7e0ae2fb72d8f4ffa0e8bb5ed8ac80abab6b99b2c3359d2d30): what the next lines say of `iron-2007665-arms`, with a back of the blade that can be read and the enlarged hammer head moved 2.7 cm forward and turned by 6 degrees, clear of the blade.

**Before it.** `iron-2007665-arms.zip` (SHA-256 41b0ec541b9b9b6c57ed88eebf1ed1a463e055f6ab42d6bfad7435632d3404b4) is the same bake with a forged rest beyond the helmet put in: a tulwar on two hooks (iron-12) and the head of a spear on two pegs (iron-13). 134,647 triangles near of 135,000, middle step 92,757, far 23,414. Its room.json holds 43 lamps; `beams.json` has 49. The table below tells of the bake before.

| | |
|---|---|
| Metal, ground, shape | Forged iron sheet, lapped and riveted, over a floor of riveted plates; rounded square, 13.4 m high |
| Furniture | A square bar, 74 cm thick, split hot into four arms that spread up to 6.6 m; three smaller split bars whose leaves carry the works; the anchor of the USS Monitor free in the middle on a block with the waist of an anvil |
| Places | Eleven stands with twelve works, hammer and hardy share iron-10; five works with an enlargement; no stand-in, no empty stand |
| The moment | From the marked spot, 3 m from the middle, all 329 punched holes are open at once; reckoned, none is hidden |
| Triangles | near 131,629 of 132,000; middle step 91,403; far 22,698 |
| Meshes | 37 near |
| Seen from the door | 96,889 triangles, 37 draws, without the works |
| Lights | 46 beams in `beams.json`, two of them without a gleam; the bake itself holds 41; the lamp under the dome stands in `lamps` |
| Light picture | 2048 x 2048; one point is 2.7 cm in the middle, 5.5 cm for the coarsest tenth; 256 samples for every piece |
| Shadow map | the floor, four lamps |
| Room check | holds, with light and six panoramas; 0.00 % of the surface has no light of its own |
| Brightness from the door | median 33 (aim 32 to 60); 12 % of the picture under 16 (at most 25 %) |
| Joints | 243 T-joints, 2,207 needle faces, 641 pairs of faces in one plane |
| Blocked | 25 outlines, 1.1 % of the floor |
| Weight | shapes, light and panoramas 77.8 MB, skins 345.3 MB, as they lie in the release, not yet packed for the web |
| Time on the graphics card | not timed yet |

## Enlargements

An enlargement is not a work. A small plate before it names the number of times, another one the true piece.

| Stand | Work | Enlarged |
|---|---|---|
| iron-2 | Areca nut scissors | 2.6 times |
| iron-4 | Sword guard | 5 times |
| iron-9 | Lamellophone | 2 times |
| iron-10 | Head of a hammer | 3 times |
| iron-10 | Hardy | 3 times |

## For the engine

- **`beams.json` is the whole list of lamps and holds in place of the one in the bake.** No new bake goes with it: the light stored on walls, floor and leaves stays as it was, only the works and the gleam on the metal change.
- **Exposure 0.** Lamps and glow carry their full strength.
- **Panoramas:** six; `for` in `job.json` names the skins each is meant for. 1 before the anchor. 2 before the leaves at the back. 3 before the eastern leaves. 4 before the western leaves. 5 inside the western door. 6 inside the eastern door.
- **Skin `core`** takes the pictures of `slit` with a glow colour of its own.
- **iron-10** carries two works and has its `case`; the stand is open, without panes and felt.

## The anchor

- `6acb87f8` stands at iron-1 in place of the Muse, which is held back and stands in no picture of this bake. Its scan has no colour: the forged iron is made here, darker in the hollows, without runs of rust. The label says so. It is in no game.
- How bright it is, says the next part.

## The lamps after the bake

Drawn twice without a bake and measured against each work's own file; the last trim of the sword guard, the hardy and the anchor is reckoned from the two drawings, not drawn.

| Work | In the bake | With `beams.json` |
|---|---|---|
| Anchor from the door, against what is round it | 2 darker | about 9 brighter |
| Anchor against its file | 1.10 from the door, 0.96 near | about 1.8 from the door, 1.1 near |
| Sword guard, 5 times | 3.3 | about 1.7 |
| Lamellophone, 2 times | 2.2 | 1.65 |
| Lamellophone, true size | 0.4 | 1.17 near |
| Hardy, 3 times, from the middle | 9.3 | about 1.7 |
| Hammer, 3 times, near | not measured | 1.45 |
| Hammer, true size | 2.1 from the middle | 1.03 near |

The hardy is nearly black in its own file; near by it is at 0.5 of it and reads as a dark piece. More light would whiten it from the middle again. The full picture of the bake shows small far works lighter than a quick drawing does; the hardy is reckoned with that.

## Changed since 29e252b

- **Floor.** The plates run through in one laying. Before, each quarter of the floor was turned and shifted, and the plates did not meet along the diagonals.
- **Light on the stands.** Each arm, bar and side of a leaf is one piece of the light picture, parted at the back; round pieces are turned by `rounds.py`. Measured half a point inside the border, where an eye at 1.62 m can see it from the side of the middle: borders whose light jumps by more than 1.3 times fell from 25.9 m to 8.4 m in all, on stand 5 from 4.6 m to 1.8 m, on stand 2 from 1.1 m to 0.2 m.
- **The right seam.** Seen from below it is the hot seam: its rivets are closed and cool from white at the top to black at the bottom. The dull brown ones are cooling rivets, not holes. The open seam with its light holes is the other one.

## Weakest now

1. The great bar from one metre: the scale lifts at its edges, but its flakes are all of one kind and size, and the cut is brown rather than red above its glowing depth.
2. The dome is one brown grey from the door; only the seams and the lower courses stand out.
3. The hardy is dark near by, in both sizes. The areca nut scissors, seen from the side, are at 0.2 to 0.7 of their file.
4. The numbers sit a little left on their plates, and the one before the sword guard touches the edge of its table.
5. The near list has no room left: 371 triangles under its limit. The file of the lock (`1fce28ba`) is over the limits for works: far 25,640, full 1,157,115 triangles.
6. Of the borders on the stands 8.4 m still jump by more than 1.3 times, most on stand 7 (2.0 m), stand 3 (1.9 m) and stand 5 (1.8 m). The highest figures are at the ring that holds the mace and other thin pieces; in the pictures of the arms and the mace no border shows.
7. On the arms the skin of the hot end stops with a hard edge about 42 cm from the cut. It is an edge of the skin, not of the light, and was there before.
8. The lamp list has been proven in drawings, not yet in the engine.
9. To give the stands finer light, the hall has 13 % fewer points for each metre than in 29e252b; no difference was seen in the pictures compared (arms, middle).
10. No time on a graphics card.

## Pictures

All are from this bake, with its own lamps, before `beams.json`: `look-middle`, `look-door`, `look-anchor`, `look-arms`, `look-bar`, `look-tools`, `look-guard`, `look-mace`, `look-helmet`, `look-floor`.
