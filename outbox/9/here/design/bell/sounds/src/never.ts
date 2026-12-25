export const NEVER_STRUCK = ['40fd0379', 'b487349b'] as const
export const HUSHED_ROOMS = ['lamp', 'crown'] as const
export interface Work { id: string; room: string; sacred: boolean }
export function maySound(w: Work): boolean {
  if (w.sacred || (NEVER_STRUCK as readonly string[]).includes(w.id.slice(0, 8))) return false
  return !(HUSHED_ROOMS as readonly string[]).includes(w.room)
}
export const CLEAR = 5
export const clearOf = (at: readonly number[], others: readonly (readonly number[])[]) => others.every((o) => Math.hypot(at[0] - o[0], at[1] - o[1], at[2] - o[2]) >= CLEAR)
