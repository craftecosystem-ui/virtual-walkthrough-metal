# Gong and shaft

Everything here is drawn from `../plan.json`; no measure is typed a second time.

## Build it again

`bash build.sh all` makes the skins, the shapes, the baked light, the panoramas and the checks. One step alone: `bash build.sh skins | shapes | count | bake [storey …] | capture [storey …] | light [storey …] | look [storey …] | check [room …]`. `light` is `bake` and `capture` in one run; `check` also says whether the light belongs to the present shape. Storeys, from below: house, market, field, voice, body, sky, lamp. The mouth is built with the shapes; its light is baked with the Round.

`PYTHON` and `BLENDER` name the two programs if they are not found by themselves. Python needs numpy, scipy and Pillow; Blender is 5.2 with a card that Cycles can use. Every seed is fixed. Each step writes its times and its memory to `renders/build-<step>.txt`.

## What it needs beside itself

- `../plan.json`, `../room-check.mjs` (Node)
- `../bells/make/web.py`, the shared writer of rooms
- the wall lamps and images of ring 7 that `scene.py` reads from `parts/` (`python forms.py …`), only for pictures and for the light of the lamp storey

## What it writes

- `web/rooms/gong`, `web/rooms/shaft-<storey>`: shape, `room.json`, `flames.npy`, `light.npy`, `cap-1.npy`
- `web/rooms/shaft-<storey>/distant.glb`: the same storey for 16 m and more
- `web/rooms/<room>/card.md`: the card of each room
- `web/skins/shaft-*`, `web/skins/screen-*`

`voices.py` runs after `shaft_skins.py` and writes over six of its lattices; `build.sh skins` keeps that order. Where the work stands: `STATE.md`.

## Files

| File | Does |
|---|---|
| `coat.py` | the metals: colour, roughness, wear, patina |
| `relief.py`, `forms.py`, `spy.py` | the raised patterns, taken over as sheets |
| `shaft_skins.py`, `gong_web.py pics` | pictures of every surface |
| `voices.py` | the own drawings of six storeys: lattice, arch, frame, spandrel, bar, band, boss, bodies of the band lamps |
| `shaft_web.py`, `gong_web.py`, `flat.py` | the shapes |
| `knit.py` | shares corners between neighbouring parts, so that no corner lies in the middle of an edge |
| `count.mjs` | counts faces, needles, joints, overlaps of 5 cm, faces in one plane, views and the error of the far list; `node count.mjs test` proves the counting on broken cases |
| `cards.py` | writes the cards from the counts (`build.sh count` first) |
| `light.py`, `scene.py` | the light: jobs, bakes, panoramas, pictures |
| `spare.py`, `thick_test.py` | tests: triangles nobody can see; depth of the pierced walls |
| `shader/` | thick pierced walls and flames for the browser |

## The way through the gates, House to Sky

Behind each gate, at 0 and 180 degrees, `portal` in `shaft_web.py` leads through the limewashed wall: lining to r 11.31 in the arch of the gate (2.99 m wide on r 10.62, which is 3.18 m on r 11.30; top 3.32 m), a bronze face to each side, a threshold to r 11.36 that rises from 4 to 6.5 mm above the floor, so that it clears the ring's floor by 5 mm or more. The wall is cut over the sill's width to 3.50 m, the shelves below 3.55 m over 9.42 degrees to each side.

Until the ring behind is finished the gate stays closed by six meshes: `shutter-`, `meet-` and `wall-` with `north` and `south`. The shutters are pierced, so the piece of wall behind them must stay as long as they do. In `room.json` their entry under `moves` is `shut:<storey>`, and the closed state is the rule (see below).

## For the engine, `house.ts`, `hang`

It is in `house.ts` now: a mesh under `shut:<storey>` stands unless `ringDone(storey)` of `world/plan.ts` says yes. That is so only when the plan knows the ring and the storey is named in `finished`. No plan names one today, so all six stay closed. The six meshes of one storey go together. Test: `tests/unit/metal-shut.test.ts`.

`node gate-look.mjs <storey> <in|out|shut>` draws one gate on the processor: from the gong and from the ring with the way open, and from the gong closed. Lamps without shadows, brightness set for each picture: it shows shapes and skins, it is no proof of light. Pink is open space or a face from behind.

```js
const own = new Set(['shaft', 'gong'].filter((k) => plan[k])), voids = plan.voids.filter((v) => covers.includes(v.id)); for (const c of covers) ok(own.has(c) || plan.voids.some((v) => v.id === c), `covers names "${c}", which the plan does not know`); if (!room.bend) ok(voids.length || covers.some((c) => own.has(c)), 'covers no space of the plan')
```

The check of holes in the walls takes its eyes from the voids and so does not run for these rooms; `count.mjs gaps` does that work here.
