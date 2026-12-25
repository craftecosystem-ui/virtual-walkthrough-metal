export const STEPS = ['smooth', 'darken', 'engrave', 'silver', 'file', 'earth', 'wash', 'oil'] as const
export type Step = (typeof STEPS)[number]
export interface Line { id: string; deep: number; silver: boolean }
export interface Plate { done: readonly Step[]; lines: readonly Line[]; filed: number }
export const plate = (): Plate => ({ done: [], lines: [], filed: 0 })
export const PROUD = 20
export const last = (p: Plate): Step | null => p.done[p.done.length - 1] ?? null
export const next = (p: Plate): Step | null => STEPS[p.done.length] ?? null
export const go = (p: Plate, s: Step): Plate | null => (next(p) === s && (s !== 'silver' || p.lines.length > 0) && (s !== 'file' || p.lines.some((l) => l.silver)) ? { ...p, done: [...p.done, s] } : null)
export const engrave = (p: Plate, id: string, deep: number): Plate => (last(p) !== 'engrave' ? p : { ...p, lines: [...p.lines.filter((l) => l.id !== id), { id, deep: Math.min(60, Math.max(0, deep)), silver: false }] })
export const hammer = (p: Plate, id: string): Plate => (last(p) !== 'silver' ? p : { ...p, lines: p.lines.map((l) => (l.id === id ? { ...l, silver: true } : l)) })
export const file = (p: Plate, much: number): Plate => (last(p) !== 'file' ? p : { ...p, filed: p.filed + Math.max(0, much) })
export const flush = (p: Plate) => p.filed >= PROUD
export const stays = (p: Plate, l: Line) => l.silver && l.deep > Math.max(0, p.filed - PROUD)
export function ground(p: Plate): number { const s = last(p); return s === 'darken' || s === 'engrave' || s === 'silver' ? 0.2 : s === 'earth' ? 0.12 : s === 'wash' ? 0.07 : s === 'oil' ? 0.03 : s === null ? 0.5 : 0.62 }
export function line(p: Plate, l: Line): number { const s = last(p); return s === 'earth' ? ground(p) : s === 'engrave' ? 0.62 : stays(p, l) || (l.silver && s === 'silver') ? (p.done.includes('wash') ? 0.86 : 0.66) : l.deep > Math.max(0, p.filed - PROUD) ? 0.05 : ground(p) }
export const contrast = (p: Plate, l: Line) => { const a = line(p, l) + 0.05, b = ground(p) + 0.05; return Math.max(a, b) / Math.min(a, b) }
