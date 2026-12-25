const METAL_ = process.env.METAL ?? '..'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { FILM_CUES, FILM_STOPS, filmAt, linesOf } from '../src/metal/content/film'
import { normalizeFilm } from '../src/metal/content/check'
import type { FilmStop } from '../src/metal/content/types'
import { arrival } from '../src/metal/world/before'
import { zoneIn } from '../src/metal/world/plan'

type V = [number, number, number]
const plan = JSON.parse(fs.readFileSync(process.env.PLAN ?? `${METAL_}/design/bell/plan.json`, 'utf8'))
const LIMIT = { seconds: 60, speed: 6.5, flow: 1.6, post: 2.4, push: 2.5, turn: 24, twist: 24, wall: 2.5, ring: 1.5, line: 17, seen: 0.7 }
const RAD = Math.PI / 180, DT = 0.05, prof: [number, number][] = plan.profile, TOP = 88, CORE = 24
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a: V) => Math.hypot(...a), dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: V): V => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l] }
const shell = (y: number) => { if (y <= prof[0][0]) return prof[0][1]; const n = prof.length; if (y >= prof[n - 1][0]) return Math.max(0, prof[n - 1][1] * (1 - (y - prof[n - 1][0]) / (TOP - prof[n - 1][0])) ** 0.5); const i = prof.findIndex((q) => q[0] >= y), [a, b] = [prof[i - 1], prof[i]]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]) }
const outline: [number, number][] = [...Array(301)].map((_, i) => { const y = 13.2 + ((TOP - 13.2) * i) / 300; return [shell(y), y] })
const box = (p: V, c: V, h: V) => Math.hypot(Math.max(0, Math.abs(p[0] - c[0]) - h[0]), Math.max(0, Math.abs(p[1] - c[1]) - h[1]), Math.max(0, Math.abs(p[2] - c[2]) - h[2]))
const lamps: V[] = []; for (let z = 69.9 + 4.1; z < plan.chain.to; z += 8.2) for (const s of [-1, 1]) lamps.push([s * 1.64, 1.48, z])

function toBell(p: V) { const r = Math.hypot(p[0], p[2]); let d = Infinity; for (const [q, y] of outline) d = Math.min(d, Math.hypot(r - q, p[1] - y)); if (p[1] > 13.2 && p[1] < TOP && r < shell(p[1])) d = -d
  const lip = Math.hypot(Math.max(0, r - plan.lip.to, plan.lip.from - r), Math.max(0, p[1] - plan.lip.y - 3.2, 12.4 - p[1])); return Math.min(d, lip) }
const toCore = (p: V) => (p[1] < 69 ? Math.hypot(p[0], p[2]) - CORE : Infinity)
const toFloor = (p: V) => Math.min(box(p, [0, -0.15, (plan.chain.from + plan.chain.to) / 2], [1.7, 0.15, (plan.chain.to - plan.chain.from) / 2]), Math.hypot(Math.max(0, Math.hypot(p[0], p[2] - plan.start.z) - plan.start.r), Math.max(0, p[1])))
const toThin = (p: V) => Math.min(...lamps.map((l) => box(p, l, [0.33, 1.48, 0.33])), ...plan.cymbals.map((c: { x: number }) => box(p, [c.x, 4.5, plan.gate.z], [0.8, 4.5, 4.5])), Math.abs(Math.hypot(p[0], p[2] - plan.start.z) - plan.start.r) + (Math.abs(p[0]) < 1.6 ? 1.6 - Math.abs(p[0]) : 0) + Math.max(0, p[1] - 1.45))
const inBells = (p: V) => Math.min(...plan.bells.map((b: { centre: [number, number]; high: number }) => Math.hypot(Math.max(0, Math.hypot(p[0] - b.centre[0], p[2] - b.centre[1]) - 11.7), Math.max(0, p[1] - 2.2 - b.high))))
const toRings = (p: V) => { const q = sub(p, [0, plan.sphere.y, 0]); let best = Infinity; for (const o of plan.orbits) for (let a = o.low; a <= o.high; a += 0.25) { const s = Math.sin(a * RAD), c = Math.cos(a * RAD), n: V = o.axis === 'east-west' ? [0, c, s] : [s, c, 0], h = dot(q, n), r = Math.sqrt(Math.max(0, dot(q, q) - h * h)); best = Math.min(best, Math.hypot(Math.max(0, Math.abs(r - o.r) - 1.2), Math.max(0, Math.abs(h) - plan.sphere.wide / 2))) } return best }

const through = (a: V, b: V) => {
  const d = sub(b, a), n = Math.ceil(len(d) / 0.4)
  for (let i = 1; i < n; i++) { const k = i / n, x = a[0] + d[0] * k, y = a[1] + d[1] * k, z = a[2] + d[2] * k, r = Math.hypot(x, z); if (y > 13.2 && y < TOP && r < shell(y) && r > shell(y) - 0.9) return true; if (y > -9 && y < 69 && r < 22) return true; if (y < 0 && r < 52) return true
    if (y > 2.2) for (const B of plan.bells) { const q = Math.hypot(x - B.centre[0], z - B.centre[1]); if (q < 11.7 && q > 11 && y < 2.2 + B.high) return true } } return false }
