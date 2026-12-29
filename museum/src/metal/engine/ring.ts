/**
 * The hall of the Body is a ring whose two halves are cut by five walls across it, in which the great beads stand. Here is told what a mirror there has before it.
 */

/** What stands inside a ring and is not in the outline of its hull: the drum in its middle, by its radius in metres, and the walls across it, by their bearing from north in degrees, east counted up. */
export interface Inner { drum: number; walls: readonly number[] }
/** The most walls the program knows. */
export const WALLS = 5
export const WITHIN: Readonly<Partial<Record<string, Inner>>> = { body: { drum: 11.3, walls: [82.5, 130.5, 156.8, -87, -140.8] } }
/** The great bead that stands in each wall: how far from the middle of the ring and how high over the floor its own middle lies, and the room round it, across and along the way through it, in metres. What belongs to the bead does not mirror the wall that it stands in, or that wall would lie on it with a hard edge. */
export const BEAD = { from: 18.58, high: 1.25, wide: 2.95, deep: 1.1 }
/** Which way each wall goes from the middle of the ring, east and south; nothing where there is none. */
export const acrossOf = (id: string): [number, number][] => Array.from({ length: WALLS }, (_, i) => { const b = WITHIN[id]?.walls[i]; return b === undefined ? [0, 0] : [Math.sin((b * Math.PI) / 180), -Math.cos((b * Math.PI) / 180)] })
/**
 * How far a mirrored ray goes to the drum or to one of the walls, whichever is first. Without it the mirror looked through them: low in the shields beside the great beads lay a spot with a torn rim, a piece of floor two chambers farther on.
 * What hangs on a wall looks away from it and never meets it. `core` is the ray's way to a round body (metal.ts).
 */
export const RING_GLSL = `
uniform float uDrum;uniform vec2 uWalls[${WALLS}];
float ringed(vec3 p,vec3 r,float t){t=min(t,core(p,r,uDrum,uAxis.z,uAxis.w));for(int i=0;i<${WALLS};i++){vec2 w=uWalls[i],n=vec2(w.y,-w.x),h=p.xz-uAxis.xy;float a=dot(r.xz,n),d=dot(h,n);if(abs(a)<1e-5||(abs(d)<${BEAD.deep.toFixed(2)}&&length(vec2(dot(h,w)-${BEAD.from.toFixed(2)},p.y-uAxis.z-${BEAD.high.toFixed(2)}))<${BEAD.wide.toFixed(2)}))continue;float k=-d/a;if(k>.02&&dot(h+r.xz*k,w)>0.)t=min(t,k);}return t;}
`
