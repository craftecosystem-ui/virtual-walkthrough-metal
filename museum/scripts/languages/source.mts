/**
 * The English texts of the site in one file for the makers of the other languages: menus, buttons, rooms, guide, opening page and the fixed words of the labels, without the labels of the works.
 *   npx tsx --conditions=react-server scripts/languages/source.mts <out.json> [game]
 */
import fs from 'node:fs'
import { ENGLISH } from '../../src/metal/i18n/core'
import { FILM } from '../../src/metal/i18n/en'
import { GAME_WORDS } from '../../src/metal/games/words'
import { EVERY_STATION } from '../../src/metal/world/plan'
import labels from '../../src/metal/i18n/labels/en.json'

export const source = () => ({ text: ENGLISH.text, rooms: ENGLISH.rooms, stations: Object.fromEntries(EVERY_STATION.map((s) => [s.id, { name: s.name, line: s.line }])), film: Object.fromEntries(FILM.map((s) => [s, s])), words: labels.words })
/** The words of the games, a file of their own. */
export const games = () => ({ ...GAME_WORDS }) as Record<string, string>
const to = process.argv[2]
if (process.argv[1]?.endsWith('source.mts') && to) {
  const s = process.argv[3] === 'game' ? { games: games() } : source(), of = (v: unknown): string[] => (typeof v === 'string' ? [v] : Object.values(v as object).flatMap(of)), all = of(s); fs.writeFileSync(to, `${JSON.stringify('games' in s ? s.games : s, null, 1)}\n`)
  console.log(`${all.length} texts, ${all.join(' ').split(/\s+/).length} words: ${Object.entries(s).map(([k, v]) => `${k} ${of(v).length}`).join(', ')}`)
}
