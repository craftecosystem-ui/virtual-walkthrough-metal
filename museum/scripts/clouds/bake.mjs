/** node scripts/clouds/bake.mjs <out> [fair or storm]   the picture of the far clouds: clouds.<sum>.ktx2 for museum/public/world, and clouds.png to look at. Any machine, no graphics chip needed; about ten minutes. */
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { join, ldr, put } from '../rooms/kit.mjs'
import { open } from './page.mjs'
const [out = 'out', kind = 'fair'] = process.argv.slice(2), W = 8192, H = 820, S = 256, name_ = kind === 'fair' ? 'clouds' : 'storm', t0 = Date.now(), say = (t) => console.log(`${Math.round((Date.now() - t0) / 1000)} s ${t}`); fs.mkdirSync(out, { recursive: true })
const { b, p, state } = await open('scripts/clouds/bake.ts'), all = Buffer.alloc(W * H * 4)
try { await p.evaluate((kind_) => window.begin(kind_), kind); say('volumes'); for (let x = 0; x < W; x += S) { const s = Buffer.from(await p.evaluate((x, w) => window.strip(x, w), x, S), 'base64'); for (let y = 0; y < H; y++) s.copy(all, (y * W + x) * 4, y * S * 4, (y + 1) * S * 4) } say('crossed') } finally { await b.close().catch(() => {}) }
const levels = []; let w = W, h = H, px = all
for (;;) {
  levels.push([await ldr(new Uint8Array(px), w, h, false, 2) /* a copy: the packers take it away */]); if (w === 1 && h === 1) break; const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), to = Buffer.alloc(nw * nh * 4) /* once round: the last column has the first beside it, and the light goes with its share */
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let c = 0; c < 4; c++) { let s = 0; for (const j of [0, 1]) for (const i of [0, 1]) { const q = px[(Math.min(h - 1, y * 2 + j) * w + ((x * 2 + i) % w)) * 4 + c]; s += c === 3 ? q : q * q } to[(y * nw + x) * 4 + c] = Math.round(c === 3 ? s / 4 : Math.sqrt(s / 4)) } px = to; w = nw; h = nh
}
const file = join(levels, W, H), name = put(out, name_, 'ktx2', file); say(`${name} ${(file.length / 1e6).toFixed(2)} MB`)
for (const [k, n] of [[0, 'gold'], [1, 'day'], [2, 'moon'], [3, 'thick']]) await sharp(all, { raw: { width: W, height: H, channels: 4 } }).extractChannel(k).flip().resize(4096).png().toFile(path.join(out, `${name_}-${n}.png`)); process.exitCode = state.wrong ? 1 : 0
