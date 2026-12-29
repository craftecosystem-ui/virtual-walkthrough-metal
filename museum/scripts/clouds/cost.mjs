/** node scripts/clouds/cost.mjs <sky.ktx2>   what the clouds cost on this machine's graphics card: the sky alone, over a whole screen of 1920 by 1080, with them and without. No museum, no server; about two minutes. */
import fs from 'node:fs'
import { open } from './page.mjs'
import { VIEWS } from './views.mjs'
const there = (k) => `public/world/${fs.readdirSync('public/world').find((f) => f.startsWith(`${k}.`) && f.endsWith('.ktx2'))}`, W = 1920, H = 1080
for (const [tier, dpr, samples] of [['low', 1, 4], ['medium', 1.25, 4], ['high', 2, 4]]) {
  const { b, p, state } = await open('scripts/clouds/probe.ts', { w: W, h: H, chip: !process.env.SLOW, files: { '/sky.ktx2': process.argv[2], '/far.ktx2': there('clouds'), '/storm.ktx2': there('storm') } })
  try {
    await p.evaluate((t, w, h, s) => window.ready(t, w, h, s), tier, Math.round(W * dpr), Math.round(H * dpr), samples); if (tier === 'low') console.log(await p.evaluate(() => window.chip()))
    for (const name of ['link', 'crown', 'down', 'rise']) for (const hour of ['gold', 'night']) {
      const rounds = []; for (let k = 0; k < 5; k++) { const r = {}; for (const on of [k % 2 === 0, k % 2 !== 0]) r[on] = await p.evaluate((q, n) => window.cost(q, n), { ...VIEWS[name], hour, on }, process.env.SLOW ? 1 : 80); rounds.push(r) }
      const mid = (f) => rounds.map(f).sort((a, b) => a - b)[2]; console.log(`${tier.padEnd(6)} ${name.padEnd(6)} ${hour.padEnd(5)} without ${mid((r) => r.false).toFixed(2)} ms, with ${mid((r) => r.true).toFixed(2)} ms, more ${mid((r) => r.true - r.false).toFixed(2)} ms`)
    }
  } finally { await b.close().catch(() => {}) } if (state.wrong) process.exitCode = 1
}
