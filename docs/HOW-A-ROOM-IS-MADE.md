# How a room is made

What follows is the order that proved itself in the Gold Bell and the Brass Bell. The full story, with every wrong turn,
settings for gold, velvet and lamps, and what Brass added, is in
[`HOW-GOLD-WAS-MADE.md`](../outbox/9/design/HOW-GOLD-WAS-MADE.md).

## The idea first

**The furniture is itself a work of the craft, and one object serves a whole group.** Before anything is built:

1. What large thing does this craft make that carries, holds or hangs smaller things?
2. Can one such object carry three or four works, with its open side to the visitor?
3. Does its form come from the way the metal is worked?
4. Does it look good from behind? Visitors come in behind at least one group.
5. Could it stand in another room? Then it is not finished.

In the Gold Bell it is a collar of twisted wire, in the Brass Bell an armillary sphere.

## The order of work

```mermaid
%%{init: {"theme":"base","fontFamily":"Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif","themeVariables":{"fontSize":"15px","primaryColor":"#F2E9FE","primaryTextColor":"#1E1B2E","primaryBorderColor":"#9148D2","secondaryColor":"#FAEECD","secondaryTextColor":"#1E1B2E","secondaryBorderColor":"#CD9200","tertiaryColor":"#F3F1FA","tertiaryTextColor":"#1E1B2E","tertiaryBorderColor":"#A7A3BC","mainBkg":"#F2E9FE","nodeBorder":"#9148D2","nodeTextColor":"#1E1B2E","lineColor":"#AA69E9","textColor":"#857F9E","edgeLabelBackground":"#F9F5FF","clusterBkg":"#F9F5FF","clusterBorder":"#D6B6FB","titleColor":"#762CB1"}}}%%
flowchart TB
  A["Object<br/>for a group"] --> B["Measured sizes<br/>of the works"]
  B --> C["Places and walk<br/>in plan.mjs"]
  C --> D["Floor, walls,<br/>vault"]
  D --> L["Light and dark<br/>door, middle"]
  L --> E["Near pictures<br/>of every work"]
  E --> F{"Checks hold?"}
  F -->|no| D
  F -->|yes| G["One bake"]
  G --> H["Card, sources,<br/>pictures"]
  classDef accent fill:#762CB1,stroke:#5F1C93,color:#FFFFFF
  class G accent
```

A drawing without a bake takes about 7 to 15 minutes, a complete run with bake 30 to 45. So everything is settled in
drawings, and the bake comes once, at the end.

## 1. Places

Put the places of the works and the walk into `outbox/9/design/plan.mjs`, then:

```bash
cd outbox/9/design
mkdir -p out
node export.mjs
node check.mjs
```

Works that lie on one shelf get the same `on`; only they may be closer than 1.2 m.

## 2. Works

Sizes come from [`works.json`](../outbox/9/design/works.json), the scans from the releases `metal-works-1` and
`metal-works-2`. A scan that is missing is drawn as a plain body of the true size, and the log says so. Such a picture is
for the maker; it is never shown as a finished room.

A work under about 9 cm may have an enlargement behind the true piece. Its label says how many times, and it is not
counted as a work.

## 3. Shapes and skins

`rooms/<room>/build.py` makes both. Relief finer than about 1 cm belongs in the relief picture, not in triangles. `Hall` in
the shared tools gives the shell of a bell; other rooms bring their own.

## 4. The job

`rooms/<room>/job.json` says what is baked and drawn:

```json
{
  "room": "gold", "web": true, "samples": 24,
  "bake": { "samples": 16, "size": 2048 },
  "captures": [{ "file": "cap-1.npy", "at": [12.0, 2.4, 36.0], "samples": 12, "wide": 2048 }],
  "shots": [{ "name": "door", "eye": [18.4, 1.6, 26.0], "at": [14.6, 2.5, 35.3], "fov": 88 }]
}
```

Without `bake` and `captures` the run only draws. The numbers above are an example.

### Light and dark first

Before the first bake, two small pictures are judged by a tool, from the door and from the middle: is most of the picture
darker than the works, does each work stand out from its ground, where does the eye go first, what is hidden? Its measure is a
finished hall of the museum of stone. How to use it: [the tools' README](../outbox/9/scenes/rooms/tools/README.md#light-and-dark-before-any-bake).

## 5. The run

Push the changed `job.json` to a branch `rooms/9-<name>`. The workflow *metal room* then runs:

| Part | Does |
|---|---|
| `shapes` | proves the tools on small known cases, fetches the works, runs `build.py` |
| `bake` | light and panoramas in Blender, spread over machines |
| `join` | writes the room's files, counts them, runs the room check |
| `keep` | puts the bake into the release `metal-baked`, only if the check holds |
| `draw` | the pictures |

```bash
gh run list --branch rooms/9-<name> --limit 1
gh run download <run> --dir <folder>
```

The shapes and skins are made with Python 3.15 and the packages in [`requirements.txt`](../outbox/9/scenes/rooms/tools/requirements.txt). The scripts of `bake` and `draw` run inside Blender, which brings a Python of its own; that one changes only with Blender.

Pictures and reports lie there for 3 days, the bake for 14 days and, if it holds, in the release.

## 6. The room check

[`room-check.mjs`](../outbox/9/design/room-check.mjs) looks at the finished files from many places at eye height. It asks:

- Is there floor everywhere on the walk, at the plan's height, with headroom?
- Is the shell shut, so that the sky is seen only through openings that are meant?
- Does every surface have light of its own, and is no place black?
- Do furniture outlines leave the walk, the doors and the places to look from free?
- Is the room within its [budget](BUDGETS.md)?

A room whose shapes were changed after its light was drawn is also asked by [`places.py`](../outbox/9/scenes/rooms/tools/places.py) whether every corner still lies on the light that was drawn for its place.

A room is handed over when it says `holds`.

## 7. The papers

- `card.md`: the name of the bake with its SHA-256, the figures, the small faults that are left.
- `sources.md`: every claim with the page that says it, every work with its credit, and what was looked for in vain.
- `pictures/`: from the door, before each group, looking up, the main work. Each under 400 KB.

## Before it is shown

- Does the eye go to the main work from the door? `look.py` answers it in figures.
- Does each group read as one object from ten metres?
- Is every work clear at one metre, neither white nor black?
- Does every work touch what holds it?
- Are sacred works raised, with nobody above them, and part of no game? `check.mjs` tests what lies above, by the `stand` and `worship` of each work in `works.json`.
