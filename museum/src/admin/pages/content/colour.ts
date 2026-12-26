export const DARK_TEXT = '#1b140f'
export const LIGHT_TEXT = '#fbf7f0'

export function parseHex(hex: unknown): [number, number, number] | null {
  if (typeof hex !== 'string') return null
  let h = hex.trim().replace(/^#/, '')
  if (/^[0-9a-f]{3}$/i.test(h)) h = [...h].map((c) => c + c).join('')
  if (!/^[0-9a-f]{6}$/i.test(h)) return null
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
}

export function luminance([r, g, b]: [number, number, number]): number {
  const lin = (v: number) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

export function contrast(a: string, b: string): number {
  const pa = parseHex(a)
  const pb = parseHex(b)
  if (!pa || !pb) return 1
  const [hi, lo] = [luminance(pa), luminance(pb)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

export function textOn(ground: unknown): string | null {
  if (!parseHex(ground)) return null
  const g = ground as string
  return contrast(DARK_TEXT, g) >= contrast(LIGHT_TEXT, g) ? DARK_TEXT : LIGHT_TEXT
}
