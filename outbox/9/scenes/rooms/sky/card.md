# Card of Sky

State on 26 December 2026. The bake is `sky-8f84b51.zip` in the release `metal-baked` (SHA-256 495e0370ac9138607298fab04215dc12364d40279c91b3671d2305f28cf89dba), its skins are `sky-8f84b51-skins.zip` (aba2295ed6e912376db203e04b362dff97135210363e08fe452e5536bcd23796). The two belong together; the older bake `sky-2bba301` is another room and out of date.

**This is the first bake, with six works. The last one follows when the other works are proven.**

**Idea.** Iron that fell from the sky. The walls are imagined as a cut and etched pallasite, the vault as the same iron, plain. In the east the wall opens into a window of olivine, lit from behind like a slice held against a lamp. In the west hangs a steel plate pierced where the bright stars stand; its lamp lays them on the floor, so that one walks in Orion.

| | |
|---|---|
| Metal, ground, shape | Etched meteoritic iron, dark steel, olivine in honey, green and amber; a ring round the shaft, the outer wall leans over into the vault |
| The window | East, from bearing 126 to 163 degrees, from the floor to the vault; stones from the size of a hand to two metres |
| Stands | Blocks of the same iron, each as high as its work needs. Six are in this bake; the other twenty places have no block yet |
| Triangles | near 95,640; no lists for middle and far, they are asked of the bells only |
| Meshes | 63 |
| Seen from the door | 10,211 triangles, 42 draws; the heaviest view 53,234 and 38 |
| Lights | 154 are drawn; 150 stand in `beams`, 40 of them without gleam; the other 4 light the landing and are in the panorama only |
| Light picture | 2048 x 2048; one point is 3.7 cm in the middle, 4.2 cm for the coarsest tenth |
| Room check | holds, with light and seven panoramas; no surface without its own light |
| Door | median brightness 54, 2 % of the picture under 16 |
| Weight | shapes, light and panoramas 83.2 MB, skins 42.4 MB, as they lie in the release, not yet packed for the web |
| Time on the graphics card | not timed yet |

## The works, against their own files

| Stand | Work | From near |
|---|---|---:|
| sky-east-12 | Morasko meteorite (37fd0d10) | 1.14 |
| sky-west-10 | Sundial (b7cc6215) | 1.26; 0.44 from afar |
| sky-west-12 | Minute sundial (98b148ff) | 1.61 |
| sky-herald-south | Imilac meteorite (ef00e052) | 1.38, seen from the door only |
| sky-herald-north | Hatch of Apollo 11 (2ca7ae8b) | not measured in this bake |
| sky-east-8 | Model of Saturn (ec93d69f) | not measured in this bake |

## For the engine

- **Exposure:** 0. No sky file is needed; the room is closed.
- **Stands without a work:** `stands` in `room.json` gives the height of all 26, but only the six above have a block. Show nothing at the other twenty.
- **Panoramas:** seven, at the places given in `captures`; 3 stands before the window.
- **Lamps with `gleam: false`** light, but metal does not mirror them. They stand before the window and the olivine.
- **The olivine shines by itself** (`glow`, `glowColour` up to 4.0).
- **The stairs' landing** is not part of the room. A plain stand-in was drawn and baked for the light in the door; it is not handed over.

## Weakest now, for the last bake

1. The iron across from the window is one flat yellow; it should keep more of its grey.
2. The largest stones are matt in their middle; they should shine more than the small ones.
3. The two largest stars on the floor still lead.
4. The sundial at sky-west-10 is darker than the block it stands on.
5. The bands on the end wall at the door are coarser than those in the east.

## Pictures

`pictures/`, all from this bake: door, window, far, across, west, morasko, minutes, sundial. `sky-walls.svg`: the east wall unrolled.
