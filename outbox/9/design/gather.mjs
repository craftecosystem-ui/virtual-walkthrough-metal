/**
 * Brings the drawings that lie all over the repository together for docs/DRAWINGS.md: the side views of the halls and the first design as pictures GitHub shows (under 1 MB each), and the plates of the visitor's map on one sheet.
 * From any folder whose packages hold sharp: node <here>/gather.mjs. It draws nothing anew; redraw a hall with the script beside its SVG first.
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../..'), TO = path.join(ROOT, 'docs/architecture'), sharp = (await import(pathToFileURL(createRequire(path.join(process.cwd(), 'package.json')).resolve('sharp')).href)).default
const png = async (from, to, width) => { const src = path.join(ROOT, from); let s = sharp(src, { limitInputPixels: false, unlimited: true }); if (from.endsWith('.svg')) { const m = await s.metadata(); s = sharp(src, { density: Math.min(2400, Math.max(1, ((m.density ?? 72) * width) / m.width)), limitInputPixels: false, unlimited: true }) } await s.resize({ width }).flatten({ background: '#ffffff' }).png({ palette: true, quality: 90, effort: 8 }).toFile(path.join(TO, to)); console.log(to, (fs.statSync(path.join(TO, to)).size / 1e6).toFixed(2), 'MB') }
const jpg = async (from, to, width) => { const i = await sharp(path.join(ROOT, from)).resize({ width }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(TO, to)); console.log(to, (i.size / 1e6).toFixed(2), 'MB') }
fs.mkdirSync(path.join(TO, 'first'), { recursive: true })
const ROOMS = 'outbox/9/scenes/rooms'
for (const id of ['brass', 'copper', 'gold', 'iron']) await png(`${ROOMS}/${id}/elevation.svg`, `hall-${id}.png`, 1800)
for (const [id, file] of [['silver', 'outbox/9/rooms/silver/elevation.svg'], ['sky', `${ROOMS}/sky/sky-walls.svg`], ['body', `${ROOMS}/body/body-walls.svg`], ['voice', `${ROOMS}/voice/voice-walls.svg`]]) await png(file, `first/hall-${id}.png`, 1800)
for (const id of ['section', 'level-lowest', 'rings', 'crown', 'ring-voice']) await jpg(`outbox/9/design/${id}.png`, `first/${id}.jpg`, 1600)

/* The ten plates as the museum serves them, on one sheet. */
const PLATES = [['crown', 'The Dancer'], ['lamp', '7  Lamp'], ['sky', '6  Sky'], ['body', '5  Body'], ['voice', '4  Voice'], ['field', '3  Field'], ['market', '2  Market'], ['house', '1  House'], ['mouth', 'The Round'], ['fire', 'The Fire']], cell = 460, gap = 36, top = 150, foot = 60, across = 5, w = across * cell + (across + 1) * gap, h = top + 2 * (cell + foot) + gap, tiles = []
for (const [i, [id]] of PLATES.entries()) { const svg = fs.readFileSync(path.join(ROOT, 'museum/public/map', `${id}.svg`)), m = await sharp(svg).metadata(); tiles.push({ input: await sharp(svg, { density: (72 * cell) / m.width }).resize({ width: cell, height: cell, fit: 'contain', background: '#00000000' }).png().toBuffer(), left: gap + (i % across) * (cell + gap), top: top + Math.floor(i / across) * (cell + foot) }) }
const letters = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="'Palatino Linotype','Book Antiqua',Palatino,Georgia,serif" fill="#f3e3c3"><rect width="100%" height="100%" fill="#1d1512"/><text x="${gap}" y="74" font-size="46" letter-spacing="5">THE MAP IN THE VISITOR’S HAND</text><text x="${gap}" y="114" font-size="24" fill="#d9c49c">Ten plates, one for each floor, as the museum shows them. North is up.</text>${PLATES.map(([, name], i) => `<text x="${gap + (i % across) * (cell + gap) + cell / 2}" y="${top + Math.floor(i / across) * (cell + foot) + cell + 34}" font-size="28" text-anchor="middle">${name}</text>`).join('')}</svg>`
await sharp(Buffer.from(letters)).composite(tiles).png({ palette: true, quality: 90, effort: 8 }).toFile(path.join(TO, 'map-plates.png')); console.log('map-plates.png', (fs.statSync(path.join(TO, 'map-plates.png')).size / 1e6).toFixed(2), 'MB')
