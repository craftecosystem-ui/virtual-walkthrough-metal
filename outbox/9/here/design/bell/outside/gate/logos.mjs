import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const museum = new URL('../../../../virtual-walkthrough-metal/', import.meta.url), sharp = createRequire(new URL('package.json', museum))('sharp')
const svg = readFileSync(new URL('public/brand/iit-kharagpur.svg', museum))
await sharp(svg, { density: 72 * 8 }).resize({ height: 2400 }).png().toFile(fileURLToPath(new URL('iit.png', import.meta.url)))
