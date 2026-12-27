/** How far a point may be moved, as a share of the longest side, and how many points its pictures have a side. */
export const MOVED = 0.004, POINTS = 256
/** The grain of this shape in millimetres, for the table of measures: `w`, `h` and `d` are the sides of the work in metres. The engine shows it only where that is less than half a point of the screen. */
export const lightGrain = (w, h, d) => +Math.max(2000 * MOVED * Math.max(w, h, d), Math.sqrt((2.6 * (w * h + w * d + h * d) * 1e6) / (POINTS * POINTS * 0.6))).toFixed(2)
