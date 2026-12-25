export interface Mould { rows: readonly string[] }
export type Way = readonly [x: number, y: number]
export interface Pour { cup: Way; vents: readonly Way[]; share: number }
export type Cell = 'metal' | 'air' | 'cold' | 'pits'
export interface Cast { cells: Map<string, Cell>; whole: boolean; faults: Exclude<Cell, 'metal'>[] }
export const LIQUID = 9
export const BREATH = 0.12
const key = (x: number, y: number) => `${x},${y}`
export const hollow = (m: Mould, x: number, y: number) => m.rows[y]?.[x] === '.'
const SIDES: readonly Way[] = [[0, -1], [1, 0], [-1, 0], [0, 1]]
export function cellsOf(m: Mould): Way[] { const out: Way[] = []; m.rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '.') out.push([x, y]) }); return out }
export function reach(m: Mould, from: Way, floor = Infinity): Set<string> {
  const seen = new Set<string>(); if (!hollow(m, ...from) || from[1] > floor) return seen
  const go: Way[] = [from]; seen.add(key(...from))
  for (let p = go.pop(); p; p = go.pop()) for (const [i, j] of SIDES) { const x = p[0] + i, y = p[1] + j; if (y <= floor && hollow(m, x, y) && !seen.has(key(x, y))) { seen.add(key(x, y)); go.push([x, y]) } }
  return seen
}
export const canLeave = (m: Mould, c: Way, openings: readonly Way[]) => { const r = reach(m, c, c[1]); return openings.some((o) => r.has(key(...o))) }
const thin = (m: Mould, [x, y]: Way) => (!hollow(m, x - 1, y) && !hollow(m, x + 1, y)) || (!hollow(m, x, y - 1) && !hollow(m, x, y + 1))
export function pour(m: Mould, p: Pour): Cast {
  const cells = new Map<string, Cell>(), open = [p.cup, ...p.vents], wet = reach(m, p.cup), all = cellsOf(m)
  const air = new Set(all.filter((c) => !wet.has(key(...c)) || !canLeave(m, c, open)).map((c) => key(...c)))
  const order = all.filter((c) => !air.has(key(...c))).sort((a, b) => b[1] - a[1] || Math.abs(a[0] - p.cup[0]) - Math.abs(b[0] - p.cup[0]))
  order.forEach((c, i) => cells.set(key(...c), i / all.length / p.share > (thin(m, c) ? LIQUID / 2 : LIQUID) ? 'cold' : 'metal'))
  for (const k of air) cells.set(k, 'air')
  const over = p.share - BREATH * p.vents.length
  if (over > 1e-9) { const hot = order.filter((c) => cells.get(key(...c)) === 'metal'); for (const c of hot.slice(-Math.ceil(hot.length * Math.min(0.4, over)))) cells.set(key(...c), 'pits') }
  const faults = (['air', 'cold', 'pits'] as const).filter((f) => [...cells.values()].includes(f))
  return { cells, whole: !faults.length, faults }
}
export const BIRD: Mould = { rows: ['#####.###.####', '#####.###.####', '####..##..####', '###.......####', '##.........###', '#...........##', '##..........##', '###........###'] }
export const melt = (metal: number, c: Cast) => (c.whole ? { metal, again: false } : { metal, again: true })
