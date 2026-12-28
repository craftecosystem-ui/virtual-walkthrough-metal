/**
 * The pages that are read and not walked, in other languages: the Bazaar with one piece, the basket and the wish, what the museum keeps, the credits, a label to print, and a page that does not exist.
 * Nothing may stand out at a side, every letter comes from a typeface of ours, and the page says its language and its direction. What is left in Latin letters is printed for somebody to read.
 *   node scripts/look/pages.mjs http://localhost:3000 out [hi,ta,ur]     pictures of these languages on a phone and on a laptop; the others are only measured, on the phone
 */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'

const [base = 'http://localhost:3000', out = 'out', which = 'hi,ta,ur'] = process.argv.slice(2), SHOWN = which.split(','), wait = (ms) => new Promise((f) => setTimeout(f, ms)), VIEWS = { phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, laptop: { width: 1366, height: 768, deviceScaleFactor: 1 } }
const LANGS = [...fs.readFileSync(new URL('../../src/metal/i18n/languages.ts', import.meta.url), 'utf8').matchAll(/\{ id: '([a-z]+)'/g)].map((m) => m[1]).filter((l) => l !== 'en'); let wrong = 0; fs.mkdirSync(out, { recursive: true })
const look = () => {
  const w = document.documentElement.clientWidth, out = [], root = document.querySelector('.st-tongue'), latin = new Set(); if (document.documentElement.scrollWidth > w + 2) out.push(`the page is ${document.documentElement.scrollWidth} wide`)
  for (const e of document.querySelectorAll('.st-tongue *')) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (r.width < 2 || r.height < 2 || s.visibility === 'hidden' || e.closest('svg, [aria-hidden="true"], .pg-skip, .mk-vh, .visually-hidden')) continue
    if (r.left < -2 || r.right > w + 2) out.push(`${Math.round(r.left)} to ${Math.round(r.right)} of ${w}: ${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} "${(e.textContent ?? '').trim().slice(0, 40)}"`)
    if (e.closest('[lang]')?.lang !== 'en') for (const n of e.childNodes) if (n.nodeType === 3) for (const m of n.data.matchAll(/[A-Za-z][A-Za-z’' -]{2,}/g)) latin.add(m[0].trim())
  }
  return { out: [...new Set(out)].slice(0, 6), lang: root?.lang ?? '', dir: root?.getAttribute('dir') ?? '', title: document.title, about: document.querySelector('meta[name=description]')?.content ?? '', latin: [...latin].filter(Boolean) }
}
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, args: ['--no-sandbox'] })
try {
  const p = await b.newPage(), cdp = await p.createCDPSession(); await cdp.send('DOM.enable'); await cdp.send('CSS.enable')
  /** The letters that come from the visitor's own machine and not from us. */
  const foreign = async () => { const { root } = await cdp.send('DOM.getDocument', { depth: 0 }), { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '.st-tongue :is(h1, h2, h3, p, a, button, label, span, dt, dd, li, legend, small, b, th, td)' }), names = {}; for (const nodeId of nodeIds) { const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId }).catch(() => ({ fonts: [] })); for (const f of fonts) if (!f.isCustomFont) { const { outerHTML } = await cdp.send('DOM.getOuterHTML', { nodeId }); /* a lender's own name in Japanese, as its licence asks */ if (/[\u3040-\u30ff\u4e00-\u9fff]/.test(outerHTML)) continue; const at = (names[f.familyName] ??= []); if (at.length < 12) at.push(`${f.glyphCount} in ${outerHTML.replace(/<[^>]*>/g, '').slice(0, 70)}`) } } return names }
  await p.goto(`${base}/bazaar`, { waitUntil: 'load' }); const piece = await p.$eval('.mk-card a[href^="/bazaar/"]', (a) => a.getAttribute('href'))
  for (const l of LANGS) for (const [v, view] of Object.entries(VIEWS)) {
    if (v !== 'phone' && !SHOWN.includes(l)) continue
    await p.setViewport(view); const rtl = ['ur', 'ks', 'sd'].includes(l)
    for (const [name, at] of [['bazaar', '/bazaar'], ['piece', piece], ['basket', '/bazaar/basket'], ['wish', '/bazaar/commission'], ['pay', '/bazaar/pay/none'], ['privacy', '/privacy'], ['credits', '/credits'], ['label', '/qr/zone/copper'], ['missing', '/there-is-no-such-page']]) try {
      if (name === 'label' && v === 'phone') continue
      await p.goto(`${base}${at}?lang=${l}`, { waitUntil: 'load', timeout: 120000 }); await p.waitForFunction((k) => (document.querySelector('.st-tongue')?.lang ?? '').startsWith(k), { timeout: 20000 }, l).catch(() => {}); await p.evaluate(() => document.fonts.ready); await wait(700)
      const s = await p.evaluate(look), f = await foreign(), bad = [...s.out, ...(s.lang.startsWith(l) ? [] : [`the page says ${s.lang}`]), ...(s.dir === (rtl ? 'rtl' : 'ltr') ? [] : [`the page runs ${s.dir}`]), ...(Object.keys(f).length ? [`letters of the machine: ${JSON.stringify(f)}`] : [])]
      if (bad.length) wrong++; console.log(bad.length ? 'WRONG' : 'ok   ', v, l, name, '|', s.title, '|', bad.join(' ; ')); if (SHOWN.includes(l) && v === 'laptop') console.log('      described:', s.about, '\n      in Latin letters:', name === 'credits' ? '(names)' : s.latin.join(' / '))
      if (SHOWN.includes(l)) await p.screenshot({ path: path.join(out, `${v}-${l}-${name}.jpg`), type: 'jpeg', quality: 80, fullPage: name !== 'credits' })
      if (name === 'piece') { await p.click('.mk-item button.mk-go').catch(() => {}); await wait(300) }
    } catch (e) { wrong++; console.log(`WRONG ${v} ${l} ${name}: ${String(e.message ?? e).slice(0, 300)}`) }
  }
} finally { await b.close().catch(() => {}) }
if (wrong) { console.error(`${wrong} wrong`); process.exitCode = 1 }
