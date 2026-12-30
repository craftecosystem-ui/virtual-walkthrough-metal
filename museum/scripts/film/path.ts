/**
 * Lays the way of the film through the museum and writes its stops (src/metal/content/tour.json).
 *   npx tsx scripts/film/path.ts [out.json]
 * A leg names where the eye goes, how many seconds it takes, and what it looks at. The way between is found as for a visitor on foot, round every wall and stand,
 * and is then drawn out into one soft line. scripts/film/way.ts tells where it comes too near to something.
 */
import fs from 'node:fs'
import * as THREE from 'three'
import { filmAt, plateAt } from '../../src/metal/content/course'
import { FILM_STOPS } from '../../src/metal/content/film'
import type { FilmStop, Storey } from '../../src/metal/content/types'
import { FILM } from '../../src/metal/i18n/en'
import { around } from '../../src/metal/world/flown'
import * as P from '../../src/metal/world/plan'
import { FIRST, FLOORS } from '../../src/metal/world/plan'
import { robot } from '../../tests/unit/metal-robot'

type V3 = [number, number, number]
const EYE = 1.62, F = FLOORS as Record<string, number>
const index = JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')), nearOn = around(index)
const r = robot(FIRST); r.c.posts = P.SLOTS.map((s) => ({ x: s.x, z: s.z, r: s.r + 0.45, y0: P.groundY(s.x, s.z, s.y) - 0.2, y1: s.y + 2.6 })).concat(Object.values(index.rooms as Record<string, { blocked?: { x: number; z: number; r: number; y0: number; y1: number }[] }>).flatMap((q) => (q.blocked ?? []).map((b) => ({ x: b.x, z: b.z, r: b.r + 0.3, y0: b.y0, y1: Math.max(b.y1, b.y0 + 2) }))))

interface Leg {
  /** Where to, on the floor: x, z. */ to?: [number, number]
  /** Or freely through the air, without looking for a way: x, y, z. */ fly?: V3
  s: number
  /** What it looks at in this leg: a place, a stand of the plan, or straight on. */ look?: V3 | string
  say?: number; hour?: FilmStop['hour']; strike?: true
  /** The gong stands at this storey when the leg begins. */ gong?: Storey
  /** The ride: the gong leaves with the start of this leg and is at that storey at its end. */ ride?: Storey
}
interface Piece { from: V3; look?: V3 | string; hour?: FilmStop['hour']; gong?: Storey; legs: Leg[]; /** All its legs are so many times as long. */ k?: number }
/** x, z on a ring round the shaft, by its azimuth (0 north, 90 east). */
const at = (q: number, az: number): [number, number] => [q * Math.sin((az * Math.PI) / 180), -q * Math.cos((az * Math.PI) / 180)]
const on = (q: number, az: number, y: number): V3 => { const [x, z] = at(q, az); return [x, y, z] }
const work = (id: string, up = 0.3): V3 => { const s = P.SLOT_BY_ID[id]; if (!s) throw new Error(`no stand ${id}`); return [s.x, s.y + up, s.z] }

