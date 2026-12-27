# Card, Market

Baked: `market-3661932.zip` (83.5 MB) and `market-3661932-skins.zip` (66.2 MB) in the release `metal-baked`; the room check holds. It replaces `market-b3d010b`.

**Rounder vessels.** `market-3661932-round3.zip` (87.0 MB, SHA-256 0ad13fa342cd63360eb156a26e073ad3715f1ac9d3e7d398554a7cecf8bff46a) in the same release is the same bake with rounder vessels. Only `room.glb` and the two check texts differ; the skins stay `market-3661932-skins.zip`. `python scenes/rings/outlines.py market-3661932.zip market-3661932-round3.zip under 2.1 30` makes the shape, without the check texts: every vessel in the walls whose middle hangs lower than 2.1 m over the floor has 48 sides instead of 24, and 32 instead of 16 in the lowest row. Those above stay as baked. 331,043 triangles near instead of 274,619, at most 106,853 in one of the counted views; the room check holds with the Market's limit of 360,000. Seen in drawings of the bare shape, not yet in the page. The earlier ones, `-round.zip` and `-round2.zip`, are not to be used any more.

**Hollow vessels.** `market-3661932-round4.zip` (SHA-256 329ddea2cb3a550dd1f8c9d9acc5229b47ffeee915809f0e739368df08f8d2ca) goes on from `-round3.zip`, which it replaces: the mouths of 103 pots, closed by a flat cone before, go into the belly now and are dark there; the 37 nested bowls have their depth; the middle of every bottom is flat; the vessels above 2.1 m have 32 sides. `outlines.py market-3661932-round3.zip a.zip under 2.4 32`, then `mouths.py a.zip market-3661932-round4.zip`. The light picture is the same: the new faces take their light from places that are as dark as the inside of a vessel. 342,131 triangles near; the room check holds.

**Counters.** `market-3661932-counters2.zip` (SHA-256 ac6f6535892b300591b1eb6a7d7cc39520767ce8d8362bb5ba829c3c659b51a2) goes on from `-round4.zip`: nine counters with coins, their copies and vessels, by `scenes/rings/counters.py` and `scenes/rooms/add/market.py`. 389,835 triangles near, 25,618 far. `market-3661932-counters.zip` had its files in the wrong folder. The sheets `check.txt` and `count.txt` inside still tell of the room before the counters.

**In use.** `market-3661932-counters3.zip` (SHA-256 1415fdacc1877f63214e8c6532297abbd80d22c8711269f5582c697684db9391) follows `-counters2.zip`: a Tenpo coin with a copy five times larger, two padlocks in holders of brass, rounder small pots, and the panoramas of `market-3661932-panoramas.zip` already inside. 389,531 triangles near, 25,544 far. Every one of 1,558,124 places asked by `places.py` lies on the light that was drawn for it.

- 274,619 triangles near in 21 meshes, 20,646 far; light picture 4096 × 4096, one point of it 2.8 cm in the middle; three panoramas; exposure 0.
- At the door half of the picture is brighter than 51 of 255, and 15 % is darker than 16.
- SHA-256: `2afe55bdbfebb55be469f29f74a30172bfb4b7583c81c356ba0d0badcc8a4556` for the room, `15695d284fc41bf68b37e8ee0825c80cd3fe406140e76646fd43ff6ff354933e` for the skins.

- **Idea:** a lane of a metal market. Open shops stand between walls of stacked brass, copper and tinned vessels; dyed cloths hang over the lane.
- **The great scales:** ten, five on each side, hang over the lane from polished beams. Their pans carry works on a stack of old weights.
- **The niches:** small things lie in glass cases before a dyed cloth, red or blue. Behind the coins one of them stands ten times enlarged.
- **The chests of drawers:** the four near the halls and the two in the halls carry the larger works.
- **Light:** oil lamps, long low light over the vessels, a soft wash on the lane. 364 lamps in all.
- **Works:** 44 on 25 of 28 stands and 40 small ones on the counters, by name in `design/works.json`. Free until their entries are there: west 8, 9 and 11, for the Tenpo coin and the two padlocks.

## For the engine, in `room.json`

- `polished`: `market-floor` and `market-gutter`, at the height of the floor, 15.4 m.
- `stands`: `top` and `turn` of every stand; the frames and desks are built at that `turn`.
- `blocked`: 20 outlines.
- `beams.json` beside this card: the lamps the page lights the works by, written by `scenes/rings/quiet.py`. The five over east 10 and the five over west 10 are weaker than in the bake; drawn with them, the stone weight is 1.35 to 1.49 times as bright as its file and the tin 1.69 times.

## Pictures

Drawn by the path tracer from the bake 3661932, with the lamps as baked: `door`, `middle` and `south` (the lane), `scale` (the counterweight in a pan), `tin` (a tin from a pharmacy), `till` (the cash register), `niche`, `coins` and `staters` (three cases), `head` (a small head).

## The three weakest things left

1. In the wide view two enlarged coins on the east side (`2d650f57`, `96fe1a40`) are still dull.
2. The vessels in the walls are round in outline now, but their profiles still have few rings: close by one sees the hard bends.
3. The real coins stay tiny; the enlarged one carries them.
