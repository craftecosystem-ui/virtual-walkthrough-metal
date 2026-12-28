/**
 * The hours of the day in the open air: the same places by evening, night and day, and the evening beside the museum as it was before.
 *   node scripts/look/hours.mjs draw <address> <out> <word> <hours, with commas> <tier> [places, with commas; empty: all] [lamp, rain, storm or flash]
 *   node scripts/look/hours.mjs same <out> <word> <other word>    compares the pictures of two words point by point; the second of each pair says how much moves by itself
 * The clock on the wall is held and less motion is asked for, so that flames and rings stand still. Linux draws it without a graphics chip: slowly, but point for point the same.
 */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import sharp from 'sharp'
import { unasked } from './unasked.mjs'

const PLACES = [
  { name: 'arrival', x: 0, z: 150, y: 0, yaw: 352, pitch: 14, fov: 84 }, { name: 'chain', x: 0, z: 128, y: 0, yaw: 0, pitch: 2, fov: 80 }, { name: 'back', x: 0, z: 128, y: 0, yaw: 150, pitch: -4, fov: 80 }, { name: 'gate', x: 0, z: 74, y: 0, yaw: 0, pitch: 12, fov: 84 },
  { name: 'mouth', x: 0, z: 40, y: 0, yaw: 0, pitch: 10, fov: 84 }, { name: 'crossing', x: 0, z: 29.3, y: 0, yaw: 300, pitch: 3, fov: 84 }, { name: 'crossing-floor', x: 0, z: 29.3, y: 0, yaw: 250, pitch: -30, fov: 84 }, { name: 'lip-out', x: 1.5, z: 61.6, y: 15.4, yaw: 140, pitch: -6, fov: 84 }, { name: 'lip-in', x: 57.5, z: -23, y: 15.4, yaw: 332, pitch: -3, fov: 84 },
  { name: 'crown', x: 0, z: 9.3, y: 64.82, yaw: 340, pitch: 6, fov: 84 }, { name: 'crown-back', x: 0, z: -9.3, y: 64.82, yaw: 160, pitch: 6, fov: 84 }, { name: 'crown-out', x: 6, z: 7, y: 64.82, yaw: 330, pitch: 22, fov: 80 },
  { name: 'hold-west', x: -42.8, z: -39.2, y: 0, yaw: 325, pitch: 14, fov: 84 }, { name: 'hold-east', x: 42.9, z: -43.2, y: 0, yaw: 322, pitch: 18, fov: 84 }, { name: 'hold-bridge', x: 0, z: -33.5, y: 0, yaw: 0, pitch: 4, fov: 84 },
  { name: 'hold-west-floor', x: -42.8, z: -39.2, y: 0, yaw: 215, pitch: -22, fov: 84 }, { name: 'hold-east-floor', x: 42.9, z: -43.2, y: 0, yaw: 145, pitch: -22, fov: 84 },
], W = Number(process.env.WIDE ?? 1120), H = Math.round((W * 9) / 16), wait = (ms) => new Promise((f) => setTimeout(f, ms)), [what, ...rest] = process.argv.slice(2)

