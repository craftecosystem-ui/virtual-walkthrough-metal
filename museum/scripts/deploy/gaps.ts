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
