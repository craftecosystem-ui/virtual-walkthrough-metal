/** The words of the pages that are read and not walked, in every language. A line that a language lacks is said in English. */
import { fill, type Lang, type Vars } from '../core'
import { pages } from './en'

export type PageKey = keyof typeof pages
export type PageWords = (k: PageKey, vars?: Vars) => string
export const PAGES: Partial<Record<Lang, () => Promise<Record<string, string>>>> = {
  as: () => import('./as.json').then((m) => m.default),
  bn: () => import('./bn.json').then((m) => m.default),
  brx: () => import('./brx.json').then((m) => m.default),
  doi: () => import('./doi.json').then((m) => m.default),
  gu: () => import('./gu.json').then((m) => m.default),
  hi: () => import('./hi.json').then((m) => m.default),
  kn: () => import('./kn.json').then((m) => m.default),
  kok: () => import('./kok.json').then((m) => m.default),
  ks: () => import('./ks.json').then((m) => m.default),
  mai: () => import('./mai.json').then((m) => m.default),
  ml: () => import('./ml.json').then((m) => m.default),
  mni: () => import('./mni.json').then((m) => m.default),
  mr: () => import('./mr.json').then((m) => m.default),
  ne: () => import('./ne.json').then((m) => m.default),
  or: () => import('./or.json').then((m) => m.default),
  pa: () => import('./pa.json').then((m) => m.default),
  sa: () => import('./sa.json').then((m) => m.default),
  sat: () => import('./sat.json').then((m) => m.default),
  sd: () => import('./sd.json').then((m) => m.default),
  ta: () => import('./ta.json').then((m) => m.default),
  te: () => import('./te.json').then((m) => m.default),
  ur: () => import('./ur.json').then((m) => m.default),
}
const pagesAs = (lang: Lang, own: Record<string, string> | null): PageWords => (k, vars) => (own?.[k] ? fill(own[k], vars, lang) : fill(pages[k], vars, 'en'))
export const IN_ENGLISH = pagesAs('en', null)
export const pagesIn = async (lang: Lang): Promise<PageWords> => { const f = PAGES[lang]; return f ? pagesAs(lang, await f()) : IN_ENGLISH }
