# Card, House

- **Metal:** brass beaten into pots, old copper, dark bronze gone green, iron behind the fires. **Ground:** polished ochre lime, honey in the bays and paler in the halls; oiled earth.
- **Shape:** seven round bays a side under half bowls of green bronze scales, pillars made of stacked pots, lamps in upturned bowls. The shaft's fan screens close the inner side, blue with dusk.
- **Fires:** 58 loose lumps of charcoal on each of the six hearths, ash above, deep red in the gaps and at a few undersides. The far copy keeps only the bed below them.
- **Halls:** the beaded border of the doors runs round the hall as a narrow band where the vault springs; three niches with a lamp and a vessel on each side.
- **The maker's trace:** rings of the hammer on the pots, fine marks of the trowel in the lime, smoke only over the hearths.
- **Seen from:** the two halls and the shaft's gates; along the ring three or four bays at a time, never the end.
- **Works:** every stand has a work: 45 works on 44 stands proposed in `scenes/rings/proposals.md`, each read at its source; where a source gives no size, the label says so. Plain stand-ins of true size, none hung yet.
- **Mirrors:** none; polished metal reads three stored views.
- **Drawn:** at most 44,983 triangles from the heaviest of the measured stands, the near half in full and the far half from `far.glb`.
- **Joints:** the walls lap the stairs' door lining by 6 cm above and on both sides.

## Counted by the machines

- Triangles: 194,672 in the whole ring and both halls; 23,768 in the copy for far away.
- View door: 45,245 triangles, 16 draws, 30% of them smaller than 4 points at 1080 lines
- View great: 13,580 triangles, 15 draws, 9% of them smaller than 4 points at 1080 lines
- View hall: 98,998 triangles, 18 draws, 53% of them smaller than 4 points at 1080 lines
- View inner: 84,107 triangles, 18 draws, 51% of them smaller than 4 points at 1080 lines
- View embers: 3,425 triangles, 8 draws, 1% of them smaller than 4 points at 1080 lines
- View landing: 7,277 triangles, 12 draws, 10% of them smaller than 4 points at 1080 lines
- View niches: 7,989 triangles, 13 draws, 5% of them smaller than 4 points at 1080 lines
- Materials: 18, one picture set each. Shape: 8.80 MB before packing.
- T-joints: 16 (house-limefoot 16) near -20, 9, -8 (2); -20, 9, 8 (2); -9, 9, -20 (2); -9, 9, 20 (2)
- Needles: 27 of 194672 (house-mould 26, house-coal 1) near -3, 12, -14 (2); -3, 12, 14 (2); 3, 12, 14 (2); 3, 12, -14 (2)
- Faces in one plane: 3 pairs (house-bronze 2, house-mould 1) near -19, 9, 4 (1); -16, 9, -10 (1); 16, 12, 10 (1)
- `room-check.mjs`:

```
house: holds

triangles: 194,672 in 18 meshes
far.glb: 23,768 triangles
light: 2048 × 2048
surface: 4,467 m², 0 triangles without a surface
light picture used: 45.8 %
without light of its own: 0.01 % of the surface, most in house-bronze 0.4 m², house-pot 0.0 m²
looked from 83 places in 420 directions; 1.0 % go out into the open: 0, 0 (17); 0, 15 (15); 30, 0 (14); -30, 0 (14) (direction°, height°)
light seen: mean 0.492
one point of the light picture near by: 4.6 cm in the middle, 6.4 cm for the coarsest tenth
```

## Pictures looked at

| Picture | Darkest tenth, up to (0 to 255) | Middle value | Burnt out, % |
| --- | --- | --- | --- |
| door | 34 | 77 | 0.1 |
| embers | 11 | 33 | 0.0 |
| hall | 22 | 88 | 0.0 |
| niches | 16 | 109 | 0.0 |
| great | 34 | 99 | 0.2 |
| inner | 36 | 73 | 0.0 |
| landing | 35 | 89 | 0.0 |

Time on the Radeon: not timed yet.

## The three weakest things left

1. The lip of the hearth lies right under the hidden lamp: near by it is almost white, and its hammering is coarse beside the fine charcoal.
2. The dark patches on the vault above the lamps are shadows of the bowls and look like stains; the vault is the most orange part of the ring.
3. The skins have grown from 49 to 97 MB before packing, because the lime has five pictures of its own; the relief of the plain and of the smoked lime is the same file twice and can be loaded once. 27 needle faces remain, nearly all on the mouldings.
