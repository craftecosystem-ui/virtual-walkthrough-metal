import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { back, join, ldr } from '../../../../virtual-walkthrough-metal/scripts/rooms/kit.mjs'
import { colourLevels, reliefLevels } from '../../../../virtual-walkthrough-metal/scripts/rooms/skins.mjs'
const sharp = createRequire(path.join(process.cwd(), 'package.json'))('sharp'), here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, '../shapes/packed'), name = process.argv[2]
const dir = path.join(here, '../trial/skins', name), q = JSON.parse(fs.readFileSync(path.join(dir, 'skin.json'), 'utf8')), at = (v) => (typeof v === 'string' ? path.join(dir, v) : v)
fs.mkdirSync(out, { recursive: true })
const press = async (what, levels, srgb) => {
  const file = join(await Promise.all(levels.map(async (l) => [await ldr(l.data, l.w, l.h, srgb, 2)])), levels[0].w, levels[0].h); fs.writeFileSync(path.join(out, `${name}-${what}.ktx2`), file)
  for (let k = 0; k < levels.length; k++) { const b = await back(file, k); let off = 0; for (let i = 0; i < b.w * b.h; i++) off += Math.abs(b.data[i * 4 + 1] - levels[k].data[i * 4 + 1])
    await sharp(Buffer.from(b.data.buffer, b.data.byteOffset, b.w * b.h * 4), { raw: { width: b.w, height: b.h, channels: 4 } }).removeAlpha().flip().png().toFile(path.join(out, `${name}-${what}-${k}.png`)); if (k < 9) console.log(what, 'step', k, b.w, 'x', b.h, 'off', (off / b.w / b.h).toFixed(2), 'of 255') }
  console.log(`${name}-${what}.ktx2`, (file.length / 1048576).toFixed(2), 'MB')
}
await press('colour', await colourLevels(at(q.colour)), true)
await press('normal', (await reliefLevels({ normal: at(q.normal), rough: at(q.rough), metal: at(q.metal), normalScale: q.normalScale })).normals, false)
process.exit(0)
