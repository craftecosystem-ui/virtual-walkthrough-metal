interface Points { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number }
/** The crown of petals on the great Bell stands where the two flights up from the Market are wider than its skin: seen from the stairs, copper blades stood across the steps. `PETALS` and `SKIN` are the names of the meshes in the Outside; `ACROSS`: how far beside the line of the doorways the first petal and the first of the skin stand in a flight, `UNDER`: the skin is only in the way below this height. The petals beside the doorways reach into no flight and stay. */
const PETALS = 'petal-gilt@core', SKIN = 'core@core', ACROSS = { [PETALS]: 6.95, [SKIN]: 11 } as Record<string, number>, UNDER = 20.6
/** Where an eye is within the Bell: [height from, to], the radius of the flights, and that in the doorways of the Market, whose deck runs through under the petals. There, and before the doors of the Field above, no wall is in the way of the petals beside the door but none of a flight is in sight, so nobody sees them come or go. */
const TALL = [12, 24], ROUND = 29.35, DOOR = 27.2, WIDE = 3.6, FIELD = 20, ABOVE = 30.6
/** Whether an eye is in the flights up from the Market, or in the Bell beside them. */
export const amongPetals = (x: number, y: number, z: number) => y > TALL[0] && y < TALL[1] && Math.hypot(x, z) < (Math.abs(x) > WIDE ? ROUND : y > FIELD ? ABOVE : DOOR)
/** The shell of the Fire as the open air sees it: its upper plate reaches out to 26 m a metre below the Mouth, through the two flights down to the Fire, and hung there under their vault. */
const SHELL: readonly string[] = ['bronze@fire', 'gilt@fire'], FLIGHT = [22, 25.5], DEEP = [-10.5, 2.2]
/** Whether an eye is in the flights between the Mouth and the Fire, or on a landing at their ends. They have no window, and from the Mouth's doorways the sill hides the plate, so nobody sees the shell go. */
export const byTheFire = (x: number, y: number, z: number) => { const r = Math.hypot(x, z); return r > FLIGHT[0] && r < FLIGHT[1] && y > DEEP[0] && y < DEEP[1] }
/** Whether the open air's own flames are left out there: the tall ones over the bed under the Bell are 22 metres from its middle. They stood in the stairs to the Fire, whose walls hide the bed, and from the rails of the Mouth and the House they stood in the empty pit until the Fire had come. Within the Bell only the bed itself glows meanwhile. */
export const flameless = (on: readonly string[], e: { x: number; y: number; z: number }) => (on.length > 0 && on.every((id) => /^(?:round|gong)$|^(?:fire|mouth|house|market|field|voice|body|sky|lamp)-/.test(id))) || (e.y < 0 && byTheFire(e.x, e.y, e.z))
/** From where such a mesh is left out, in part or whole. */
export const leftOut = (name: string) => (SHELL.includes(name) ? byTheFire : amongPetals)
/** The faces of such a mesh, first those that stay, then those that stand in a flight: an eye within the Bell sees only the first `within` corners. Nothing for every other mesh. */
export function bladesLast<T extends Uint8Array | Uint16Array | Uint32Array>(name: string, at: Points, index: T): { index: T; within: number } | null {
  if (SHELL.includes(name)) return { index, within: 0 }
  const across = ACROSS[name]; if (!across) return null
  const blade = (i: number) => { for (let k = i; k < i + 3; k++) { const y = at.getY(index[k]); if (Math.abs(at.getX(index[k])) < across || y < 15.4 || y > UNDER || Math.hypot(at.getX(index[k]), at.getZ(index[k])) > 31) return false } return true }
  const stay: number[] = [], go: number[] = []; for (let i = 0; i < index.length; i += 3) (blade(i) ? go : stay).push(index[i], index[i + 1], index[i + 2])
  if (!go.length) return null; const to = index.slice() as T; to.set(stay); to.set(go, stay.length); return { index: to, within: stay.length }
}
