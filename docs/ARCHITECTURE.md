# Architecture

The museum is made in three steps that meet only in files: the **plan** says where everything is, the **rooms** give it
shape and light, and the **museum** lets a visitor walk through it. All three are in this
repository: the plan and the rooms in `outbox/9`, the museum's program in `museum/`.

```mermaid
%%{init: {"theme":"base","fontFamily":"Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif","themeVariables":{"fontSize":"15px","primaryColor":"#F2E9FE","primaryTextColor":"#1E1B2E","primaryBorderColor":"#9148D2","secondaryColor":"#FAEECD","secondaryTextColor":"#1E1B2E","secondaryBorderColor":"#CD9200","tertiaryColor":"#F3F1FA","tertiaryTextColor":"#1E1B2E","tertiaryBorderColor":"#A7A3BC","mainBkg":"#F2E9FE","nodeBorder":"#9148D2","nodeTextColor":"#1E1B2E","lineColor":"#AA69E9","textColor":"#857F9E","edgeLabelBackground":"#F9F5FF","clusterBkg":"#F9F5FF","clusterBorder":"#D6B6FB","titleColor":"#762CB1"}}}%%
flowchart TB
  PM["plan.mjs<br/>the building"] -->|export.mjs| PJ["plan.json<br/>every curve as points"]
  PM --> CH["check.mjs<br/>tests"]
  PM --> SH["section, sheets, map<br/>drawings"]
  WJ["works.json<br/>the works"] --> RM
  PJ --> RM["Rooms<br/>shapes, skins"]
  RM --> BK["Bake and check"]
  BK --> RL[("metal-baked")]
  RL --> MU["The museum<br/>its program"]
  PJ --> MU
  WS[("metal-works")] --> BK
  WS --> MU
  classDef accent fill:#762CB1,stroke:#5F1C93,color:#FFFFFF
  classDef gold fill:#FAEECD,stroke:#CD9200,color:#1E1B2E
  class PM accent
  class RL,WS gold
```

## The plan

[`plan.mjs`](../outbox/9/design/plan.mjs) is the only place where the building is written down: floors, bells, rings, ramps,
stairs, doors, stands, and the walk. `export.mjs` turns it into `plan.json`, in which every curve is a row of points. All
others read `plan.json`; nobody keeps a second list of measures.

> [!WARNING]
> `check.mjs` reads `plan.mjs`. A place changed only in `plan.json` is neither tested nor safe: the next export removes it.

Lengths are metres, x to the east, y up, z to the south, with the axis of the great bell at 0, 0. The mouth of the bell
is at height 0.

What `check.mjs` tests:

| Rule | Limit |
|---|---|
| Every space is reached on foot, and none is a dead end | without the gong |
| Slope of the ways in the wall | at most 12.5 %, except the last steps to the crown |
| From the walk to the edge of a stand | at least 0.35 m |
| Between the edges of two stands | at least 1.2 m; closer only if both lie on one shelf (`on`) |
| Above a sacred work | nobody walks there. Tested for every place kept for one, and for every stand whose work says `"worship": true` in `works.json` |
| Every work in `works.json` | names its `stand`; a sacred one, or one with the name of a god or a saint, also says whether it is an image made for worship (`"worship"`: true or false) |
| The outer rings | never touch the building, also while they turn |
| Works in one view on a ring | at most 14; up to 17 on the first 5.5 m of the walk inside the east door of the Body, where twelve stand in a row on the first pins |

## The drawings

![Plan of the lowest level: the Round in the middle, eight bells round it, The Hold in the north, the gate and the bridge of links in the south](images/level-lowest.jpg)

Every plan, section and side view, with the pictures themselves: [DRAWINGS.md](DRAWINGS.md). The main ones also as one page for a
browser: [architecture/index.html](architecture/index.html).

