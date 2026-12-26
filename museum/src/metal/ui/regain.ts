import type { Tier } from '../engine/state'
import type { Daylight } from './daylight'

export interface Place { x: number; y: number; z: number; yaw: number; pitch: number; light?: Pick<Daylight, 'live' | 'fixed' | 'hours'>; rain?: boolean; storm?: boolean; torch?: boolean }
export interface Kept { at: number; place: Place | null; anew: boolean }
export const SOON = 120000, PATIENCE = 4000
export const byItself = (last: Kept | null, now: number) => !last || now - last.at > SOON || now < last.at
export const lighter = (t: Tier): Tier | null => (t === 'high' ? 'medium' : t === 'medium' ? 'low' : null)

const KEY = 'metal.regain', sane = (k: unknown): Kept | null => {
  const v = k as Kept | null; if (!v || typeof v !== 'object' || !Number.isFinite(v.at)) return null
  const p = v.place, l = p?.light; return { at: v.at, anew: v.anew === true, place: p && [p.x, p.y, p.z, p.yaw, p.pitch].every(Number.isFinite) ? { ...p, light: l && Number.isFinite(l.hours) && (l.fixed === null || ['day', 'gold', 'night'].includes(l.fixed)) ? { live: l.live === true, fixed: l.fixed, hours: l.hours } : undefined, rain: p.rain === true, ...(p.storm === true ? { storm: true } : {}), torch: p.torch === true } : null }
}
export function read(): Kept | null {
  try { const s = sessionStorage.getItem(KEY); if (s) return sane(JSON.parse(s)) } catch { }
  try { return window.name.startsWith(KEY) ? sane(JSON.parse(window.name.slice(KEY.length))) : null } catch { return null }
}
export function keep(k: Kept): boolean {
  const s = JSON.stringify(k)
  try { sessionStorage.setItem(KEY, s); if (sessionStorage.getItem(KEY) === s) return true } catch { }
  try { if (window.name && !window.name.startsWith(KEY)) return false; window.name = KEY + s; return window.name === KEY + s } catch { return false }
}
export function anew(): Kept | null { const k = read(); if (!k?.anew) return null; keep({ ...k, anew: false }); return k }
export function stands(now: number) { const k = read(); if (k) keep({ ...k, at: now }) }
export const givenBack = (canvas: HTMLCanvasElement, ms = PATIENCE) => new Promise<boolean>((done) => {
  let left = ms; const tick = 200, end = (ok: boolean) => { clearInterval(bell); canvas.removeEventListener('webglcontextrestored', back); done(ok) }, back = () => end(true)
  const bell = setInterval(() => { if (!document.hidden && (left -= tick) <= 0) end(false) }, tick); canvas.addEventListener('webglcontextrestored', back)
})
