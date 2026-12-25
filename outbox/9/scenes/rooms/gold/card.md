# Card of the Gold Bell

State on 25 December 2026: sixteen rounds, the last two only for the lotus and without a bake. The final bake is `gold-4164279.zip` in the release `metal-baked`, its skins lie beside it. **The four pictures `petal-*` in `gold-4164279-skins.zip` are those of commit 1bcc028, all others those of the bake** (SHA-256 3b7a3098ca1ac4365e6726f1f3b6151dabeb86015c89c3fce0645f97b5ab3254). `room.json` is the same for both.

| | |
|---|---|
| Metal, ground, shape | Beaten gold sheet, dark hem, lac red in twelve niches, ear-bell with 24 petals |
| Maker's trace | Rows of grains of slightly unequal size, twisted wire, dark seams beside them, hammer facets of about 11 cm; punched work only beside the ribs and in the drops |
| Held back | The rain of grains and the lotus, seen only when looking up |
| Gold in the picture, round fourteen | door 65 %, look up 94 %, near wall 72 % (points of a gold hue that are not dark) |
| Hue of the sheet in shade, near wall | 36.6 to 38.6 degrees, saturation .85 to .98 by place. Accepted: deep colour in the shade is what gold does when it mirrors itself |
| Metal | F0 of the sheet .98/.765/.35, grains 1.0/.775/.355; roughness .24 to .27, a little more in the seams; facets tilted 4 degrees, from 2.4 to 5 |
| Burnt white, round fourteen | door 0.48 %, look up 0.71 %, near wall 0.73 %; the petals of the lotus none in round sixteen |
| Triangles | near 118,330 of 120,000; middle step 76,970; far 24,693 |
| Meshes | 22 near, one for each skin; nothing left to join before the bake |
| Seen from the door | 61,535 triangles, 20 draws, 45 % of the triangles smaller than 4 points at 1080 lines |
| Seen when looking up | 28,801 triangles, 12 draws |
| Lights | 36 live beams and 25 lamps. 93 are drawn: 44 of them are baked and seen in the panoramas, 13 are only baked |
| Weight | shapes 8.1 MB (near, middle, far); pictures 9.9 MB packed at full size, 3.4 MB up to 1,024 points. Light and panoramas packed: **not measured**, so the 35 MB are not proven |
| Room check, round fourteen | holds, with light and two panoramas |
| Without light of its own | 0.78 % of the surface, none of it black (3.30 % in round thirteen) |
| Joints | 55 T-joints, 144 needle faces under the floor, 96 pairs in one plane |
| Time on the Radeon | not timed yet |
| Works | 3 real (stands 3, 5 and 9), 6 plain stand-ins of true size, stands 10 and 11 empty in the plan |

## The colour of the three real works is in doubt

The coin zen20371912 comes out much darker in its packed file than in the scan; the chain and the watch may be concerned too. The lights on the stands are therefore judged by the room and by the plain stand-ins, not by these three. When a newer archive of works comes, the tools take it by themselves; then the three stands want one more look.

## What each round mended

1. Black ground, white glare in the niches, wires like saw blades, a pink lamp.
2. Warmer ground, larger rain, finer wire; the moulding over the drops came out pink.
3. Dark moulding, orange lamp calmer, caged pearl, skins in true measure.
4. Wall lamps further in, so the outlines of grains read. The room still read as black and red.
5. The ground itself became gold sheet, red only in the niches, the lamp pierced gold.
6. Brighter, with shadows of orange gold. The sheet looked like creased leather.
7. Smoother sheet, calmer crown, clearer rain. The stands and the floor sank into the dark.
8. Stands and floor lit from the lamp, yellower light. The new marks on the sheet looked like woven cloth.
9. Woven look gone, lamps on the works calmer. Blotches like rust on the sheet.
10. One even roughness for the sheet. The wall lamps graze it, and there a small change of roughness is a large change of brightness. Blotches gone, the crown calmer, the bronze core behind the railing.

11. The even sheet looked like orange silk. True gold colour, hammer facets, whiter lamps, a second panorama. New faults: pale halos beside the grains, a glaring crown.
12. The seams are metal and dark, less light on the crown. The shade was still amber: in a closed bell gold mirrors gold again and again and loses its blue.
13. Dim bands with the colour of the evening sky for the sheet to mirror, neutral floor stone, facets of 4 degrees, 36 live lamps instead of 75.
14. The two halves of the sheet under each niche differed by 20 degrees at their joint and showed a bright upright step: now one curve. The bands are a pale yellow-green white, a quarter weaker at the hanging lamp. The lotus has its own gold with half the reflection. The new rule for the light picture.
15. The lotus with 1.0/.71/.29 at .36 of the reflection and roughness .345: no white any more, but the outer edges came out as cream, like porcelain. So much lamp light lies on them that the tone curve bleaches the colour.
16. The reflection of the petals is .24/.16/.03: darker and with less blue than measured gold. This is a choice for the picture, not the value of a real metal. Edges and body are gold now, the shade has the hue of the rope beside it (38 and 40 degrees).

A test of flat patches showed that the tone curve takes only about 2 degrees of hue at the brightness of the shade; the sheet therefore keeps its measured gold. A white ball on stand 10, the red cloth, the skirt and the floor did not turn greenish under the new bands.

`mirror.py` shows a piece of the wall with what it mirrors, before anything is sent to be drawn. It was judged beside a hammered gold disc (see `sources.md`), which has a hue of about 40 degrees and a saturation of .74.

## What the engine must know

- **Two panoramas.** `cap-1` is taken in the middle, `cap-2` 7.6 m from the axis at bearing 45. The wall needs `cap-2`, turned to its own bearing: the band round the hanging lamp faces outwards and is not seen from the middle.
- **The live lamps** are those of the stands, the works, the jewels and the outside of the hanging lamp. `finish.py` of this room leaves the others out of `room.json`; they are in the light picture, and the strips on the floor, the bands, the crown and the soft floor light also in the panoramas.
- **The colour of the panoramas is not corrected.**
- **The drops:** `"drops": "tremble"` with `tremble.glsl`. In the trial in Chrome, with the view held still, 1.23 % of the picture changes at rest and 5.11 % when somebody has just passed.

## Three weakest things

1. The brightest edges of the outer petals are a pale gold (saturation .35, hue 39 degrees), and the petals are a little satin, not mirror-bright (`lotus-16`). Saturation of .35 or more: outer ring 93 % of the face, inner ring 99 %.
2. Fields of the dome that mirror the band round the hanging lamp are still a little pale (saturation .72, before .69).
3. The lip and the drops show their corners from close by.

## Waiting for others

- The engine: the points above, and the time on the small card.
- Six works, and the colour of the three. A late work of the size in the plan needs no new bake; its stand wants one look from close by, because the shadow baked on the cloth is that of the stand-in.
- The bronze of the core looks reddish behind stand 6 (`stand-14`).

## Pictures

Round fourteen: `pictures/door-14.jpg`, `wall-14`, `up-14`, `middle-14`, `stand-14` (a stand-in), `trial-14` (the drops just after somebody has passed, plain light). Round sixteen: `lotus-16`. In `up-14` the lotus is still the old one. For comparison: `door-1`, `door-10`; the chain in `chain-10`.

## Before the next bake

`job.json` draws only two pictures now. The job of the final bake is the one of commit 4164279.
