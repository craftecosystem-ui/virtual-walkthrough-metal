import { doorIds } from './layout'
import { outline } from './outline'
import { LAYOUT } from './plan'

const JOINS = new Map(doorIds(LAYOUT.doors).map((id, i) => [id, [LAYOUT.doors[i].a, LAYOUT.doors[i].b]]))
const floors = LAYOUT.rooms.filter((r) => !r.level).map((r) => ({ id: r.id, out: outline(r.shape) }))
/** The spaces a rough part belongs to: a passage to the two it joins, a solid to all it stands in, any other to itself. */
export const belongs = (id: string, places: ArrayLike<number>): readonly string[] => {
  if (id !== 'solid') return JOINS.get(id) ?? [id]
  const l = floors.filter(({ out }) => { for (let i = 0; i < places.length; i += 3) if (out.holds(places[i], places[i + 2])) return true; return false }).map((r) => r.id); return l.length ? l : [id]
}
/** Whether a rough part is out of the picture: only when each space it belongs to is drawn, or has a piece standing in for it. */
export const hidden = (of: readonly string[], ...away: readonly ReadonlySet<string>[]): boolean => of.every((id) => away.some((s) => s.has(id)))
