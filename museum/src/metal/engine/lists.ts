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

export const cellOf = (node: string) => { const k = node.lastIndexOf('@'); return k < 0 ? '' : node.slice(k + 1) }
export const metresOf = (cell: string, l: NonNullable<ListInfo['lists']>): number[] => [0, ...(l.cells[cell] ?? Object.values(l.cells).reduce((a, b) => a.map((x, i) => Math.max(x, b[i] ?? x)), new Array<number>(l.files.length - 1).fill(1)))]
