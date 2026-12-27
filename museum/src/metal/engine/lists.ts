export type ListName = 'near' | 'mid' | 'distant' | 'far'
export interface ListInfo { glb: string; mid?: string; distant?: string; far?: string; from?: Partial<Record<ListName, number>>; lists?: { files: string[]; cells: Record<string, number[]> } }
export interface ListOf { name: ListName; file: string; from: number }

export const FROM = { mid: 16, distant: 16, far: 6, farAfterMid: 30 }
const BAND = 1.08, SLACK = 0.25, LINES = 1080, HALF = Math.tan(Math.PI / 6)

export function listsOf(r: ListInfo): ListOf[] {
  if (r.lists) return r.lists.files.map((file, i) => ({ name: (['near', 'mid', 'far'] as const)[Math.min(i, 2)], file, from: i }))
  const l: ListOf[] = [{ name: 'near', file: r.glb, from: 0 }], later = r.mid || r.distant ? FROM.farAfterMid : FROM.far
  for (const [name, from] of [['mid', FROM.mid], ['distant', FROM.distant], ['far', later]] as const) { const file = r[name]; if (file) l.push({ name, file, from: Math.max(0.5, r.from?.[name] ?? from) }) }
  return l.sort((a, b) => a.from - b.from)
}

export const reach = (lines: number, fov: number) => Math.max(1, (lines / LINES) * (HALF / Math.tan((fov * Math.PI) / 360)))

export function choose(from: readonly number[], away: number, was = -1, far = 1): number {
  const last = from.length - 1; if (was < 0) { let k = last; while (k > 0 && away < from[k] * far) k--; return k }
  let k = Math.min(was, last); while (k > 0 && away < from[k] * far) k--; while (k < last && away > from[k + 1] * far * BAND + SLACK) k++
  return k
}

/** The way to a room that shows its finest shape only to whoever stands in it (`alone` in its room.json, for flights of stairs, of which two are seen at every landing). From outside it counts as just beyond the step to its middle shape, however near the eye is. */
export const outsideOf = (from: readonly number[], away: number, far = 1) => (from.length > 1 ? Math.max(away, (from[1] * BAND + SLACK + 0.05) * far) : away)

export const cellOf = (node: string) => { const k = node.lastIndexOf('@'); return k < 0 ? '' : node.slice(k + 1) }
export const metresOf = (cell: string, l: NonNullable<ListInfo['lists']>): number[] => [0, ...(l.cells[cell] ?? Object.values(l.cells).reduce((a, b) => a.map((x, i) => Math.max(x, b[i] ?? x)), new Array<number>(l.files.length - 1).fill(1)))]
