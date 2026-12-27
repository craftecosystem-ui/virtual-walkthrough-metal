import fs from 'node:fs'
import path from 'node:path'
import { oldPlaces } from '../plan/moving.mjs'
import { heldBack, licenceFaults, licenceOf } from './licence.mjs'
import { lightGrain } from './grain.mjs'
import { leftOut } from './rests.mjs'
import { ownOf, ownerless } from './rows.mjs'

const [works, plan, labels] = process.argv.slice(2)
if (!works || !plan || !labels) throw new Error('usage: node scripts/pieces/take.mjs <works.json> <plan.json> <labels.json>')
const given = JSON.parse(fs.readFileSync(works, 'utf8')), { works: all } = given, { stands } = JSON.parse(fs.readFileSync(plan, 'utf8')), ids = new Set(stands.filter((s) => !s.waiting).map((s) => s.id)), { works: said, facts } = JSON.parse(fs.readFileSync(labels, 'utf8'))
const lamp = (n) => (n <= 11 ? `lamp-west-${n}` : n <= 22 ? `lamp-east-${n - 11}` : n <= 28 ? `lamp-west-${n - 11}` : n <= 34 ? `lamp-east-${n - 17}` : n === 35 ? 'lamp-herald-south' : 'lamp-herald-north')
const slotOf = (w) => (w.room === 'lamp' ? lamp(w.spot) : `${w.room}-${w.spot}`)
const grain = (w, f) => { const area = 2.6 * (w.width * w.height + w.width * w.depth + w.height * w.depth) * 1e6, px = Math.max(...(f.pictures?.colour ?? ['512x512']).map((s) => +s.split('x')[0])); return round(Math.max(2 * (f.movedMm ?? 0), Math.sqrt(area / (px * px * 0.6))), 2) }
const round = (v, n = 4) => +v.toFixed(n), pieces = [], dims = {}, left = []
/** Works that are held back are left out before anything else is asked of them. */
const kept = all.map((w) => heldBack(w.id, w, said[w.id], facts[w.id])[0]).filter(Boolean), list = all.filter((w) => !heldBack(w.id, w, said[w.id], facts[w.id]).length)
const untold = list.filter((w) => w.files && ['far', 'near', 'full'].some((k) => w.files[k] && !w.files[k].pictures?.colour?.length)); if (untold.length) throw new Error(`the size of the pictures is not told, so no step can be chosen by it: ${untold.map((w) => w.id).join(' ')}`)
const out = path.resolve(import.meta.dirname, '../../src/metal'), bare = leftOut({ ...given, works: list, supports: given.supports?.filter((s) => !all.some((w) => w.id === s.of) || list.some((w) => w.id === s.of)) }, JSON.parse(fs.readFileSync(path.join(out, 'world/rests.json'), 'utf8'))); if (bare.length) throw new Error(bare.join('\n'))
/** Works that are not to be shown, whatever a list of works says. */
const refused = new Set(JSON.parse(fs.readFileSync(new URL('refused.json', import.meta.url), 'utf8')))
const nobody = ownerless(list, JSON.parse(fs.readFileSync(new URL('owner-untold.json', import.meta.url), 'utf8')), said)
for (const w of list) {
  const slot = slotOf(w), licence = licenceOf(w.licence)
  if (refused.has(w.id)) { left.push(`${w.id} ${w.room} ${w.spot}: not to be shown`); continue }
  if (nobody.has(w.id)) { left.push(`${w.id} ${w.room} ${w.spot}: its source names no owner`); continue }
  if (!w.files || !ids.has(slot) || !licence) { left.push(`${w.id} ${w.room} ${w.spot}: ${!w.files ? 'no files' : !licence ? `licence ${w.licence}` : `no stand ${slot}`}`); continue }
  const l = said[w.id]; if (!l) throw new Error(`${w.id} ${w.title} has no label`); const { credit } = facts[w.id] ?? {}; if (!credit) throw new Error(`${w.id} ${w.title}: its label has no credit`); if (w.credit && w.credit !== credit) throw new Error(`${w.id}: the credit in the list and the one in the label differ`)
  const wrong = licenceFaults(w.id, facts[w.id]); if (wrong.length) throw new Error(wrong.join('\n')); if (licenceOf(facts[w.id].licence) !== licence) throw new Error(`${w.id}: the list says ${w.licence}, its label ${facts[w.id].licence}`)
  pieces.push({ id: w.id, title: l.title, place: l.place ?? '', date: l.date ?? '', material: l.material ?? '', text: `${l.making} ${l.text}`, slot, height: round(w.height), real: round(w.height), model: `/pieces/${w.id}`, credit, source: w.link, license: licence, confirmed: true, ...(w.sacred ? { sacred: true } : {}), ...(w.below ? { below: round(w.below) } : {}), ...(w.mirror ? { mirror: true } : {}), ...(w.centre ? { own: ownOf(w) } : {}) })
  dims[w.id] = { w: round(w.width), h: round(w.height), d: round(w.depth), triangles: w.files.near.triangles, bytes: w.files.near.bytes, fine: ['far', 'near', 'full'].map((k) => (k === 'far' && !w.files.far ? lightGrain(w.width, w.height, w.depth) : grain(w, w.files[k] ?? w.files.near))), ...(!w.files.far && { alone: true }) }
}
const taken = new Map(); for (const p of pieces) { if (taken.has(p.slot) && !p.own?.centre) throw new Error(`${p.id} and ${taken.get(p.slot)} both stand on ${p.slot}`); taken.set(p.slot, p.id) }
fs.writeFileSync(path.join(out, 'world/collection.json'), `[\n${pieces.map((p) => JSON.stringify(p)).join(',\n')}\n]\n`)
fs.writeFileSync(path.join(out, 'content/dims.json'), `{\n${Object.entries(dims).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`)
for (const t of oldPlaces(stands.filter((s) => pieces.some((p) => p.slot === s.id)))) console.warn(t)
console.log(`${pieces.length} works taken`, left.length ? `, left out: ${left.join('; ')}` : ''); if (kept.length) console.log(kept.join('\n'))
