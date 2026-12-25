import assert from 'node:assert/strict'
import test from 'node:test'
import { FIRST, FLOORS, GONG } from '../../src/metal/world/plan'
import { robot } from './metal-robot'

const r = robot(FIRST)
function lost(tall: number, seeds: number): string[] {
  const bad: string[] = []; r.gong.tall = tall
  for (let seed = 1; seed <= seeds; seed++) for (const [from, to] of [['mouth', 'lamp'], ['lamp', 'mouth']] as const) {
    let s = seed * 7919; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; r.gong.set(from); r.b.place(0, r.gong.y, seed % 2 ? 7.4 : -7.4); r.b.lost = r.b.fell = 0; let a = R() * 6.28, hop = false
    r.gong.send(to); let t = 0, done = false
    for (; t < 45 && !done; t += 1 / 60) {
      if (R() < 0.02) a = R() < 0.5 ? (R() < 0.5 ? 0 : Math.PI) + (R() - 0.5) * 0.4 : R() * 6.28
      hop = R() < 0.1 ? !hop : hop; r.tick({ x: Math.sin(a), z: Math.cos(a), run: true, jump: hop }, 1 / 60)
      const p = r.b.p, q = Math.hypot(p.x, p.z), rides = r.gong.state === 'moving' || r.gong.state === 'hush'
      if (rides && r.gong.aboard(p) && q < GONG.table) { bad.push(`${from} ${seed}: in the table`); break }
      if (rides && q > GONG.walkTo && q < 10.75) { bad.push(`${from} ${seed}: past the rail at ${p.y.toFixed(1)}, gong at ${r.gong.y.toFixed(1)}`); break }
      if (r.b.lost || r.b.fell || p.y < Math.min(r.gong.y, FLOORS[from]) - 0.3) { bad.push(`${from} ${seed}: fell`); break }
      done = r.gong.still
    }
  }
  return bad
}
test('forty rides, running and jumping all the way: nobody passes the rail, nobody falls', () => { assert.deepEqual(lost(4, 20), []) })
test('broken: a rail one can jump over is found out', () => { const b = lost(1.3, 20); console.log(b.slice(0, 3).join(' | ')); assert.ok(b.length > 0) })
