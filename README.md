<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme-kit/assets/hero-dark.svg">
  <img src="docs/readme-kit/assets/hero-light.svg" width="100%" alt="The Great Bell, a museum of metal: one great bell above the clouds, with eight bells for the metals and seven rings for their uses, in building">
</picture>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme-typing-svg.demolab.com?font=Plus+Jakarta+Sans&weight=600&size=20&duration=2800&pause=900&color=C090F5&center=true&vCenter=true&width=760&lines=A+museum+in+the+shape+of+one+great+bell;Eight+bells+say+what+metal+is;Seven+rings+say+what+it+is+for;A+gong+carries+you+up+to+the+dancer">
    <img src="https://readme-typing-svg.demolab.com?font=Plus+Jakarta+Sans&weight=600&size=20&duration=2800&pause=900&color=762CB1&center=true&vCenter=true&width=760&lines=A+museum+in+the+shape+of+one+great+bell;Eight+bells+say+what+metal+is;Seven+rings+say+what+it+is+for;A+gong+carries+you+up+to+the+dancer" alt="A museum in the shape of one great bell. Eight bells say what metal is. Seven rings say what it is for. A gong carries you up to the dancer.">
  </picture>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Plan-JavaScript_data-1E1B2E?style=for-the-badge&labelColor=762CB1" alt="Plan: JavaScript data">
  <img src="https://img.shields.io/badge/Shapes-Python_3.13-1E1B2E?style=for-the-badge&labelColor=762CB1" alt="Shapes: Python 3.13">
  <img src="https://img.shields.io/badge/Light-Blender_5.2-1E1B2E?style=for-the-badge&labelColor=762CB1" alt="Light: Blender 5.2">
  <img src="https://img.shields.io/badge/Rooms-glTF-1E1B2E?style=for-the-badge&labelColor=762CB1" alt="Rooms: glTF">
  <img src="https://img.shields.io/badge/Status-in_building-1E1B2E?style=for-the-badge&labelColor=762CB1" alt="Status: in building">
  <a href="https://github.com/craftecosystem-ui/virtual-walkthrough-metal/actions/workflows/readme-check.yml"><img src="https://github.com/craftecosystem-ui/virtual-walkthrough-metal/actions/workflows/readme-check.yml/badge.svg?branch=main" alt="README check status"></a>
</p>

