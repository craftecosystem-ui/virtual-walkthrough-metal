# Card, Field

Baked: `field-83907fb.zip` (109.6 MB) and `field-83907fb-skins.zip` (44.4 MB) in the release `metal-baked`. It replaces `field-ba0a117`.

- The room check holds, with one allowance made for this room only: on the grain one point of the light picture is 9.4 cm wide, where 9 is the limit elsewhere.
- 299,367 triangles near, 25,060 far; the near shape comes in 20 parts by distance (`steps.json`); light picture 4096 × 4096, one point of it 3.1 cm in the middle; four panoramas; exposure 0.
- At the door half of the picture is brighter than 54 of 255, and 3 % is darker than 16.
- SHA-256: `d7d303c3eb97504432ed0309e913ec7ed9499ff8a4e410558264e8243ee69786` for the room, `0f3ed9cfc74b895c7ae2985541914357c42dd0e495d1b2273ba9325b017bb6e9` for the skins.

- **Idea:** a hall of arms without the glory of war. Iron grain stands on both sides of the path, and the tools of the field lie among the arms.
- **The walls:** plates of iron in the colours that heated steel takes, straw at the foot, then brown and purple, dark blue above, like an evening sky.
- **The stands:** sheaves of iron grain, bound, each with a small round table. No weapon is crossed or raised, there is no trophy.
- **The horseman:** the armour for man and horse stands on a low round plinth in a clearing, where the walk turns (`field-east-24`).
- **Works:** 49 on 49 stands, by name in `design/works.json`. Tools of the field, arms and armour.
- **Light:** a low band behind the grain, a line along the crest of the roof, small lamps over the stands. 329 lamps in all.

## For the engine, in `room.json`

- `stands`: `top` and `turn` of every stand; supports are built at that `turn`.
- `planted`: 614 outlines of the grain.
- `beams.json` beside this card: the lamps the page lights the works by, written by `scenes/rings/aim.py`. Only the pairs over single stands differ from the bake; the baked light stays.

## Pictures

Drawn by the path tracer from the bake 83907fbf, with the lamps as baked: `door`, `west` and `south` (the walk), `middle`, `arrive` and `flank` (the horseman), `fold` (a fold of the walls), `sword`, `sabre`, `dagger`, `bit`, `stick`, `herald` and `beak` (single works).

## The three weakest things left

1. The lamps over the works are set by reckoning, checked on 21 works in pictures of the page before this bake; the page has not yet drawn the works with this list. A single work may be off by about a factor of two. Bare smooth blades and helmets stay darker than their files, because they mirror a dark red room. Four works with dark files or a flat face to the lamps (west 4, 8, 12 and 22) may be brighter than theirs.
2. Right under some of the small tables a few ears of grain are almost white in the drawings. The baked light there is ordinary, so it is a gleam of lamps. The rings of light over west 3, west 4 and herald south are narrower for it; whether that is enough, the page has to show.
3. The grain near the path is made of flat pieces, which one sees from close by.
