# Documentation of the Great Bell

| Question | Read |
|---|---|
| How do plan, rooms, releases and the museum's program fit together? | [ARCHITECTURE.md](ARCHITECTURE.md) |
| How does the building look, level by level? | [architecture/index.html](architecture/index.html), to be opened in a browser |
| How do I make a room? | [HOW-A-ROOM-IS-MADE.md](HOW-A-ROOM-IS-MADE.md) |
| Which works, whose, under which licence? | [WORKS-AND-LICENCES.md](WORKS-AND-LICENCES.md) |
| What may a room weigh, and how fast is the museum? | [BUDGETS.md](BUDGETS.md) |
| What did each release bring, and what is still open? | [release.md](../museum/docs/release.md) |
| Which room is how far, and does its metal get its light? | [ROOMS.md](ROOMS.md) |
| How are day and night made, and what stands round each room? | [HOURS.md](HOURS.md) |
| How is the README built? | [readme-kit/README_STYLE.md](readme-kit/README_STYLE.md) |

## Where is what

| Path | What lies there |
|---|---|
| `docs/` | this documentation |
| `.github/workflows/metal-room.yml` | builds, bakes, checks and draws a room |
| `.github/workflows/metal-skins.yml` | keeps the pictures of a room's skins beside its bake |
| `.github/workflows/metal-panoramas.yml` | draws the panoramas of a kept bake again under another sky |
| `.github/workflows/readme-check.yml` | checks README, `docs/` and their pictures |
| `museum/` | the museum's program, its tests, and the scripts that pack, look at and release it ([release.md](../museum/docs/release.md)) |
| `outbox/9/design/` | the plan as data, its tests and drawings, the list of works, the design papers ([index](../outbox/9/design/README.md)) |
| `outbox/9/home/` | the pictures and words of the rooms' cards on the home page, and the list of pictures still to be taken |
| `outbox/9/scenes/rooms/` | one folder for each room, and the shared `tools/` |
| `outbox/9/scenes/bells`, `bells2` | the first trials of the bells; the tools' ancestors |
| `outbox/9/scenes/rings`, `rings-high` | first drawings of the seven rings |
| `outbox/9/scenes/hall`, `shaft`, `outside` | scripts of the crown hall, the shaft with its gong, and the bell seen from outside |
| `outbox/9/rooms/silver/` | the first drawings of the Silver Bell |

**Why `outbox/9`?** The folder is a leftover from the time when the design was handed over as parcel number 9. Scripts, the
workflow and all branches of rooms use this path, so it stays until the rooms are done. Read it as "source".

The older scripts in `bells`, `bells2`, `hall` and `outside` are kept as a record. They expect the folder layout of that time and files that
are not here, so they do not run as they lie; the rooms do not need them. What runs everywhere is `design/` and `scenes/rooms/`.

## Packages held back

Looked up on 30 December 2026. These two of the museum's own packages wait:

| Package | Stays at | Newest | Why |
|---|---|---|---|
| `typescript` (TypeScript 6, for ESLint and `next build`) | 6.0.2 | 7.1.2 | `typescript-eslint` 8.79.0 refuses it. npm says: `peer typescript@">=4.8.4 <6.1.0" from typescript-eslint@8.79.0`. The type check itself runs on 7.1.2, under the name `@typescript/native` |
| `tsx` | 4.23.16 | 4.23.18 | the packer of the rooms runs with it, and with another version every room is packed anew |

## In a room's folder

| File | What it is |
|---|---|
| `README.md` or `idea.md` | the idea of the room |
| `card.md` | its state: bake, figures, small faults that are left |
| `sources.md` | every claim and every work, each with its page |
| `build.py` and its helpers | shapes and skins |
| `job.json` | what is baked and drawn |
| `pictures/` | a few drawings, some of them of earlier rounds; `card.md` says which |

## Branches

| Branch | What it is |
|---|---|
| `main` | what is valid now |
| `rooms/9` | the same, as the meeting point of the rooms |
| `site/take-over` | where the museum's program was built until its opening |
| `rooms/9-<name>` | a maker's work on one room; a push with a changed `job.json` starts the workflow |

No licence has been chosen yet, so all rights are reserved, on every branch. The works keep their own licences.

Branches of baked rooms are kept, because each bake is named after the commit it was made from.
