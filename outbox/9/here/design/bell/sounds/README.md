# Sounds

| File | What |
|---|---|
| `RECORDINGS.md`, `recordings.json` | open recordings, with licence, size and page |
| `NOW.md` | what there is, and whether it is true |
| `PLAN.md` | the sound of the whole walk |
| `src/` | carillon, steps by metal, fire, wind at the lip, two notes, rules, plan as data |
| `words.en.json` | captions; the new keys: `bare, loam, hammers, near, furnace, edge, play, two, far` |
| `tests/` | 12 tests, each with a broken case |
| `listen/` | computed sounds as wave files, `numbers.md` beside them |

Run from `virtual-walkthrough-metal`:
`make/list.mjs` writes the list, `make/listen.ts <folder>` the wave files, `make/rooms.ts` the table of rooms.

Sounds come as `Float32Array` at 24,000 a second. To a buffer: `const b = ctx.createBuffer(1, a.length, 24000); b.copyToChannel(a, 0)`.
