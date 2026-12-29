/** node scripts/clouds/probe.mjs <sky.ktx2> <far clouds.ktx2> <storm.ktx2> <out> <tier> [names]   the sky alone, with the clouds and without them */
import fs from 'node:fs'
import path from 'node:path'
import { open } from './page.mjs'
import { VIEWS } from './views.mjs'
const [ktx, far, storm, out, tier = 'low', only = ''] = process.argv.slice(2), W = Number(process.env.WIDE ?? 1280), H = Math.round((W * 9) / 16); fs.mkdirSync(out, { recursive: true })
const { b, p, state } = await open('scripts/clouds/probe.ts', { w: W, h: H, files: { '/sky.ktx2': ktx, '/far.ktx2': far, '/storm.ktx2': storm } })
try {
  console.log(await p.evaluate((t, w, h) => window.ready(t, w, h, 4), tier, W, H))
  for (const [name, v] of Object.entries(VIEWS)) for (const [hour, wet] of [['gold', ''], ['day', ''], ['night', ''], ['gold', 'storm'], ['day', 'flash']]) for (const on of [true, false]) {
    const id = `${name}-${hour}${wet && `-${wet}`}`; if (only && !only.split(',').some((q) => id.startsWith(q))) continue; const t = Date.now(), s = await p.evaluate((q) => window.shot(q), { ...v, hour, wet, on, expo: 1.5, time: 0 }); fs.writeFileSync(path.join(out, `${id}-${on ? 'now' : 'before'}.png`), Buffer.from(s.split(',')[1], 'base64')); console.log(id, on, Date.now() - t, 'ms')
  }
} finally { await b.close().catch(() => {}) } process.exitCode = state.wrong ? 1 : 0
