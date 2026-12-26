import { SLOT_BY_ID, type Slot } from './plan'

export const TWIN: Record<string, string> = {}
interface Stood { id: string; slot: string; held?: boolean }
export function placesOf(p: Stood, all: readonly Stood[]): Slot[] {
  const own = SLOT_BY_ID[p.slot], two = SLOT_BY_ID[TWIN[p.id]]; if (!own || own.bare) return []
  if (!two || two === own || all.some((o) => o.slot === two.id && !o.held)) return [own]
  return [own, two]
}
export const twinId = (id: string) => `${id}~`
export const plainId = (id: string) => id.replace(/~$/, '')
