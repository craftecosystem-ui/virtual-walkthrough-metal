# Card, Market

Baked: `market-3661932.zip` (83.5 MB) and `market-3661932-skins.zip` (66.2 MB) in the release `metal-baked`; the room check holds. It replaces `market-b3d010b`.

**Rounder vessels.** `market-3661932-round2.zip` (85.7 MB, SHA-256 069ad3bd46a9dc0bba8524fca2a0ac68378a0076002452ac6153e2dcdc2ee990) in the same release is the same bake with rounder vessels. Only `room.glb` and the two check texts differ; the skins stay `market-3661932-skins.zip`. 282,987 triangles near instead of 274,619; the room check holds. `python scenes/rings/outlines.py market-3661932.zip market-3661932-round2.zip` makes the shape: 138 vessels, those that look most angular from before the twelve niches, are rounded all the way round; the others stay as baked, some with visible corners. No new corner lies nearer to the axis than before by more than 0.9 mm, and the triangles are as even as in the bake. Seen in drawings of the bare shape, not yet in the page. The first one, `market-3661932-round.zip`, is not to be used: it halved only parts of rings, and the shading ran in a zigzag.

- 274,619 triangles near in 21 meshes, 20,646 far; light picture 4096 × 4096, one point of it 2.8 cm in the middle; three panoramas; exposure 0.
- At the door half of the picture is brighter than 51 of 255, and 15 % is darker than 16.
- SHA-256: `2afe55bdbfebb55be469f29f74a30172bfb4b7583c81c356ba0d0badcc8a4556` for the room, `15695d284fc41bf68b37e8ee0825c80cd3fe406140e76646fd43ff6ff354933e` for the skins.

- **Idea:** a lane of a metal market. Open shops stand between walls of stacked brass, copper and tinned vessels; dyed cloths hang over the lane.
- **The great scales:** ten, five on each side, hang over the lane from polished beams. Their pans carry works on a stack of old weights.
- **The niches:** small things lie in glass cases before a dyed cloth, red or blue. Behind the coins one of them stands ten times enlarged.
- **The chests of drawers:** the four near the halls and the two in the halls carry the larger works.
- **Light:** oil lamps, long low light over the vessels, a soft wash on the lane. 364 lamps in all.
- **Works:** 39 on 21 of 28 stands, by name in `design/works.json`. Free: east 9 and 12, west 8, 9, 11 and 12, and the chest in the south hall. For three of them the bake holds the support: a small leaning desk at east 9 and at west 12, and the flat top of the chest in the south hall.

## For the engine, in `room.json`

- `polished`: `market-floor` and `market-gutter`, at the height of the floor, 15.4 m.
- `stands`: `top` and `turn` of every stand; the frames and desks are built at that `turn`.
- `blocked`: 20 outlines.
- `beams.json` beside this card: the lamps the page lights the works by, written by `scenes/rings/quiet.py`. The five over east 10 and the five over west 10 are weaker than in the bake; drawn with them, the stone weight is 1.35 to 1.49 times as bright as its file and the tin 1.69 times.

## Pictures

Drawn by the path tracer from the bake 3661932, with the lamps as baked: `door`, `middle` and `south` (the lane), `scale` (the counterweight in a pan), `tin` (a tin from a pharmacy), `till` (the cash register), `niche`, `coins` and `staters` (three cases), `head` (a small head).

## The three weakest things left

1. In the wide view two enlarged coins on the east side (`2d650f57`, `96fe1a40`) are still dull.
2. Close by, some of the vessels in the walls show their corners.
3. The real coins stay tiny; the enlarged one carries them.
