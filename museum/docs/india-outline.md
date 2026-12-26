# The outline of India

`src/metal/world/indiaGeometry.ts` holds the outline the museum draws, on the map and on the western disc of the gate.

**Source.** DataMeet, `Country/india-osm.geojson`: one MultiPolygon, `admin_level: 2`, with the official depiction of the Government of India. This was not assumed. It was checked with points inside and outside before anything was simplified, and the same seven tests were run again on the simplified outline, because simplifying is what silently cuts off a salient or drops a group of islands.

**The seven tests.**

| | Must be |
|---|---|
| Aksai Chin | inside |
| Gilgit-Baltistan | inside |
| Muzaffarabad | inside |
| Lhasa | outside |
| Karachi | outside |
| Northern extent | 37.0820° N, so the outline is not cut at the Line of Control (about 35.5° N) |
| Southern extent | 6.7560° N at Indira Point, so the Nicobar Islands are there |

Most other data sets (Natural Earth, world-atlas, plain OpenStreetMap extracts) do not use this depiction. Never put one of them in its place because it is smaller or easier to fetch.

**What simplifying cost.** Douglas-Peucker at 0.012 degrees, three decimal places, stored as differences: 6,651,148 bytes became 18.3 KiB, 245,160 points became 5,677. All 307 polygons and all 308 rings are kept; none was dropped for its size, because the smallest rings are Lakshadweep. 95 rings that are narrower than the tolerance are kept as the box around them, which is their true extent.

**Form.** The usual polyline encoding (zig-zag, five bits a character) over an alphabet that needs no escaping. It is decoded once, when a page first draws the outline: one pass over 5,677 points.

If the tolerance ever changes, run the seven tests again before the outline is shown.
