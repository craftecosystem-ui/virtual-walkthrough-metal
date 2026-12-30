<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme-kit/assets/hero-dark.svg">
  <img src="docs/readme-kit/assets/hero-light.svg" width="100%" alt="The Great Bell, a museum of metal: one great bell above the clouds, with eight bells for the metals and seven rings for their uses">
</picture>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme-typing-svg.demolab.com?font=Plus+Jakarta+Sans&weight=600&size=20&duration=2800&pause=900&color=C090F5&center=true&vCenter=true&width=760&lines=A+museum+in+the+shape+of+one+great+bell;Eight+bells+say+what+metal+is;Seven+rings+say+what+it+is+for;A+gong+carries+you+up+to+the+dancer">
    <img src="https://readme-typing-svg.demolab.com?font=Plus+Jakarta+Sans&weight=600&size=20&duration=2800&pause=900&color=762CB1&center=true&vCenter=true&width=760&lines=A+museum+in+the+shape+of+one+great+bell;Eight+bells+say+what+metal+is;Seven+rings+say+what+it+is+for;A+gong+carries+you+up+to+the+dancer" alt="A museum in the shape of one great bell. Eight bells say what metal is. Seven rings say what it is for. A gong carries you up to the dancer.">
  </picture>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Plan-JavaScript_data-1E1B2E?style=for-the-badge&labelColor=762CB1" alt="Plan: JavaScript data">
  <img src="https://img.shields.io/badge/Shapes-Python_3.15-1E1B2E?style=for-the-badge&labelColor=762CB1" alt="Shapes: Python 3.15">
  <img src="https://img.shields.io/badge/Light-Blender_5.2-1E1B2E?style=for-the-badge&labelColor=762CB1" alt="Light: Blender 5.2">
  <img src="https://img.shields.io/badge/Rooms-glTF-1E1B2E?style=for-the-badge&labelColor=762CB1" alt="Rooms: glTF">
  <img src="https://img.shields.io/badge/Opening-29_December_2026-1E1B2E?style=for-the-badge&labelColor=762CB1" alt="Opening: 29 December 2026">
  <a href="https://github.com/craftecosystem-ui/virtual-walkthrough-metal/actions/workflows/readme-check.yml"><img src="https://github.com/craftecosystem-ui/virtual-walkthrough-metal/actions/workflows/readme-check.yml/badge.svg?branch=main" alt="README check status"></a>
</p>

The Great Bell is a virtual museum of metal: one bell as tall as a tower, hung above the clouds, with a hall for each
metal under its lip and a ring for each use of metal inside its wall. This repository holds the plan of that
building as data, the scripts that shape its rooms, the workflow that lights, checks and draws them, and the program
in which one walks through them, in [`museum/`](museum).

