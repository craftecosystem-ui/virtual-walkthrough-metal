/**
 * The labels of the works in the languages beside English. New works come in Hindi and Bengali with scripts/words/labels.mjs; mended texts of these two come in here, laid over what is there.
 *   npx tsx --conditions=react-server scripts/languages/works.mts pack <folder> <code> [<code> …]    what these languages lack: labels.json, a word list for each, the check
 *   npx tsx --conditions=react-server scripts/languages/works.mts take <code> <labels.json> [more …]  brings texts in; what they leave out stays English and is marked
 *   npx tsx --conditions=react-server scripts/languages/works.mts left                                how much each language lacks
 * Every English text is given out once, under a key made of its field and its words. When the English changes, the key changes: the old translation goes and the text is lacking again.
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { Field, Written } from '../../src/metal/i18n/labels'
import en from '../../src/metal/i18n/labels/en.json'
import { MORE } from '../../src/metal/i18n/words'
import { faults, SCRIPT } from './check.mjs'
import { source } from './source.mts'

type Works = Record<string, Written>
type Code = keyof typeof MORE
/** They come with each new work and have their labels whole, so there is no list of what they were made from. */
const WHOLE = ['hi', 'bn']
const HOME = 'src/metal/i18n/labels', MENDED = 'scripts/words/mended', MADE = 'scripts/languages/made-from', WORKS = en.works as Works, read = <T,>(f: string, or: T): T => (fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as T) : or)
/** In the order in which they are wanted. */
export const GIVEN: Field[] = ['title', 'place', 'date', 'material', 'text', 'making', 'unknown', 'changed', 'found', 'maker']
export const keyOf = (k: Field, s: string) => createHash('sha1').update(`${k}\n${s}`).digest('hex').slice(0, 8)
export const inLabels = (l: string) => read<{ works: Works }>(path.join(HOME, `${l}.json`), { works: {} }).works
export const madeFrom = (l: string) => read<string[]>(path.join(MADE, `${l}.json`), [])
/** Every English text once, with the works it stands on. */
export const wanted = () => { const out = new Map<string, { field: Field; en: string; ids: string[] }>(); for (const k of GIVEN) for (const [id, w] of Object.entries(WORKS)) { const s = w[k]; if (!s) continue; const key = keyOf(k, s), q = out.get(key); if (q) q.ids.push(id); else out.set(key, { field: k, en: s, ids: [id] }) } return out }
/** What a language has whose English is still the same, by key. */
export function has(l: string): Record<string, string> { const made = new Set(madeFrom(l)), own = inLabels(l), out: Record<string, string> = {}; for (const [key, q] of wanted()) if (made.has(key) || WHOLE.includes(l)) for (const id of q.ids) { const s = own[id]?.[q.field]; if (s) { out[key] = s; break } } return out }
export const lacking = (l: string) => { const own = has(l); return [...wanted().keys()].filter((k) => !(k in own)) }
/** The labels by work, in the order of the English, from the texts by key; `kept` is what stands where no text is given. */
export const labelsOf = (own: Record<string, string>, kept: Works = {}): Works => Object.fromEntries(Object.entries(WORKS).flatMap(([id, w]) => { const e = (Object.keys(w) as Field[]).flatMap((k) => { const s = own[keyOf(k, w[k]!)] ?? kept[id]?.[k]; return s ? [[k, s] as const] : [] }); return e.length ? [[id, Object.fromEntries(e)]] : [] }))

const TERMS = /\b(metal|copper|bronze|brass|bell.?metal|iron|steel|silver|gold|gilt|gilding|zinc|tin|lead|pewter|alloy|ore|cast|casting|wax|mould|core|clay|hammer\w*|anvil|repouss\w*|chas\w+|inlay|inlaid|damasc\w*|koftgari|bidri|enamel\w*|filigree|engrav\w*|solder\w*|rivet\w*|weld\w*|forg\w*|anneal\w*|polish\w*|patina|rust|bells?|gongs?|lamps?|coins?|swords?|guns?|cannons?|armour|helmets?|mirrors?|locks?|keys?|pots?|vessels?|statues?|figures?|gods?|goddess\w*|buddha\w*|shiva|vishnu|krishna|nataraja|tara|crucible|furnace|bellows|smiths?|founders?|makers?|museum|century|worship|temple|scan|machine|clock)\b/i
const flat = (t: object): [string, string][] => Object.entries(t).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v] as [string, string]] : flat(v as object).map(([q, s]) => [`${k}.${q}`, s] as [string, string])))
/** How the menus, rooms and fixed words of this language already say it: short ones as a word list, the rooms whole. */
export async function wordList(l: Code) {
  const all = source(), own = (await MORE[l]!()) as unknown as ReturnType<typeof source>, said = new Map([...flat(own.text), ...flat(own.words)]), terms: Record<string, string> = {}
  for (const [k, s] of [...flat(all.text), ...flat(all.words)]) if (s.length <= 90 && TERMS.test(s) && said.get(k)) terms[s] = said.get(k)!
  return { terms, rooms: Object.fromEntries(Object.entries(all.rooms).map(([id, r]) => [id, { en: r, [l]: (own.rooms as typeof all.rooms)[id as keyof typeof all.rooms] }])) }
}
/** Notes what was mended in Hindi and Bengali, so that scripts/words/labels.mjs does not bring the old wording back. */
function note(l: string, was: Works, is: Works) {
  const f = path.join(MENDED, `${l}.json`), all = read<Record<string, { was: string[]; is: string }>>(f, {})
  for (const [id, w] of Object.entries(is)) for (const [k, s] of Object.entries(w)) { const old = was[id]?.[k as Field], at = `${id}.${k}`; if (old && old !== s) all[at] = { was: [...new Set([...(all[at]?.was ?? []), old])].filter((x) => x !== s), is: s } }
  fs.mkdirSync(MENDED, { recursive: true }); fs.writeFileSync(f, `${JSON.stringify(all).replace(/("[^"]+":\{"was")/g, '\n$1')}\n`)
}
/** Every language that has labels, for src/metal/i18n/labels.ts. */
function list() {
  const ids = fs.readdirSync(HOME).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((l) => l in SCRIPT).sort()
  fs.writeFileSync(path.join(HOME, 'more.ts'), `/** The languages that have labels of the works, each in a file of its own. Written by scripts/languages/works.mts. */\nimport type { AltLang } from '../languages'\nimport type { Written } from '../labels'\n\nexport interface Own { words?: Record<string, string>; works: Record<string, Written> }\nexport const WORKS: Partial<Record<AltLang, () => Promise<Own>>> = {\n${ids.map((l) => `  ${l}: () => import('./${l}.json').then((m) => m.default as Own),\n`).join('')}}\n`)
}

