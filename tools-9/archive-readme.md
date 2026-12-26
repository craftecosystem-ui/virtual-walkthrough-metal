# Works for the hall "{hall}"

`sources.json` lists every work: files, credit, licence, true size, front, how it rests, its stand, and the SHA-256 of each file.

## Files
- `works/<id>.far.glb` for a look across the room, `works/<id>.glb` for a look from near, `works/<id>.full.glb` for the closest look, where there is one. `files_note` tells when a step was left out.
- glTF 2.0, one file each, pictures inside. Nothing else is loaded.
- Units are metres, y is up. Put height 0 of the file on the top of the stand; what lies below 0 (`below_m`) goes into the stand and must not be seen.

## Loading
- The meshes are packed with `EXT_meshopt_compression`: in three.js, `GLTFLoader.setMeshoptDecoder(MeshoptDecoder)`; the decoder comes with three.js and as the package `meshoptimizer`.
- The pictures are WebP (`EXT_texture_webp`); numbers are stored short (`KHR_mesh_quantization`). three.js reads both by itself.
- **Normal maps point down in green.** Turn them over: `material.normalScale.y *= -1`.
- **`COLOR_0` is not a colour.** Red says how open a point is to its surroundings (1 open, 0 closed); green and blue are the shadows of two lamps of our own check. Set `material.vertexColors = false`, or the works turn odd colours. Red may be used as soft shade.

## Showing
- `front` is the side for the visitor. `front_known` says how we know: "seen" on pictures of the file, or "front not known": then `front` is null and any side may look to the visitor. `front_note` tells what looks to +z.
- `rests` says whether the work stands by itself or needs a holder. Read `size_note` before you measure a stand.
- `turn` lists the turns, in degrees and in order, that set the original file upright. `size_stated` was read on `page` or `museum_page`.
- Works with `sacred: true` stand raised, take part in no game and are not for sale.
- Show `credit` beside each work. CC BY 4.0 asks for the name, the link to the licence and a word on changes (`changes`).
- `stand_sure: false` means that the stand is only likely; the reason stands beside it.
- An empty value (null) means: not told on the pages we read.
- Words in `changes`: lighter = fewer triangles and smaller pictures; size = brought to its true size; turned = set upright, front forward; surface = colour, metal or shine that the file does state was changed by us, `surface_note` says how.
