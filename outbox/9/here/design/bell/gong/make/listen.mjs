import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const [, , copy, out] = process.argv, { NAMES, RATE, sing, stroke } = await import(pathToFileURL(`${copy}/src/metal/sound/gongTones.ts`)), sung = Object.fromEntries(NAMES.map((v) => [v, sing(v)]))
for (const [name, hard, place] of [['soft', .15, 0], ['firm', .7, 0], ['hard', 1, 0], ['beside', .7, .5]]) {
  const d = stroke({ hard, place, side: 1 }, sung), b = Buffer.alloc(44 + d.length * 2); b.write('RIFF'); b.writeUInt32LE(36 + d.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(d.length * 2, 40)
  d.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * .42)) * 32767), 44 + i * 2)); writeFileSync(`${out}/${name}.wav`, b)
}