if (process.argv[1]?.endsWith('works.mts')) {
  const [what, ...rest] = process.argv.slice(2), isCode = (l: string): l is Code => l in MORE
  if (what === 'left') for (const l of Object.keys(SCRIPT)) console.log(`${l}: ${lacking(l).length} of ${wanted().size} texts to do`)
  else if (what === 'pack' && rest.length > 1 && rest.slice(1).every(isCode)) {
    const [to, ...langs] = rest as [string, ...Code[]], lack = new Set(langs.flatMap(lacking)), hi = inLabels('hi'), bn = inLabels('bn'), out: Record<string, object> = {}
    for (const [key, q] of wanted()) { if (!lack.has(key)) continue
      const id = q.ids[0], w = WORKS[id], also = q.ids.length > 1 ? ` (and ${q.ids.length - 1} more)` : '', about = q.field === 'title' ? [w.material, w.place, w.date].filter(Boolean).join(', ') : `${w.title}${q.field === 'text' || q.field === 'making' ? '' : also}`
      out[key] = { field: q.field, en: q.en, about, hi: hi[id]?.[q.field], bn: bn[id]?.[q.field] } }
    fs.mkdirSync(to, { recursive: true }); fs.writeFileSync(path.join(to, 'labels.json'), `{\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`); fs.copyFileSync('scripts/languages/check.mjs', path.join(to, 'check.mjs'))
    for (const l of langs) fs.writeFileSync(path.join(to, `words.${l}.json`), `${JSON.stringify(await wordList(l), null, 1)}\n`)
    console.log(`${Object.keys(out).length} texts, ${Object.values(out).reduce((n, v) => n + (v as { en: string }).en.length, 0)} characters, for ${langs.join(' ')}`)
  } else if (what === 'take' && rest.length > 1 && rest[0] in SCRIPT) {
    const [l, ...files] = rest, all = wanted(), given = Object.assign({}, ...files.map((f) => read<Record<string, string>>(f, {}))) as Record<string, string>, gone = Object.keys(given).filter((k) => !all.has(k))
    const wrong = Object.entries(given).flatMap(([k, s]) => { const q = all.get(k); return q ? faults(l, q.en, s).map((f) => `${k} (${q.ids[0]}.${q.field}): ${f}`) : [] }); if (wrong.length) { console.error(`${l} does not come in, ${wrong.length} faults:\n${wrong.slice(0, 60).join('\n')}`); process.exit(1) }
    const whole = WHOLE.includes(l), f = path.join(HOME, `${l}.json`), before = read<{ words?: Record<string, string>; works: Works }>(f, { works: {} }), own = whole ? {} : has(l); for (const k of all.keys()) if (given[k]) own[k] = given[k]
    if (!whole) { fs.mkdirSync(MADE, { recursive: true }); fs.writeFileSync(path.join(MADE, `${l}.json`), `${JSON.stringify(Object.keys(own).sort())}\n`) }
    const works = labelsOf(own, whole ? before.works : {}); if (whole) note(l, before.works, works)
    fs.writeFileSync(f, `${JSON.stringify({ ...before, works }).replace(/("[^"]+":\{"(?:title|place|date|material|text|making|unknown|changed|found|maker)":")/g, '\n$1')}\n`); list()
    console.log(`${l}: ${all.size - lacking(l).length} of ${all.size} texts, ${lacking(l).length} still English${gone.length ? `; ${gone.length} whose English is no longer there` : ''}`)
  } else { console.log('works.mts pack <folder> <code> … | take <code> <labels.json> … | left'); process.exit(1) }
}
