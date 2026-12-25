export const RINGS = 9, SOFT = 0, CRACK = 1, HARDER = 0.14, LIFT = 9, STEEP = 84
export interface Sheet { angle: readonly number[]; hard: readonly number[]; cracked: number | null; blows: readonly { ring: number; at: number }[] }
export const disc = (): Sheet => ({ angle: Array(RINGS).fill(0), hard: Array(RINGS).fill(SOFT), cracked: null, blows: [] })
export type Answer = 'lifted' | 'marked' | 'early' | 'cracked'
export function strike(s: Sheet, ring: number, at = 0): { sheet: Sheet; answer: Answer } {
  if (s.cracked !== null || ring < 1 || ring >= RINGS) return { sheet: s, answer: s.cracked !== null ? 'cracked' : 'marked' }
  const hard = s.hard.map((h, i) => (i === ring ? h + HARDER : Math.abs(i - ring) === 1 ? h + HARDER / 4 : h)), blows = [...s.blows, { ring, at }]
  if (hard[ring] > CRACK) return { sheet: { ...s, hard, blows, cracked: ring }, answer: 'cracked' }
  const most = Math.min(STEEP, s.angle[ring - 1] + LIFT * 2), to = Math.min(most, s.angle[ring] + LIFT * (1 - s.hard[ring] / 2))
  if (to <= s.angle[ring] + 1e-9) return { sheet: { ...s, hard, blows }, answer: s.angle[ring] >= STEEP ? 'marked' : 'early' }
  return { sheet: { ...s, hard, blows, angle: s.angle.map((a, i) => (i === ring ? to : a)) }, answer: 'lifted' }
}
export const anneal = (s: Sheet): Sheet => ({ ...s, hard: s.hard.map(() => SOFT) })
export const warns = (s: Sheet) => s.cracked === null && Math.max(...s.hard) + HARDER > CRACK
export function outline(s: Sheet): [number, number][] { const p: [number, number][] = [[0, 0]]; for (const a of s.angle) { const [x, y] = p[p.length - 1], r = (a * Math.PI) / 180; p.push([x + Math.cos(r), y + Math.sin(r)]) } return p }
export const wall = (s: Sheet) => { const p = outline(s); return s.angle.map((_, i) => (2 * i + 1) / (p[i][0] + p[i + 1][0])) }
export const holds = (s: Sheet) => { const p = outline(s); return s.cracked === null && p[RINGS][1] > RINGS * 0.35 }
