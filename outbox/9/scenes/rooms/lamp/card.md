# Lamp

**Idea.** The room is one lamp. The floor is its oil, dark and still; the vessel's wall swings up on the outer side; and in its spouts, where the flames would be, stand the works.

**At the door.** Rows of flames run along the rim of a great brass vessel, one lighting the next. The second spout is the highest and has the most; there stands the goal, 7 m off, its outline before a sail of polished brass. A thin line of brass in the floor leads to it.

**St Fillan's Bell**, `11c7bd3d`, is a church's bell: raised, never struck, in no game, alone in a quiet niche, a dark shape before an even glow, with one light on its left flank.

**The goals.** East: Ganesha, `83f15d05`, turned half way towards the door. West: the Buddha enthroned on a naga, `de8310ea`. Behind them there is no soot: the wall is rubbed clean and mirrors softly. Behind the lamps the wall is black, as a flame leaves it. The label says that the museum made this difference.

| | |
|---|---|
| Floor, height | 56.00; 7.6 m at the shaft, 2.9 m at the outer wall |
| The vessel | foot at r 18.72, leans out by 1.95 m; rim from 1.1 to 2.9 m high; six spouts a half, 1.7 to 2.6 m wide; seams with rivets; tide lines of oil low down |
| Metals | brass beaten in broad planes, darker towards the oil and where the planes meet; rim and spouts polished by hands, full of fine scratches; soft soot above the flames; bronze straps; outside one calm green field, worn to brown in fine grains; the vault in broad unequal blows |
| Light | about 275 flames a half, each with a wick, a blue foot, a clear body and an orange tip (`l-blue`, `l-fire`, `l-flame`, `l-tip`), with soot and oil run down below it; none within half a metre of the Ganesha; they lean as by one breath of air; a few on the rails of the halls too. Live lamps: two for each work in a spout, one from above, at the same place, for each in a niche, one for the flames of the goal; and 471 broad soft ones for the rows of flames. All 495 belong in `beams`, each with a gleam of its own (`apart`) |
| Stands | eleven images in the inner niches of each half, one to a niche, nothing above or before them; six works in the spouts; places in `design/plan.mjs` |
| Empty for now | a stand whose work is not packed yet has no work, no stand-in and no lamp of its own (`READY` in `lamp.py`); its niche keeps the soft light of the room. Also awaited: west 11: Roman lamp with a theatre mask `d98fb929`; north hall: rushlight holder `5f677163`; south hall: policeman's lamp `zen4573827` and miner's safety lamp `cbf81e09`, on a second stand |
| Mirrors | the floor mirrors: `"polished": {"skins": ["l-floor"], "y": 56}`; the bake `lamp-0c6c607` does not say so, so it has to stand in the packer's list; all metal shows the stored panoramas |
| Halves | nothing is built across the line between the quarters; the meshes end in `@east`, `@west`, `@north` or `@south`, and `room.json` says from which distance a quarter comes from `far.glb` |
| Halls | the outer wall stands forward beside the door, with a lit niche on either hand; the fourth niche holds a bowl of oil with seven flames, no work |

Build: `rooms/lamp/job.json` on GitHub. `python rough_look.py door` draws the bare shapes in seconds.

**State.** Baked: `lamp-0c6c607` in the release `metal-baked` (SHA-256 e6c8c573b603c5523d963993feb9b1b31a12de3750ea7351567efc0c8240a225), its skins beside it; the room check holds. Exposure 0. 164,685 triangles near (east 76,693, west 76,185, north 13,057, south 11,186), 23,481 far. The pictures in `pictures/` show this bake.

**Works in the bake.** Ganesha `83f15d05`, Buddha on the naga `de8310ea`, oil lamp `1946d782`, sword bearer `eaf19353`, Tree of Heaven `fcf2c297`, eagle `c9244485`, candle holder `c0308e64`, Saint Fillan's bell `11c7bd3d`. The other 29 stands are empty: hide a stand until its work is there. For 26 of them the work's own lamps stand in `beams-later.json`, in the form of `beams` in `room.json`, so that a work can be added without a new bake; the three in the halls already have a lamp. Their strength is reckoned only: hold each work against its own file.

**For the engine: three lists beside the bake.** The `room.json` of `lamp-0c6c607` names only 24 of its 495 lamps, so its metal came out less than half as bright as drawn. `python hand.py` writes, in seconds and without a bake:
- `beams.json`: all 495 lamps, to be taken in place of `beams`, with `"apart": true`. The 24 are among them. None is seen in a panorama.
- `flames.json`: 567 flames with foot, height, lean, bend and colours, for flames that move. The engine then leaves out the skins `l-fire`, `l-flame`, `l-tip`; they cast no shadow, so the stored light stays as it is.
- `stands.json`: place and turn of each work in the bake; the Tree of Heaven hangs with its foot at 1.441 m, 31 cm above its stand.

The lamps do not belong in the panoramas: seven tenths of their light (73 %) comes from lamps that turn their back to the panorama nearest to them, because they stand close to the brass and shine onto it.

**At the next bake** the flames are no longer meshes of the room: `room.json` names `flames.npy` (x, y, z, height), and only the drawings and panoramas still show the old ones. At `lamp-herald-south` stands the kerosene lamp `9f109d60` with the lock `98a093f6` from the same house, the two together and nothing else there, in no game; the policeman's lamp waits for another place.

## Small faults

- The Ganesha is small from the door: 50 cm at 7 m.
- The flames stand still. Seen from half a metre their blue foot is a plain ring.
- In the halls only a few flames on the rail are seen from inside; a post hides the others.
- 411 pairs of faces lie closer than 5 mm to each other, nearly all in the flames, body and blue foot. If something flickers there, leave out `l-blue` from afar.
- One point of the stored light is 3.5 cm wide near by, 5.9 cm for the coarsest tenth.
