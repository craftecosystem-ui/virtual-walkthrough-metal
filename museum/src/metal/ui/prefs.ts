import { useSyncExternalStore } from 'react'
import type { Tier } from '../engine/state'
import { isLang, langsOffered, type Lang } from '../i18n/core'
import { held, setting } from '../sutradhar/lines'

export type Quality = Tier | 'auto' | 'ultra'
export interface Prefs { quality: Quality; still: boolean; captions: boolean; heard: boolean; labels: boolean; sound: boolean; voice: boolean; volume: number; seen: boolean; sense: number; buzz: boolean; plan: boolean | null; map: 'whole' | 'round'; contrast: boolean; large: boolean; lang: Lang; company: boolean; fade: boolean | null }
const KEY = 'metal.prefs'
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
let prefs: Prefs = { quality: 'auto', still: false, captions: true, heard: false, labels: true, sound: true, voice: false, volume: 0.7, seen: false, sense: 1, buzz: true, plan: null, map: 'whole', contrast: false, large: false, lang: 'en', company: true, fade: null }
let read = false
/** What the curators begin with, where nobody has chosen yet. */
const tongueAtFirst = (): Lang => {
  const want = setting('languages', 'start'), offered = langsOffered(held()).map((l) => l.id)
  if (want === 'device') { for (const l of navigator.languages ?? []) { const id = l.toLowerCase().split('-')[0]; if (isLang(id) && offered.includes(id)) return id } return 'en' }
  return isLang(want) && offered.includes(want) ? want : 'en'
}
const first = (): Partial<Prefs> => ({ lang: tongueAtFirst(), contrast: setting('visitors', 'contrast'), large: setting('visitors', 'large'), labels: setting('visitors', 'labels'), still: calm() || setting('walking', 'still'), sound: setting('sound', 'on'), voice: setting('sound', 'guide'), heard: setting('sound', 'captions') })
const subs = new Set<() => void>()
export function getPrefs(): Prefs {
  if (!read && typeof window !== 'undefined') {
    read = true
    let saved: Partial<Prefs> = {}
    try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs> } catch { }
    const old = saved as { mouse?: boolean }; if ('mouse' in old) { delete old.mouse; delete saved.seen; delete saved.sense }
    prefs = { ...prefs, ...first(), ...saved }
    if (!['auto', 'low', 'medium', 'high', 'ultra'].includes(prefs.quality)) prefs.quality = 'auto'
    if (prefs.quality === 'ultra' && !setting('quality', 'finest')) prefs.quality = 'high'
    if (!(prefs.sense >= 0.2 && prefs.sense <= 3)) prefs.sense = 1
    if (prefs.map !== 'round') prefs.map = 'whole'
    if (!isLang(prefs.lang)) prefs.lang = 'en'
  }
  return prefs
}
export function setPrefs(p: Partial<Prefs>) {
  prefs = { ...getPrefs(), ...p }
  try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { }
  subs.forEach((f) => f())
}
/** The map in the corner, shown or not, until the visitor says otherwise: open where there is room for it. */
export const planShown = (plan: boolean | null) => plan ?? { wide: innerWidth > 900, open: true, closed: false }[setting('map', 'open')]
export const usePrefs = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, getPrefs, getPrefs)

const RANK: readonly Tier[] = ['low', 'medium', 'high'], onPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900
/** The curators may begin lower than the device could go, never higher. */
function atFirst(can: Tier): Tier { const want = onPhone() ? setting('quality', 'startPhone') : setting('quality', 'start'); return want === 'auto' ? can : RANK[Math.min(RANK.indexOf(want), RANK.indexOf(can))] }
export const gradeOf = (q: Quality): Tier => (q === 'auto' ? atFirst(detectTier()) : q === 'ultra' ? 'high' : q)

export function detectTier(): Tier {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return 'low'
  const x = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).toLowerCase(), big = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8, phone = onPhone()
  if (/swiftshader|llvmpipe|softpipe|basic render/.test(name) || big < 8192) return 'low'
  if (phone) return mem <= 4 || /mali-g[1-6]\d\b|adreno \(tm\) [1-6]/.test(name) ? 'low' : 'medium'
  if (/nvidia|geforce|rtx|radeon rx|radeon pro|apple m\d|arc\(tm\) [ab]\d/.test(name)) return /(gt |gtx? ?[4-9]\d\d\b|mx\d)/.test(name) ? 'medium' : 'high'
  return 'medium'
}