const PIECES: Piece[] = JSON.parse('[]')
const arrival = FILM_STOPS[FILM_STOPS.length - 1]
PIECES.push(
  // The bridge, the gate, the Copper Bell
  { from: arrival.p, look: [0, 12, 60], gong: 'fire', k: 0.95, legs: [
    { to: [0, 74], s: 9.6, look: [0, 9, 40] },
    { to: [0, 57], s: 6.8, look: [0, 5, 30], say: 3 },
    { to: [0, 42], s: 7, look: [0, 26, 0], say: 4 },
    { to: [0, 30], s: 5.5, look: [-13, 7, 33], say: 5 },
    { to: [-8, 32.4], s: 5.3, look: [-15, 3.5, 36] },
    { to: [-11.2, 34.2], s: 7, look: work('copper-9', 0.4), say: 6 },
  ] },
  // Thread, Iron, Bidri, Silver, Gold, and into the wall
  { from: [-20.2, EYE, -21.8], look: [-15, 4, -34], hour: 'gold', k: 0.8, legs: [
    { to: [-17.2, -28.4], s: 3.6, look: [-14, 4, -36] },
    { to: [-10.6, -31.4], s: 7.5, look: [-14.6, 3.2, -37], say: 7 },
    { to: [0, -28.6], s: 5, look: [10, 3, -32] },
    { to: [9.4, -32], s: 4.6, look: work('iron-1', 0.5), say: 8 },
    { to: [13.6, -32.7], s: 3.4, look: work('iron-1', 0.5) },
    { to: [17.4, -29.2], s: 4.6, look: work('iron-1', 0.5) },
    { to: [20.4, -20.8], s: 4, look: [29, 3, -16] },
    { to: [28.4, -17.8], s: 4.2, look: work('bidri-6', 0.4), say: 9 },
    { to: [32, -16.6], s: 3.6, look: work('bidri-6', 0.25) },
    { to: [31.8, -8], s: 4.6, look: [38, 4.5, -10] },
    { to: [28.8, 0], s: 4, look: [33, 3, 8] },
    { to: [32.4, 8], s: 4, look: work('silver-1', 0.2), say: 10 },
    { to: [28.6, 16.6], s: 5.5, look: work('silver-1', 0.2) },
    { to: [20.6, 20.6], s: 4, look: [16, 3, 32] },
    { to: [16.4, 30], s: 3.4, look: work('gold-1', 0.2), say: 11 },
    { to: [14.7, 32.6], s: 4, look: work('gold-1', 0.15) },
    { to: [12.4, 32.6], s: 4, look: work('gold-1', 0.15) },
  ] },
  // down inside the wall to the Fire, the great machines, and up again
  { from: on(23.9, 74, -5.32 + EYE), gong: 'fire', k: 0.8, legs: [
    { to: at(23.9, 30), s: 8.4, say: 12 },
    { to: [2.6, -23.75], s: 4 },
    { to: [0.1, -23.75], s: 1.9 },
    { to: [0, -22.2], s: 1.2 },
    // the Fire and the great machines
    { to: [0.6, -19.4], s: 2.2, look: [9, -6.5, -9], say: 13 },
    { to: [6, -13.2], s: 4.5, look: [13, -6.5, 0] },
    { to: [0, -17.2], s: 4.3, look: [-12, -7.6, -14.3], say: 14 },
    { to: at(14, 314), s: 4.8, look: [-16.2, -7.6, -9.4] },
    { to: at(13.6, 264), s: 6, look: [-18.6, -6.9, 3.3] },
    { to: at(14, 214), s: 5.4, look: [-12.6, -7.6, 14] },
    { to: [-1, 16.6], s: 4.4, look: [0, -5.6, 6] },
    { to: [0, 12.6], s: 2, look: [0, -5, 0] },
    // up to the Round
    { to: [0, 7.2], s: 2.8, look: [0, -5, -4], gong: 'fire' },
    { to: at(7.2, 325), s: 8.5, look: [0, 4, 0], ride: 'mouth' },
    { to: at(7.2, 356), s: 2.2, look: [0, 2.5, -20], gong: 'mouth' },
    { to: [0, -14.6], s: 3.8, look: [-6, 2.2, -22], say: 15 },
    { to: at(17, 308), s: 5.5, look: [-22, 2.4, -2] },
    { to: at(16.4, 260), s: 5.5, look: [0, 2.4, 0], say: 16 },
    { to: at(16.4, 202), s: 4.6, look: [0, 2.4, 0] },
    { to: [0, 12.8], s: 2.6, look: [0, 4, 0] },
    { to: [0, 7.2], s: 3, look: [0, 9, -4], strike: true, say: 17 },
    { to: at(7.2, 320), s: 8.3, look: [0, 30, -2], ride: 'house' },
    { to: at(7.2, 356), s: 2.6, look: [0, 9.8, -18], gong: 'house' },
    // the House
    { to: [0, -14.4], s: 3.4, look: [-8, 9.7, -14] },
    { to: [-5.4, -14.3], s: 3, look: [-14, 9.5, -8.5], say: 18 },
    { to: at(14.4, 292), s: 5, look: work('house-west-10', 0) },
    { to: at(14.4, 254), s: 5, look: [-17.5, 9.5, 5] },
    { to: [-4.8, 14.8], s: 4.2, look: work('house-west-16', 0) },
    { to: [-2, 15.6], s: 1.4, look: [0, 10.4, 6] },
    { to: [0, 15.6], s: 1, look: [0, 10.4, 0] },
    { to: [0, 7.2], s: 3, look: [0, 12, -4] },
    { to: at(7.2, 318), s: 7.4, look: [0, 22, 0], ride: 'market' },
    { to: at(7.2, 356), s: 2.6, look: [0, 16.8, -18], gong: 'market' },
    // the Market
    { to: [-0.4, -17.8], s: 3.9, look: [8, 16.8, -16] },
    { to: [3, -17.7], s: 1.4, look: [13, 16.8, -9], say: 19 },
    { to: [6.6, -15.8], s: 1.5, look: [13, 16.8, -9] },
    { to: at(14.8, 80), s: 6, look: [17.6, 16.6, 1] },
    { to: at(15, 112), s: 4, look: [12, 16.6, 13] },
  ] },
  // the Field
  { from: on(18.4, 34, F.field + EYE), look: work('field-east-24', 0.9), k: 0.92, legs: [
    { to: at(18.6, 56), s: 5.5, look: work('field-east-24', 0.9), say: 20 },
    { to: at(18.8, 84), s: 6.4, look: work('field-east-24', 0.9) },
  ] },
  // the Voice
  { from: on(15.6, 40, F.voice + EYE), look: [17, 32.4, -4], k: 0.88, legs: [
    { to: at(15.4, 74), s: 6, look: [19.4, 32, 4], say: 21 },
    { to: at(16.4, 112), s: 6, look: [13, 32.4, 14] },
  ] },
  // the Body
  { from: on(19, 116, F.body + EYE), look: work('body-east-18', 0), k: 0.88, legs: [
    { to: at(19, 106), s: 5.6, look: work('body-east-15', 0), say: 22 },
    { to: at(17.4, 72), s: 4.4, look: [13, 42.4, -14] },
    { to: at(18.2, 42), s: 3.4, look: [0, 42.4, -17.6] },
    { to: [5.4, -17.9], s: 3, look: [-6, 42.2, -17.6] },
    { to: [0, -17.6], s: 2, look: [-9, 42.4, -15.5] },
    { to: [-5.6, -16.8], s: 2.6, look: [-13, 42.4, -13.5] },
    { to: at(18, 302), s: 6, look: [-11, 42.6, -17], say: 23 },
  ] },
  // the Sky
  { from: [15.4, F.sky + EYE, -2.4], look: work('sky-east-11', 0.9), k: 0.88, legs: [
    { to: [16.4, 1.6], s: 4.6, look: work('sky-east-11', 0.9), say: 24 },
    { to: at(14.6, 122), s: 3.4, look: work('sky-east-11', 0.9) },
    { to: [6, 16.7], s: 4, look: [-6, 48.2, 16.6] },
    { to: [0, 16.8], s: 2, look: [-8, 48.4, 15] },
    { to: [-5.4, 16.2], s: 3, look: [-13, 47.4, 6] },
    { to: at(15.2, 248), s: 6, look: [-13, 46.8, -4], say: 25 },
  ] },
  // the Lamp
  { from: on(15.6, 60, F.lamp + EYE), look: [10, 57.8, -14], k: 0.88, legs: [
    { to: [5.4, -15.8], s: 7, look: work('lamp-east-13', 0.2), say: 26 },
    { to: [0, -16.6], s: 3.4, look: [-7, 57.8, -13] },
    { to: [-5.4, -15.8], s: 3.4, look: work('lamp-west-3', 0.2) },
    { to: at(14.5, 290), s: 7.4, look: work('lamp-west-4', 0.15), say: 27 },
  ] },
  // the last steps and the Crown
  { from: on(17.2, 145, 63.3 + EYE), hour: 'night', k: 0.85, legs: [
    { to: [3.4, 14.7], s: 6.5, say: 28 },
    { to: [0, 14.2], s: 2.6, look: [0, 66.6, 0] },
    { to: [0, 9.2], s: 3.4, look: [0, 67.2, 0], say: 29 },
    { to: at(8.6, 222), s: 7, look: [0, 69, 0] },
    { to: at(4.8, 200), s: 6, look: [0, 67.1, 0], say: 30 },
    { to: at(3.5, 184), s: 4.6, look: [0, 67.1, 0] },
  ] },
  // by night along the Lip, from the Carillon round the north to the Bazaar
  { from: on(61, 91, 15.4 + EYE), look: [62.6, 19.2, 1.2], legs: [
    { to: at(61, 86), s: 5, look: [62.6, 19.2, 1.2], say: 32 },
    { to: at(61.2, 82), s: 2, look: [62.6, 19, 1.2] },
    { to: at(61.6, 58), s: 6, look: on(120, 48, 24) },
    { to: at(61.6, 20), s: 5.6, look: on(120, 20, 24) },
    { to: at(61.6, 336), s: 7, look: on(140, 325, 45), say: 31 },
    { to: at(61.8, 296), s: 6.4, look: on(110, 290, 26) },
    { to: at(61.4, 280), s: 3.6, look: [-63.8, 16.9, 0.4], say: 33 },
    { to: at(61.2, 272), s: 3.4, look: [-64, 16.7, 0.2] },
  ] },
  // the Hold
  { from: [0, EYE, -33.4], look: [0, 6, -56], hour: 'day', legs: [
    { to: [0, -46], s: 6, look: [0, 7, -60], say: 34 },
    { to: [0, -53.2], s: 4, look: [0, 3.4, -59] },
    { to: [-8.4, -54.8], s: 4.5, look: [-13, 2.6, -56], say: 35 },
    { to: [-15, -53.6], s: 4, look: [-17, 2.2, -59] },
  ] },
  // and out once more
  { from: [6, 4, 124], look: [0, 22, 0], hour: 'gold', legs: [
    { fly: [22, 15, 152], s: 7, look: [0, 30, 0], say: 36 },
    { fly: [30, 26, 188], s: 5, look: [0, 32, 0], say: 37 },
  ] },
)

