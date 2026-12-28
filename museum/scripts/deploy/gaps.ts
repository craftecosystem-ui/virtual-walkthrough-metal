/** Where a visitor would see rough building: rooms of the plan that no packed room covers, and heights of the shaft between its floor and its roof where no packed storey stands. */
export interface Packed { covers?: string[]; turned?: { covers: string | string[] }[]; bounds?: { min: number[]; max: number[] } }
/** A room may also stand a second time, turned round an axis: the west half of the last steps is the east half once more. */
export const coveredBy = (rooms: Record<string, Packed>) => new Set(Object.values(rooms).flatMap((r) => [...(r.covers ?? []), ...(r.turned ?? []).flatMap((t) => [t.covers].flat())]))
export const uncovered = (rooms: Record<string, Packed>, plan: readonly string[]) => { const own = coveredBy(rooms); return plan.filter((id) => !own.has(id)) }
/** What nobody sees between two storeys: the lowest one begins 6 mm over the floor. */
const SLACK = 0.05
export function openHeights(rooms: Record<string, Packed>, low: number, high: number): [number, number][] {
  const l = Object.values(rooms).filter((r) => r.covers?.includes('shaft') && r.bounds).map((r) => [r.bounds!.min[1], r.bounds!.max[1]]).sort((a, b) => a[0] - b[0]), out: [number, number][] = []; let at = low
  for (const [from, to] of l) { if (from > at + SLACK && at < high) out.push([at, Math.min(from, high)]); at = Math.max(at, to) }
  if (at < high - SLACK) out.push([at, high]); return out
}
/** Things that a room itself carries under a name of their own, without an entry in the collection. None today: the machines of the Fire stand in their room without naming a work. */
export const BUILT_IN: readonly string[] = []
type Named = Record<string, { stands?: Record<string, { work?: string; bare?: boolean }> }>
interface Entered { id: string; slot: string; model: string }
/** Works that a packed room names at a place, though the collection knows none of that name there: their shadow or their hook would be drawn, and nothing over it. An enlargement bears the name of its work with a sign behind it. */
export const phantoms = (rooms: Named, works: readonly Entered[], built: readonly string[] = BUILT_IN) => {
  const at = new Set(works.map((w) => `${w.slot} ${w.id.replace(/[~*+]+$/, '')}`))
  return Object.entries(rooms).flatMap(([room, r]) => Object.entries(r.stands ?? {}).filter(([slot, s]) => s.work && !s.bare && !built.includes(s.work) && !at.has(`${slot} ${s.work.replace(/[~*+]+$/, '')}`)).map(([slot, s]) => ({ room, slot, work: s.work! })))
}
/** Entered works that have no file at all, neither far nor near. */
export const fileless = <W extends Entered>(works: readonly W[], files: Record<string, unknown>) => works.filter((w) => !files[`${w.model.replace(/^\/pieces\//, '')}.glb`])
