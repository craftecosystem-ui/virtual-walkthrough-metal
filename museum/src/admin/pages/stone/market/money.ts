import { minorDigits, type Currency } from '../../../../metal/market/types'

export function toMinor(s: string, c: Currency): number | null {
  const d = minorDigits(c), m = /^(\d{1,10})(?:\.(\d+))?$/.exec(s.replace(/[\s,]/g, '')); if (!m || (m[2]?.length ?? 0) > d) return null
  return Number(m[1] + (m[2] ?? '').padEnd(d, '0'))
}
export const toMajor = (minor: number, c: Currency) => { const d = minorDigits(c), s = String(minor).padStart(d + 1, '0'); return d ? `${s.slice(0, -d)}.${s.slice(-d)}`.replace(/\.0+$/, '') : s }
