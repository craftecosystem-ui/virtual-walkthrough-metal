/**
 * The English texts of the site in one file for the makers of the other languages: menus, buttons, rooms, guide, opening page and the fixed words of the labels, without the labels of the works.
 *   npx tsx --conditions=react-server scripts/languages/source.mts <out.json>
 */
import fs from 'node:fs'
import { ENGLISH } from '../../src/metal/i18n/core'
import { FILM } from '../../src/metal/i18n/en'
import labels from '../../src/metal/i18n/labels/en.json'

export const source = () => ({ text: ENGLISH.text, rooms: ENGLISH.rooms, stations: ENGLISH.stations, film: Object.fromEntries(FILM.map((s) => [s, s])), words: labels.words })
const to = process.argv[2]
if (process.argv[1]?.endsWith('source.mts') && to) {
  const s = source(), of = (v: unknown): string[] => (typeof v === 'string' ? [v] : Object.values(v as object).flatMap(of)), all = of(s); fs.writeFileSync(to, `${JSON.stringify(s, null, 1)}\n`)
  console.log(`${all.length} texts, ${all.join(' ').split(/\s+/).length} words: ${Object.entries(s).map(([k, v]) => `${k} ${of(v).length}`).join(', ')}`)
}
