/**
 * The family trail "Find the animals" in the running museum, one part at a time, so that a slow machine can take them side by side:
 *   npx tsx --conditions=react-server scripts/look/trail.mjs http://localhost:3000 out panel      the entry in the side panel, the start, the clues, and the room when it is asked for
 *   … all                                                                                       everything found, and the page that a visitor keeps
 *   … bears                                                                                     this animal is found by opening its work, and has its mark in the list
 * LANGUAGE_OF: another language than English. Pictures as wide as a desk and a telephone. Somebody looks at them: the animal has to be there to see. It stops at the first fault.
 */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import { BEASTS } from '../../src/metal/trail/beasts.ts'
import { unasked } from './unasked.mjs'

const [base = 'http://localhost:3000', out = 'out', part = 'panel'] = process.argv.slice(2), wait = (ms) => new Promise((f) => setTimeout(f, ms)), SLOW = process.env.ANGLE === 'swiftshader', LONG = SLOW ? 600000 : 120000, names = Object.keys(BEASTS), lang = process.env.LANGUAGE_OF ?? 'en'; fs.mkdirSync(out, { recursive: true })
const say = (ok, what, more = '') => { console.log(ok ? 'ok   ' : 'WRONG', what, more); if (!ok) throw new Error(what) }
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: 1440, height: 900 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--enable-unsafe-swiftshader', `--use-angle=${process.env.ANGLE ?? 'default'}`] })
let p
try {
  p = await b.newPage(); p.on('pageerror', (e) => { process.exitCode = 1; console.log('WRONG the page:', String(e.message ?? e).slice(0, 300)) }); const before = part === 'all' ? names : part === 'panel' ? null : []
  if (before) await p.evaluateOnNewDocument((t) => localStorage.setItem('metal.trail.v1', t), JSON.stringify({ on: true, found: before }))
  const scale = (k) => p.evaluate((n) => { const e = window.__museum.engine; e.fixedScale = true; e.scale = n; e.fit() }, k), until = (f, ms, ...a) => p.waitForFunction(f, { timeout: ms, polling: 500 }, ...a).then(() => true, () => false)
  const whole = (ms = LONG) => until(() => { const e = window.__museum?.engine; return e?.settled && e.post.fade >= 1 && e.post.shut >= 1 }, ms), text = (q) => p.$eval(q, (e) => e.textContent ?? '').catch(() => ''), press = (q) => p.evaluate((s) => { const e = document.querySelector(s); e?.click(); return !!e }, q)
  const shot = async (n) => { await scale(1); await wait(SLOW ? 5000 : 800); await p.screenshot({ path: path.join(out, `${lang}-${n}.png`) }); await scale(SLOW ? 0.2 : 1) }
  const both = async (n) => { for (const [k, width, height] of [['phone', 390, 844], ['desk', 1440, 900]]) { await p.setViewport({ width, height }); await wait(1500); await shot(`${n}-${k}`); const over = await p.evaluate(() => [...document.querySelectorAll('.st-trail, .st-trail *, [data-entry="trail"]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1) }).length); say(!over, `${n} fits: ${k}`) } }
  const panel = async () => { await press('.ui-hud [data-panel]'); say(await until(() => !!document.querySelector('[data-entry="trail"]'), 60000), 'the trail is in the side panel', await text('[data-entry="trail"]')); await p.evaluate(() => document.querySelector('[data-entry="trail"]').scrollIntoView({ block: 'center' })) }
  const sheet = async () => { await panel(); await press('[data-entry="trail"]'); say(await until((n) => document.querySelectorAll('.st-trail li').length === n, 60000, names.length), 'a clue for each', await text('.st-pass__n')) }
  await unasked(p, part, () => { process.exitCode = 1 })
  await p.goto(`${base}/gallery?lang=${lang}&noanalytics&nolive&hour=day&quality=low&autostart&noarrival`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  say(await until(() => ['entered', 'walk'].includes(window.__museum?.store.getState().phase), LONG), 'one is in the museum'); await scale(SLOW ? 0.2 : 1); console.log('NOTE  the first room is whole:', await whole(240000))
  if (part === 'panel') {
    await panel(); await both('panel'); await press('[data-entry="trail"]'); say(await until(() => !!document.querySelector('.st-btn--lit'), 30000), 'the way to start it'); await both('start'); await press('.st-btn--lit')
    say(await until((n) => document.querySelectorAll('.st-trail li').length === n, 60000, names.length), 'it starts, with a clue for each', await text('.st-pass__n')); await press('.st-trail li button'); say(await until(() => !!document.querySelector('.st-trail li small'), 20000), 'it tells the room when asked', await text('.st-trail li small')); await both('not-found')
  } else if (part === 'all') {
    await p.evaluate(() => { window.__kept = []; const f = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function (...a) { window.__kept.push(this); return f.apply(this, a) } })
    await sheet(); await both('all-found'); await press('.st-btn--lit'); say(await until(() => window.__kept.length > 0, 60000), 'the page can be kept'); const kept = await p.evaluate(() => window.__kept.at(-1).toDataURL('image/png').split(',')[1]); fs.writeFileSync(path.join(out, `${lang}-kept.png`), Buffer.from(kept, 'base64'))
  } else {
    await p.evaluate((id) => { location.hash = `object=${encodeURIComponent(id)}` }, BEASTS[part]); say(await until(() => JSON.parse(localStorage.getItem('metal.trail.v1') ?? '{}').found?.length === 1 && !!document.querySelector('.st-toast[data-on]')?.textContent, LONG), `${part} found`, await text('.st-toast')); await p.screenshot({ path: path.join(out, `${lang}-${part}-toast.png`) })
    console.log('NOTE  its room is whole:', await whole()); await wait(SLOW ? 15000 : 4000); await shot(`${part}-work`); await p.keyboard.press('Escape'); say(await until(() => window.__museum.store.getState().phase === 'entered', 60000), 'back on foot'); await sheet()
    say(await until(() => document.querySelectorAll('.st-trail li[data-on]').length === 1, 20000), 'its mark is in the list', await text('.st-trail li[data-on]')); await p.evaluate(() => document.querySelector('.st-trail li[data-on]').scrollIntoView({ block: 'center' })); await both(`${part}-marked`)
  }
} catch (e) { console.log('WRONG broken off:', String(e.message ?? e).slice(0, 400)); await p?.screenshot({ path: path.join(out, `wrong-${lang}-${part}.png`) }).catch(() => {}); process.exitCode = 1 } finally { await b.close().catch(() => {}) }