| Drawing | Shows |
|---|---|
| [Section](architecture/section.png) ([SVG](architecture/section.svg)) | from south to north, looking west: all eleven levels |
| [Cross section](architecture/cross-section.png) ([SVG](architecture/cross-section.svg)) | from west to east, looking north |
| [Lowest level](architecture/plan.png) ([SVG](architecture/plan.svg)) | the Round, the eight bells, The Hold, the gate and the Chain |
| [Levels](architecture/levels.png) ([SVG](architecture/levels.svg)) | the Dancer, the seven rings and the Fire at one scale; each of them large in [DRAWINGS.md](DRAWINGS.md#level-by-level) |
| [The Dancer](architecture/dancer.png) ([SVG](architecture/dancer.svg)) | the hall at the top and its twelve works |
| [Map](architecture/map.png) ([SVG](architecture/map.svg)) | the design of the map in the visitor's hand |

The walls are those of `plan.mjs`. The stands, The Hold and the names of the works are read from the museum's own files by
[`live.mjs`](../outbox/9/design/live.mjs), because The Hold was built after the plan. The five beads of the
Body and the eight leaves of the crown are written into the two scripts by hand, after `museum/src/metal/engine/ring.ts` and
`outbox/9/scenes/rooms/crown/lotus.py`. To draw anew, run these in `museum/`:

```bash
mkdir -p ../outbox/9/design/out
WIDE=2600 node ../outbox/9/design/section.mjs
VIEW=north WIDE=2600 node ../outbox/9/design/section.mjs
WIDE=2200 node ../outbox/9/design/sheets.mjs mouth rings crown
RING=house,market,field,voice,body,sky,lamp,fire WIDE=1900 node ../outbox/9/design/sheets.mjs ring
node ../outbox/9/design/map.mjs
node ../outbox/9/design/page.mjs
node ../outbox/9/design/gather.mjs
```

## The spaces

```mermaid
%%{init: {"theme":"base","fontFamily":"Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif","themeVariables":{"fontSize":"15px","primaryColor":"#F2E9FE","primaryTextColor":"#1E1B2E","primaryBorderColor":"#9148D2","secondaryColor":"#FAEECD","secondaryTextColor":"#1E1B2E","secondaryBorderColor":"#CD9200","tertiaryColor":"#F3F1FA","tertiaryTextColor":"#1E1B2E","tertiaryBorderColor":"#A7A3BC","mainBkg":"#F2E9FE","nodeBorder":"#9148D2","nodeTextColor":"#1E1B2E","lineColor":"#AA69E9","textColor":"#857F9E","edgeLabelBackground":"#F9F5FF","clusterBkg":"#F9F5FF","clusterBorder":"#D6B6FB","titleColor":"#762CB1"}}}%%
flowchart TD
  AR(["Arrival<br/>a round in the clouds"]) --> CN["The Chain"]
  CN --> CY["The Cymbals<br/>gate"]
  CY -->|two stairs| LP["The lip<br/>bazaar, carillon"]
  CY --> RO["The Round"]
  RO --- BE["Eight bells<br/>one after another"]
  RO -->|down| FI["The Fire"]
  RO -->|gong, or ways in the wall| RI["Seven rings<br/>House to Lamp"]
  RI -->|bridges from Market| LP
  RI --> CR["The Dancer"]
  classDef accent fill:#762CB1,stroke:#5F1C93,color:#FFFFFF
  class RO accent
```

The two ways inside the wall wind round each other, one for going up and one for going down. The gong joins the same
floors in the open shaft. A ring's gates open only while the gong stands there, so one never sees two rings at once. That
also keeps the number of triangles in view small.

## The rooms

A room is a folder in [`outbox/9/scenes/rooms`](../outbox/9/scenes/rooms). Its scripts import the shared
[`tools`](../outbox/9/scenes/rooms/tools/README.md) and hand over the same few files for every room:

| File | What it holds |
|---|---|
| `room.glb` | the shapes as seen from inside, one mesh for each skin |
| `middle.glb`, `far.glb` | simpler shapes for the middle distance and for neighbours |
| `light.npy` | the baked light, without colour |
| `cap-1.npy`, `cap-2.npy` | panoramas: what the metal of the room mirrors |
| `room.json` | skins, places and turns of the works, lamps, what moves, where furniture stands |

The form is described in [`ROOMS.md`](../outbox/9/design/ROOMS.md), its newer keys in the tools' README.

**How metal gets its look.** Nothing is traced while a visitor walks. Metal mirrors a stored panorama, placed right by a
simple outline of the room; the stored light says how bright it is there; and the lamps of the scene are given along as a
list, so that polished metal shows their highlights.

## What a visitor waits for

Rooms come one after another while a visitor walks. Two things hide what is not here yet:

- **The cover** falls over every jump, by the map or by a link. It lifts when all that is in sight is here. It stays for as long as one of these is missing, however long that takes: the hall one stands in, a room without which the picture would go dark at once, the ways between the small bells where their floor reaches in, and by the small bells the wall of the great Bell. After two minutes it says so and offers to ask again. Only what is none of these is given up after a while, so that the cover lifts without it.
  A shut door right before the visitor holds it too, until it stands open. Seen from above, it stays until what is seen from there is here. The number on it counts bytes, also of files still on their way.
- **"Enter without waiting"** is offered after nine seconds, on the opening page and on the cover. One press is enough. The museum then waits for the hall alone, and few files are under way at once. The small bells stand far off in their plain shells and grow out of them into their true form. Works appear one by one, and a line says how many are still coming. The next jump waits for everything in sight again.
- **The dark on foot** closes when the next room is not here. Doors and gates stay shut, and the feet stop before them, until what lies behind has come. A gate to the gong waits for every storey in sight behind it, in its light form. Other leaves wait for the room right behind them, and three seconds at most for its works. Where a bridge begins behind them they wait for the bridge, half a minute at most. If something is missing all the same, the last whole picture stays on the screen, with words, until the next whole one is drawn.

Both ask by one rule (`missing` and `needed` in [`house.ts`](../museum/src/metal/engine/house.ts)), so that one does not close behind the other. For the small bells, the ways between them, the Lip and parts of The Hold a light form is enough at first. Measured times: [BUDGETS.md](BUDGETS.md#what-it-costs).

## How a picture keeps its pace

**The sharpness** gives way when pictures come too slowly ([`pace.ts`](../museum/src/metal/engine/pace.ts)). Where fewer points win no time it rises again to the sharpest that costs none.

**Not everything is asked in every picture.** On foot, with no room on its way, what to fetch and what to give back is asked twenty times a second. How far every skin is from the eye is reckoned in shares, some in each picture ([`ways.ts`](../museum/src/metal/engine/ways.ts)); a way that is a few pictures old counts as shorter than it is, never as longer. Where a floor mirrors, only what the mirror did not show is placed anew for the picture itself ([`placing.ts`](../museum/src/metal/engine/placing.ts)).

**What walls hide is drawn all the same.** The code can leave it out by a table of what cannot be seen from where ([`unseen.ts`](../museum/src/metal/engine/unseen.ts), made and proved by [`unseen.mjs`](../museum/scripts/look/unseen.mjs)), but no table is in use: [`unseen.json`](../museum/src/metal/world/unseen.json) is empty. Measured on a tablet on 31 December 2026 it won at most three pictures a second in the six places tried, for there the graphics card holds the pace and not the number of things. In the proof some things were hidden that could be seen through narrow gaps.

## The film

Two flights share one player (`museum/src/metal/engine/film.ts`). The **arrival** is played when somebody enters: seven stops, 24 seconds, fixed in the build. The **film** goes through all levels in about seven minutes and begins with the same flight. Its stops are `museum/src/metal/content/tour.json`, drawn by `museum/scripts/film/path.ts`; the studio and Sutradhar change this list, up to 240 stops.

- **A stop** says where the eye is and where it looks, and may name a line, an hour, a weather, a cut, the storey where the gong stands, and a stroke on the gong. Between two stops with different storeys the gong rides and carries the eye.
- **Its rooms come first.** While it plays, the line carries only what lies on its way: what the next 14 seconds need, then as much of the next 90 as there is memory for. Before a place that is not here the film slows down and stands still. At a cut it grows dark, and the light returns only when the next place is here.
- **Any second** can be chosen on its bar, also in a room that is not here yet. A room that is closed at present is left out, up to the next cut.
- **Afterwards** the visitor has the hour and the weather of before back and stands on the nearest floor where one can walk.
- **The eye passes through nothing.** `museum/tests/unit/metal-film-way.test.ts` measures the whole way against walls, floors, works, stands, the gong and its gates, and allows nothing nearer than 0.3 m. `npx tsx scripts/film/way.ts stops.json` does the same with a list of one's own.

## The releases

These are the archives of baked rooms and works on GitHub. The releases of the museum itself stand in [release.md](../museum/docs/release.md).

| Release | Holds | Named |
|---|---|---|
| `metal-baked` | baked rooms and their skins | `<room>-<commit>.zip`, `<room>-<commit>-skins.zip` |
| `metal-works-1`, `metal-works-2` | scans of the works, made light for the web | `<room>.zip`, `<room>-2.zip` and so on |

Each archive has its SHA-256 beside it. A bake is never replaced or taken out; a new one gets a new name, and the notes of
the release mark the old one as old. The `card.md` of a room names the valid one.
