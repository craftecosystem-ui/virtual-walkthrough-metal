import { mkdirSync, writeFileSync } from 'node:fs'
import { CARILLON, partialsOf, strike } from '../src/carillon.ts'
import { blow, blowsBetween, furnace } from '../src/fire.ts'
import { windAt } from '../src/lip.ts'
import { step, VARIANTS, type Ground } from '../src/steps.ts'
import { RATE } from '../src/tone.ts'
import { falls, level, top } from '../tests/measure.ts'

const to = process.argv[2]; if (!to) throw new Error('listen.ts <folder>'); mkdirSync(to, { recursive: true })
const db = (v: number) => (20 * Math.log10(v + 1e-9)).toFixed(1), rows: string[] = ['| file | seconds | peak dB | mean dB | falls by 20 dB in s |', '|---|---|---|---|---|']
function save(name: string, b: Float32Array) {
  const h = Buffer.alloc(44 + b.length * 2); h.write('RIFF', 0); h.writeUInt32LE(36 + b.length * 2, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(b.length * 2, 40)
  b.forEach((v, i) => h.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); writeFileSync(`${to}/${name}.wav`, h); rows.push(`| ${name} | ${(b.length / RATE).toFixed(1)} | ${db(top(b))} | ${db(level(b))} | ${falls(b, RATE).toFixed(2)} |`)
}
const lay = (seconds: number, l: { at: number; b: Float32Array; gain: number }[]) => { const o = new Float32Array(Math.ceil(seconds * RATE)); for (const { at, b, gain } of l) { const f = Math.round(at * RATE); for (let i = 0; i < b.length && f + i < o.length; i++) o[f + i] += b[i] * gain } return o }

const t0 = performance.now(), bells = CARILLON.map((b) => strike(b)), each = (performance.now() - t0) / bells.length
save('carillon-low', bells[0]); save('carillon-middle', bells[7]); save('carillon-high', bells[14]); save('carillon-scale', lay(24, bells.map((b, i) => ({ at: 0.2 + i * 1.05, b, gain: 0.45 }))))
for (const g of ['copper', 'bronze', 'brass', 'iron', 'bidri', 'silver', 'gold', 'loam', 'chain', 'gong'] as Ground[]) save(`steps-${g}`, lay(5.2, Array.from({ length: 8 }, (_, i) => ({ at: 0.1 + i * 0.58, b: step(g, 'shoe', i % VARIANTS), gain: 0.8 }))))
save('steps-bare', lay(5.2, Array.from({ length: 8 }, (_, i) => ({ at: 0.1 + i * 0.62, b: step('bronze', 'bare', i % VARIANTS), gain: 0.8 }))))
save('fire-30s', lay(30, [{ at: 0, b: furnace(30), gain: 0.3 }, ...blowsBetween(0, 30).map((x, i) => ({ at: x.at, b: blow(x.who, i % 6, x.hard), gain: 0.55 }))]))
save('wind-at-the-lip', windAt(30, 20)); writeFileSync(`${to}/numbers.md`, rows.join('\n') + '\n'); console.log(rows.join('\n')); console.log(`carillon: ${each.toFixed(0)} ms for one bell, ${(bells.reduce((s, b) => s + b.length * 4, 0) / 1e6).toFixed(1)} MB in all, ${partialsOf(CARILLON[0]).length} tones each`)
