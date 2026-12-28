export type Hour = 'day' | 'gold' | 'night'
export interface Light { height: number }
export type Weather = 'clear' | 'rain' | 'storm'
/** The hours and the weather one may choose. One is added when its pictures have been seen at every open place, in Low, Medium and High; until then it can be reached only by the looks of scripts/look. */
export const OPEN: readonly Hour[] = ['day', 'gold', 'night']
export const SKIES: readonly Weather[] = ['clear', 'rain', 'storm']
/** Whether there is anything to choose at all. */
export const HOURS_OPEN = OPEN.length > 1 || SKIES.length > 1
/** The hour itself where it is open, and the evening in its place where it is not. */
export const openHour = (h: Hour, open = OPEN): Hour => (open.includes(h) ? h : 'gold')
/** Every visit begins in the evening, unless the curators set another hour (`opening` of what is published). 'local' is null: the visitor's own clock. A link that names an hour goes before both; day and night are a choice in the settings. */
export const opensAt = (link?: Hour | null, set: Hour | 'local' = 'gold'): Hour | null => link ?? (set === 'local' ? null : set)
export const openSky = (w: Weather, open = SKIES): Weather => (open.includes(w) ? w : w === 'storm' && open.includes('rain') ? 'rain' : 'clear')
export const hourAt = (el: number, open = OPEN): Hour => openHour(el > 21 ? 'day' : el > -5 ? 'gold' : 'night', open)
export const lightAt = (el: number): Light => ({ height: el })

const RAD = Math.PI / 180
export function sunHeight(at: Date, lat: number, lon: number): number {
  const jc = (at.getTime() / 86400000 + 2440587.5 - 2451545) / 36525, l0 = (280.46646 + jc * (36000.76983 + jc * 0.0003032)) % 360, m = 357.52911 + jc * (35999.05029 - 0.0001537 * jc), e = 0.016708634 - jc * 0.000042037
  const c = Math.sin(m * RAD) * (1.914602 - jc * 0.004817) + Math.sin(2 * m * RAD) * (0.019993 - 0.000101 * jc) + Math.sin(3 * m * RAD) * 0.000289, om = (125.04 - 1934.136 * jc) * RAD
  const app = (l0 + c - 0.00569 - 0.00478 * Math.sin(om)) * RAD, ob = (23.439291 - jc * 0.0130042 + 0.00256 * Math.cos(om)) * RAD, dec = Math.asin(Math.sin(ob) * Math.sin(app)), y = Math.tan(ob / 2) ** 2, L = l0 * RAD, M = m * RAD
  const eq = (4 / RAD) * (y * Math.sin(2 * L) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * L) - 0.5 * y * y * Math.sin(4 * L) - 1.25 * e * e * Math.sin(2 * M))
  const min = (at.getTime() / 60000) % 1440, ha = ((min + eq + 4 * lon) / 4 - 180) * RAD, h = Math.asin(Math.min(1, Math.max(-1, Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(ha)))) / RAD
  return h + (h > 85 ? 0 : h > -0.575 ? 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * RAD) / 60 : -20.772 / Math.tan(h * RAD) / 3600)
}
export function riseSet(day: Date, lat: number, lon: number): { rise: number | null; set: number | null } {
  const h = (t: number) => sunHeight(atHour(day, t), lat, lon) + 0.27; let rise: number | null = null, set: number | null = null
  for (let i = 0; i < 96; i++) { const a = h(i / 4), b = h((i + 1) / 4); if (a < 0 !== b < 0) { const t = i / 4 + 0.25 * (a / (a - b)); if (b > a) rise ??= t; else set = t } }
  return { rise, set }
}
export const atHour = (day: Date, h: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, Math.round(h * 60))
export const hoursOf = (d: Date) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600
