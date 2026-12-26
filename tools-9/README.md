# Tools that build the archives

These scripts made `field-1.zip`. They turn one scan into three files (far, near, full), prove them against the scan and pack them with `sources.json`.

## What you need
- Node 26.14.0 and the packages in `package.json`: `npm install` in this folder.
- Python 3.13.7 with `requirements.txt`: numpy 2.5.5, scipy 1.18.1, pillow 13.0.0.
- Blender is not used.
- Other versions will most likely work, but the sums of the files may then differ.

## Order of steps
1. **Scan or rebuilt?** `python tools/handmade.py <scan.glb or scan.gltf.zip>`. LOOK means: look closely at the parts it names. It is a hint, not a verdict; "no round part" means that the measure says nothing.
2. **One file.** `python tools/onefile.py <scan.gltf.zip> scan/<id>.glb`. The bytes of net and pictures stay as they are.
3. **Enter the work** in `works.json`, see below. `source` is relative to the folder of `works.json`.
4. **Build and prove.** `python run.py works.json out <id> <id> ...`. It ends with a list of every file: triangles, distance from the scan, tear check. Exit code 1 means that a file is over a limit.
5. **Look by eye** at `out/seen/<id>.pair.jpg`, `.far.pair.jpg` and `.full.pair.jpg`: the scan above, our file below. These pictures draw glass as if it were solid.
6. **Pack.** `python pack.py works.json out <name>.archive.json`. It writes `<name>.zip`, its sum, `<name>.sources.json` and `<name>.README.md` beside the list. Add `check` at the end to test without packing. It packs nothing if a file is over its distance limit, has changed since it was measured, or has no picture beside the scan.
7. **Look in the engine**, far beside near at 4 m. No script replaces that.

## A work in works.json
- `fit`: `["max", metres]` sets the longest side, `["x", metres]`, `["y", ...]` or `["z", ...]` one side. The form is never stretched.
- `turn`: list of `[axis, degrees]`, in order. Upright, the front to +z.
- `more.near.tris`, `more.far.tris`: triangles aimed at. `more.farError`: how far the far file may stray, as a part of the length; a small number can bring more triangles than asked for.
- `more.crumbs`: loose pieces of fewer triangles than this are left out. Say so in the README of the archive.
- `fullMap`: side of the largest picture in the full file.
- `farGlass`: `{"tris": 400, "colour": [1, 1, 1, 0.22]}` keeps glass in the far file, which otherwise has none. Where the scan has a colour picture on the glass, the mean colour of that picture is used in place of `colour`.
- `glassColour`: `{"m1": [0.05, 0.2, 0.3, 0.3]}` sets colour (linear) and opacity of a glass part by hand. Rarely needed, see below.
- `glassPicture`, `glassRelief`: longest side in pixels of the glass's colour picture (256) and relief (1024). 0 leaves it out.

## Limits
- Far: at most 5,000 triangles and 4 mm from the scan. Full: at most 300,000 triangles.
- Near and full: 0.4 % of the length, at most 0.5 mm on a work under 60 cm.
- The boxes of the three files agree within 1 %.
- The tear check says LOOK from 20 points on one side. Then look at that side, near beside far.
- `run.py` does not stop for LOOK, and `pack.py` does not know the triangle limits: read the list.

## What is in the files
- `COLOR_0` is not a colour. Red is the openness of the point (1 open, 0 closed), green and blue are the shadows of two lamps used in our own check.
- On large flat triangles the openness can show as dark patches. Check flat faces, such as dials, in the engine.
- Normal maps point down in green.
- A scan that states its reflection in its own way (specular and gloss) is built twice and joined; `run.py` does that by itself. If the result carries the reflection as a picture, `pack.py` asks for `"needs": "shine-3.patch"` in the entry.
- Clear materials of such a scan (glass: alpha blend or transmission) keep their transparency in near and full. The first version of `sgsplit.py` made them solid and opaque: files built with it from a scan with glass must be built again. For the far file set `farGlass`.
- Glass whose colour stands in a picture of the scan: near and full carry a cut-out of that picture and of its normal map; the far file, and near and full where the picture is one even colour or repeats over the part, carry the mean colour. Opacity is the scan's if it is above 0.25, else at most 0.22. That holds for glass in plain numbers too. Metal and roughness are the scan's mean, roughness at least 0.04. The build log says `clear part ...` for each. If the colour cannot be read, the build stops with a message.
- Tools from before this change made such glass white. Files built with them from a scan with a colour picture on clear glass must be built again.

## The list for packing
`example/field-example.archive.json` shows an entry. Titles, holder, number, size and licence come from the work's own page; the script cannot check them. `licence_read` is the time at which you read the licence. `far_exceptions`, `near_exceptions` and `full_exceptions` (`{"<id>": {"mm": 4.2}}`) let a named work pass the distance limit; name it in `readme` too.

## Worked example
The horse bit 42c25921 of `field-1`, Museum of Tarnów Land, CC0 1.0, https://sketchfab.com/3d-models/42c25921412149fbaba056315ac36100
The scan is not in this folder. Download it as glTF (a zip), then:

```
python tools/onefile.py <download>.zip example/scan/42c25921.glb
python run.py example/works.json example/out 42c25921
python pack.py example/works.json example/out example/field-example.archive.json
```

`example/expected.json` holds the SHA-256 of the scan as one file and of the three results.

Tried on 26 December 2026 from a fresh copy of this folder, with the package versions above already installed: this work and the hoe 8e42185b, which takes the second way of building, came out equal to `field-1` in every byte, and the entry in `sources.json` was the same. Not tried from this folder: `npm install` itself, scans in OBJ, PLY or STL, and scans whose full file must first be brought under 300,000 triangles.

Tried again on the same day after the change to glass: both works came out with the same bytes as before. The telescope acefc3a7, whose two lenses have their colour in a picture, came out with that colour in all three files. With a colour made unreadable on purpose the build stopped with a message and wrote no file.

Memory: a process that takes more than 6 GB is stopped. `GB=8` before the command raises that.