if (what === 'draw') {
  const [base, out, word, hours, tier, only = '', more = ''] = rest, wet = /rain|storm|flash/.test(more); let wrong = 0; fs.mkdirSync(out, { recursive: true }); const start = Date.now(), say = (t) => console.log(`${Math.round((Date.now() - start) / 1000)} s ${t}`)
  const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 900000, defaultViewport: { width: W, height: H, deviceScaleFactor: 1 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--disable-gpu-watchdog', `--use-angle=${process.platform === 'darwin' ? 'metal' : 'swiftshader'}`] })
  try {
    const p = await b.newPage(); p.on('pageerror', (e) => { wrong++; say(`WRONG ${String(e.message ?? e).slice(0, 400)}`) }); p.on('console', (m) => { if (/KHR_parallel_shader_compile/.test(m.text())) return; if (/THREE\.WebGL|shader|GL_INVALID|picture not here|room not here/i.test(m.text())) { wrong++; say(`WRONG page: ${m.text().slice(0, 1200)}`) } })
    await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await p.evaluateOnNewDocument((at) => { Date.now = () => at }, Date.UTC(2026, 11, 27, 12))
    await unasked(p, 'the page', () => wrong++, say)
    await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&hour=gold&room=start`, { waitUntil: 'domcontentloaded', timeout: 180000 }); await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered', { timeout: 900000, polling: 1000 }); say('entered')
    await p.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }' }); await p.evaluate((lamp) => { const e = window.__museum.engine; e.gl.debug.checkShaderErrors = true; e.fixedScale = true; e.scale = 1; e.resize(); if (lamp) window.__museum.store.setState?.({ torch: true }) }, more === 'lamp')
    await p.evaluate((calm) => { const m = window.__museum, e = m.engine; e.works.bare = () => false; Object.defineProperty(e.works, 'idle', { get: () => true }); /* the works have no files here, and a place without them stays dark */ if (!calm) return; m.store.setState({ still: true }); setInterval(() => { for (const s of e.house.suites) for (const q of s.places) for (const c of q.cells) if (c.ring) c.ring.swing.step = () => 12 }, 200) }, !!word)
    if (wet) await p.evaluate((storm) => window.__museum.store.setState({ rain: true, storm }), more !== 'rain')
    for (const v of PLACES.filter((q) => !only || only.split(',').includes(q.name))) {
      await p.evaluate((q, fov) => { const e = window.__museum.engine; e.teleport(q.x, q.z, q.yaw, q.pitch, q.y); e.fov = fov; const g = e.gong, up = q.name.startsWith('crown'); if (up || g.up) { g.up = up; g.at = g.to = up ? g.stops.length : 0; g.y = up ? g.dock : 0; g.v = g.dy = g.gate = 0; g.state = 'open' } /* the gong closes the Crown's floor, as for whoever came up with it */ }, v, (2 * Math.atan(Math.tan((v.fov * Math.PI) / 360) / (W / H)) * 180) / Math.PI)
      { const at = await p.evaluate(() => { const v = window.__museum.engine.visitor.pos; return [v.x, v.y, v.z] }), off = Math.hypot(at[0] - v.x, at[2] - v.z); if (off > 1.5) { wrong++; say(`WRONG ${v.name}: set down ${off.toFixed(1)} m away, at ${at.map((q) => q.toFixed(1)).join(' ')}: is that room open?`) } }
      for (const hour of hours.split(',')) {
        await p.evaluate((h) => window.__museum.engine.setHour(h), hour); await wait(1500)
        if (wet) { const hurry = () => p.evaluate(() => { const e = window.__museum.engine, s = window.__museum.store.getState(); for (let k = 0; k < 6; k++) e.weather.step(60, { rain: s.rain, storm: s.storm, hour: s.hour, eye: e.camera.position, open: true, still: false }); e.weather.hush() }); await hurry(); await wait(3000); await hurry(); if (more === 'flash') await p.evaluate((yaw) => window.__museum.engine.weather.hold((yaw * Math.PI) / 180 + 0.25), v.yaw) }
        if (more === 'flash') await wait(4000)
        const still = await p.waitForFunction(() => { const e = window.__museum.engine, t = e.house.pictures.list; const all = t.every((q) => q.want > 90 || !q.lacks), now = JSON.stringify([e.settled, all, e.post.fade >= 1, e.post.shut >= 1, e.post.lid, t.map((q) => q.top)]), same = window.__was === now; window.__was = now; return same && all && e.settled && e.post.fade >= 1 && e.post.shut >= 1 && e.post.lid >= 1 }, { timeout: 600000, polling: 4000 }).then(() => true, () => false)
        if (!still) { wrong++; say(`WRONG ${v.name} ${hour}: not at rest ${await p.evaluate(() => { const e = window.__museum.engine, z = window.__museum.store.getState().zone; return JSON.stringify({ house: e.house.idle, entire: e.house.entire, works: e.works.idle, whole: e.whole, bare: e.house.bare(e.sees(z), e.sight), fade: e.post.fade, shut: e.post.shut, hours: e.hours?.at, lack: e.house.pictures.list.filter((q) => q.want < 90 && q.lacks).map((q) => `${q.kind} ${q.top}>${q.want} ${q.url ?? ''}`.slice(-60)).slice(0, 4), tops: e.house.pictures.list.map((q) => q.top).join('') }) }).catch((x) => x.message)}`) }
        if (word) { /* Which size of a picture has come first is chance. Both versions are given every picture in the same size, and the lists of them are compared as well. */
          const held = await p.evaluate(async () => { const e = window.__museum.engine, all = e.house.pictures, until = performance.now() + 420000, size = (q) => q.aim(q.kind === 'cap' ? 0 : 1), right = (q) => q.known && q.top === size(q) && !q.cut
            e.paused = true; e.house.stream = () => {}; e.works.stream = () => {}; all.stream = () => {}; all.trim = () => {}
            const calm = async () => { while ((!all.idle || all.list.some((q) => q.busy)) && performance.now() < until) await new Promise((f) => setTimeout(f, 50)) }; await calm()
            for (const q of all.list) if (q.want < 90 || q.top < 90) for (let k = 0; k < 3 && performance.now() < until && !right(q); k++) { const own = q.want; if (q.known) q.want = size(q) /* the queue gives back what is coarser than the eye wants */; await all.bring(q, q.known ? size(q) : 0); await calm(); q.want = own }
            for (const q of all.list) if (q.open > 0) all.step(1e3)
            for (const q of e.house.suites) for (const r of q.places) for (const c of r.cells) c.at = -2 // which shape stands within the band between two of them hangs on the way there: chosen afresh in both versions
            return all.list.filter((q) => q.want < 90).map((q) => `${q.kind} ${q.base ?? q.url} ${q.top}${right(q) ? '' : ' NOT IN ITS SIZE'}`).sort() }); const off = held.filter((q) => /NOT IN/.test(q)); say(`${v.name}: ${held.length} pictures held, ${off.length} not in their size ${off.slice(0, 3).join(' | ')}`); if (off.length) wrong++; fs.writeFileSync(path.join(out, `${word}-${tier}-${v.name}-${hour}.txt`), held.join('\n'))
          /* The loop is held, every slow change is run to its end, and the clock of flames and clouds stands at nothing. Then once more without reflections: that parts the light from what mirrors it. */
          for (const dull of ['', '-dull']) for (const n of [1, 2]) {
            const url = await p.evaluate((dull) => { const e = window.__museum.engine; if (dull) for (const q of e.house.pictures.list) if (q.kind === 'cap') { q.kept ??= q.held.value; q.held.value = q.empty } for (let k = 0; k < 12; k++) e.frame(1); e.u.uTime.value = 0; e.frame(0); return e.canvas.toDataURL('image/png') }, dull); fs.writeFileSync(path.join(out, `${word}-${tier}-${v.name}-${hour}${more ? `-${more}` : ''}${dull}-${n}.png`), Buffer.from(url.split(',')[1], 'base64')) }
          await p.evaluate(() => { const e = window.__museum.engine, all = e.house.pictures; for (const q of all.list) if (q.kept) { q.held.value = q.kept; delete q.kept } for (const [o, k] of [[e.house, 'stream'], [e.works, 'stream'], [all, 'stream'], [all, 'trim']]) delete o[k]; e.paused = false })
        } else { await wait(1500); await p.screenshot({ path: path.join(out, `${tier}-${v.name}-${hour}${more ? `-${more}` : ''}.jpg`), type: 'jpeg', quality: 92 }) }
        const s = await p.evaluate(() => { const e = window.__museum.engine; return `${e.stats.calls} calls, ${Math.round(e.stats.triangles / 1000)} k triangles, zone ${window.__museum.store.getState().zone}, lid ${e.post.lid}` }); say(`${v.name} ${hour}: ${s}`)
      }
    }
  } finally { await b.close().catch(() => {}) } process.exitCode = wrong ? 1 : 0
} else if (what === 'same') {
  const [out, one, two] = rest, raw = async (f) => (await sharp(path.join(out, f)).removeAlpha().raw().toBuffer({ resolveWithObject: true })).data, apart = (a, b) => { let most = 0, many = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d) many++; if (d > most) most = d } return [most, (100 * many) / a.length] }; let wrong = 0, seen = 0
  for (const f of fs.readdirSync(out).filter((q) => q.startsWith(`${one}-`) && q.endsWith('-1.png')).sort()) { const name = f.slice(one.length + 1, -6), [a, a2, c] = await Promise.all([f, f.replace('-1.png', '-2.png'), `${two}-${name}-1.png`].map(raw)), [m, k] = apart(a, c), [m0, k0] = apart(a, a2); seen++; const lists = [one, two].map((w) => { const g = path.join(out, `${w}-${name.replace(/-dull$/, '')}.txt`); return fs.existsSync(g) ? fs.readFileSync(g, 'utf8') : `none for ${w}` }); if (lists.some((q) => /^none for/.test(q))) { wrong++; console.log(`WRONG ${name}: a list of pictures is missing`) } else if (lists[0] !== lists[1]) console.log(`note  ${name}: one version had a room ready that the other had not asked for yet`); if (m) wrong++; console.log(`${m ? 'WRONG' : 'ok   '} ${name}: apart by ${m} of 255 at most, ${k.toFixed(3)} % of the numbers; by itself ${m0}, ${k0.toFixed(3)} %`) }
  if (!seen) { console.log('WRONG no pictures'); wrong++ } process.exitCode = wrong ? 1 : 0
} else { console.log('draw or same'); process.exitCode = 1 }
