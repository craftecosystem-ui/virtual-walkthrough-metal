/**
 * Walks the family trail "Find the animals" in the running museum: the side panel, the sheet, a hint, and every animal by opening its work.
 *   npx tsx --conditions=react-server scripts/look/trail.mjs http://localhost:3000 out
 * It writes pictures of the panel and of the sheet as wide as a desk, a tablet and a telephone, one of each work that was opened, and the page that a visitor keeps. Somebody looks at them: each animal has to be there to see.
 */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import { BEASTS } from '../../src/metal/trail/beasts.ts'

const [base = 'http://localhost:3000', out = 'out'] = process.argv.slice(2), wait = (ms) => new Promise((f) => setTimeout(f, ms)), SLOW = process.env.ANGLE === 'swiftshader', LONG = SLOW ? 900000 : 120000; fs.mkdirSync(out, { recursive: true })
const names = Object.keys(BEASTS); let wrong = 0; const say = (ok, what, more = '') => { if (!ok) wrong++; console.log(ok ? 'ok   ' : 'WRONG', what, more); return ok }
const WIDE = { desk: [1440, 900], tablet: [820, 1180], phone: [390, 844] }
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: 1440, height: 900 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--enable-unsafe-swiftshader', `--use-angle=${process.env.ANGLE ?? 'default'}`] })
try {
  const p = await b.newPage(); p.on('pageerror', (e) => say(false, 'the page', String(e.message ?? e).slice(0, 300)))
  const scale = (k) => p.evaluate((n) => { const e = window.__museum.engine; e.fixedScale = true; e.scale = n; e.fit() }, k), until = (f, ms, ...a) => p.waitForFunction(f, { timeout: ms, polling: 500 }, ...a).then(() => true, () => false)
  const whole = () => until(() => { const e = window.__museum?.engine; return e?.settled && e.post.fade >= 1 && e.post.shut >= 1 }, LONG), text = (q) => p.$eval(q, (e) => e.textContent ?? '').catch(() => ''), press = (q) => p.evaluate((s) => { const e = document.querySelector(s); e?.click(); return !!e }, q)
  const shot = async (n) => { await scale(1); await wait(SLOW ? 6000 : 800); await p.screenshot({ path: path.join(out, `${n}.png`) }); await scale(SLOW ? 0.2 : 1) }
  const everyWidth = async (n) => { for (const [k, [width, height]] of Object.entries(WIDE)) { await p.setViewport({ width, height }); await wait(1500); await shot(`${n}-${k}`); const over = await p.evaluate(() => [...document.querySelectorAll('.st-trail, .st-trail *, [data-entry="trail"]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1) }).length); say(!over, `${n} fits: ${k}`) } await p.setViewport({ width: 1440, height: 900 }); await wait(1500) }
  await p.goto(`${base}/gallery?lang=${process.env.LANGUAGE_OF ?? 'en'}&noanalytics&nolive&hour=day&quality=low&autostart&noarrival&room=brass`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.waitForFunction(() => ['entered', 'walk'].includes(window.__museum?.store.getState().phase), { timeout: LONG, polling: 500 }); await scale(SLOW ? 0.2 : 1); say(await whole(), 'the room is there')
  const panel = async () => { await press('.ui-hud [data-panel]'); return until(() => !!document.querySelector('[data-entry="trail"]'), 60000) }, count = () => text('.st-pass__n')
  say(await panel(), 'the trail is in the side panel'); await p.evaluate(() => document.querySelector('[data-entry="trail"]')?.scrollIntoView({ block: 'center' })); await everyWidth('panel')
  if (!(await p.$('[data-entry="trail"]'))) await panel(); await press('[data-entry="trail"]'); await until(() => !!document.querySelector('.ui-panel .st-btn--lit, .st-btn--lit'), 60000); await shot('before'); await press('.st-btn--lit'); say(await until((n) => document.querySelectorAll('.st-trail li').length === n, 60000, names.length), 'it starts, with a clue for each', await count())
  await press('.st-trail li button'); say(await until(() => !!document.querySelector('.st-trail li small'), 20000), 'it tells the room when asked', await text('.st-trail li small')); await everyWidth('sheet')
  for (const [i, n] of names.entries()) {
    await p.evaluate((id) => { location.hash = `object=${encodeURIComponent(id)}` }, BEASTS[n]); say(await until((k) => JSON.parse(localStorage.getItem('metal.trail.v1') ?? '{}').found?.length === k && !!document.querySelector('.st-toast[data-on]')?.textContent, LONG, i + 1), n, await text('.st-toast'))
    if (i === 0) await shot('found'); await whole(); await wait(SLOW ? 15000 : 4000); await shot(`work-${n}`); await p.keyboard.press('Escape'); await until(() => window.__museum.store.getState().phase === 'entered', 60000); await whole()
  }
  await p.evaluate(() => { window.__kept = []; const f = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function (...a) { window.__kept.push(this); return f.apply(this, a) } })
  await panel(); say(!!(await text('[data-entry="trail"] .st-rownote')), 'the side panel counts them', await text('[data-entry="trail"] .st-rownote')); await press('[data-entry="trail"]'); await wait(1500); await everyWidth('all-found'); await press('.st-btn--lit'); say(await until(() => window.__kept.length > 0, 60000), 'the page can be kept')
  const kept = await p.evaluate(() => window.__kept.at(-1)?.toDataURL('image/png').split(',')[1]); if (kept) fs.writeFileSync(path.join(out, 'kept.png'), Buffer.from(kept, 'base64'))
} catch (e) { say(false, 'broken off', String(e.message ?? e).slice(0, 400)) } finally { await b.close().catch(() => {}) }
if (wrong) { console.error(`${wrong} wrong`); process.exitCode = 1 }
