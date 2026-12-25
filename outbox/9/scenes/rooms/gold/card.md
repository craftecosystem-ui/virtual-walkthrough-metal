# Card of the Gold Bell

State on 25 December 2026: eighteen rounds. The final bake is `gold-38a9e2e.zip` in the release `metal-baked` (SHA-256 e635edf1b0c142f86f64dd368d4337fecfa62aa1c3e18d07606c0cbcb7156c34), its skins are `gold-38a9e2e-skins.zip` (1a1c366bb1a9b46d919d5b730801e5c6c17bf5097724630097f5dd2b9b448e24). The two belong together; `gold-4164279` is out of date.

| | |
|---|---|
| Metal, ground, shape | Beaten gold sheet, dark hem, lac red in twelve niches, ear-bell with 24 petals |
| Maker's trace | Rows of grains of slightly unequal size, twisted wire, dark seams beside them, hammer facets of about 11 cm; punched work only beside the ribs and in the drops |
| Held back | The rain of grains and the lotus, seen only when looking up |
| Gold in the picture, round fourteen | door 65 %, look up 94 %, near wall 72 % (points of a gold hue that are not dark) |
| Hue of the sheet in shade, near wall | 36.6 to 38.6 degrees, saturation .85 to .98 by place. Accepted: deep colour in the shade is what gold does when it mirrors itself |
| Metal | F0 of the sheet .98/.765/.35, grains 1.0/.775/.355; roughness .24 to .27, a little more in the seams; facets tilted 4 degrees, from 2.4 to 5 |
| Burnt white, round eighteen | door 0.26 %, look up 0.58 %, near wall 0.42 %, petals of the lotus none |
| Triangles | near 118,330 of 120,000; middle step 76,970; far 24,693 |
| Meshes | 22 near, one for each skin; nothing left to join before the bake |
| Seen from the door | 61,535 triangles, 20 draws, 45 % of the triangles smaller than 4 points at 1080 lines |
| Seen when looking up | 28,801 triangles, 12 draws |
| Lights | 36 live beams and 25 lamps. 93 are drawn: 44 of them are baked and seen in the panoramas, 13 are only baked |
| Weight | packed by the engine before the last bake: 20.9 MB before the door opens, 9.5 MB of finer steps after that |
| Room check, round eighteen | holds, with light and two panoramas |
| Without light of its own | 0.01 % of the surface (0.78 % in round fourteen) |
| Joints | 55 T-joints, 144 needle faces under the floor, 96 pairs in one plane |
| Time on the Radeon | not timed yet |
| Works | 3 real (stands 3, 5 and 9), 6 plain stand-ins of true size, stands 10 and 11 empty in the plan |

## The three real works

Chain, coin and watch come from `gold-2.zip`. Chain and coin are right in colour, light and shadow (`chain-18`, `coin-18`). The dial of the watch has not been seen: our drawing tool shows its glass as a solid white disc, though the file has the dial with its numerals and a glass that lets 78 % through. The case of the watch is right.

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
17. Chain, coin and watch from `gold-2.zip`. The petals with .24/.145/.035: warmer valleys, but the bright edges came out as peach.
18. First pictures from the engine showed blocks in the hammering and an upright step under a niche. The relief of `hem`, `night` and `dome` was stored with 1.6, so one step of its 8 bits was 0.72 degrees, and half of the sheet tilts less than about 1.7; now it is stored with 0.6 (0.27 degrees). The two halves of the sheet under a niche share one piece of the light picture. Petals .24/.151/.026, between the two trials.

A test of flat patches showed that the tone curve takes only about 2 degrees of hue at the brightness of the shade; the sheet therefore keeps its measured gold. A white ball on stand 10, the red cloth, the skirt and the floor did not turn greenish under the new bands.

`mirror.py` shows a piece of the wall with what it mirrors, before anything is sent to be drawn. It was judged beside a hammered gold disc (see `sources.md`), which has a hue of about 40 degrees and a saturation of .74.

## What the engine must know

- **Two panoramas.** `cap-1` is taken in the middle, `cap-2` 7.6 m from the axis at bearing 45. The wall, that is the skins `hem`, `night` and `dome` and no other, needs `cap-2`, turned to its own bearing: the band round the hanging lamp faces outwards and is not seen from the middle.
- **The live lamps** are those of the stands, the works, the jewels and the outside of the hanging lamp. `finish.py` of this room leaves the others out of `room.json`; they are in the light picture, and the strips on the floor, the bands, the crown and the soft floor light also in the panoramas.
- **The colour of the panoramas is not corrected.**
- **The drops:** `"drops": "tremble"` with `tremble.glsl`. In the trial in Chrome, with the view held still, 1.22 % of the picture changes at rest and 5.12 % when somebody has just passed.

## Three weakest things

1. The brightest edges of the outer petals are a pale gold (saturation .37, hue 37 degrees), and the petals are a little satin, not mirror-bright (`lotus-18`). The valleys have the same hue as the edges.
2. Fields of the dome that mirror the band round the hanging lamp are still a little pale (saturation .72, before .69).
3. The lip and the drops show their corners from close by.

## Waiting for others

- The engine: one close picture of stand 9 (dial) and one of the wall from the place of `gold-drops.jpg` (blocks, step, and marbled patches at the upper left whose cause is not known), and the time on the small card.
- The drawing tool: glass of works.
- Six works. A late work of the size in the plan needs no new bake; its stand wants one look from close by.
- The bronze of the core looks reddish behind stand 6 (`stand-14`).

## Pictures

Round eighteen: `pictures/door-18.jpg`, `wall-18`, `up-18`, `lotus-18`, `middle-18`, `chain-18`, `coin-18`. Round fourteen: `stand-14` (a stand-in), `trial-14` (the drops just after somebody has passed, plain light). For comparison: `door-1`, `door-10`.
