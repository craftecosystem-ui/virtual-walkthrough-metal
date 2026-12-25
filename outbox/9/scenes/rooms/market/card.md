# Card, Market

- **Metal:** steel blued by heat, filed steel, a little brass. **Ground:** cream lime, grey paving with steel strips let in.
- **Shape:** a lane. Seven open booths a side with roller, awning, counter and drawers; six closed shops between them with bar and lock. The middle booth has no awning and holds the great balance.
- **The maker's trace:** the colours of heat on the blue, the marks of the file, weights each lighter than the last.
- **Seen from:** the two halls and the shaft's gates; along the lane four or five fronts at a time, never the end.
- **Works:** 28 stands with plain stand-ins. 17 works proposed in `scenes/rings/proposals.md`, none hung.
- **Mirrors:** none; polished metal reads stored views once they are made.

## Counted by the machines

- Triangles: 94,868 in the whole ring and both halls; no thinner copies for far away yet.
- View door: 25,158 triangles, 13 draws, 50% of them smaller than 4 points at 1080 lines
- View west: 16,692 triangles, 13 draws, 46% of them smaller than 4 points at 1080 lines
- View hall: 53,319 triangles, 13 draws, 59% of them smaller than 4 points at 1080 lines
- View booth: 2,595 triangles, 11 draws, 19% of them smaller than 4 points at 1080 lines
- Materials: 13, one picture set each. Shape: 4.24 MB before packing.
- T-joints: 156 (market-steel 64, market-blue 56, market-cream 32, market-floor 4) near -21, 17, 7 (2); -21, 18, 7 (2); -13, 17, -17 (2); -13, 18, -17 (2)
- Needles: 16 of 94868 (market-steel 16) near -1, 18, 22 (2); 1, 18, -22 (2); -4, 19, -15 (1); -3, 19, -16 (1)
- Faces in one plane: 176 pairs (market-blue 143, market-steel 101) near -1, 18, -22 (5); 9, 18, -20 (5); -9, 19, 17 (4); 0, 18, -22 (4)
- `room-check.mjs`:

```
market: 6 to put right
- light.npy is missing
- cap-1.npy is missing
- cap-2.npy is missing
- cap-3.npy is missing
- skin "market-brass" is pulled long, more than 2 to 1, on 14.7 % of its surface
- skin "market-brass" is not in metres on 12.4 % of its surface

triangles: 94,868 in 13 meshes
surface: 5,444 m², 0 triangles without a surface
light picture used: 50.5 %
looked from 153 places in 420 directions; 0.8 % go out into the open: 0, 0 (31); 30, 0 (27); 0, 15 (27); -150, 0 (27) (direction°, height°)
```

## Pictures looked at

The pictures are from round 3 and the counts from round 4, whose drawing was cancelled. The shapes changed in between.

| Picture | Darkest tenth, up to (0 to 255) | Middle value | Burnt out, % |
| --- | --- | --- | --- |
| door | 9 | 57 | 0.1 |
| great | 15 | 56 | 0.1 |
| booth | 7 | 39 | 0.1 |
| west | 11 | 64 | 0.1 |

Time on the Radeon: not timed yet.

## The three weakest things left

1. The iron bars, the shifted goods and the stays that reach their posts came after round 3. No picture shows them yet.
2. 156 T-joints and 176 pairs of faces in one plane at the last count; later mending is counted only for one quarter of the ring.
3. The goods in the pigeon holes are painted, not shaped, and look flat from close by; long stretches of the booths' side walls are bare.
