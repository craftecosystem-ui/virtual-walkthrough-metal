# The gong: struck, heard, seen, ridden

Shape: `../shaft`, `web/rooms/gong` (not changed here). Here: the stroke, the tones, the sand, the ride, the gates' rule. All numbers come from `plan.json` or from the source named below. Nothing here has been seen in a browser or heard by anyone.

## 2. The stroke

**Who and with what.** The visitor, with a padded mallet, on one of the two bosses at the edge, east and west (r 9.985 m, 46 cm wide). The measured gong of the source was struck the same way.

| | How | Strength | Place |
|---|---|---|---|
| Mouse, finger in the room | Press on the boss, hold, let go. From farther than 2.6 m one walks there first | Tap 0.55; held 0.18 to 1.1 s rises to 1 | Boss |
| Disc on the card | The same | The same | Where one presses on the disc: middle is the boss, edge is far from it |
| Keyboard, gamepad | E or Enter down, hold, let go. On the focused button Enter strikes at once | The same; a gamepad always taps | Boss |
| Screen reader | The button | 0.55 | Boss |
| Headset, hand | Swing: the head of the mallet is 42 cm in front of the hand. 0.5 m/s is no stroke, 4.5 m/s is full | By speed | Boss |
| Headset, ray | Point at the boss, trigger | 0.55 | Boss |

Every stroke aboard with a floor chosen starts the trip, wherever it lands. Nobody has to hit well.

**The tones.** Source: D. W. Krueger, K. L. Gee, J. Grimshaw, *Acoustical and vibrometry analysis of a large Balinese gamelan gong*, J. Acoust. Soc. Am. 128 (1), EL8, 2010, doi 10.1121/1.3425742, table 1 and figure 1, read in the paper itself.

| Hz in the source | What | In the museum (x 1.069) |
|---|---|---|
| 61.75 | first round mode, belly on the boss | 66 (half of the house's Sa, 132) |
| 121.25 | second round mode, belly on the boss | 129.6 |
| 92, 101 | one line across, a pair | 98.3, 108.0 |
| 150.25, 153.25, 160, 162.5 | uneven pairs, 3 to 13 beats a second | 160.6 to 173.7 |
| 236 | three lines across | 252.2 |
| 123.5, 183, 59.5, 185.25 | made by strong bending: 2f1, f1+f2, f2-f1, 3f1 | 132, 195.6, 63.6, 198 |

- **Strength:** the last four grow with the square or cube of the blow. So a firm blow *sways*, 2.4 times a second (123.5 against 121.25), and a soft one sways much less. The two are equal in strength at 0.7, because the paper says they must be about equal for the strong beating.
- **Place:** on the boss only the round modes speak; beside it the crossed ones come in and the lowest gets weaker. The curves are read by eye from figure 1.
- **Ours, not measured:** how long each tone rings, the soft veil of high tones after a hard blow, the knock of the mallet. The paper says very hard blows become chaotic; the veil only hints at it.
- **Honest limit:** a real gong of 21 m would sound far below hearing. The *relations* are true, the pitch is that of a gong a person can carry.
- At each floor the stroke has that floor's note (`noteAt`), as the bells do.

**What the metal answers.**
- **Sand.** The table is reckoned as a real plate: a flat bronze ring, r 1.68 to 4.39 m, 5 cm thick (chosen), both edges free. Its 88 modes come from the plate equation (`make/modes.py`); for a full disc the program gives 5.262, 9.069, 12.244 where the published table (Leissa, after Colwell and Hardy) has 5.253 and 12.23 for the first and third: 0.2 % apart. The loudest tone of the moment drives it. After the blow the figure of a high tone comes up, then that of the lowest one; a belly points to the boss that was struck. While it rises the tone climbs and the sand runs through one figure after another. Eight floors, eight figures: `figures.png`.
- **Flames** duck and shiver with the sway of the tone, first the near ones, the ring above 0.16 s later (343 m/s). While the gong passes, flames lean and stretch in its draught.
- **Dust:** 220 soft grains of light lift 35 cm off the deck and sink. No cloud.
- **Hand:** a phone buzzes in the rhythm of a blow; a controller gives one push by strength.

## 3. The ride, second by second (Round to ring 7)

| s | |
|---|---|
| 0 | The blow. Tone, flames, dust, sand. The gates rise at once and are shut after 1.4 |
| 2.6 | A hand on the metal: the tone is damped, the hum of the house goes too |
| 2.6 to 3.5 | **Silence.** Sand lies still, flames stand upright |
| 3.5 | It moves. The long note begins out of nothing |
| +6.1 | Ring 1, House: hearth light from below through the lattice; its bell answers softly, and so at each ring |
| +8.2 | Ring 2, Market: the lowest, gone in a moment |
| +9.8 | Ring 3, Field: cold light, overlapping plates |
| +12.5 | Ring 4, Voice: the tallest storey, warm from the side; full speed, 3.3 m/s |
| +15.8 | Ring 5, Body: small single lights |
| +17.6 | Ring 6, Sky: dark blue; from here it slows |
| +24.0 | Ring 7, Lamp: stands level to the millimetre, its bell in full, gates open in 1.4 |

Pull never above 0.74 m/s², its slope never above 1 m/s³: no jolt. Every other way uses the same softness. In the first part the six rings between are shut gates with light behind them.

**Gates.** A ring's gate is open only when the gong stands exactly at that ring. Rule in `world/gong.ts`, tested with 1, 4 and 12 people for three hours of random walking.

**No trap.**
- Rail and table cannot be jumped, at any speed, up or down.
- Who stays in the gate: it opens again and waits; after 10 s the trip is given up and the gates stay open.
- It can be called from every gate; empty it comes in half the time. The way inside the wall is always open.
- The last 7.7 m it goes only empty.

**The calm way.** The switch on the card and in Help (on by itself with reduced motion; in the headset on unless switched off): stroke, tone and sand for 1.4 s, then dark for a quarter second, then the other floor, same place, same direction of view. Whoever feels ill *during* the ride finds "Be there at once" on the card (not in the headset yet). With reduced motion no shiver, no dust.

**How it ends.** At the lamps the gates sink, the light of the flames comes in, the tone's last figure lies in the sand. When one goes up the last steps the gong leaves alone and closes the opening round the dancer.

## 4. Files, and where they go

| Here | There |
|---|---|
| `src/metal/world/ride.ts` | new: course of the ride |
| `src/metal/world/gong.ts` | **replaces** the file of the same name |
| `src/metal/world/figures.ts`, `figures.json` | new: modes and sand (35 kB) |
| `src/metal/sound/gongTones.ts` | new: tones, strength, place |
| `src/metal/engine/blow.ts` | new: hand, key, controller |
| `src/metal/engine/answer.ts` | new: sand, flames, dust for the shaders |
| `src/metal/live-visitors/inShaft.ts` | new: others in the shaft |
| `tests/unit/gong-*.test.ts` | new: 33 tests, 5 of them broken cases |
| `make/` | `modes.py` (modes), `join.mjs` (puts everything in, with the changes to 17 files of others), `picture.mjs` (figures.png), `listen.mjs` (`sounds/*.wav`) |