// ---- the way

const path = (a: V3, b: [number, number]): V3[] => { // on foot, round everything
  const goal = { x: b[0], y: P.groundY(b[0], b[1], a[1] + 0.8), z: b[1] }, way = r.way.find({ x: a[0], y: a[1], z: a[2] }, goal); if (!way?.whole) throw new Error(`no way from ${a.map((v) => v.toFixed(1))} to ${b.map((v) => v.toFixed(1))}`)
  return way.path.map((q) => [q.x, q.y, q.z] as V3)
}
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const blur = (v: V3[], sigma: number, ends = true): V3[] => v.map((_, i) => { let w = 0; const o: V3 = [0, 0, 0], m = ends ? Math.min(i, v.length - 1 - i, Math.ceil(sigma * 2.5)) : Math.ceil(sigma * 2.5); for (let k = -m; k <= m; k++) { const g = Math.exp(-(k * k) / (2 * sigma * sigma)), q = v[Math.max(0, Math.min(v.length - 1, i + k))]; w += g; for (let j = 0; j < 3; j++) o[j] += q[j] * g } return o.map((x) => x / w) as V3 })
const STEP = 0.1

export interface Made { stops: FilmStop[]; legs: { t: number; m: number; s: number }[] }
export function make(pieces: Piece[], t0: number): Made {
  const stops: FilmStop[] = [], told: Made['legs'] = []; let t = t0
  pieces.forEach((pc, n) => {
    if (n) t += 0.6; if (pc.k) for (const l of pc.legs) if (!l.ride) l.s = Math.round(l.s * pc.k * 10) / 10
    const start = t, places: V3[] = [], looks: V3[] = [], marks: { t: number; more: Partial<FilmStop> }[] = [], rides: [number, number, Storey, Storey][] = []; let plate: Storey | undefined = pc.gong; const from: V3 = [...pc.from]
    for (const l of pc.legs) if (l.gong && !plate) plate = l.gong
    let foot: V3 = [from[0], from[1] ? from[1] - EYE : P.groundY(from[0], from[2], 62.5), from[2]]
    marks.push({ t, more: { ...(n ? { cut: true as const } : {}), ...(pc.hour ? { hour: pc.hour } : {}) } })
    pc.legs.forEach((l) => {
      const more: Partial<FilmStop> = { ...(l.say !== undefined ? { say: FILM[l.say] } : {}), ...(l.hour ? { hour: l.hour } : {}), ...(l.strike ? { strike: true as const } : {}) }
      if (l.gong) { plate = l.gong; more.gong = l.gong }
      const riding = l.ride && plate ? ([t, t + l.s, plate, l.ride] as [number, number, Storey, Storey]) : null; if (l.ride) { more.gong = plate; rides.push(riding!) }
      const N = Math.max(1, Math.round(l.s / STEP)); let line: V3[]
      if (l.fly) line = [foot, [l.fly[0], l.fly[1] - EYE, l.fly[2]]]
      else if (Math.abs(foot[0]) < 0.7 && Math.abs(l.to![0]) < 0.7 && Math.abs(foot[2]) < 18 && Math.abs(l.to![1]) < 18 && Math.abs(foot[2] - l.to![1]) > 2 && foot[2] * l.to![1] > 0) line = [foot, [l.to![0], foot[1], l.to![1]]] // through the gate of the shaft
      else if (Math.hypot(foot[0], foot[2]) < 10 && Math.hypot(l.to![0], l.to![1]) < 10 && foot[1] < 60) { // on the plate, round its table
        const a0 = Math.atan2(foot[0], -foot[2]), a1 = Math.atan2(l.to![0], -l.to![1]), d = ((a1 - a0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI, q0 = Math.hypot(foot[0], foot[2]), q1 = Math.hypot(l.to![0], l.to![1])
        line = Array.from({ length: 41 }, (_, k) => { const a = a0 + (d * k) / 40, q = q0 + ((q1 - q0) * k) / 40; return [q * Math.sin(a), foot[1], -q * Math.cos(a)] as V3 })
      } else {
        const stand = Object.entries(F).find(([id, y]) => id === plate && Math.abs(y - foot[1]) < 0.5); if (stand) r.gong.set(stand[0])
        line = [foot, ...path(foot, l.to!)]
      }
      const cum = [0]; for (let k = 1; k < line.length; k++) cum.push(cum[k - 1] + Math.max(1e-6, dist(line[k - 1], line[k]))); const L = cum[cum.length - 1]
      told.push({ t: +t.toFixed(1), m: +L.toFixed(1), s: l.s })
      for (let k = 0; k < N; k++) { const d = (L * k) / N; let i = cum.findIndex((c) => c > d); if (i < 1) i = cum.length - 1; const u = (d - cum[i - 1]) / (cum[i] - cum[i - 1]); places.push([0, 1, 2].map((q) => line[i - 1][q] + (line[i][q] - line[i - 1][q]) * u) as V3); looks.push(l.look ? ((typeof l.look === 'string' ? work(l.look) : l.look) as V3) : [NaN, 0, 0]) }
      if (Object.keys(more).length) marks.push({ t, more })
      foot = [...line[line.length - 1]]; if (l.ride) { foot[1] = F[l.ride]; plate = l.ride; marks.push({ t: t + l.s, more: { gong: l.ride } }) }
      t += l.s
    })
    places.push([...foot]); looks.push(looks[looks.length - 1])
    // heights on a ride are the plate's own; the eye is counted from it, so the ride is taken out here and put back below
    const own = new Map<number, Partial<FilmStop>>(), T = (k: number) => start + k * STEP
    const up = (time: number) => rides.reduce((h, [a, b, x, y]) => h + (time <= a ? 0 : time >= b - 1e-6 ? F[y] - F[x] : plateAt([{ t: a, p: [0, 0, 0], l: [0, 0, 0], gong: x }, { t: b, p: [0, 0, 0], l: [0, 0, 0], gong: y }], time) - F[x]), 0), done = (time: number) => rides.reduce((h, [, b, x, y]) => h + (time >= b - 1e-6 ? F[y] - F[x] : 0), 0)
    const soft = blur(blur(places.map((q, k) => [q[0], q[1] - done(T(k)), q[2]] as V3), 9), 7)
    // out of the reach of walls and stands, and soft again
    for (let turn = 0; turn < 60; turn++) {
      const h = soft.map((_, k) => up(T(k)) + EYE); let moved = 0
      if (turn) blur(soft, 2.2).forEach((q, k) => { if (k && k < soft.length - 1) soft[k] = q })
      soft.forEach((q, k) => {
        if (Math.hypot(q[0], q[2]) < 10.4 && Math.abs(q[0]) > 0.8) return; const y = q[1] + h[k], hit = r.c.bvh.closestPointToPoint(new THREE.Vector3(q[0], y, q[2]), undefined, 0, 0.6)
        if (hit && hit.distance < 0.55 && Math.abs(hit.point.y - y) < 0.4) { const a = q[0] - hit.point.x, b = q[2] - hit.point.z, m = Math.hypot(a, b) || 1, d = 0.55 - hit.distance; q[0] += (a / m) * d; q[2] += (b / m) * d; moved++ }
        for (const o of r.c.posts) if (y > o.y0 - 0.3 && y < o.y1 + 0.3) { const a = q[0] - o.x, b = q[2] - o.z, m = Math.hypot(a, b) || 1, d = o.r + 0.2 - m; if (d > 0) { q[0] += (a / m) * d; q[2] += (b / m) * d; moved++ } }
      }); if (!moved) break
    }
    const eye = soft.map((q, k) => [q[0], q[1] + EYE + up(T(k)), q[2]] as V3)
    if (pc.look && typeof pc.look !== 'string') for (let k = 0; k < 4; k++) looks[k] = pc.look
    const dir = blur(looks.map((q, k) => { const p = eye[k], g = Number.isNaN(q[0]) ? eye[Math.min(eye.length - 1, k + 26)] : q; let v: V3 = [g[0] - p[0], g[1] - p[1], g[2] - p[2]]; if (Number.isNaN(q[0]) && Math.hypot(v[0], v[2]) < 1) { const b = eye[Math.max(0, k - 12)]; v = [p[0] - b[0], p[1] - b[1], p[2] - b[2]] } const m = Math.hypot(...v) || 1; return [v[0] / m, v[1] / m, v[2] / m] as V3 }), 13, false)
    for (const m of marks) { const k = Math.min(eye.length - 1, Math.round((m.t - start) / STEP)); own.set(k, { ...own.get(k), ...m.more }) }
    const keys = new Set<number>([0, eye.length - 1, ...own.keys()]); for (const [a, b] of rides) { keys.add(Math.round((a - start) / STEP)); keys.add(Math.round((b - start) / STEP)) }
    const put = (k: number): FilmStop => { const m = Math.hypot(...dir[k]) || 1, p = eye[k].map((v) => +v.toFixed(2)) as V3; return { t: +T(k).toFixed(1), p, l: dir[k].map((v, j) => +(eye[k][j] + (v / m) * 10).toFixed(2)) as V3, ...own.get(k) } }
    const list = () => [...keys].sort((a, b) => a - b).map(put)
    for (let round = 0; round < 400; round++) { // a stop more wherever the curve leaves the line
      const l = list(), ks = [...keys].sort((a, b) => a - b); let worst = 0, where = -1
      for (let k = 0; k < eye.length; k++) { const v = filmAt(l, T(k)), e = Math.hypot(v.p[0] - eye[k][0], v.p[1] - eye[k][1], v.p[2] - eye[k][2]), q = put(k).l, turn = Math.hypot(v.l[0] - q[0], v.l[1] - q[1], v.l[2] - q[2]), bad = Math.max(e / 0.24, turn / 2); if (bad > worst && ks.every((j) => Math.abs(j - k) >= 6)) { worst = bad; where = k } }
      if (worst <= 1 || where < 0) break; keys.add(where)
    }
    stops.push(...list())
  })
  return { stops, legs: told }
}

const made = make(PIECES, arrival.t), stops = [...FILM_STOPS.slice(0, -1).map((s, i) => (i ? s : { ...s, hour: 'day' as const })), ...made.stops.map((s, i) => (i ? s : { ...arrival, ...s, p: arrival.p }))]
if (process.argv.includes('-v')) for (const l of made.legs) console.log(`${l.t} s  ${l.m} m in ${l.s} s  ${(l.m / l.s).toFixed(1)} m/s`)
fs.writeFileSync(process.argv[2] && !process.argv[2].startsWith('-') ? process.argv[2] : 'src/metal/content/tour.json', `[\n${stops.map((s) => JSON.stringify(s)).join(',\n')}\n]\n`)
const said = stops.filter((s) => s.say); said.forEach((s, i) => { const need = (s.say!.split(/\s+/).length / 2.4) * 1.5, has = (said[i + 1]?.t ?? stops[stops.length - 1].t) - s.t; if (has < need) console.log(`${s.t} s: “${s.say}” has ${has.toFixed(1)} s and should have ${need.toFixed(1)}`) })
const near = nearOn(stops).filter((n) => n.distance < 0.3 && !/leaves between .*(lip|start|chain|gate|causeway|landing|span)/.test(n.what) && !(n.what.startsWith('the leaves') && +/only ([\d.]+)/.exec(n.what)![1] >= 1)); for (const n of near) console.log(`${n.t.toFixed(1)} s\t${n.distance.toFixed(2)} m\t${n.p.join(', ')}\t${n.what}`)
console.log(`${stops.length} stops, ${stops[stops.length - 1].t} s, ${stops.filter((s) => s.cut).length} cuts, ${near.length} places too near`)
