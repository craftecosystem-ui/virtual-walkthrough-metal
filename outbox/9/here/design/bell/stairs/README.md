# The stairs

## Order of the steps

| | Step | Command |
|---|---|---|
| 1 | The plan's measures, written to `NUMBERS.md` | `bash go.sh measure.py` |
| 2 | Skins, into `trial/skins/stair-*` | `bash go.sh skins.py walls`, then `treads`, `risers`, `ribs`, `common`, `made` (cast iron, spun bowls, bell, ceiling, smooth wall, glass); one wall alone: `wall_mouth`, the way down: `wall_mouth-east` |
| 3 | A flight: `room.glb`, `far.glb`, `room.json`, `steps.json` | `bash go.sh stairs.py mouth-west`, or `mouth` for both sides |
| 4 | Joints, needles, treads, headroom, gaps, written to `shapes/<flight>/check.txt` | `bash go.sh check.py mouth-up-west` (`proof` behind it runs the broken cases) |
| 6 | How dark the treads are, going up and going down, reckoned from the lamps | `bash go.sh dark.py mouth-up-west` (`proof` puts hoods out) |
| 7 | Look, on the processor | `bash go.sh see.py mouth-up-west foot mid top land` writes `see/look-*.png`; `mid@.3` looks from another place |
| 8 | Cards, and the jobs for `scene.py` | `bash go.sh cards.py`, `bash go.sh jobs.py` |

`make/stairs.py`: `section` is the outline of each ring's vault, `vault` its ribs and plates, `WIRE` the thickness of the rail. Everything else is one program for all.
