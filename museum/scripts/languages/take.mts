/**
 * Brings a language in. It is shown from then on, so it has to be whole: every text of `source.mts`, the same blanks in each, nothing left in English.
 *   npx tsx --conditions=react-server scripts/languages/take.mts <code> game <game.json>                   the words of the games, Hindi and Bengali too
 *   npx tsx --conditions=react-server scripts/languages/take.mts <code> <words.json> [<more.json> …]      later files are laid over earlier ones
 */
import fs from 'node:fs'
import path from 'node:path'
import { isLanguage } from '../../src/metal/i18n/languages'
import { games, source } from './source.mts'

type Tree = { [k: string]: string | Tree }
const HOME = 'src/metal/i18n/words', GAMES = 'src/metal/games/said', flat = (t: Tree, at = ''): [string, string][] => Object.entries(t).flatMap(([k, v]) => (typeof v === 'string' ? [[`${at}${k}`, v] as [string, string]] : flat(v, `${at}${k}\u0001`)))
const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(), say = (k: string) => k.replaceAll('\u0001', ' / ')
export function lacks(own: Tree, all: Tree = source() as unknown as Tree): string[] {
  const has = new Map(flat(own)), want = flat(all), keys = new Set(want.map(([k]) => k))
  return [
    ...want.flatMap(([k, en]) => { const s = has.get(k); return !s?.trim() ? [`${say(k)}: missing`] : blanks(s) !== blanks(en) ? [`${say(k)}: the blanks are ${blanks(s) || 'none'}, not ${blanks(en) || 'none'}`] : s === en && en.split(/\s+/).length > 4 ? [`${say(k)}: still English`] : /<[a-z/!]/i.test(s) && !/<[a-z/!]/i.test(en) ? [`${say(k)}: has a tag`] : [] }),
    ...[...has.keys()].filter((k) => !keys.has(k)).map((k) => `${say(k)}: unknown`),
  ]
}
/** In the order of the English, and nothing beside it. */
export const sorted = (own: Tree, all: Tree = source() as unknown as Tree): Tree => Object.fromEntries(Object.entries(all).map(([k, v]) => [k, typeof v === 'string' ? (own[k] as string) : sorted(own[k] as Tree, v)]))
const laid = (a: Tree, b: Tree): Tree => { const out = { ...a }; for (const [k, v] of Object.entries(b)) out[k] = typeof v === 'string' || typeof out[k] !== 'object' ? v : laid(out[k] as Tree, v); return out }
const index = (HOME: string, head: string, kind: string) => { const ids = fs.readdirSync(HOME).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort(), f = path.join(HOME, 'index.ts'), t = fs.readFileSync(f, 'utf8'), at = t.indexOf(head)
  fs.writeFileSync(f, `${t.slice(0, at)}${head}\n${ids.map((l) => `  ${l}: () => import('./${l}.json').then((m) => m.default${kind}),\n`).join('')}}\n`) }

if (process.argv[1]?.endsWith('take.mts')) {
  const [code, ...rest] = process.argv.slice(2), game = rest[0] === 'game', files = game ? rest.slice(1) : rest; if (!isLanguage(code) || code === 'en' || (!game && ['hi', 'bn'].includes(code)) || !files.length) throw new Error('take.mts <code> [game] <words.json> …')
  const all = (game ? games() : source()) as unknown as Tree, own = files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')) as Tree).reduce(laid, {}), wrong = lacks(own, all); if (wrong.length) { console.error(`${code} does not come in, ${wrong.length} faults:\n${wrong.slice(0, 60).join('\n')}`); process.exit(1) }
  const home = game ? GAMES : HOME; fs.writeFileSync(path.join(home, `${code}.json`), `${JSON.stringify(sorted(own, all), null, 1)}\n`)
  if (game) index(GAMES, 'export const SAID: Partial<Record<Lang, () => Promise<Record<string, string>>>> = {', ''); else index(HOME, 'export const MORE: Partial<Record<AltLang, () => Promise<Given>>> = {', ' as Given')
  console.log(`${code}: ${flat(own).length} texts`)
}
