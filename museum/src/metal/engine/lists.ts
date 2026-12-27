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

/** The form that comes only after the door has opened: the middle one, where a room has a near one and a far one as well. Its place in the list, -1 where none waits. So a room that is cut into forms is not heavier at its door. */
export const laterOf = (l: readonly ListOf[]) => { const k = l.findIndex((q) => q.name === 'mid'); return k > 0 && k < l.length - 1 && l[0].name === 'near' ? k : -1 }
/** The place in the list of the shape that is asked where walls and floors are: the one the room is named by, or the near one where that is still on its way behind the open door. An empty place would answer that there are none. */
export const askedOf = (r: ListInfo, late: number) => { const k = listsOf(r).findIndex((l) => l.file === r.glb); return k < 0 || k === late ? 0 : k }
/** What is drawn where the form `k` belongs: while the middle one is on its way the near one stands there, never a lesser one. */
export const standing = (k: number, awaited: number) => (k === awaited && k > 0 ? 0 : k)

export const reach = (lines: number, fov: number) => Math.max(1, (lines / LINES) * (HALF / Math.tan((fov * Math.PI) / 360)))

export function choose(from: readonly number[], away: number, was = -1, far = 1): number {
  const last = from.length - 1; if (was < 0) { let k = last; while (k > 0 && away < from[k] * far) k--; return k }
  let k = Math.min(was, last); while (k > 0 && away < from[k] * far) k--; while (k < last && away > from[k + 1] * far * BAND + SLACK) k++
  return k
}

/** The way to a room that shows its finest shape only to whoever stands in it (`alone` in its room.json, for flights of stairs, of which two are seen at every landing). From outside it counts as just beyond the step to its middle shape, however near the eye is. */
export const besideIt = (from: readonly number[], away: number, far = 1) => (from.length > 1 ? Math.max(away, (from[1] * BAND + SLACK + 0.05) * far) : away)

export const cellOf = (node: string) => { const k = node.lastIndexOf('@'); return k < 0 ? '' : node.slice(k + 1) }
/** The cell a mesh belongs to: what the name of its node, or its own, says after the last @; a great ring that turns is a cell of its own name. */
export const cellIn = (node: string, own: string, turns?: object): string => cellOf(node) || cellOf(own) || [node, own].find((n) => turns && n in turns) || ''
export const metresOf = (cell: string, l: NonNullable<ListInfo['lists']>): number[] => [0, ...(l.cells[cell] ?? Object.values(l.cells).reduce((a, b) => a.map((x, i) => Math.max(x, b[i] ?? x)), new Array<number>(l.files.length - 1).fill(1)))]