interface Held { what: string; at: V; wide: (from: V) => number }
const HELD: Held[] = [
  ...plan.stands.filter((s: { level: string }) => ['mouth', 'lamp', 'crown'].includes(s.level)).map((s: { id: string; x: number; z: number; floor: number }) => ({ what: `work ${s.id}`, at: [s.x, s.floor + 1.5, s.z] as V, wide: () => 1 })),
  { what: 'the round floor', at: [0, 1, 17] as V, wide: () => 8 }, { what: 'the shaft', at: [0, 30, 0] as V, wide: () => 20 }, { what: 'the dancer', at: [0, 67, 0] as V, wide: () => 1.2 },
  ...plan.cymbals.flatMap((c: { x: number }) => [-3, 0, 3].flatMap((dz) => [2, 4.5, 7].map((y) => ({ what: `the face of the ${c.x < 0 ? 'west' : 'east'} disc`, at: [c.x * 0.98, y, plan.gate.z + dz] as V, wide: (f: V) => { const v = unit(sub(f, [c.x, y, plan.gate.z + dz])); return Math.max(0, -Math.sign(c.x) * v[0]) * 9 } })))),
  ...[...Array(24)].flatMap((_, i) => [22, 28, 34].map((y) => ({ what: 'the hollow with its strings of bells', at: [Math.sin(i * 15 * RAD) * 32, y, Math.cos(i * 15 * RAD) * 32] as V, wide: () => 6 }))),
]
export function judge(stops: FilmStop[]): { bad: string[]; said: string[] } {
  const bad = new Map<string, string>(), said: string[] = [], end = stops[stops.length - 1].t, add = (k: string, t: number, what: string) => { if (!bad.has(k)) bad.set(k, `${t.toFixed(2)} s: ${what}`) }
  if (end > LIMIT.seconds) add('long', end, `the film lasts ${end} s`)
  try { normalizeFilm(stops) } catch (x) { add('form', 0, (x as Error).message) }
  const most = { speed: 0, flow: 0, post: 0, push: 0, turn: 0, twist: 0, wall: Infinity, ring: Infinity, seen: 0 }, zones = new Set<string>(); let was: { p: V; f: V; v: V; w: number } | null = null
  const whole = (p: V, f: V) => { const r = unit([-f[2], 0, f[0]]), u: V = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], h = Math.tan(30 * RAD); return ([[0, TOP, 0], [-r[0] * 60, 13.2, -r[2] * 60], [r[0] * 60, 13.2, r[2] * 60]] as V[]).every((q) => { const d = sub(q, p), z = dot(d, f); return z > 0 && Math.abs(dot(d, u)) < z * h && Math.abs(dot(d, r)) < z * h * 1.7778 }) }
  let shown = -1, link = -1
  for (let i = 0; i * DT <= end + 1e-6; i++) {
    const t = i * DT, a = filmAt(stops, t), p = a.p as V, f = unit(sub(a.l as V, p)), solid = Math.min(toBell(p), toCore(p), inBells(p), toThin(p)), floor = toFloor(p), rings = toRings(p); const zone = zoneIn(...p); zones.add(zone); if (zone === 'link' && link < 0) link = t
    const eye = p[1] < 1.9 ? 1.5 : 1.7
    if (solid < (p[1] < 6 && Math.min(toBell(p), toCore(p), inBells(p)) > LIMIT.wall ? 1.15 : LIMIT.wall)) add('wall', t, `only ${solid.toFixed(2)} m from something solid`)
    if (floor < eye) add('floor', t, `${floor.toFixed(2)} m above the floor`)
    if (rings < LIMIT.ring) add('ring', t, `${rings.toFixed(2)} m from the band that the rings sweep`)
    most.wall = Math.min(most.wall, solid); most.ring = Math.min(most.ring, rings)
    if (was) {
      const v = sub(p, was.p).map((q) => q / DT) as V, s = len(v), w = Math.acos(Math.min(1, dot(f, was.f))) / RAD / DT, flow = s / Math.max(0.5, Math.min(toBell(p), toCore(p), inBells(p), floor)), post = s / Math.max(0.3, toThin(p)), push = len(sub(v, was.v)) / DT, twist = Math.abs(w - was.w) / DT
      most.speed = Math.max(most.speed, s); most.flow = Math.max(most.flow, flow); most.post = Math.max(most.post, post); most.turn = Math.max(most.turn, w); if (i > 2) { most.push = Math.max(most.push, push); most.twist = Math.max(most.twist, twist) }
      if (s > LIMIT.speed) add('speed', t, `${s.toFixed(1)} m/s`); if (flow > LIMIT.flow) add('flow', t, `things pass at ${flow.toFixed(2)} of their distance in a second`); if (post > LIMIT.post) add('post', t, `a lamp passes at ${post.toFixed(2)} of its distance in a second`); if (w > LIMIT.turn) add('turn', t, `turns at ${w.toFixed(0)} degrees a second`)
      if (i > 2 && push > LIMIT.push) add('push', t, `speeds up by ${push.toFixed(1)} m/s each second`); if (i > 2 && twist > LIMIT.twist) add('twist', t, `the turn changes by ${twist.toFixed(0)} degrees/s each second`)
      was = { p, f, v, w }
    } else was = { p, f, v: [0, 0, 0], w: 0 }
    if (Math.abs(f[1]) > Math.sin(25 * RAD)) add('pitch', t, 'looks up or down by more than 25 degrees')
    if (shown < 0 && whole(p, f)) shown = t
    if (i % 5 === 0) for (const h of HELD) { const d = sub(h.at, p), l = len(d); if (dot(d, f) < l * Math.cos(55 * RAD)) continue; const big = Math.atan(h.wide(p) / l) / RAD; if (big <= LIMIT.seen || through(p, h.at)) continue; most.seen = Math.max(most.seen, big); add('held', t, `${h.what} can be seen, ${big.toFixed(1)} degrees wide`) }
  }
  if (shown < 0) add('whole', end, 'the whole bell is never seen'); else if (stops.length && Math.hypot(filmAt(stops, shown).p[0], filmAt(stops, shown).p[2] - 150) > 0.5) add('early', shown, 'the whole bell is seen before one stands on the last link')
  if (shown > 60) add('late', shown, 'the whole bell is not seen within the first minute')
  const e = stops[stops.length - 1], [x, z] = arrival('link'); if (Math.hypot(e.p[0] - x, e.p[2] - z) > 0.05 || Math.abs(e.p[1] - plan.eye) > 0.02) add('end', end, 'does not end where the visitor stands')
  for (const l of linesOf(stops)) { const n = l.say.length / (l.end - l.t); if (n > LIMIT.line) add('line', l.t, `“${l.say}” asks for ${n.toFixed(0)} letters a second`) }
  if (stops.some((k, i) => k.say && k.t < 7) ) add('title', 0, 'a caption lies over the title')
  if (!FILM_CUES.some((c) => c.cue === 'great' && c.t < link && c.t > link - 3)) add('stroke', link, 'the stroke must come just before the last link, or the engine strikes a second time by itself')
  for (const c of FILM_CUES) if (c.t >= end) add('cue', c.t, 'a sound after the end')
  said.push(`${end} s; fastest ${most.speed.toFixed(1)} m/s, walls and floors pass at ${most.flow.toFixed(2)}/s, lamps at ${most.post.toFixed(2)}/s, push ${most.push.toFixed(1)} m/s², turn ${most.turn.toFixed(0)}°/s, change of turn ${most.twist.toFixed(0)}°/s²`, `nearest to anything solid ${most.wall.toFixed(2)} m, to the rings' band ${most.ring.toFixed(2)} m`, `whole bell first at ${shown.toFixed(1)} s; zones the engine will name: ${[...zones].join(', ')}`)
  return { bad: [...bad].map(([k, v]) => `${k}: ${v}`), said }
}
const good = judge(FILM_STOPS); console.log(good.said.join('\n')); console.log(good.bad.length ? good.bad.join('\n') : 'film: holds')
if (process.argv.includes('broken')) {
  const S = () => structuredClone(FILM_STOPS), from = (f: (k: FilmStop, i: number) => void) => { const s = S(); s.forEach(f); return s }
  const CASES: [string, FilmStop[]][] = [
    ['wall', from((k) => { if (k.t < 9) { k.p[0] *= 0.6; k.p[2] *= 0.8 } })], ['ring', from((k) => { if (k.t > 22 && k.t < 30) { k.p[1] += 14; k.l[1] += 14 } })], ['floor', from((k) => { if (k.t > 24 && k.t < 30) k.p[1] = 0.9 })],
    ['speed', from((k) => { k.t = +(k.t * 0.6).toFixed(3) })], ['long', from((k) => { k.t = +(k.t * 1.2).toFixed(3) })], ['turn', from((k, i) => { if (k.t > 42 && k.t < 48) k.l = [...FILM_STOPS[FILM_STOPS.length - 1].l] as V })],
    ['held', [{ t: 0, p: [3.6, 1.62, 72], l: [-4.7, 4, 58] }, { t: 8, p: [3.6, 1.62, 71], l: [-4.7, 4, 58] }]], ['early', from((k) => { if (k.t < 6) { k.p = [0, 1.62, 190]; k.l = [0, 34, 0] } })],
    ['end', S().filter((k) => k.t < 38)], ['line', from((k) => { if (k.say) k.say = k.say.repeat(3) })], ['title', from((k) => { if (k.t === 2) k.say = 'Too early.' })], ['form', from((k) => { k.t += 1 })], ['pitch', from((k) => { if (k.t === 30) k.l[1] += 40 })],
  ]
    CASES.push(['stroke', from((k) => { if (k.t > 0) k.t += 5 })])
  for (const [want, s] of CASES) { const b = judge(s).bad; assert.ok(b.some((x) => x.startsWith(want + ':')), `the broken case “${want}” stays green: ${b.join(' | ')}`); console.log(`broken ${want}: red, ${b.find((x) => x.startsWith(want + ':'))}`) }
}
process.exitCode = good.bad.length ? 1 : 0
