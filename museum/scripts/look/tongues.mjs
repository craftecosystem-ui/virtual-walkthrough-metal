/**
 * The opening page in every language on a narrow phone, and Urdu, written from right to left, on a wide screen too: nothing may stand out at a side. Then the program itself
 * in Urdu, in Sanskrit, whose words are the longest, and in Santali, with its map, its list of works and its help. Somebody looks at the pictures.
 *   node scripts/look/tongues.mjs http://localhost:3000 out
 */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import { unasked } from './unasked.mjs'

const [base = 'http://localhost:3000', out = 'out'] = process.argv.slice(2), wait = (ms) => new Promise((f) => setTimeout(f, ms)), PHONE = { width: 360, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, WIDE = { width: 1280, height: 800, deviceScaleFactor: 1 }; let wrong = 0; fs.mkdirSync(out, { recursive: true })
const LANGS = [...fs.readFileSync(new URL('../../src/metal/i18n/languages.ts', import.meta.url), 'utf8').matchAll(/\{ id: '([a-z]+)'/g)].map((m) => m[1])
/** What reaches over a side of the window and is not cut off or scrolled by something round it (words may be scrolled, never cut off), and words that do not fit their button. */
const over = () => {
  const w = document.documentElement.clientWidth, out = [], name = (e) => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).split(' ')[0]} "${(e.textContent ?? '').trim().slice(0, 40)}"`
  for (const e of document.querySelectorAll('body *')) {
    const s = getComputedStyle(e), r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || s.visibility === 'hidden' || +s.opacity === 0 || e.closest('svg, canvas, [aria-hidden="true"]')) continue
    if (e.matches('button, a') && s.overflowX !== 'visible' && s.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 2) out.push(`cut: ${name(e)}`)
    if (r.left > -2 && r.right < w + 2) continue; let q = e.parentElement, held = s.position === 'fixed' && r.right <= 0; while (q && q !== document.body && !held) { const o = getComputedStyle(q).overflowX; held = o === 'auto' || o === 'scroll' || (o !== 'visible' && !e.matches('h1, h2, h3, p, li, a, button')); q = q.parentElement } if (!held) out.push(`${Math.round(r.left)} to ${Math.round(r.right)} of ${w}: ${name(e)}`)
  }
  return { out: [...new Set(out)].slice(0, 6), dir: document.documentElement.dir || getComputedStyle(document.body).direction, lang: document.documentElement.lang }
}
const said = (what, v) => { const ok = !v.out.length; if (!ok) wrong++; console.log(ok ? 'ok   ' : 'WRONG', what, v.lang, v.dir, v.out.join(' | ')) }
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', `--use-angle=${process.platform === 'darwin' ? 'metal' : 'default'}`] })
try {
  const p = await b.newPage(), page = async (l, view, name, whole) => { await p.setViewport(view); await p.goto(`${base}/?lang=${l}`, { waitUntil: 'load', timeout: 120000 }); await wait(1200); said(name, await p.evaluate(over)); await p.screenshot({ path: path.join(out, `${name}.jpg`), type: 'jpeg', quality: 80, fullPage: whole }) }
  await unasked(p, 'the page', () => wrong++)
  for (const l of LANGS) await page(l, PHONE, `phone-${l}`, true)
  await page('ur', WIDE, 'wide-ur', true)
  for (const [l, view, how] of [['ur', WIDE, 'wide'], ['ur', PHONE, 'phone'], ['sa', PHONE, 'phone'], ['sat', PHONE, 'phone']]) try {
    await p.setViewport(view); await p.goto(`${base}/gallery?lang=${l}&noanalytics&nolive&quality=low&autostart&noarrival&hour=gold&room=copper`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered', { timeout: 420000, polling: 500 }); await wait(9000)
    const shot = async (n) => { said(`in-${how}-${l}-${n}`, await p.evaluate(over)); await p.screenshot({ path: path.join(out, `in-${how}-${l}-${n}.jpg`), type: 'jpeg', quality: 80 }) }; await shot('walk')
    for (const [n, k, shift] of [['map', 'KeyM', true], ['works', 'KeyL', false], ['help', 'KeyH', false]]) { if (shift) await p.keyboard.down('Shift'); await p.keyboard.press(k); if (shift) await p.keyboard.up('Shift'); await wait(2500); if (!(await p.$('[role="dialog"], dialog[open]'))) { wrong++; console.log(`WRONG in-${how}-${l}: no ${n} opens`) } await shot(n); await p.keyboard.press('Escape'); await wait(800) }
  } catch (e) { wrong++; console.log(`WRONG in-${how}-${l}: ${String(e.message ?? e).slice(0, 300)}`) }
} finally { await b.close().catch(() => {}) }
if (wrong) { console.error(`${wrong} wrong`); process.exitCode = 1 }
