# Thick lattices for the room shader

`thick.glsl` goes before `main` in the room's fragment shader, with `THICK` set for skins that carry `thick` and `reach`. `uThick` holds the two in metres. The distance to the edge lies in the alpha of the colour, 0.5 on the edge.

In `main`, in place of the present cut:

1. Take `gx = dFdx(t)` and `gy = dFdy(t)` before any branch.
2. Where alpha is over the cut, shade the front as now.
3. Otherwise turn the view into the skin's own metres with the tangents of the relief: `slope = vec2(dot(T, -v), dot(B, -v)) / dot(N, v)`, both tangents of length one.
4. Call `through(vUv, slope, far, gx, gy, hit, depth)`, with `far` falling from 1 at 5 m to 0 at 8 m. When it answers no, discard.
5. When it answers yes, `sideOf(hit, gx, gy)` gives the side's direction in the skin: use `T * x + B * y` as the normal, turned over the first 4 mm of depth from the front's normal so that the edge catches the light, the colour at the nearest metal, and darken by `mix(1., .35, depth / uThick.x)`.

Checked: the arithmetic by `thick_test.py` against slow marching, and a run in Chrome with pictures from near, from the side and from across a room (`node thick-test.mjs <skins>`, writes to `../renders`). A pierced wall that fills 1920 x 1080 took 0.02 to 0.03 ms flat and 0.05 to 0.07 ms thick on a GeForce RTX 5070. Still to do: the frame time on the small chip, and a run inside the museum's own shader.
