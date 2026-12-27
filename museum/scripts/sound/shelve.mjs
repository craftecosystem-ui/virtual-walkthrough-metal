import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
const [from, wav, add] = process.argv.slice(2), to = 'public/sound'
if (!from || !wav) { console.error('node scripts/sound/shelve.mjs <mp3 folder> <wav folder with index.json> [add]'); process.exit(1) }
const index = JSON.parse(fs.readFileSync(path.join(wav, 'index.json'), 'utf8'))
const old = add ? JSON.parse(fs.readFileSync(path.join(to, 'index.json'), 'utf8')) : {}
if (!add) fs.rmSync(to, { recursive: true, force: true })
fs.mkdirSync(to, { recursive: true }); let size = 0
for (const name of Object.keys(index)) { const b = fs.readFileSync(path.join(from, `${name}.mp3`)); size += b.length; index[name].v = createHash('sha1').update(b).digest('hex').slice(0, 8); fs.writeFileSync(path.join(to, `${name}.mp3`), b) }
fs.writeFileSync(path.join(to, 'index.json'), JSON.stringify({ ...old, ...index }) + '\n')
console.log(`${Object.keys(index).length} sounds, ${Math.round(size / 1024)} KB`)
