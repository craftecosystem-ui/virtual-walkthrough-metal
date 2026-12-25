# The games at the Fire

Eight games of making. Two are complete in logic, texts and panel: **Tune the Bell** and **Colour the Steel**. Six have tested rules, a design and texts. Nobody has played any of them yet in a browser.

- `DESIGN.md`: the eight ideas, sources, controls, what was dropped
- `src/metal/games/`: ready to be copied to the same place in the museum. `kit/` is shared, `tune/` and `steel/` are the finished ones, the other six folders hold `rules.ts` only
- `src/metal/games/games.en.json`, `stations.en.json`, `others.en.json`: the texts, by key
- `test.sh`: 40 tests (39 have run, see `STATE.md`), then the types against the museum's own code (it names faults elsewhere in the museum too, but only ours count). `eslint.config.mjs`: the museum's rules for this folder
- `look.mts`: pictures into `looks/`, reckoned on the processor. `render.mjs`: both panels as plain HTML

The pictures of both games are reckoned point by point, so no game asks for a second drawing surface on the graphics card while the hall is loaded.