The Great Bell is a virtual museum of metal: one bell as tall as a tower, hung above the clouds, with a hall for each
metal under its lip and a ring for each use of metal inside its wall. This repository holds the plan of that
building as data, the scripts that shape its rooms, the workflow that lights, checks and draws them, and the program
in which one walks through them, still on a branch of its own: [`site/take-over`](https://github.com/craftecosystem-ui/virtual-walkthrough-metal/tree/site/take-over/museum).

> [!IMPORTANT]
> The museum is **in building** and not open yet. The program is built in public on the branch
> [`site/take-over`](https://github.com/craftecosystem-ui/virtual-walkthrough-metal/tree/site/take-over/museum) and comes to `main` with the release. Seventeen rooms have
> their light finished and are now being tuned in it. See [Status](#status-of-the-rooms) for each of them.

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
  <img src="docs/readme-kit/assets/cards-light.svg" width="100%" alt="What the museum will hold: the arrival, eight bells, seven rings, the fire, the crown and the works">
</picture>

![Section through the Great Bell from south to north: the chain bridge on the left, the bells under the lip, seven rings one over the other round the shaft, the dancer at the top and the fire below](docs/images/section.jpg)

*Section, the first drawing from the plan's own data. The full sheets are in
[`outbox/9/design`](outbox/9/design/README.md).*

### Eleven levels

| Level | Height | What it is | Its character |
|---|---:|---|---|
| The Dancer | +64.8&nbsp;m | the crown hall | an open lotus: eight leaves, each worked as the bell below it, round the dancer in a ring of oil lamps |
| 7 Lamp | +56.0&nbsp;m | worship | flames only; nobody walks above or below the images |
| 6 Sky | +46.4&nbsp;m | sky and time | walls like a cut meteorite, a window of glowing olivine, stars on the floor |
| 5 Body | +40.4&nbsp;m | adornment | small dark rooms like beads on a string |
| 4 Voice | +29.8&nbsp;m | music | a vault that opens like a horn over a waving wall; strike a gong, and a wave runs through 846 golden leaves |
| 3 Field | +20.8&nbsp;m | arms and tools of the field, shown as craft | iron grain, walls in the colours of heated steel |
| 2 Market | +15.4&nbsp;m | trade and weights | a lane between walls of stacked vessels, great scales overhead |
| The lip | +15.4&nbsp;m | a round above the clouds | a bazaar in the west, a carillon in the east |
| 1 House | +8.6&nbsp;m | table and house | hearth light under hanging bowls |
| The mouth | 0&nbsp;m | arrival, eight bells and the Round | where one looks up 56 m along the shaft |
| The Fire | -9.0&nbsp;m | making | a casting floor, great machines, games at their benches |

### Eight bells on the lowest level

![Plan of the lowest level: eight bells round the shaft, each with another outline, joined by bridges, with the chain bridge and the gate in the south](docs/images/level-lowest.jpg)

*First drawing. The works of the Gold, the Copper and the Brass Bell stand in new places since; `plan.json` has them.*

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

*The Gold Bell from the door, drawn in Blender. In the program it is still being tuned.*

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
| Shapes and skins | Python 3.13, NumPy, SciPy, Pillow |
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

3. Build the shapes and skins of one room. This needs Python 3.13, some gigabytes of memory and a few minutes.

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

The list has **568 works** from 135 named holders: 293 under CC0 1.0, 271 under CC BY 4.0 and 4 marked as public domain by their museum.
Most come from the Cleveland Museum of Art (73), the Minneapolis Institute of Art (35) and the Jagiellonian University Museum, Collegium Maius (32).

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

| | Budget | Gold Bell | Copper Bell | Brass Bell |
|---|---:|---:|---:|---:|
| Triangles, from inside | 120,000 | 119,798 | 117,693 | 126,895 (agreed for this room) |
| Triangles, from its neighbours | 24,000 | 22,038 | 21,565 | 23,972 |
| Lamps that polished metal mirrors | no limit | 88 | 151 | 76 |
| Surface without light of its own | 1 % | 0.00 % | 0.00 % | 0.00 % |

All budgets and how they were found: [docs/BUDGETS.md](docs/BUDGETS.md).

## <img src="docs/readme-kit/assets/icons/book-open.svg" width="32" align="top" alt="">&nbsp; Documentation

| Question | Read |
|---|---|
| Where is what, and why is the folder called `outbox/9`? | [docs/README.md](docs/README.md) |
| How do plan, rooms, releases and the museum's program fit together? | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| How do I make a room? | [docs/HOW-A-ROOM-IS-MADE.md](docs/HOW-A-ROOM-IS-MADE.md) |
| What did the first rooms teach? | [HOW-GOLD-WAS-MADE.md](outbox/9/design/HOW-GOLD-WAS-MADE.md) |
| Which works, whose, under which licence? | [docs/WORKS-AND-LICENCES.md](docs/WORKS-AND-LICENCES.md) |
| What may a room weigh? | [docs/BUDGETS.md](docs/BUDGETS.md) |
| How does one walk through the museum? | [WALK.md](outbox/9/design/WALK.md) |
| What does each shared tool do? | [the tools' README](outbox/9/scenes/rooms/tools/README.md) |
| How is this README built? | [docs/readme-kit/README_STYLE.md](docs/readme-kit/README_STYLE.md) |

## <img src="docs/readme-kit/assets/icons/activity.svg" width="32" align="top" alt="">&nbsp; Status of the rooms

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme-kit/assets/timeline-dark.svg">
  <img src="docs/readme-kit/assets/timeline-light.svg" width="100%" alt="The museum so far: the plan on 24 December, first versions of the rooms on 25 December, the light of seventeen rooms finished on 26 December, all of them now being tuned in the program, then the last rooms and the opening">
</picture>

As of 26 December 2026:

| Part | State |
|---|---|
| Plan of all eleven levels | complete, tested by `check.mjs`; places of works still move while rooms are made |
| Gold, Copper, Brass, Thread, Bidri, Bronze, Iron and Silver Bell, House, Market, Field, Sky, the Fire, Voice, Body, Lamp, the Dancer in the crown | **light finished**, with real works; now being tuned in the program |
| The crossings between the bells | an earlier version is baked |
| Round, shaft with the gong, outside, the ways in the wall | in work, nothing baked here yet |
| The lip | planned and drawn |
| In the walking museum | two walks with a guide, a short one of about five minutes and a long one through every open room (106 stops, about 55 minutes, once all are open), which can be left and taken up again; eight games at the benches; a stall of the Bazaar. The words of 22 languages are drafts until people who speak them have read them |
| The museum's program | being built and tuned in public on [`site/take-over`](https://github.com/craftecosystem-ui/virtual-walkthrough-metal/tree/site/take-over/museum); comes to `main` with the release, not open yet |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme-kit/assets/footer-dark.svg">
  <img src="docs/readme-kit/assets/footer-light.svg" width="100%" alt="Made for the people who work metal by hand. DC Handicrafts, IIT Kharagpur, The Great Bell.">
</picture>
