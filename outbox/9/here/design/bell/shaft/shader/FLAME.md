# The flame: what the engine has to do

`flame.glsl` replaces the main function of the flame's fragment shader in `flames.ts`. Root, body, soft edge and tip are in it, and a slow run of the outline upwards.

1. Hand `id` from the vertex to the fragment shader (`flat out float id`, `flat in float id`); it is already worked out there. For flat values, use the first corner of the triangle as `glsl.ts` provides.
2. Declare `uTime` in the fragment shader.
3. Lower `uFlame.x` from 95 to about 6. At 95 every part of the flame burns out to white, whatever its colour. Set the final value by eye beside the Cycles picture; the halo, `uFlame.y`, stays.
4. Keep the present flicker in height and the lean in the vertex shader.
5. Where a visitor has asked for less motion, hold `uTime` still.
6. Far away, where the flame is only a few pixels wide, `far` brings back the present hard edge, so that rows of lamps do not grow dim.

Not yet run in a browser: the card is not free. To be looked at from 1 m, 5 m and 20 m, with the frame time on the small chip.
