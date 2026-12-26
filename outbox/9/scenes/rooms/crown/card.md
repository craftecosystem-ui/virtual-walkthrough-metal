# Card of The Dancer, the crown hall

State on 26 December 2026. The bake in force is `crown-460a50e-sewn.zip` in the release `metal-baked` (SHA-256 f68166528130ebee60afb777a3f0c9834bee7e156076b5abba333778978fa56f), its skins are `crown-460a50e-skins.zip` (98f1d350976201c3e7b329ce1d7becdc406d1613bc13e95d9d08e48d30b0a1a2). The two belong together. Drawn and baked at exposure 0; The sewn archive differs from `crown-460a50e.zip` in the light picture alone; shapes, stands, lamps and panorama are the same files. On the twelve stands the borders where the light jumps by more than 1.3 times came down from 10.05 m to 3.76 m. The panorama was taken with the old light. `crown-460a50e.zip` and `crown-eb50b75` are out of date.

| | |
|---|---|
| Shape | An open lotus of eight leaves above the great bell's lip at 67.2 m, each worked as the bell below it; open to the sky by day and by night |
| Ground | Dark polished floor, a ring of sand, 72 small oil lamps round it |
| Places | Twelve works; place 3 is kept for the bo bell and shows nothing until its question is answered |
| Triangles | near 118,094 of 120,000; far 13,812 of 24,000 |
| Meshes | 27 near |
| Seen from the door | 54,859 triangles, 17 draws |
| Lights | 52 in the list `beams`, all of them mirrored in metal; 72 flames in `lamps` |
| Light picture | 2048 x 2048; one point is 3.0 cm |
| Room check | holds, with light and one panorama |
| Joints | 40 T-joints, 779 needle faces (the tips of the leaves), 196 pairs of faces in one plane |
| Time on the graphics card | not timed yet |

## For the engine

- **Mirrors:** `"polished": {"skins": ["floor", "trayband"], "y": 64.82}`. The flames stand a second time in the floor outside the ring of lamps and in the dark band inside it. Without the mirror half of the picture is lost.
- **What moves with the gong:** `tray` (the sand), `trayband` (the dark band) and `trayrim` (the brass rims). When the band leaves its height, it must leave the mirror too.
- **The ring of lamps stays** when the gong comes: 4.72 m from the middle, on the fixed floor, 3 cm high without the flame. The gong's table ends at 4.4 m, a visitor steps over the lamps.
- **Doors:** the four wings `door-north-left`, `door-north-right`, `door-south-left`, `door-south-right` turn with the outer doors of the last steps.
- **The leaf of Thread is a net:** its skin has holes, the sky must be seen through them.
- **The leaves do not move.** Nothing opens by night.
- **Works:** drawn with `crown-1-draw.zip` and `crown-1b-draw.zip`; their proof in the engine is still to come. `596a42bd` and `de059263` must not be shown before patch 0023 is in.
- **Skins** are 125 MB in the archive, more than in the first bake (49 MB): the eight handworks are pictures of 2048 and 4096 points.

## Light

- **At the door:** median brightness 50, 6 % of the picture under 16, 81 % darker than the works.
- **The dancer:** 1.6 times his file from the door, 1.5 from near. Two lamps beside the south door, one for his back, one for each side, one from the lintel for his face, and eight low warm ones from the ring. The five from the wall run out between two leaves into the sky.
- **The works from the front:** 1.2 to 1.6 times their files; Surya 1.0 from near and 1.8 from the walk.
- **Seen from behind,** across the hall, the works are darker, .3 to .9: they look outward, to the visitor on the walk.
- **The two leaves beside him,** Thread and Iron, are kept a third darker.

## Pictures

All twelve show this bake: `door`, `above`, `outside`, `dancer`, `walk-east`, `walk-west`, `bidri-leaf`, `lord-of-music`, `lion`, `uma`, `persian-bowl`, `bidri-basin`. The great bell, the hood over the landing, the seven rings and the clouds in them are stand-ins for what other makers build.

## Small faults

- From the west side of the walk the dancer stands before the bright leaf of Silver and does not stand out from it.
- He stands high, at 2.28 m: from closer than 2 m one looks up at him steeply.
- The stand of Shiva as Lord of Music hides one or two lamps of the ring from the south door.
- The works by the ring throw soft shadows on the sand and on the feet of the leaves opposite.
- Needle faces lie at the tips of the leaves. If something flickers from far away, look there first.
