import type { FilmStop } from '../content/types'
import { settingIn } from '../sutradhar/lines'
import type { Row } from '../sutradhar/reach'
import { NAMES, type ZoneId } from '../world/base'
import { STATIONS } from '../world/plan'
import { en, ROOMS, type Dict, type Key } from './en'
import { LANGUAGES, languageOf, type AltLang, type Lang, type Language } from './languages'
import { MORE } from './words'

export type { AltLang, Lang } from './languages'
export interface RoomWords { name: string; line: string; about: string }
export interface Words {
  text: Partial<Dict>
  rooms: Partial<Record<ZoneId, RoomWords>>
  stations: Record<string, { name: string; line: string }>
  film: Record<string, string>
  works: Record<string, string>
  /** Set by the curators: whether the texts are a draft. */
  draft?: boolean
}
export interface Label { title: string; text: string; place: string; date: string; material: string }
const withLabels = async (l: AltLang, own: Promise<Words>): Promise<Words> => { const [w, works] = await Promise.all([own, import('./labels').then((m) => m.stringsOf(l))]); return { ...w, works } }
export const WORDS: Partial<Record<AltLang, () => Promise<Words>>> = {
  hi: () => withLabels('hi', import('./hi').then((m) => m.hi)), bn: () => withLabels('bn', import('./bn').then((m) => m.bn)),
  ...Object.fromEntries(Object.entries(MORE).map(([l, of]) => [l, () => withLabels(l as AltLang, of().then(({ text, rooms, stations, film }) => ({ text, rooms, stations, film, works: {} })))])),
}
/** The languages a visitor may choose: those that have their words. */
export const LANGS: (Language & { id: Lang; bcp47: string })[] = LANGUAGES.filter((l) => l.id === 'en' || WORDS[l.id]).map((l) => ({ ...l, bcp47: l.tag }))
export const isLang = (v: unknown): v is Lang => LANGS.some((l) => l.id === v)
export const bcp47 = (l: Lang) => languageOf(l).tag
export const dirOf = (l: Lang) => languageOf(l).dir

export const ENGLISH: Words & { rooms: Record<ZoneId, RoomWords> } = {
  text: en, film: {}, works: {},
  rooms: Object.fromEntries((Object.keys(ROOMS) as ZoneId[]).map((id) => [id, { name: NAMES[id], ...ROOMS[id] }])) as Record<ZoneId, RoomWords>,
  stations: Object.fromEntries(STATIONS.map((s) => [s.id, { name: s.name, line: s.line }])),
}

export type Vars = Record<string, string | number>
/** The language and its figures, for dates and measures. */
export const figured = (l: Lang) => `${bcp47(l)}-u-nu-${languageOf(l).digits}`
/** A number in the figures the language is read in. They are asked for by name: browsers know the figures of every script, but not every language. */
export const numberIn = (l: Lang, n: number, o?: Intl.NumberFormatOptions) => n.toLocaleString(`en-IN-u-nu-${languageOf(l).digits}`, o)
const ZERO: Record<string, number> = { beng: 0x9e6, deva: 0x966, mtei: 0xabf0, olck: 0x1c50 }
/** The same for figures inside a text, such as 7:05. */
export const figuresIn = (l: Lang, s: string) => { const z = ZERO[languageOf(l).digits]; return z ? s.replace(/\d/g, (d) => String.fromCodePoint(z + +d)) : s }
export const fill = (s: string, vars: Vars | undefined, lang: Lang) => (vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? (typeof vars[k] === 'number' ? numberIn(lang, vars[k], { useGrouping: false }) : String(vars[k])) : m)) : s)
export interface Tongue {
  lang: Lang
  dir: 'ltr' | 'rtl'
  t: (k: Key, vars?: Vars) => string
  room: (id: ZoneId) => RoomWords
  station: (id: string) => { name: string; line: string }
  say: (english: string) => string
  work: <P extends Label>(p: P) => P
  reads: (english: string) => Lang
  num: (n: number, o?: Intl.NumberFormatOptions) => string
  figures: (s: string) => string
  /** Whether the museum says that no fluent reader has gone through the texts. */
  draft: boolean
}
export const tongue = (lang: Lang, w: Words): Tongue => ({
  lang, dir: dirOf(lang), draft: w.draft ?? languageOf(lang).draft, t: (k, vars) => fill(w.text[k] ?? en[k] ?? k, vars, lang), room: (id) => w.rooms[id] ?? ENGLISH.rooms[id],
  station: (id) => w.stations[id] ?? ENGLISH.stations[id] ?? { name: id, line: '' }, say: (s) => w.film[s] ?? s, reads: (s) => (w.works[s] ? lang : 'en'), num: (n, o) => numberIn(lang, n, o), figures: (s) => figuresIn(lang, s),
  work: (p) => { const f = (s: string) => w.works[s] ?? s; return { ...p, title: f(p.title), text: f(p.text), place: f(p.place), date: f(p.date), material: f(p.material) } },
})
/** The words with those of the curators laid over them (Sutradhar): buttons, menus, hints and the rooms; the very same when they set none. */
export function relaid(w: Words, rows: readonly Row[], lang: Lang, exhibition?: string): Words {
  const mine = rows.filter((r) => /^(words|rooms|languages)\./.test(r.key)); if (!mine.length) return w
  const out: Words = { ...w }, text: Record<string, string> = {}
  for (const key of new Set(mine.flatMap((r) => (r.key.startsWith('words.') ? [r.key.slice(6)] : [])))) { const v = settingIn(rows, 'words', key, { lang, exhibition }); if (v) text[key] = v }
  if (Object.keys(text).length) out.text = { ...w.text, ...text }
  if (mine.some((r) => /^rooms\.(name|line|about)$/.test(r.key))) out.rooms = Object.fromEntries((Object.keys(ENGLISH.rooms) as ZoneId[]).map((id) => {
    const at = { room: id, lang, exhibition }, was = w.rooms[id] ?? ENGLISH.rooms[id]
    return [id, { name: settingIn(rows, 'rooms', 'name', at) || was.name, line: settingIn(rows, 'rooms', 'line', at) || was.line, about: settingIn(rows, 'rooms', 'about', at) || was.about }]
  }))
  const state = settingIn(rows, 'languages', 'state', { lang, exhibition }); if (state !== 'made') out.draft = state === 'draft'
  return out
}
/** Those the curators offer, in their order; English is always one of them. */
export function langsOffered(rows: readonly Row[], exhibition?: string) {
  const only = settingIn(rows, 'languages', 'list', { exhibition }); if (!only.length) return LANGS
  const some = only.flatMap((id) => LANGS.filter((l) => l.id === id)); return some.some((l) => l.id === 'en') ? some : [LANGS[0], ...some]
}
export const filmIn = (stops: readonly FilmStop[], w: Tongue): FilmStop[] => stops.map((k) => (k.say ? { ...k, say: w.say(k.say) } : k))
export const wordsOf = async (l: Lang): Promise<Words> => (l === 'en' ? ENGLISH : (await WORDS[l]?.()) ?? ENGLISH)
/** For a page the server writes: `rows` is what the curators have set. */
export const load = async (l: Lang, rows: readonly Row[] = []): Promise<Tongue> => tongue(l, relaid(await wordsOf(l), rows, l))
export type { Dict, Key }
