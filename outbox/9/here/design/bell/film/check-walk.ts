const METAL_ = process.env.METAL ?? '..'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { bundledContent } from '../src/metal/content/seed'
import { ENGLISH, tongue } from '../src/metal/i18n/core'
import { FILM } from '../src/metal/i18n/en'
import { by, Lead, lengthOf } from '../src/metal/tour/lead'
import { ALL, openFrom, shutOn, spaceAt, type Open } from '../src/metal/tour/open'
import { doneText, LENGTHS, lookAt, minutesOf, placesFor, staying, wordsAt, type Length, type Place } from '../src/metal/tour/stops'
import { REST } from '../src/metal/world/body'
import { FIRST, LAYOUT, PLAN, raise, SLOT_BY_ID } from '../src/metal/world/plan'
import { Stroll, type Spot } from '../src/metal/world/way'
import facts from '../src/metal/i18n/labels/facts.json'
import { robot, say } from '../tests/unit/metal-robot'

const BELL = process.env.BELL ?? `${METAL_}/design/bell`, read = (f: string) => fs.readFileSync(`${BELL}/${f}`, 'utf8'), plan = JSON.parse(read('plan.json')), sources = JSON.parse(read('film/sources.json'))
const ROOMS = process.env.ROOMS ?? `${METAL_}/web/rooms`, works = JSON.parse(read('works.json')).works as { id: string; sacred: boolean; weapon: boolean }[]
for (const r of fs.readdirSync(ROOMS)) { const f = `${ROOMS}/${r}/room.json`; if (fs.existsSync(f)) for (const [slot, s] of Object.entries((JSON.parse(fs.readFileSync(f, 'utf8')).stands ?? {}) as Record<string, { top: number; at?: [number, number]; turn?: number }>)) raise(slot, s.top, s.at, s.turn) }
const EN = tongue('en', ENGLISH), pieces = bundledContent().pieces, posts = PLAN.stands.filter((s) => FIRST(s.room)).map((s) => ({ x: s.x, z: s.z, r: s.r, y0: s.floor - 0.2, y1: s.floor + 2.4 }))
const RANGE: Record<Length, [number, number]> = { short: [4, 6.5], middle: [12.5, 18], long: [35, 45] }, DT = 1 / 30, MOST = 500, WORDS = 32, FAR = 160
const make = (length: Length, open: Open = ALL, list = pieces) => placesFor(list, length, { open, obstacles: posts })
type Bad = string[]

const NUMBER = /\b(\d[\d,.]*\d|\d|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:-[a-z]+)?)\b/gi
function sourceText(from: string): string {
  if (from.startsWith('collection#')) return JSON.stringify(pieces.find((p) => p.id === from.slice(11)))
  const [f, at] = from.split('#'), s = read(f); if (!at) return s
  let v = JSON.parse(s); const l = at.split('.'); while (l.length) { let n = l.length; while (n && !(l.slice(0, n).join('.') in v)) n--; if (!n) return ''; v = v[l.splice(0, n).join('.')] } return String(v)
}
export function proof(key: string, text: string, src = sources): Bad {
  const list = src[key] as { from: string; has?: string[]; is?: { say: string; p: string; within: number }[] }[] | undefined, bad: Bad = []; if (!list?.length) return [`source: ${key} names none`]
  let known = ''
  for (const s of list) { const t = sourceText(s.from).replaceAll('**', ''); for (const h of s.has ?? []) { if (!t.toLowerCase().includes(h.toLowerCase())) bad.push(`source: ${key}: “${h}” does not stand in ${s.from}`); known += ` ${h}` } for (const q of s.is ?? []) { const v = Number(new Function('p', `return ${q.p}`)(plan)), n = numberOf(q.say); if (Math.abs(v - n) > q.within) bad.push(`source: ${key}: “${q.say}” is ${v.toFixed(1)} in the plan`); known += ` ${q.say}` } }
  for (const [n] of text.matchAll(NUMBER)) if (!new RegExp(`\\b${n}\\b`, 'i').test(known) && !new RegExp(`\\b${numberOf(n)}\\b`).test(known)) bad.push(`source: ${key} says “${n}”, which no source holds`)
  return bad
}
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
function numberOf(w: string): number { const l = w.toLowerCase(), [a, b] = l.split('-'); return /^\d/.test(l) ? parseFloat(l.replaceAll(',', '')) : TENS.includes(a) ? (TENS.indexOf(a) + 2) * 10 + Math.max(0, ONES.indexOf(b ?? '')) : ONES.indexOf(l) }

