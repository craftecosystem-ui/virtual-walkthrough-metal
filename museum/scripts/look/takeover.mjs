// The first visit through the film, with the true Bell held back: its light form at the beginning, and picture by picture how the true one takes its place.
//   node scripts/look/takeover.mjs http://localhost:3000 out <hour> <seconds of the film after which the true Bell may come> [phone]
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import { unasked } from './unasked.mjs'

const [base, out, hour, after, phone] = process.argv.slice(2), LATE = Number(after), wait = (ms) => new Promise((f) => setTimeout(f, ms)), name = `${hour}-${after}${phone ? '-phone' : ''}`; let bad = 0
const say = (ok, what, more = '') => { console.log(ok === null ? 'note ' : ok ? 'ok   ' : 'WRONG', what, more); if (ok === false) bad++ }
fs.mkdirSync(out, { recursive: true })
const view = phone ? { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { width: 1280, height: 720, deviceScaleFactor: 1 }
const browser = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 1800000, defaultViewport: view, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--use-angle=swiftshader'] })
const p = await browser.newPage(), errors = []; await unasked(p, name, () => bad++); p.on('pageerror', (e) => errors.push(String(e).slice(0, 300)))
let shut = true; const held = []; await p.setRequestInterception(true)
p.on('request', (q) => { const u = q.url(); if (shut && /\/rooms\/outside\//.test(u) && !/\/(far|rings-far)\./.test(u)) held.push(q); else q.continue().catch(() => {}) })
await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=low&hour=${hour}`, { waitUntil: 'domcontentloaded', timeout: 180000 }); const t0 = Date.now(), since = () => ((Date.now() - t0) / 1000).toFixed(1)
const door = await p.waitForSelector('.ui-entry__enter', { timeout: 900000 }).then(() => true, () => false), at = await p.evaluate(() => { const e = window.__museum.engine; return { arrived: e.arrived, true_: e.house.airHere } }); say(door && at.arrived === 'afar' && !at.true_, `${name}: the door opens with the light form alone`, `${since()} s, ${JSON.stringify(at)}`)
/* In the page: after every picture of the film, what is seen, and how far the true one shows through. Kept: the last before the change, those of the change, and some after it. */
await p.evaluate(() => {
  const e = window.__museum.engine, own = e.frame, S = (window.__seen = { kept: [], log: [], after: 0, over: false, film: 0, rings: 0, off: 0, foot: [] }), far = () => { const l = e.house.suites.flatMap((s) => (s.state === 'here' ? s.places.flatMap((q) => q.rings ?? []) : [])); for (const q of e.afar.parts) { const r = q.turns && l.find((r) => r.ring === q.turns.ring); if (r) { S.rings++; S.off = Math.max(S.off, Math.abs(r.at - q.turns.swing.at), ...r.way.elements.map((v, i) => Math.abs(v - q.mesh.matrix.elements[i]))) } } }; let before = null, first = null, was = 1
  e.frame = function (...a) {
    const r = own.apply(e, a); if (S.log.length && !e.film.playing) { S.foot.push([!!e.afar.root.parent && e.afar.root.visible && e.afar.parts.some((q) => q.turns && q.mesh.visible), e.house.ringsHere]); const n = S.foot.length, k = S.foot.filter(([, t]) => t).length; if (n === 1 || k === 1 || k === 40) S.kept.push({ what: k ? `foot-true-${k}` : 'foot', t: 24, stays: 0, url: e.canvas.toDataURL('image/jpeg', 0.9) }) } if (!e.film.playing || S.over || window.__museum.store.getState().phase !== 'film') return r
    const stays = e.afar.here ? (e.afar.stays.value + e.afar.turning.value) / 2 : 0, t = e.film.t; far(); S.film = t; S.log.push([+t.toFixed(2), e.arrived, +stays.toFixed(2)]); const shot = (what) => ({ what, t: +t.toFixed(2), stays: +stays.toFixed(2), url: e.canvas.toDataURL('image/jpeg', 0.9) })
    if (!first) S.kept.push((first = shot('first')))
    if (stays >= 1) before = shot('before')
    else { if (was >= 1 && before) S.kept.push(before); if (stays > 0) S.kept.push(shot('change')); else { S.after++; if ([1, 2, 4, 20, 60].includes(S.after)) S.kept.push(shot('after')); if (S.after >= 60) S.over = true } }
    was = stays; return r
  }
})
await p.click('.ui-entry__enter'); const go = () => { shut = false; for (const q of held.splice(0)) q.continue().catch(() => {}) }
for (const end = Date.now() + 1800000; Date.now() < end;) { const s = await p.evaluate(() => ({ film: window.__seen.film, over: window.__seen.over, phase: window.__museum.store.getState().phase, n: window.__seen.log.length })); if (shut && s.n && s.film >= LATE) { say(null, `${name}: the true Bell may come`, `film ${s.film.toFixed(2)}, ${since()} s, ${held.length} files were held`); go() } if (s.over || (s.n && s.phase !== 'film')) break; await wait(400) }
if (!(await p.evaluate(() => window.__seen.over))) for (const end = Date.now() + 900000; Date.now() < end && !(await p.evaluate(() => window.__seen.foot.filter(([, t]) => t).length > 40));) await wait(1000)
const seen = await p.evaluate(() => window.__seen); let n = 0; for (const k of seen.kept) fs.writeFileSync(path.join(out, `takeover-${name}-${String(n++).padStart(2, '0')}-${k.what}-t${k.t}-${Math.round(k.stays * 100)}.jpg`), Buffer.from(k.url.split(',')[1], 'base64'))
const change = seen.log.filter(([, , s]) => s > 0 && s < 1), last = seen.log[seen.log.length - 1]; fs.writeFileSync(path.join(out, `takeover-${name}.json`), JSON.stringify(seen.log))
const foot = seen.foot, late = !seen.over && change.length > 0; if (late) say(foot.some(([, t]) => t) && foot.every(([l, t]) => l || t), `${name}: the true rings came after the film, and until then the light ones stood there`, `${foot.filter(([, t]) => !t).length} pictures on foot without the true ones, ${foot.filter(([l, t]) => !l && !t).length} without any`)
say(seen.over || late, `${name}: the true Bell took over during the film`, `at ${change[0]?.[0]} s of the film, ${change.length} pictures of the change; ${JSON.stringify(last)}`)
say(!seen.log.some(([, a]) => a === null), `${name}: never without a Bell`); let back = 0; for (let i = 1; i < seen.log.length; i++) if (seen.log[i][0] < seen.log[i - 1][0]) back++; say(!back, `${name}: the film never goes back`); say((late || seen.rings > 0) && seen.off < 0.01, `${name}: the light rings and the true ones stand at the same angles while they change`, `${seen.rings} compared, at most ${seen.off.toFixed(4)} apart`); say(!errors.length, `${name}: no error in the page`, errors.join(' | '))
await Promise.race([browser.close(), wait(5000)]); process.exit(bad ? 1 : 0)
