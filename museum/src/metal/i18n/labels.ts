import type { AltLang, Lang } from './core'
import { WORKS } from './labels/more'
import { MORE } from './words'

export type Field = 'title' | 'making' | 'text' | 'found' | 'unknown' | 'maker' | 'date' | 'place' | 'material' | 'changed'
export type Written = Partial<Record<Field, string>>
export interface Labels { words: Record<string, string>; works: Record<string, Written> }
export type Measure = 'height' | 'width' | 'depth' | 'length' | 'diameter' | 'thickness' | `${'length' | 'width'} of the ${string}` | 'grams' | 'kilograms'
export interface Facts { size: [Measure, number][]; /** `Owner not named` where the source tells no owner. Only pieces for which this was decided, each with the mark `untold`. */ holder: string | null; untold?: true; number: string | null; author: string; changes: string[]; /** Whether it may appear in a game is told by mayPlay in world/play.ts, and only there. */ sacred?: boolean; weapon?: boolean; grave?: boolean; game?: false; sources: [name: string, link: string][]; /** The whole line owed to the makers and the museum, shown word for word. */ credit: string; licence: string; /** Missing only where the owner allowed the showing and there is no open licence. */ licenceLink?: string; link: string; /** The stand whose case this work shares with others: they have one label together, with a line for each. */ case?: string }
/** What is known of a reconstruction of ours: no holder, no author and no licence. */
export interface Ours { ours: true; credit: string; sources: [name: string, link: string][]; sacred?: boolean; weapon?: boolean; game?: false }
export interface Said { s: string; lang: Lang }
export interface Book { word: (k: string) => Said; work: (id: string) => Partial<Record<Field, Said>> | null; facts: (id: string) => Facts | null; /** The same for what we built ourselves; `facts` knows nothing of it. */ ours: (id: string) => Ours | null; body: (id: string) => string | null; /** The works that share this case, in the order of their label. */ inCase: (stand: string) => string[] }

const EN = () => import('./labels/en.json').then((m) => m.default as Labels)
/** Hindi and Bengali keep the fixed words of the labels beside the works; the other languages have them with the words of their menus. What a language has not is shown in English and marked. */
const labelsIn = async (l: AltLang): Promise<Labels> => { const [own, more] = await Promise.all([WORKS[l]?.(), MORE[l]?.()]); return { words: own?.words ?? more?.words ?? {}, works: own?.works ?? {} } }
const FACTS = () => import('./labels/facts.json').then((m) => m.default as unknown as Record<string, Facts | Ours>)
const BODY: Field[] = ['title', 'place', 'date', 'material']
export const bodyOf = (w: Written) => [w.making, w.text].filter(Boolean).join(' ')

export async function stringsOf(l: AltLang): Promise<Record<string, string>> {
  const [en, own] = await Promise.all([EN(), labelsIn(l)]), out: Record<string, string> = {}
  for (const [id, w] of Object.entries(own.works)) { const e = en.works[id]; if (!e) continue; for (const k of BODY) if (e[k] && w[k]) out[e[k]!] = w[k]!; if (bodyOf(e) && !!e.making === !!w.making && !!e.text === !!w.text) out[bodyOf(e)] = bodyOf(w) }
  return out
}
export async function bookIn(l: Lang): Promise<Book> {
  const [en, own, facts] = await Promise.all([EN(), l === 'en' ? null : labelsIn(l), FACTS()]), of = (id: string) => { const f = facts[id]; return f && !('ours' in f) ? f : null }, say = (e: string, s?: string): Said => (s ? { s, lang: l } : { s: e, lang: 'en' })
  return {
    inCase: (stand) => Object.keys(facts).filter((id) => of(id)?.case === stand && en.works[id]),
    word: (k) => say(en.words[k] ?? k, own?.words[k]), facts: of, ours: (id) => { const f = facts[id]; return f && 'ours' in f ? f : null }, body: (id) => (en.works[id] ? bodyOf(en.works[id]) : null),
    work: (id) => { const e = en.works[id]; return e ? (Object.fromEntries(Object.entries(e).map(([k, s]) => [k, say(s, own?.works[id]?.[k as Field])])) as Partial<Record<Field, Said>>) : null },
  }
}
