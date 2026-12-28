/** Which founders' marks have been found. Kept on this device only. No React and no three.js. */
import { MARKS } from '../world/marks'

const KEY = 'metal.marks.v1', IDS = new Set(MARKS.map((m) => m.id)), NONE: readonly string[] = [], subs = new Set<() => void>()
let held: readonly string[] = [], read = false
function load() {
  if (read || typeof window === 'undefined') return
  read = true; try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); if (Array.isArray(v)) held = [...new Set(v.filter((x): x is string => IDS.has(x)))] } catch { /* storage blocked or spoiled */ }
}
const put = (v: readonly string[]) => { held = v; try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* it lasts for this visit */ } subs.forEach((f) => f()) }
export const foundMarks = (): readonly string[] => { load(); return held }
export const noMarks = () => NONE
/** True when it is new. */
export function findMark(id: string): boolean { load(); if (!IDS.has(id) || held.includes(id)) return false; put([...held, id]); return true }
export function clearMarks() { load(); put([]) }
export const onMarks = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
