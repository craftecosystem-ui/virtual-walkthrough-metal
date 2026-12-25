import fs from 'node:fs'
import * as P from './plan.mjs'
const round = (q) => (Array.isArray(q) ? q.map(round) : typeof q === 'number' ? Math.round(q * 1e4) / 1e4 : q && typeof q === 'object' ? Object.fromEntries(Object.entries(q).filter(([, v]) => typeof v !== 'function').map(([k, v]) => [k, round(v)])) : q)
const ys = (a, b, n) => [...Array(n + 1)].map((_, i) => a + ((b - a) * i) / n)
const legs = P.ORDER.slice(0, -1).flatMap((from) => ['west', 'east'].map((side) => ({ from, to: P.ORDER[P.ORDER.indexOf(from) + 1], side, wide: P.WIDE, line: ys(0, 1, 180).map(P.leg(from, side)).map((q) => [q.az, q.y, q.r]) })))
const data = { eye: P.EYE, floors: P.FLOORS, order: P.ORDER, lay: P.LAY, post: P.POST, shaft: P.SHAFT, gong: P.GONG, lip: P.LIP, shell: P.SHELL, gate: P.GATE, chain: P.CHAIN, start: P.START, cymbals: P.CYMBALS, sphere: P.SPHERE, orbits: P.ORBITS, rings: P.RINGS, profile: ys(13.2, 69.6, 188).map((y) => [y, P.outside(y)]), lampRoof: ys(11.3, 22.6, 60).map((r) => [r, P.LAMP_ROOF(r)]),
  bells: P.BELLS.map((b) => ({ id: b.id, name: b.name, craft: b.craft, az: b.az, centre: b.c, lip: P.BELL.lip, high: b.high, wall: b.wall, floor: b.floor, out: b.out, radius: ys(0, 1, 100).map((t) => [P.BELL.lip + t * b.high, P.bellRadius(b, P.BELL.lip + t * b.high + 1e-9)]) })),
  voids: P.FLAT.voids.map(({ flat, ...v }) => v), doors: P.FLAT.doors, links: P.FLAT.links, stands: P.FLAT.stands, play: P.PLAY, stalls: P.STALLS, routes: P.ROUTES, legs, stairs: P.STAIRS.map((q) => ({ side: q.side, wide: q.wide, line: ys(0, 1, 120).map(q.line).map((a) => [a.az, a.y, a.r]) })) }
fs.writeFileSync(new URL('./plan.json', import.meta.url), JSON.stringify(round(data)))
console.log('plan.json', (fs.statSync(new URL('./plan.json', import.meta.url)).size / 1e6).toFixed(2), 'MB')
