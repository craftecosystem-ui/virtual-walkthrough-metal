# The ring of lamps

Room `lamp`, storey `lamp`, floor at 56 m. The idea is in `IDEA.md`, what is done and open in `STATE.md`, the numbers in `card.md`, the jobs for the graphics card in `GAP.md`.

## Files

| File | What it does |
|---|---|
| `make/form.py` | sizes from `plan.json` and `works.json`, names of the stands |
| `make/place.py` | where every lamp of the walls stands, how old it is, whether it burns. Shape, soot and flames all read it here: move a lamp here and its soot moves with it |
| `make/ring.py` | all shapes; `python ring.py web` also exports |
| `make/skins.py` | all surfaces; `python skins.py wall1 floor` makes only those |
| `make/finish.py` | puts `trial/rooms/lamp` together |
| `make/check.sh` | shapes, export, joints, room check |
| `make/reckon.sh` | light by rays on the processor, and where the darkest tenth lies |
| `make/look.py` | pictures by the room's own flames, with shadows, mirrors and highlights, no card: `python look.py ring-40`. The places are in `shots.json` |
| `make/read.py` | `dark`: the darkest tenth; `works 32 9`: how a work reads from three metres |
| `make/test_light.py` | the reckoning against a value on paper, a plate between, and a broken case |
| `make/scene.py`, `jobs/`, `run.sh` | for the card. **Never run** |

## How `look.py` differs from the engine

Direct light, shadows, one bounce, mirrors and highlights are reckoned from the same flames (12.3 times the height squared, at one metre, as in the engine). There is no light from the shaft, the gong or the landings; those openings are black. One colour of light. Exposure is one fixed number for all pictures, whereas the engine sets its own from the captures.
