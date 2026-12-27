# The Thread Bell

**The idea.** One thread runs through the room. It lies in the floor, climbs the dark clay wall in one long coil and falls from the crown, glowing, into a mould. Three great things show the casting as it goes on:

1. **The core.** A horse of dark clay, taller than a man, half wound with threads of honey-coloured wax. The loose end still runs to the ball on the floor. It is a horse of the general kind, not a copy of anybody's piece.
2. **The mould.** Broken open: red outer clay with straw and husk, the greenish first coat, and the metal in it with its laid ornament. The melt stands in the cup above.
3. **The net.** The finished thing, five metres high and open to the sky. One can step into it.

The works stand before dark clay. The small ones are there twice: the true piece in front, an enlargement behind it.

**Wall text, a draft.**

> Dhokra is cast from a thread of wax. The casters of Bastar, Bankura and Dhenkanal wind it round a core of clay, cover it with clay again and let metal take its place. Each mould is broken for its one piece.
>
> You see no Dhokra piece from India here. When this room was made, in December 2026, we found none that a museum had scanned and set free to use. The Victoria and Albert Museum in London keeps one from Bastar, a Mata Devi on her lion or tiger, IS.5-1983. This place is kept for the first one that comes.

**Label of the hanging vessel, place 9.**

> The museum's record calls the turning figure in the middle a kind of swastika. The word is Sanskrit for good fortune; in India such signs still mark houses and temples. Here it is an ornament of the Bronze Age, over 2,500 years old.

The vessel is in no game, and its middle is never shown alone as a picture.

![The Thread Bell from the door: a net of cast bronze, a broken mould with a bright window, a small horse on a wound pillar, a votive figure before a piece of mould, and a tall horse of clay half laid with threads of wax](look-door.jpg)

**Use `thread-7bdfe11-calm-check-open`** (SHA-256 746af95df36876aa627ca5ed54e27fc94bb6beefd17c0e4b3e20e70113b51a44): what the next lines say of `thread-7bdfe11-round-check-open`, with an even back wall.

**Before it: `thread-7bdfe11-round-check-open`** (27 December 2026, SHA-256 d5071474382aeeb242376e3939d015f43dcdd537be65fb71b3d6f153980cb595; the skins stay the same): the bake below with rounder parts, made after it by `round.py` with `rooms/tools/facets.py`; the stored light is untouched. 154,900 triangles near instead of 149,345. Rounder are the wax balls on the arms, the lamp cups and clay vessels, the threads at the rump, the ends of the wax cords and a part of the stand rings. Not rounder: the plait and the spirals; the plait alone asks for about 10,000 triangles more than the room may have. Their normals are smooth, it is the outline that shows corners. `look-round` shows the balls before (left) and after (right), drawn from the finished shapes with the stored light.

**State on 26 December 2026.** Baked as `thread-7bdfe11`, in the file `thread-7bdfe11-check-open` of the release `metal-baked` (SHA-256 1666e0a996124bba9464d5741e7101f5edf7be17e0113d155f5ddf799c0e4884; skins 5145ce25ff34e23ac6a8de7bbde2c92d46fa9aab2b28ff3f4bf5913dd1525edc): 149,345 triangles near, of 150,000 agreed for this room; 22,344 far, exposure 0, 167 lamps in `beams`, five panoramas. At the door the median brightness is 38, and 1 % of the picture is under 16. It replaces `thread-eb59a4a-check-open`.

**What this bake mends.** The plait, the spirals and the rings of the stands are round. The light of plait and spirals has 2.3 to 2.7 times as many points for each metre, that of the rings nearly twice as many; floor and walls have almost a quarter fewer, the felt of the stands 144 instead of 385. Before, 73 to 100 % of their triangles were angular, measured as more than 60 degrees between two corners; now it is at most 1 %, on the spirals of the net 43 %. All light has 256 samples instead of 64. The two votive figures are drawn as metal: their scans say nothing of metal, the museum says "gold and other metal".

**Open lines of its check, left on purpose.** It has 149 thousand triangles where the check expects 120. The wax of the stand rings is pulled along its length on 11 % of its surface. The skin of the wall is drawn together under the crown, 12 m up. The wax threads of the horse are pulled along their length on 8 % of their surface; it follows the thread. At both sides of the net's round door the headroom is under 2.1 m; its middle is free.

**Enlargements.** Label each one as an enlargement, with its number: throne 4.2 times, sandals and stool 6.5, insect 9, figure of gold 3.6, crocodiles 5, knife 3.2, peanuts 4.5, votive figure 7.

**Places 13 to 15.** A small horse stands on a pillar of wound clay before the mould. Two votive figures of the Muisca stand before a piece of mould. These two are in no game.

**What can still be better.**

- Where two borders of the light picture meet on the rings of the stands, the light still differs by more than half on 49 to 61 % of the points, as before. No line shows on them in our pictures.
- The balls of wax at the ends of the arms, the clay cups of the lamps and the broad bands beside the spirals are still angular from half a metre.
- The larger votive figure keeps the reddish colour of its scan.
- The insect is a little pale and at 0.6 to 0.7 of its file; the figure of gold is dark, at 0.5 to 0.7.

Pictures, from the bake before the rounding: `look-door`, `look-middle`, `look-throne`, `look-horse`, `look-weights`, `look-flank`, `look-gold`, `look-small`, `look-votive`, `look-plait`.