export function texts(places: Place[]): Bad {
  const bad: Bad = []
  for (const p of places) {
    const { title, text } = wordsAt(p, EN), id = p.stop.id; if (!title) bad.push(`text: ${id} has no title`); if (!text) bad.push(`text: ${id} says nothing`)
    if (text.length > MOST) bad.push(`length: ${id} has ${text.length} letters`); if (text.length / 15 > staying(p, text) + 0.01) bad.push(`time: ${id} is left before its words end`)
    for (const s of text.split(/(?<=[.!?])\s+/)) if (s.split(/\s+/).length > WORDS) bad.push(`length: ${id}: a sentence of ${s.split(/\s+/).length} words`)
    if (/undefined|\{|—|&/.test(text)) bad.push(`text: ${id} holds a stray sign`)
    if (p.work) { const f = (facts as Record<string, { sources?: unknown[] }>)[p.work.id]; if (!f?.sources?.length) bad.push(`source: ${id}: the label names none`); if (!works.some((w) => w.id === p.work!.id)) bad.push(`source: ${id}: ${p.work.id} is not in works.json`) }
    else for (const k of p.stop.text ?? []) bad.push(...proof(k.key, EN.t(k.key)))
    const w = p.piece ? works.find((q) => q.id === p.piece) : null; if (w?.weapon) bad.push(`weapon: ${id}`); if (w?.sacred && p.stop.deed) bad.push(`sacred: something is played at ${id}`)
  }
  return bad
}
export function stands(places: Place[]): Bad {
  const bad: Bad = [], r = robot(FIRST); r.c.posts = posts
  for (const p of places) {
    const [x, z, yaw, , y] = p.pose; r.gong.set(y > 1 ? 'lamp' : 'mouth'); const f = r.way.stand(x, z, y); if (!(Math.abs(f - y) < 0.3)) bad.push(`stand: ${p.stop.id} stands at ${f}, not at ${y.toFixed(2)}`)
    const s = spaceAt({ x, y, z }); if (p.stop.space !== 'gong' && s !== p.stop.space) bad.push(`stand: ${p.stop.id} says ${p.stop.space} and stands in ${s}`)
    if (p.work) { const q = SLOT_BY_ID[p.stop.slot!], d = Math.hypot(q.x - x, q.z - z), a = Math.abs(((Math.atan2(q.x - x, -(q.z - z)) * 180) / Math.PI - yaw + 540) % 360 - 180); if (d < 0.9 + q.r * 0.5 || d > 5) bad.push(`view: ${p.stop.id} is ${d.toFixed(1)} m away`); if (a > 8) bad.push(`view: ${p.stop.id} lies ${a.toFixed(0)} degrees to the side`)
      for (const o of posts) { const t = ((o.x - x) * (q.x - x) + (o.z - z) * (q.z - z)) / (d * d); if (t > 0.05 && t < 0.9 && Math.abs(o.y0 + 0.2 - y) < 1 && Math.hypot(x + (q.x - x) * t - o.x, z + (q.z - z) * t - o.z) < o.r * 0.7) bad.push(`view: something stands before ${p.stop.id}`) } }
    const stay = p.stop.ride ? 30 : staying(p, wordsAt(p, EN).text); let was = lookAt(p.stop.looks, 0), most = 0; for (let t = DT; t < stay; t += DT) { const n = lookAt(p.stop.looks, t); most = Math.max(most, Math.hypot(n.yaw - was.yaw, n.pitch - was.pitch) / DT); was = n } if (most > 80) bad.push(`look: ${p.stop.id} turns at ${most.toFixed(0)} degrees a second`)
  }
  return bad
}
interface Walked { bad: Bad; minutes: number; metres: number; walked: number; stood: number; cuts: string[] }
export function walk(places: Place[], open: Open = ALL): Walked {
  const bad: Bad = [], r = robot(FIRST), trail: (Spot & { s: number })[] = [], cuts: string[] = []; r.c.posts = posts; let walked = 0, stood = 0, s = 0; if (!places.length) return { bad, minutes: 0, metres: 0, walked, stood, cuts }
  const at = () => ({ x: r.b.p.x, y: r.b.p.y, z: r.b.p.z }), put = (p: Place) => { r.gong.set(p.pose[4] > 1 ? 'lamp' : 'mouth'); r.b.place(p.pose[0], p.pose[4], p.pose[1]); r.b.lost = r.b.fell = 0 }; put(places[0]); r.metres = 0
  places.forEach((p, i) => {
    const to = { x: p.pose[0], y: p.pose[4], z: p.pose[1] }, stay = staying(p, wordsAt(p, EN).text)
    if (p.stop.ride) { if (!r.gong.aboard(r.b.p) || !r.gong.send(p.stop.ride)) { bad.push(`ride: not on the gong at ${say(at())}`); return } let t = 0; while (!(r.gong.still && r.gong.stops[r.gong.at].id === p.stop.ride) && t < 60) { r.tick({}, DT); t += DT } if (t >= 60) bad.push('ride: never there'); stood += Math.max(t + 2.2, 7.5 + wordsAt(p, EN).text.length / 15); return }
    if (i) {
      if (to.y < 1 && r.gong.stops[r.gong.at].id !== 'mouth' && !r.gong.aboard(r.b.p)) r.gong.set('mouth')
      const route = r.way.find(at(), to)
      if (!route?.whole || lengthOf(at(), route.path) > FAR || shutOn(at(), route.path, open)) { cuts.push(p.stop.id); put(p); walked += 0.5; s += 100 }
      else {
        const l = new Lead(r.way, route.path); let t = 0, asked = 0, go: Stroll | null = null, seen = at(), still = 0, why = 'too long'
        for (; t < 90; t += DT) {
          if (by(r.b.p, l.end, 0.3, r.g)) { why = Math.abs(r.b.p.y - to.y) < 0.8 ? '' : 'the wrong height'; break } asked -= DT; if (asked <= 0) { asked = 0.12; go = new Stroll([l.next(r.b.p)], r.b.p, go?.time ?? 0) }
          const ask = { ...REST }, b4 = at(); go!.step(r.b, DT, ask); r.tick(ask, DT); if (r.b.lost || r.b.fell) { why = 'fell'; break } s += Math.hypot(r.b.p.x - b4.x, r.b.p.z - b4.z); const e = trail[trail.length - 1]; if (!e || s - e.s > 0.5) trail.push({ ...at(), s })
          still += DT; if (Math.hypot(r.b.p.x - seen.x, r.b.p.z - seen.z) > 0.25) { seen = at(); still = 0 } if (still > 2.5) { why = 'stuck'; break }
        }
        if (why) { bad.push(`way: ${why} on the way to ${p.stop.id}, at ${say(at())}`); put(p) } walked += t
      }
    }
    for (let t = 0; t < 0.6; t += DT) r.tick({}, DT); stood += stay
  })
  bad.push(...doubled(trail)); return { bad, minutes: (walked + stood) / 60, metres: r.metres, walked, stood, cuts }
}
export function doubled(trail: (Spot & { s: number })[]): Bad {
  let run = 0; const bad: Bad = []
  for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i], ux = b.x - a.x, uz = b.z - a.z, l = Math.hypot(ux, uz) || 1; let on = false; if (b.s - a.s < 5) for (let k = 1; k < i && b.s - trail[k].s > 3; k++) { const c = trail[k - 1], d = trail[k]; if (Math.hypot(d.x - b.x, d.z - b.z) > 0.7 || Math.abs(d.y - b.y) > 1) continue; const vx = d.x - c.x, vz = d.z - c.z; if ((ux * vx + uz * vz) / (l * (Math.hypot(vx, vz) || 1)) < -0.7) { on = true; break } } run = on ? run + b.s - a.s : 0; if (run > 4) { bad.push(`double: walks back over its own way at ${say(b)}`); run = -1e9 } }
  return bad
}
export function closings(n = 60): Bad {
  const bad: Bad = [], ids = LAYOUT.rooms.map((q) => q.id); let x = 7; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647, sets: [string, string[]][] = [['nothing', []], ['bidri and crown', ['bidri', 'crown']], ['outside only', ['start', 'chain', 'gate', 'causeway']], ['no gong', ids.filter((i) => i !== 'gong')], ['no Round', ids.filter((i) => i !== 'round')], ['west bells shut', [...ids, 'shaft'].filter((i) => !['copper', 'bronze', 'brass', 'thread'].includes(i))]]
  for (let k = 0; k < n; k++) { const keep = 0.2 + 0.7 * rnd(); sets.push([`chance ${k}`, [...ids, 'shaft'].filter(() => rnd() < keep)]) }
  for (const [name, covers] of sets) {
    const open = openFrom(covers); for (const length of LENGTHS) { const l = make(length, open); for (const p of l) { if (!open(p.stop.space)) bad.push(`shut: ${name}: ${p.stop.id} stands in a closed room`); for (const q of p.stop.text ?? []) if ((q.needs ?? []).some((s) => !open(s)) && wordsAt(p, EN).text.includes(EN.t(q.key))) bad.push(`shut: ${name}: ${p.stop.id} tells of a closed room`) } if (doneText(EN, open).includes('gong') && !open('gong')) bad.push(`shut: ${name}: the last words send one to a closed gong`)
      if (!name.startsWith('chance') || +name.slice(7) < 4) for (const b of walk(l, open).bad) bad.push(`${b} (${name}, ${length})`) }
  }
  return bad
}
const errors: Bad = []
const EAST = openFrom([...LAYOUT.rooms.map((q) => q.id), 'shaft'].filter((i) => !['copper', 'bronze', 'brass', 'thread'].includes(i))), RUNS: [string, Length, Open][] = [['short', 'short', ALL], ['middle', 'middle', ALL], ['middle, east half', 'middle', EAST], ['long', 'long', ALL]]
for (const [name, length, open] of RUNS) {
  const l = make(length, open), w = walk(l, open), about = minutesOf(l, EN), [lo, hi] = RANGE[length], bad = [...texts(l), ...stands(l), ...w.bad]; if (w.minutes < lo || w.minutes > hi) bad.push(`minutes: ${w.minutes.toFixed(1)}`); if (Math.abs(about - w.minutes) > Math.max(1, w.minutes * 0.12)) bad.push(`promise: says ${about} and takes ${w.minutes.toFixed(1)} minutes`); if (w.cuts.length) bad.push(`cut: with every room open it goes through the dark to ${w.cuts.join(', ')}`)
  console.log(`${name}: ${l.length} stops, ${w.metres.toFixed(0)} m, ${w.minutes.toFixed(1)} minutes (${w.walked.toFixed(0)} s on the way, ${w.stood.toFixed(0)} s standing), promised ${about}; longest text ${Math.max(...l.map((p) => wordsAt(p, EN).text.length))}`); errors.push(...bad.map((b) => `${name}: ${b}`))
}
FILM.forEach((t, i) => errors.push(...proof(`film.${i}`, t)))
errors.push(...closings()); console.log(errors.length ? [...new Set(errors)].join('\n') : 'walk: holds')
if (process.argv.includes('broken')) {
  const l = () => make('short'), red = (what: string, bad: Bad, want: string) => { assert.ok(bad.some((b) => b.includes(want)), `the broken case “${what}” stays green: ${bad.join(' | ')}`); console.log(`broken ${what}: red, ${bad.find((b) => b.includes(want))}`) }
  const change = (id: string, f: (p: Place) => Place) => l().map((p) => (p.stop.id === id ? f(p) : p)), pose = (p: Place, x: number, z: number): Place => ({ ...p, pose: [x, z, p.pose[2], p.pose[3], p.pose[4]] })
  red('a stop in the air', stands(change('chain', (p) => pose(p, 9, 104))), 'stand:'); red('a stop in the wrong room', stands(change('chain', (p) => pose(p, 0, 150))), 'and stands in'); red('a work behind one', stands(make('middle').map((p) => (p.work ? { ...p, pose: [p.pose[0], p.pose[1], p.pose[2] + 120, 0, p.pose[4]] as Place['pose'] } : p))), 'view:')
  red('walking back', walk([...l().slice(0, 3), l()[1], l()[3]]).bad, 'double:'); red('a ride without the gong', walk(l().filter((p) => p.stop.id !== 'gong')).bad.concat(walk([l()[0], l().find((p) => p.stop.ride)!]).bad), 'ride:')
  red('a text too long', texts(make('middle').map((p) => (p.work ? { ...p, work: { ...p.work, text: p.work.text.repeat(3) } } : p))), 'length:'); red('no source', proof('tour.gate', 'x', {}), 'names none'); red('an invented figure', proof('tour.gate', 'Two discs, twelve metres across.'), 'twelve'); red('a wrong quotation', proof('tour.steps', '', { 'tour.steps': [{ from: 'WALK.md', has: ['nine times nine'] }] }), 'does not stand'); red('a number the plan denies', proof('x', '', { x: [{ from: 'plan.json', is: [{ say: 'ninety', p: 'p.chain.to - p.chain.from', within: 1 }] }] }), 'in the plan')
  red('an unknown work', texts(make('middle').map((p) => (p.work ? { ...p, work: { ...p.work, id: 'nobody' } } : p))), 'is not in works.json'); red('a mace', texts(make('middle').map((p) => (p.work ? { ...p, piece: 'f8914000' } : p))), 'weapon:'); red('a game with a sacred work', texts(change('dancer', (p) => ({ ...p, stop: { ...p.stop, deed: { at: 1, what: 'copper' } } }))), 'sacred:')
  red('through a closed room', [`${walk(l(), openFrom(['start', 'gate', 'causeway'])).cuts}`], 'gate'); assert.equal(shutOn({ x: 0, y: 0, z: 150 }, [{ x: 0, y: 0, z: 60 }], openFrom(['start', 'gate'])), 'chain'); console.log('broken a closed chain: red, found on the way')
}
process.exitCode = errors.length ? 1 : 0
