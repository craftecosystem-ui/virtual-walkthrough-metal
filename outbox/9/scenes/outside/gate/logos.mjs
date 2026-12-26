import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
// node logos.mjs <folder with the two logos>/
const sharp = createRequire(import.meta.url)('sharp')
const from = process.argv[2], to = fileURLToPath(new URL('./', import.meta.url))
const svg = readFileSync(from + 'iit-kharagpur.svg')
const m = await sharp(svg).metadata()
console.log('iit', m.width, m.height, svg.toString('utf8').slice(0, 400))
await sharp(svg, { density: 72 * 8 }).resize({ height: 2400 }).png().toFile(to + 'iit.png')
const d = await sharp(from + 'dc-handicrafts.png').metadata()
console.log('dc', d.width, d.height, d.channels, d.hasAlpha)
const a = await sharp(to + 'iit.png').metadata()
console.log('iit png', a.width, a.height, a.channels)
for (const [n, f] of [['iit', to + 'iit.png'], ['dc', from + 'dc-handicrafts.png']]) await sharp(f).resize({ height: 480 }).flatten({ background: '#777777' }).png().toFile(to + n + '-look.png')
