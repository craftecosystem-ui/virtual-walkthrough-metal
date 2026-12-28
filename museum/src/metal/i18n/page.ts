/** The language of a page that is read and not walked: the address says it, `?lang=hi`, and every link on the page passes it on. */
import type { Metadata } from 'next'
import { SITE } from '../../site'
import { SAID } from '../market/said'
import { LENT, sayIn, type MarketKey, type Say } from '../market/words'
import type { Row } from '../sutradhar/reach'
import { isLang, langsOffered, load, type Lang, type Tongue } from './core'
import { linkIn } from './link'
import { pagesIn, type PageWords } from './pages'

export type Search = Promise<Record<string, string | string[] | undefined>>
export interface Spoken { w: Tongue; /** the words of the bazaar */ g: Say; /** the words of these pages */ p: PageWords; lang: Lang; /** what the address asked for */ chosen: Lang | null; /** a link of this site, in the language chosen here */ to: (href: string) => string; /** what the curators have set, for `settingIn` */ rows: readonly Row[] }
const ownOf = async (lang: Lang) => ((await SAID[lang]?.()) ?? null) as Partial<Record<MarketKey, string>> | null
export async function spoken(search: Search): Promise<Spoken> {
  const { lang: q } = await search, rows = await (await import('../../server/sutradhar')).pageValues(), chosen = isLang(q) && langsOffered(rows, SITE.defaultExhibitionId).some((l) => l.id === q) ? q : null, lang = chosen ?? 'en'
  const [w, own, p] = await Promise.all([load(lang, rows), ownOf(lang), pagesIn(lang)])
  return { w, g: sayIn(lang, own), p, lang, chosen, rows, to: linkIn(chosen) }
}
/** What the bazaar's parts need in the browser, and no more: not the words of the whole museum. */
export const forBazaar = async ({ w, lang, chosen }: Spoken) => ({ lang, chosen, own: await ownOf(lang), lent: Object.fromEntries(LENT.map((k) => [k, w.t(k)])) })
/** A page's title under the museum's name, in the page's language. */
export const titled = (w: Tongue, title: string): Metadata['title'] => ({ absolute: `${title} · ${w.t('entry.name')}` })
/** The same page in every language there is to choose, for search engines. */
export const alternates = (path: string, rows: readonly Row[] = []): Metadata['alternates'] => ({ canonical: path, languages: Object.fromEntries(langsOffered(rows, SITE.defaultExhibitionId).map((l) => [l.bcp47, l.id === 'en' ? path : `${path}?lang=${l.id}`])) })
