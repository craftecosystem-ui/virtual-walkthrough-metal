/** The bazaar's words outside a component, and prices, sizes and wishes in the visitor's language. English first; a language that lacks a line shows the English one. */
import { fill, numberIn, type Key, type Lang, type Vars } from '../i18n/core'
import { market } from './said/en'
import { languageOf } from '../i18n/languages'
import { minorDigits, type Price, type PublicListing, type Wish } from './types'
import { wareOf, WARE_IDS } from './wares'

export type { Vars }
export type MarketKey = keyof typeof market
export type Say = ((k: MarketKey, vars?: Vars) => string) & { lang: Lang }
export const sayIn = (lang: Lang, own: Partial<Record<MarketKey, string>> | null): Say => Object.assign((k: MarketKey, vars?: Vars) => (own?.[k] ? fill(own[k], vars, lang) : fill(market[k], vars, 'en')), { lang: own ? lang : ('en' as Lang) })
export const ENGLISH = sayIn('en', null)
/** In English, for the server's answers and the studio. */
export const inEnglish = (key: MarketKey, vars?: Vars) => ENGLISH(key, vars)
export const isMarketKey = (k: unknown): k is MarketKey => typeof k === 'string' && Object.hasOwn(market, k)

/** The words of the museum that the bazaar's parts use beside their own. A test keeps this list whole. */
export const LENT: readonly Key[] = ['work.stone', 'lamp.turnLeft', 'lamp.turnRight', 'guide.see', 'account.email', 'shared.back']

/** The title of a drawn ware in the visitor's language; a title the studio wrote itself stays as it is. */
export const titleIn = (g: Say, title: string) => { const w = WARE_IDS.find((x) => market[`ware.${x}`] === title); return w ? g(`ware.${w}`) : title }
/** What went wrong: a sentence of ours by its key, or the words as they came. */
export interface Told { message: string; key?: string; vars?: Vars }
export const toldIn = (g: Say, { message, key, vars }: Told): string => (isMarketKey(key) ? g(key, vars && typeof vars.title === 'string' ? { ...vars, title: titleIn(g, vars.title) } : vars) : message)
/** A number with its sign or its measure is one piece from left to right, also in a line from right to left. */
const piece = (g: Say, s: string) => (languageOf(g.lang).dir === 'rtl' ? `\u2066${s}\u2069` : s)
export function priceIn(g: Say, p?: Price, guide?: boolean): string {
  if (!p) return g('market.price.none')
  if (guide) return g('market.price.about', { price: priceIn(g, p) })
  const d = minorDigits(p.currency), v = p.minor / 10 ** d
  return piece(g, numberIn(g.lang, v, { style: 'currency', currency: p.currency, minimumFractionDigits: Number.isInteger(v) ? 0 : d }))
}
export const tallIn = (g: Say, cm: number) => piece(g, cm < 100 ? `${numberIn(g.lang, cm)} cm` : `${numberIn(g.lang, cm / 100, { maximumFractionDigits: 2 })} m`)
export function wishIn(g: Say, x: Wish): string {
  return `${g(`market.kind.${x.kind}`)} · ${[
    x.stone === 'advise' ? g('wish.line.stone.advise') : g('wish.line.stone', { stone: g(`market.stone.${x.stone}`) }), g('wish.line.height', { height: tallIn(g, x.height) }),
    x.finish === 'advise' ? g('wish.line.finish.advise') : g('wish.line.finish', { finish: g(`market.finish.${x.finish}`) }), ...(x.inscription ? [g('wish.line.words', { words: x.inscription })] : []),
  ].join(' ')}`
}
/** A listing with its words in the visitor's language, as far as they are still the museum's own. */
export function listingIn<L extends PublicListing>(g: Say, l: L): L {
  const w = wareOf(l.id); if (!w || g.lang === 'en') return l
  return { ...l, title: l.title === market[`ware.${w}`] ? g(`ware.${w}`) : l.title, description: l.description === market[`ware.${w}.line`] ? g(`ware.${w}.line`) : l.description }
}
