import * as THREE from 'three'

/** How a small bell is shaped: how far from its middle its wall stands at each height, from the mouth to the top. */
export type Outline = readonly (readonly number[])[]
const ROWS = 24, ROUND = 64
/** The shell of a small bell with the outline of the true one, for the film: as many points as the plain one of the plan, so that one file of colours fits both. */
export function shellOf(o: Outline): THREE.BufferGeometry {
  const long = o.slice(1).map((q, i) => Math.hypot(q[0] - o[i][0], q[1] - o[i][1])), all = long.reduce((a, b) => a + b, 0)
  const at = (k: number) => { let i = 0, d = k * all; while (i < long.length - 1 && d > long[i]) d -= long[i++]; const t = Math.min(1, d / long[i]); return new THREE.Vector2(o[i][0] + (o[i + 1][0] - o[i][0]) * t, o[i][1] + (o[i + 1][1] - o[i][1]) * t) }
  /* the last ring closes the top */ const wall = Array.from({ length: ROWS }, (_, i) => at(i / (ROWS - 1))); wall.push(new THREE.Vector2(1e-3, o[o.length - 1][1] + 0.3))
  return new THREE.LatheGeometry(wall, ROUND)
}