> [!IMPORTANT]
> The museum is open since **29 December 2026** at [great-bell.vercel.app](https://great-bell.vercel.app), with all its rooms and 671 works:
> 665 made by people, and 6 pieces that nature made. Its second and third release followed on the evening of the same day. See [Status](#status-of-the-rooms).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme-kit/assets/stats-dark.svg">
  <img src="docs/readme-kit/assets/stats-light.svg" width="100%" alt="At a glance: eleven levels, eight bells of metal, seven rings, a shaft of 56 metres">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme-kit/assets/divider-dark.svg">
  <img src="docs/readme-kit/assets/divider-light.svg" width="100%" alt="">
</picture>

## <img src="docs/readme-kit/assets/icons/sparkles.svg" width="32" align="top" alt="">&nbsp; The idea

**Below, eight bells say what metal is. Above, seven rings say what it is for.** A post of lamps joins them: it begins
in the fire where metal is melted and ends under the feet of the dancer. A gong as wide as the shaft rises along
the post and stops at every ring.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme-kit/assets/cards-dark.svg">
  <img src="docs/readme-kit/assets/cards-light.svg" width="100%" alt="What the museum holds: the arrival, eight bells, seven rings, the fire, the crown and the works">
</picture>

[![Section through the Great Bell from south to north: the chain bridge on the left, the bells under the lip, seven rings one over the other round the shaft, the dancer at the top and the fire below](docs/images/section.jpg)](docs/DRAWINGS.md)

*From south to north, looking west. Drawn from the building's own data.*

[![Section through the Great Bell from west to east: the Brass Bell on the left, the Bidri Bell on the right, seven rings one over the other round the shaft, the open lotus of the dancer at the top and the fire below](docs/images/cross-section.jpg)](docs/DRAWINGS.md)

*From west to east, looking north. Every plan, section and side view of the museum: [docs/DRAWINGS.md](docs/DRAWINGS.md).*

### Eleven levels

| Level | Height | What it is | Its character |
|---|---:|---|---|
| The Dancer | +64.8&nbsp;m | the crown hall | an open lotus: eight leaves, each worked as the bell below it, round the dancer in a ring of oil lamps |
| 7 Lamp | +56.0&nbsp;m | worship | flames only, in rows of small brass lamps, mirrored in a floor of oil; nobody walks above or below the images |
| 6 Sky | +46.4&nbsp;m | sky and time | one astrolabe: the true stars in blued steel, a dial of 24 hours in the floor, a beam of light that falls on the hour |
| 5 Body | +40.4&nbsp;m | adornment | five great gold beads to walk through, and a dress pin larger than a person |
| 4 Voice | +29.8&nbsp;m | music | a vault that opens like a horn over a waving wall; strike a gong, and a wave runs through 846 golden leaves |
| 3 Field | +20.8&nbsp;m | arms and tools of the field, shown as craft | iron grain, walls in the colours of heated steel |
| 2 Market | +15.4&nbsp;m | trade and weights | a lane between walls of stacked vessels, great scales overhead |
| The lip | +15.4&nbsp;m | a round above the clouds | a bazaar in the west, a carillon in the east |
| 1 House | +8.6&nbsp;m | table and house | hearth light under hanging bowls |
| The mouth | 0&nbsp;m | arrival, eight bells and the Round | where one looks up 56 m along the shaft |
| The Fire | -9.0&nbsp;m | making | a casting floor where the metal runs, great machines, games at their benches |

[![Nine round plans at one scale: the Dancer, Lamp, Sky, Body, Voice, Field, Market, House and the Fire, no two with the same outline](docs/images/levels.jpg)](docs/DRAWINGS.md#level-by-level)

*The Dancer, the seven rings and the Fire at one scale. Each of them large: [docs/DRAWINGS.md](docs/DRAWINGS.md#level-by-level).*

### Eight bells on the lowest level

![Plan of the lowest level: eight bells round the shaft, each with another outline, joined by bridges, with The Hold in the north and the chain bridge and the gate in the south](docs/images/level-lowest.jpg)

*The lowest level with every stand as it is in the museum today. In the north, under the lip, lies The Hold. Larger: [SVG](docs/architecture/plan.svg), [PNG](docs/architecture/plan.png).*

| Bell | How metal is worked there |
|---|---|
| Copper | raised with the hammer from one sheet |
| Bronze | cast in bell metal, almond in plan |
| Brass | cast, turned and polished |
| Thread | Dhokra: wax threads laid over a clay core, then cast |
| Iron | forged sheet, folded and riveted |
| Bidri | blackened zinc alloy with silver let in |
| Silver | chased from both sides |
| Gold | granulation and hanging drops |

The whole walk, stop by stop, is in [`WALK.md`](outbox/9/design/WALK.md); the real buildings and things behind the
idea, each with its page, are in [`PRECEDENTS.md`](outbox/9/design/PRECEDENTS.md).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme-kit/assets/divider-dark.svg">
  <img src="docs/readme-kit/assets/divider-light.svg" width="100%" alt="">
</picture>

## <img src="docs/readme-kit/assets/icons/landmark.svg" width="32" align="top" alt="">&nbsp; The first rooms

![The Gold Bell from the door: a dome of beaten gold with red niches, three great collars of twisted gold wire that carry the works in pendants, and a crown under a pavilion of wire in the middle](outbox/9/scenes/rooms/gold/pictures/entry-29.jpg)

*The Gold Bell from the door, drawn in Blender.*

No work stands on a post here. Each group hangs from one collar of twisted wire, 2.5 m high, and lies in one of its
pendants: the furniture is itself a piece of goldsmith's work. That idea now leads the other rooms.

| | |
|---|---|
| ![Three works in red pendants on one collar: chain, sceptre and badge](outbox/9/scenes/rooms/gold/pictures/worn-29.jpg) | ![The crown from the tomb Cheonmachong on its table between the wires of the pavilion](outbox/9/scenes/rooms/gold/pictures/crown-29.jpg) |
| ![The Copper Bell from the door: a bowl, a pot and a dish of hammered copper, each taller than a person, hold the works; a water vessel stands between them](outbox/9/scenes/rooms/copper/look-door.jpg) | ![The Brass Bell from the door: a great armillary sphere round a globe, three smaller spheres with works behind it](outbox/9/scenes/rooms/brass/pictures/door.jpg) |

*Gold: things worn, the crown, a coin 12 times enlarged behind the true four. Last: the Brass Bell, where armillary
spheres carry the works. Credits of all works shown: [Gold](outbox/9/scenes/rooms/gold/sources.md#the-eleven-works),
[Brass](outbox/9/scenes/rooms/brass/sources.md).*

![The Dancer from the south door: a bronze Nataraja on a high stand in a ring of small oil lamps that stand a second time in the dark floor; behind him great open leaves of metal, one a net with the evening sky in its meshes](outbox/9/scenes/rooms/crown/pictures/door.jpg)

*The end of the walk, 65 m up: the Dancer, among eight open leaves, each worked as the bell below it. Credits of the works:
[sources](outbox/9/scenes/rooms/crown/sources.md#works).*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme-kit/assets/divider-dark.svg">
  <img src="docs/readme-kit/assets/divider-light.svg" width="100%" alt="">
</picture>

## <img src="docs/readme-kit/assets/icons/workflow.svg" width="32" align="top" alt="">&nbsp; How a room is made

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme-kit/assets/pipeline-dark.svg">
  <img src="docs/readme-kit/assets/pipeline-light.svg" width="100%" alt="How a room is made: plan, shapes, bake, check, keep, draw">
</picture>

One file, [`plan.mjs`](outbox/9/design/plan.mjs), holds every floor, door, stand and step of the walk. A room's
script reads its places from there, builds the shapes and paints the skins. A push to a branch `rooms/9-<name>`
starts the workflow, which bakes the light in Blender, checks the room and keeps the result as a release.

```mermaid
%%{init: {"theme":"base","fontFamily":"Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif","themeVariables":{"fontSize":"15px","primaryColor":"#F2E9FE","primaryTextColor":"#1E1B2E","primaryBorderColor":"#9148D2","secondaryColor":"#FAEECD","secondaryTextColor":"#1E1B2E","secondaryBorderColor":"#CD9200","tertiaryColor":"#F3F1FA","tertiaryTextColor":"#1E1B2E","tertiaryBorderColor":"#A7A3BC","mainBkg":"#F2E9FE","nodeBorder":"#9148D2","nodeTextColor":"#1E1B2E","lineColor":"#AA69E9","textColor":"#857F9E","edgeLabelBackground":"#F9F5FF","clusterBkg":"#F9F5FF","clusterBorder":"#D6B6FB","titleColor":"#762CB1"}}}%%
flowchart TB
  subgraph Data["Plan and works"]
    P["plan.mjs<br/>places, doors, walk"]
    W["works.json<br/>sizes, licences"]
  end
  R["rooms/name/build.py<br/>shapes and skins"]
  subgraph GH["GitHub Actions: metal room"]
    S["shapes"] --> B["bake<br/>light, reflections"]
    B --> J["join and check"]
    J --> D["draw<br/>pictures"]
  end
  REL[("Release<br/>metal-baked")]
  SC[("Releases<br/>metal-works")]
  P --> R
  W --> R
  R --> S
  SC --> S
  J -->|room check holds| REL
  classDef accent fill:#762CB1,stroke:#5F1C93,color:#FFFFFF
  classDef gold fill:#FAEECD,stroke:#CD9200,color:#1E1B2E
  class P accent
  class REL,SC gold
```

Step by step, with the files a room hands over: [docs/HOW-A-ROOM-IS-MADE.md](docs/HOW-A-ROOM-IS-MADE.md).

## <img src="docs/readme-kit/assets/icons/layers.svg" width="32" align="top" alt="">&nbsp; Built with

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://skillicons.dev/icons?i=py%2Cblender%2Cnodejs%2Cts%2Cthreejs%2Cgithubactions&theme=dark&perline=6">
    <img src="https://skillicons.dev/icons?i=py%2Cblender%2Cnodejs%2Cts%2Cthreejs%2Cgithubactions&theme=light&perline=6" alt="Python, Blender, Node.js, TypeScript, Three.js, GitHub Actions">
  </picture>
</p>

| Part | With |
|---|---|
| Plan, its tests and its drawings | plain JavaScript modules on Node.js, `sharp` for the sheets |
| Shapes and skins | Python 3.15, NumPy, SciPy, Pillow |
| Light, reflections, pictures | Blender 5.2, Cycles, on GitHub's own machines |
| Room files and checks | glTF, glTF Transform, meshoptimizer, Three.js with three-mesh-bvh |

## <img src="docs/readme-kit/assets/icons/rocket.svg" width="32" align="top" alt="">&nbsp; Quick start

1. Clone the repository. Node.js 24 or newer is enough to test the plan.

   ```bash
   git clone https://github.com/craftecosystem-ui/virtual-walkthrough-metal.git
   cd virtual-walkthrough-metal/outbox/9/design
   mkdir -p out
   node check.mjs
   ```

   It answers `The plan holds.` or names what is wrong, with the place.

2. After a change of `plan.mjs`, write `plan.json` anew. Never change `plan.json` by hand.

   ```bash
   node export.mjs
   ```

3. Build the shapes and skins of one room. This needs Python 3.15, some gigabytes of memory and a few minutes.

   ```bash
   cd ../scenes/rooms/tools
   python -m pip install -r requirements.txt
   npm ci --ignore-scripts
   cd ../gold
   PYTHONPATH=../tools python build.py
   ```

   The files go to `outbox/9/scenes/rooms/_work`, which git leaves alone; `METAL_OUT` names another folder.

4. Look at a baked room: its shapes, light and reflections lie in the release `metal-baked`.

   ```bash
   gh release download metal-baked --pattern 'gold-9a7034b*'
   ```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme-kit/assets/divider-dark.svg">
  <img src="docs/readme-kit/assets/divider-light.svg" width="100%" alt="">
</picture>

## <img src="docs/readme-kit/assets/icons/badge-check.svg" width="32" align="top" alt="">&nbsp; Works and licences

<!-- works:readme -->

The museum shows **671 works**: 665 made by people and 6 pieces of ore, native metal and meteorite, which nature made.
312 are under CC0 1.0 and 354 under CC BY 4.0, 4 are marked as public domain by their museum, and 1 is shown by permission of its owner.

<!-- /works:readme -->

Every licence was read on the model's own record. Each work keeps its licence, its author and its link, and each
label says what is not known. All counts, and the credits that CC BY asks for:
[docs/WORKS-AND-LICENCES.md](docs/WORKS-AND-LICENCES.md).

> [!NOTE]
> **All rights reserved.** No licence has been chosen yet for the program, the scripts, the drawings and the rooms, on
> any branch. That one can read them here does not allow their use: please ask first. The works are not ours; each
> keeps its own open licence, as listed above.

## <img src="docs/readme-kit/assets/icons/gauge.svg" width="32" align="top" alt="">&nbsp; Budgets

The museum has to run on the small graphics chip of an ordinary notebook, at 30 pictures a second.

| At the bake, before the groups of furniture that came later | Budget | Gold Bell | Copper Bell | Brass Bell |
|---|---:|---:|---:|---:|
| Triangles, from inside | 120,000 | 119,798 | 117,693 | 126,895 (agreed for this room) |
| Triangles, from its neighbours | 24,000 | 22,038 | 21,565 | 23,972 |
| Lamps that polished metal mirrors | no limit | 88 | 151 | 76 |
| Surface without light of its own | 1 % | 0.00 % | 0.00 % | 0.00 % |

Measured on such a notebook on the lowest step: at most 24.6 ms for one picture in the Body, 26.5 ms on a ride of the gong; the limit is 33 ms.
All budgets, the rooms as they are packed today, and how long a jump takes: [docs/BUDGETS.md](docs/BUDGETS.md).

## <img src="docs/readme-kit/assets/icons/book-open.svg" width="32" align="top" alt="">&nbsp; Documentation

| Question | Read |
|---|---|
| Where is what, and why is the folder called `outbox/9`? | [docs/README.md](docs/README.md) |
| How do plan, rooms, releases and the museum's program fit together? | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| How does the building look, level by level? | [docs/DRAWINGS.md](docs/DRAWINGS.md) |
| How do I make a room? | [docs/HOW-A-ROOM-IS-MADE.md](docs/HOW-A-ROOM-IS-MADE.md) |
| What did the first rooms teach? | [HOW-GOLD-WAS-MADE.md](outbox/9/design/HOW-GOLD-WAS-MADE.md) |
| Which works, whose, under which licence? | [docs/WORKS-AND-LICENCES.md](docs/WORKS-AND-LICENCES.md) |
| What may a room weigh, and how fast is the museum? | [docs/BUDGETS.md](docs/BUDGETS.md) |
| What did each release bring, and what is left to do? | [release.md](museum/docs/release.md) |
| How does one walk through the museum? | [WALK.md](outbox/9/design/WALK.md) |
| What does each shared tool do? | [the tools' README](outbox/9/scenes/rooms/tools/README.md) |
| How is this README built? | [docs/readme-kit/README_STYLE.md](docs/readme-kit/README_STYLE.md) |

## <img src="docs/readme-kit/assets/icons/activity.svg" width="32" align="top" alt="">&nbsp; Status of the rooms

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme-kit/assets/timeline-dark.svg">
  <img src="docs/readme-kit/assets/timeline-light.svg" width="100%" alt="How the museum was made: the plan on 24 December, first versions of the rooms on 25 December, the light of seventeen rooms finished on 26 December, the last rooms and the last packing on 28 December, the opening on 29 December 2026">
</picture>

As of 29 December 2026, third release:

| Part | State |
|---|---|
| Plan of all eleven levels | complete, tested by `check.mjs` |
| Gold, Copper, Brass, Thread, Bidri, Bronze, Iron and Silver Bell, House, Market, Field, Sky, the Fire, Voice, Body, Lamp, the Dancer in the crown | **finished**, with real works |
| The Round, the shaft with the gong, The Hold, the lip with its bazaar and carillon | **finished** |
| The crossings between the bells, the stairs in the wall, the bell from outside | **finished** |
| New in the second release | the Body with its five great beads; running metal in the Fire; the Iron Bell in heat; the Thread Bell's net of light; sand that shows a tone in the Bronze Bell; the Sky as an astrolabe; the Lamp's rows of flames over oil; clouds with a body; the gong as the way to another floor from the map, and as an echo for one's own voice |
| In the museum | two walks with a guide, a short one of about five minutes and a long one through every open room (107 stops, about 55 minutes), which can be left and taken up again; eight games at the benches; a stall of the Bazaar. The words of 22 languages are drafts until people who speak them have read them |
| The museum's program | in [`museum/`](museum); what each release brought and what is still open stands in [release.md](museum/docs/release.md) |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme-kit/assets/footer-dark.svg">
  <img src="docs/readme-kit/assets/footer-light.svg" width="100%" alt="Made for the people who work metal by hand. DC Handicrafts, IIT Kharagpur, The Great Bell.">
</picture>
