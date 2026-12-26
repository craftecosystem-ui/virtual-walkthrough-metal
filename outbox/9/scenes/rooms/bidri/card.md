# Card of the Bidri Bell

State on 26 December 2026. The bake is `bidri-abd9947.zip` in the release `metal-baked` (SHA-256 a2972aa9487e9c20a334b9ef1fe2d75845f570ca7ce2333a85e2bdcf79afc64e), its skins are `bidri-abd9947-skins.zip` (57cd077b73c3b0a2e781e67016800e245a250ce791f53ef8346f19960637429f). The two belong together. The room is drawn and baked at exposure 0. It replaces `bidri-db6333e`: two works more, and calm light on the stands.

| | |
|---|---|
| Metal, ground, shape | Bidri: silver in black metal; floor of polished black stone, matt along the fence; one stroke of a pen, 32 m long |
| Furniture | The stroke itself, with a shelf for five works; five columns, each before a black leaf with a silver edge; two round stands in the middle |
| Places | Eleven works; the pandan also four times and the sword guard three and a half times as large, each from its own scan; no stand-in, no empty stand |
| Triangles | near 71,172 of 120,000; far 12,743 of 24,000; no middle step |
| Meshes | 22 near |
| Seen from the door | 61,454 triangles, 21 draws |
| Lights | 68 in the list `beams` of the bake |
| Light picture | 2048 x 2048, 256 samples everywhere; one point is 2.1 cm in the middle, 5.3 cm for the coarsest tenth; the stands have finer points |
| Room check | holds, with light and one panorama |
| Joints | 56 T-joints, 965 needle faces, 2,630 pairs in one plane |
| Mirrors | the floor mirrors: `"polished": {"skins": ["floor"], "y": 0}`, reflection value 0.075; all metal shows the stored panorama `cap-1` |
| Time on the graphics card | not timed yet |

## Works

- **In the middle:** the pandan from Bidar (1) and its enlargement.
- **On columns, seen from the door:** the applique (9), the Bianhu flask (6), the Lei wine vessel (4).
- **On columns, met on the way:** the portrait of Phagmo Drupa (10), on the highest column with a place to itself; the sword guard with a carp (11), upright on its edge, its enlargement above it.
- **On the shelf of the stroke:** the Wade Cup (2), the ding (5), the standing figure (7), the incense burner (3), Hercules (8).

The pictures were drawn with the archives `bidri-1.zip` and `bidri-2-draw.zip`. The portrait needs `shine-3.patch`. Its inlay holds a little coral; its label says so. Credits stand in `design/works.json`.

## Light

- **Measured at the door:** median brightness 42, 25 % of the picture under 16.
- **The pandan** stands in cool, low light from both sides. Its scan is warmer and paler than the box; see `sources.md`.
- **The works on the shelf and on the columns** have one warm lamp each, set by how bright the work is in its own file. From near they stand at 0.96 to 1.72 times their file; only the true sword guard (0.85) and the true pandan (0.58) stay below, beside their enlargements.
- **The stands:** the border of their light picture lies on the side of the wall, and their points are finer (`rooms/tools/rounds.py`). Where two borders meet on the dark metal, the light differs by more than half on 4 % of the pairs of points; in the bake before it was 32 %. On the silver edges it is still 52 %, before 59 %.
- **The floor** mirrors the stroke, the stars and the evening.

## Pictures

All fourteen show this bake: `door`, `middle`, `make`, `pandan`, `applique`, `flask`, `lei`, `cup`, `ding`, `figure`, `burner`, `hercules`, `portrait`, `guard`.

## Small faults

- The sword guard is paler than its dark iron when seen from the middle of the room: its enlargement stands at 2.1 times the file there, from near at 1.45.
- The small pandan is a little dull beside its enlargement (0.58).
- The five works on the shelf are very small from the door.
- The lines on the pandan are paler than on the box itself. Its label should say so.
- The silver edge lies on the face of the stroke, 3 mm above it and at its inner side 2 mm. These are most of the pairs in one plane. If it flickers from far away, look there first.
