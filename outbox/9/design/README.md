# The Bell: layout of the metal museum

**Drawings** (each as `.png` and `.svg`): `section` long section, `level-lowest` the eight bells, `rings` all seven rings, `ring-voice` one ring, `crown` the hall of the dancer, `map` the map in the visitor's hand. These here are the first drawings, of 24 December; as the museum stands today they are in [`docs/DRAWINGS.md`](../../../docs/DRAWINGS.md).

**Words and figures**
- `WALK.md`: the walk step by step, what the older museums have and where it is here, open questions
- `ENGINE.md`: what the stone museum's engine carries, the pieces of work with hours, the risks
- `works.md`: the 121 works of the first part, place by place, with licence, holder, size and what is not known
- `PRECEDENTS.md`: the real buildings and things behind the plan, each with its page, and what the page does not say
- `COST.md`: what is seen from each stop of the gong and from every other place, and what it costs on a small chip
- `SCORE.md`: the plan against the second plan of the stone museum
- `ROOMS.md`: the form in which a finished room is handed over, and the budget of each part

**The plan itself**
- `plan.mjs`: every floor, ring, bell, ramp, stair, door, stand and step of the walk, in this one file; `crown.json`: the places of the thirteen works round the dancer
- `check.mjs`: the building's own tests, `node check.mjs`
- `export.mjs`: writes the plan with every curve as points, for the makers of rooms
- `cost.mjs`, `tell.mjs`: count what is seen; `section.mjs`, `sheets.mjs`, `map.mjs`: draw the sheets (they need `sharp`); `live.mjs`: what the museum shows today, for the sheets; `page.mjs`: writes `docs/architecture`; `gather.mjs`: brings the side views of the halls, the first design and the map's plates there
- `lib/`: geometry, tests and drawing helpers
