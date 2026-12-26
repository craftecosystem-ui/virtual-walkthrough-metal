import { PIECES } from './collection'
import { SLOTS } from './plan'

type Told = Record<string, { work?: string; case?: unknown; bare?: boolean }>
/** The stands of a room on which no work may be set: those the baked room does not have, and those it was built round a work that the collection has elsewhere or nowhere. Where a room names the works on its stands, a stand without a name was left empty, unless it carries a case. `bare`: its work has no file that may be served. A room that tells no stands says nothing about them. */
export function bareStands(told: Told | undefined, covers: readonly string[], works: readonly { id: string; slot: string }[] = PIECES): string[] {
  if (!told || !Object.keys(told).length) return []
  const names = Object.values(told).some((s) => s.work)
  return SLOTS.filter((s) => covers.includes(s.room)).map((s) => s.id).filter((id) => {
    const { work, case: glass } = told[id] ?? {}, here = works.filter((w) => w.slot === id); return !told[id] || told[id].bare || (here.length > 0 && (work ? !here.some((w) => w.id === work) : names && !glass))
  })
}
export function leaveBare(told: Told | undefined, covers: readonly string[]) { const bare = new Set(bareStands(told, covers)); for (const s of SLOTS) if (covers.includes(s.room)) { if (bare.has(s.id)) s.bare = true; else delete s.bare } }
