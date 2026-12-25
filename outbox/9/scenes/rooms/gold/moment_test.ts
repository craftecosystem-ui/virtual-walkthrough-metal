import { Moment, MOMENT, swingAt } from './moment.ts'
const ok = (a: boolean, t: string) => { if (!a) { console.error('WRONG ' + t); process.exitCode = 1 } else console.log('holds: ' + t) }
const run = (m: Moment, s: number, x = 2.5, pace = 0, calm = false, dt = 1 / 60) => { const out: { t: number; tone: number; strength: number; glow: number }[] = []; for (let i = 0; i < s / dt; i++) { const q = m.step(x, 0, pace, dt, calm); if (q) out.push({ t: q.time, tone: q.tone, strength: q.strength, glow: q.glow }) } return out }
let m = new Moment()
ok(run(m, MOMENT.breaths - 0.1).length === 0 && !m.awake, 'nothing is given out before three breaths')
let o = run(m, 40)
ok(Math.abs(o.length / 60 - MOMENT.length) < 0.1, `it lasts ${(o.length / 60).toFixed(1)} s and ends by itself`)
ok(o.at(-1)!.tone === 0 && o.at(-1)!.t === -1, 'the last word puts everything to rest')
ok(run(m, 60).length === 0, 'it does not start again while one stays')
run(m, 1, 2.5, 1.2); ok(run(m, 20).length > 0, 'after a few steps and a new stillness it comes again')
m = new Moment(); run(m, 16); o = run(m, 3, 2.5, 1.2)
ok(o.length / 60 < MOMENT.fade + 0.1 && Math.max(...o.slice(1).map((q, i) => Math.abs(q.tone - o[i].tone))) < 0.002, 'walking off lets it die away within two seconds, without a jump')
ok(run(new Moment(), 40, 5).length === 0 && run(new Moment(), 40, 1).length === 0, 'only between the dais and the groups')
o = run(new Moment(), 40, 2.5, 0, true)
ok(o.every((q) => q.strength === 0) && Math.max(...o.map((q) => q.glow)) > 0.1, 'reduced motion: no swing, no glint, only the tone and a slow brightening')
ok(Math.max(...o.slice(1).map((q, i) => Math.abs(q.glow - o[i].glow))) < 0.0008, 'the brightening is slow')
const drops = Array.from({ length: 192 }, (_, i) => i / 192), moved = drops.filter((d) => Array.from({ length: 210 }, (_, i) => swingAt(i / 10, d)).some((v) => v > 0.5)).length
ok(moved === 192, 'all 192 drops have their turn'); ok(drops.every((d) => swingAt(MOMENT.length, d) < 0.01), 'and all hang still at the end')
