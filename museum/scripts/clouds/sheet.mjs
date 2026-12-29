/** node sheet.mjs <folder> <out.jpg> <width of one>   before left, now right */
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
const [dir, out, w = '900'] = process.argv.slice(2), W = +w, H = Math.round((W * 9) / 16), ids = fs.readdirSync(dir).filter((f) => f.endsWith('-now.png')).map((f) => f.slice(0, -8)), parts = []
for (const [i, id] of ids.entries()) for (const [k, s] of ['before', 'now'].entries()) parts.push({ input: await sharp(path.join(dir, `${id}-${s}.png`)).resize(W, H).toBuffer(), left: k * W, top: i * H }); console.log(ids.join(' '))
await sharp({ create: { width: 2 * W, height: H * ids.length, channels: 3, background: '#000' } }).composite(parts).jpeg({ quality: 88 }).toFile(out)
