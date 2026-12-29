/** What the museum shows today, for the drawings: its stands, the decks of The Hold (built after the plan) and the works round the dancer. Read from the museum's own files, so that a sheet drawn anew is never older than the museum. */
import fs from 'node:fs'
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../../../museum/src/metal/world/${f}`, import.meta.url), 'utf8')), drawn = read('drawn.json'), works = new Map(read('collection.json').map((w) => [w.slot, w]))
export const STANDS = drawn.stands.map((s) => ({ ...s, sacred: works.get(s.id)?.sacred === true, image: works.get(s.id)?.sacred === true })), HOLD = drawn.rooms.filter((r) => r.id.startsWith('hold-'))
export const CROWN = STANDS.filter((s) => s.level === 'crown').map((s) => works.get(s.id)).map((w) => ({ name: w.title, from: [w.place, w.date && w.date[0].toLowerCase() + w.date.slice(1), w.credit.split(/[,.]/)[0]].filter(Boolean).join(', ') }))
