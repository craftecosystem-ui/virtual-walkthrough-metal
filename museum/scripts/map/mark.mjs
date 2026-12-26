import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { drawMark, ground, REACH } from '../../src/metal/ui/markShape.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), to = (name) => path.join(root, 'public', name)
const PLAN = JSON.parse(fs.readFileSync(path.join(root, 'src/metal/world/drawn.json'), 'utf8'))
const svg = (half, defs, body, head = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-half} ${-half} ${2 * half} ${2 * half}">${head}<defs>${defs}</defs>${body}</svg>\n`

const large = drawMark(PLAN, 'large'), middle = drawMark(PLAN, 'middle', 'm'), small = drawMark(PLAN, 'small', 's'), tile = ground(92, 0.28), full = ground(116, 0.28)
fs.writeFileSync(to('brand/mark.svg'), svg(REACH.large, large.defs, large.body))
fs.writeFileSync(to('favicon.svg'), svg(92, tile.defs + small.defs + middle.defs, `${tile.body}<g class="s" transform="scale(${(92 / REACH.small).toFixed(3)})">${small.body}</g><g class="m">${middle.body}</g>`, '<style>.m{display:none}@media(min-width:25px){.s{display:none}.m{display:inline}}</style>'))
await sharp(Buffer.from(svg(116, full.defs + large.defs, full.body + large.body)), { density: 300 }).resize(512, 512).png({ compressionLevel: 9 }).toFile(to('brand/icon-512.png'))
for (const name of ['favicon.svg', 'brand/mark.svg', 'brand/icon-512.png']) console.log(name.padEnd(20), (fs.statSync(to(name)).size / 1024).toFixed(1), 'kB')
