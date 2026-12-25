# Card, Market

- **Metal:** steel blued by heat, filed steel, a little brass. **Ground:** cream lime, grey paving with steel strips let in.
- **Shape:** a lane. Seven open booths a side with roller, awning, counter and drawers; six closed shops between them with bar and lock. The middle booth has no awning and holds the great balance.
- **The maker's trace:** the colours of heat on the blue, the marks of the file, weights each lighter than the last.
- **Seen from:** the two halls and the shaft's gates; along the lane four or five fronts at a time, never the end.
- **Works:** every stand has a work: 43 works on 28 stands proposed in `scenes/rings/proposals.md`, each read at its source; where a source gives no size, the label says so. Plain stand-ins of true size, none hung yet.
- **Cases:** works lower than 6.3 cm lie on felt in low brass cases. Nine of the fourteen, those with coins, have a frame 43 cm high for one coin shown ten times enlarged behind the real ones, with a thin warm lamp under the front bar. The page draws the works, the enlarged coin and the glass, from `stands[].case` in room.json.
- **Mirrors:** none; polished metal reads three stored views.
- **Drawn:** at most 41,357 triangles from the heaviest of the measured stands, the near half in full and the far half from `far.glb`.
- **Joints:** the walls lap the stairs' door lining by 6 cm above and on both sides.

## Counted by the machines

- Triangles: 165,990 in the whole ring and both halls; 21,206 in the copy for far away.
- View door: 53,638 triangles, 14 draws, 66% of them smaller than 4 points at 1080 lines
- View west: 25,439 triangles, 14 draws, 49% of them smaller than 4 points at 1080 lines
- View hall: 80,421 triangles, 14 draws, 72% of them smaller than 4 points at 1080 lines
- View booth: 7,919 triangles, 12 draws, 30% of them smaller than 4 points at 1080 lines
- View landing: 5,339 triangles, 12 draws, 18% of them smaller than 4 points at 1080 lines
- View case: 387 triangles, 9 draws, 1% of them smaller than 4 points at 1080 lines
- View row: 52,403 triangles, 14 draws, 63% of them smaller than 4 points at 1080 lines
- View lowcase: 311 triangles, 8 draws, 0% of them smaller than 4 points at 1080 lines
- Materials: 14, one picture set each. Shape: 7.59 MB before packing.
- T-joints: 56 (market-brass 56) near -11, 16, -9 (3); -11, 16, 9 (3); 11, 16, -9 (3); 11, 16, 9 (3)
- Needles: 8 of 165990 (market-steel 8) near -4, 19, -16 (1); -3, 19, -16 (1); -4, 19, 16 (1); -3, 19, 16 (1)
- Faces in one plane: 0 pairs
- `room-check.mjs`:

```
market: holds

triangles: 165,990 in 14 meshes
far.glb: 21,206 triangles
light: 2048 × 2048
surface: 5,610 m², 0 triangles without a surface
light picture used: 49.6 %
without light of its own: 0.01 % of the surface, most in market-steel 0.4 m²
looked from 153 places in 420 directions; 1.0 % go out into the open: 0, 0 (35); -30, 0 (29); -150, 0 (29); 30, 0 (28) (direction°, height°)
light seen: mean 0.419
one point of the light picture near by: 4.8 cm in the middle, 6.0 cm for the coarsest tenth
```

## Pictures looked at

| Picture | Darkest tenth, up to (0 to 255) | Middle value | Burnt out, % |
| --- | --- | --- | --- |
| door | 21 | 80 | 0.1 |
| hall | 24 | 93 | 0.0 |
| landing | 32 | 117 | 0.0 |
| row | 28 | 104 | 0.1 |
| booth | 17 | 74 | 1.0 |
| case | 28 | 81 | 0.0 |
| lowcase | 29 | 76 | 0.0 |
| west | 21 | 89 | 0.1 |

Time on the Radeon: not timed yet.

## The three weakest things left

1. The real coins stay tiny; the enlarged one and the near view carry them, and both are the page's work. Close by, the front bar of a tall case crosses the upper edge of the largest coin.
2. The gate halls are plain: lime, paving and one stand.
3. 56 T-joints remain where the rails of the brass cases touch each other, and 8 needles at the door frames.
