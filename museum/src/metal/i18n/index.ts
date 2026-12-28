import { useSyncExternalStore } from 'react'
import { held, stand } from '../sutradhar/lines'
import { ENGLISH, isLang, langsOffered, relaid, tongue, wordsOf, type Lang, type Tongue, type Words } from './core'

const HOME = tongue('en', ENGLISH), subs = new Set<() => void>()
let now = HOME, asked: Lang = 'en', plain: Words = ENGLISH, place: string | undefined
const dressed = (l: Lang) => { const w = relaid(plain, held(), l, place); return l === 'en' && w === ENGLISH ? HOME : tongue(l, w) }
/** Once the curators' words are there, or others than before (`hold`). */
export function dress(exhibition?: string) { place = exhibition ?? place; const next = dressed(now.lang); if (next === now) return; now = next; subs.forEach((f) => f()) }
/** The languages to choose from. */
export const tongues = () => langsOffered(held(), place)
export const tr = () => now
export const useT = (): Tongue => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, tr, () => HOME)
export async function speakIn(l: Lang): Promise<boolean> {
  asked = l; if (now.lang === l) return true
  try { const next = await wordsOf(l); if (asked === l) { plain = next; now = dressed(l); stand({ lang: l }); subs.forEach((f) => f()) } return true } catch { return false }
}
export const langInLink = (): Lang | null => { const l = new URLSearchParams(location.search).get('lang'); return isLang(l) && tongues().some((k) => k.id === l) ? l : null }
export { LANGS, isLang, bcp47, figured, dirOf, filmIn } from './core'
export type { Lang, Tongue } from './core'
export type { Key } from './en'
