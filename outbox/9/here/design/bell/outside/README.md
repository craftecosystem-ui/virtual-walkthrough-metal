# The outside: great bell, rings, gate, chain, lip

Two things come from the same numbers in `../plan.json`: the large pictures (Blender) and the web room `web/rooms/outside`.

## The web room, on the processor, in this order

| Step | Command | Time, memory |
| --- | --- | --- |
| Map of India as relief, near and middle | `python land.py` | run, whole outline: 5,328 points, 308 rings |
| Skins of the bell's wall from the flat bakes in `flat/` | `python tiles.py walk=outside-walk wall-low=outside-wall-low wall-high=outside-wall-high:2` | about 1.5 min; 0.9 GB measured on `wall-low`. Joints become lapped seams here (`LAP`) |
| All other skins | `python paint.py` (or single names) | 1 min, 1.4 GB |
| Shapes, three lists of faces, `room.json`, `flames.npy` | `python web.py` | 6 s |
| The common check | `bash hold.sh` | 3 s |
| Joints, needles, shared planes, with a broken case each | `python proof.py room near far` | 15 s |
| What lies on the floors: each thing that is meant is named there with its place and size; anything else, and anything on the gate within the width of the bridge, stops the run | `python floors.py` | 10 s |
| The openings; first whether the core wall follows the section in all three lists | `python openings.py` | 5 s |
| Triangles and draws per view | `python views.py` (`-v` names the heaviest cells) | 5 s |
| Skins: size, MB on the card, nearest eye, points per cm | `python weights.py` | stops above 385 MB; before that 384.6; now 382.3 with `frame`, `beam` and `argent` |
| Pictures without a graphics card | `node glance.mjs near gate west` (views in `jobs/glance.json`) | 5 s a view |

`land.py` must run before `web.py`: the middle list reads `gate/land-mid.npz`. `bash owed.sh` does everything in order.

## The pictures and the light, on the graphics card

`python hang.py` (after `parts.py`) tests that nothing hangs lower than 2.2 m within 1 m of a railing or walkway of the eight bells; it must find the old drops each time. Visitors and the lamps that stand on railing posts are left out. The Gold Bell follows 0.95 + 0.05 |sin 12a|, a from its own bearing; the plan's points every 2 degrees must lie on it.

`python parts.py` writes the parts, `bash go.sh <job>` renders `jobs/<job>.json`. With `"room"` in the job Blender loads exactly the web files. The order is in `GAP.md`.

## Rules worth keeping

- The outline of India is read from the museum's own data by `gate.py`. No point is moved, left out or cut, at any distance. The middle list has fewer points inside the raised face only. The far list, for more than 160 m, farther than anyone can stand, has the flat disc, whose picture is drawn from the same whole outline with all islands. `land.py` stops when a point or an island is missing.
- `lists` in `room.json`: which file a cell is drawn from by the distance to its nearest point. The nodes have the same names in all three files, so a cell can be changed alone. The joints between wall cells lie under the eight ribs.
- `turns` in `room.json`: axis, degrees a second and range of each ring. They swing and do not go round: a full turn would strike the chain.
- `proof.py` allows 100 places on the map, in `west@gate-west` only, where a point of the coast lies at most 0.5 mm from another stretch of coast. The true outline has 86 of them; the rest is a margin for rounding. Everything else keeps its limit of 12, and a corner 2 mm off in the map must be found on every run.
- After every change of shape, bake again; the light picture is packed anew.
- `hold` in the room's folder keeps the packer away until light and capture are there.
- Not for the repository: `flat/*.exr`, `flat/*.npz`, `parts/`, `clouds/`, `renders/`, `try/`; all of it is made by the commands above.

## Middle list

The aim is 250,000 triangles. What nobody can see is taken out in the scripts: flat faces cut several times, faces lying against each other, the inside of the map's raised face, the bell wall's curve below a third of a pixel at 45 m. Last build 252,095, with a core that had lost its shape; reckoned about 249,000 with the right shape and the savings written since. `web.py` prints the true number. If it is still above, the next savings can be seen, on a screen of 1,080 lines:

- bells under the lip with 5 sides instead of 6: 1,150 triangles; the edge moves by 3.6 cm, about 3 pixels at 10 m
- leaves under the fire's dish, 12 triangles instead of 40: 1,800 triangles; they are seen at a flat angle from the gate and the bridge, from about 46 m from the axis outward

Not to be touched: the outline of India. The rings already stand at their limit, 0.03 to 0.05 m off the circle at 50 m.

## The skins of the core and the rails

`core` is 22 m wide: the first 11 m are untouched bronze, the second the same bronze rubbed bright by hands. `web.py`, `hollow`, lays 11 m on a sixteenth of the core and 8 m on each drum from floor to floor, and takes the second half only at doors, niches and porch. `rail` holds three strips side by side, handrail, rods and posts; its 1.9 m are the space between two posts.

`frame` is for the frames of door, niches, porch and windows and the hoops of the core: the lower half of the picture is bright gilt bronze for the crests, the upper half dark for flutes, flanks and reveals. `dress` in `web.py` chooses by how far a face stands back.

## The stalls

Nine trades, from south to north along the west lip: pots, bells, locks, lamps, wire, foil, tools, scales, anklets and toys. All wares are plain shapes made here: no works of museums, nothing sacred. The counters stand exactly on `stalls` of the plan.
